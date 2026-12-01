import type { VercelRequest, VercelResponse } from '@vercel/node';
import Razorpay from 'razorpay';
import {
  applyCorsHeaders,
  authenticateBearerUser,
  computeServerOrderQuote,
  extractUrlProjectRef,
  getSupabaseClients,
  sendJson,
  type CheckoutKind,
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
    return sendJson(res, 405, { error: 'Method not allowed. Only POST is supported.' });
  }

  const key_id = (process.env.RAZORPAY_KEY_ID || process.env.VITE_RAZORPAY_KEY_ID || '').trim();
  const key_secret = (process.env.RAZORPAY_KEY_SECRET || '').trim();

  if (!key_id || !key_secret) {
    console.error('Razorpay credentials missing from server environment');
    return sendJson(res, 500, { error: 'Razorpay credentials not configured on server' });
  }

  const auth = await authenticateBearerUser(req);
  if (!auth.user) {
    return sendJson(res, 401, { error: auth.error || 'Authentication required to create an order.' });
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

    const kind = (body?.kind || 'subscription') as CheckoutKind;
    const { admin, url, hasServiceRole } = getSupabaseClients();

    // Prevent taking live payments unless the server can write paid entitlements via Service Role
    if (!hasServiceRole && key_id.startsWith('rzp_live_')) {
      const ref = extractUrlProjectRef(url) || 'live Supabase project';
      return sendJson(res, 503, {
        error: `Billing fulfillment key missing: set SUPABASE_SERVICE_ROLE_KEY for ${ref} in Vercel / .env.local before accepting live payments.`,
      });
    }

    const quote = await computeServerOrderQuote(admin, {
      kind,
      plan: body?.plan,
      billingInterval: body?.billingInterval,
      packId: body?.packId,
      couponCode: body?.couponCode,
    });

    if ('error' in quote) {
      return sendJson(res, 400, { error: quote.error });
    }

    const razorpay = new Razorpay({
      key_id,
      key_secret,
    });

    const receiptSuffix = `${auth.user.id.slice(0, 6)}_${Date.now().toString(36)}`;
    const orderNotes: Record<string, string> = {
      kind: quote.kind,
      userId: auth.user.id,
      expectedAmountInr: String(quote.amountInr),
    };
    if ('plan' in quote && quote.plan) orderNotes.plan = quote.plan;
    if ('billingInterval' in quote && quote.billingInterval) {
      orderNotes.billingInterval = quote.billingInterval;
    }
    if ('packId' in quote && quote.packId) {
      orderNotes.packId = quote.packId;
      orderNotes.credits = String(quote.credits);
    }
    if (quote.couponCode) orderNotes.couponCode = quote.couponCode;

    const order = await razorpay.orders.create({
      amount: quote.amountInPaise,
      currency: 'INR',
      receipt: `tf_${receiptSuffix}`.slice(0, 40),
      notes: orderNotes,
    });

    return sendJson(res, 200, {
      order_id: order.id,
      key_id,
      amount: order.amount,
      currency: order.currency,
      description: quote.description,
      appliedCoupon: quote.couponCode || null,
    });
  } catch (error: any) {
    console.error('Razorpay order creation error:', error);

    if (
      error?.statusCode === 401 ||
      (error?.error?.code === 'BAD_REQUEST_ERROR' && error?.message?.includes('auth'))
    ) {
      return sendJson(res, 401, {
        error: 'Razorpay authentication failed. Please verify API keys.',
      });
    }

    return sendJson(res, 500, {
      error: error?.error?.description || error?.message || 'Failed to create Razorpay order',
    });
  }
}
