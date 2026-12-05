import type { VercelRequest, VercelResponse } from '@vercel/node';
import crypto from 'crypto';
import Razorpay from 'razorpay';
import {
  applyCorsHeaders,
  authenticateBearerUser,
  fulfillVerifiedPayment,
  getSupabaseClients,
  sendJson,
} from './_paymentCatalog.js';
import { activateReferralOnPaidPlan } from './_referralHelper.js';

const reconcileCooldowns = new Map<string, number>();

export default async function handler(req: VercelRequest | any, res: VercelResponse | any) {
  applyCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    if (typeof res.status === 'function') {
      return res.status(200).end();
    }
    res.statusCode = 200;
    return res.end();
  }

  if (req.method !== 'POST') {
    return sendJson(res, 405, { success: false, error: 'Method not allowed. Only POST is supported.' });
  }

  const auth = await authenticateBearerUser(req);
  if (!auth.user) {
    return sendJson(res, 401, {
      success: false,
      error: auth.error || 'Authentication required to verify payment.',
    });
  }

  try {
    let body = req.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch {
        return sendJson(res, 400, { success: false, error: 'Invalid JSON body' });
      }
    }

    // Server-side downgrade / cancel handler (never permits unpaid upgrades)
    if (body?.action === 'downgrade' || body?.action === 'cancel') {
      const requestedPlan =
        body.action === 'cancel'
          ? 'starter'
          : String(body?.targetPlan || 'starter').toLowerCase();
      if (!['starter', 'pro'].includes(requestedPlan)) {
        return sendJson(res, 400, { success: false, error: 'Invalid target downgrade plan.' });
      }

      const { admin, hasServiceRole } = getSupabaseClients();
      if (!admin || !hasServiceRole) {
        return sendJson(res, 500, { success: false, error: 'Billing service role not configured on server.' });
      }

      const { data: currentProfile, error: profErr } = await admin
        .from('profiles')
        .select('subscription_status, plan_type, ai_credits_remaining')
        .eq('id', auth.user.id)
        .maybeSingle();

      if (profErr) {
        return sendJson(res, 500, { success: false, error: 'Unable to load current subscription status.' });
      }

      const rank = (p?: string | null) => {
        const s = String(p || 'starter').toLowerCase();
        if (s === 'elite' || s === 'advanced' || s === 'institutional') return 2;
        if (s === 'pro' || s === 'intermediate') return 1;
        return 0;
      };

      const currentPlan = currentProfile?.subscription_status || currentProfile?.plan_type || 'starter';
      const currentRank = rank(currentPlan);
      const targetRank = rank(requestedPlan);

      if (body.action === 'downgrade' && targetRank >= currentRank) {
        return sendJson(res, 403, {
          success: false,
          error: 'Plan upgrades require verified payment checkout.',
        });
      }
      if (targetRank > currentRank) {
        return sendJson(res, 403, {
          success: false,
          error: 'Plan upgrades require verified payment checkout.',
        });
      }

      const limits: Record<string, number> = { starter: 5, pro: 50 };
      const nextMax = limits[requestedPlan] ?? 5;
      const nextRemaining = Math.min(
        Math.max(0, Number(currentProfile?.ai_credits_remaining ?? nextMax)),
        nextMax
      );
      const nowIso = new Date().toISOString();

      const { error: updateErr } = await admin
        .from('profiles')
        .update({
          subscription_status: requestedPlan,
          plan_type: requestedPlan,
          is_pro: requestedPlan !== 'starter',
          next_billing_at: requestedPlan === 'starter' ? null : undefined,
          ai_credits_max: nextMax,
          ai_credits_remaining: nextRemaining,
        })
        .eq('id', auth.user.id);

      if (updateErr) {
        return sendJson(res, 500, { success: false, error: updateErr.message || 'Failed to update plan.' });
      }

      const statusLabel = body.action === 'cancel' ? 'canceled' : 'downgraded';
      await admin
        .from('billing_history')
        .insert({
          user_id: auth.user.id,
          plan: requestedPlan,
          amount: 0,
          currency: 'INR',
          status: statusLabel,
          period_start: nowIso,
          period_end: null,
          stripe_payment_id: `TF_${statusLabel.toUpperCase()}_${requestedPlan.toUpperCase()}_${Date.now()}`,
          created_at: nowIso,
        })
        .then(() => undefined, () => undefined);

      return sendJson(res, 200, {
        success: true,
        plan: requestedPlan,
        creditsMax: nextMax,
        creditsRemaining: nextRemaining,
        status: statusLabel,
      });
    }

    if (body?.action === 'reconcile_recent') {
      const nowMs = Date.now();
      const prevSync = reconcileCooldowns.get(auth.user.id) || 0;
      if (nowMs - prevSync < 60_000) {
        return sendJson(res, 429, {
          success: false,
          error: 'Please wait a moment before reconciling recent payments again.',
        });
      }
      reconcileCooldowns.set(auth.user.id, nowMs);

      const key_id = (process.env.RAZORPAY_KEY_ID || process.env.VITE_RAZORPAY_KEY_ID || '').trim();
      const key_secret = (process.env.RAZORPAY_KEY_SECRET || '').trim();
      if (!key_id || !key_secret) {
        return sendJson(res, 500, { success: false, error: 'Razorpay credentials not configured on server' });
      }

      const razorpay = new Razorpay({ key_id, key_secret });
      const thirtyDaysAgoSec = Math.floor(Date.now() / 1000) - 30 * 24 * 60 * 60;
      const pays = await razorpay.payments.all({ count: 15, from: thirtyDaysAgoSec });

      let matchedPayment: any = null;
      let matchedOrder: any = null;

      for (const p of pays?.items || []) {
        if (!p || !['captured', 'authorized'].includes(String(p.status)) || !p.order_id) continue;
        const ord = await razorpay.orders.fetch(p.order_id).catch(() => null);
        const oNotes = (ord?.notes || {}) as Record<string, string>;
        if (oNotes.userId && oNotes.userId === auth.user.id) {
          matchedPayment = p;
          matchedOrder = ord;
          break;
        }
      }

      if (!matchedPayment || !matchedOrder) {
        return sendJson(res, 404, {
          success: false,
          error: 'No captured Razorpay payment found for your account in the last 30 days.',
        });
      }

      if (String(matchedPayment.status) === 'authorized') {
        const cap = await razorpay.payments.capture(
          matchedPayment.id,
          Number(matchedOrder.amount),
          String(matchedOrder.currency || 'INR')
        );
        if (String((cap as any)?.status) !== 'captured') {
          return sendJson(res, 400, { success: false, error: 'Authorized payment could not be captured.' });
        }
      }

      const { admin, hasServiceRole } = getSupabaseClients();
      if (!admin || !hasServiceRole) {
        return sendJson(res, 503, { success: false, error: 'Billing service configuration unavailable.' });
      }

      const fulfillment = await fulfillVerifiedPayment({
        client: admin,
        userId: auth.user.id,
        paymentId: matchedPayment.id,
        orderId: matchedOrder.id,
        amountInr: Math.round(Number(matchedPayment.amount) / 100),
        notes: (matchedOrder.notes || {}) as Record<string, string>,
      });

      return sendJson(res, 200, {
        success: true,
        message: 'Verified purchase synchronized and activated.',
        order_id: matchedOrder.id,
        payment_id: matchedPayment.id,
        fulfillment,
      });
    }

    const key_id = (process.env.RAZORPAY_KEY_ID || process.env.VITE_RAZORPAY_KEY_ID || '').trim();
    const key_secret = (process.env.RAZORPAY_KEY_SECRET || '').trim();

    if (!key_id || !key_secret) {
      console.error('Razorpay credentials missing from server environment');
      return sendJson(res, 500, { success: false, error: 'Razorpay secret not configured on server' });
    }

    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = body || {};

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
      return sendJson(res, 400, {
        success: false,
        error:
          'Missing required payment verification parameters (razorpay_order_id, razorpay_payment_id, razorpay_signature)',
      });
    }

    // 1. Verify Razorpay HMAC signature
    const payload = `${razorpay_order_id}|${razorpay_payment_id}`;
    const expectedSignature = crypto
      .createHmac('sha256', key_secret)
      .update(payload)
      .digest('hex');

    const expectedBuffer = Buffer.from(expectedSignature, 'utf-8');
    const signatureBuffer = Buffer.from(String(razorpay_signature), 'utf-8');

    const isMatch =
      expectedBuffer.length === signatureBuffer.length &&
      crypto.timingSafeEqual(expectedBuffer, signatureBuffer);

    if (!isMatch) {
      console.warn('Razorpay signature mismatch for order:', razorpay_order_id);
      return sendJson(res, 400, {
        success: false,
        error: 'Payment verification failed: Signature mismatch. Order will not be fulfilled.',
      });
    }

    // 2. Fetch authoritative order & payment from Razorpay to verify ownership & amount
    const razorpay = new Razorpay({ key_id, key_secret });
    const [order, payment] = await Promise.all([
      razorpay.orders.fetch(razorpay_order_id),
      razorpay.payments.fetch(razorpay_payment_id),
    ]);

    const orderNotes = (order?.notes || {}) as Record<string, string>;
    if (!orderNotes.userId || orderNotes.userId !== auth.user.id) {
      return sendJson(res, 403, {
        success: false,
        error: 'Payment order does not belong to the signed-in user.',
      });
    }

    if (!payment || payment.order_id !== razorpay_order_id) {
      return sendJson(res, 400, {
        success: false,
        error: 'Payment does not match Razorpay order.',
      });
    }

    let finalPaymentStatus = String(payment.status || '');
    if (finalPaymentStatus === 'authorized') {
      try {
        const captured = await razorpay.payments.capture(
          razorpay_payment_id,
          Number(order.amount),
          String(order.currency || 'INR')
        );
        finalPaymentStatus = String((captured as any)?.status || '');
      } catch (capErr: any) {
        console.error('Razorpay capture failed:', capErr?.message);
        return sendJson(res, 400, {
          success: false,
          error: 'Payment was authorized but failed to capture.',
        });
      }
    }

    if (finalPaymentStatus !== 'captured') {
      return sendJson(res, 400, {
        success: false,
        error: `Payment is not captured (status: ${finalPaymentStatus || 'unknown'}).`,
      });
    }

    if (Number(payment.amount) !== Number(order.amount)) {
      return sendJson(res, 400, {
        success: false,
        error: 'Paid amount does not match server order amount.',
      });
    }

    // 3. Fulfill entitlement in Supabase strictly via service role client
    const { admin, hasServiceRole } = getSupabaseClients();
    if (!hasServiceRole || !admin) {
      console.error('Missing SUPABASE_SERVICE_ROLE_KEY for payment verification');
      return sendJson(res, 503, { success: false, error: 'Billing service configuration unavailable.' });
    }

    const fulfillment = await fulfillVerifiedPayment({
      client: admin,
      userId: auth.user.id,
      paymentId: razorpay_payment_id,
      orderId: razorpay_order_id,
      amountInr: Math.round(Number(payment.amount) / 100),
      notes: orderNotes,
    });

    if (fulfillment?.kind === 'subscription' && fulfillment?.planId) {
      await activateReferralOnPaidPlan(admin, {
        referredUserId: auth.user.id,
        planId: fulfillment.planId,
      }).catch(() => {});
    }

    return sendJson(res, 200, {
      success: true,
      message: 'Payment verified and entitlement activated.',
      order_id: razorpay_order_id,
      payment_id: razorpay_payment_id,
      fulfillment,
    });
  } catch (error: any) {
    console.error('Payment verification error:', error);
    return sendJson(res, 500, {
      success: false,
      error: 'Internal server error during payment verification.',
    });
  }
}
