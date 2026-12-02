import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { isCashflowRecord } from "@/lib/tradingMetrics";
import { resolveLevelProgress, formatDateInTimezone, sanitizeTimezone } from "@/lib/gamificationEngine";

// ── ALLOWED XP EVENT TYPES ──────────────────────────────────────────────────
// XP is ONLY awarded for trading-related actions and referrals.
// Social actions (likes, follows, comments) do NOT earn XP.
const ALLOWED_XP_EVENTS = new Set([
  'DAILY_CHECKIN',
  'DAILY_DIRECTIVE',
  'TRADE_XP',
  'REFERRAL',
  'MT5_CONNECT',
  'JOURNAL_ENTRY',
  'ZERO_RISK_VIOLATION',
  'WEEKLY_CONSISTENCY',
  'COMPETITION',
  'SIM_ACTION',  // legacy — kept for backward compat
]);

export interface LedgerEntry {
  event: string;
  date: string;
  mult: string;
  xp: string;
}

export interface GamificationState {
  level: number;
  xp: number;
  xp_required: number;
  streak: number;
  bounty_balance: number;
  ledger: LedgerEntry[];
  unlocked_items: number[];
  completed_missions: number[];
}

const STORAGE_KEY = "tradifive_gamification_state";
const USER_ID_STORAGE_KEY = "tradifive_gamification_user_id";
const DISCIPLINE_STORAGE_KEY = "tradifive_forex_discipline_state";

export function clearGamificationCache(nextUserId?: string) {
  try {
    localStorage.removeItem(STORAGE_KEY);
    localStorage.removeItem(DISCIPLINE_STORAGE_KEY);
    localStorage.removeItem("tradifive_past_journal_hashes");
    if (nextUserId) {
      localStorage.setItem(USER_ID_STORAGE_KEY, nextUserId);
    } else {
      localStorage.removeItem(USER_ID_STORAGE_KEY);
    }
  } catch {
    /* ignore storage error */
  }
}

const DEFAULT_STATE: GamificationState = {
  level: 1,
  xp: 0,
  xp_required: 500,
  streak: 0,
  bounty_balance: 0,
  ledger: [],
  unlocked_items: [],
  completed_missions: [],
};

const triggerStateUpdate = () => {
  window.dispatchEvent(new Event("tradifive_xp_update"));
};

export function getGamificationState(): GamificationState {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (!stored) {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_STATE));
    return DEFAULT_STATE;
  }
  try {
    const parsed = JSON.parse(stored);
    // Auto-purge any stale mock seed values
    if (
      parsed.xp === 1030 ||
      parsed.xp === 3030 ||
      parsed.xp === 350 ||
      parsed.streak === 18 ||
      parsed.streak === 16
    ) {
      const clean = { ...DEFAULT_STATE };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
      return clean;
    }
    return parsed;
  } catch (e) {
    return DEFAULT_STATE;
  }
}

export function saveGamificationState(state: GamificationState) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  triggerStateUpdate();
}

// Client-side rate limit for XP events (anti-abuse)
const XP_RATE_WINDOW_MS = 60_000; // 1 minute
const MAX_XP_EVENTS_PER_WINDOW = 10;
let xpEventCount = 0;
let xpWindowStart = Date.now();

function isXPRateLimited(): boolean {
  const now = Date.now();
  if (now - xpWindowStart > XP_RATE_WINDOW_MS) {
    xpEventCount = 0;
    xpWindowStart = now;
  }
  xpEventCount++;
  return xpEventCount > MAX_XP_EVENTS_PER_WINDOW;
}

// Background sync helper — syncs XP to Supabase server-side
const syncXPToSupabase = (amount: number, currentXP: number, currentLevel: number, eventName: string, state: GamificationState) => {
  supabase.auth.getSession().then(({ data: { session } }) => {
    if (session?.user) {
      const userId = session.user.id;

      // 1. Sync stats to profiles table
      supabase
        .from('profiles')
        .update({
          xp_total: currentXP,
          xp_level: currentLevel,
          streak_days: state.streak
        })
        .eq('id', userId)
        .then(({ error }) => {
          if (error) console.error('Error syncing profile XP:', error);
        });

      // 2. Log transaction in user_xp_ledger with event type
      const eventType = ALLOWED_XP_EVENTS.has('SIM_ACTION') ? 'SIM_ACTION' : 'DAILY_DIRECTIVE';
      supabase
        .from('user_xp_ledger')
        .insert({
          user_id: userId,
          xp_amount: amount,
          event_type: eventType,
          description: eventName,
          source_page: 'rewards'
        })
        .then(({ error }) => {
          if (error) console.error('Error logging XP transaction:', error);
        });
    }
  });
};

export function addXP(amount: number, eventName: string, multLabel = "1.0x") {
  // Anti-abuse: check rate limit
  if (isXPRateLimited()) {
    console.warn('XP rate limit hit — too many XP events in short period');
    return getGamificationState();
  }

  const state = getGamificationState();
  let currentXP = state.xp + amount;
  let currentLevel = state.level;
  let currentXpRequired = state.xp_required;
  let leveledUp = false;

  while (currentXP >= currentXpRequired) {
    currentXP -= currentXpRequired;
    currentLevel += 1;
    currentXpRequired = Math.floor(500 * Math.pow(currentLevel, 1.2));
    leveledUp = true;
  }

  const rewardCurrencyGained = amount;
  const newBalance = state.bounty_balance + rewardCurrencyGained;

  const dateStr = new Date().toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const newEntry: LedgerEntry = {
    event: eventName,
    date: dateStr,
    mult: multLabel,
    xp: `+${amount} XP`,
  };

  const updatedState: GamificationState = {
    ...state,
    level: currentLevel,
    xp: currentXP,
    xp_required: currentXpRequired,
    bounty_balance: newBalance,
    ledger: [newEntry, ...state.ledger].slice(0, 50),
  };

  saveGamificationState(updatedState);

  // Trigger background database synchronization
  syncXPToSupabase(amount, currentXP, currentLevel, eventName, updatedState);

  if (leveledUp) {
    toast.success(`🎉 LEVEL UP! You reached Level ${currentLevel}!`, {
      description: "Unlocked new platform benefits and profile customizations.",
      duration: 5000,
    });
  } else {
    toast.success(`${eventName}: +${amount} XP!`);
  }

  return updatedState;
}

export function unlockBenefit(itemId: number, cost: number): boolean {
  const state = getGamificationState();
  if (state.bounty_balance < cost) {
    toast.error("Insufficient bounty balance to unlock this item!");
    return false;
  }

  if (state.unlocked_items.includes(itemId)) {
    toast.error("This benefit is already unlocked!");
    return false;
  }

  const dateStr = new Date().toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  const updatedState: GamificationState = {
    ...state,
    bounty_balance: state.bounty_balance - cost,
    unlocked_items: [...state.unlocked_items, itemId],
    ledger: [
      {
        event: `Unlocked Benefit #${itemId}`,
        date: dateStr,
        mult: "Purchase",
        xp: `-${cost} Coins`,
      },
      ...state.ledger,
    ],
  };

  saveGamificationState(updatedState);

  // Trigger background database synchronization
  syncXPToSupabase(-cost, updatedState.xp, updatedState.level, `Unlocked Benefit #${itemId}`, updatedState);

  toast.success("Successfully unlocked benefit!");
  return true;
}

export function completeMission(missionId: number, xpReward: number, text: string) {
  const state = getGamificationState();
  if (state.completed_missions.includes(missionId)) {
    return state;
  }

  const updatedState = {
    ...state,
    completed_missions: [...state.completed_missions, missionId],
  };
  
  saveGamificationState(updatedState);
  addXP(xpReward, `Completed Directive: ${text}`);
  return getGamificationState();
}

// Loads live database stats and XP history to seed local states
export async function syncGamificationWithSupabase(expectedUserId?: string): Promise<GamificationState> {
  try {
    const { data: { session } } = await supabase.auth.getSession();
    if (!session?.user) return getGamificationState();
    const userId = expectedUserId || session.user.id;

    // Purge previous user's cached XP/streak/discipline if account switched
    try {
      const prevUid = localStorage.getItem(USER_ID_STORAGE_KEY);
      if (prevUid !== userId) {
        clearGamificationCache(userId);
      }
    } catch {
      /* ignore */
    }

    // 1. Fetch profile level and XP authoritatively from DB
    const { data: profile } = await supabase
      .from('profiles')
      .select('xp_total, xp_level, streak_days')
      .eq('id', userId)
      .maybeSingle();

    // 2. Fetch transaction / ledger history
    const { data: dbLedger } = await supabase
      .from('user_xp_ledger')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: false })
      .limit(50);

    const localState = getGamificationState();

    // DB values ALWAYS take priority over localStorage (including 0 XP on fresh accounts!)
    const mergedXP = profile ? Math.max(0, Number(profile.xp_total ?? 0)) : 0;
    const mergedLevel = profile
      ? Math.max(resolveLevelFromTotalXp(mergedXP), Number(profile.xp_level ?? 1))
      : 1;
    const mergedStreak = profile ? Math.max(0, Number(profile.streak_days ?? 0)) : 0;

    const mergedLedger: LedgerEntry[] =
      dbLedger && dbLedger.length > 0
        ? dbLedger.map((row) => {
            const dateObj = row.created_at ? new Date(row.created_at) : new Date();
            const dateStr = dateObj.toLocaleDateString("en-US", {
              month: "short",
              day: "numeric",
              year: "numeric",
            });

            return {
              event: row.description || 'Discipline Event',
              date: dateStr,
              mult: row.xp_amount >= 0 ? "1.0x" : "Spend",
              xp: row.xp_amount >= 0 ? `+${row.xp_amount} XP` : `${row.xp_amount} Coins`,
            };
          })
        : [];

    const nextXpRequired = resolveLevelProgress(mergedXP).nextXp;

    const updatedState: GamificationState = {
      ...localState,
      level: mergedLevel,
      xp: mergedXP,
      xp_required: nextXpRequired,
      streak: mergedStreak,
      ledger: mergedLedger,
    };

    try {
      const discRaw = localStorage.getItem(DISCIPLINE_STORAGE_KEY);
      const discParsed = discRaw ? JSON.parse(discRaw) : {};
      localStorage.setItem(
        DISCIPLINE_STORAGE_KEY,
        JSON.stringify({
          ...discParsed,
          xp: mergedXP,
          streakDays: mergedStreak,
        })
      );
    } catch {
      /* ignore */
    }

    saveGamificationState(updatedState);
    return updatedState;
  } catch (err) {
    console.error('Error synchronizing gamification state:', err);
    return getGamificationState();
  }
}

export function verifyJournalAntiCheat(content: string): { valid: boolean; reason?: string } {
  if (content.length < 80) {
    return { valid: false, reason: "Journal entry is too brief (must be at least 80 characters long to earn XP)." };
  }
  
  const hash = content.trim().toLowerCase();
  const pastEntries = JSON.parse(localStorage.getItem("tradifive_past_journal_hashes") || "[]");
  if (pastEntries.includes(hash)) {
    return { valid: false, reason: "Abuse Warning: Duplicate journal entry detected. Paste content does not yield XP." };
  }

  const updatedHashes = [hash, ...pastEntries].slice(0, 10);
  localStorage.setItem("tradifive_past_journal_hashes", JSON.stringify(updatedHashes));

  return { valid: true };
}

export interface TelemetryDayBucket {
  pnl: number;
  count: number;
  slCount: number;
  losses: number;
  date: Date;
}

export interface ComputedTelemetryRewards {
  byDay: Map<string, TelemetryDayBucket>;
  computedXp: number;
  computedStreak: number;
  computedLevel: number;
}

export function resolveLevelFromTotalXp(xp: number): number {
  return resolveLevelProgress(xp).level;
}

/**
 * Derives disciplined telemetry summary from connected MT5 activity
 * without inflating XP from profits, deposits, or volume.
 */
export function computeTelemetryRewards(
  recentTrades: any[],
  isConnected: boolean
): ComputedTelemetryRewards {
  const tradesList = (recentTrades || []).filter(
    (t) => t && !isCashflowRecord(t) && !t?.is_pending && String(t?.symbol || "").toUpperCase() !== "DISCIPLINE_HOLD"
  );
  const byDay = new Map<string, TelemetryDayBucket>();

  for (const t of tradesList) {
    const hasSl = Number(t?.stop_loss ?? t?.sl ?? 0) > 0;
    const rawDate = t?.closed_at || t?.opened_at || t?.created_at;
    if (!rawDate) continue;
    const d = new Date(rawDate);
    if (isNaN(d.getTime())) continue;
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
      d.getDate()
    ).padStart(2, "0")}`;
    const cur = byDay.get(key) || {
      pnl: 0,
      count: 0,
      slCount: 0,
      losses: 0,
      date: new Date(d.getFullYear(), d.getMonth(), d.getDate()),
    };
    const p = Number(t.profit || 0);
    cur.pnl += p;
    cur.count += 1;
    if (hasSl) cur.slCount += 1;
    if (p < 0) cur.losses += 1;
    byDay.set(key, cur);
  }

  const sortedDays = Array.from(byDay.entries()).sort((a, b) => a[0].localeCompare(b[0]));

  let computedStreak = 0;
  let prevDayTime: number | null = null;
  for (const [, info] of sortedDays) {
    const isDisciplinedDay = info.slCount > 0 || info.pnl >= 0;
    if (!isDisciplinedDay) {
      computedStreak = 0;
      prevDayTime = null;
      continue;
    }
    if (prevDayTime === null) {
      computedStreak = 1;
    } else {
      const diffDays = Math.round((info.date.getTime() - prevDayTime) / (24 * 60 * 60 * 1000));
      computedStreak = diffDays <= 3 ? computedStreak + 1 : 1;
    }
    prevDayTime = info.date.getTime();
  }

  const currentDbXp = getGamificationState().xp;
  return {
    byDay,
    computedXp: currentDbXp,
    computedStreak: isConnected ? computedStreak : 0,
    computedLevel: resolveLevelFromTotalXp(currentDbXp),
  };
}

const lastCheckedDailyLossAwardByUser = new Map<string, string>();

/**
 * Synchronizes authoritative DB XP/level/streak for Header, Sidebar, and Risk Guard
 * and triggers idempotent event-based discipline XP when today's closed trades have SL.
 */
export function syncTelemetryGamification(
  userId: string | undefined,
  recentTrades: any[],
  isConnected: boolean
): ComputedTelemetryRewards {
  const rewards = computeTelemetryRewards(recentTrades, isConnected);
  if (!userId) {
    return rewards;
  }

  const tz = sanitizeTimezone(localStorage.getItem("tradifive_user_timezone"));
  const todayStr = formatDateInTimezone(new Date(), tz);
  const todayBucket = rewards.byDay.get(todayStr);

  // If user has SL-protected closed trades today, attempt idempotent server XP check once per day
  if (
    isConnected &&
    todayBucket &&
    todayBucket.count > 0 &&
    todayBucket.slCount === todayBucket.count &&
    lastCheckedDailyLossAwardByUser.get(userId) !== `${todayStr}:${todayBucket.count}`
  ) {
    lastCheckedDailyLossAwardByUser.set(userId, `${todayStr}:${todayBucket.count}`);
    supabase
      .rpc("award_gamification_xp" as any, {
        p_activity_type: "FOLLOW_PLANNED_RISK",
        p_source_event_key: `follow_risk_${todayStr}`,
        p_description: "maintaining protective stop-loss compliance on today's trades",
        p_metadata: { date: todayStr, trade_count: todayBucket.count },
      })
      .then(({ data }) => {
        const res = data as any;
        if (res && typeof res.xp_total === "number") {
          const cur = getGamificationState();
          const lvlInfo = resolveLevelProgress(res.xp_total);
          saveGamificationState({
            ...cur,
            xp: res.xp_total,
            level: res.xp_level || lvlInfo.level,
            xp_required: lvlInfo.nextXp,
            streak: Math.max(cur.streak, rewards.computedStreak),
          });
        }
      });
  }

  // Always pull authoritative XP/level/streak from Postgres profiles (never overwrite DB from client!)
  syncGamificationWithSupabase(userId).then((synced) => {
    const info = resolveLevelProgress(synced.xp);
    try {
      const discRaw = localStorage.getItem("tradifive_forex_discipline_state");
      const discParsed = discRaw ? JSON.parse(discRaw) : {};
      localStorage.setItem(
        "tradifive_forex_discipline_state",
        JSON.stringify({
          ...discParsed,
          xp: synced.xp,
          streakDays: Math.max(synced.streak, rewards.computedStreak),
        })
      );
      window.dispatchEvent(
        new CustomEvent("tradifive_discipline_update", {
          detail: { streakDays: Math.max(synced.streak, rewards.computedStreak), xp: synced.xp, level: info.level },
        })
      );
    } catch {
      /* ignore */
    }
  });

  return rewards;
}
