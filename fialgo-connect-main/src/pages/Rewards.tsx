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
  ArrowRight,
  Clock,
  Crown,
  X,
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
import {
  formatDateInTimezone,
  GAMIFICATION_LEVELS,
  getIsoWeekKey,
} from "@/lib/gamificationEngine";
import PreMarketPlanModal from "@/components/dashboard/PreMarketPlanModal";
import DailyJournalModal from "@/components/journal/DailyJournalModal";
import WeeklyReviewModal from "@/components/journal/WeeklyReviewModal";
import {
  DisciplineLeagueSection,
  type LeagueCategory,
} from "@/components/rewards/DisciplineLeagueSection";
import { StreakCalendarSection } from "@/components/rewards/StreakCalendarSection";
import { AchievementsGallerySection } from "@/components/rewards/AchievementsGallerySection";

const REWARDS_EXPO_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

const CARD_BASE =
  "bg-white dark:bg-[#17171A] rounded-[18px] border border-slate-200/70 dark:border-white/[0.07] shadow-[0_2px_10px_rgba(15,23,42,0.04),0_10px_26px_-10px_rgba(15,23,42,0.07)] dark:shadow-none";

const INNER_BOX =
  "rounded-xl bg-[#F8FAFC] dark:bg-white/[0.025] border border-slate-200/70 dark:border-white/[0.06]";

type RewardsTab = "discipline" | "streaks" | "league" | "badges" | "history";

interface WeeklyDayRecord {
  id: string;
  dayHeader: string;
  day: string;
  score: number;
  grade: "GRADE A+" | "GRADE A";
  tier: "A+" | "A";
  trades: string;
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

  const [activeTab, setActiveTab] = useState<RewardsTab>("discipline");
  const [overview, setOverview] = useState<GamificationOverview | null>(null);

  const [leagueCategory, setLeagueCategory] = useState<LeagueCategory>("global");
  const [leaderboardData, setLeaderboardData] = useState<LeaderboardResponse | null>(null);
  const [loadingLeague, setLoadingLeague] = useState(false);

  const [activeRange, setActiveRange] = useState<"7D" | "30D">("30D");
  const [streakBusyDate, setStreakBusyDate] = useState<string | null>(null);

  const [isPreMarketOpen, setIsPreMarketOpen] = useState(false);
  const [isDailyJournalOpen, setIsDailyJournalOpen] = useState(false);
  const [isWeeklyReviewOpen, setIsWeeklyReviewOpen] = useState(false);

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
      if (!session?.user) return;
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
        next ? "Public Discipline League enabled" : "Profile switched to Private"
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
      toast.error("Could not update rest day");
    }
  };

  const handleRecoverStreak = async (dateStr: string) => {
    setStreakBusyDate(dateStr);
    const res = await recoverStreakInDb(dateStr);
    setStreakBusyDate(null);
    if (res.ok) {
      toast.success(`Streak Shield activated for ${dateStr}`);
      void loadUserAndOverview();
    } else {
      const msg =
        res.reason === "risk_breach_prevents_recovery"
          ? "Recovery blocked due to a Risk Guard breach on that day."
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
        title: "Pre-Market Plan",
        xp: rewards?.PRE_MARKET_PLAN ?? 20,
        completed: done.has("PRE_MARKET_PLAN"),
        desc: "Bias, focus pairs, max trades & risk checklist.",
        actionLabel: done.has("PRE_MARKET_PLAN") ? "Review" : "Start",
        onAction: () => setIsPreMarketOpen(true),
      },
      {
        id: "daily_journal",
        title: "Daily Journal",
        xp: rewards?.DAILY_JOURNAL ?? 15,
        completed: done.has("DAILY_JOURNAL"),
        desc: "Log session conditions, mindset & notes.",
        actionLabel: done.has("DAILY_JOURNAL") ? "Edit" : "Write",
        onAction: () => setIsDailyJournalOpen(true),
      },
      {
        id: "post_market",
        title: "Post-Market Review",
        xp: rewards?.POST_MARKET_REVIEW ?? 20,
        completed: done.has("POST_MARKET_REVIEW"),
        desc: "Capture wins, leaks & key lesson after close.",
        actionLabel: done.has("POST_MARKET_REVIEW") ? "View" : "Review",
        onAction: () => setIsDailyJournalOpen(true),
      },
      {
        id: "ai_reflection",
        title: "AI Coach Reflection",
        xp: rewards?.AI_COACH_REFLECTION ?? 10,
        completed: done.has("AI_COACH_REFLECTION"),
        desc: "Review score drivers & execution habits.",
        actionLabel: done.has("AI_COACH_REFLECTION") ? "Open" : "Ask AI",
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
        title: `Weekly Review (${getIsoWeekKey(todayStr)})`,
        xp: rewards?.WEEKLY_REVIEW ?? 50,
        completed: done.has("WEEKLY_REVIEW"),
        desc: "Audit weekly wins, leaks & next-week rule.",
        actionLabel: done.has("WEEKLY_REVIEW") ? "View" : "Submit",
        onAction: () => setIsWeeklyReviewOpen(true),
      },
      {
        id: "risk_protection",
        title: "Follow Planned Risk",
        xp: rewards?.FOLLOW_PLANNED_RISK ?? 15,
        completed: hasSafeRiskToday && (breachLogs || []).length === 0,
        desc: "Auto-verified via Stop-Loss & Risk Guard.",
        actionLabel: "Guard",
        onAction: () => navigate("/risk-guard"),
      },
    ];
  }, [overview, recentTrades, breachLogs, navigate]);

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
              net: item.net,
              note: item.note,
            } as WeeklyDayRecord;
          })
          .filter(Boolean) as WeeklyDayRecord[];

        return {
          id: `w-${idx}`,
          rangeLabel: `${weekDates[0].slice(5)} – ${weekDates[6].slice(5)}`,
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
  const unlockedBadgesCount = overview?.achievements.filter((a) => a.unlocked).length ?? 0;
  const streakTarget = streaks?.nextMilestone.days || 7;
  const currentStreakDays = streaks?.disciplineCurrent ?? 0;
  const slPillarScore = discipline?.pillars.stopLoss.score;

  return (
    <DashboardLayout breadcrumbs={[{ label: "Rewards" }]} noScroll={true} noPadding={true}>
      <div className="flex-1 h-full min-h-0 bg-[#F7F8FA] dark:bg-[#141416] flex flex-col overflow-hidden font-sans transition-colors">
        {/* ── Pinned Clean Header (Matches Dashboard & Journal) ── */}
        <header className="shrink-0 bg-[#F7F8FA]/95 dark:bg-[#141416]/95 backdrop-blur-md z-20 border-b border-slate-200/70 dark:border-white/[0.07]">
          <div className="w-full max-w-[1440px] mx-auto px-3.5 sm:px-6 py-3 sm:py-3.5 flex items-center justify-between gap-2.5">
            <h1 className="text-[19px] sm:text-[21px] font-bold text-slate-900 dark:text-white tracking-tight leading-none">
              Rewards
            </h1>
          </div>
        </header>

        {/* ── Scrollable Body Area ── */}
        <div className="flex-1 min-h-0 overflow-y-auto px-3.5 sm:px-6 pt-3.5 pb-12 scroll-smooth">
          <div className="w-full max-w-[1440px] mx-auto">
            {/* =================================================================
                HERO HORIZONTAL ROW (12-COL) — IDENTITY/XP BAR + STREAK CARD
                ================================================================= */}
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-3.5 sm:gap-4 mb-4 sm:mb-5">
              {/* Card A: Identity, Level & Horizontal XP Progress Bar (7 cols) */}
              <div className={`lg:col-span-7 ${CARD_BASE} px-3.5 py-2.5 sm:px-4 sm:py-3 flex flex-col justify-between gap-2.5`}>
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                  <div className="flex items-center gap-3 sm:gap-3.5 min-w-0">
                    <div className="relative shrink-0">
                      <div className="w-[50px] h-[50px] sm:w-[54px] sm:h-[54px] rounded-2xl p-[2px] bg-slate-100 dark:bg-white/[0.04] border-2 border-[#006DFE]/40 shadow-2xs">
                        {userAvatarUrl ? (
                          <img
                            src={userAvatarUrl}
                            alt={userName}
                            className="w-full h-full rounded-[14px] object-cover"
                            onError={() => setUserAvatarUrl("")}
                          />
                        ) : (
                          <div className="w-full h-full rounded-[14px] bg-slate-900 flex items-center justify-center text-white text-base font-black tracking-wider">
                            {userInitials}
                          </div>
                        )}
                      </div>
                      {isVerified && (
                        <div
                          className="absolute -bottom-1 -right-1 w-4 h-4 rounded-full bg-[#006DFE] border-2 border-white dark:border-[#17171A] flex items-center justify-center text-[9px] text-white font-bold"
                          title="Verified Trader"
                        >
                          ✓
                        </div>
                      )}
                    </div>

                    <div className="min-w-0">
                      <div className="flex items-center gap-1.5 flex-wrap">
                        <h2 className="text-[17px] sm:text-[18px] font-black text-slate-900 dark:text-white tracking-tight leading-tight truncate">
                          {userName}
                        </h2>
                        <span className="px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold bg-blue-50 dark:bg-blue-500/10 text-[#006DFE] dark:text-blue-400 border border-blue-200/80 dark:border-blue-500/30 leading-none">
                          Lv {levelInfo?.level ?? 1} · {levelInfo?.name ?? "Beginner"}
                        </span>
                        <span className="px-1.5 py-0.5 rounded text-[9.5px] font-mono font-bold uppercase bg-slate-100 dark:bg-white/[0.06] text-slate-600 dark:text-neutral-300 border border-slate-200/80 dark:border-white/[0.08] leading-none">
                          {plan === "elite" ? "Elite" : plan === "pro" ? "Pro" : "Standard"}
                        </span>
                      </div>
                      <p className="text-[11px] font-medium text-slate-500 dark:text-neutral-400 mt-0.5 truncate">
                        Today: {overview?.dailyXpEarnedToday ?? 0} / {overview?.dailyXpCap ?? 250} XP ·{" "}
                        {isConnected ? "MT5 Synced" : "Journal Mode"}
                      </p>
                    </div>
                  </div>

                  {/* 2 Consistent Chips: TOTAL XP & LEAGUE RANK */}
                  <div className="flex items-center gap-2 shrink-0">
                    <div className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] text-center min-w-[88px]">
                      <div className="text-[9px] font-mono font-bold uppercase text-slate-500 dark:text-neutral-400 flex items-center justify-center gap-1">
                        <Star size={9.5} className="fill-[#006DFE] text-[#006DFE]" /> TOTAL XP
                      </div>
                      <div className="text-xs font-mono font-black text-slate-900 dark:text-white mt-0.5 tabular-nums">
                        <AnimatedNumber
                          value={overview?.totalXp ?? 0}
                          duration={750}
                          format={(v) => `${Math.round(v).toLocaleString()} XP`}
                        />
                      </div>
                    </div>

                    <div className="px-3 py-1.5 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/80 dark:border-white/[0.08] text-center min-w-[88px]">
                      <div className="text-[9px] font-mono font-bold uppercase text-slate-500 dark:text-neutral-400">
                        LEAGUE
                      </div>
                      <div className="text-xs font-mono font-bold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                        {leaderboardData?.my_rank?.rank
                          ? `#${leaderboardData.my_rank.rank}`
                          : overview?.leaderboardOptIn
                          ? "Pending"
                          : "Private"}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom Row: Sleek Horizontal XP Progress Bar */}
                <div className="pt-2 border-t border-slate-100 dark:border-white/[0.06] flex flex-col gap-1.5">
                  <div className="flex items-center justify-between text-[11px]">
                    <div className="flex items-center gap-1.5 truncate">
                      <span className="font-bold text-slate-900 dark:text-white">
                        Level {levelInfo?.level ?? 1}
                      </span>
                      <span className="text-slate-300 dark:text-neutral-600">·</span>
                      <span className="font-medium text-slate-500 dark:text-neutral-400 truncate">
                        {levelInfo?.nextLevelName
                          ? `${levelInfo.xpNeeded.toLocaleString()} XP to ${levelInfo.nextLevelName}`
                          : "Max Level Achieved"}
                      </span>
                    </div>
                    <div className="text-xs font-mono font-bold text-slate-700 dark:text-neutral-300 tabular-nums shrink-0">
                      {(overview?.totalXp ?? 0).toLocaleString()} /{" "}
                      {(levelInfo?.nextXp ?? 500).toLocaleString()} XP
                    </div>
                  </div>
                  <div className="h-1.5 w-full bg-slate-100 dark:bg-white/[0.06] rounded-full overflow-hidden">
                    <motion.div
                      initial={{ width: 0 }}
                      animate={{ width: `${levelInfo?.progressPct ?? 0}%` }}
                      transition={{ duration: 0.85, ease: REWARDS_EXPO_OUT }}
                      className="h-full bg-[#006DFE] rounded-full"
                    />
                  </div>
                </div>
              </div>

              {/* Card B: Trading Streak & Milestone Ring (5 cols - Balanced Height) */}
              <div className={`lg:col-span-5 ${CARD_BASE} px-3.5 py-2.5 sm:px-4 sm:py-3 flex flex-col justify-between gap-2`}>
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-semibold text-slate-500 dark:text-neutral-400">
                    Discipline Streak · Best {streaks?.disciplineBest ?? 0}d
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold border ${
                      currentStreakDays > 0
                        ? "bg-blue-50 dark:bg-blue-500/10 text-[#006DFE] dark:text-blue-400 border-blue-200/60 dark:border-blue-500/20"
                        : "bg-slate-100 dark:bg-white/[0.04] text-slate-500 dark:text-neutral-400 border-slate-200/60 dark:border-white/[0.08]"
                    }`}
                  >
                    <Flame size={11} className="text-[#006DFE] shrink-0" />
                    <span>{currentStreakDays > 0 ? "Active" : "Ready"}</span>
                  </span>
                </div>

                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-xl sm:text-[22px] font-black tracking-tight text-slate-900 dark:text-white tabular-nums leading-tight">
                      <AnimatedNumber value={currentStreakDays} duration={700} /> Days
                    </div>
                    <div className="text-[10.5px] font-semibold text-slate-500 dark:text-neutral-400 mt-0.5">
                      Next: {streaks?.nextMilestone.title ?? "Starter"} ({streakTarget}d) ·{" "}
                      Journal {streaks?.journalCurrent ?? 0}d · Risk {streaks?.riskCurrent ?? 0}d
                    </div>
                  </div>

                  <div className="relative w-9 h-9 flex items-center justify-center shrink-0">
                    <svg className="w-full h-full transform -rotate-90" viewBox="0 0 36 36">
                      <path
                        className="text-slate-100 dark:text-white/10"
                        strokeWidth="3.5"
                        stroke="currentColor"
                        fill="none"
                        d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      />
                      <path
                        className="text-[#006DFE]"
                        strokeWidth="3.5"
                        strokeDasharray={`${Math.min(100, (currentStreakDays / streakTarget) * 100)}, 100`}
                        strokeLinecap="round"
                        stroke="currentColor"
                        fill="none"
                        d="M18 2.0845 a 15.9155 15.9155 0 0 1 0 31.831 a 15.9155 15.9155 0 0 1 0 -31.831"
                      />
                    </svg>
                    <span className="absolute text-[9px] font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                      {currentStreakDays}/{streakTarget}
                    </span>
                  </div>
                </div>

                {/* Segmented 7-Block Progress Bar */}
                <div className="grid grid-cols-7 gap-1 pt-1.5 border-t border-slate-100 dark:border-white/[0.06]">
                  {[1, 2, 3, 4, 5, 6, 7].map((b) => {
                    const filled =
                      currentStreakDays > 0
                        ? currentStreakDays % 7 === 0
                          ? 7
                          : currentStreakDays % 7
                        : 0;
                    return (
                      <div
                        key={b}
                        className={`h-1.5 rounded-full ${
                          b <= filled ? "bg-[#006DFE]" : "bg-slate-200 dark:bg-white/10"
                        }`}
                      />
                    );
                  })}
                </div>
              </div>
            </div>

            {/* =================================================================
                OPEN 2-GRAPH ANALYTICS BAND (UNBOXED — GAUGE + DISCIPLINE CURVE)
                ================================================================= */}
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-7 pt-5 pb-1 border-t border-slate-200/75 dark:border-white/[0.08] items-stretch mb-5 sm:mb-6">
              {/* LEFT (4/12): Discipline Rating Semicircle Gauge */}
              <div className="lg:col-span-4 flex flex-col justify-between h-full px-0.5 pt-0.5 pb-1 select-none">
                <div className="flex items-start justify-between gap-2 mb-2 min-h-[42px]">
                  <div>
                    <h3 className="text-[13.5px] font-semibold text-slate-900 dark:text-white tracking-tight leading-tight flex items-center gap-1.5">
                      <ShieldCheck size={14} className="text-[#006DFE] shrink-0" />
                      <span>Discipline Rating</span>
                    </h3>
                    <p className="text-[11px] text-slate-400 dark:text-neutral-500 mt-1 flex items-center gap-1.5">
                      <span
                        className={`w-1.5 h-1.5 rounded-full ${
                          discipline && discipline.eligibleSessions > 0
                            ? "bg-emerald-500"
                            : "bg-slate-400"
                        }`}
                      />
                      <span>
                        {discipline?.confidenceLevel === "INSUFFICIENT"
                          ? `Sample Guard (${discipline.eligibleSessions}/3 sessions)`
                          : `${discipline?.eligibleSessions ?? 0} Verified Sessions · 30D`}
                      </span>
                    </p>
                  </div>

                  <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-bold bg-blue-50 dark:bg-blue-500/10 text-[#006DFE] dark:text-blue-400 border border-blue-200/60 dark:border-blue-500/20 shrink-0">
                    ●{" "}
                    {discipline && discipline.eligibleSessions > 0
                      ? discipline.overallScore >= 90
                        ? "GRADE A+"
                        : discipline.overallScore >= 75
                        ? "GRADE A"
                        : "GRADE B"
                      : "Pending"}
                  </span>
                </div>

                <div className="relative flex flex-col items-center justify-center min-h-[225px] h-[225px] w-full flex-1">
                  <div className="mx-auto w-full max-w-[265px]">
                    <Gauge
                      ariaLabel="Discipline Rating Gauge"
                      centerValue={
                        discipline && discipline.eligibleSessions > 0
                          ? `${discipline.overallScore}%`
                          : "--"
                      }
                      defaultLabel="Discipline Score"
                      endAngle={360}
                      notchCornerRadius={3}
                      startAngle={180}
                      suffix="%"
                      useGradient
                      value={discipline && discipline.eligibleSessions > 0 ? discipline.overallScore : 0}
                    />
                  </div>
                </div>

                <div className="mt-2 pt-2.5 border-t border-slate-100 dark:border-white/[0.06] flex items-center justify-between text-[11px] font-semibold">
                  <span className="inline-flex items-center gap-1 text-emerald-600 dark:text-emerald-400">
                    <ShieldCheck size={13} className="text-emerald-500" />
                    <span>
                      Stop Loss: {slPillarScore !== null && slPillarScore !== undefined ? `${slPillarScore}% Verified` : "--"}
                    </span>
                  </span>
                  <span className="text-slate-400 dark:text-neutral-500 font-medium">
                    {breachLogs?.length || 0} Breaches
                  </span>
                </div>
              </div>

              {/* RIGHT (8/12): Discipline Score Curve AreaChart */}
              <div className="lg:col-span-8 flex flex-col justify-between h-full pt-5 lg:pt-0 border-t lg:border-t-0 lg:border-l border-slate-200/75 dark:border-white/[0.08] lg:pl-7 select-none">
                <div className="flex items-start justify-between gap-2 pb-2 min-h-[42px]">
                  <div>
                    <h3 className="text-[13.5px] font-semibold text-slate-900 dark:text-white tracking-tight leading-tight flex items-center gap-1.5">
                      <TrendingUp size={14} style={{ color: accentHex }} className="shrink-0" />
                      <span>Discipline Score Curve</span>
                    </h3>
                    <p className="text-[11px] text-slate-400 dark:text-neutral-500 mt-1 truncate max-w-[480px]">
                      {discipline?.explanation ||
                        "Rolling 30-day score across Risk, Stop-Loss, Plan, Emotion & Consistency"}
                    </p>
                  </div>

                  <div className="inline-flex items-center p-0.5 rounded-[10px] bg-slate-200/70 dark:bg-white/[0.07] shrink-0">
                    {(["7D", "30D"] as const).map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => setActiveRange(r)}
                        className={`px-2.5 py-1 text-[11px] font-bold rounded-[8px] transition-all cursor-pointer ${
                          activeRange === r
                            ? "bg-white dark:bg-[#26262B] text-slate-900 dark:text-white shadow-[0_1px_4px_rgba(15,23,42,0.09)]"
                            : "text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white"
                        }`}
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Headline Metric Row */}
                <div className="flex items-baseline gap-2.5 mb-2">
                  <span className="text-2xl font-black tracking-tight text-slate-900 dark:text-white tabular-nums leading-tight">
                    {discipline && discipline.eligibleSessions > 0
                      ? `${discipline.overallScore} / 100`
                      : "-- / 100"}
                  </span>
                  {discipline && discipline.scoreDelta7d !== 0 && (
                    <span
                      className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10.5px] font-bold border ${
                        discipline.scoreDelta7d > 0
                          ? `${tradingTheme.profitBg} ${tradingTheme.profitText} ${tradingTheme.profitBorder}`
                          : "bg-rose-50 dark:bg-rose-500/10 text-rose-600 dark:text-rose-400 border-rose-200 dark:border-rose-500/20"
                      }`}
                    >
                      <TrendingUp size={11} />
                      <span>
                        {discipline.scoreDelta7d > 0 ? "+" : ""}
                        {discipline.scoreDelta7d} pts vs 7d
                      </span>
                    </span>
                  )}
                </div>

                <div className="w-full flex-1 flex flex-col justify-center min-h-[200px] h-[200px] outline-none">
                  {scoreChartData.length === 0 ? (
                    <div className="h-full rounded-2xl border border-dashed border-slate-200 dark:border-white/10 flex items-center justify-center text-xs text-slate-400">
                      Record sessions, pre-market plans, or daily journals to populate your curve.
                    </div>
                  ) : (
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={scoreChartData} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                        <defs>
                          <linearGradient id="tfDisciplineGrad" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor={accentHex} stopOpacity={0.45} />
                            <stop offset="100%" stopColor={accentHex} stopOpacity={0.02} />
                          </linearGradient>
                        </defs>
                        <CartesianGrid
                          vertical={false}
                          stroke={isDark ? "rgba(255,255,255,0.06)" : "rgba(148,163,184,0.16)"}
                          strokeDasharray="3 3"
                        />
                        <XAxis
                          dataKey="label"
                          axisLine={false}
                          tickLine={false}
                          tick={{ fill: isDark ? "#71717A" : "#94A3B8", fontSize: 11, fontWeight: 500 }}
                          dy={8}
                        />
                        <YAxis
                          domain={[0, 100]}
                          ticks={[0, 25, 50, 75, 100]}
                          axisLine={false}
                          tickLine={false}
                          width={40}
                          tick={{
                            fill: isDark ? "#71717A" : "#94A3B8",
                            fontSize: 11,
                            fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
                          }}
                          tickFormatter={(v) => `${v}%`}
                        />
                        <Tooltip
                          formatter={(val: any) => [`${val}/100`, "Discipline"]}
                          labelFormatter={(lbl) => `Date: ${lbl}`}
                        />
                        <Area
                          type="monotone"
                          dataKey="score"
                          stroke={accentHex}
                          strokeWidth={2.4}
                          strokeLinecap="round"
                          fill="url(#tfDisciplineGrad)"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  )}
                </div>

                <div className="mt-2 pt-2.5 border-t border-slate-100 dark:border-white/[0.06] flex items-center justify-between gap-2 text-xs text-slate-500 dark:text-neutral-400">
                  <span className="flex items-center gap-1.5">
                    <span className={`w-1.5 h-1.5 rounded-full ${discipline && discipline.eligibleSessions > 0 ? "bg-emerald-500" : "bg-slate-400"}`} />
                    <span>Confidence: {discipline?.confidenceLevel ?? "LOW"}</span>
                  </span>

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
                    className="tactile-white-pill h-7 px-3 rounded-full text-[11px] font-semibold inline-flex items-center gap-1.5 text-slate-700 dark:text-neutral-200 cursor-pointer"
                  >
                    <Brain size={12} className="text-[#006DFE]" />
                    <span>Ask AI Coach</span>
                  </button>
                </div>
              </div>
            </div>

            {/* =================================================================
                CENTERED TACTILE NAVIGATION PILLS (MATCHING HOME & REWARDS)
                ================================================================= */}
            <div className="flex flex-wrap justify-center items-center gap-2 sm:gap-2.5 my-5 sm:my-6">
              {[
                {
                  id: "discipline" as const,
                  label: "Discipline & Missions",
                  icon: <ClipboardList size={14} className="text-[#006DFE]" />,
                  badge: `${missions.filter((m) => m.completed).length}/${missions.length}`,
                },
                {
                  id: "streaks" as const,
                  label: "Streaks & Calendar",
                  icon: <Flame size={14} className="text-orange-500" />,
                  badge: currentStreakDays > 0 ? `${currentStreakDays}d` : undefined,
                },
                {
                  id: "league" as const,
                  label: "Discipline League",
                  icon: <Crown size={14} className="text-amber-500" />,
                  badge: leaderboardData?.my_rank?.rank ? `#${leaderboardData.my_rank.rank}` : undefined,
                },
                {
                  id: "badges" as const,
                  label: "Achievements",
                  icon: <Trophy size={14} className="text-amber-500" />,
                  badge: `${unlockedBadgesCount}/9`,
                },
                {
                  id: "history" as const,
                  label: "XP Ledger",
                  icon: <History size={14} className="text-[#006DFE]" />,
                  badge: `Lv ${levelInfo?.level ?? 1}`,
                },
              ].map((tab) => {
                const isActive = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setActiveTab(tab.id)}
                    className={`inline-flex items-center gap-2 h-9 sm:h-[38px] px-3.5 sm:px-4 rounded-full text-xs sm:text-[13px] font-bold select-none cursor-pointer transition-all active:scale-95 ${
                      isActive
                        ? "tactile-black-pill"
                        : "tactile-white-pill text-slate-700 dark:text-neutral-200"
                    }`}
                  >
                    <span>{tab.icon}</span>
                    <span>{tab.label}</span>
                    {tab.badge && (
                      <span
                        className={`px-1.5 py-0.5 rounded-full text-[10px] font-mono font-bold leading-none ${
                          isActive
                            ? "bg-white/20 text-white"
                            : "bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-neutral-300"
                        }`}
                      >
                        {tab.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {/* =================================================================
                TAB 1: DISCIPLINE & MISSIONS + 5 SCORE PILLARS + CONSISTENCY LOG
                ================================================================= */}
            {activeTab === "discipline" && (
              <div className="space-y-4 sm:space-y-5">
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                  {/* Left (7 cols): Today's 6 Missions in Symmetric 2x3 Grid */}
                  <section className={`lg:col-span-7 ${CARD_BASE} p-4 sm:p-5 flex flex-col justify-between gap-3.5`}>
                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/[0.06] pb-3 gap-2">
                      <div>
                        <h3 className="text-[14px] font-bold text-slate-900 dark:text-white tracking-tight">
                          Today&apos;s Missions
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                          Verified once per cycle — duplicate submissions never grant double XP.
                        </p>
                      </div>
                      <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-mono font-bold bg-blue-50 dark:bg-blue-500/10 text-[#006DFE] border border-blue-200/70 dark:border-blue-500/20 shrink-0">
                        {missions.filter((m) => m.completed).length}/{missions.length} Done
                      </span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 flex-1">
                      {missions.map((m) => (
                        <div
                          key={m.id}
                          className={`${INNER_BOX} p-3 flex flex-col justify-between gap-2.5 ${
                            m.completed ? "border-emerald-200/80 dark:border-emerald-500/25" : ""
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="min-w-0">
                              <div className="flex items-center gap-1.5">
                                {m.completed ? (
                                  <CheckCircle2 size={14} className="text-emerald-500 shrink-0" />
                                ) : (
                                  <Clock size={14} className="text-[#006DFE] shrink-0" />
                                )}
                                <span className="text-xs font-bold text-slate-900 dark:text-white truncate">
                                  {m.title}
                                </span>
                              </div>
                              <p className="text-[11px] text-slate-500 dark:text-neutral-400 mt-1 leading-snug">
                                {m.desc}
                              </p>
                            </div>
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-blue-50 dark:bg-blue-500/10 text-[#006DFE] shrink-0">
                              +{m.xp}
                            </span>
                          </div>

                          <div className="flex items-center justify-between pt-2 border-t border-slate-200/60 dark:border-white/[0.05]">
                            <span
                              className={`text-[10px] font-bold ${
                                m.completed ? "text-emerald-600 dark:text-emerald-400" : "text-slate-400"
                              }`}
                            >
                              {m.completed ? "Synced" : "Pending"}
                            </span>

                            <button
                              type="button"
                              onClick={m.onAction}
                              className="tactile-white-pill h-7 px-3 rounded-full text-[11px] font-semibold inline-flex items-center gap-1 text-slate-700 dark:text-neutral-200 cursor-pointer"
                            >
                              <span>{m.actionLabel}</span>
                              <ArrowRight size={10} />
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </section>

                  {/* Right (5 cols): 5 Weighted Discipline Pillars + Actionable Next Step */}
                  <section className={`lg:col-span-5 ${CARD_BASE} p-4 sm:p-5 flex flex-col justify-between gap-3.5`}>
                    <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/[0.06] pb-3 gap-2">
                      <div>
                        <h3 className="text-[14px] font-bold text-slate-900 dark:text-white tracking-tight">
                          Score Weight Breakdown
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                          Unavailable optional data is excluded, not penalized.
                        </p>
                      </div>
                    </div>

                    <div className="space-y-2.5 flex-1">
                      {discipline &&
                        Object.values(discipline.pillars).map((pillar) => (
                          <div key={pillar.key} className={`${INNER_BOX} p-2.5 space-y-1`}>
                            <div className="flex items-center justify-between text-xs">
                              <span className="font-bold text-slate-800 dark:text-neutral-100">
                                {pillar.label}{" "}
                                <span className="text-[10px] font-mono font-normal text-slate-400">
                                  ({pillar.weight}%)
                                </span>
                              </span>
                              <span className="font-mono font-bold text-slate-900 dark:text-white">
                                {pillar.score !== null ? `${pillar.score}/100` : "--"}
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
                                    : "bg-[#006DFE]"
                                }`}
                              />
                            </div>
                            <p className="text-[10.5px] text-slate-500 dark:text-neutral-400 truncate">
                              {pillar.summary}
                            </p>
                          </div>
                        ))}
                    </div>

                    {(discipline?.recommendations.length || 0) > 0 && (
                      <div className={`${INNER_BOX} p-3 space-y-1`}>
                        <div className="text-[11px] font-bold text-[#006DFE] flex items-center gap-1.5">
                          <Sparkles size={12} />
                          <span>Top Focus Next</span>
                        </div>
                        <p className="text-[11px] text-slate-600 dark:text-neutral-300 leading-snug">
                          {discipline!.recommendations[0]}
                        </p>
                      </div>
                    )}
                  </section>
                </div>

                {/* Section 8: Clean Weekly Consistency Log */}
                <section className={`${CARD_BASE} p-4 sm:p-5 space-y-3`}>
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/[0.06] pb-3 gap-2">
                    <div className="flex items-center gap-2 min-w-0">
                      <div className="w-6 h-6 rounded-lg bg-blue-50 dark:bg-blue-500/10 text-[#006DFE] flex items-center justify-center shrink-0">
                        <CalendarIcon size={13} />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-[14px] font-bold text-slate-900 dark:text-white truncate">
                          Weekly Consistency Log
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-neutral-400 truncate">
                          Session compliance history ({currentMonthLabel})
                        </p>
                      </div>
                    </div>

                    <div className="inline-flex items-center gap-0.5 bg-slate-200/70 dark:bg-white/[0.07] p-0.5 rounded-[10px] shrink-0">
                      <button
                        type="button"
                        onClick={() => setConsistencyViewMode("calendar")}
                        className={`px-2.5 py-1 rounded-[8px] text-[11px] font-bold cursor-pointer flex items-center gap-1 transition-all ${
                          consistencyViewMode === "calendar"
                            ? "bg-white dark:bg-[#26262B] text-slate-900 dark:text-white shadow-[0_1px_4px_rgba(15,23,42,0.09)]"
                            : "text-slate-500 dark:text-neutral-400"
                        }`}
                      >
                        <CalendarIcon size={11} />
                        <span>Calendar</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setConsistencyViewMode("list")}
                        className={`px-2.5 py-1 rounded-[8px] text-[11px] font-bold cursor-pointer flex items-center gap-1 transition-all ${
                          consistencyViewMode === "list"
                            ? "bg-white dark:bg-[#26262B] text-slate-900 dark:text-white shadow-[0_1px_4px_rgba(15,23,42,0.09)]"
                            : "text-slate-500 dark:text-neutral-400"
                        }`}
                      >
                        <ListIcon size={11} />
                        <span>List</span>
                      </button>
                    </div>
                  </div>

                  {consistencyViewMode === "calendar" ? (
                    <div className="space-y-2.5">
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
                                  className={`p-2 rounded-xl border text-left h-[50px] flex flex-col justify-between transition-all cursor-pointer ${
                                    hasScore
                                      ? day.score! >= 95
                                        ? "bg-emerald-50/80 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30"
                                        : "bg-blue-50/80 dark:bg-blue-500/10 border-blue-200 dark:border-blue-500/30"
                                      : `${INNER_BOX}`
                                  } ${isSelected ? "ring-2 ring-[#006DFE]" : ""}`}
                                >
                                  <div className="flex items-center justify-between text-[10px] font-mono font-bold text-slate-600 dark:text-neutral-300 leading-none">
                                    <span>{String(day.dayNum).padStart(2, "0")}</span>
                                    {day.isToday && <span className="w-1.5 h-1.5 rounded-full bg-[#006DFE]" />}
                                  </div>
                                  <div className="flex items-end justify-between leading-none">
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
                        <div className={`${INNER_BOX} px-3.5 py-2 text-xs flex items-center justify-between gap-2`}>
                          <span>
                            <strong className="text-slate-900 dark:text-white">
                              {selectedCalDay.formattedDate}:
                            </strong>{" "}
                            <span className="text-slate-500 dark:text-neutral-400">
                              {selectedCalDay.note} · Net {selectedCalDay.net}
                            </span>
                          </span>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="space-y-2.5">
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          disabled={selectedWeekIndex >= weeklyHistory.length - 1}
                          onClick={() =>
                            setSelectedWeekIndex((i) => Math.min(weeklyHistory.length - 1, i + 1))
                          }
                          className="tactile-white-pill w-7 h-7 rounded-full flex items-center justify-center disabled:opacity-30 cursor-pointer"
                        >
                          <ChevronLeft size={13} />
                        </button>
                        <span className="text-xs font-semibold text-slate-700 dark:text-neutral-200 px-1">
                          {currentWeekData.rangeLabel}
                        </span>
                        <button
                          type="button"
                          disabled={selectedWeekIndex <= 0}
                          onClick={() => setSelectedWeekIndex((i) => Math.max(0, i - 1))}
                          className="tactile-white-pill w-7 h-7 rounded-full flex items-center justify-center disabled:opacity-30 cursor-pointer"
                        >
                          <ChevronRight size={13} />
                        </button>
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
                                    { label: "Score", value: `${d.score}/100` },
                                  ],
                                })
                              }
                              className={`${INNER_BOX} w-full px-3 py-2 flex items-center justify-between text-xs hover:border-[#006DFE]/40 cursor-pointer transition-all`}
                            >
                              <span className="font-bold text-slate-900 dark:text-white">{d.day}</span>
                              <div className="flex items-center gap-3 font-mono">
                                <span className="text-slate-500">{d.trades}</span>
                                <span className="font-bold text-slate-900 dark:text-white">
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
              </div>
            )}

            {/* TAB 2: STREAKS & CALENDAR */}
            {activeTab === "streaks" && streaks && (
              <StreakCalendarSection
                streaks={streaks}
                onToggleRestDay={handleToggleRestDay}
                onRecoverStreak={handleRecoverStreak}
                busyDate={streakBusyDate}
                cardClass={CARD_BASE}
              />
            )}

            {/* TAB 3: DISCIPLINE LEAGUE */}
            {activeTab === "league" && (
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

            {/* TAB 4: ACHIEVEMENTS */}
            {activeTab === "badges" && overview && (
              <AchievementsGallerySection
                achievements={overview.achievements}
                cardClass={CARD_BASE}
              />
            )}

            {/* TAB 5: XP LEDGER & 8-LEVEL ROADMAP */}
            {activeTab === "history" && (
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
                <section className={`lg:col-span-7 ${CARD_BASE} p-4 sm:p-5 space-y-3`}>
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/[0.06] pb-3">
                    <h3 className="text-[14px] font-bold text-slate-900 dark:text-white">
                      Verified XP Ledger
                    </h3>
                    <span className="text-[11px] font-mono text-slate-400">
                      {overview?.recentTransactions.length ?? 0} events
                    </span>
                  </div>
                  {!overview?.recentTransactions.length ? (
                    <div className="py-8 text-center text-xs text-slate-400">
                      Complete missions above to record verified XP transactions.
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                      {overview.recentTransactions.map((tx) => (
                        <div key={tx.id} className="py-2.5 flex items-center justify-between gap-2 text-xs">
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-800 dark:text-neutral-100 truncate">
                              {tx.description || tx.activity_type}
                            </div>
                            <div className="text-[10.5px] text-slate-400 font-mono">
                              {tx.activity_type} · {new Date(tx.created_at).toLocaleString()}
                            </div>
                          </div>
                          <span className="px-2.5 py-0.5 rounded-full font-mono font-bold bg-blue-50 dark:bg-blue-500/10 text-[#006DFE] shrink-0">
                            +{tx.xp_amount} XP
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>

                <section className={`lg:col-span-5 ${CARD_BASE} p-4 sm:p-5 space-y-3`}>
                  <div className="flex items-center justify-between border-b border-slate-100 dark:border-white/[0.06] pb-3">
                    <h3 className="text-[14px] font-bold text-slate-900 dark:text-white">
                      Level Roadmap
                    </h3>
                    <span className="text-[11px] font-mono font-bold text-[#006DFE]">
                      {(overview?.totalXp ?? 0).toLocaleString()} XP
                    </span>
                  </div>
                  <div className="space-y-2">
                    {GAMIFICATION_LEVELS.map((lvl) => {
                      const current = levelInfo?.level === lvl.level;
                      const unlocked = (overview?.totalXp ?? 0) >= lvl.minXp;
                      return (
                        <div
                          key={lvl.level}
                          className={`${INNER_BOX} px-3 py-2 flex items-center justify-between text-xs ${
                            current ? "border-[#006DFE] ring-1 ring-[#006DFE]/25" : ""
                          }`}
                        >
                          <div className="flex items-center gap-2">
                            <span
                              className={`w-6 h-6 rounded-full text-[11px] font-mono font-bold flex items-center justify-center ${
                                unlocked
                                  ? "bg-[#006DFE] text-white"
                                  : "bg-slate-200 dark:bg-white/10 text-slate-500"
                              }`}
                            >
                              {lvl.level}
                            </span>
                            <span className="font-bold text-slate-900 dark:text-white">
                              {lvl.name}
                            </span>
                          </div>
                          <span className="font-mono text-[11px] text-slate-500 dark:text-neutral-400">
                            {lvl.minXp.toLocaleString()} XP
                          </span>
                        </div>
                      );
                    })}
                  </div>
                </section>
              </div>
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
                  <div key={s.label} className={`${INNER_BOX} p-2.5`}>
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
