import { createClient } from '@supabase/supabase-js';

export type CoachPlanTier = 'starter' | 'pro' | 'elite';

export const GEMINI_FALLBACK_MODELS = [
  'gemini-3.5-flash-lite',
  'gemini-3.1-flash-lite',
  'gemini-flash-lite-latest',
  'gemini-3.1-flash-lite-preview',
  'gemini-3.8-flash',
  'gemini-3-flash-preview',
  'gemini-flash-latest',
] as const;

export function resolvePlanCap(rawPlan?: string | null): { plan: CoachPlanTier; cap: number } {
  const normalized = (rawPlan || 'starter').toLowerCase().trim();
  if (normalized === 'elite' || normalized === 'advanced' || normalized === 'institutional') {
    return { plan: 'elite', cap: 150 };
  }
  if (normalized === 'pro' || normalized === 'intermediate') {
    return { plan: 'pro', cap: 50 };
  }
  return { plan: 'starter', cap: 5 };
}

export function getTodayISTDate(): string {
  const istMs = Date.now() + 5.5 * 60 * 60 * 1000;
  return new Date(istMs).toISOString().slice(0, 10);
}

function getScopedUserClient(userToken?: string) {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const anonKey =
    process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !anonKey || !userToken) return null;
  return createClient(url, anonKey, {
    global: { headers: { Authorization: `Bearer ${userToken}` } },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export interface DailyCreditCheckResult {
  allowed: boolean;
  planTier: CoachPlanTier;
  currentRemaining: number;
  effectiveMax: number;
  outOfCreditsMessage?: string;
}

/**
 * Synchronizes a user's daily 00:00 IST credit allowance against their plan tier
 * and reports whether they can invoke the AI Coach right now.
 */
export async function checkAndSyncDailyCredits(
  userId: string,
  adminClient: any,
  hasServiceRole: boolean,
  userToken?: string
): Promise<DailyCreditCheckResult> {
  let currentRemaining = 5;
  let effectiveMax = 5;
  let planTier: CoachPlanTier = 'starter';

  if (adminClient && hasServiceRole) {
    const { data: profile } = await adminClient
      .from('profiles')
      .select('subscription_status, plan_type, ai_credits_remaining, ai_credits_max, ai_credits_last_reset')
      .eq('id', userId)
      .maybeSingle();

    const resolved = resolvePlanCap(profile?.plan_type || profile?.subscription_status);
    planTier = resolved.plan;
    const planCap = resolved.cap;
    const todayIST = getTodayISTDate();
    const lastReset = profile?.ai_credits_last_reset;

    if (!lastReset || String(lastReset) < todayIST) {
      currentRemaining = planCap;
      effectiveMax = planCap;
      await adminClient
        .from('profiles')
        .update({
          ai_credits_remaining: planCap,
          ai_credits_max: planCap,
          ai_credits_last_reset: todayIST,
        })
        .eq('id', userId);
    } else {
      const rawRemaining =
        typeof profile?.ai_credits_remaining === 'number' ? profile.ai_credits_remaining : planCap;
      const rawMax =
        typeof profile?.ai_credits_max === 'number' ? profile.ai_credits_max : planCap;

      if (planTier === 'starter') {
        if (rawMax === 10) {
          const usedToday = Math.max(0, 10 - rawRemaining);
          currentRemaining = Math.max(0, 5 - usedToday);
          effectiveMax = 5;
          await adminClient
            .from('profiles')
            .update({
              ai_credits_remaining: currentRemaining,
              ai_credits_max: 5,
            })
            .eq('id', userId);
        } else {
          effectiveMax = rawMax > 10 ? rawMax : 5;
          currentRemaining =
            rawMax > 10 ? Math.max(0, rawRemaining) : Math.min(Math.max(0, rawRemaining), 5);
        }
      } else {
        effectiveMax = Math.max(rawMax, planCap);
        currentRemaining = Math.max(0, rawRemaining);
      }
    }
  } else {
    const scoped = getScopedUserClient(userToken);
    if (scoped) {
      const { data: profile } = await scoped
        .from('profiles')
        .select('subscription_status, plan_type')
        .eq('id', userId)
        .maybeSingle();
      if (profile) {
        planTier = resolvePlanCap(profile?.plan_type || profile?.subscription_status).plan;
      }

      const { data: rpcCredits } = await scoped.rpc('get_ai_credits', {
        p_user_id: userId,
      });
      if (rpcCredits && typeof rpcCredits.credits_remaining === 'number') {
        currentRemaining = Math.max(0, rpcCredits.credits_remaining);
        effectiveMax = typeof rpcCredits.credits_max === 'number' ? rpcCredits.credits_max : 5;
      }
    }
  }

  if (currentRemaining <= 0) {
    return {
      allowed: false,
      planTier,
      currentRemaining: 0,
      effectiveMax,
      outOfCreditsMessage:
        planTier === 'starter'
          ? 'You have used all 5 daily Standard AI Coach credits. Credits reset at 00:00 IST — upgrade to Pro (50/day) or Elite (150/day), or add a top-up pack.'
          : 'You have used all your AI Coach credits for today. Credits reset at 00:00 IST, or you can upgrade/top up anytime.',
    };
  }

  return {
    allowed: true,
    planTier,
    currentRemaining,
    effectiveMax,
  };
}

/**
 * Deducts one AI Coach credit atomically after a verified model answer completes.
 * Falls back to `consume_ai_credit` RPC using the caller JWT when no service-role key is loaded locally.
 */
export async function deductDailyAiCredit(
  userId: string,
  currentRemaining: number,
  adminClient: any,
  hasServiceRole?: boolean,
  userToken?: string
): Promise<number> {
  if (adminClient && hasServiceRole) {
    const updatedRemaining = Math.max(0, currentRemaining - 1);
    const { error } = await adminClient
      .from('profiles')
      .update({
        ai_credits_remaining: updatedRemaining,
        ai_credits_last_reset: getTodayISTDate(),
      })
      .eq('id', userId);
    if (!error) return updatedRemaining;
  }

  const client = hasServiceRole ? adminClient : getScopedUserClient(userToken) || adminClient;
  if (client) {
    const { data } = await client.rpc('consume_ai_credit', { p_user_id: userId });
    if (data && typeof data.credits_remaining === 'number') {
      return Math.max(0, data.credits_remaining);
    }
  }

  return Math.max(0, currentRemaining - 1);
}
