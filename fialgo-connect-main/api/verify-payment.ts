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

  const key_id = (process.env.RAZORPAY_KEY_ID || process.env.VITE_RAZORPAY_KEY_ID || '').trim();
  const key_secret = (process.env.RAZORPAY_KEY_SECRET || '').trim();

  if (!key_id || !key_secret) {
    console.error('Razorpay credentials missing from server environment');
    return sendJson(res, 500, { success: false, error: 'Razorpay secret not configured on server' });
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
    if (orderNotes.userId && orderNotes.userId !== auth.user.id) {
      return sendJson(res, 403, {
        success: false,
        error: 'Payment order does not belong to the signed-in user.',
      });
    }

    if (
      !payment ||
      payment.order_id !== razorpay_order_id ||
      !['captured', 'authorized'].includes(String(payment.status))
    ) {
      return sendJson(res, 400, {
        success: false,
        error: `Payment is not captured (status: ${payment?.status || 'unknown'}).`,
      });
    }

    if (Number(payment.amount) !== Number(order.amount)) {
      return sendJson(res, 400, {
        success: false,
        error: 'Paid amount does not match server order amount.',
      });
    }

    // 3. Fulfill entitlement in Supabase using service role client (with userClient fallback)
    const { admin, hasServiceRole } = getSupabaseClients();
    const dbClient = (hasServiceRole && admin) ? admin : (auth.userClient || admin);

    if (!dbClient) {
      console.error('No Supabase client available for fulfillment — check SUPABASE_URL and SUPABASE_ANON_KEY env vars');
      return sendJson(res, 500, { success: false, error: 'Database configuration missing on server' });
    }

    const fulfillment = await fulfillVerifiedPayment({
      client: dbClient,
      userId: auth.user.id,
      paymentId: razorpay_payment_id,
      orderId: razorpay_order_id,
      amountInr: Math.round(Number(payment.amount) / 100),
      notes: orderNotes,
    });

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
      error: error?.message || 'Internal server error during verification',
    });
  }
}
