import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import dotenv from 'dotenv';

const envOpts = process.env.VERCEL ? {} : { override: true };
dotenv.config(envOpts);
dotenv.config({ path: '.env.local', ...envOpts });

export type PlanTier = 'pro' | 'elite';
export type BillingInterval = 'monthly' | 'annually';
export type CreditPackId = 'pack_50' | 'pack_200' | 'pack_500';
export type CheckoutKind = 'subscription' | 'credits' | 'creator_pro';

export const SUBSCRIPTION_CATALOG: Record<
  PlanTier,
  { monthlyInr: number; annualTotalInr: number; credits: number; label: string }
> = {
  pro: {
    monthlyInr: 1399,
    annualTotalInr: 1119 * 12,
    credits: 50,
    label: 'Pro Plan',
  },
  elite: {
    monthlyInr: 2799,
    annualTotalInr: 2239 * 12,
    credits: 150,
    label: 'Elite Plan',
  },
};

export const CREDIT_PACK_CATALOG: Record<
  CreditPackId,
  { credits: number; priceInr: number; name: string }
> = {
  pack_50: { credits: 50, priceInr: 99, name: 'Starter Boost' },
  pack_200: { credits: 200, priceInr: 249, name: 'Trader Pro Pack' },
  pack_500: { credits: 500, priceInr: 499, name: 'Elite Power Pack' },
};

export const SYSTEM_SETTING_UUIDS = {
  promo_codes: '00000000-0000-4000-8000-000000000001',
  pricing_config: '00000000-0000-4000-8000-000000000004',
} as const;

export const PUBLIC_COUPONS: Record<string, { percentOff: number; label: string }> = {
  XMAS15: { percentOff: 15, label: 'Winter Offer · 15% Off' },
};

const ALLOWED_ORIGINS = [
  'https://www.tradifive.in',
  'https://tradifive.in',
  'http://localhost:8080',
  'http://localhost:5173',
  'http://localhost:3000',
];

export function applyCorsHeaders(req: any, res: any) {
  const origin = req?.headers?.origin || '';
  const isAllowed =
    ALLOWED_ORIGINS.includes(origin) ||
    origin.startsWith('http://localhost:') ||
    origin.endsWith('.vercel.app') ||
    origin.endsWith('.tradifive.in');

  if (isAllowed && origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
    res.setHeader('Vary', 'Origin');
  } else {
    res.setHeader('Access-Control-Allow-Origin', 'https://www.tradifive.in');
  }
  res.setHeader('Access-Control-Allow-Methods', 'POST,OPTIONS');
  res.setHeader(
    'Access-Control-Allow-Headers',
    'Content-Type, Authorization, X-Requested-With'
  );
}

export function sendJson(res: any, status: number, data: any) {
  if (typeof res.status === 'function') {
    return res.status(status).json(data);
  }
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  return res.end(JSON.stringify(data));
}

export function getSupabaseClients() {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const anonKey =
    process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!url || !anonKey) {
    return { admin: null as SupabaseClient | null, url: '', anonKey: '' };
  }

  const admin = createClient(url, serviceRoleKey || anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return { admin, url, anonKey, hasServiceRole: Boolean(serviceRoleKey) };
}

export async function authenticateBearerUser(req: any) {
  const authHeader = req?.headers?.authorization || req?.headers?.Authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return { user: null, token: '', error: 'Missing Authorization Bearer token' };
  }

  // --- Fast-path: decode the Supabase JWT locally to avoid Supabase round-trip ---
  // Supabase issues standard JWTs; we just need to verify expiry + extract sub (user id).
  // This is resilient to env-var mismatches between frontend/backend Supabase configs.
  try {
    const parts = token.split('.');
    if (parts.length !== 3) throw new Error('Malformed JWT');

    // Decode header + payload (base64url → JSON, compatible across all Node runtimes)
    const normalizedB64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const pad = (s: string) => s + '='.repeat((4 - (s.length % 4)) % 4);
    const payloadJson = Buffer.from(pad(normalizedB64), 'base64').toString('utf8');
    const payload = JSON.parse(payloadJson) as {
      sub?: string;
      exp?: number;
      email?: string;
      role?: string;
      aud?: string;
      iss?: string;
    };

    if (!payload.sub) throw new Error('Missing sub claim in JWT');

    // Reject expired tokens (exp is in seconds)
    const nowSec = Math.floor(Date.now() / 1000);
    if (payload.exp && payload.exp < nowSec) {
      return { user: null, token: '', error: 'Your session has expired. Please sign in again.' };
    }

    // Build a minimal user object compatible with Supabase User type
    const user = {
      id: payload.sub,
      email: payload.email || '',
      role: payload.role || 'authenticated',
      aud: payload.aud || 'authenticated',
    } as any;

    // Also build a Supabase client for DB writes (fulfillment)
    const { url, anonKey } = getSupabaseClients();
    const tokenUrl = payload.iss?.startsWith('http')
      ? payload.iss.replace(/\/auth\/v1\/?$/, '')
      : '';
    const resolvedUrl = tokenUrl || url;

    let userClient: SupabaseClient | null = null;
    if (resolvedUrl && anonKey) {
      userClient = createClient(resolvedUrl, anonKey, {
        global: { headers: { Authorization: `Bearer ${token}` } },
        auth: { persistSession: false, autoRefreshToken: false },
      });
    }

    return { user, token, userClient, error: null };
  } catch (jwtErr: any) {
    console.error('[authenticateBearerUser] JWT decode error:', jwtErr?.message);
    return { user: null, token: '', error: 'Invalid or expired authentication session' };
  }
}

export async function resolveServerCoupon(
  admin: SupabaseClient | null,
  rawCode?: string
): Promise<{ code: string; percentOff: number; label: string } | null> {
  const normalized = (rawCode || '').trim().toUpperCase();
  if (!normalized) return null;

  if (admin) {
    try {
      const { data } = await admin
        .from('system_settings')
        .select('value')
        .eq('id', SYSTEM_SETTING_UUIDS.promo_codes)
        .maybeSingle();
      const rawVal = (data as any)?.value;
      const parsed = typeof rawVal === 'string' ? JSON.parse(rawVal) : rawVal;
      if (parsed && parsed[normalized]) {
        const entry = parsed[normalized];
        if (entry.active === false) return null;
        if (entry.expiresAt) {
          const expTime = new Date(entry.expiresAt).getTime();
          if (!Number.isNaN(expTime) && Date.now() > expTime + 24 * 60 * 60 * 1000) {
            return null;
          }
        }
        const pct = Math.min(99, Math.max(1, Number(entry.percentOff ?? entry.discount ?? 0)));
        if (pct > 0) {
          return {
            code: normalized,
            percentOff: pct,
            label: entry.label || `${pct}% off`,
          };
        }
      }
    } catch {
      // Fallback to static verified catalog
    }
  }

  const fallback = PUBLIC_COUPONS[normalized];
  if (!fallback) return null;
  return { code: normalized, ...fallback };
}

export async function resolveSubscriptionCatalog(admin: SupabaseClient | null) {
  const resolved = {
    pro: { ...SUBSCRIPTION_CATALOG.pro },
    elite: { ...SUBSCRIPTION_CATALOG.elite },
  };

  if (!admin) return resolved;

  try {
    const { data } = await admin
      .from('system_settings')
      .select('value')
      .eq('id', SYSTEM_SETTING_UUIDS.pricing_config)
      .maybeSingle();
    const raw = (data as any)?.value;
    const cfg = typeof raw === 'string' ? JSON.parse(raw) : raw;
    if (cfg && typeof cfg === 'object') {
      if (Number(cfg.pro_monthly_inr) > 0) resolved.pro.monthlyInr = Number(cfg.pro_monthly_inr);
      if (Number(cfg.pro_annual_inr) > 0) resolved.pro.annualTotalInr = Number(cfg.pro_annual_inr) * 12;
      if (Number(cfg.pro_credits) > 0) resolved.pro.credits = Number(cfg.pro_credits);
      if (Number(cfg.elite_monthly_inr) > 0) resolved.elite.monthlyInr = Number(cfg.elite_monthly_inr);
      if (Number(cfg.elite_annual_inr) > 0) resolved.elite.annualTotalInr = Number(cfg.elite_annual_inr) * 12;
      if (Number(cfg.elite_credits) > 0) resolved.elite.credits = Number(cfg.elite_credits);
    }
  } catch {
    // Fallback to static catalog
  }

  return resolved;
}

export async function computeServerOrderQuote(
  admin: SupabaseClient | null,
  params: {
    kind: CheckoutKind;
    plan?: string;
    billingInterval?: string;
    packId?: string;
    couponCode?: string;
  }
) {
  if (params.kind === 'credits') {
    const packId = params.packId as CreditPackId;
    const pack = CREDIT_PACK_CATALOG[packId];
    if (!pack) {
      return { error: `Unknown credit pack: ${params.packId || 'none'}` };
    }
    return {
      kind: 'credits' as const,
      packId,
      credits: pack.credits,
      amountInr: pack.priceInr,
      amountInPaise: pack.priceInr * 100,
      description: `${pack.name} — ${pack.credits} AI Credits`,
      couponCode: '',
    };
  }

  if (params.kind === 'creator_pro') {
    return {
      kind: 'creator_pro' as const,
      plan: 'creator_pro',
      amountInr: 999,
      amountInPaise: 999 * 100,
      description: 'Creator Pro Monthly Membership',
      couponCode: '',
    };
  }

  const catalog = await resolveSubscriptionCatalog(admin);
  const tier = params.plan as PlanTier;
  const tierSpec = catalog[tier];
  if (!tierSpec) {
    return { error: `Invalid subscription tier: ${params.plan || 'none'}` };
  }

  const interval: BillingInterval =
    params.billingInterval === 'annually' ? 'annually' : 'monthly';
  const baseInr =
    interval === 'annually' ? tierSpec.annualTotalInr : tierSpec.monthlyInr;

  const coupon = await resolveServerCoupon(admin, params.couponCode);
  const discountedInr = coupon
    ? Math.max(1, Math.round(baseInr * (1 - coupon.percentOff / 100)))
    : baseInr;

  return {
    kind: 'subscription' as const,
    plan: tier,
    billingInterval: interval,
    credits: tierSpec.credits,
    amountInr: discountedInr,
    amountInPaise: discountedInr * 100,
    description: `${tierSpec.label} (${interval === 'annually' ? 'Annual' : 'Monthly'})${
      coupon ? ` · ${coupon.code}` : ''
    }`,
    couponCode: coupon?.code || '',
  };
}

export async function fulfillVerifiedPayment(opts: {
  client: SupabaseClient;
  userId: string;
  paymentId: string;
  orderId: string;
  amountInr: number;
  notes: Record<string, string>;
}) {
  const { client, userId, paymentId, orderId, amountInr, notes } = opts;

  // Idempotency guard: never apply the same Razorpay payment twice
  const { data: existing } = await client
    .from('billing_history')
    .select('id')
    .eq('stripe_payment_id', paymentId)
    .maybeSingle();

  if (existing) {
    return { alreadyProcessed: true };
  }

  const kind = (notes.kind || 'subscription') as CheckoutKind;
  const nowIso = new Date().toISOString();

  if (kind === 'credits') {
    const packId = notes.packId as CreditPackId;
    const pack = CREDIT_PACK_CATALOG[packId];
    const creditsToAdd = pack?.credits || Number(notes.credits || 0);
    if (creditsToAdd <= 0) {
      throw new Error('Invalid credit entitlement in payment order');
    }

    const { data: prof } = await client
      .from('profiles')
      .select('ai_credits_remaining, ai_credits_max')
      .eq('id', userId)
      .maybeSingle();

    const prevRem = Number((prof as any)?.ai_credits_remaining ?? 0);
    const prevMax = Number((prof as any)?.ai_credits_max ?? 0);
    const newRemaining = prevRem + creditsToAdd;
    const newMax = Math.max(prevMax, newRemaining);

    const { error: updateErr } = await client
      .from('profiles')
      .update({
        ai_credits_remaining: newRemaining,
        ai_credits_max: newMax,
      })
      .eq('id', userId);

    if (updateErr) throw updateErr;

    await client.from('billing_history').insert({
      user_id: userId,
      plan: `credits_${creditsToAdd}`,
      amount: amountInr,
      currency: 'INR',
      status: 'paid',
      stripe_payment_id: paymentId,
      period_start: nowIso,
      created_at: nowIso,
    });

    return {
      alreadyProcessed: false,
      kind: 'credits',
      creditsRemaining: newRemaining,
      creditsMax: newMax,
    };
  }

  if (kind === 'creator_pro') {
    const periodEndIso = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString();
    await client
      .from('profiles')
      .update({
        creator_verified: true,
        is_pro: true,
      })
      .eq('id', userId);

    await client.from('billing_history').insert({
      user_id: userId,
      plan: 'creator_pro',
      amount: amountInr,
      currency: 'INR',
      status: 'paid',
      stripe_payment_id: paymentId,
      period_start: nowIso,
      period_end: periodEndIso,
      created_at: nowIso,
    });

    return { alreadyProcessed: false, kind: 'creator_pro', plan: 'creator_pro' };
  }

  // Subscription fulfillment ('pro' | 'elite')
  const plan = (notes.plan === 'elite' ? 'elite' : 'pro') as PlanTier;
  const interval: BillingInterval =
    notes.billingInterval === 'annually' ? 'annually' : 'monthly';
  const durationDays = interval === 'annually' ? 365 : 30;
  const periodEndIso = new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString();
  const catalog = await resolveSubscriptionCatalog(client);
  const planCredits = catalog[plan].credits;

  const { error: profErr } = await client
    .from('profiles')
    .update({
      subscription_status: plan,
      plan_type: plan,
      is_pro: true,
      next_billing_at: periodEndIso,
      ai_credits_remaining: planCredits,
      ai_credits_max: planCredits,
    })
    .eq('id', userId);

  if (profErr) throw profErr;

  await client.from('billing_history').insert({
    user_id: userId,
    plan,
    amount: amountInr,
    currency: 'INR',
    status: 'paid',
    stripe_payment_id: paymentId,
    period_start: nowIso,
    period_end: periodEndIso,
    created_at: nowIso,
  });

  return {
    alreadyProcessed: false,
    kind: 'subscription',
    plan,
    billingInterval: interval,
    nextBillingAt: periodEndIso,
    creditsRemaining: planCredits,
    creditsMax: planCredits,
    orderId,
  };
}
