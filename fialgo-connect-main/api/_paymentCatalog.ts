import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import crypto from 'crypto';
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

const VERCEL_PREVIEW_ORIGIN_REGEX =
  /^https:\/\/fialgo-connect-[a-z0-9-]+-nikils-projects-[a-z0-9]+\.vercel\.app$/i;
const TRADIFIVE_SUBDOMAIN_REGEX = /^https:\/\/([a-z0-9-]+\.)?tradifive\.in$/i;
const LOCAL_DEV_ORIGIN_REGEX = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i;

export function timingSafeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(String(a || ''), 'utf8');
  const bufB = Buffer.from(String(b || ''), 'utf8');
  if (bufA.length !== bufB.length || bufA.length === 0) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

export function isOriginAllowed(origin: string): boolean {
  if (!origin || typeof origin !== 'string') return false;
  const normalized = origin.trim();
  const isProdDeploy = process.env.VERCEL_ENV === 'production';
  if (!isProdDeploy && ALLOWED_ORIGINS.includes(normalized)) return true;
  if (
    isProdDeploy &&
    (normalized === 'https://www.tradifive.in' ||
      normalized === 'https://tradifive.in' ||
      normalized === 'https://fialgo-connect-main.vercel.app')
  ) {
    return true;
  }
  if (!isProdDeploy && normalized === 'https://fialgo-connect-main.vercel.app') {
    return true;
  }
  if (TRADIFIVE_SUBDOMAIN_REGEX.test(normalized)) return true;
  if (VERCEL_PREVIEW_ORIGIN_REGEX.test(normalized)) return true;
  if (!isProdDeploy && LOCAL_DEV_ORIGIN_REGEX.test(normalized)) return true;
  return false;
}

export function applyCorsHeaders(req: any, res: any) {
  const origin = req?.headers?.origin || '';
  const isAllowed = isOriginAllowed(origin);

  res.setHeader('Vary', 'Origin');
  if (isAllowed && origin) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Access-Control-Allow-Credentials', 'true');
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

export function extractUrlProjectRef(supabaseUrl: string): string {
  try {
    const host = new URL(supabaseUrl).hostname;
    const match = host.match(/^([a-z0-9-]+)\.supabase\.co$/i);
    return match ? match[1] : '';
  } catch {
    return '';
  }
}

export function extractJwtProjectRef(token: string): string {
  try {
    const parts = (token || '').split('.');
    if (parts.length !== 3) return '';
    const norm = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const pad = norm + '='.repeat((4 - (norm.length % 4)) % 4);
    const payload = JSON.parse(Buffer.from(pad, 'base64').toString('utf8'));
    return typeof payload?.ref === 'string' ? payload.ref : '';
  } catch {
    return '';
  }
}

export function getSupabaseClients() {
  // Always prefer the live frontend project URL (VITE_SUPABASE_URL) so backend fulfillment
  // never writes to a stale legacy SUPABASE_URL from an older project integration.
  const viteUrl = (process.env.VITE_SUPABASE_URL || '').trim();
  const envUrl = (process.env.SUPABASE_URL || '').trim();
  const url = viteUrl || envUrl;

  const urlRef = extractUrlProjectRef(url);
  const envUrlRef = extractUrlProjectRef(envUrl);
  const isEnvUrlSameProject =
    Boolean(urlRef && envUrlRef && urlRef === envUrlRef) ||
    (!viteUrl && Boolean(envUrl));

  const anonCandidates = [
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
    ...(isEnvUrlSameProject
      ? [process.env.SUPABASE_ANON_KEY, process.env.SUPABASE_PUBLISHABLE_KEY]
      : []),
  ]
    .map((k) => (k || '').trim())
    .filter(Boolean);

  const matchingAnon =
    anonCandidates.find((k) => {
      const ref = extractJwtProjectRef(k);
      return !ref || !urlRef || ref === urlRef;
    }) || anonCandidates[0] || '';

  const liveSvc = (process.env.SUPABASE_LIVE_SERVICE_ROLE_KEY || '').trim();
  const serviceCandidates = [
    liveSvc,
    process.env.SUPABASE_SERVICE_ROLE_KEY,
    ...(isEnvUrlSameProject ? [process.env.SUPABASE_SECRET_KEY] : []),
  ]
    .map((k) => (k || '').trim())
    .filter(Boolean);

  // Only accept a service role key whose JWT ref matches `urlRef`,
  // OR an explicit/opaque secret scoped to the same project URL.
  const matchingServiceRole =
    serviceCandidates.find((k) => {
      const ref = extractJwtProjectRef(k);
      if (ref && urlRef) return ref === urlRef;
      if (!ref) {
        return k === liveSvc || isEnvUrlSameProject;
      }
      return false;
    }) || '';

  if (!url || !matchingAnon) {
    return {
      admin: null as SupabaseClient | null,
      url: '',
      anonKey: '',
      hasServiceRole: false,
      serviceRoleKey: '',
    };
  }

  const admin = createClient(url, matchingServiceRole || matchingAnon, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return {
    admin,
    url,
    anonKey: matchingAnon,
    hasServiceRole: Boolean(matchingServiceRole),
    serviceRoleKey: matchingServiceRole,
  };
}

export async function authenticateBearerUser(req: any) {
  const authHeader = req?.headers?.authorization || req?.headers?.Authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  if (!token) {
    return { user: null, token: '', error: 'Missing Authorization Bearer token' };
  }

  try {
    const parts = token.split('.');
    if (parts.length !== 3) {
      return { user: null, token: '', error: 'Invalid or expired authentication session' };
    }

    const { admin, url, anonKey, hasServiceRole } = getSupabaseClients();
    const viteUrl = (process.env.VITE_SUPABASE_URL || '').trim();
    const viteAnonKey = (process.env.VITE_SUPABASE_PUBLISHABLE_KEY || '').trim();

    let verifiedUser: any = null;
    const resolvedUrl = url;
    const resolvedAnonKey = anonKey;

    // Primary check: verify JWT signature & session with the public publishable/anon client for `url`
    if (url && anonKey) {
      const verifierClient = createClient(url, anonKey, {
        global: { headers: { Authorization: `Bearer ${token}` } },
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data, error } = await verifierClient.auth.getUser(token);
      if (!error && data?.user?.id) {
        verifiedUser = data.user;
      }
    }

    // Secondary check via verified admin client if needed
    if (!verifiedUser && admin && hasServiceRole) {
      const { data, error } = await admin.auth.getUser(token);
      if (!error && data?.user?.id) {
        verifiedUser = data.user;
      }
    }

    // Legacy fallback if VITE_SUPABASE_* differed from primary url
    if (!verifiedUser && viteUrl && viteAnonKey && viteUrl !== url) {
      const fallbackClient = createClient(viteUrl, viteAnonKey, {
        global: { headers: { Authorization: `Bearer ${token}` } },
        auth: { persistSession: false, autoRefreshToken: false },
      });
      const { data, error } = await fallbackClient.auth.getUser(token);
      if (!error && data?.user?.id) {
        verifiedUser = data.user;
      }
    }

    if (!verifiedUser?.id) {
      return { user: null, token: '', error: 'Your session has expired. Please sign in again.' };
    }

    let userClient: SupabaseClient | null = null;
    if (resolvedUrl && resolvedAnonKey) {
      userClient = createClient(resolvedUrl, resolvedAnonKey, {
        global: { headers: { Authorization: `Bearer ${token}` } },
        auth: { persistSession: false, autoRefreshToken: false },
      });
    }

    return { user: verifiedUser, token, userClient, error: null };
  } catch (jwtErr: any) {
    console.error('[authenticateBearerUser] Auth verification error:', jwtErr?.message);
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

  const kind = (notes.kind || 'subscription') as CheckoutKind;
  if (!['subscription', 'credits', 'creator_pro'].includes(kind)) {
    throw new Error('Unsupported checkout kind in payment order');
  }
  const nowIso = new Date().toISOString();

  // Authoritative catalog & amount sanity check (prevents forged notes or underpaid orders)
  const verifiedQuote = await computeServerOrderQuote(client, {
    kind,
    plan: notes.plan,
    billingInterval: notes.billingInterval,
    packId: notes.packId,
    couponCode: notes.couponCode,
  });
  if ('error' in verifiedQuote) {
    throw new Error(verifiedQuote.error);
  }
  if (!Number.isFinite(amountInr) || amountInr < 1) {
    throw new Error('Invalid payment amount');
  }
  if (!notes.couponCode && amountInr < verifiedQuote.amountInr) {
    throw new Error('Paid amount is below the authoritative server catalog price');
  }

  // Idempotency & repair guard: never re-grant credits, never reactivate refunded/canceled/expired payments.
  const { data: existing } = await client
    .from('billing_history')
    .select('id, status, period_end, created_at')
    .eq('stripe_payment_id', paymentId)
    .maybeSingle();

  let repairPeriodEndIso: string | null = null;

  if (existing) {
    const existingStatus = String((existing as any).status || '').toLowerCase();
    if (existingStatus && existingStatus !== 'paid') {
      return {
        alreadyProcessed: true,
        rejected: true,
        kind,
        paymentId,
        orderId,
        reason: `Payment status is ${existingStatus}`,
      };
    }

    if (kind === 'credits') {
      return {
        alreadyProcessed: true,
        kind,
        paymentId,
        orderId,
      };
    }

    const recordedPeriodEnd = (existing as any).period_end
      ? new Date((existing as any).period_end).getTime()
      : null;
    if (recordedPeriodEnd !== null && !Number.isNaN(recordedPeriodEnd) && recordedPeriodEnd <= Date.now()) {
      return {
        alreadyProcessed: true,
        rejected: true,
        kind,
        paymentId,
        orderId,
        reason: 'Paid period has already expired',
      };
    }

    if ((existing as any).created_at) {
      const { data: laterRevocation } = await client
        .from('billing_history')
        .select('id, status')
        .eq('user_id', userId)
        .gt('created_at', (existing as any).created_at)
        .in('status', ['canceled', 'downgraded', 'refunded'])
        .limit(1)
        .maybeSingle();
      if (laterRevocation) {
        return {
          alreadyProcessed: true,
          rejected: true,
          kind,
          paymentId,
          orderId,
          reason: 'Subscription was subsequently canceled or downgraded',
        };
      }
    }

    repairPeriodEndIso = (existing as any).period_end || null;

    const { data: existingProf } = await client
      .from('profiles')
      .select('subscription_status, plan_type, is_pro, next_billing_at, ai_credits_remaining, ai_credits_max, creator_verified')
      .eq('id', userId)
      .maybeSingle();

    const expectedSub = notes.plan === 'elite' ? 'elite' : 'pro';
    const isAlreadySynced =
      kind === 'subscription'
        ? (existingProf as any)?.subscription_status === expectedSub
        : kind === 'creator_pro'
          ? Boolean((existingProf as any)?.creator_verified)
          : true;

    if (isAlreadySynced) {
      return {
        alreadyProcessed: true,
        kind,
        plan: (existingProf as any)?.subscription_status || expectedSub,
        paymentId,
        orderId,
        amountInr,
        nextBillingAt: (existingProf as any)?.next_billing_at || (existing as any)?.period_end || null,
        creditsRemaining: (existingProf as any)?.ai_credits_remaining,
        creditsMax: (existingProf as any)?.ai_credits_max,
      };
    }
  }

  if (kind === 'credits') {
    const packId = notes.packId as CreditPackId;
    const pack = CREDIT_PACK_CATALOG[packId];
    if (!pack || pack.credits <= 0) {
      throw new Error('Invalid credit pack in payment order');
    }
    const creditsToAdd = pack.credits;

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
  const periodEndIso =
    repairPeriodEndIso || new Date(Date.now() + durationDays * 24 * 60 * 60 * 1000).toISOString();
  const catalog = await resolveSubscriptionCatalog(client);
  const planCredits = catalog[plan].credits;

  const { data: updatedProf, error: profErr } = await client
    .from('profiles')
    .update({
      subscription_status: plan,
      plan_type: plan,
      is_pro: true,
      next_billing_at: periodEndIso,
      ai_credits_remaining: planCredits,
      ai_credits_max: planCredits,
    })
    .eq('id', userId)
    .select('id, subscription_status, plan_type, is_pro, next_billing_at, ai_credits_remaining, ai_credits_max')
    .maybeSingle();

  if (profErr) throw profErr;
  if (!updatedProf || (updatedProf as any).subscription_status !== plan) {
    throw new Error(
      `Subscription update did not persist (${(updatedProf as any)?.subscription_status || 'no row matched'}). Ensure SUPABASE_SERVICE_ROLE_KEY in environment variables belongs to your live Supabase project.`
    );
  }

  if (!existing) {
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
  }

  return {
    alreadyProcessed: false,
    repaired: Boolean(existing),
    kind: 'subscription',
    plan,
    billingInterval: interval,
    nextBillingAt: periodEndIso,
    creditsRemaining: planCredits,
    creditsMax: planCredits,
    paymentId,
    amountInr,
    orderId,
  };
}
