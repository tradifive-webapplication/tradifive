import { useEffect, useMemo, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clapperboard,
  Crown,
  Edit3,
  Eye,
  EyeOff,
  Flame,
  Maximize2,
  Minimize2,
  RefreshCw,
  Smartphone,
  Sparkles,
  Tag,
  Target,
  TrendingUp,
  UserPlus,
  Users,
  Wallet,
  Monitor,
  X,
  Check,
} from "lucide-react";
import { toast } from "sonner";
import { supabase } from "../lib/supabase";

const PROMO_CODES_SETTING_ID = "00000000-0000-4000-8000-000000000001";
const REELS_STUDIO_SETTING_ID = "00000000-0000-4000-8000-000000000007";
const TARGET_GOAL_USERS = 100_000;

interface ProfileGrowthRow {
  id: string;
  created_at: string;
  last_login_at: string | null;
  subscription_status: string | null;
  role: string | null;
}

interface BillingRow {
  id: string;
  amount: number | null;
  status: string | null;
  plan: string | null;
  created_at: string;
}

interface DayPlanNote {
  targetUsers?: number;
  festivalLabel?: string;
  couponCode?: string;
  reelHook?: string;
}

interface ReelsStudioConfig {
  seriesStartDate: string; // YYYY-MM-DD in IST
  excludeAdmins: boolean;
  defaultDailyTarget: number;
  dayPlans: Record<string, DayPlanNote>;
}

interface PromoEntry {
  percentOff?: number;
  discount?: number;
  label?: string;
  active?: boolean;
  expiresAt?: string;
}

function getISTDateKey(dateInput: Date | string = new Date()): string {
  const d = typeof dateInput === "string" ? new Date(dateInput) : dateInput;
  if (Number.isNaN(d.getTime())) return "";
  const istMs = d.getTime() + 5.5 * 60 * 60 * 1000;
  return new Date(istMs).toISOString().slice(0, 10);
}

function formatINR(amount: number): string {
  return `₹${Math.round(amount).toLocaleString("en-IN")}`;
}

function diffDaysIST(startKey: string, endKey: string): number {
  const [sy, sm, sd] = startKey.split("-").map(Number);
  const [ey, em, ed] = endKey.split("-").map(Number);
  if (!sy || !sm || !sd || !ey || !em || !ed) return 1;
  const startUtc = Date.UTC(sy, sm - 1, sd);
  const endUtc = Date.UTC(ey, em - 1, ed);
  return Math.floor((endUtc - startUtc) / 86_400_000) + 1;
}

function getMonthGrid(year: number, monthIndex: number): Array<{ dateKey: string; dayNum: number; inMonth: boolean }> {
  const firstDay = new Date(Date.UTC(year, monthIndex, 1));
  const startWeekday = (firstDay.getUTCDay() + 6) % 7; // Mon = 0 ... Sun = 6
  const daysInMonth = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate();
  const prevMonthDays = new Date(Date.UTC(year, monthIndex, 0)).getUTCDate();

  const cells: Array<{ dateKey: string; dayNum: number; inMonth: boolean }> = [];

  for (let i = startWeekday - 1; i >= 0; i--) {
    const d = prevMonthDays - i;
    const prevDate = new Date(Date.UTC(year, monthIndex - 1, d));
    cells.push({ dateKey: prevDate.toISOString().slice(0, 10), dayNum: d, inMonth: false });
  }

  for (let d = 1; d <= daysInMonth; d++) {
    const curDate = new Date(Date.UTC(year, monthIndex, d));
    cells.push({ dateKey: curDate.toISOString().slice(0, 10), dayNum: d, inMonth: true });
  }

  const remainder = cells.length % 7;
  const trailing = remainder === 0 ? 0 : 7 - remainder;
  for (let d = 1; d <= trailing; d++) {
    const nextDate = new Date(Date.UTC(year, monthIndex + 1, d));
    cells.push({ dateKey: nextDate.toISOString().slice(0, 10), dayNum: d, inMonth: false });
  }

  return cells;
}

export default function InstaReelsStudio() {
  const todayIST = getISTDateKey();
  const tomorrowIST = getISTDateKey(new Date(Date.now() + 86_400_000));
  const [todayYear, todayMonth] = todayIST.split("-").map(Number);

  const [viewYear, setViewYear] = useState(todayYear);
  const [viewMonthIdx, setViewMonthIdx] = useState((todayMonth || 1) - 1);

  const [profiles, setProfiles] = useState<ProfileGrowthRow[]>([]);
  const [billings, setBillings] = useState<BillingRow[]>([]);
  const [promos, setPromos] = useState<Record<string, PromoEntry>>({});
  const [config, setConfig] = useState<ReelsStudioConfig>({
    seriesStartDate: "2026-12-06",
    excludeAdmins: true,
    defaultDailyTarget: 100,
    dayPlans: {},
  });

  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Recording / Privacy toggles
  const [recordMode, setRecordMode] = useState(false);
  const [reelRatio9x16, setReelRatio9x16] = useState(true);
  const [showRevenue, setShowRevenue] = useState(true);

  // Modals / Drawers
  const [selectedDayKey, setSelectedDayKey] = useState<string>(todayIST);
  const [editingDayKey, setEditingDayKey] = useState<string | null>(null);
  const [dayDraft, setDayDraft] = useState<DayPlanNote>({});

  const [showCouponModal, setShowCouponModal] = useState(false);
  const [newCouponCode, setNewCouponCode] = useState("");
  const [newCouponPct, setNewCouponPct] = useState("20");
  const [newCouponLabel, setNewCouponLabel] = useState("");
  const [newCouponExpiry, setNewCouponExpiry] = useState(tomorrowIST);
  const [savingConfig, setSavingConfig] = useState(false);

  const loadAll = useCallback(async (silent = false) => {
    if (!silent) setLoading(true);
    setRefreshing(true);
    try {
      const [profRes, billRes, promoRes, studioRes] = await Promise.all([
        supabase
          .from("profiles")
          .select("id, created_at, last_login_at, subscription_status, role"),
        supabase
          .from("billing_history")
          .select("id, amount, status, plan, created_at")
          .eq("status", "paid"),
        supabase
          .from("system_settings")
          .select("value")
          .eq("id", PROMO_CODES_SETTING_ID)
          .maybeSingle(),
        supabase
          .from("system_settings")
          .select("value")
          .eq("id", REELS_STUDIO_SETTING_ID)
          .maybeSingle(),
      ]);

      if (profRes.data) setProfiles(profRes.data as ProfileGrowthRow[]);
      if (billRes.data) setBillings(billRes.data as BillingRow[]);

      if (promoRes.data?.value) {
        const parsed =
          typeof promoRes.data.value === "string"
            ? JSON.parse(promoRes.data.value)
            : promoRes.data.value;
        if (parsed && typeof parsed === "object") setPromos(parsed);
      }

      if (studioRes.data?.value) {
        const parsedCfg =
          typeof studioRes.data.value === "string"
            ? JSON.parse(studioRes.data.value)
            : studioRes.data.value;
        if (parsedCfg && typeof parsedCfg === "object") {
          setConfig((prev) => ({
            seriesStartDate: parsedCfg.seriesStartDate || prev.seriesStartDate,
            excludeAdmins:
              typeof parsedCfg.excludeAdmins === "boolean"
                ? parsedCfg.excludeAdmins
                : prev.excludeAdmins,
            defaultDailyTarget:
              Number(parsedCfg.defaultDailyTarget) > 0
                ? Number(parsedCfg.defaultDailyTarget)
                : prev.defaultDailyTarget,
            dayPlans: parsedCfg.dayPlans && typeof parsedCfg.dayPlans === "object"
              ? parsedCfg.dayPlans
              : {},
          }));
        }
      }
    } catch (err) {
      console.error("InstaReelsStudio load error:", err);
      toast.error("Failed to load live Reels growth metrics.");
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
    const timer = setInterval(() => loadAll(true), 20_000);

    const channel = supabase
      .channel("reels_studio_live")
      .on("postgres_changes", { event: "*", schema: "public", table: "profiles" }, () => {
        loadAll(true);
      })
      .on("postgres_changes", { event: "*", schema: "public", table: "billing_history" }, () => {
        loadAll(true);
      })
      .subscribe();

    return () => {
      clearInterval(timer);
      supabase.removeChannel(channel);
    };
  }, [loadAll]);

  // Keyboard Escape exits Clean Record Mode
  useEffect(() => {
    if (!recordMode) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setRecordMode(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [recordMode]);

  const persistStudioConfig = async (nextConfig: ReelsStudioConfig) => {
    setSavingConfig(true);
    try {
      const { error } = await supabase.from("system_settings").upsert({
        id: REELS_STUDIO_SETTING_ID,
        value: nextConfig,
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
      setConfig(nextConfig);
      toast.success("Reels Studio settings saved.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to save studio settings.");
    } finally {
      setSavingConfig(false);
    }
  };

  const handleSaveCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = newCouponCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
    const pct = Math.min(90, Math.max(1, Number(newCouponPct) || 0));
    if (!code || pct <= 0) {
      toast.error("Enter a valid promo code and discount %.");
      return;
    }

    setSavingConfig(true);
    try {
      const nextPromos: Record<string, PromoEntry> = {
        ...promos,
        [code]: {
          percentOff: pct,
          label: newCouponLabel.trim() || `${pct}% OFF · Festival Drop`,
          active: true,
          expiresAt: newCouponExpiry || undefined,
        },
      };
      const { error } = await supabase.from("system_settings").upsert({
        id: PROMO_CODES_SETTING_ID,
        value: nextPromos,
        updated_at: new Date().toISOString(),
      });
      if (error) throw error;
      setPromos(nextPromos);
      setShowCouponModal(false);
      setNewCouponCode("");
      setNewCouponLabel("");
      toast.success(`Live coupon "${code}" (${pct}% OFF) activated for checkout.`);
    } catch (err: any) {
      toast.error(err?.message || "Could not save coupon.");
    } finally {
      setSavingConfig(false);
    }
  };

  const toggleCouponActive = async (code: string) => {
    const entry = promos[code];
    if (!entry) return;
    const nextPromos = {
      ...promos,
      [code]: { ...entry, active: entry.active === false },
    };
    const { error } = await supabase.from("system_settings").upsert({
      id: PROMO_CODES_SETTING_ID,
      value: nextPromos,
      updated_at: new Date().toISOString(),
    });
    if (!error) {
      setPromos(nextPromos);
      toast.success(`Coupon ${code} ${entry.active === false ? "enabled" : "paused"}.`);
    }
  };

  // Filtered trader profiles (anonymized counts only — zero PII rendered!)
  const countedProfiles = useMemo(() => {
    if (!config.excludeAdmins) return profiles;
    return profiles.filter(
      (p) => !["super_admin", "ceo", "admin", "support_agent", "finance_admin"].includes(String(p.role || "").toLowerCase())
    );
  }, [profiles, config.excludeAdmins]);

  // Per-day aggregated maps (IST calendar keys YYYY-MM-DD)
  const metricsByDay = useMemo(() => {
    const usersPerDay: Record<string, number> = {};
    const revPerDay: Record<string, number> = {};
    const paidOrdersPerDay: Record<string, number> = {};

    countedProfiles.forEach((p) => {
      const k = getISTDateKey(p.created_at);
      if (k) usersPerDay[k] = (usersPerDay[k] || 0) + 1;
    });

    billings.forEach((b) => {
      const k = getISTDateKey(b.created_at);
      if (!k) return;
      const amt = Math.max(0, Number(b.amount || 0));
      revPerDay[k] = (revPerDay[k] || 0) + amt;
      paidOrdersPerDay[k] = (paidOrdersPerDay[k] || 0) + 1;
    });

    return { usersPerDay, revPerDay, paidOrdersPerDay };
  }, [countedProfiles, billings]);

  const summary = useMemo(() => {
    const nowMs = Date.now();
    const fifteenMinAgo = nowMs - 15 * 60 * 1000;
    const yesterdayIST = getISTDateKey(new Date(nowMs - 86_400_000));

    const totalUsers = countedProfiles.length;
    const registeredToday = metricsByDay.usersPerDay[todayIST] || 0;
    const registeredYesterday = metricsByDay.usersPerDay[yesterdayIST] || 0;

    const onlineNow = countedProfiles.filter(
      (p) => p.last_login_at && new Date(p.last_login_at).getTime() >= fifteenMinAgo
    ).length;

    const activeToday = countedProfiles.filter(
      (p) => p.last_login_at && getISTDateKey(p.last_login_at) === todayIST
    ).length;

    const paidSubscribers = countedProfiles.filter((p) =>
      ["pro", "elite", "intermediate", "advanced", "institutional"].includes(
        String(p.subscription_status || "").toLowerCase()
      )
    ).length;

    const revenueToday = metricsByDay.revPerDay[todayIST] || 0;
    const revenueTotal = billings.reduce((s, b) => s + Math.max(0, Number(b.amount || 0)), 0);

    const seriesDayNumber = diffDaysIST(config.seriesStartDate, todayIST);
    const progressPct = Math.min(100, (totalUsers / TARGET_GOAL_USERS) * 100);
    const tomorrowGoal =
      config.dayPlans[tomorrowIST]?.targetUsers ?? config.defaultDailyTarget;

    return {
      totalUsers,
      registeredToday,
      registeredYesterday,
      onlineNow,
      activeToday,
      paidSubscribers,
      revenueToday,
      revenueTotal,
      seriesDayNumber,
      progressPct,
      tomorrowGoal,
    };
  }, [countedProfiles, billings, metricsByDay, todayIST, tomorrowIST, config]);

  const activePromos = useMemo(
    () =>
      Object.entries(promos).filter(([, v]) => {
        if (!v || v.active === false) return false;
        if (v.expiresAt) {
          const exp = new Date(v.expiresAt).getTime();
          if (!Number.isNaN(exp) && Date.now() > exp + 86_400_000) return false;
        }
        return true;
      }),
    [promos]
  );

  const calendarCells = useMemo(() => getMonthGrid(viewYear, viewMonthIdx), [viewYear, viewMonthIdx]);
  const monthTitle = useMemo(
    () =>
      new Date(Date.UTC(viewYear, viewMonthIdx, 1)).toLocaleDateString("en-US", {
        month: "long",
        year: "numeric",
        timeZone: "UTC",
      }),
    [viewYear, viewMonthIdx]
  );

  const selectedDayMetrics = useMemo(() => {
    const users = metricsByDay.usersPerDay[selectedDayKey] || 0;
    const rev = metricsByDay.revPerDay[selectedDayKey] || 0;
    const paidOrders = metricsByDay.paidOrdersPerDay[selectedDayKey] || 0;
    const dayNum = diffDaysIST(config.seriesStartDate, selectedDayKey);
    const plan = config.dayPlans[selectedDayKey] || {};
    const isFuture = selectedDayKey > todayIST;
    return { users, rev, paidOrders, dayNum, plan, isFuture };
  }, [metricsByDay, selectedDayKey, config, todayIST]);

  const shiftMonth = (delta: number) => {
    const next = new Date(Date.UTC(viewYear, viewMonthIdx + delta, 1));
    setViewYear(next.getUTCFullYear());
    setViewMonthIdx(next.getUTCMonth());
  };

  const openDayEditor = (dateKey: string) => {
    setEditingDayKey(dateKey);
    setDayDraft(config.dayPlans[dateKey] || { targetUsers: config.defaultDailyTarget });
  };

  const saveDayDraft = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDayKey) return;
    const nextConfig: ReelsStudioConfig = {
      ...config,
      dayPlans: {
        ...config.dayPlans,
        [editingDayKey]: {
          targetUsers: dayDraft.targetUsers ? Number(dayDraft.targetUsers) : undefined,
          festivalLabel: dayDraft.festivalLabel?.trim() || undefined,
          couponCode: dayDraft.couponCode?.trim().toUpperCase() || undefined,
          reelHook: dayDraft.reelHook?.trim() || undefined,
        },
      },
    };
    await persistStudioConfig(nextConfig);
    setEditingDayKey(null);
  };

  // Core Reels Studio Board (shared between Standard Admin view and Clean Recording Mode)
  const renderStudioBoard = (isCleanFrame: boolean) => {
    const isVerticalReel = isCleanFrame && reelRatio9x16;

    return (
      <div
        className={
          isVerticalReel
            ? "w-[410px] max-w-full mx-auto bg-[#0D0E12] border border-white/10 rounded-[28px] p-5 shadow-[0_24px_80px_rgba(0,0,0,0.85)] space-y-4 select-none"
            : "space-y-5 select-none"
        }
      >
        {/* Top Series Brand & 1,00,000 Progress Bar */}
        <div className="bg-[#15161B] border border-white/[0.08] rounded-2xl p-4 sm:p-5 relative overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-3.5">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-600/20">
                <Flame className="w-4 h-4 text-white" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded-full bg-blue-500/15 border border-blue-500/30 text-[10px] font-extrabold tracking-widest uppercase text-blue-400">
                    {summary.seriesDayNumber >= 1 ? `DAY ${summary.seriesDayNumber}` : "LAUNCH DAY"}
                  </span>
                  <span className="text-[11px] font-semibold text-emerald-400 flex items-center gap-1">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    LIVE
                  </span>
                </div>
                <h2 className="text-[15px] sm:text-[17px] font-extrabold text-white tracking-tight mt-0.5">
                  Road to 1,00,000 Traders — TradiFive
                </h2>
              </div>
            </div>

            <div className="text-right">
              <div className="text-[20px] sm:text-[24px] font-black text-white tabular-nums leading-none">
                {summary.totalUsers.toLocaleString("en-IN")}
                <span className="text-[12px] font-semibold text-neutral-500 ml-1">
                  / 1,00,000
                </span>
              </div>
              <p className="text-[10.5px] font-semibold text-blue-400 mt-1 tabular-nums">
                {summary.progressPct.toFixed(2)}% Complete
              </p>
            </div>
          </div>

          <div className="h-2.5 w-full rounded-full bg-white/[0.06] overflow-hidden p-[2px]">
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.max(1.5, summary.progressPct)}%` }}
              transition={{ duration: 0.8, ease: "easeOut" }}
              className="h-full rounded-full bg-gradient-to-r from-blue-500 via-indigo-500 to-emerald-400"
            />
          </div>

          <div className="flex items-center justify-between text-[10px] font-semibold text-neutral-500 mt-2 tabular-nums">
            <span>Start: {config.seriesStartDate}</span>
            <span>Tomorrow Goal: +{summary.tomorrowGoal.toLocaleString("en-IN")} traders</span>
          </div>
        </div>

        {/* Active Festival Coupon Pill (shown if active promo exists) */}
        {activePromos.length > 0 && (
          <div className="bg-gradient-to-r from-amber-500/15 via-orange-500/10 to-amber-500/15 border border-amber-500/30 rounded-xl px-4 py-2.5 flex items-center justify-between gap-2">
            <div className="flex items-center gap-2 min-w-0">
              <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
              <div className="truncate">
                <span className="text-[11px] font-extrabold uppercase tracking-wider text-amber-300">
                  Festival Code: {activePromos[0][0]}
                </span>
                <span className="text-[11px] text-amber-200/80 ml-2">
                  {activePromos[0][1].percentOff || activePromos[0][1].discount}% OFF
                  {activePromos[0][1].label ? ` · ${activePromos[0][1].label}` : ""}
                </span>
              </div>
            </div>
            {activePromos[0][1].expiresAt && (
              <span className="text-[10px] font-bold text-amber-300/90 shrink-0">
                Ends {activePromos[0][1].expiresAt}
              </span>
            )}
          </div>
        )}

        {/* 4 Aggregated KPI Scoreboard Cards (Zero PII) */}
        <div className={`grid ${isVerticalReel ? "grid-cols-2" : "grid-cols-2 lg:grid-cols-4"} gap-3`}>
          <div className="bg-[#15161B] border border-white/[0.08] rounded-2xl p-3.5">
            <div className="flex items-center justify-between text-neutral-400 mb-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider">Joined Today</span>
              <UserPlus className="w-3.5 h-3.5 text-emerald-400" />
            </div>
            <div className="text-[22px] font-black text-white tabular-nums leading-tight">
              +{loading ? "—" : summary.registeredToday.toLocaleString("en-IN")}
            </div>
            <p className="text-[10.5px] text-neutral-500 mt-1 tabular-nums">
              Yesterday: +{summary.registeredYesterday.toLocaleString("en-IN")}
            </p>
          </div>

          <div className="bg-[#15161B] border border-white/[0.08] rounded-2xl p-3.5">
            <div className="flex items-center justify-between text-neutral-400 mb-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider">Online / Active</span>
              <Users className="w-3.5 h-3.5 text-blue-400" />
            </div>
            <div className="text-[22px] font-black text-white tabular-nums leading-tight">
              {loading ? "—" : summary.onlineNow}
              <span className="text-[11px] font-semibold text-neutral-500 ml-1">now</span>
            </div>
            <p className="text-[10.5px] text-neutral-500 mt-1 tabular-nums">
              Active today: {summary.activeToday}
            </p>
          </div>

          {showRevenue ? (
            <div className="bg-[#15161B] border border-white/[0.08] rounded-2xl p-3.5">
              <div className="flex items-center justify-between text-neutral-400 mb-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider">Revenue Today</span>
                <Wallet className="w-3.5 h-3.5 text-amber-400" />
              </div>
              <div className="text-[22px] font-black text-white tabular-nums leading-tight">
                {loading ? "—" : formatINR(summary.revenueToday)}
              </div>
              <p className="text-[10.5px] text-neutral-500 mt-1 tabular-nums">
                Total: {formatINR(summary.revenueTotal)}
              </p>
            </div>
          ) : (
            <div className="bg-[#15161B] border border-white/[0.08] rounded-2xl p-3.5">
              <div className="flex items-center justify-between text-neutral-400 mb-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider">Tomorrow Target</span>
                <Target className="w-3.5 h-3.5 text-purple-400" />
              </div>
              <div className="text-[22px] font-black text-white tabular-nums leading-tight">
                +{summary.tomorrowGoal.toLocaleString("en-IN")}
              </div>
              <p className="text-[10.5px] text-neutral-500 mt-1">Daily growth goal</p>
            </div>
          )}

          <div className="bg-[#15161B] border border-white/[0.08] rounded-2xl p-3.5">
            <div className="flex items-center justify-between text-neutral-400 mb-1.5">
              <span className="text-[10px] font-bold uppercase tracking-wider">Pro / Elite</span>
              <Crown className="w-3.5 h-3.5 text-indigo-400" />
            </div>
            <div className="text-[22px] font-black text-white tabular-nums leading-tight">
              {loading ? "—" : summary.paidSubscribers}
            </div>
            <p className="text-[10.5px] text-neutral-500 mt-1 tabular-nums">
              Tomorrow goal: +{summary.tomorrowGoal}
            </p>
          </div>
        </div>

        {/* Daily Growth Calendar */}
        <div className="bg-[#15161B] border border-white/[0.08] rounded-2xl p-4">
          <div className="flex items-center justify-between mb-3">
            <div className="flex items-center gap-2">
              <CalendarDays className="w-4 h-4 text-blue-400" />
              <h3 className="text-[13px] font-bold text-white tracking-tight">{monthTitle}</h3>
            </div>
            {!isCleanFrame && (
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  onClick={() => shiftMonth(-1)}
                  className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-neutral-300"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setViewYear(todayYear);
                    setViewMonthIdx((todayMonth || 1) - 1);
                    setSelectedDayKey(todayIST);
                  }}
                  className="px-2 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-[10px] font-bold text-neutral-300"
                >
                  Today
                </button>
                <button
                  type="button"
                  onClick={() => shiftMonth(1)}
                  className="p-1.5 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] text-neutral-300"
                >
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>
            )}
          </div>

          {/* Weekday Headers */}
          <div className="grid grid-cols-7 gap-1 mb-1.5">
            {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((wd) => (
              <div
                key={wd}
                className="text-center text-[9.5px] font-bold uppercase tracking-wider text-neutral-500 py-1"
              >
                {wd}
              </div>
            ))}
          </div>

          {/* Calendar Grid */}
          <div className="grid grid-cols-7 gap-1.5">
            {calendarCells.map((cell) => {
              const uCount = metricsByDay.usersPerDay[cell.dateKey] || 0;
              const revAmt = metricsByDay.revPerDay[cell.dateKey] || 0;
              const isToday = cell.dateKey === todayIST;
              const isTomorrow = cell.dateKey === tomorrowIST;
              const isFuture = cell.dateKey > todayIST;
              const isSelected = cell.dateKey === selectedDayKey;
              const seriesDay = diffDaysIST(config.seriesStartDate, cell.dateKey);
              const dayPlan = config.dayPlans[cell.dateKey];
              const target = dayPlan?.targetUsers ?? config.defaultDailyTarget;

              const hasActivity = uCount > 0 || revAmt > 0;
              const metGoal = !isFuture && uCount >= target && target > 0;

              return (
                <button
                  key={cell.dateKey}
                  type="button"
                  onClick={() => setSelectedDayKey(cell.dateKey)}
                  className={`relative rounded-xl border text-left transition-all flex flex-col justify-between ${
                    isVerticalReel ? "p-1.5 min-h-[54px]" : "p-2 min-h-[76px]"
                  } ${
                    !cell.inMonth
                      ? "bg-[#111216]/60 border-white/[0.03] opacity-40"
                      : isSelected
                      ? "bg-blue-600/15 border-blue-500/60 ring-1 ring-blue-500/40"
                      : isToday
                      ? "bg-blue-500/10 border-blue-500/40"
                      : metGoal
                      ? "bg-emerald-500/10 border-emerald-500/30"
                      : hasActivity
                      ? "bg-white/[0.04] border-white/[0.1]"
                      : "bg-[#181920] border-white/[0.05] hover:border-white/15"
                  }`}
                >
                  <div className="flex items-center justify-between gap-1 w-full">
                    <span
                      className={`text-[10px] font-bold tabular-nums ${
                        isToday ? "text-blue-400" : "text-neutral-300"
                      }`}
                    >
                      {cell.dayNum}
                    </span>
                    {cell.inMonth && seriesDay >= 1 ? (
                      <span className="text-[8.5px] font-bold px-1 py-0.2 rounded bg-white/[0.06] text-neutral-400 tabular-nums">
                        D{seriesDay}
                      </span>
                    ) : cell.inMonth && isToday && seriesDay <= 0 ? (
                      <span className="text-[8.5px] font-bold px-1.5 py-0.2 rounded bg-emerald-500/15 text-emerald-400 uppercase tracking-wider">
                        LIVE
                      </span>
                    ) : null}
                  </div>

                  {cell.inMonth && (
                    <div className="mt-1 space-y-0.5">
                      {!isFuture ? (
                        <>
                          <div
                            className={`font-extrabold tabular-nums truncate ${
                              isVerticalReel ? "text-[10px]" : "text-[11px]"
                            } ${uCount > 0 ? "text-emerald-400" : "text-neutral-500"}`}
                          >
                            +{uCount}
                          </div>
                          {showRevenue && revAmt > 0 && (
                            <div
                              className={`font-bold text-amber-400 tabular-nums truncate ${
                                isVerticalReel ? "text-[8.5px]" : "text-[9.5px]"
                              }`}
                            >
                              {formatINR(revAmt)}
                            </div>
                          )}
                        </>
                      ) : (
                        <div
                          className={`font-semibold tabular-nums truncate ${
                            isVerticalReel ? "text-[8.5px]" : "text-[9.5px]"
                          } ${isTomorrow ? "text-purple-400" : "text-neutral-600"}`}
                        >
                          Goal +{target}
                        </div>
                      )}

                      {dayPlan?.festivalLabel && (
                        <div className="text-[8px] font-bold text-amber-300 truncate">
                          {dayPlan.festivalLabel}
                        </div>
                      )}
                    </div>
                  )}
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day Spotlight Strip (Zero PII) */}
        <div className="bg-[#15161B] border border-white/[0.08] rounded-2xl p-3.5 flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <span className="text-[11px] font-extrabold text-white">
                {selectedDayKey}
              </span>
              {selectedDayMetrics.dayNum >= 1 ? (
                <span className="px-2 py-0.5 rounded-full bg-white/[0.06] text-[10px] font-bold text-blue-300">
                  Series Day {selectedDayMetrics.dayNum}
                </span>
              ) : selectedDayKey === todayIST ? (
                <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-[10px] font-bold text-emerald-300">
                  Launch Day (Live)
                </span>
              ) : null}
              {selectedDayMetrics.plan.festivalLabel && (
                <span className="px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-300 text-[10px] font-bold">
                  {selectedDayMetrics.plan.festivalLabel}
                </span>
              )}
            </div>
            <p className="text-[11px] text-neutral-400 mt-1 tabular-nums">
              {selectedDayMetrics.isFuture
                ? `Planned Target: +${selectedDayMetrics.plan.targetUsers ?? config.defaultDailyTarget} traders`
                : `Joined: +${selectedDayMetrics.users} · Paid Orders: ${selectedDayMetrics.paidOrders}${
                    showRevenue ? ` · Revenue: ${formatINR(selectedDayMetrics.rev)}` : ""
                  }`}
              {selectedDayMetrics.plan.reelHook ? ` · Hook: "${selectedDayMetrics.plan.reelHook}"` : ""}
            </p>
          </div>

          {!isCleanFrame && (
            <button
              type="button"
              onClick={() => openDayEditor(selectedDayKey)}
              className="px-3 py-1.5 rounded-xl bg-white/[0.06] hover:bg-white/[0.12] border border-white/10 text-[11px] font-bold text-white flex items-center gap-1.5 transition-colors"
            >
              <Edit3 className="w-3.5 h-3.5" />
              Edit Day Goal / Festival
            </button>
          )}
        </div>
      </div>
    );
  };

  return (
    <div className="space-y-5">
      {/* Studio Control Toolbar (hidden when Clean Record Mode is active) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Clapperboard className="w-5 h-5 text-blue-400" />
            <h1 className="text-xl font-extrabold tracking-tight text-white">
              Insta Reels Studio
            </h1>
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-500/30 text-[10px] font-bold text-emerald-400 uppercase tracking-wider">
              Zero-PII Safe
            </span>
          </div>
          <p className="text-[12px] text-neutral-400 mt-0.5">
            Build-in-Public growth calendar (`Day X / 1,00,000`), tomorrow targets, and festival coupon drops.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowRevenue((v) => !v)}
            className="px-3 py-2 rounded-xl bg-[#1A1B22] hover:bg-[#22242D] border border-white/10 text-[12px] font-semibold text-neutral-200 flex items-center gap-1.5"
          >
            {showRevenue ? <Eye className="w-3.5 h-3.5 text-amber-400" /> : <EyeOff className="w-3.5 h-3.5 text-neutral-500" />}
            {showRevenue ? "Revenue Visible" : "Revenue Hidden"}
          </button>

          <button
            type="button"
            onClick={() => setShowCouponModal(true)}
            className="px-3 py-2 rounded-xl bg-amber-500/15 hover:bg-amber-500/25 border border-amber-500/30 text-[12px] font-bold text-amber-300 flex items-center gap-1.5"
          >
            <Tag className="w-3.5 h-3.5" />
            Festival Coupon
          </button>

          <button
            type="button"
            onClick={() => loadAll(true)}
            disabled={refreshing}
            className="px-3 py-2 rounded-xl bg-[#1A1B22] hover:bg-[#22242D] border border-white/10 text-[12px] font-semibold text-neutral-200 flex items-center gap-1.5"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${refreshing ? "animate-spin" : ""}`} />
            Refresh
          </button>

          <button
            type="button"
            onClick={() => setRecordMode(true)}
            className="px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-[12px] font-bold flex items-center gap-1.5 shadow-lg shadow-blue-600/20"
          >
            <Maximize2 className="w-3.5 h-3.5" />
            Clean Record Mode
          </button>
        </div>
      </div>

      {/* Series Settings Strip */}
      <div className="bg-[#15161B] border border-white/[0.08] rounded-2xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3 items-end">
        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1">
            Day 1 Series Start Date (IST)
          </label>
          <input
            type="date"
            value={config.seriesStartDate}
            onChange={(e) => setConfig((prev) => ({ ...prev, seriesStartDate: e.target.value || todayIST }))}
            className="w-full bg-[#0D0E12] border border-white/10 rounded-xl px-3 py-2 text-[12px] text-white outline-none focus:border-blue-500"
          />
        </div>

        <div>
          <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1">
            Default Daily Goal (+Users)
          </label>
          <input
            type="number"
            min={1}
            value={config.defaultDailyTarget}
            onChange={(e) =>
              setConfig((prev) => ({ ...prev, defaultDailyTarget: Math.max(1, Number(e.target.value) || 1) }))
            }
            className="w-full bg-[#0D0E12] border border-white/10 rounded-xl px-3 py-2 text-[12px] text-white outline-none focus:border-blue-500"
          />
        </div>

        <label className="flex items-center gap-2.5 bg-[#0D0E12] border border-white/10 rounded-xl px-3 py-2.5 cursor-pointer">
          <input
            type="checkbox"
            checked={config.excludeAdmins}
            onChange={(e) => setConfig((prev) => ({ ...prev, excludeAdmins: e.target.checked }))}
            className="rounded border-white/20"
          />
          <span className="text-[11.5px] font-semibold text-neutral-200">
            Exclude Admin Accounts
          </span>
        </label>

        <button
          type="button"
          disabled={savingConfig}
          onClick={() => persistStudioConfig(config)}
          className="px-4 py-2.5 rounded-xl bg-white/[0.08] hover:bg-white/[0.14] border border-white/10 text-[12px] font-bold text-white flex items-center justify-center gap-1.5"
        >
          <Check className="w-3.5 h-3.5 text-emerald-400" />
          {savingConfig ? "Saving..." : "Save Studio Settings"}
        </button>
      </div>

      {/* Main Studio Board */}
      {renderStudioBoard(false)}

      {/* Active & Paused Festival Coupon Management List */}
      <div className="bg-[#15161B] border border-white/[0.08] rounded-2xl p-4">
        <div className="flex items-center justify-between mb-3">
          <h3 className="text-[12px] font-bold uppercase tracking-wider text-neutral-300 flex items-center gap-2">
            <TrendingUp className="w-4 h-4 text-amber-400" />
            Festival & Milestone Coupons (`system_settings.promo_codes`)
          </h3>
          <button
            type="button"
            onClick={() => setShowCouponModal(true)}
            className="text-[11px] font-bold text-amber-400 hover:underline"
          >
            + Add New Code
          </button>
        </div>

        {Object.keys(promos).length === 0 ? (
          <p className="text-[12px] text-neutral-500">
            No custom promo codes configured yet. Click "Festival Coupon" to create one for your Reel.
          </p>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
            {Object.entries(promos).map(([code, entry]) => {
              const isActive = entry?.active !== false;
              return (
                <div
                  key={code}
                  className="bg-[#0D0E12] border border-white/[0.07] rounded-xl p-3 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[12.5px] font-extrabold text-white">{code}</span>
                      <span className="text-[10.5px] font-bold text-amber-400">
                        {entry?.percentOff || entry?.discount || 0}% OFF
                      </span>
                    </div>
                    <p className="text-[10.5px] text-neutral-500 truncate mt-0.5">
                      {entry?.label || "Custom Coupon"}{entry?.expiresAt ? ` · Exp ${entry.expiresAt}` : ""}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => toggleCouponActive(code)}
                    className={`px-2.5 py-1 rounded-lg text-[10px] font-bold border ${
                      isActive
                        ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-400"
                        : "bg-white/[0.04] border-white/10 text-neutral-500"
                    }`}
                  >
                    {isActive ? "ACTIVE" : "PAUSED"}
                  </button>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* CLEAN RECORD MODE OVERLAY (Fullscreen distraction-free canvas for OBS / screen record) */}
      <AnimatePresence>
        {recordMode && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[120] bg-[#08090C] overflow-y-auto flex flex-col items-center justify-center p-4 sm:p-8"
          >
            {/* Subtle top controls visible only on hover */}
            <div className="fixed top-4 right-4 z-[130] flex items-center gap-2 opacity-25 hover:opacity-100 transition-opacity">
              <button
                type="button"
                onClick={() => setReelRatio9x16((v) => !v)}
                className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white flex items-center gap-1.5 backdrop-blur-md"
              >
                {reelRatio9x16 ? <Monitor className="w-3.5 h-3.5" /> : <Smartphone className="w-3.5 h-3.5" />}
                {reelRatio9x16 ? "16:9 Wide" : "9:16 Reel Frame"}
              </button>
              <button
                type="button"
                onClick={() => setShowRevenue((v) => !v)}
                className="px-3 py-1.5 rounded-full bg-white/10 hover:bg-white/20 text-[11px] font-bold text-white flex items-center gap-1.5 backdrop-blur-md"
              >
                {showRevenue ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                {showRevenue ? "Hide ₹" : "Show ₹"}
              </button>
              <button
                type="button"
                onClick={() => setRecordMode(false)}
                className="px-3 py-1.5 rounded-full bg-red-500/20 hover:bg-red-500/40 text-[11px] font-bold text-red-200 flex items-center gap-1.5 backdrop-blur-md"
              >
                <Minimize2 className="w-3.5 h-3.5" />
                Exit (ESC)
              </button>
            </div>

            <div className={reelRatio9x16 ? "w-full flex justify-center" : "w-full max-w-5xl"}>
              {renderStudioBoard(true)}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Day Goal / Festival / Hook Editor Modal */}
      {editingDayKey && (
        <div className="fixed inset-0 z-[110] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={saveDayDraft}
            className="w-full max-w-md bg-[#15161B] border border-white/10 rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-extrabold text-white">
                Plan for {editingDayKey} (Day {diffDaysIST(config.seriesStartDate, editingDayKey)})
              </h3>
              <button
                type="button"
                onClick={() => setEditingDayKey(null)}
                className="p-1 text-neutral-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1">
                Target Signups (+Users)
              </label>
              <input
                type="number"
                min={1}
                value={dayDraft.targetUsers ?? config.defaultDailyTarget}
                onChange={(e) =>
                  setDayDraft((p) => ({ ...p, targetUsers: Number(e.target.value) || undefined }))
                }
                className="w-full bg-[#0D0E12] border border-white/10 rounded-xl px-3 py-2 text-[12.5px] text-white outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1">
                Festival / Milestone Label (optional)
              </label>
              <input
                type="text"
                maxLength={30}
                placeholder="e.g. Launch Day, Diwali Drop, 1K Users"
                value={dayDraft.festivalLabel || ""}
                onChange={(e) => setDayDraft((p) => ({ ...p, festivalLabel: e.target.value }))}
                className="w-full bg-[#0D0E12] border border-white/10 rounded-xl px-3 py-2 text-[12.5px] text-white outline-none focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1">
                Reel Hook / Topic Note
              </label>
              <input
                type="text"
                maxLength={120}
                placeholder="e.g. How Risk Guard stopped a revenge trade"
                value={dayDraft.reelHook || ""}
                onChange={(e) => setDayDraft((p) => ({ ...p, reelHook: e.target.value }))}
                className="w-full bg-[#0D0E12] border border-white/10 rounded-xl px-3 py-2 text-[12.5px] text-white outline-none focus:border-blue-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingDayKey(null)}
                className="px-4 py-2 rounded-xl bg-white/[0.05] text-[12px] font-semibold text-neutral-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingConfig}
                className="px-4 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-[12px] font-bold text-white"
              >
                {savingConfig ? "Saving..." : "Save Day Plan"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Create Festival Coupon Modal */}
      {showCouponModal && (
        <div className="fixed inset-0 z-[110] bg-black/70 backdrop-blur-sm flex items-center justify-center p-4">
          <form
            onSubmit={handleSaveCoupon}
            className="w-full max-w-md bg-[#15161B] border border-white/10 rounded-2xl p-5 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-[14px] font-extrabold text-white flex items-center gap-2">
                <Tag className="w-4 h-4 text-amber-400" />
                Launch Festival / Reel Coupon
              </h3>
              <button
                type="button"
                onClick={() => setShowCouponModal(false)}
                className="p-1 text-neutral-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1">
                Promo Code
              </label>
              <input
                type="text"
                required
                placeholder="e.g. DAY1LAUNCH"
                value={newCouponCode}
                onChange={(e) => setNewCouponCode(e.target.value.toUpperCase())}
                className="w-full bg-[#0D0E12] border border-white/10 rounded-xl px-3 py-2 text-[12.5px] font-mono text-white outline-none focus:border-amber-500"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1">
                  Discount %
                </label>
                <input
                  type="number"
                  min={1}
                  max={90}
                  required
                  value={newCouponPct}
                  onChange={(e) => setNewCouponPct(e.target.value)}
                  className="w-full bg-[#0D0E12] border border-white/10 rounded-xl px-3 py-2 text-[12.5px] text-white outline-none focus:border-amber-500"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1">
                  Expiry Date
                </label>
                <input
                  type="date"
                  value={newCouponExpiry}
                  onChange={(e) => setNewCouponExpiry(e.target.value)}
                  className="w-full bg-[#0D0E12] border border-white/10 rounded-xl px-3 py-2 text-[12.5px] text-white outline-none focus:border-amber-500"
                />
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold uppercase tracking-wider text-neutral-400 mb-1">
                Reel Banner Label
              </label>
              <input
                type="text"
                placeholder="e.g. 48-Hour Launch Special"
                value={newCouponLabel}
                onChange={(e) => setNewCouponLabel(e.target.value)}
                className="w-full bg-[#0D0E12] border border-white/10 rounded-xl px-3 py-2 text-[12.5px] text-white outline-none focus:border-amber-500"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowCouponModal(false)}
                className="px-4 py-2 rounded-xl bg-white/[0.05] text-[12px] font-semibold text-neutral-300"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={savingConfig}
                className="px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-[12px] font-bold text-black"
              >
                {savingConfig ? "Activating..." : "Activate Live Code"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
