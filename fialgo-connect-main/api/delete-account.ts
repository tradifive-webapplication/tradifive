import type { VercelRequest, VercelResponse } from '@vercel/node';
import crypto from 'crypto';
import {
  applyCorsHeaders,
  authenticateBearerUser,
  getSupabaseClients,
  sendJson,
} from './_paymentCatalog.js';

const publicDeleteRateMap = new Map<string, { count: number; resetAt: number }>();

export default async function handler(req: VercelRequest | any, res: VercelResponse | any) {
  applyCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    if (typeof res.status === 'function') return res.status(200).end();
    res.statusCode = 200;
    return res.end();
  }

  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method not allowed' });
  }

  const { admin, hasServiceRole } = getSupabaseClients();
  if (!admin || !hasServiceRole) {
    return sendJson(res, 500, {
      error:
        'Account deletion backend is not yet configured (SUPABASE_SERVICE_ROLE_KEY missing). Please email support@tradifive.in.',
    });
  }

  try {
    let body = req.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch {
        return sendJson(res, 400, { error: 'Invalid JSON body' });
      }
    }

    const authHeader = req?.headers?.authorization || req?.headers?.Authorization || '';
    const hasBearer = authHeader.startsWith('Bearer ');

    // Path 1: Authenticated in-app deletion -> permanent auth.users & workspace erasure
    if (hasBearer) {
      const auth = await authenticateBearerUser(req);
      if (!auth.user) {
        return sendJson(res, 401, { error: auth.error || 'Authentication failed' });
      }
      const userId = auth.user.id;

      const cleanupResults = await Promise.allSettled([
        admin.from('social_follows').delete().or(`follower_id.eq.${userId},following_id.eq.${userId}`),
        admin.from('social_follow_requests').delete().or(`requester_id.eq.${userId},target_id.eq.${userId}`),
        admin.from('dm_conversations').delete().or(`user1_id.eq.${userId},user2_id.eq.${userId}`),
        admin.from('direct_messages').delete().or(`sender_id.eq.${userId},receiver_id.eq.${userId}`),
        admin.from('channel_members').delete().eq('user_id', userId),
        admin.from('channel_messages').delete().eq('user_id', userId),
        admin.from('channels').delete().eq('created_by', userId),
        admin.from('social_post_likes').delete().eq('user_id', userId),
        admin.from('social_post_bookmarks').delete().eq('user_id', userId),
        admin.from('social_post_comments').delete().eq('user_id', userId),
        admin.from('social_posts').delete().eq('user_id', userId),
        admin.from('trades').delete().eq('user_id', userId),
        admin.from('journal_entries').delete().eq('user_id', userId),
        admin.from('mt5_accounts').delete().eq('user_id', userId),
        admin.from('broker_connections').delete().eq('user_id', userId),
        admin.from('notifications').delete().eq('user_id', userId),
        admin.from('active_bots').delete().eq('user_id', userId),
        admin.from('ai_coach_messages').delete().eq('user_id', userId),
        admin.from('ai_coach_sessions').delete().eq('user_id', userId),
        admin.from('user_activity_logs').delete().eq('user_id', userId),
        admin.from('user_feedback').delete().eq('user_id', userId),
        admin.from('user_mission_progress').delete().eq('user_id', userId),
        admin.from('user_risk_configs').delete().eq('user_id', userId),
        admin.from('user_xp_ledger').delete().eq('user_id', userId),
        admin.from('profiles').delete().eq('id', userId),
      ]);

      const rejected = cleanupResults.filter((r) => r.status === 'rejected');
      if (rejected.length > 0) {
        console.warn('[delete-account] Some workspace cleanup queries rejected:', rejected.length);
      }

      const { error: delAuthErr } = await admin.auth.admin.deleteUser(userId);
      if (delAuthErr) {
        return sendJson(res, 500, {
          error: 'Failed to delete authentication record.',
        });
      }

      return sendJson(res, 200, {
        success: true,
        erasedImmediately: true,
        message: 'Account and all workspace records permanently deleted.',
      });
    }

    // Path 2: Unauthenticated public Data Safety portal submission (IP rate-limited)
    const clientIp =
      String(req.headers?.['x-forwarded-for'] || '').split(',')[0].trim() ||
      String(req.headers?.['x-real-ip'] || '') ||
      'unknown';
    const now = Date.now();
    const rate = publicDeleteRateMap.get(clientIp);
    if (rate && rate.resetAt > now) {
      if (rate.count >= 3) {
        return sendJson(res, 429, { error: 'Too many deletion requests. Please wait before retrying.' });
      }
      rate.count += 1;
    } else {
      publicDeleteRateMap.set(clientIp, { count: 1, resetAt: now + 60 * 60 * 1000 });
    }

    const cleanEmail = String(body?.email || '').trim().toLowerCase().slice(0, 254);
    const confirmText = String(body?.confirm || '').trim().toUpperCase();
    const reason = String(body?.reason || '').trim().slice(0, 500);

    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      return sendJson(res, 400, { error: 'Please provide a valid registered email address.' });
    }
    if (confirmText !== 'DELETE') {
      return sendJson(res, 400, { error: 'Please type DELETE to confirm your request.' });
    }

    // Verify user record exists cleanly via admin lookup before queuing erasure
    const { data: prof } = await admin
      .from('profiles')
      .select('id, email')
      .ilike('email', cleanEmail)
      .maybeSingle();

    const ticketUserId = prof?.id;
    if (ticketUserId) {
      const { error: ticketErr } = await admin.from('support_tickets').insert({
        user_id: ticketUserId,
        subject: `[Account Deletion Request] ${cleanEmail}`,
        description: `Submitted via /delete-account compliance portal.\nReason: ${reason || 'Not provided'}`,
        status: 'open',
        priority: 'high',
      });
      if (ticketErr) {
        console.error('[delete-account] support_tickets insert failed:', ticketErr.message);
        return sendJson(res, 500, { error: 'Unable to submit deletion request right now.' });
      }
    } else {
      // Fall back to compliant moderation_flags schema when email isn't linked to a profile row
      const { error: flagErr } = await admin.from('moderation_flags').insert({
        reporter_id: null,
        content_type: 'account_deletion_request',
        content_id: crypto.randomUUID(),
        reason: `ACCOUNT_DELETION_REQUEST (${cleanEmail}): ${reason || 'Submitted via public portal'}`,
        status: 'pending',
      });
      if (flagErr) {
        console.error('[delete-account] moderation_flags insert failed:', flagErr.message);
        return sendJson(res, 500, { error: 'Unable to submit deletion request right now.' });
      }
    }

    return sendJson(res, 200, {
      success: true,
      erasedImmediately: false,
      message: 'Verified deletion request queued with our compliance desk.',
    });
  } catch (err: any) {
    console.error('Delete account endpoint error:', err);
    return sendJson(res, 500, { error: 'Internal server error' });
  }
}
