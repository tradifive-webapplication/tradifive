import React, { useState, useMemo, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { useNavigate } from "react-router-dom";
import {
  ShieldCheck,
  Flame,
  Star,
  Trophy,
  TrendingUp,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Calendar as CalendarIcon,
  List as ListIcon,
  Sparkles,
  Brain,
  ClipboardList,
  BookOpen,
  ArrowRight,
  Clock,
  Crown,
  X,
  Info,
  History,
} from "lucide-react";
import { toast } from "sonner";
import DashboardLayout from "@/components/DashboardLayout";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { useDashboardData } from "@/hooks/useDashboardData";
import { useTradingTheme } from "@/hooks/useTradingTheme";
import { usePlan } from "@/hooks/usePlan";
import { supabase } from "@/lib/supabase";
import { Gauge } from "@/components/ui/charts";
import {
  AreaChart,
  Area,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import {
  fetchGamificationOverview,
  fetchDisciplineLeaderboard,
  recoverStreakInDb,
  setLeaderboardOptIn,
  toggleRestDayInDb,
  type GamificationOverview,
  type LeaderboardResponse,
} from "@/services/gamificationService";
import { formatDateInTimezone, getIsoWeekKey } from "@/lib/gamificationEngine";
import PreMarketPlanModal from "@/components/dashboard/PreMarketPlanModal";
import DailyJournalModal from "@/components/journal/DailyJournalModal";
import WeeklyReviewModal from "@/components/journal/WeeklyReviewModal";
import {
  DisciplineLeagueSection,
  type LeagueCategory,
} from "@/components/rewards/DisciplineLeagueSection";
import { StreakCalendarSection } from "@/components/rewards/StreakCalendarSection";
import { AchievementsGallerySection } from "@/components/rewards/AchievementsGallerySection";

const CARD_BASE =
  "bg-white dark:bg-[#17171A] rounded-[18px] border border-slate-200/70 dark:border-white/[0.07] shadow-[0_2px_10px_rgba(15,23,42,0.04),0_10px_26px_-10px_rgba(15,23,42,0.07)] dark:shadow-none";

type ViewSectionFilter = "all" | "league" | "streaks" | "achievements" | "consistency" | "history";

interface WeeklyDayRecord {
  id: string;
  dayHeader: string;
  day: string;
  score: number;
  grade: "GRADE A+" | "GRADE A";
  tier: "A+" | "A";
  trades: string;
  pair: string;
  net: string;
  note: string;
}

interface CalendarDayItem {
  iso: string;
  dayNum: number;
  isToday: boolean;
  isUpcoming: boolean;
  isMarketClosed: boolean;
  formattedDate: string;
  score: number | null;
  grade: string | null;
  trades: number;
  net: string;
  note: string;
}

export default function Rewards() {
  const navigate = useNavigate();
  const {
    accountMetrics,
    recentTrades,
    breachLogs,
    isConnected,
    balance: liveBalance,
  } = useDashboardData();
  const { config: tradingTheme } = useTradingTheme();
  const { plan } = usePlan();

  const [userId, setUserId] = useState<string | null>(null);
  const [userName, setUserName] = useState(() => {
    try {
      return (
        localStorage.getItem("tradifive_cached_display_name") ||
        localStorage.getItem("tradifive_cached_username") ||
        "Trader"
      );
    } catch {
      return "Trader";
    }
  });
  const [userAvatarUrl, setUserAvatarUrl] = useState(() => {
    try {
      return localStorage.getItem("tradifive_cached_avatar_url") || "";
    } catch {
      return "";
    }
  });
  const [isVerified, setIsVerified] = useState(false);

  const [sectionFilter, setSectionFilter] = useState<ViewSectionFilter>("all");
  const [overview, setOverview] = useState<GamificationOverview | null>(null);
  const [loadingOverview, setLoadingOverview] = useState(true);

  const [leagueCategory, setLeagueCategory] = useState<LeagueCategory>("global");
  const [leaderboardData, setLeaderboardData] = useState<LeaderboardResponse | null>(null);
  const [loadingLeague, setLoadingLeague] = useState(false);

  const [activeRange, setActiveRange] = useState<"7D" | "30D">("30D");
  const [streakBusyDate, setStreakBusyDate] = useState<string | null>(null);

  // Mission action modals
  const [isPreMarketOpen, setIsPreMarketOpen] = useState(false);
  const [isDailyJournalOpen, setIsDailyJournalOpen] = useState(false);
  const [isWeeklyReviewOpen, setIsWeeklyReviewOpen] = useState(false);

  // Weekly Consistency Log states (Section 8)
  const [consistencyViewMode, setConsistencyViewMode] = useState<"calendar" | "list">("calendar");
  const [selectedWeekIndex, setSelectedWeekIndex] = useState(0);
  const [selectedCalendarDate, setSelectedCalendarDate] = useState(() =>
    new Date().toISOString().split("T")[0]
  );
  const [auditModal, setAuditModal] = useState<{
    isOpen: boolean;
    badge: string;
    title: string;
    summary: string;
    stats: { label: string; value: string }[];
  } | null>(null);

  const loadUserAndOverview = useCallback(async () => {
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.user) {
        setLoadingOverview(false);
        return;
      }
      const uid = session.user.id;
      setUserId(uid);

      const { data: profile } = await supabase
        .from("profiles")
        .select("username, display_name, avatar_url, is_verified")
        .eq("id", uid)
        .maybeSingle();

      if (profile) {
        const name =
          profile.display_name ||
          session.user.user_metadata?.full_name ||
          profile.username ||
          session.user.email?.split("@")[0] ||
          "Trader";
        setUserName(name);
        setIsVerified(Boolean(profile.is_verified));
        if (profile.avatar_url) setUserAvatarUrl(profile.avatar_url);
      }

      const ov = await fetchGamificationOverview({
        userId: uid,
        trades: (recentTrades || []) as any[],
        breaches: (breachLogs || []) as any[],
        riskConfig: {
          accountBalance: Number(liveBalance || accountMetrics?.balance || 0),
        },
      });
      setOverview(ov);
    } catch (err) {
      console.error("Failed loading Gamification overview:", err);
    } finally {
      setLoadingOverview(false);
    }
  }, [recentTrades, breachLogs, liveBalance, accountMetrics?.balance]);

  useEffect(() => {
    void loadUserAndOverview();
  }, [loadUserAndOverview]);

  useEffect(() => {
    const refresh = () => void loadUserAndOverview();
    window.addEventListener("tradifive:gamification-action", refresh);
    window.addEventListener("tradifive_xp_update", refresh);
    return () => {
      window.removeEventListener("tradifive:gamification-action", refresh);
      window.removeEventListener("tradifive_xp_update", refresh);
    };
  }, [loadUserAndOverview]);

  const loadLeague = useCallback(async () => {
    setLoadingLeague(true);
    const res = await fetchDisciplineLeaderboard(leagueCategory, 50);
    setLeaderboardData(res);
    setLoadingLeague(false);
  }, [leagueCategory]);

  useEffect(() => {
    if (userId) {
      void loadLeague();
    }
  }, [userId, loadLeague]);

  const handleToggleOptIn = async () => {
    if (!userId || !overview) return;
    const next = !overview.leaderboardOptIn;
    const ok = await setLeaderboardOptIn(userId, next);
    if (ok) {
      setOverview((prev) => (prev ? { ...prev, leaderboardOptIn: next } : prev));
      toast.success(
        next ? "Public Discipline League enabled" : "Profile switched to Private on Leaderboard"
      );
      void loadLeague();
    } else {
      toast.error("Could not update privacy setting");
    }
  };

  const handleToggleRestDay = async (dateStr: string) => {
    setStreakBusyDate(dateStr);
    const res = await toggleRestDayInDb(dateStr);
    setStreakBusyDate(null);
    if (res.ok) {
      toast.success(
        res.isRestDay ? `${dateStr} marked as Planned Rest Day` : `${dateStr} rest mark removed`
      );
      void loadUserAndOverview();
    } else {
      toast.error("Could not update rest day (ensure latest DB migration is applied)");
    }
  };

  const handleRecoverStreak = async (dateStr: string) => {
    setStreakBusyDate(dateStr);
    const res = await recoverStreakInDb(dateStr);
    setStreakBusyDate(null);
    if (res.ok) {
      toast.success(`Streak Shield activated for ${dateStr}!`);
      void loadUserAndOverview();
    } else {
      const msg =
        res.reason === "risk_breach_prevents_recovery"
          ? "Recovery blocked because a Risk Guard breach occurred on that day."
          : res.reason === "monthly_recovery_limit_reached"
          ? "Monthly Recovery Shield already used this month."
          : "Recovery window expired or unavailable.";
      toast.error(msg);
    }
  };

  const isDark =
    typeof document !== "undefined" && document.documentElement.classList.contains("dark");
  const accentHex = isDark ? tradingTheme.profitHexDark : tradingTheme.profitHex;

  const userInitials = useMemo(() => {
    return (
      userName
        .split(" ")
        .filter(Boolean)
        .map((n) => n[0])
        .join("")
        .toUpperCase()
        .slice(0, 2) || "TR"
    );
  }, [userName]);

  // Missions (Section 3)
  const missions = useMemo(() => {
    const rewards = overview?.rewardsConfig;
    const done = new Set(overview?.completedActivityKeysToday || []);
    const tz = overview?.timeZone;
    const todayStr = formatDateInTimezone(new Date(), tz);
    const hasSafeRiskToday = (recentTrades || []).some((t: any) => {
      const ts = t.closed_at || t.opened_at;
      return ts && formatDateInTimezone(ts, tz) === todayStr && Number(t.stop_loss ?? t.sl ?? 0) > 0;
    });

    return [
      {
        id: "pre_market",
        title: "Complete Pre-Market Plan",
        xp: rewards?.PRE_MARKET_PLAN ?? 20,
        completed: done.has("PRE_MARKET_PLAN"),
        desc: "Set bias, focus pairs, max risk, and checklist before entering.",
        actionLabel: done.has("PRE_MARKET_PLAN") ? "Review Plan" : "Start Plan",
        onAction: () => setIsPreMarketOpen(true),
      },
      {
        id: "daily_journal",
        title: "Complete Daily Journal",
        xp: rewards?.DAILY_JOURNAL ?? 15,
        completed: done.has("DAILY_JOURNAL"),
        desc: "Document market conditions, emotion state, and execution notes.",
        actionLabel: done.has("DAILY_JOURNAL") ? "Edit Entry" : "Open Journal",
        onAction: () => setIsDailyJournalOpen(true),
      },
      {
        id: "post_market",
        title: "Post-Market Review",
        xp: rewards?.POST_MARKET_REVIEW ?? 20,
        completed: done.has("POST_MARKET_REVIEW"),
        desc: "Log What Went Well + Key Lesson summary after session close.",
        actionLabel: done.has("POST_MARKET_REVIEW") ? "View Review" : "Write Review",
        onAction: () => setIsDailyJournalOpen(true),
      },
      {
        id: "ai_reflection",
        title: "Complete AI Coach Reflection",
        xp: rewards?.AI_COACH_REFLECTION ?? 10,
        completed: done.has("AI_COACH_REFLECTION"),
        desc: "Ask TradiFive AI Coach for feedback on your score or setup.",
        actionLabel: done.has("AI_COACH_REFLECTION") ? "Open AI Coach" : "Reflect Now",
        onAction: () =>
          navigate("/ai-coach", {
            state: {
              initialInput:
                "Explain my current Discipline Score breakdown and what habit would improve it most this week.",
            },
          }),
      },
      {
        id: "weekly_review",
        title: `Complete Weekly Review (${getIsoWeekKey(todayStr)})`,
        xp: rewards?.WEEKLY_REVIEW ?? 50,
        completed: done.has("WEEKLY_REVIEW"),
        desc: "Audit weekly wins, biggest leak, and lock #1 rule for next week.",
        actionLabel: done.has("WEEKLY_REVIEW") ? "View Weekly" : "Complete Weekly",
        onAction: () => setIsWeeklyReviewOpen(true),
      },
      {
        id: "risk_protection",
        title: "Follow Planned Risk & SL Protection",
        xp: rewards?.FOLLOW_PLANNED_RISK ?? 15,
        completed: hasSafeRiskToday && (breachLogs || []).length === 0,
        desc: "Verified automatically from broker execution & Risk Guard.",
        actionLabel: "Risk Guard",
        onAction: () => navigate("/risk-guard"),
      },
    ];
  }, [overview, recentTrades, breachLogs, navigate]);

  // Chart data for Section 4 (7D / 30D Discipline Score History)
  const scoreChartData = useMemo(() => {
    const pts = overview?.discipline.history30d || [];
    const sliced = activeRange === "7D" ? pts.slice(-7) : pts;
    return sliced.map((p) => ({
      date: p.date,
      label: p.date.slice(5),
      score: p.overall,
      sessions: p.sessions,
    }));
  }, [overview?.discipline.history30d, activeRange]);

  // Section 8: Weekly Consistency Log & Calendar (retained cleanly)
  const { calendarDaysMap, calendarWeeks, currentMonthLabel, weeklyHistory } = useMemo(() => {
    const today = new Date();
    const monthLbl = today.toLocaleDateString("en-US", { month: "long", year: "numeric" });
    const tz = overview?.timeZone;
    const todayIso = formatDateInTimezone(today, tz);

    const dow = today.getDay();
    const distToMon = (dow + 6) % 7;
    const currentMon = new Date(today);
    currentMon.setDate(today.getDate() - distToMon);

    const startMon = new Date(currentMon);
    startMon.setDate(currentMon.getDate() - 21);

    const map: Record<string, CalendarDayItem> = {};
    const weeks: string[][] = [];

    for (let w = 0; w < 4; w++) {
      const row: string[] = [];
      for (let d = 0; d < 7; d++) {
        const cur = new Date(startMon);
        cur.setDate(startMon.getDate() + w * 7 + d);
        const iso = cur.toISOString().split("T")[0];
        row.push(iso);

        const dayTrades =
          recentTrades?.filter((t: any) =>
            (t.close_time || t.open_time || t.closed_at || "").startsWith(iso)
          ) || [];
        const hasTrades = Boolean(dayTrades.length > 0);
        const slCount = dayTrades.filter((t: any) => Number(t.stop_loss ?? t.sl ?? 0) > 0).length;
        const computedDayScore = hasTrades
          ? Math.round((slCount / dayTrades.length) * 60 + 40)
          : null;
        const pnl = dayTrades.reduce((acc: number, t: any) => acc + Number(t.profit || 0), 0);

        map[iso] = {
          iso,
          dayNum: cur.getDate(),
          isToday: iso === todayIso,
          isUpcoming: iso > todayIso,
          isMarketClosed: cur.getDay() === 0 || cur.getDay() === 6,
          formattedDate: cur.toLocaleDateString("en-US", {
            weekday: "short",
            month: "short",
            day: "numeric",
          }),
          score: computedDayScore,
          grade: computedDayScore !== null ? (computedDayScore >= 95 ? "GRADE A+" : "GRADE A") : null,
          trades: dayTrades.length,
          net: hasTrades ? `${pnl >= 0 ? "+" : "-"}$${Math.abs(pnl).toFixed(2)}` : "--",
          note: hasTrades
            ? `${dayTrades.length} recorded trade${dayTrades.length === 1 ? "" : "s"} (${slCount} SL verified)`
            : "No trades logged",
        };
      }
      weeks.push(row);
    }

    const hist = weeks
      .slice()
      .reverse()
      .map((weekDates, idx) => {
        const days: WeeklyDayRecord[] = weekDates
          .map((dStr) => {
            const item = map[dStr];
            if (!item || item.score === null) return null;
            return {
              id: dStr,
              dayHeader: new Date(dStr + "T12:00:00Z").toLocaleDateString("en-US", {
                weekday: "short",
              }),
              day: item.formattedDate,
              score: item.score,
              grade: item.score >= 95 ? "GRADE A+" : "GRADE A",
              tier: item.score >= 95 ? "A+" : "A",
              trades: `${item.trades} Trades`,
              pair: "Session Log",
              net: item.net,
              note: item.note,
            } as WeeklyDayRecord;
          })
          .filter(Boolean) as WeeklyDayRecord[];

        return {
          id: `w-${idx}`,
          rangeLabel: `${weekDates[0].slice(5)} to ${weekDates[6].slice(5)}`,
          days,
        };
      });

    return {
      calendarDaysMap: map,
      calendarWeeks: weeks,
      currentMonthLabel: monthLbl,
      weeklyHistory: hist,
    };
  }, [recentTrades, overview?.timeZone]);

  const currentWeekData = weeklyHistory[selectedWeekIndex] || {
    id: "w-0",
    rangeLabel: "Current Week",
    days: [],
  };
  const selectedCalDay = calendarDaysMap[selectedCalendarDate] || Object.values(calendarDaysMap)[0];

  const todaysTradesForModal = useMemo(() => {
    const todayIso = formatDateInTimezone(new Date(), overview?.timeZone);
    return (recentTrades || []).filter((t: any) =>
      String(t.closed_at || t.opened_at || "").startsWith(todayIso)
    );
  }, [recentTrades, overview?.timeZone]);

  const weeklyModalStats = useMemo(() => {
    const list = recentTrades || [];
    const total = list.length;
    const wins = list.filter((t: any) => Number(t.profit || 0) > 0).length;
    const slCount = list.filter((t: any) => Number(t.stop_loss ?? t.sl ?? 0) > 0).length;
    return {
      tradesCount: total,
      winRate: total > 0 ? Math.round((wins / total) * 100) : 0,
      slRate: total > 0 ? Math.round((slCount / total) * 100) : 0,
      plansCount: overview?.plans.length || 0,
      journalsCount: overview?.journals.length || 0,
    };
  }, [recentTrades, overview?.plans.length, overview?.journals.length]);

  const levelInfo = overview?.levelInfo;
  const discipline = overview?.discipline;
  const streaks = overview?.streaks;

  return (
    <DashboardLayout breadcrumbs={[{ label: "Rewards" }]} noScroll={true} noPadding={true}>
      <div className="flex-1 h-full min-h-0 bg-[#F7F8FA] dark:bg-[#141416] flex flex-col overflow-hidden font-sans transition-colors">
        {/* ── Pinned Header ── */}
        <header className="shrink-0 bg-[#F7F8FA]/95 dark:bg-[#141416]/95 backdrop-blur-md z-20 border-b border-slate-200/70 dark:border-white/[0.07]">
          <div className="w-full max-w-[1440px] mx-auto px-3.5 sm:px-6 py-3 sm:py-3.5 flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <h1 className="text-[19px] sm:text-[21px] font-bold text-slate-900 dark:text-white tracking-tight leading-none">
                Rewards Hub
              </h1>
              <span className="hidden sm:inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-semibold bg-blue-50 dark:bg-blue-500/10 text-[#006DFE] dark:text-blue-400 border border-blue-200/70 dark:border-blue-500/20">
                Profit is the result. Discipline is the system.
              </span>
            </div>

            {/* Section Quick Filter Pills */}
            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "all", label: "Overview" },
                  { id: "league", label: "League" },
                  { id: "streaks", label: "Streaks" },
                  { id: "achievements", label: "Badges" },
                  { id: "consistency", label: "Consistency Log" },
                  { id: "history", label: "XP History" },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setSectionFilter(tab.id)}
                  className={`px-3 py-1 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    sectionFilter === tab.id
                      ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs"
                      : "bg-white dark:bg-[#1C1C20] text-slate-600 dark:text-neutral-300 border border-slate-200/80 dark:border-white/10 hover:bg-slate-100 dark:hover:bg-white/10"
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>
          </div>
        </header>

        {/* ── Scrollable Body ── */}
        <div className="flex-1 min-h-0 overflow-y-auto px-3.5 sm:px-6 pt-4 pb-14 scroll-smooth">
          <div className="w-full max-w-[1440px] mx-auto space-y-5">
            {overview && !overview.schemaReady && (
              <div className="px-4 py-2.5 rounded-2xl bg-amber-50 dark:bg-amber-500/10 border border-amber-200 dark:border-amber-500/30 text-xs text-amber-800 dark:text-amber-300 flex items-center gap-2">
                <Info size={15} className="shrink-0" />
                <span>
                  Gamification telemetry is running in local preview mode until the{" "}
                  <code>20261202_gamification_2_0.sql</code> Supabase migration is applied.
                </span>
              </div>
            )}

            {/* ===============================================================
                SECTION 1 (USER PROGRESS) & SECTION 2 (PERFORMANCE SUMMARY)
               =============================================================== */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
              {/* SECTION 1 — USER PROGRESS (7 cols) */}
              <motion.section
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className={`lg:col-span-7 ${CARD_BASE} p-4 sm:p-5 flex flex-col justify-between gap-4`}
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div className="relative shrink-0">
                      <div className="w-14 h-14 rounded-2xl p-[2px] bg-slate-100 dark:bg-white/[0.04] border-2 border-[#006DFE]/40">
                        {userAvatarUrl ? (
                          <img
                            src={userAvatarUrl}
                            alt={userName}
                            className="w-full h-full rounded-[14px] object-cover"
                            onError={() => setUserAvatarUrl("")}
                          />
                        ) : (
                          <div className="w-full h-full rounded-[14px] bg-slate-900 text-white font-black text-base flex items-center justify-center">
                            {userInitials}
                          </div>
                        )}
                      </div>
                      {isVerified && (
                        <div className="absolute -bottom-1 -right-1 w-4.5 h-4.5 rounded-full bg-[#006DFE] border-2 border-white dark:border-[#17171A] flex items-center justify-center text-[9px] text-white font-bold">
                          ✓
                        </div>
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <h2 className="text-lg font-black text-slate-900 dark:text-white tracking-tight truncate">
                          {userName}
                        </h2>
                        <span className="px-2 py-0.5 rounded-full text-[10.5px] font-bold bg-blue-50 dark:bg-blue-500/10 text-[#006DFE] dark:text-blue-400 border border-blue-200/80 dark:border-blue-500/30">
                          Level {levelInfo?.level ?? 1} · {levelInfo?.name ?? "Beginner"}
                        </span>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-neutral-300">
                          {plan === "elite" ? "Elite" : plan === "pro" ? "Pro" : "Standard"}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 dark:text-neutral-400 mt-0.5">
                        {levelInfo?.nextLevelName
                          ? `${levelInfo.xpNeeded.toLocaleString()} XP remaining to reach Level ${
                              (levelInfo.level || 1) + 1
                            }: ${levelInfo.nextLevelName}`
                          : "Maximum Level 8 Legend Achieved"}
                      </p>
                    </div>
                  </div>

                  {/* Total XP Chip */}
                  <div className="flex items-center gap-2.5 shrink-0">
                    <div className="px-3.5 py-2 rounded-2xl bg-blue-50/70 dark:bg-blue-500/10 border border-blue-200/70 dark:border-blue-500/20 text-right">
                      <div className="text-[10px] font-bold uppercase text-[#006DFE] flex items-center justify-end gap-1">
                        <Star size={10} className="fill-[#006DFE]" />
                        Total XP
                      </div>
                      <div className="text-base font-black text-slate-900 dark:text-white tabular-nums">
                        <AnimatedNumber
                          value={overview?.totalXp ?? 0}
                          duration={700}
                          format={(v) => `${Math.round(v).toLocaleString()} XP`}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Animated XP Progression Bar */}
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-semibold">
                    <span className="text-slate-600 dark:text-neutral-300">
                      Level Progress ({levelInfo?.progressPct ?? 0}%)
                    </span>
                    <span className="text-slate-500 dark:text-neutral-400 tabular-nums">
                      Daily Earned: {overview?.dailyXpEarnedToday ?? 0} /{" "}
                      {overview?.dailyXpCap ?? 250} XP cap
                    </span>
                  </div>
                  <div className="h-2.5 w-full rounded-full bg-slate-100 dark:bg-white/[0.06] overflow-hidden border border-slate-200/70 dark:border-white/[0.08]">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${levelInfo?.progressPct ?? 0}%` }}
                      transition={{ duration: 0.75, ease: "easeOut" }}
                      className="h-full rounded-full bg-[#006DFE]"
                    />
                  </div>
                </div>
              </motion.section>

              {/* SECTION 2 — PERFORMANCE SUMMARY (5 cols) */}
              <motion.section
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                className={`lg:col-span-5 ${CARD_BASE} p-4 sm:p-5 grid grid-cols-2 gap-3`}
              >
                <div className="p-3 rounded-2xl bg-emerald-50/70 dark:bg-emerald-500/10 border border-emerald-200/70 dark:border-emerald-500/20 flex flex-col justify-between">
                  <span className="text-[10.5px] font-bold uppercase text-emerald-700 dark:text-emerald-400">
                    Discipline Score
                  </span>
                  <div className="text-2xl font-black text-slate-900 dark:text-white tabular-nums mt-1">
                    {discipline ? `${discipline.overallScore}/100` : "--"}
                  </div>
                  <span className="text-[10.5px] text-slate-500 dark:text-neutral-400">
                    {discipline?.confidenceLevel === "INSUFFICIENT"
                      ? `Sample Guard (${discipline.eligibleSessions}/3 sessions)`
                      : `${discipline?.eligibleSessions ?? 0} verified sessions`}
                  </span>
                </div>

                <div className="p-3 rounded-2xl bg-orange-50/70 dark:bg-orange-500/10 border border-orange-200/70 dark:border-orange-500/20 flex flex-col justify-between">
                  <span className="text-[10.5px] font-bold uppercase text-orange-600 dark:text-orange-400">
                    Discipline Streak
                  </span>
                  <div className="text-2xl font-black text-slate-900 dark:text-white tabular-nums mt-1">
                    {streaks ? `${streaks.disciplineCurrent}d` : "0d"}
                  </div>
                  <span className="text-[10.5px] text-slate-500 dark:text-neutral-400">
                    Personal Best: {streaks?.disciplineBest ?? 0} days
                  </span>
                </div>

                <div className="p-3 rounded-2xl bg-amber-50/70 dark:bg-amber-500/10 border border-amber-200/70 dark:border-amber-500/20 flex flex-col justify-between">
                  <span className="text-[10.5px] font-bold uppercase text-amber-700 dark:text-amber-400">
                    League Rank
                  </span>
                  <div className="text-2xl font-black text-slate-900 dark:text-white tabular-nums mt-1">
                    {leaderboardData?.my_rank?.rank
                      ? `#${leaderboardData.my_rank.rank}`
                      : "Unranked"}
                  </div>
                  <span className="text-[10.5px] text-slate-500 dark:text-neutral-400">
                    {overview?.leaderboardOptIn
                      ? leaderboardData?.my_rank
                        ? "Public Discipline League"
                        : `Needs 5+ sessions`
                      : "Private Mode"}
                  </span>
                </div>

                <div className="p-3 rounded-2xl bg-blue-50/70 dark:bg-blue-500/10 border border-blue-200/70 dark:border-blue-500/20 flex flex-col justify-between">
                  <span className="text-[10.5px] font-bold uppercase text-[#006DFE] dark:text-blue-400">
                    Badges Earned
                  </span>
                  <div className="text-2xl font-black text-slate-900 dark:text-white tabular-nums mt-1">
                    {overview?.achievements.filter((a) => a.unlocked).length ?? 0}/
                    {overview?.achievements.length ?? 9}
                  </div>
                  <span className="text-[10.5px] text-slate-500 dark:text-neutral-400">
                    Journal Streak: {streaks?.journalCurrent ?? 0}d
                  </span>
                </div>
              </motion.section>
            </div>

            {sectionFilter === "all" && (
              <>
                {/* ===========================================================
                    SECTION 3 — TODAY'S MISSIONS
                   =========================================================== */}
                <section className={`${CARD_BASE} p-4 sm:p-5 space-y-3.5`}>
                  <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 dark:border-white/[0.06] pb-3">
                    <div>
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-blue-50 dark:bg-blue-500/10 text-[#006DFE] flex items-center justify-center">
                          <ClipboardList size={14} />
                        </div>
                        <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
                          Today&apos;s Discipline Missions
                        </h2>
                      </div>
                      <p className="text-[11.5px] text-slate-500 dark:text-neutral-400 mt-0.5">
                        Each completed activity awards idempotent backend XP once per cycle (no duplicates).
                      </p>
                    </div>
                    <span className="text-xs font-bold text-[#006DFE] bg-blue-50 dark:bg-blue-500/10 px-3 py-1 rounded-full">
                      {missions.filter((m) => m.completed).length} / {missions.length} Completed
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                    {missions.map((m) => (
                      <div
                        key={m.id}
                        className={`p-3.5 rounded-2xl border flex flex-col justify-between gap-3 transition-all ${
                          m.completed
                            ? "bg-emerald-50/50 dark:bg-emerald-500/10 border-emerald-200/80 dark:border-emerald-500/25"
                            : "bg-slate-50/70 dark:bg-white/[0.025] border-slate-200/70 dark:border-white/[0.06]"
                        }`}
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div>
                            <div className="flex items-center gap-1.5">
                              {m.completed ? (
                                <CheckCircle2 size={15} className="text-emerald-500 shrink-0" />
                              ) : (
                                <Clock size={15} className="text-[#006DFE] shrink-0" />
                              )}
                              <span className="text-xs font-bold text-slate-900 dark:text-white">
                                {m.title}
                              </span>
                            </div>
                            <p className="text-[11px] text-slate-500 dark:text-neutral-400 mt-1">
                              {m.desc}
                            </p>
                          </div>

                          <span className="px-2 py-0.5 rounded-full text-[10.5px] font-mono font-bold bg-blue-50 dark:bg-blue-500/15 text-[#006DFE] dark:text-blue-300 shrink-0">
                            +{m.xp} XP
                          </span>
                        </div>

                        <div className="flex items-center justify-between pt-2 border-t border-slate-200/50 dark:border-white/[0.05]">
                          <span
                            className={`text-[10.5px] font-bold ${
                              m.completed
                                ? "text-emerald-600 dark:text-emerald-400"
                                : "text-slate-400"
                            }`}
                          >
                            {m.completed ? "Completed & Synced" : "Pending"}
                          </span>

                          <button
                            type="button"
                            onClick={m.onAction}
                            className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-white dark:bg-[#232329] hover:bg-slate-100 dark:hover:bg-white/10 border border-slate-200 dark:border-white/10 text-[11px] font-semibold text-slate-800 dark:text-white cursor-pointer transition-all"
                          >
                            <span>{m.actionLabel}</span>
                            <ArrowRight size={11} />
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </section>

                {/* ===========================================================
                    SECTION 4 — DISCIPLINE SCORE ENGINE (5 PILLARS + TREND)
                   =========================================================== */}
                <section className={`${CARD_BASE} p-4 sm:p-5 space-y-4`}>
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-white/[0.06] pb-3.5">
                    <div>
                      <div className="flex items-center gap-2">
                        <div className="w-6 h-6 rounded-lg bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 flex items-center justify-center">
                          <ShieldCheck size={14} />
                        </div>
                        <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
                          Discipline Score Breakdown
                        </h2>
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-neutral-300">
                          Confidence: {discipline?.confidenceLevel ?? "LOW"}
                        </span>
                      </div>
                      <p className="text-[11.5px] text-slate-500 dark:text-neutral-400 mt-0.5">
                        {discipline?.explanation ||
                          "Calculated transparently across Risk Management, Stop Loss, Plan Adherence, Emotional Control, and Consistency."}
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() =>
                        navigate("/ai-coach", {
                          state: {
                            initialInput:
                              "Explain why my Discipline Score is at its current value and give me 2 steps to raise it.",
                          },
                        })
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-bold cursor-pointer hover:opacity-90 shrink-0 self-start"
                    >
                      <Brain size={13} />
                      <span>Ask AI Coach</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
                    {/* Left: Gauge + 5 Pillars */}
                    <div className="lg:col-span-6 flex flex-col justify-between gap-4">
                      <div className="flex flex-col sm:flex-row items-center gap-4 p-3 rounded-2xl bg-slate-50/70 dark:bg-white/[0.02] border border-slate-200/70 dark:border-white/[0.06]">
                        <div className="w-[180px] shrink-0">
                          <Gauge
                            ariaLabel="Discipline Score Gauge"
                            centerValue={
                              discipline && discipline.eligibleSessions > 0
                                ? `${discipline.overallScore}`
                                : "--"
                            }
                            defaultLabel="Discipline / 100"
                            endAngle={360}
                            notchCornerRadius={3}
                            startAngle={180}
                            suffix=""
                            useGradient
                            value={discipline?.overallScore ?? 0}
                          />
                        </div>
                        <div className="space-y-1.5 text-xs">
                          <div className="font-bold text-slate-900 dark:text-white">
                            Rolling 30-Day Evaluation
                          </div>
                          <p className="text-slate-500 dark:text-neutral-400 leading-relaxed">
                            Missing optional data is never penalized. Minimum 3 sessions required before top scores unlock.
                          </p>
                          {discipline && discipline.scoreDelta7d !== 0 && (
                            <span
                              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold ${
                                discipline.scoreDelta7d > 0
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-rose-50 text-rose-600"
                              }`}
                            >
                              {discipline.scoreDelta7d > 0 ? "+" : ""}
                              {discipline.scoreDelta7d} pts vs 7d ago
                            </span>
                          )}
                        </div>
                      </div>

                      {/* 5 Weighted Pillars */}
                      <div className="space-y-2.5">
                        {discipline &&
                          Object.values(discipline.pillars).map((pillar) => (
                            <div
                              key={pillar.key}
                              className="p-2.5 rounded-xl bg-slate-50/60 dark:bg-white/[0.02] border border-slate-200/60 dark:border-white/[0.05] space-y-1"
                            >
                              <div className="flex items-center justify-between text-xs">
                                <div className="flex items-center gap-2">
                                  <span className="font-bold text-slate-800 dark:text-neutral-100">
                                    {pillar.label}
                                  </span>
                                  <span className="text-[10px] font-mono text-slate-400">
                                    {pillar.weight}% weight
                                  </span>
                                </div>
                                <span className="font-mono font-bold text-slate-900 dark:text-white">
                                  {pillar.score !== null ? `${pillar.score}/100` : "Awaiting Data"}
                                </span>
                              </div>
                              <div className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-white/[0.06] overflow-hidden">
                                <div
                                  style={{ width: `${pillar.score ?? 0}%` }}
                                  className={`h-full rounded-full transition-all duration-500 ${
                                    pillar.score === null
                                      ? "bg-slate-300"
                                      : pillar.score >= 80
                                      ? "bg-emerald-500"
                                      : pillar.score >= 60
                                      ? "bg-[#006DFE]"
                                      : "bg-orange-500"
                                  }`}
                                />
                              </div>
                              <div className="flex items-center justify-between text-[10.5px] text-slate-500 dark:text-neutral-400">
                                <span>{pillar.summary}</span>
                                <span className="text-[9.5px] uppercase font-mono">
                                  {pillar.verifiedSource.replace("_", " ")}
                                </span>
                              </div>
                            </div>
                          ))}
                      </div>
                    </div>

                    {/* Right: Historical Trend Chart + Recommendations */}
                    <div className="lg:col-span-6 flex flex-col justify-between gap-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="text-xs font-bold text-slate-900 dark:text-white flex items-center gap-1.5">
                            <TrendingUp size={13} style={{ color: accentHex }} />
                            Historical Discipline Score Trend
                          </div>
                          <div className="text-[11px] text-slate-400">
                            Rolling score snapshots retained across sessions
                          </div>
                        </div>
                        <div className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-white/[0.06]">
                          {(["7D", "30D"] as const).map((r) => (
                            <button
                              key={r}
                              type="button"
                              onClick={() => setActiveRange(r)}
                              className={`px-2.5 py-1 text-[11px] font-bold rounded-md cursor-pointer ${
                                activeRange === r
                                  ? "bg-white dark:bg-[#26262B] text-slate-900 dark:text-white shadow-xs"
                                  : "text-slate-500"
                              }`}
                            >
                              {r}
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="h-[220px] w-full">
                        {scoreChartData.length === 0 ? (
                          <div className="h-full rounded-2xl border border-dashed border-slate-200 dark:border-white/10 flex items-center justify-center text-xs text-slate-400">
                            Score history populates as you record sessions, plans, or journals.
                          </div>
                        ) : (
                          <ResponsiveContainer width="100%" height="100%">
                            <AreaChart data={scoreChartData} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                              <defs>
                                <linearGradient id="g2ScoreGrad" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="0%" stopColor={accentHex} stopOpacity={0.42} />
                                  <stop offset="100%" stopColor={accentHex} stopOpacity={0.02} />
                                </linearGradient>
                              </defs>
                              <CartesianGrid
                                vertical={false}
                                stroke={isDark ? "rgba(255,255,255,0.06)" : "rgba(148,163,184,0.16)"}
                                strokeDasharray="3 3"
                              />
                              <XAxis dataKey="label" tickLine={false} axisLine={false} tick={{ fontSize: 11, fill: "#94A3B8" }} />
                              <YAxis domain={[0, 100]} ticks={[0, 25, 50, 75, 100]} tickLine={false} axisLine={false} width={34} tick={{ fontSize: 11, fill: "#94A3B8" }} />
                              <Tooltip
                                formatter={(value: any) => [`${value}/100`, "Discipline Score"]}
                                labelFormatter={(lbl) => `Date: ${lbl}`}
                              />
                              <Area
                                type="monotone"
                                dataKey="score"
                                stroke={accentHex}
                                strokeWidth={2.4}
                                fill="url(#g2ScoreGrad)"
                              />
                            </AreaChart>
                          </ResponsiveContainer>
                        )}
                      </div>

                      {/* Actionable Recommendations */}
                      <div className="p-3.5 rounded-2xl bg-blue-50/60 dark:bg-blue-500/10 border border-blue-200/60 dark:border-blue-500/20 space-y-1.5">
                        <div className="text-xs font-bold text-[#006DFE] dark:text-blue-400 flex items-center gap-1.5">
                          <Sparkles size={13} />
                          Actionable Next Steps
                        </div>
                        <ul className="space-y-1 text-xs text-slate-700 dark:text-neutral-200">
                          {(discipline?.recommendations || []).map((rec, i) => (
                            <li key={i} className="flex items-start gap-1.5">
                              <span className="text-[#006DFE] font-bold">•</span>
                              <span>{rec}</span>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  </div>
                </section>
              </>
            )}

            {/* ===============================================================
                SECTION 5 — DISCIPLINE LEAGUE
               =============================================================== */}
            {(sectionFilter === "all" || sectionFilter === "league") && (
              <DisciplineLeagueSection
                data={leaderboardData}
                loading={loadingLeague}
                category={leagueCategory}
                onChangeCategory={setLeagueCategory}
                optIn={overview?.leaderboardOptIn ?? true}
                onToggleOptIn={handleToggleOptIn}
                userEligibleSessions={discipline?.eligibleSessions ?? 0}
                cardClass={CARD_BASE}
              />
            )}

            {/* ===============================================================
                SECTION 6 — STREAK CALENDAR
               =============================================================== */}
            {(sectionFilter === "all" || sectionFilter === "streaks") && streaks && (
              <StreakCalendarSection
                streaks={streaks}
                onToggleRestDay={handleToggleRestDay}
                onRecoverStreak={handleRecoverStreak}
                busyDate={streakBusyDate}
                cardClass={CARD_BASE}
              />
            )}

            {/* ===============================================================
                SECTION 7 — ACHIEVEMENTS GALLERY
               =============================================================== */}
            {(sectionFilter === "all" || sectionFilter === "achievements") && overview && (
              <AchievementsGallerySection
                achievements={overview.achievements}
                cardClass={CARD_BASE}
              />
            )}

            {/* ===============================================================
                XP EARNING HISTORY (from idempotent xp_transactions)
               =============================================================== */}
            {(sectionFilter === "all" || sectionFilter === "history") && (
              <section className={`${CARD_BASE} p-4 sm:p-5 space-y-3`}>
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/[0.06] pb-3">
                  <div className="flex items-center gap-2">
                    <div className="w-6 h-6 rounded-lg bg-blue-50 dark:bg-blue-500/10 text-[#006DFE] flex items-center justify-center">
                      <History size={14} />
                    </div>
                    <h2 className="text-[15px] font-bold text-slate-900 dark:text-white">
                      Recent XP Activity Ledger
                    </h2>
                  </div>
                  <span className="text-xs text-slate-400">
                    {overview?.recentTransactions.length ?? 0} verified events
                  </span>
                </div>

                {!overview?.recentTransactions.length ? (
                  <div className="py-6 text-center text-xs text-slate-400">
                    No XP transactions recorded yet. Complete Today&apos;s Missions above to earn verified XP.
                  </div>
                ) : (
                  <div className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                    {overview.recentTransactions.slice(0, 12).map((tx) => (
                      <div key={tx.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                        <div>
                          <div className="font-semibold text-slate-800 dark:text-neutral-100">
                            {tx.description || tx.activity_type}
                          </div>
                          <div className="text-[10.5px] text-slate-400 font-mono">
                            {tx.activity_type} · {new Date(tx.created_at).toLocaleString()}
                          </div>
                        </div>
                        <span className="px-2.5 py-0.5 rounded-full font-mono font-bold bg-blue-50 dark:bg-blue-500/10 text-[#006DFE] dark:text-blue-300 shrink-0">
                          +{tx.xp_amount} XP
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}

            {/* ===============================================================
                SECTION 8 — WEEKLY CONSISTENCY LOG
               =============================================================== */}
            {(sectionFilter === "all" || sectionFilter === "consistency") && (
              <section className={`${CARD_BASE} p-4 sm:p-5 space-y-3`}>
                <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/[0.06] pb-3 gap-2">
                  <div className="flex items-center gap-2 min-w-0">
                    <div className="w-6 h-6 rounded-lg bg-blue-50 dark:bg-blue-500/10 text-[#006DFE] flex items-center justify-center shrink-0">
                      <CalendarIcon size={14} />
                    </div>
                    <div className="min-w-0">
                      <h2 className="text-[15px] font-bold text-slate-900 dark:text-white truncate">
                        Weekly Consistency Log
                      </h2>
                      <p className="text-[11px] text-slate-500 dark:text-neutral-400 truncate">
                        Audit past trading sessions &amp; stop-loss verification history ({currentMonthLabel})
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-0.5 bg-slate-100 dark:bg-white/[0.04] p-0.5 rounded-lg border border-slate-200/70 dark:border-white/[0.06] shrink-0">
                    <button
                      type="button"
                      onClick={() => setConsistencyViewMode("calendar")}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer flex items-center gap-1 ${
                        consistencyViewMode === "calendar"
                          ? "bg-[#006DFE] text-white"
                          : "text-slate-600 dark:text-neutral-400"
                      }`}
                    >
                      <CalendarIcon size={12} />
                      <span>Calendar</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setConsistencyViewMode("list")}
                      className={`px-2.5 py-1 rounded-md text-xs font-semibold cursor-pointer flex items-center gap-1 ${
                        consistencyViewMode === "list"
                          ? "bg-[#006DFE] text-white"
                          : "text-slate-600 dark:text-neutral-400"
                      }`}
                    >
                      <ListIcon size={12} />
                      <span>List</span>
                    </button>
                  </div>
                </div>

                {consistencyViewMode === "calendar" ? (
                  <div className="space-y-3">
                    <div className="grid grid-cols-7 gap-1.5 text-center">
                      {["MON", "TUE", "WED", "THU", "FRI", "SAT", "SUN"].map((d) => (
                        <span key={d} className="text-[10px] font-mono font-bold text-slate-400">
                          {d}
                        </span>
                      ))}
                    </div>
                    <div className="grid grid-rows-4 gap-1.5">
                      {calendarWeeks.map((week, wIdx) => (
                        <div key={wIdx} className="grid grid-cols-7 gap-1.5">
                          {week.map((dStr) => {
                            const day = calendarDaysMap[dStr];
                            if (!day) return <div key={dStr} />;
                            const hasScore = typeof day.score === "number";
                            const isSelected = selectedCalendarDate === dStr;
                            return (
                              <button
                                key={dStr}
                                type="button"
                                onClick={() => setSelectedCalendarDate(dStr)}
                                className={`p-2 rounded-xl border text-left h-[54px] flex flex-col justify-between transition-all cursor-pointer ${
                                  hasScore
                                    ? day.score! >= 95
                                      ? "bg-emerald-50/80 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30"
                                      : "bg-blue-50/80 dark:bg-blue-500/10 border-blue-200 dark:border-blue-500/30"
                                    : "bg-slate-50/70 dark:bg-white/[0.02] border-slate-200/70 dark:border-white/[0.06]"
                                } ${isSelected ? "ring-2 ring-[#006DFE]" : ""}`}
                              >
                                <div className="flex items-center justify-between text-[10px] font-mono font-bold text-slate-600 dark:text-neutral-300">
                                  <span>{String(day.dayNum).padStart(2, "0")}</span>
                                  {day.isToday && <span className="w-1.5 h-1.5 rounded-full bg-[#006DFE]" />}
                                </div>
                                <div className="flex items-end justify-between">
                                  <span className="text-xs font-black font-mono text-slate-900 dark:text-white">
                                    {hasScore ? day.score : day.isMarketClosed ? "Off" : "--"}
                                  </span>
                                  {hasScore && (
                                    <span className="text-[9px] font-mono text-slate-500 hidden sm:inline">
                                      {day.net}
                                    </span>
                                  )}
                                </div>
                              </button>
                            );
                          })}
                        </div>
                      ))}
                    </div>
                    {selectedCalDay && (
                      <div className="px-3.5 py-2 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] flex items-center justify-between gap-2 text-xs">
                        <div>
                          <strong className="text-slate-900 dark:text-white">
                            {selectedCalDay.formattedDate}:
                          </strong>{" "}
                          <span className="text-slate-500 dark:text-neutral-400">
                            {selectedCalDay.note} · Net {selectedCalDay.net}
                          </span>
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={selectedWeekIndex >= weeklyHistory.length - 1}
                          onClick={() => setSelectedWeekIndex((i) => Math.min(weeklyHistory.length - 1, i + 1))}
                          className="p-1.5 rounded-lg bg-slate-100 dark:bg-white/[0.06] disabled:opacity-30 cursor-pointer"
                        >
                          <ChevronLeft size={14} />
                        </button>
                        <span className="text-xs font-semibold text-slate-700 dark:text-neutral-200">
                          {currentWeekData.rangeLabel}
                        </span>
                        <button
                          type="button"
                          disabled={selectedWeekIndex <= 0}
                          onClick={() => setSelectedWeekIndex((i) => Math.max(0, i - 1))}
                          className="p-1.5 rounded-lg bg-slate-100 dark:bg-white/[0.06] disabled:opacity-30 cursor-pointer"
                        >
                          <ChevronRight size={14} />
                        </button>
                      </div>
                    </div>
                    {currentWeekData.days.length === 0 ? (
                      <div className="py-6 text-center text-xs text-slate-400">
                        No sessions recorded during this week window.
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {currentWeekData.days.map((d) => (
                          <button
                            key={d.id}
                            type="button"
                            onClick={() =>
                              setAuditModal({
                                isOpen: true,
                                badge: d.grade,
                                title: `Session Audit — ${d.day}`,
                                summary: d.note,
                                stats: [
                                  { label: "Executions", value: d.trades },
                                  { label: "Net Result", value: d.net },
                                  { label: "Session Score", value: `${d.score}/100` },
                                ],
                              })
                            }
                            className="w-full px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/[0.025] border border-slate-200/70 dark:border-white/[0.06] flex items-center justify-between text-xs hover:border-[#006DFE]/40 cursor-pointer"
                          >
                            <span className="font-bold text-slate-900 dark:text-white">{d.day}</span>
                            <div className="flex items-center gap-3">
                              <span className="text-slate-500">{d.trades}</span>
                              <span className="font-mono font-bold text-slate-900 dark:text-white">
                                {d.score}/100
                              </span>
                            </div>
                          </button>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </section>
            )}
          </div>
        </div>
      </div>

      {/* Mission Action Modals */}
      <PreMarketPlanModal
        isOpen={isPreMarketOpen}
        onClose={() => setIsPreMarketOpen(false)}
        onSaved={() => void loadUserAndOverview()}
      />

      <DailyJournalModal
        isOpen={isDailyJournalOpen}
        onClose={() => {
          setIsDailyJournalOpen(false);
          void loadUserAndOverview();
        }}
        date={new Date()}
        trades={todaysTradesForModal as any[]}
        accountBalance={Number(liveBalance || accountMetrics?.balance || 0)}
      />

      <WeeklyReviewModal
        isOpen={isWeeklyReviewOpen}
        onClose={() => setIsWeeklyReviewOpen(false)}
        onSaved={() => void loadUserAndOverview()}
        weeklyStats={weeklyModalStats}
      />

      {/* Detail Audit Modal */}
      <AnimatePresence>
        {auditModal?.isOpen && (
          <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/50 backdrop-blur-xs">
            <motion.div
              initial={{ opacity: 0, scale: 0.96 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.96 }}
              className="w-full max-w-md rounded-2xl bg-white dark:bg-[#18181B] border border-slate-200 dark:border-white/10 p-5 space-y-3 shadow-2xl"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10.5px] font-mono font-bold text-[#006DFE]">
                  {auditModal.badge}
                </span>
                <button
                  type="button"
                  onClick={() => setAuditModal(null)}
                  className="p-1 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 cursor-pointer"
                >
                  <X size={15} />
                </button>
              </div>
              <h3 className="text-base font-bold text-slate-900 dark:text-white">{auditModal.title}</h3>
              <p className="text-xs text-slate-600 dark:text-neutral-300">{auditModal.summary}</p>
              <div className="grid grid-cols-3 gap-2 pt-2">
                {auditModal.stats.map((s) => (
                  <div
                    key={s.label}
                    className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.06]"
                  >
                    <div className="text-[10px] text-slate-400 uppercase">{s.label}</div>
                    <div className="text-xs font-bold text-slate-900 dark:text-white mt-0.5">
                      {s.value}
                    </div>
                  </div>
                ))}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </DashboardLayout>
  );
}
