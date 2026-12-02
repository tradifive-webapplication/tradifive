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

const MAX_WEBHOOK_BYTES = 1024 * 1024;
const processedWebhookEvents = new Set<string>();

async function readRawBody(req: any): Promise<string> {
  if (typeof req.body === 'string') return req.body;
  if (Buffer.isBuffer(req.body)) return req.body.toString('utf8');
  if (req.rawBody && Buffer.isBuffer(req.rawBody)) return req.rawBody.toString('utf8');

  return await new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: any) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf8');
      total += buf.length;
      if (total > MAX_WEBHOOK_BYTES) {
        reject(new Error('Webhook payload exceeded maximum allowed size'));
        return;
      }
      chunks.push(buf);
    });
    req.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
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
    const eventId = String(req.headers?.['x-razorpay-event-id'] || '').trim();
    if (eventId) {
      if (processedWebhookEvents.has(eventId)) {
        return sendJson(res, 200, { received: true, deduplicated: true });
      }
      processedWebhookEvents.add(eventId);
      if (processedWebhookEvents.size > 5000) {
        const oldest = processedWebhookEvents.values().next().value;
        if (oldest) processedWebhookEvents.delete(oldest);
      }
    }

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

      if (!orderId || !paymentId) {
        return sendJson(res, 400, { error: 'Webhook missing order_id or payment_id' });
      }

      // Never trust client-supplied payment.notes: always resolve authoritative order notes
      let authoritativeOrder = orderEntity?.notes?.userId ? orderEntity : null;
      if (!authoritativeOrder) {
        if (!key_id || !key_secret) {
          return sendJson(res, 500, { error: 'Razorpay credentials missing to verify order notes' });
        }
        const rzp = new Razorpay({ key_id, key_secret });
        authoritativeOrder = await rzp.orders.fetch(orderId);
      }

      const notes = (authoritativeOrder?.notes || {}) as Record<string, string>;
      if (
        payment?.amount &&
        authoritativeOrder?.amount &&
        Number(payment.amount) !== Number(authoritativeOrder.amount)
      ) {
        return sendJson(res, 400, { error: 'Payment amount mismatch against authoritative order' });
      }

      if (notes?.userId && paymentId && orderId) {
        await fulfillVerifiedPayment({
          client: admin,
          userId: notes.userId,
          paymentId,
          orderId,
          amountInr: Math.round(Number(payment?.amount || authoritativeOrder?.amount || 0) / 100),
          notes,
        });
      }
    } else if (eventType === 'refund.processed' || eventType === 'refund.created') {
      const refund = event?.payload?.refund?.entity;
      const paymentId = refund?.payment_id;
      if (paymentId) {
        const { data: inv } = await admin
          .from('billing_history')
          .select('id, user_id, created_at')
          .eq('stripe_payment_id', paymentId)
          .maybeSingle();

        if (inv) {
          await admin
            .from('billing_history')
            .update({ status: 'refunded' })
            .eq('id', inv.id);

          const { data: newerPaid } = await admin
            .from('billing_history')
            .select('id, period_end')
            .eq('user_id', inv.user_id)
            .eq('status', 'paid')
            .gt('created_at', inv.created_at)
            .order('created_at', { ascending: false })
            .limit(1)
            .maybeSingle();

          const hasActiveNewer =
            newerPaid &&
            (!(newerPaid as any).period_end ||
              new Date((newerPaid as any).period_end).getTime() > Date.now());

          if (!hasActiveNewer) {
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
              .eq('id', inv.user_id);
          }
        }
      }
    }

    return sendJson(res, 200, { received: true });
  } catch (err: any) {
    console.error('Razorpay webhook error:', err);
    return sendJson(res, 500, { error: 'Webhook processing error' });
  }
}
