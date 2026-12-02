import type { VercelRequest, VercelResponse } from '@vercel/node';
import Razorpay from 'razorpay';
import {
  applyCorsHeaders,
  authenticateBearerUser,
  getSupabaseClients,
  sendJson,
} from './_paymentCatalog.js';

const ALLOWED_ADMIN_ROLES = new Set([
  'super_admin',
  'finance_admin',
  'ceo',
  'admin',
]);

async function isAuthorizedAdmin(admin: any, userId: string): Promise<boolean> {
  const { data: callerProfile } = await admin
    .from('profiles')
    .select('is_admin, role')
    .eq('id', userId)
    .maybeSingle();

  if ((callerProfile as any)?.is_admin === true) return true;
  if (ALLOWED_ADMIN_ROLES.has(String((callerProfile as any)?.role || '').toLowerCase())) {
    return true;
  }

  const { data: adminProf } = await admin
    .from('admin_profiles')
    .select('role, is_active')
    .eq('id', userId)
    .eq('is_active', true)
    .maybeSingle();

  return ALLOWED_ADMIN_ROLES.has(String((adminProf as any)?.role || '').toLowerCase());
}

/**
 * Admin-authorized Razorpay refund endpoint.
 * Verifies caller is an authenticated admin, issues refund via Razorpay,
 * updates `billing_history.status = 'refunded'`, reverts target user to `'starter'`
 * with 5 daily AI credits, and resolves/notifies any linked support ticket.
 */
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

  const key_id = (process.env.RAZORPAY_KEY_ID || process.env.VITE_RAZORPAY_KEY_ID || '').trim();
  const key_secret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
  if (!key_id || !key_secret) {
    return sendJson(res, 500, { error: 'Razorpay credentials missing on server' });
  }

  const auth = await authenticateBearerUser(req);
  if (!auth.user) {
    return sendJson(res, 401, { error: auth.error || 'Authentication required' });
  }

  const { admin, hasServiceRole } = getSupabaseClients();
  if (!admin || !hasServiceRole) {
    return sendJson(res, 500, { error: 'SUPABASE_SERVICE_ROLE_KEY not configured on server' });
  }

  try {
    const authorized = await isAuthorizedAdmin(admin, auth.user.id);
    if (!authorized) {
      return sendJson(res, 403, { error: 'Admin access required to process refunds.' });
    }

    let body = req.body;
    if (typeof body === 'string') {
      body = JSON.parse(body);
    }

    const { paymentId: rawPaymentId, reason, ticketId, userId: rawTargetUserId } = body || {};
    let resolvedUserId = rawTargetUserId ? String(rawTargetUserId) : '';

    if (ticketId && !resolvedUserId) {
      const { data: ticketRow } = await admin
        .from('support_tickets')
        .select('user_id')
        .eq('id', String(ticketId))
        .maybeSingle();
      if ((ticketRow as any)?.user_id) {
        resolvedUserId = String((ticketRow as any).user_id);
      }
    }

    const razorpay = new Razorpay({ key_id, key_secret });
    let paymentId = rawPaymentId ? String(rawPaymentId).trim() : '';

    // Auto-resolve latest captured payment if admin submitted from a refund ticket without explicit pay_ ID
    if (!paymentId && resolvedUserId) {
      const { data: latestPaidInv } = await admin
        .from('billing_history')
        .select('stripe_payment_id')
        .eq('user_id', resolvedUserId)
        .eq('status', 'paid')
        .like('stripe_payment_id', 'pay_%')
        .order('created_at', { ascending: false })
        .limit(1)
        .maybeSingle();

      if ((latestPaidInv as any)?.stripe_payment_id) {
        paymentId = String((latestPaidInv as any).stripe_payment_id);
      } else {
        const thirtyDaysAgoSec = Math.floor(Date.now() / 1000) - 30 * 24 * 60 * 60;
        const pays = await razorpay.payments.all({ count: 30, from: thirtyDaysAgoSec });
        for (const p of pays?.items || []) {
          if (!p || p.status !== 'captured') continue;
          const pNotes = (p.notes || {}) as Record<string, string>;
          if (pNotes.userId === resolvedUserId) {
            paymentId = p.id;
            break;
          }
          if (p.order_id) {
            const ord = await razorpay.orders.fetch(p.order_id).catch(() => null);
            if ((ord?.notes as any)?.userId === resolvedUserId) {
              paymentId = p.id;
              break;
            }
          }
        }
      }
    }

    if (!paymentId || !paymentId.startsWith('pay_')) {
      return sendJson(res, 400, { error: 'Valid Razorpay paymentId (pay_...) is required or no captured payment found for user.' });
    }

    const { data: invoice } = await admin
      .from('billing_history')
      .select('id, user_id, status')
      .eq('stripe_payment_id', paymentId)
      .maybeSingle();

    if (invoice && String((invoice as any).status || '').toLowerCase() === 'refunded') {
      return sendJson(res, 409, { error: 'This payment has already been refunded.' });
    }

    if (resolvedUserId && invoice && (invoice as any).user_id !== resolvedUserId) {
      return sendJson(res, 403, { error: 'Payment does not belong to the specified ticket/user.' });
    }

    // Verify ownership via Razorpay order if no local invoice matched
    if (!invoice && resolvedUserId) {
      const rzpPay = await razorpay.payments.fetch(paymentId).catch(() => null);
      const rzpOrd = rzpPay?.order_id ? await razorpay.orders.fetch(rzpPay.order_id).catch(() => null) : null;
      const ownerId = (rzpOrd?.notes as any)?.userId;
      if (!ownerId || ownerId !== resolvedUserId) {
        return sendJson(res, 403, { error: 'Razorpay payment does not match target user ownership.' });
      }
    }

    const refund = await razorpay.payments.refund(paymentId, {
      speed: 'normal',
      notes: {
        processedBy: auth.user.id,
        reason: String(reason || 'Support refund request').slice(0, 250),
      },
    });

    const targetProfileId = (invoice as any)?.user_id || resolvedUserId;

    if (invoice) {
      await admin
        .from('billing_history')
        .update({ status: 'refunded' })
        .eq('id', (invoice as any).id);
    }

    if (targetProfileId) {
      await admin
        .from('profiles')
        .update({
          subscription_status: 'starter',
          plan_type: 'starter',
          is_pro: false,
          next_billing_at: null,
          ai_credits_max: 5,
          ai_credits_remaining: 5,
        })
        .eq('id', targetProfileId);
    }

    if (ticketId) {
      const amountInr = (Number(refund.amount || 0) / 100).toFixed(2);
      await admin
        .from('ticket_replies')
        .insert({
          ticket_id: String(ticketId),
          admin_id: auth.user.id,
          message: `Refund of INR ${amountInr} issued via Razorpay (Refund ID: ${refund.id}, Payment: ${paymentId}). Your plan has reverted to Standard.`,
        })
        .then(() => undefined, () => undefined);

      await admin
        .from('support_tickets')
        .update({ status: 'resolved' })
        .eq('id', String(ticketId));
    }

    await admin
      .from('audit_logs')
      .insert({
        user_id: auth.user.id,
        action: 'admin_refund_issued',
        details: { paymentId, refundId: refund.id, targetProfileId, ticketId: ticketId || null },
      })
      .then(() => undefined, () => undefined);

    return sendJson(res, 200, {
      success: true,
      refundId: refund.id,
      paymentId,
      status: refund.status,
      amount: refund.amount,
    });
  } catch (err: any) {
    console.error('Process refund error:', err);
    return sendJson(res, 500, {
      error: 'Failed to process Razorpay refund. Check server logs.',
    });
  }
}
