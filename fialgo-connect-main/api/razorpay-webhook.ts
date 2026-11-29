import type { VercelRequest, VercelResponse } from '@vercel/node';
import crypto from 'crypto';
import Razorpay from 'razorpay';
import {
  fulfillVerifiedPayment,
  getSupabaseClients,
  sendJson,
} from './_paymentCatalog.js';

export const config = {
  api: {
    bodyParser: false,
  },
};

async function readRawBody(req: any): Promise<string> {
  if (typeof req.body === 'string') return req.body;
  if (Buffer.isBuffer(req.body)) return req.body.toString('utf8');
  if (req.body && typeof req.body === 'object') return JSON.stringify(req.body);

  return await new Promise((resolve, reject) => {
    let data = '';
    req.on('data', (chunk: any) => {
      data += chunk;
    });
    req.on('end', () => resolve(data));
    req.on('error', reject);
  });
}

export default async function handler(req: VercelRequest | any, res: VercelResponse | any) {
  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method not allowed' });
  }

  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
  const key_id = process.env.RAZORPAY_KEY_ID || process.env.VITE_RAZORPAY_KEY_ID;
  const key_secret = process.env.RAZORPAY_KEY_SECRET;

  if (!webhookSecret) {
    console.error('RAZORPAY_WEBHOOK_SECRET is missing');
    return sendJson(res, 500, { error: 'Webhook secret not configured' });
  }

  try {
    const rawBody = await readRawBody(req);
    const sig = String(req.headers['x-razorpay-signature'] || '');
    if (!sig) {
      return sendJson(res, 400, { error: 'Missing X-Razorpay-Signature header' });
    }

    const expected = crypto
      .createHmac('sha256', webhookSecret)
      .update(rawBody)
      .digest('hex');

    const a = Buffer.from(expected, 'utf8');
    const b = Buffer.from(sig, 'utf8');
    if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
      return sendJson(res, 400, { error: 'Invalid webhook signature' });
    }

    const event = JSON.parse(rawBody || '{}');
    const { admin, hasServiceRole } = getSupabaseClients();
    if (!admin || !hasServiceRole) {
      return sendJson(res, 500, { error: 'SUPABASE_SERVICE_ROLE_KEY not configured for webhooks' });
    }

    const eventType = event?.event;
    if (eventType === 'payment.captured' || eventType === 'order.paid') {
      const payment = event?.payload?.payment?.entity;
      const orderEntity = event?.payload?.order?.entity;
      const orderId = payment?.order_id || orderEntity?.id;
      const paymentId = payment?.id;

      let notes = (orderEntity?.notes || payment?.notes || {}) as Record<string, string>;
      if ((!notes?.userId || !notes?.kind) && orderId && key_id && key_secret) {
        const rzp = new Razorpay({ key_id, key_secret });
        const fetchedOrder = await rzp.orders.fetch(orderId);
        notes = (fetchedOrder?.notes || {}) as Record<string, string>;
      }

      if (notes?.userId && paymentId && orderId) {
        await fulfillVerifiedPayment({
          client: admin,
          userId: notes.userId,
          paymentId,
          orderId,
          amountInr: Math.round(Number(payment?.amount || orderEntity?.amount || 0) / 100),
          notes,
        });
      }
    } else if (eventType === 'refund.processed' || eventType === 'refund.created') {
      const refund = event?.payload?.refund?.entity;
      const paymentId = refund?.payment_id;
      if (paymentId) {
        const { data: inv } = await admin
          .from('billing_history')
          .select('id, user_id')
          .eq('stripe_payment_id', paymentId)
          .maybeSingle();

        if (inv) {
          await admin
            .from('billing_history')
            .update({ status: 'refunded' })
            .eq('id', inv.id);

          await admin
            .from('profiles')
            .update({
              subscription_status: 'starter',
              plan_type: 'starter',
              is_pro: false,
              next_billing_at: null,
            })
            .eq('id', inv.user_id);
        }
      }
    }

    return sendJson(res, 200, { received: true });
  } catch (err: any) {
    console.error('Razorpay webhook error:', err);
    return sendJson(res, 500, { error: err?.message || 'Webhook processing error' });
  }
}
