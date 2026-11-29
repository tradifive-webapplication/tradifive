import type { VercelRequest, VercelResponse } from '@vercel/node';
import Razorpay from 'razorpay';
import {
  applyCorsHeaders,
  authenticateBearerUser,
  getSupabaseClients,
  sendJson,
} from './_paymentCatalog.js';

/**
 * Admin-authorized Razorpay refund endpoint.
 * Verifies caller is an authenticated admin in `profiles`, issues refund via Razorpay,
 * updates `billing_history.status = 'refunded'`, and reverts target user to `'starter'`.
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
    const { data: callerProfile } = await admin
      .from('profiles')
      .select('is_admin')
      .eq('id', auth.user.id)
      .maybeSingle();

    if (!(callerProfile as any)?.is_admin) {
      return sendJson(res, 403, { error: 'Admin access required to process refunds.' });
    }

    let body = req.body;
    if (typeof body === 'string') {
      body = JSON.parse(body);
    }

    const { paymentId, reason, ticketId } = body || {};
    if (!paymentId || !String(paymentId).startsWith('pay_')) {
      return sendJson(res, 400, { error: 'Valid Razorpay paymentId (pay_...) is required' });
    }

    const razorpay = new Razorpay({ key_id, key_secret });
    const refund = await razorpay.payments.refund(String(paymentId), {
      speed: 'normal',
      notes: {
        processedBy: auth.user.id,
        reason: String(reason || 'Support refund request'),
      },
    });

    const { data: invoice } = await admin
      .from('billing_history')
      .select('id, user_id')
      .eq('stripe_payment_id', String(paymentId))
      .maybeSingle();

    if (invoice) {
      await admin
        .from('billing_history')
        .update({ status: 'refunded' })
        .eq('id', invoice.id);

      await admin
        .from('profiles')
        .update({
          subscription_status: 'starter',
          plan_type: 'starter',
          is_pro: false,
          next_billing_at: null,
        })
        .eq('id', invoice.user_id);
    }

    if (ticketId) {
      await admin
        .from('support_tickets')
        .update({ status: 'resolved' })
        .eq('id', String(ticketId));
    }

    return sendJson(res, 200, {
      success: true,
      refundId: refund.id,
      status: refund.status,
      amount: refund.amount,
    });
  } catch (err: any) {
    console.error('Process refund error:', err);
    return sendJson(res, 500, {
      error: err?.error?.description || err?.message || 'Failed to process Razorpay refund',
    });
  }
}
