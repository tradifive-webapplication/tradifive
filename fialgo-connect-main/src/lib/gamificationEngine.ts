import { isCashflowRecord, isClosedTrade } from "@/lib/tradingMetrics";

/* ============================================================================
 * TRADIFIVE GAMIFICATION 2.0 — DETERMINISTIC CORE ENGINES
 * ============================================================================
 * Pure, testable logic for:
 *   1. 8-Tier XP & Level progression + idempotent event catalog
 *   2. 5-Pillar Weighted Discipline Score (with missing-data & sample guards)
 *   3. 3 Independent Timezone-Aware Streaks (Discipline, Journal, Risk Protection)
 *   4. 9 Core Achievements with verifiable unlock criteria
 * ============================================================================ */

export type GamificationActivityType =
  | "PRE_MARKET_PLAN"
  | "DAILY_JOURNAL"
  | "COMPLETE_TRADE"
  | "TRADE_ENTRY_SL_TP"
  | "FOLLOW_PLANNED_RISK"
  | "RESPECT_DAILY_LOSS_LIMIT"
  | "POST_MARKET_REVIEW"
  | "AI_COACH_REFLECTION"
  | "WEEKLY_REVIEW"
  | "SEVEN_DAY_STREAK";

export const DEFAULT_XP_REWARDS: Record<GamificationActivityType, number> = {
  PRE_MARKET_PLAN: 20,
  DAILY_JOURNAL: 15,
  COMPLETE_TRADE: 5,
  TRADE_ENTRY_SL_TP: 5,
  FOLLOW_PLANNED_RISK: 15,
  RESPECT_DAILY_LOSS_LIMIT: 20,
  POST_MARKET_REVIEW: 20,
  AI_COACH_REFLECTION: 10,
  WEEKLY_REVIEW: 50,
  SEVEN_DAY_STREAK: 100,
};

export const DAILY_XP_CAP_DEFAULT = 250;

export const BANNED_XP_ACTIVITIES = new Set([
  "DEPOSIT",
  "WITHDRAWAL",
  "VOLUME",
  "HIGH_LOT",
  "PROFIT_AMOUNT",
  "TRADE_SPAM",
]);

export interface LevelDefinition {
  level: number;
  name: string;
  minXp: number;
  maxXp: number | null;
}

export const GAMIFICATION_LEVELS: LevelDefinition[] = [
  { level: 1, name: "Beginner", minXp: 0, maxXp: 500 },
  { level: 2, name: "Learner", minXp: 500, maxXp: 1500 },
  { level: 3, name: "Consistent Trader", minXp: 1500, maxXp: 3000 },
  { level: 4, name: "Risk Protector", minXp: 3000, maxXp: 6000 },
  { level: 5, name: "Disciplined Trader", minXp: 6000, maxXp: 10000 },
  { level: 6, name: "Elite Trader", minXp: 10000, maxXp: 20000 },
  { level: 7, name: "Master Trader", minXp: 20000, maxXp: 35000 },
  { level: 8, name: "Legend", minXp: 35000, maxXp: null },
];

export interface LevelProgressInfo {
  level: number;
  name: string;
  nextLevelName: string | null;
  totalXp: number;
  minXp: number;
  nextXp: number;
  xpIntoLevel: number;
  xpNeeded: number;
  progressPct: number;
}

export function resolveLevelProgress(totalXpInput: number): LevelProgressInfo {
  const totalXp = Math.max(0, Math.floor(Number(totalXpInput) || 0));
  let current = GAMIFICATION_LEVELS[0];
  for (const def of GAMIFICATION_LEVELS) {
    if (totalXp >= def.minXp) {
      current = def;
    }
  }
  const nextDef = GAMIFICATION_LEVELS.find((l) => l.level === current.level + 1) ?? null;
  if (!nextDef) {
    return {
      level: current.level,
      name: current.name,
      nextLevelName: null,
      totalXp,
      minXp: current.minXp,
      nextXp: current.minXp,
      xpIntoLevel: totalXp - current.minXp,
      xpNeeded: 0,
      progressPct: 100,
    };
  }
  const span = Math.max(1, nextDef.minXp - current.minXp);
  const xpIntoLevel = Math.max(0, totalXp - current.minXp);
  const xpNeeded = Math.max(0, nextDef.minXp - totalXp);
  const progressPct = Math.min(100, Math.max(0, Math.round((xpIntoLevel / span) * 100)));
  return {
    level: current.level,
    name: current.name,
    nextLevelName: nextDef.name,
    totalXp,
    minXp: current.minXp,
    nextXp: nextDef.minXp,
    xpIntoLevel,
    xpNeeded,
    progressPct,
  };
}

/* ============================================================================
 * TIMEZONE-SAFE DATE HELPERS
 * ============================================================================ */

export function sanitizeTimezone(tz?: string | null): string {
  const candidate = (tz || "").trim() || "Asia/Kolkata";
  try {
    new Intl.DateTimeFormat("en-US", { timeZone: candidate });
    return candidate;
  } catch {
    return "Asia/Kolkata";
  }
}

export function formatDateInTimezone(dateOrIso: Date | string, timeZone?: string | null): string {
  const tz = sanitizeTimezone(timeZone);
  const d = dateOrIso instanceof Date ? dateOrIso : new Date(dateOrIso);
  if (Number.isNaN(d.getTime())) {
    const now = new Date();
    return formatDateInTimezone(now, tz);
  }
  try {
    // en-CA yields YYYY-MM-DD reliably
    return new Intl.DateTimeFormat("en-CA", {
      timeZone: tz,
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
    }).format(d);
  } catch {
    return d.toISOString().slice(0, 10);
  }
}

export function addDaysToDateStr(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  dt.setUTCDate(dt.getUTCDate() + deltaDays);
  return dt.toISOString().slice(0, 10);
}

export function isWeekendDateStr(dateStr: string): boolean {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  const day = dt.getUTCDay();
  return day === 0 || day === 6;
}

export function getIsoWeekKey(dateStr: string): string {
  const [y, m, d] = dateStr.split("-").map(Number);
  const dt = new Date(Date.UTC(y, (m || 1) - 1, d || 1));
  const dayNum = dt.getUTCDay() || 7;
  dt.setUTCDate(dt.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(dt.getUTCFullYear(), 0, 1));
  const weekNo = Math.ceil((((dt.getTime() - yearStart.getTime()) / 86400000) + 1) / 7);
  return `${dt.getUTCFullYear()}-W${String(weekNo).padStart(2, "0")}`;
}

/* ============================================================================
 * INPUT TYPES FOR DETERMINISTIC EVALUATION
 * ============================================================================ */

export interface GamificationTradeInput {
  id?: string;
  ticket?: string | number | null;
  symbol?: string | null;
  trade_type?: string | null;
  type?: string | null;
  lot_size?: number | string | null;
  volume?: number | string | null;
  profit?: number | string | null;
  open_price?: number | null;
  entry_price?: number | null;
  close_price?: number | null;
  exit_price?: number | null;
  stop_loss?: number | null;
  sl?: number | null;
  take_profit?: number | null;
  tp?: number | null;
  opened_at?: string | null;
  open_time?: string | null;
  closed_at?: string | null;
  close_time?: string | null;
  is_pending?: boolean | null;
  status?: string | null;
  notes?: string | null;
  setup?: string | null;
  emotion?: string | null;
  discipline_score?: number | null;
}

export interface GamificationBreachInput {
  id?: string;
  breach_type?: string | null;
  severity?: string | null;
  created_at?: string | null;
}

export interface GamificationPlanInput {
  plan_date: string; // YYYY-MM-DD
  bias?: string;
  focus_pairs?: string[];
  max_risk_usd?: number | string | null;
  max_trades?: number | string | null;
  checklist?: Record<string, boolean> | null;
  notes?: string | null;
}

export interface GamificationJournalInput {
  entry_date: string; // YYYY-MM-DD
  entry_type?: "daily" | "post_market" | "weekly" | string;
  emotion?: string | null;
  notes?: string | null;
  mistakes?: string | null;
  what_went_well?: string | null;
  summary?: string | null;
  verified_char_count?: number | null;
}

export interface GamificationRiskConfigInput {
  maxTradesPerDay?: number;
  maxLotSize?: number;
  maxDailyLossPercent?: number;
  accountBalance?: number;
}

/* ============================================================================
 * 1. DISCIPLINE SCORE ENGINE (5 WEIGHTED PILLARS + SAMPLE/DATA GUARDS)
 * ============================================================================ */

export type ScoreConfidence = "INSUFFICIENT" | "LOW" | "MEDIUM" | "HIGH";

export interface DisciplinePillarScore {
  key: "riskManagement" | "stopLoss" | "planAdherence" | "emotionalControl" | "consistency";
  label: string;
  weight: number; // e.g. 30
  score: number | null; // null if no data yet (not penalized!)
  available: boolean;
  verifiedSource: "mt5_verified" | "hybrid" | "journal_plan";
  summary: string;
}

export interface DisciplineScoreHistoryPoint {
  date: string;
  overall: number;
  riskManagement: number | null;
  stopLoss: number | null;
  planAdherence: number | null;
  emotionalControl: number | null;
  consistency: number | null;
  sessions: number;
}

export interface DisciplineScoreResult {
  overallScore: number;
  rawWeightedScore: number;
  confidenceLevel: ScoreConfidence;
  eligibleSessions: number;
  verifiedTradesCount: number;
  scoreDelta7d: number;
  pillars: {
    riskManagement: DisciplinePillarScore;
    stopLoss: DisciplinePillarScore;
    planAdherence: DisciplinePillarScore;
    emotionalControl: DisciplinePillarScore;
    consistency: DisciplinePillarScore;
  };
  explanation: string;
  recommendations: string[];
  history30d: DisciplineScoreHistoryPoint[];
}

function getTradeTimestamp(t: GamificationTradeInput): string | null {
  return t.closed_at || t.close_time || t.opened_at || t.open_time || null;
}

export function isVerifiedExecutableTrade(t: GamificationTradeInput): boolean {
  if (!t) return false;
  if (t.is_pending) return false;
  if (isCashflowRecord(t as any)) return false;
  if (String(t.symbol || "").toUpperCase() === "DISCIPLINE_HOLD") return false;
  if (!isClosedTrade(t as any)) return false;
  return true;
}

function hasTradeSL(t: GamificationTradeInput): boolean {
  return Number(t.stop_loss ?? t.sl ?? 0) > 0;
}

function computeWindowScore(params: {
  trades: GamificationTradeInput[];
  breaches: GamificationBreachInput[];
  plans: GamificationPlanInput[];
  journals: GamificationJournalInput[];
  riskConfig?: GamificationRiskConfigInput;
  timeZone: string;
  windowStartDate: string;
  windowEndDate: string;
}): {
  overall: number;
  rawWeighted: number;
  confidence: ScoreConfidence;
  eligibleSessions: number;
  verifiedTradesCount: number;
  riskScore: number | null;
  slScore: number | null;
  planScore: number | null;
  emotionScore: number | null;
  consistencyScore: number | null;
  revengeEvents: number;
  overtradeDays: number;
  slRatePct: number;
} {
  const { trades, breaches, plans, journals, riskConfig, timeZone, windowStartDate, windowEndDate } = params;

  const windowTrades = trades.filter((t) => {
    if (!isVerifiedExecutableTrade(t)) return false;
    const ts = getTradeTimestamp(t);
    if (!ts) return false;
    const dStr = formatDateInTimezone(ts, timeZone);
    return dStr >= windowStartDate && dStr <= windowEndDate;
  });

  const windowBreaches = breaches.filter((b) => {
    if (!b.created_at) return false;
    const dStr = formatDateInTimezone(b.created_at, timeZone);
    return dStr >= windowStartDate && dStr <= windowEndDate;
  });

  const windowPlans = plans.filter((p) => p.plan_date >= windowStartDate && p.plan_date <= windowEndDate);
  const windowJournals = journals.filter((j) => j.entry_date >= windowStartDate && j.entry_date <= windowEndDate);

  // Group trades by local trading day
  const tradesByDay = new Map<string, GamificationTradeInput[]>();
  for (const t of windowTrades) {
    const ts = getTradeTimestamp(t)!;
    const dStr = formatDateInTimezone(ts, timeZone);
    const list = tradesByDay.get(dStr) || [];
    list.push(t);
    tradesByDay.set(dStr, list);
  }

  const tradingDaysCount = tradesByDay.size;
  const activityDays = new Set<string>([
    ...Array.from(tradesByDay.keys()),
    ...windowPlans.map((p) => p.plan_date),
    ...windowJournals.map((j) => j.entry_date),
  ]);
  const eligibleSessions = Math.max(tradingDaysCount, activityDays.size);
  const verifiedTradesCount = windowTrades.length;

  // 1) Risk Management (30%)
  const maxLotCap = Number(riskConfig?.maxLotSize || 0);
  let oversizedTrades = 0;
  if (maxLotCap > 0) {
    oversizedTrades = windowTrades.filter((t) => Number(t.lot_size ?? t.volume ?? 0) > maxLotCap).length;
  }

  let riskScore: number | null = null;
  if (verifiedTradesCount > 0 || windowBreaches.length > 0) {
    const severeBreaches = windowBreaches.length;
    const breachPenalty = severeBreaches * 12;
    const lotPenalty = verifiedTradesCount > 0 ? Math.round((oversizedTrades / verifiedTradesCount) * 35) : 0;
    riskScore = Math.max(0, Math.min(100, 100 - breachPenalty - lotPenalty));
  }

  // 2) Stop Loss Discipline (25%)
  let slScore: number | null = null;
  let slRatePct = 0;
  if (verifiedTradesCount > 0) {
    const slCount = windowTrades.filter(hasTradeSL).length;
    slRatePct = Math.round((slCount / verifiedTradesCount) * 100);
    slScore = slRatePct;
  }

  // 3) Pre-Market Plan Adherence (20%)
  // Never penalize if user hasn't created any plans & has 0 trading sessions requiring plans;
  // Once plans exist or user trades actively alongside plans, measure plan checklist & trade cap adherence.
  let planScore: number | null = null;
  if (windowPlans.length > 0) {
    const planMap = new Map<string, GamificationPlanInput>();
    windowPlans.forEach((p) => planMap.set(p.plan_date, p));

    let accum = 0;
    let count = 0;
    planMap.forEach((p, dateStr) => {
      const checks = p.checklist ? Object.values(p.checklist).filter(Boolean).length : 0;
      const checkPct = Math.min(100, Math.round((checks / 4) * 60) + (p.bias ? 20 : 0) + ((p.focus_pairs?.length || 0) > 0 ? 20 : 0));
      const dayTrades = tradesByDay.get(dateStr) || [];
      const maxPlanTrades = Number(p.max_trades || 0);
      const capPenalty = maxPlanTrades > 0 && dayTrades.length > maxPlanTrades ? Math.min(35, (dayTrades.length - maxPlanTrades) * 15) : 0;
      accum += Math.max(0, checkPct - capPenalty);
      count += 1;
    });
    if (count > 0) {
      planScore = Math.round(accum / count);
    }
  } else if (tradingDaysCount >= 5) {
    // Only give a gentle partial signal after 5+ active days without any plan
    planScore = 45;
  }

  // 4) Emotional Control (15%) — detects rapid <15m revenge re-entries & post-loss lot doubling
  let emotionScore: number | null = null;
  let revengeEvents = 0;
  const sortedAsc = [...windowTrades].sort((a, b) => {
    const ta = new Date(getTradeTimestamp(a) || 0).getTime();
    const tb = new Date(getTradeTimestamp(b) || 0).getTime();
    return ta - tb;
  });

  if (sortedAsc.length >= 2) {
    for (let i = 1; i < sortedAsc.length; i++) {
      const prev = sortedAsc[i - 1];
      const curr = sortedAsc[i];
      const prevProfit = Number(prev.profit ?? 0);
      const prevCloseMs = new Date(prev.closed_at || prev.close_time || getTradeTimestamp(prev) || 0).getTime();
      const currOpenMs = new Date(curr.opened_at || curr.open_time || getTradeTimestamp(curr) || 0).getTime();
      if (prevProfit < 0 && prevCloseMs > 0 && currOpenMs > prevCloseMs) {
        const gapMin = (currOpenMs - prevCloseMs) / 60000;
        const prevLot = Number(prev.lot_size ?? prev.volume ?? 0);
        const currLot = Number(curr.lot_size ?? curr.volume ?? 0);
        if (gapMin < 15 && currLot >= prevLot) {
          revengeEvents += 1;
        }
      }
    }
    const cooldownBreaches = windowBreaches.filter((b) =>
      String(b.breach_type || "").toLowerCase().includes("cooldown") ||
      String(b.breach_type || "").toLowerCase().includes("revenge")
    ).length;
    emotionScore = Math.max(0, Math.min(100, 100 - (revengeEvents + cooldownBreaches) * 14));
  } else if (windowJournals.length > 0) {
    const calmCount = windowJournals.filter((j) =>
      ["disciplined", "calm", "neutral"].includes(String(j.emotion || "").toLowerCase())
    ).length;
    emotionScore = Math.round(70 + (calmCount / windowJournals.length) * 30);
  }

  // 5) Consistency (10%) — daily trade cap respect & review cadence
  let consistencyScore: number | null = null;
  let overtradeDays = 0;
  const dailyCap = Number(riskConfig?.maxTradesPerDay || 4);
  if (tradingDaysCount > 0 || windowJournals.length > 0) {
    tradesByDay.forEach((dayTrades) => {
      if (dailyCap > 0 && dayTrades.length > dailyCap) {
        overtradeDays += 1;
      }
    });
    const overtradePenalty = tradingDaysCount > 0 ? Math.round((overtradeDays / tradingDaysCount) * 45) : 0;
    const reviewBonus = Math.min(20, windowJournals.length * 5 + windowPlans.length * 3);
    consistencyScore = Math.max(0, Math.min(100, 80 - overtradePenalty + reviewBonus));
  }

  // Re-normalize available weights so missing optional data is NEVER penalized!
  const activePillars: Array<{ score: number; weight: number }> = [];
  if (riskScore !== null) activePillars.push({ score: riskScore, weight: 30 });
  if (slScore !== null) activePillars.push({ score: slScore, weight: 25 });
  if (planScore !== null) activePillars.push({ score: planScore, weight: 20 });
  if (emotionScore !== null) activePillars.push({ score: emotionScore, weight: 15 });
  if (consistencyScore !== null) activePillars.push({ score: consistencyScore, weight: 10 });

  let rawWeighted = 0;
  if (activePillars.length > 0) {
    const totalWeight = activePillars.reduce((acc, p) => acc + p.weight, 0);
    rawWeighted = Math.round(
      activePillars.reduce((acc, p) => acc + (p.score * p.weight) / totalWeight, 0)
    );
  }

  let confidence: ScoreConfidence = "HIGH";
  if (eligibleSessions < 3 && verifiedTradesCount < 3) {
    confidence = "INSUFFICIENT";
  } else if (eligibleSessions < 5) {
    confidence = "LOW";
  } else if (eligibleSessions < 10) {
    confidence = "MEDIUM";
  }

  // Sample-size guard: do NOT hand out a 95-100 score when history is insufficient
  const overall =
    confidence === "INSUFFICIENT"
      ? (eligibleSessions === 0 && verifiedTradesCount === 0 ? 0 : Math.min(rawWeighted, 82))
      : confidence === "LOW"
      ? Math.min(rawWeighted, 92)
      : rawWeighted;

  return {
    overall,
    rawWeighted,
    confidence,
    eligibleSessions,
    verifiedTradesCount,
    riskScore,
    slScore,
    planScore,
    emotionScore,
    consistencyScore,
    revengeEvents,
    overtradeDays,
    slRatePct,
  };
}

export function computeDisciplineScoreBreakdown(params: {
  trades: GamificationTradeInput[];
  breaches?: GamificationBreachInput[];
  plans?: GamificationPlanInput[];
  journals?: GamificationJournalInput[];
  riskConfig?: GamificationRiskConfigInput;
  timeZone?: string | null;
  referenceDate?: Date;
  storedHistory?: DisciplineScoreHistoryPoint[];
}): DisciplineScoreResult {
  const tz = sanitizeTimezone(params.timeZone);
  const refDate = params.referenceDate ?? new Date();
  const todayStr = formatDateInTimezone(refDate, tz);
  const start30Str = addDaysToDateStr(todayStr, -29);
  const startPrev7EndStr = addDaysToDateStr(todayStr, -7);
  const startPrev30Str = addDaysToDateStr(startPrev7EndStr, -29);

  const trades = params.trades || [];
  const breaches = params.breaches || [];
  const plans = params.plans || [];
  const journals = params.journals || [];

  const current = computeWindowScore({
    trades,
    breaches,
    plans,
    journals,
    riskConfig: params.riskConfig,
    timeZone: tz,
    windowStartDate: start30Str,
    windowEndDate: todayStr,
  });

  const previous = computeWindowScore({
    trades,
    breaches,
    plans,
    journals,
    riskConfig: params.riskConfig,
    timeZone: tz,
    windowStartDate: startPrev30Str,
    windowEndDate: startPrev7EndStr,
  });

  const scoreDelta7d =
    previous.eligibleSessions > 0 && current.eligibleSessions > 0
      ? current.overall - previous.overall
      : 0;

  // Build rolling 30d trend series (reusing stored history when present, otherwise deterministic snapshots)
  const storedMap = new Map<string, DisciplineScoreHistoryPoint>();
  (params.storedHistory || []).forEach((pt) => storedMap.set(pt.date, pt));

  const history30d: DisciplineScoreHistoryPoint[] = [];
  for (let i = 29; i >= 0; i--) {
    const snapDate = addDaysToDateStr(todayStr, -i);
    const stored = storedMap.get(snapDate);
    if (stored) {
      history30d.push(stored);
    } else if (i === 0 || i % 3 === 0 || i <= 6) {
      const wStart = addDaysToDateStr(snapDate, -29);
      const snap = computeWindowScore({
        trades,
        breaches,
        plans,
        journals,
        riskConfig: params.riskConfig,
        timeZone: tz,
        windowStartDate: wStart,
        windowEndDate: snapDate,
      });
      if (snap.eligibleSessions > 0 || snapDate === todayStr) {
        history30d.push({
          date: snapDate,
          overall: snap.overall,
          riskManagement: snap.riskScore,
          stopLoss: snap.slScore,
          planAdherence: snap.planScore,
          emotionalControl: snap.emotionScore,
          consistency: snap.consistencyScore,
          sessions: snap.eligibleSessions,
        });
      }
    }
  }

  // Explanation & actionable recommendations
  const explanations: string[] = [];
  const recommendations: string[] = [];

  if (current.eligibleSessions === 0 && current.verifiedTradesCount === 0) {
    explanations.push("No verified sessions or discipline activities logged in the last 30 days yet.");
    recommendations.push("Complete today's Pre-Market Plan (+20 XP) or log a verified trade with Stop Loss.");
  } else {
    if (current.confidence === "INSUFFICIENT") {
      explanations.push(
        `Sample guard active (${current.eligibleSessions}/3 minimum sessions completed): score is capped at ${current.overall}/100 until 3+ sessions verify consistency.`
      );
    } else if (scoreDelta7d > 0) {
      explanations.push(`Discipline Score rose by +${scoreDelta7d} pts vs last week.`);
    } else if (scoreDelta7d < 0) {
      explanations.push(`Discipline Score dropped by ${scoreDelta7d} pts vs last week.`);
    } else {
      explanations.push(`Discipline Score is steady at ${current.overall}/100 across ${current.eligibleSessions} sessions.`);
    }

    if (current.slScore !== null && current.slScore < 90) {
      recommendations.push(
        `Stop-Loss protection is at ${current.slRatePct}%. Attach a protective SL on every order before entry.`
      );
    }
    if (current.revengeEvents > 0) {
      recommendations.push(
        `${current.revengeEvents} rapid post-loss re-entr${current.revengeEvents === 1 ? "y" : "ies"} detected (<15m). Enforce a mandatory 15-minute cooldown after any loss.`
      );
    }
    if (current.overtradeDays > 0) {
      recommendations.push(
        `You exceeded your daily trade quota on ${current.overtradeDays} day${current.overtradeDays === 1 ? "" : "s"}. Stick to your planned trade cap.`
      );
    }
    if (current.planScore === null || current.planScore < 75) {
      recommendations.push("Complete your Pre-Market Plan (bias, focus pairs, max trades) before trading to strengthen the 20% Plan Adherence pillar.");
    }
    if (recommendations.length === 0) {
      recommendations.push("Execution discipline is clean across active pillars. Maintain SL adherence and post-market reviews.");
    }
  }

  return {
    overallScore: current.overall,
    rawWeightedScore: current.rawWeighted,
    confidenceLevel: current.confidence,
    eligibleSessions: current.eligibleSessions,
    verifiedTradesCount: current.verifiedTradesCount,
    scoreDelta7d,
    pillars: {
      riskManagement: {
        key: "riskManagement",
        label: "Risk Management",
        weight: 30,
        score: current.riskScore,
        available: current.riskScore !== null,
        verifiedSource: "mt5_verified",
        summary:
          current.riskScore === null
            ? "Awaiting verified trade & Risk Guard history"
            : `${breaches.length} recent Risk Guard violation${breaches.length === 1 ? "" : "s"}`,
      },
      stopLoss: {
        key: "stopLoss",
        label: "Stop Loss Discipline",
        weight: 25,
        score: current.slScore,
        available: current.slScore !== null,
        verifiedSource: "mt5_verified",
        summary:
          current.slScore === null
            ? "No closed orders in 30d window"
            : `${current.slRatePct}% of ${current.verifiedTradesCount} trades protected with SL`,
      },
      planAdherence: {
        key: "planAdherence",
        label: "Pre-Market Plan Adherence",
        weight: 20,
        score: current.planScore,
        available: current.planScore !== null,
        verifiedSource: plans.length > 0 ? "hybrid" : "journal_plan",
        summary:
          plans.length > 0
            ? `${plans.length} pre-market plan${plans.length === 1 ? "" : "s"} logged & checked against fills`
            : "Log Pre-Market Plans to activate this 20% weight",
      },
      emotionalControl: {
        key: "emotionalControl",
        label: "Emotional Control",
        weight: 15,
        score: current.emotionScore,
        available: current.emotionScore !== null,
        verifiedSource: current.verifiedTradesCount >= 2 ? "mt5_verified" : "journal_plan",
        summary:
          current.emotionScore === null
            ? "Needs 2+ trades or journal reflections"
            : `${current.revengeEvents} rapid post-loss revenge pattern${current.revengeEvents === 1 ? "" : "s"}`,
      },
      consistency: {
        key: "consistency",
        label: "Consistency",
        weight: 10,
        score: current.consistencyScore,
        available: current.consistencyScore !== null,
        verifiedSource: "hybrid",
        summary:
          current.consistencyScore === null
            ? "Awaiting active trading or review days"
            : `${current.overtradeDays} overtrading day${current.overtradeDays === 1 ? "" : "s"} across ${current.eligibleSessions} sessions`,
      },
    },
    explanation: explanations.join(" "),
    recommendations: recommendations.slice(0, 4),
    history30d,
  };
}

/* ============================================================================
 * 2. THREE INDEPENDENT STREAK ENGINE
 * ============================================================================ */

export interface StreakMilestoneDef {
  days: number;
  title: string;
  badgeColor: string;
}

export const STREAK_MILESTONES: StreakMilestoneDef[] = [
  { days: 3, title: "Starter", badgeColor: "blue" },
  { days: 7, title: "Consistent", badgeColor: "emerald" },
  { days: 14, title: "Focused", badgeColor: "indigo" },
  { days: 21, title: "Unbreakable", badgeColor: "orange" },
  { days: 30, title: "Discipline Master", badgeColor: "amber" },
  { days: 60, title: "Elite Consistency", badgeColor: "purple" },
  { days: 100, title: "Legend", badgeColor: "gold" },
];

export type DayCalendarStatus = "completed" | "missed" | "rest" | "weekend" | "recovered" | "upcoming" | "today_pending";

export interface StreakCalendarDay {
  date: string;
  disciplineCompleted: boolean;
  journalCompleted: boolean;
  riskCompleted: boolean;
  isWeekend: boolean;
  isRestDay: boolean;
  isRecovered: boolean;
  status: DayCalendarStatus;
}

export interface ThreeStreaksResult {
  timeZone: string;
  disciplineCurrent: number;
  disciplineBest: number;
  journalCurrent: number;
  journalBest: number;
  riskCurrent: number;
  riskBest: number;
  nextMilestone: StreakMilestoneDef;
  daysToNextMilestone: number;
  recoveryTokensRemaining: number;
  recoverableDate: string | null;
  calendarDays: StreakCalendarDay[]; // rolling last 35 days (inclusive of today)
}

function calcLongestAndCurrent(
  orderedDays: Array<{ completed: boolean; protectedPause: boolean; isToday: boolean }>
): { current: number; best: number } {
  let best = 0;
  let running = 0;
  for (let i = 0; i < orderedDays.length; i++) {
    const day = orderedDays[i];
    if (day.completed) {
      running += 1;
      if (running > best) best = running;
    } else if (day.protectedPause || day.isToday) {
      // Weekends, holidays, planned rest days, or today before session ends do NOT break the streak
      continue;
    } else {
      running = 0;
    }
  }
  // Current active streak is running counter at the end
  return { current: running, best };
}

export function computeThreeStreaks(params: {
  trades: GamificationTradeInput[];
  breaches?: GamificationBreachInput[];
  plans?: GamificationPlanInput[];
  journals?: GamificationJournalInput[];
  plannedRestDates?: string[];
  recoveredDates?: string[];
  marketHolidays?: string[];
  recoveryTokensUsedThisMonth?: number;
  timeZone?: string | null;
  referenceDate?: Date;
  lookbackDays?: number;
}): ThreeStreaksResult {
  const tz = sanitizeTimezone(params.timeZone);
  const refDate = params.referenceDate ?? new Date();
  const todayStr = formatDateInTimezone(refDate, tz);
  const lookback = Math.max(35, params.lookbackDays ?? 60);

  const restSet = new Set(params.plannedRestDates || []);
  const recoveredSet = new Set(params.recoveredDates || []);
  const holidaySet = new Set(params.marketHolidays || []);

  const planDates = new Set((params.plans || []).map((p) => p.plan_date));
  const journalDates = new Set((params.journals || []).map((j) => j.entry_date));

  const tradesByDate = new Map<string, GamificationTradeInput[]>();
  for (const t of params.trades || []) {
    if (!isVerifiedExecutableTrade(t)) continue;
    const ts = getTradeTimestamp(t);
    if (!ts) continue;
    const dStr = formatDateInTimezone(ts, tz);
    const list = tradesByDate.get(dStr) || [];
    list.push(t);
    tradesByDate.set(dStr, list);
  }

  const breachesByDate = new Map<string, number>();
  for (const b of params.breaches || []) {
    if (!b.created_at) continue;
    const dStr = formatDateInTimezone(b.created_at, tz);
    breachesByDate.set(dStr, (breachesByDate.get(dStr) || 0) + 1);
  }

  const startStr = addDaysToDateStr(todayStr, -(lookback - 1));
  const allDays: StreakCalendarDay[] = [];

  for (let i = 0; i < lookback; i++) {
    const dateStr = addDaysToDateStr(startStr, i);
    const dayTrades = tradesByDate.get(dateStr) || [];
    const dayBreaches = breachesByDate.get(dateStr) || 0;
    const isWeekend = isWeekendDateStr(dateStr);
    const isHoliday = holidaySet.has(dateStr);
    const isRestDay = restSet.has(dateStr) || isHoliday;
    const isRecovered = recoveredSet.has(dateStr);
    const hasPlan = planDates.has(dateStr);
    const hasJournal = journalDates.has(dateStr);
    const hasTrades = dayTrades.length > 0;
    const allHaveSL = hasTrades ? dayTrades.every(hasTradeSL) : false;

    const riskCompleted =
      (hasTrades && allHaveSL && dayBreaches === 0) || isRecovered;
    const journalCompleted = hasJournal || isRecovered;
    const disciplineCompleted =
      hasPlan || hasJournal || (hasTrades && dayBreaches === 0 && (allHaveSL || dayTrades.some((t) => Number(t.profit ?? 0) >= 0))) || isRecovered;

    let status: DayCalendarStatus = "missed";
    if (isRecovered) {
      status = "recovered";
    } else if (disciplineCompleted) {
      status = "completed";
    } else if (isRestDay) {
      status = "rest";
    } else if (isWeekend) {
      status = "weekend";
    } else if (dateStr === todayStr) {
      status = "today_pending";
    } else if (dateStr > todayStr) {
      status = "upcoming";
    }

    allDays.push({
      date: dateStr,
      disciplineCompleted,
      journalCompleted,
      riskCompleted,
      isWeekend,
      isRestDay,
      isRecovered,
      status,
    });
  }

  const disciplineEval = calcLongestAndCurrent(
    allDays.map((d) => ({
      completed: d.disciplineCompleted,
      // Do not break on weekends, rest days, or days with 0 trades if no breach occurred?
      // Wait: if an eligible weekday had 0 discipline activity (unless marked rest/weekend), discipline streak resets;
      // Risk Protection streak specifically does NOT force daily trading so no-trade weekdays with 0 breaches pause rather than break!
      protectedPause: d.isWeekend || d.isRestDay,
      isToday: d.date === todayStr,
    }))
  );

  const journalEval = calcLongestAndCurrent(
    allDays.map((d) => ({
      completed: d.journalCompleted,
      protectedPause: d.isWeekend || d.isRestDay,
      isToday: d.date === todayStr,
    }))
  );

  const riskEval = calcLongestAndCurrent(
    allDays.map((d) => {
      const hadTrades = (tradesByDate.get(d.date) || []).length > 0;
      const hadBreaches = (breachesByDate.get(d.date) || 0) > 0;
      return {
        completed: d.riskCompleted,
        protectedPause: d.isWeekend || d.isRestDay || (!hadTrades && !hadBreaches),
        isToday: d.date === todayStr,
      };
    })
  );

  const nextMilestone =
    STREAK_MILESTONES.find((m) => disciplineEval.current < m.days) ??
    STREAK_MILESTONES[STREAK_MILESTONES.length - 1];

  const tokensUsed = Math.max(0, Number(params.recoveryTokensUsedThisMonth || 0));
  const recoveryTokensRemaining = Math.max(0, 1 - tokensUsed);

  // Latest missed eligible day within last 3 days (excluding today) with 0 breaches
  let recoverableDate: string | null = null;
  if (recoveryTokensRemaining > 0) {
    for (let offset = 1; offset <= 3; offset++) {
      const candidateDate = addDaysToDateStr(todayStr, -offset);
      const dayEntry = allDays.find((d) => d.date === candidateDate);
      if (
        dayEntry &&
        dayEntry.status === "missed" &&
        (breachesByDate.get(candidateDate) || 0) === 0
      ) {
        recoverableDate = candidateDate;
        break;
      }
    }
  }

  return {
    timeZone: tz,
    disciplineCurrent: disciplineEval.current,
    disciplineBest: disciplineEval.best,
    journalCurrent: journalEval.current,
    journalBest: journalEval.best,
    riskCurrent: riskEval.current,
    riskBest: riskEval.best,
    nextMilestone,
    daysToNextMilestone: Math.max(0, nextMilestone.days - disciplineEval.current),
    recoveryTokensRemaining,
    recoverableDate,
    calendarDays: allDays.slice(-35),
  };
}

/* ============================================================================
 * 3. ACHIEVEMENTS & BADGES ENGINE (9 SPECIFIED BADGES)
 * ============================================================================ */

export interface AchievementStatus {
  id:
    | "capital_protector"
    | "unbreakable"
    | "plan_master"
    | "risk_legend"
    | "journal_master"
    | "emotional_controller"
    | "consistency_king"
    | "first_100_trades"
    | "discipline_champion";
  name: string;
  description: string;
  unlockConditions: string;
  category: "risk" | "streak" | "consistency" | "discipline" | "execution";
  tier: "gold" | "silver" | "bronze";
  progressCurrent: number;
  progressTarget: number;
  progressPct: number;
  unlocked: boolean;
  unlockedAt?: string | null;
}

export function computeAchievements(params: {
  discipline: DisciplineScoreResult;
  streaks: ThreeStreaksResult;
  totalPlansCount: number;
  totalJournalsCount: number;
  totalVerifiedTradesCount: number;
  recentBreachesCount: number;
  dbUnlockedMap?: Record<string, string | null>; // achievement_id -> unlocked_at
}): AchievementStatus[] {
  const {
    discipline,
    streaks,
    totalPlansCount,
    totalJournalsCount,
    totalVerifiedTradesCount,
    recentBreachesCount,
    dbUnlockedMap = {},
  } = params;

  const cleanRiskSessions = Math.max(
    0,
    discipline.eligibleSessions - Math.min(discipline.eligibleSessions, recentBreachesCount)
  );
  const riskScore = discipline.pillars.riskManagement.score ?? 0;
  const emoScore = discipline.pillars.emotionalControl.score ?? 0;
  const consScore = discipline.pillars.consistency.score ?? 0;

  const defs: Array<Omit<AchievementStatus, "progressPct">> = [
    {
      id: "capital_protector",
      name: "Capital Protector",
      description: "Protect account equity with strict Risk Guard compliance across trading sessions.",
      unlockConditions: "Maintain risk compliance across 30 eligible sessions",
      category: "risk",
      tier: "gold",
      progressCurrent: Math.min(30, cleanRiskSessions),
      progressTarget: 30,
      unlocked: Boolean(dbUnlockedMap.capital_protector) || cleanRiskSessions >= 30,
      unlockedAt: dbUnlockedMap.capital_protector ?? null,
    },
    {
      id: "unbreakable",
      name: "Unbreakable",
      description: "Unwavering daily discipline across market sessions and rest cycles.",
      unlockConditions: "Complete a 30-day discipline streak",
      category: "streak",
      tier: "gold",
      progressCurrent: Math.min(30, Math.max(streaks.disciplineCurrent, streaks.disciplineBest)),
      progressTarget: 30,
      unlocked: Boolean(dbUnlockedMap.unbreakable) || Math.max(streaks.disciplineCurrent, streaks.disciplineBest) >= 30,
      unlockedAt: dbUnlockedMap.unbreakable ?? null,
    },
    {
      id: "plan_master",
      name: "Plan Master",
      description: "Execute from preparation rather than impulse.",
      unlockConditions: "Complete 20 pre-market plans",
      category: "consistency",
      tier: "silver",
      progressCurrent: Math.min(20, totalPlansCount),
      progressTarget: 20,
      unlocked: Boolean(dbUnlockedMap.plan_master) || totalPlansCount >= 20,
      unlockedAt: dbUnlockedMap.plan_master ?? null,
    },
    {
      id: "risk_legend",
      name: "Risk Legend",
      description: "Elite position sizing and drawdown containment with verified history.",
      unlockConditions: "Reach 95+ Risk Management Score with >= 10 eligible sessions",
      category: "risk",
      tier: "gold",
      progressCurrent: Math.min(95, riskScore),
      progressTarget: 95,
      unlocked: Boolean(dbUnlockedMap.risk_legend) || (discipline.eligibleSessions >= 10 && riskScore >= 95),
      unlockedAt: dbUnlockedMap.risk_legend ?? null,
    },
    {
      id: "journal_master",
      name: "Journal Master",
      description: "Deep self-reflection across daily logs and reviews.",
      unlockConditions: "Complete 100 journal entries",
      category: "consistency",
      tier: "gold",
      progressCurrent: Math.min(100, totalJournalsCount),
      progressTarget: 100,
      unlocked: Boolean(dbUnlockedMap.journal_master) || totalJournalsCount >= 100,
      unlockedAt: dbUnlockedMap.journal_master ?? null,
    },
    {
      id: "emotional_controller",
      name: "Emotional Controller",
      description: "Zero revenge trading or tilt cascades under live pressure.",
      unlockConditions: "Maintain 85+ Emotional Control score across >= 10 sessions",
      category: "discipline",
      tier: "silver",
      progressCurrent: Math.min(85, emoScore),
      progressTarget: 85,
      unlocked: Boolean(dbUnlockedMap.emotional_controller) || (discipline.eligibleSessions >= 10 && emoScore >= 85),
      unlockedAt: dbUnlockedMap.emotional_controller ?? null,
    },
    {
      id: "consistency_king",
      name: "Consistency King",
      description: "Steady routine cadence across weekly trading cycles.",
      unlockConditions: "Maintain 85+ Consistency score across >= 10 sessions",
      category: "consistency",
      tier: "silver",
      progressCurrent: Math.min(85, consScore),
      progressTarget: 85,
      unlocked: Boolean(dbUnlockedMap.consistency_king) || (discipline.eligibleSessions >= 10 && consScore >= 85),
      unlockedAt: dbUnlockedMap.consistency_king ?? null,
    },
    {
      id: "first_100_trades",
      name: "First 100 Trades",
      description: "Meaningful verified trade sample recorded in the Tradifive ledger.",
      unlockConditions: "Complete 100 recorded verified trades",
      category: "execution",
      tier: "bronze",
      progressCurrent: Math.min(100, totalVerifiedTradesCount),
      progressTarget: 100,
      unlocked: Boolean(dbUnlockedMap.first_100_trades) || totalVerifiedTradesCount >= 100,
      unlockedAt: dbUnlockedMap.first_100_trades ?? null,
    },
    {
      id: "discipline_champion",
      name: "Discipline Champion",
      description: "Institutional-tier overall Discipline Score backed by real telemetry.",
      unlockConditions: "Achieve 90+ overall Discipline Score with >= 15 eligible sessions",
      category: "discipline",
      tier: "gold",
      progressCurrent: Math.min(90, discipline.overallScore),
      progressTarget: 90,
      unlocked: Boolean(dbUnlockedMap.discipline_champion) || (discipline.eligibleSessions >= 15 && discipline.overallScore >= 90),
      unlockedAt: dbUnlockedMap.discipline_champion ?? null,
    },
  ];

  return defs.map((item) => ({
    ...item,
    progressPct: Math.min(
      100,
      Math.max(0, Math.round((item.progressCurrent / Math.max(1, item.progressTarget)) * 100))
    ),
  }));
}
