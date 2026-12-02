import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import {
  AchievementStatus,
  computeAchievements,
  computeDisciplineScoreBreakdown,
  computeThreeStreaks,
  DAILY_XP_CAP_DEFAULT,
  DEFAULT_XP_REWARDS,
  DisciplineScoreHistoryPoint,
  DisciplineScoreResult,
  formatDateInTimezone,
  GAMIFICATION_LEVELS,
  GamificationActivityType,
  GamificationBreachInput,
  GamificationJournalInput,
  GamificationPlanInput,
  GamificationRiskConfigInput,
  GamificationTradeInput,
  getIsoWeekKey,
  LevelProgressInfo,
  resolveLevelProgress,
  sanitizeTimezone,
  ThreeStreaksResult,
} from "@/lib/gamificationEngine";
import { saveGamificationState, getGamificationState } from "@/utils/gamification";

export interface XpTransactionItem {
  id: string;
  activity_type: string;
  source_event_key: string;
  xp_amount: number;
  description: string | null;
  verified: boolean;
  metadata?: Record<string, any>;
  created_at: string;
}

export interface LeaderboardEntryItem {
  user_id: string;
  rank: number;
  username: string;
  avatar_url: string | null;
  discipline_score: number;
  ranking_score: number;
  xp_level: number;
  badges_count: number;
  rank_delta: number;
  eligible_sessions: number;
  is_current_user?: boolean;
}

export interface LeaderboardResponse {
  category: string;
  min_sessions_required: number;
  leaderboard: LeaderboardEntryItem[];
  my_rank: (LeaderboardEntryItem & { eligible?: boolean }) | null;
  schemaAvailable?: boolean;
}

export interface GamificationOverview {
  userId: string;
  timeZone: string;
  leaderboardOptIn: boolean;
  totalXp: number;
  levelInfo: LevelProgressInfo;
  dailyXpEarnedToday: number;
  dailyXpCap: number;
  rewardsConfig: Record<GamificationActivityType, number>;
  recentTransactions: XpTransactionItem[];
  discipline: DisciplineScoreResult;
  streaks: ThreeStreaksResult;
  achievements: AchievementStatus[];
  plans: GamificationPlanInput[];
  journals: GamificationJournalInput[];
  completedActivityKeysToday: string[];
  schemaReady: boolean;
}

const awardedInSessionToastGuard = new Set<string>();
const snapshotSyncStampByUser = new Map<string, string>();

function notifyGamificationUpdate(xpTotal: number, xpLevel: number, streakDays: number) {
  try {
    const cur = getGamificationState();
    const info = resolveLevelProgress(xpTotal);
    saveGamificationState({
      ...cur,
      xp: xpTotal,
      level: xpLevel || info.level,
      xp_required: info.nextXp,
      streak: streakDays,
    });
    window.dispatchEvent(
      new CustomEvent("tradifive_gamification_updated", {
        detail: { xpTotal, xpLevel: info.level, streakDays },
      })
    );
  } catch {
    /* ignore client event error */
  }
}

export async function getUserTimezone(userId?: string): Promise<string> {
  try {
    const cached = localStorage.getItem("tradifive_user_timezone");
    if (userId) {
      const { data } = await supabase
        .from("profiles")
        .select("timezone")
        .eq("id", userId)
        .maybeSingle();
      const dbTz = (data as any)?.timezone;
      if (dbTz) {
        const clean = sanitizeTimezone(dbTz);
        localStorage.setItem("tradifive_user_timezone", clean);
        return clean;
      }
    }
    if (cached) return sanitizeTimezone(cached);
  } catch {
    /* ignore */
  }
  return sanitizeTimezone(Intl.DateTimeFormat().resolvedOptions().timeZone);
}

export async function updateUserTimezone(userId: string, timeZone: string): Promise<boolean> {
  const cleanTz = sanitizeTimezone(timeZone);
  try {
    localStorage.setItem("tradifive_user_timezone", cleanTz);
  } catch {
    /* ignore */
  }
  const { error } = await supabase
    .from("profiles")
    .update({ timezone: cleanTz } as any)
    .eq("id", userId);
  if (error) {
    console.warn("Could not save timezone to profiles:", error.message);
    return false;
  }
  return true;
}

export async function awardGamificationXP(params: {
  activityType: GamificationActivityType;
  sourceEventKey: string;
  description?: string;
  metadata?: Record<string, any>;
  silent?: boolean;
}): Promise<{
  awarded: boolean;
  alreadyClaimed?: boolean;
  capReached?: boolean;
  xpAmount: number;
  xpTotal: number;
  xpLevel: number;
  leveledUp?: boolean;
}> {
  const { activityType, sourceEventKey, description, metadata = {}, silent = false } = params;
  try {
    const { data, error } = await supabase.rpc("award_gamification_xp" as any, {
      p_activity_type: activityType,
      p_source_event_key: sourceEventKey,
      p_description: description || activityType,
      p_metadata: metadata,
    });

    if (error || !data) {
      return {
        awarded: false,
        xpAmount: 0,
        xpTotal: getGamificationState().xp,
        xpLevel: getGamificationState().level,
      };
    }

    const res = data as any;
    const xpTotal = Number(res.xp_total ?? getGamificationState().xp);
    const xpLevel = Number(res.xp_level ?? resolveLevelProgress(xpTotal).level);
    const xpAmount = Number(res.xp_amount ?? 0);

    notifyGamificationUpdate(xpTotal, xpLevel, getGamificationState().streak);

    if (res.awarded && xpAmount > 0 && !silent && !awardedInSessionToastGuard.has(sourceEventKey)) {
      awardedInSessionToastGuard.add(sourceEventKey);
      const levelDef = GAMIFICATION_LEVELS.find((l) => l.level === xpLevel);
      if (res.leveled_up && levelDef) {
        toast.success(`Level Up! Level ${xpLevel}: ${levelDef.name}`, {
          description: `You earned +${xpAmount} XP${description ? ` for ${description}` : ""}.`,
        });
      } else {
        toast.success(`You earned ${xpAmount} XP`, {
          description: description || "Disciplined habit recorded in your progression ledger.",
        });
      }
    }

    return {
      awarded: Boolean(res.awarded),
      alreadyClaimed: Boolean(res.already_claimed),
      capReached: Boolean(res.cap_reached),
      xpAmount,
      xpTotal,
      xpLevel,
      leveledUp: Boolean(res.leveled_up),
    };
  } catch {
    return {
      awarded: false,
      xpAmount: 0,
      xpTotal: getGamificationState().xp,
      xpLevel: getGamificationState().level,
    };
  }
}

export async function fetchGamificationOverview(params: {
  userId: string;
  trades: GamificationTradeInput[];
  breaches?: GamificationBreachInput[];
  riskConfig?: GamificationRiskConfigInput;
}): Promise<GamificationOverview> {
  const { userId, trades, breaches = [], riskConfig } = params;

  const [
    profileRes,
    configRes,
    txRes,
    plansRes,
    journalsRes,
    streaksRes,
    streakHistRes,
    achRes,
    scoreHistRes,
  ] = await Promise.all([
    supabase
      .from("profiles")
      .select("xp_total, xp_level, streak_days, timezone, leaderboard_opt_in")
      .eq("id", userId)
      .maybeSingle(),
    supabase.from("xp_config" as any).select("rewards, daily_xp_cap").eq("config_key", "default").maybeSingle(),
    supabase
      .from("xp_transactions" as any)
      .select("id, activity_type, source_event_key, xp_amount, description, verified, metadata, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(40),
    supabase
      .from("pre_market_plans" as any)
      .select("plan_date, bias, focus_pairs, max_risk_usd, max_trades, checklist, notes")
      .eq("user_id", userId)
      .order("plan_date", { ascending: false })
      .limit(90),
    supabase
      .from("journal_entries")
      .select("entry_date, entry_type, emotion, notes, mistakes, what_went_well, summary, verified_char_count, created_at")
      .eq("user_id", userId)
      .order("created_at", { ascending: false })
      .limit(200),
    supabase
      .from("user_streaks" as any)
      .select("*")
      .eq("user_id", userId)
      .maybeSingle(),
    supabase
      .from("streak_history" as any)
      .select("streak_date, is_rest_day, is_recovered")
      .eq("user_id", userId)
      .order("streak_date", { ascending: false })
      .limit(90),
    supabase
      .from("user_achievements" as any)
      .select("achievement_id, unlocked, unlocked_at")
      .eq("user_id", userId),
    supabase
      .from("discipline_score_history" as any)
      .select("snapshot_date, overall_score, risk_management_score, stop_loss_score, plan_adherence_score, emotional_control_score, consistency_score, eligible_sessions")
      .eq("user_id", userId)
      .order("snapshot_date", { ascending: true })
      .limit(35),
  ]);

  const schemaReady = !txRes.error && !streaksRes.error;
  const prof = (profileRes.data || {}) as any;
  const tz = sanitizeTimezone(prof.timezone || localStorage.getItem("tradifive_user_timezone"));
  const todayStr = formatDateInTimezone(new Date(), tz);
  const weekKey = getIsoWeekKey(todayStr);

  const cfgData = (configRes.data || {}) as any;
  const rewardsConfig: Record<GamificationActivityType, number> = {
    ...DEFAULT_XP_REWARDS,
    ...(cfgData?.rewards && typeof cfgData.rewards === "object" ? cfgData.rewards : {}),
  };
  const dailyXpCap = Number(cfgData?.daily_xp_cap || DAILY_XP_CAP_DEFAULT);

  // Merge DB plans + fallback today plan in localStorage if not yet pushed
  const dbPlans: GamificationPlanInput[] = Array.isArray(plansRes.data)
    ? (plansRes.data as any[]).map((p) => ({
        plan_date: p.plan_date,
        bias: p.bias,
        focus_pairs: Array.isArray(p.focus_pairs) ? p.focus_pairs : [],
        max_risk_usd: p.max_risk_usd,
        max_trades: p.max_trades,
        checklist: p.checklist || {},
        notes: p.notes || "",
      }))
    : [];

  try {
    const localPlanRaw = localStorage.getItem(`tf_premarket_plan_${todayStr}`);
    if (localPlanRaw && !dbPlans.some((p) => p.plan_date === todayStr)) {
      const lp = JSON.parse(localPlanRaw);
      dbPlans.unshift({
        plan_date: todayStr,
        bias: lp.bias,
        focus_pairs: lp.focusPairs || [],
        max_risk_usd: lp.maxRiskUsd,
        max_trades: lp.maxTrades,
        checklist: lp.checklist || {},
        notes: lp.notes || "",
      });
    }
  } catch {
    /* ignore */
  }

  const journals: GamificationJournalInput[] = Array.isArray(journalsRes.data)
    ? (journalsRes.data as any[]).map((j) => ({
        entry_date: j.entry_date || formatDateInTimezone(j.created_at, tz),
        entry_type: j.entry_type || "daily",
        emotion: j.emotion,
        notes: j.notes,
        mistakes: j.mistakes,
        what_went_well: j.what_went_well,
        summary: j.summary,
        verified_char_count: j.verified_char_count,
      }))
    : [];

  const streakRow = (streaksRes.data || {}) as any;
  const plannedRestDates: string[] = Array.isArray(streakRow.planned_rest_dates)
    ? streakRow.planned_rest_dates
    : [];
  const recoveredDates: string[] = Array.isArray(streakHistRes.data)
    ? (streakHistRes.data as any[]).filter((r) => r.is_recovered).map((r) => r.streak_date)
    : [];
  const dbRestDates: string[] = Array.isArray(streakHistRes.data)
    ? (streakHistRes.data as any[]).filter((r) => r.is_rest_day).map((r) => r.streak_date)
    : [];

  const monthKey = todayStr.slice(0, 7);
  const tokensUsedThisMonth =
    streakRow.recovery_month_key === monthKey
      ? Number(streakRow.recovery_tokens_used_month || 0)
      : 0;

  const storedHistory: DisciplineScoreHistoryPoint[] = Array.isArray(scoreHistRes.data)
    ? (scoreHistRes.data as any[]).map((h) => ({
        date: h.snapshot_date,
        overall: h.overall_score,
        riskManagement: h.risk_management_score,
        stopLoss: h.stop_loss_score,
        planAdherence: h.plan_adherence_score,
        emotionalControl: h.emotional_control_score,
        consistency: h.consistency_score,
        sessions: h.eligible_sessions,
      }))
    : [];

  const discipline = computeDisciplineScoreBreakdown({
    trades,
    breaches,
    plans: dbPlans,
    journals,
    riskConfig,
    timeZone: tz,
    storedHistory,
  });

  const streaks = computeThreeStreaks({
    trades,
    breaches,
    plans: dbPlans,
    journals,
    plannedRestDates: Array.from(new Set([...plannedRestDates, ...dbRestDates])),
    recoveredDates,
    recoveryTokensUsedThisMonth: tokensUsedThisMonth,
    timeZone: tz,
  });

  // Ensure personal best never shrinks below persisted DB best
  streaks.disciplineBest = Math.max(streaks.disciplineBest, Number(streakRow.discipline_best || 0));
  streaks.journalBest = Math.max(streaks.journalBest, Number(streakRow.journal_best || 0));
  streaks.riskBest = Math.max(streaks.riskBest, Number(streakRow.risk_best || 0));

  const dbUnlockedMap: Record<string, string | null> = {};
  if (Array.isArray(achRes.data)) {
    (achRes.data as any[]).forEach((row) => {
      if (row.unlocked) {
        dbUnlockedMap[row.achievement_id] = row.unlocked_at || new Date().toISOString();
      }
    });
  }

  const totalVerifiedTrades = trades.filter(
    (t) => !t.is_pending && String(t.symbol || "").toUpperCase() !== "DISCIPLINE_HOLD"
  ).length;

  const achievements = computeAchievements({
    discipline,
    streaks,
    totalPlansCount: dbPlans.length,
    totalJournalsCount: journals.length,
    totalVerifiedTradesCount: totalVerifiedTrades,
    recentBreachesCount: breaches.length,
    dbUnlockedMap,
  });

  const recentTransactions: XpTransactionItem[] = Array.isArray(txRes.data)
    ? (txRes.data as XpTransactionItem[])
    : [];

  const dailyXpEarnedToday = recentTransactions
    .filter((tx) => formatDateInTimezone(tx.created_at, tz) === todayStr)
    .reduce((sum, tx) => sum + Number(tx.xp_amount || 0), 0);

  const totalXp = Math.max(0, Number(prof.xp_total ?? 0));
  const levelInfo = resolveLevelProgress(totalXp);

  const completedActivityKeysToday: string[] = [];
  if (dbPlans.some((p) => p.plan_date === todayStr)) completedActivityKeysToday.push("PRE_MARKET_PLAN");
  if (journals.some((j) => j.entry_date === todayStr && j.entry_type === "daily")) completedActivityKeysToday.push("DAILY_JOURNAL");
  if (journals.some((j) => j.entry_date === todayStr && j.entry_type === "post_market")) completedActivityKeysToday.push("POST_MARKET_REVIEW");
  if (journals.some((j) => getIsoWeekKey(j.entry_date) === weekKey && j.entry_type === "weekly")) {
    completedActivityKeysToday.push("WEEKLY_REVIEW");
  }
  if (
    recentTransactions.some(
      (tx) =>
        tx.activity_type === "AI_COACH_REFLECTION" &&
        formatDateInTimezone(tx.created_at, tz) === todayStr
    )
  ) {
    completedActivityKeysToday.push("AI_COACH_REFLECTION");
  }

  // Persist snapshot asynchronously if schema is ready and signature changed
  if (schemaReady) {
    const syncSig = `${todayStr}:${discipline.overallScore}:${streaks.disciplineCurrent}:${streaks.journalCurrent}:${streaks.riskCurrent}:${totalVerifiedTrades}:${dbPlans.length}:${journals.length}`;
    if (snapshotSyncStampByUser.get(userId) !== syncSig) {
      snapshotSyncStampByUser.set(userId, syncSig);
      supabase
        .rpc("sync_gamification_snapshot" as any, {
          p_snapshot_date: todayStr,
          p_score_payload: {
            overall: discipline.overallScore,
            riskManagement: discipline.pillars.riskManagement.score,
            stopLoss: discipline.pillars.stopLoss.score,
            planAdherence: discipline.pillars.planAdherence.score,
            emotionalControl: discipline.pillars.emotionalControl.score,
            consistency: discipline.pillars.consistency.score,
            delta7d: discipline.scoreDelta7d,
            explanation: discipline.explanation,
            recommendations: discipline.recommendations,
          },
          p_streak_payload: {
            disciplineCurrent: streaks.disciplineCurrent,
            disciplineBest: streaks.disciplineBest,
            journalCurrent: streaks.journalCurrent,
            journalBest: streaks.journalBest,
            riskCurrent: streaks.riskCurrent,
            riskBest: streaks.riskBest,
          },
          p_streak_days_rows: streaks.calendarDays.slice(-30).map((d) => ({
            date: d.date,
            discipline: d.disciplineCompleted,
            journal: d.journalCompleted,
            risk: d.riskCompleted,
            isWeekend: d.isWeekend,
            isRestDay: d.isRestDay,
            isRecovered: d.isRecovered,
          })),
        })
        .then(({ error }) => {
          if (error) {
            snapshotSyncStampByUser.delete(userId);
          }
        });

      // Check idempotent 7-day eligible discipline streak reward (+100 XP)
      if (streaks.disciplineCurrent > 0 && streaks.disciplineCurrent % 7 === 0) {
        awardGamificationXP({
          activityType: "SEVEN_DAY_STREAK",
          sourceEventKey: `streak_7d_${todayStr}_${streaks.disciplineCurrent}`,
          description: `maintaining a ${streaks.disciplineCurrent}-day discipline streak`,
          metadata: { streak: streaks.disciplineCurrent },
        });
      }
    }
  }

  notifyGamificationUpdate(totalXp, levelInfo.level, streaks.disciplineCurrent);

  return {
    userId,
    timeZone: tz,
    leaderboardOptIn: prof.leaderboard_opt_in !== false,
    totalXp,
    levelInfo,
    dailyXpEarnedToday,
    dailyXpCap,
    rewardsConfig,
    recentTransactions,
    discipline,
    streaks,
    achievements,
    plans: dbPlans,
    journals,
    completedActivityKeysToday,
    schemaReady,
  };
}

export async function fetchDisciplineLeaderboard(
  category: "global" | "weekly" | "monthly" | "risk" | "rising" = "global",
  limit = 50
): Promise<LeaderboardResponse> {
  try {
    const { data, error } = await supabase.rpc("get_discipline_leaderboard" as any, {
      p_category: category,
      p_limit: limit,
    });
    if (error || !data) {
      return {
        category,
        min_sessions_required: 5,
        leaderboard: [],
        my_rank: null,
        schemaAvailable: false,
      };
    }
    const res = data as any;
    return {
      category: res.category || category,
      min_sessions_required: Number(res.min_sessions_required ?? 5),
      leaderboard: Array.isArray(res.leaderboard) ? res.leaderboard : [],
      my_rank: res.my_rank || null,
      schemaAvailable: true,
    };
  } catch {
    return {
      category,
      min_sessions_required: 5,
      leaderboard: [],
      my_rank: null,
      schemaAvailable: false,
    };
  }
}

export async function setLeaderboardOptIn(userId: string, optIn: boolean): Promise<boolean> {
  const { error } = await supabase
    .from("profiles")
    .update({ leaderboard_opt_in: optIn } as any)
    .eq("id", userId);
  return !error;
}

export async function toggleRestDayInDb(dateStr: string): Promise<{ ok: boolean; isRestDay?: boolean }> {
  const { data, error } = await supabase.rpc("toggle_planned_rest_day" as any, {
    p_rest_date: dateStr,
  });
  if (error || !data) return { ok: false };
  return { ok: true, isRestDay: Boolean((data as any).is_rest_day) };
}

export async function recoverStreakInDb(missedDateStr: string): Promise<{
  ok: boolean;
  reason?: string;
}> {
  const { data, error } = await supabase.rpc("recover_user_streak" as any, {
    p_missed_date: missedDateStr,
  });
  if (error || !data) return { ok: false, reason: "rpc_unavailable" };
  const res = data as any;
  return { ok: Boolean(res.recovered), reason: res.reason };
}

export async function updateAdminXpConfig(
  rewards: Record<GamificationActivityType, number>,
  dailyXpCap: number
): Promise<boolean> {
  const { error } = await supabase.rpc("admin_update_xp_config" as any, {
    p_rewards: rewards,
    p_daily_xp_cap: dailyXpCap,
  });
  return !error;
}
