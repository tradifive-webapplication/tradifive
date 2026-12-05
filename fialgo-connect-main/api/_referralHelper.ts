export function normalizeReferralCode(raw: unknown): string {
  return String(raw || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9_-]/g, '')
    .slice(0, 40);
}

export function buildDeterministicReferralCode(usernameOrEmail: string, userId: string): string {
  const cleaned = String(usernameOrEmail || userId.slice(0, 6))
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, '')
    .slice(0, 8);
  return `TF-${cleaned || userId.slice(0, 6).toUpperCase()}`;
}

export async function resolveReferrerByCode(
  admin: any,
  rawCode: unknown
): Promise<{ id: string; referral_code: string | null; username: string | null } | null> {
  const code = normalizeReferralCode(rawCode);
  if (!code || code.length < 3) return null;

  // 1. Direct match on stored profiles.referral_code
  const { data: exact } = await admin
    .from('profiles')
    .select('id, referral_code, username')
    .ilike('referral_code', code)
    .limit(1)
    .maybeSingle();

  if (exact?.id) return exact;

  // 2. Fallback for TF-<HANDLE_OR_ID_PREFIX> codes generated before referrer opened /referrals
  if (code.startsWith('TF-') && code.length > 3) {
    const suffix = code.slice(3);
    const { data: candidates } = await admin
      .from('profiles')
      .select('id, referral_code, username')
      .limit(500);

    if (Array.isArray(candidates)) {
      const matched = candidates.find((p: any) => {
        const expected = buildDeterministicReferralCode(p.username || '', p.id);
        const rawHandle = String(p.username || '')
          .toUpperCase()
          .replace(/[^A-Z0-9]/g, '')
          .slice(0, 8);
        return expected === code || (rawHandle && rawHandle === suffix);
      });
      if (matched?.id) return matched;
    }
  }

  return null;
}

export async function recordPendingReferral(
  admin: any,
  params: { referredUserId: string; rawCode: unknown }
): Promise<{ recorded: boolean; alreadyRecorded?: boolean; reason?: string; referrerId?: string }> {
  const { referredUserId, rawCode } = params;
  const code = normalizeReferralCode(rawCode);
  if (!code) {
    return { recorded: false, reason: 'missing_code' };
  }

  const referrer = await resolveReferrerByCode(admin, code);
  if (!referrer?.id) {
    return { recorded: false, reason: 'invalid_code' };
  }

  // Prevent self-referral
  if (referrer.id === referredUserId) {
    return { recorded: false, reason: 'self_referral' };
  }

  // Idempotency & anti-overwrite check: never overwrite an existing referred_by or referral row
  const [{ data: existingRef }, { data: referredProfile }] = await Promise.all([
    admin
      .from('referrals')
      .select('id, referrer_id, status')
      .eq('referred_id', referredUserId)
      .maybeSingle(),
    admin
      .from('profiles')
      .select('id, referred_by')
      .eq('id', referredUserId)
      .maybeSingle(),
  ]);

  if (existingRef?.id || referredProfile?.referred_by) {
    return {
      recorded: false,
      alreadyRecorded: true,
      referrerId: existingRef?.referrer_id || referredProfile?.referred_by,
    };
  }

  // Ensure referrer also has their referral_code persisted cleanly
  const canonicalCode = referrer.referral_code || code;
  if (!referrer.referral_code) {
    await admin
      .from('profiles')
      .update({ referral_code: canonicalCode })
      .eq('id', referrer.id);
  }

  // Persist referrer UUID on profiles.referred_by (respects UUID FK)
  await admin
    .from('profiles')
    .update({ referred_by: referrer.id })
    .eq('id', referredUserId);

  const { error: insertErr } = await admin.from('referrals').insert({
    referrer_id: referrer.id,
    referred_id: referredUserId,
    referral_code: normalizeReferralCode(canonicalCode),
    status: 'pending',
    xp_rewarded: 0,
  });

  if (insertErr) {
    if (String(insertErr.code) === '23505') {
      return { recorded: false, alreadyRecorded: true, referrerId: referrer.id };
    }
    return { recorded: false, reason: insertErr.message };
  }

  return { recorded: true, referrerId: referrer.id };
}

export async function activateReferralOnPaidPlan(
  admin: any,
  params: { referredUserId: string; planId?: string }
): Promise<{ activated: boolean }> {
  const { referredUserId, planId } = params;
  const plan = String(planId || '').toLowerCase();
  if (!['pro', 'elite', 'advanced', 'institutional'].includes(plan)) {
    return { activated: false };
  }

  const { data: pendingRef } = await admin
    .from('referrals')
    .select('id, referrer_id, referred_id, status')
    .eq('referred_id', referredUserId)
    .eq('status', 'pending')
    .maybeSingle();

  if (!pendingRef?.referrer_id) {
    return { activated: false };
  }

  // Try official atomic RPC first; fall back to direct update if RPC doesn't exist
  const { data: rpcRes, error: rpcErr } = await admin.rpc('process_referral_activation', {
    p_referrer_id: pendingRef.referrer_id,
    p_referred_id: referredUserId,
  });

  if (!rpcErr && (rpcRes as any)?.success) {
    await admin
      .from('referrals')
      .update({ reward_tier: plan, xp_rewarded: 500 })
      .eq('id', pendingRef.id);
    return { activated: true };
  }

  const { error: updErr } = await admin
    .from('referrals')
    .update({
      status: 'completed',
      completed_at: new Date().toISOString(),
      reward_tier: plan,
      xp_rewarded: 500,
    })
    .eq('id', pendingRef.id)
    .eq('status', 'pending');

  return { activated: !updErr };
}
