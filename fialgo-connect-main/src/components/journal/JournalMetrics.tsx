import { useState, useEffect, useRef } from "react";
import { motion } from "framer-motion";
import { Check, GripVertical, Percent, RefreshCw } from "lucide-react";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import {
  ChevronDown as IconlyChevronDown,
  Show as IconlyShow,
  Hide as IconlyHide,
  Category as IconlyCategory,
  InfoCircle as IconlyInfoCircle,
} from "react-iconly";
import { Tooltip, TooltipTrigger, TooltipContent } from "@/components/ui/tooltip";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  useSensor,
  useSensors,
  DragEndEvent,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  arrayMove,
  horizontalListSortingStrategy,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { useDashboardData } from "@/hooks/useDashboardData";
import { computeStreakStats, computeTradingMetrics } from "@/lib/tradingMetrics";
import {
  JournalDateRange,
  filterTradesByDateRange,
  computeRangeEndBalance,
} from "@/lib/dateRange";
import { syncMetaApiAccount } from "@/lib/metaapiSync";
import { Skeleton } from "@/components/ui/skeleton";
import { useJournalSettings, CURRENCIES, CurrencyCode } from "@/contexts/JournalSettingsContext";
import { usePlan } from "@/hooks/usePlan";
import { useTradingTheme } from "@/hooks/useTradingTheme";
import { useMarket } from "@/contexts/MarketContext";

const CARD_SURFACE =
  "bg-white dark:bg-[#17171A] rounded-[18px] border border-slate-200/70 dark:border-white/[0.07] shadow-[0_2px_10px_rgba(15,23,42,0.04),0_10px_26px_-10px_rgba(15,23,42,0.07)] dark:shadow-none";

function MetricTooltip({ content }: { content: string }) {
  return (
    <Tooltip delayDuration={150}>
      <TooltipTrigger asChild>
        <button
          type="button"
          className="cursor-help focus:outline-none flex items-center justify-center shrink-0"
        >
          <IconlyInfoCircle
            set="curved"
            primaryColor="currentColor"
            size={15}
            className="text-slate-400 dark:text-white/40 hover:text-slate-600 dark:hover:text-white/80 transition-colors shrink-0"
          />
        </button>
      </TooltipTrigger>
      <TooltipContent className="max-w-[220px] bg-slate-950 text-white dark:bg-white dark:text-slate-950 p-2.5 rounded-xl border border-white/10 dark:border-slate-200/50 shadow-xl text-[11px] font-medium leading-relaxed tracking-tight">
        {content}
      </TooltipContent>
    </Tooltip>
  );
}

const EXPO_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

// --- Donut/Gauge for Win Rate (TradiFive Blue + Slate + Rose) ---
function WinRateGauge({
  wins,
  even,
  losses,
  isDark,
  profitColor,
  tradingTheme,
}: {
  wins: number;
  even: number;
  losses: number;
  isDark?: boolean;
  profitColor?: string;
  tradingTheme?: any;
}) {
  const r = 24;
  const c = 2 * Math.PI * r;
  const total = wins + even + losses;
  const winArc = total > 0 ? (wins / total) * c : 0;
  const evenArc = total > 0 ? (even / total) * c : 0;
  const lossArc = total > 0 ? Math.max(0, c - winArc - evenArc) : 0;

  return (
    <div className="relative w-[52px] h-[52px] sm:w-[58px] sm:h-[58px] shrink-0">
      <svg viewBox="0 0 64 64" className="w-full h-full -rotate-90">
        <circle
          cx="32"
          cy="32"
          r={r}
          fill="none"
          strokeWidth="5.5"
          className="stroke-slate-100 dark:stroke-white/[0.08]"
        />
        {total > 0 && (
          <>
            <motion.circle
              cx="32"
              cy="32"
              r={r}
              fill="none"
              stroke={profitColor || "#10B981"}
              strokeWidth="5.5"
              strokeLinecap="round"
              initial={{ strokeDasharray: `0 ${c}`, strokeDashoffset: 0 }}
              animate={{ strokeDasharray: `${winArc} ${c - winArc}`, strokeDashoffset: 0 }}
              transition={{ duration: 1.0, delay: 0.1, ease: EXPO_OUT }}
            />
            {evenArc > 0 && (
              <motion.circle
                cx="32"
                cy="32"
                r={r}
                fill="none"
                stroke="#94A3B8"
                strokeWidth="5.5"
                initial={{ strokeDasharray: `0 ${c}`, strokeDashoffset: 0 }}
                animate={{
                  strokeDasharray: `${evenArc} ${c - evenArc}`,
                  strokeDashoffset: -winArc,
                }}
                transition={{ duration: 1.0, delay: 0.18, ease: EXPO_OUT }}
              />
            )}
            {lossArc > 0 && (
              <motion.circle
                cx="32"
                cy="32"
                r={r}
                fill="none"
                stroke="#E11D48"
                strokeWidth="5.5"
                initial={{ strokeDasharray: `0 ${c}`, strokeDashoffset: 0 }}
                animate={{
                  strokeDasharray: `${lossArc} ${c - lossArc}`,
                  strokeDashoffset: -(winArc + evenArc),
                }}
                transition={{ duration: 1.0, delay: 0.24, ease: EXPO_OUT }}
              />
            )}
          </>
        )}
      </svg>
      <div
        className="absolute inset-0 flex flex-col items-center justify-center leading-none"
        style={{ gap: "1px" }}
      >
        <span className={`text-[9px] font-bold tabular-nums ${tradingTheme ? tradingTheme.profitText : "text-emerald-600 dark:text-emerald-400"}`}>
          <AnimatedNumber value={wins} duration={850} delay={100} />
        </span>
        <span className="text-[7.5px] text-slate-400 font-semibold tabular-nums">
          <AnimatedNumber value={even} duration={850} delay={120} />
        </span>
        <span className="text-[8px] font-bold text-rose-500 tabular-nums">
          <AnimatedNumber value={losses} duration={850} delay={140} />
        </span>
      </div>
    </div>
  );
}

// --- Circular Gauge (Profit Factor) ---
function CircularGauge({
  value,
  max = 3,
  colorOverride,
  isInfinite = false,
}: {
  value: number;
  max?: number;
  colorOverride?: string;
  isInfinite?: boolean;
}) {
  const r = 22;
  const c = 2 * Math.PI * r;
  const pct = isInfinite ? 1 : Math.min(Math.max(value, 0) / max, 1);
  const color = colorOverride || (isInfinite || value >= 1 || value === 0 ? "#10B981" : "#E11D48");
  return (
    <div className="relative w-[48px] h-[48px] sm:w-[54px] sm:h-[54px] shrink-0">
      <svg viewBox="0 0 56 56" className="w-full h-full -rotate-90">
        <circle
          cx="28"
          cy="28"
          r={r}
          fill="none"
          strokeWidth="5"
          className="stroke-slate-100 dark:stroke-white/[0.08]"
        />
        {(value > 0 || isInfinite) && (
          <motion.circle
            cx="28"
            cy="28"
            r={r}
            fill="none"
            stroke={color}
            strokeWidth="5"
            strokeDasharray={c}
            strokeLinecap="round"
            initial={{ strokeDashoffset: c }}
            animate={{ strokeDashoffset: c * (1 - pct) }}
            transition={{ duration: 1.05, delay: 0.14, ease: EXPO_OUT }}
          />
        )}
      </svg>
      <div className="absolute inset-0 flex items-center justify-center">
        <span className="text-[9px] font-bold tabular-nums" style={{ color }}>
          {isInfinite ? (
            "∞"
          ) : (
            <AnimatedNumber
              value={value}
              duration={950}
              delay={140}
              format={(v) => (v >= 10 ? v.toFixed(1) : v.toFixed(2))}
            />
          )}
        </span>
      </div>
    </div>
  );
}

// --- Horizontal bar for avg win/loss ---
function WinLossBar({
  avgWin,
  avgLoss,
  profitColor,
  tradingTheme,
}: {
  avgWin: number;
  avgLoss: number;
  profitColor?: string;
  tradingTheme?: any;
}) {
  const { formatMoney, hideBalance, percentageOnly } = useJournalSettings();
  const total = avgWin + Math.abs(avgLoss);
  const winW = total > 0 ? (avgWin / total) * 100 : 50;
  const displayWin = total > 0 ? avgWin : 0;
  const displayLoss = total > 0 ? Math.abs(avgLoss) : 0;
  return (
    <div className="space-y-1.5 w-full max-w-[96px] sm:max-w-[116px] shrink-0">
      <div className="flex h-[6px] rounded-full overflow-hidden bg-slate-100 dark:bg-white/[0.08]">
        <motion.div
          className="rounded-l-full" style={{ backgroundColor: profitColor || "#10B981" }}
          initial={{ width: 0 }}
          animate={{ width: `${winW}%` }}
          transition={{ duration: 0.95, delay: 0.14, ease: EXPO_OUT }}
        />
        <motion.div
          className="rounded-r-full bg-rose-500"
          initial={{ width: 0 }}
          animate={{ width: `${100 - winW}%` }}
          transition={{ duration: 0.95, delay: 0.2, ease: EXPO_OUT }}
        />
      </div>
      <div className="flex justify-between gap-1 text-[9.5px] sm:text-[10px] font-semibold tabular-nums">
        <span
          className={`${tradingTheme ? tradingTheme.profitText : "text-emerald-600 dark:text-emerald-400"} transition-[filter,opacity] duration-200 ${
            hideBalance || percentageOnly ? "blur-[4px] select-none opacity-60" : ""
          }`}
        >
          <AnimatedNumber
            value={displayWin}
            duration={900}
            delay={140}
            format={(v) => formatMoney(v, { raw: true })}
          />
        </span>
        <span
          className={`text-rose-500 transition-[filter,opacity] duration-200 ${
            hideBalance || percentageOnly ? "blur-[4px] select-none opacity-60" : ""
          }`}
        >
          <AnimatedNumber
            value={displayLoss}
            duration={900}
            delay={180}
            format={(v) => `-${formatMoney(v, { raw: true }).replace("-", "")}`}
          />
        </span>
      </div>
    </div>
  );
}

// ── Sortable Wrapper ────────────────────────────────────────────────────────
function SortableMetric({
  id,
  isEditMode,
  children,
  className = "",
}: {
  id: string;
  isEditMode: boolean;
  children: React.ReactNode;
  className?: string;
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging } =
    useSortable({ id, disabled: !isEditMode });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.35 : 1,
    zIndex: isDragging ? 50 : undefined,
    cursor: isEditMode ? "grab" : "default",
  };

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`relative group h-full ${className}`}
      {...(isEditMode ? { ...attributes, ...listeners } : {})}
    >
      <div
        className={`min-h-[112px] sm:h-[118px] px-3.5 sm:px-4 py-3.5 flex flex-col justify-between transition-all duration-200 ${CARD_SURFACE} ${
          isEditMode
            ? "ring-2 ring-[#2563EB]/45 ring-offset-2 dark:ring-offset-[#141416] pointer-events-none"
            : "hover:-translate-y-[1px]"
        }`}
      >
        {isEditMode && (
          <div className="absolute -top-2.5 left-1/2 -translate-x-1/2 bg-white dark:bg-[#242428] text-slate-600 dark:text-neutral-300 p-1 rounded-lg shadow-md z-50 border border-slate-200/80 dark:border-white/10">
            <GripVertical size={13} strokeWidth={2.5} />
          </div>
        )}
        {children}
      </div>
    </div>
  );
}

export default function JournalMetrics({
  isEditMode = false,
  onEditToggle,
  hideToolbar = false,
  demoData,
  dateRange,
}: {
  isEditMode?: boolean;
  onEditToggle?: () => void;
  hideToolbar?: boolean;
  demoData?: {
    allTrades: any[];
    balance: number;
    totalProfit: number;
    winRate: number;
    drawdown: number;
    lastImportTime: string;
  } | null;
  dateRange?: JournalDateRange | null;
}) {
  const { activeMarket } = useMarket();
  const {
    totalProfit: rawTotalProfit,
    winRate: rawWinRate,
    recentTrades: rawRecentTrades,
    cashflows: rawCashflows,
    lastImportTime: rawLastImportTime,
    refetch,
    loading,
    balance: rawBalance,
  } = useDashboardData();

  const allTrades = demoData ? demoData.allTrades : rawRecentTrades || [];
  const allCashflows = demoData ? [] : rawCashflows || [];
  const baseBalance = demoData ? demoData.balance : rawBalance || 0;
  const isRangeFiltered = Boolean(
    dateRange && dateRange.preset !== "all" && (dateRange.from || dateRange.to)
  );
  const recentTrades = isRangeFiltered
    ? filterTradesByDateRange(allTrades, dateRange)
    : allTrades;
  const balance = isRangeFiltered
    ? computeRangeEndBalance(baseBalance, allTrades, allCashflows, dateRange)
    : baseBalance;
  const winRate = demoData ? demoData.winRate : rawWinRate || 0;
  const lastImportTime = demoData ? demoData.lastImportTime : rawLastImportTime;

  const { isStarter } = usePlan();
  const { config: tradingTheme } = useTradingTheme();
  const isDark = typeof document !== "undefined" && document.documentElement.classList.contains("dark");
  const profitColor = isDark ? tradingTheme.profitHexDark : tradingTheme.profitHex;
  const lossColor = isDark ? tradingTheme.lossHexDark : tradingTheme.lossHex;
  const {
    formatMoney,
    hideBalance,
    setHideBalance,
    hideOnlyBalance,
    setHideOnlyBalance,
    percentageOnly,
    setPercentageOnly,
    currency,
    setCurrency,
    isSettingsLoading,
  } = useJournalSettings();

  const isPageLoading = demoData ? isSettingsLoading : loading || isSettingsLoading;
  const [order, setOrder] = useState<string[]>(() => {
    try {
      const saved = localStorage.getItem("tradifive_journal_metrics_order");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length === 5) return parsed;
      }
    } catch {
      /* ignore */
    }
    return ["pnl", "winrate", "streak", "avgwinloss", "profitfactor"];
  });

  useEffect(() => {
    try {
      localStorage.setItem("tradifive_journal_metrics_order", JSON.stringify(order));
    } catch {
      /* ignore */
    }
  }, [order]);

  const [currencyOpen, setCurrencyOpen] = useState(false);
  const currencyDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (
        currencyDropdownRef.current &&
        !currencyDropdownRef.current.contains(e.target as Node)
      ) {
        setCurrencyOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, []);

  const {
    closedTrades,
    totalWins,
    totalLosses,
    totalEvens,
    avgWin,
    avgLoss,
    avgWinLossRatio,
    grossProfit,
    totalNetProfit,
    winRate: computedWinRate,
    profitFactor: computedProfitFactor,
  } = computeTradingMetrics(recentTrades);
  const totalProfit = isRangeFiltered
    ? totalNetProfit
    : demoData
    ? demoData.totalProfit
    : rawTotalProfit || 0;
  const displayWinRate = demoData && !isRangeFiltered ? winRate : computedWinRate;
  const profitFactor = computedProfitFactor ?? 0;
  const streakStats = computeStreakStats(recentTrades);

  const metrics: Record<string, React.ReactNode> = {
    pnl: isPageLoading ? (
      <>
        <div className="flex items-center justify-between w-full">
          <p className="text-[11px] font-semibold text-slate-400 tracking-tight">
            Balance &amp; P&amp;L
          </p>
          <MetricTooltip content="Your current account balance, equity, and net profit/loss across all closed and open trades." />
        </div>
        <div className="space-y-2 mt-2">
          <Skeleton className="h-6 w-24 bg-slate-200 dark:bg-white/10" />
          <Skeleton className="h-3.5 w-20 bg-slate-200 dark:bg-white/10" />
        </div>
      </>
    ) : (
      <>
        <div className="flex items-center justify-between w-full gap-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <p className="text-[11px] font-semibold text-slate-400 tracking-tight truncate">
              Balance &amp; P&amp;L
            </p>
            <span className="bg-slate-100 dark:bg-white/[0.08] text-slate-600 dark:text-neutral-300 text-[10px] font-semibold px-1.5 py-0.5 rounded-full tabular-nums">
              <AnimatedNumber value={recentTrades.length} duration={800} delay={60} />
            </span>
          </div>
          <MetricTooltip content="Your current account balance, equity, and net profit/loss across all closed and open trades." />
        </div>
        <div className="mt-1">
          <h3
            className={`text-[20px] sm:text-[22px] font-bold text-slate-900 dark:text-white tracking-tight leading-none tabular-nums transition-[filter,opacity] duration-200 ${
              hideBalance || hideOnlyBalance || percentageOnly
                ? "blur-[6px] select-none opacity-75"
                : ""
            }`}
          >
            <AnimatedNumber
              value={balance}
              duration={1000}
              delay={60}
              format={(v) => formatMoney(v, { raw: true })}
            />
          </h3>
          <p className="text-[11.5px] font-medium text-slate-400 mt-1.5 tabular-nums">
            P&amp;L:{" "}
            <span
              className={`font-semibold transition-[filter,opacity] duration-200 ${
                hideBalance ? "blur-[5px] select-none opacity-75" : ""
              } ${
                totalProfit < 0
                  ? tradingTheme.lossText
                  : tradingTheme.profitText
              }`}
            >
              {percentageOnly ? (
                <AnimatedNumber
                  value={balance > 0 ? (totalProfit / balance) * 100 : 0}
                  duration={950}
                  delay={100}
                  format={(v) => `${v >= 0 ? "+" : ""}${v.toFixed(2)}%`}
                />
              ) : (
                <AnimatedNumber
                  value={totalProfit}
                  duration={950}
                  delay={100}
                  format={(v) => formatMoney(v, { showSign: true, raw: true })}
                />
              )}
            </span>
          </p>
        </div>
      </>
    ),

    winrate: isPageLoading ? (
      <>
        <div className="flex items-center justify-between w-full">
          <p className="text-[11px] font-semibold text-slate-400 tracking-tight">
            Trade Win %
          </p>
          <MetricTooltip content="The percentage of winning trades relative to your total executed trades (excluding pending orders)." />
        </div>
        <div className="flex items-center justify-between mt-2">
          <Skeleton className="h-6 w-16 bg-slate-200 dark:bg-white/10" />
          <Skeleton className="h-[48px] w-[48px] rounded-full bg-slate-200 dark:bg-white/10" />
        </div>
      </>
    ) : (
      <>
        <div className="flex items-center justify-between w-full">
          <p className="text-[11px] font-semibold text-slate-400 tracking-tight">
            Trade Win %
          </p>
          <MetricTooltip content="The percentage of winning trades relative to your total executed trades (excluding pending orders)." />
        </div>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[20px] sm:text-[22px] font-bold text-slate-900 dark:text-white tracking-tight leading-none tabular-nums">
            <AnimatedNumber
              value={displayWinRate}
              duration={950}
              delay={100}
              format={(v) => `${Math.round(v)}%`}
            />
          </h3>
          <WinRateGauge
            wins={totalWins}
            even={totalEvens}
            losses={totalLosses}
            isDark={isDark}
            profitColor={profitColor}
            tradingTheme={tradingTheme}
          />
        </div>
      </>
    ),

    streak: isPageLoading ? (
      <>
        <div className="flex items-center justify-between w-full">
          <p className="text-[11px] font-semibold text-slate-400 tracking-tight">
            Current Streak
          </p>
          <MetricTooltip content="Your active consecutive win or loss streak by trading days and individual trades, along with your all-time best and worst streaks." />
        </div>
        <div className="grid grid-cols-2 gap-2 mt-2">
          <Skeleton className="h-10 w-full rounded-lg bg-slate-200 dark:bg-white/10" />
          <Skeleton className="h-10 w-full rounded-lg bg-slate-200 dark:bg-white/10" />
        </div>
      </>
    ) : (
      (() => {
        const lossHex = isDark ? tradingTheme.lossHexDark : tradingTheme.lossHex;
        const dayRingColor =
          streakStats.currentDayType === "win"
            ? profitColor
            : streakStats.currentDayType === "loss"
            ? lossHex
            : isDark
            ? "rgba(255,255,255,0.2)"
            : "#CBD5E1";
        const tradeRingColor =
          streakStats.currentTradeType === "win"
            ? profitColor
            : streakStats.currentTradeType === "loss"
            ? lossHex
            : isDark
            ? "rgba(255,255,255,0.2)"
            : "#CBD5E1";

        return (
          <>
            <div className="flex items-center justify-between w-full">
              <p className="text-[11px] font-semibold text-slate-400 tracking-tight">
                Current Streak
              </p>
              <MetricTooltip content="Your active consecutive win or loss streak by trading days and individual trades, along with your all-time best and worst streaks." />
            </div>
            <div className="grid grid-cols-2 gap-2 items-center min-h-[52px]">
              {/* DAYS Column */}
              <div className="min-w-0">
                <p className="text-[8.5px] font-bold uppercase tracking-wider text-slate-600 dark:text-neutral-300 mb-1">
                  DAYS
                </p>
                <div className="flex items-center gap-1.5 min-w-0">
                  <div
                    className="w-8 h-8 rounded-full border-[2.5px] flex items-center justify-center shrink-0 text-[12px] font-bold tabular-nums"
                    style={{
                      borderColor: dayRingColor,
                      color:
                        streakStats.currentDayType === "none"
                          ? isDark
                            ? "#94A3B8"
                            : "#64748B"
                          : dayRingColor,
                    }}
                  >
                    <AnimatedNumber value={streakStats.currentDayCount} duration={850} />
                  </div>
                  <div className="space-y-0.5 min-w-0 flex-1">
                    <div
                      className={`px-1.5 py-[1px] rounded-full text-[8.5px] font-semibold tabular-nums truncate text-center ${tradingTheme.lossBg} ${tradingTheme.lossText}`}
                      title={`Longest losing days streak: ${streakStats.maxLossDays}`}
                    >
                      {streakStats.maxLossDays} {streakStats.maxLossDays === 1 ? "day" : "days"}
                    </div>
                    <div
                      className={`px-1.5 py-[1px] rounded-full text-[8.5px] font-semibold tabular-nums truncate text-center ${tradingTheme.profitBg} ${tradingTheme.profitText}`}
                      title={`Longest winning days streak: ${streakStats.maxWinDays}`}
                    >
                      {streakStats.maxWinDays} {streakStats.maxWinDays === 1 ? "day" : "days"}
                    </div>
                  </div>
                </div>
              </div>

              {/* TRADES Column */}
              <div className="min-w-0">
                <p className="text-[8.5px] font-bold uppercase tracking-wider text-slate-600 dark:text-neutral-300 mb-1">
                  TRADES
                </p>
                <div className="flex items-center gap-1.5 min-w-0">
                  <div
                    className="w-8 h-8 rounded-full border-[2.5px] flex items-center justify-center shrink-0 text-[12px] font-bold tabular-nums"
                    style={{
                      borderColor: tradeRingColor,
                      color:
                        streakStats.currentTradeType === "none"
                          ? isDark
                            ? "#94A3B8"
                            : "#64748B"
                          : tradeRingColor,
                    }}
                  >
                    <AnimatedNumber value={streakStats.currentTradeCount} duration={850} delay={60} />
                  </div>
                  <div className="space-y-0.5 min-w-0 flex-1">
                    <div
                      className={`px-1.5 py-[1px] rounded-full text-[8.5px] font-semibold tabular-nums truncate text-center ${tradingTheme.lossBg} ${tradingTheme.lossText}`}
                      title={`Longest losing trade streak: ${streakStats.maxLossTrades}`}
                    >
                      {streakStats.maxLossTrades} {streakStats.maxLossTrades === 1 ? "trade" : "trades"}
                    </div>
                    <div
                      className={`px-1.5 py-[1px] rounded-full text-[8.5px] font-semibold tabular-nums truncate text-center ${tradingTheme.profitBg} ${tradingTheme.profitText}`}
                      title={`Longest winning trade streak: ${streakStats.maxWinTrades}`}
                    >
                      {streakStats.maxWinTrades} {streakStats.maxWinTrades === 1 ? "trade" : "trades"}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </>
        );
      })()
    ),

    avgwinloss: isPageLoading ? (
      <>
        <div className="flex items-center justify-between w-full">
          <p className="text-[11px] font-semibold text-slate-400 tracking-tight">
            Avg Win / Loss
          </p>
          <MetricTooltip content="The average profit of your winning trades compared to the average loss of your losing trades." />
        </div>
        <div className="flex items-end justify-between mt-2">
          <Skeleton className="h-6 w-14 bg-slate-200 dark:bg-white/10" />
          <Skeleton className="h-4 w-20 bg-slate-200 dark:bg-white/10" />
        </div>
      </>
    ) : (
      <>
        <div className="flex items-center justify-between w-full">
          <p className="text-[11px] font-semibold text-slate-400 tracking-tight">
            Avg Win / Loss
          </p>
          <MetricTooltip content="The average profit of your winning trades compared to the average loss of your losing trades." />
        </div>
        <div className="flex items-center justify-between gap-2 min-h-[52px]">
          <h3 className="text-[20px] sm:text-[22px] font-bold text-slate-900 dark:text-white tracking-tight leading-none tabular-nums">
            <AnimatedNumber
              value={avgWinLossRatio > 0 ? avgWinLossRatio : 0}
              duration={950}
              delay={140}
              format={(v) => v.toFixed(2)}
            />
          </h3>
          <WinLossBar
            avgWin={avgWin}
            avgLoss={avgLoss}
            profitColor={profitColor}
            tradingTheme={tradingTheme}
          />
        </div>
      </>
    ),

    profitfactor: isPageLoading ? (
      <>
        <div className="flex items-center justify-between w-full">
          <p className="text-[11px] font-semibold text-slate-400 tracking-tight">
            Profit Factor
          </p>
          <MetricTooltip content="Gross profits divided by gross losses. Above 1.0 indicates a profitable expectancy." />
        </div>
        <div className="flex items-center justify-between mt-2">
          <Skeleton className="h-6 w-14 bg-slate-200 dark:bg-white/10" />
          <Skeleton className="h-[46px] w-[46px] rounded-full bg-slate-200 dark:bg-white/10" />
        </div>
      </>
    ) : (
      <>
        <div className="flex items-center justify-between w-full">
          <p className="text-[11px] font-semibold text-slate-400 tracking-tight">
            Profit Factor
          </p>
          <MetricTooltip content="Gross profits divided by gross losses. Above 1.0 indicates a profitable expectancy." />
        </div>
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-[20px] sm:text-[22px] font-bold text-slate-900 dark:text-white tracking-tight leading-none tabular-nums">
            {computedProfitFactor === null && grossProfit > 0 ? (
              <span>∞</span>
            ) : (
              <AnimatedNumber
                value={profitFactor > 0 ? profitFactor : 0}
                duration={950}
                delay={160}
                format={(v) => v.toFixed(2)}
              />
            )}
          </h3>
          <CircularGauge
            value={computedProfitFactor === null && grossProfit > 0 ? 3 : profitFactor > 0 ? profitFactor : 0}
            isInfinite={computedProfitFactor === null && grossProfit > 0}
            colorOverride={
              (computedProfitFactor === null && grossProfit > 0) || profitFactor >= 1
                ? profitColor
                : lossColor
            }
          />
        </div>
      </>
    ),
  };

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  const handleDragEnd = (event: DragEndEvent) => {
    const { active, over } = event;
    if (over && active.id !== over.id) {
      setOrder((items) => {
        const oldIndex = items.indexOf(active.id as string);
        const newIndex = items.indexOf(over.id as string);
        return arrayMove(items, oldIndex, newIndex);
      });
    }
  };

  const handleResync = async () => {
    toast.promise(
      (async () => {
        if (activeMarket === "indian") {
          const { error } = await supabase.functions.invoke("sync-indian-trades");
          if (error) throw error;
        } else {
          await syncMetaApiAccount();
        }
        await refetch();
      })(),
      {
        loading: "Synchronizing trades...",
        success: "Trades synced!",
        error: "Sync failed",
      }
    );
  };

  return (
    <>
      {!hideToolbar && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
          <div className="flex items-center gap-2 text-[12px] text-slate-400 flex-wrap">
            <span className="font-semibold text-slate-800 dark:text-white">Last import:</span>
            <span className="font-medium">{lastImportTime}</span>
            <span className="text-slate-300 dark:text-neutral-600">·</span>
            <button
              type="button"
              onClick={handleResync}
              className="inline-flex items-center gap-1 text-[#2563EB] hover:text-blue-700 dark:text-blue-400 font-semibold cursor-pointer"
            >
              <RefreshCw size={11} />
              <span>Resync</span>
            </button>
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <div className="relative" ref={currencyDropdownRef}>
              <button
                type="button"
                onClick={() => setCurrencyOpen((v) => !v)}
                className="tactile-white-pill inline-flex items-center gap-1.5 h-[32px] px-2.5 rounded-[10px] text-[11px] font-semibold cursor-pointer"
              >
                <span className="tabular-nums">{currency.code}</span>
                <span className="text-slate-400">{currency.symbol}</span>
                <IconlyChevronDown
                  set="curved"
                  primaryColor="currentColor"
                  size={11}
                  className={`transition-transform duration-200 ${
                    currencyOpen ? "rotate-180" : ""
                  }`}
                  stroke="bold"
                />
              </button>
              {currencyOpen && (
                <div className="absolute top-full right-0 mt-2 w-[210px] bg-white dark:bg-[#1C1C1E] border border-slate-200/80 dark:border-white/10 rounded-2xl shadow-xl z-50 overflow-hidden py-1.5">
                  {CURRENCIES.map((c) => (
                    <button
                      key={c.code}
                      type="button"
                      onClick={() => {
                        setCurrency(c.code as CurrencyCode);
                        setCurrencyOpen(false);
                      }}
                      className={`w-full flex items-center gap-3 px-3.5 py-2 text-left transition-colors cursor-pointer ${
                        currency.code === c.code
                          ? "bg-blue-50/70 dark:bg-blue-500/10"
                          : "hover:bg-slate-50 dark:hover:bg-white/[0.04]"
                      }`}
                    >
                      <div className="flex-1 min-w-0">
                        <span className="text-[12px] font-semibold text-slate-900 dark:text-white">
                          {c.code}
                        </span>
                        <span className="text-[11px] text-slate-400 ml-2">{c.name}</span>
                      </div>
                      <span className="text-[12px] font-semibold text-slate-400 tabular-nums">
                        {c.symbol}
                      </span>
                      {currency.code === c.code && (
                        <span className="w-1.5 h-1.5 rounded-full bg-[#2563EB] shrink-0" />
                      )}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                if (isStarter) {
                  toast.error("Premium Feature", {
                    description: "Upgrade to Pro to use privacy features.",
                  });
                  return;
                }
                setHideBalance(!hideBalance);
              }}
              className={`tactile-white-pill inline-flex items-center gap-1.5 h-[32px] px-2.5 rounded-[10px] text-[11px] font-semibold cursor-pointer ${
                hideBalance ? "!text-[#2563EB] dark:!text-blue-400" : ""
              } ${isStarter ? "opacity-60" : ""}`}
            >
              {hideBalance ? (
                <IconlyHide set="curved" primaryColor="currentColor" size={12} stroke="bold" />
              ) : (
                <IconlyShow set="curved" primaryColor="currentColor" size={12} stroke="bold" />
              )}
              <span>{hideBalance ? "Hidden" : "Hide"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (isStarter) {
                  toast.error("Premium Feature", {
                    description: "Upgrade to Pro to use privacy features.",
                  });
                  return;
                }
                setHideOnlyBalance(!hideOnlyBalance);
              }}
              className={`tactile-white-pill inline-flex items-center gap-1.5 h-[32px] px-2.5 rounded-[10px] text-[11px] font-semibold cursor-pointer ${
                hideOnlyBalance ? "!text-[#2563EB] dark:!text-blue-400" : ""
              } ${isStarter ? "opacity-60" : ""}`}
            >
              <span>{hideOnlyBalance ? "Bal Hidden" : "Hide Bal"}</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (isStarter) {
                  toast.error("Premium Feature", {
                    description: "Upgrade to Pro to use privacy features.",
                  });
                  return;
                }
                setPercentageOnly(!percentageOnly);
              }}
              className={`tactile-white-pill inline-flex items-center gap-1 h-[32px] px-2.5 rounded-[10px] text-[11px] font-semibold cursor-pointer ${
                percentageOnly ? "!text-[#2563EB] dark:!text-blue-400" : ""
              } ${isStarter ? "opacity-60" : ""}`}
            >
              <Percent size={11} strokeWidth={2.5} />
              <span>{percentageOnly ? "Only %" : "%"}</span>
            </button>

            <button
              type="button"
              onClick={onEditToggle}
              className={`tactile-white-pill w-[32px] h-[32px] rounded-[10px] flex items-center justify-center cursor-pointer ${
                isEditMode ? "!text-[#2563EB] dark:!text-blue-400" : ""
              }`}
              title={isEditMode ? "Done editing layout" : "Reorder journal layout"}
            >
              {isEditMode ? (
                <Check size={14} strokeWidth={2.8} />
              ) : (
                <IconlyCategory set="curved" primaryColor="currentColor" size={14} stroke="bold" />
              )}
            </button>
          </div>
        </div>
      )}

      {/* 5 Metric Cards — Draggable */}
      <DndContext
        sensors={sensors}
        collisionDetection={closestCenter}
        onDragEnd={handleDragEnd}
      >
        <SortableContext items={order} strategy={horizontalListSortingStrategy}>
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {order.map((id, index) => (
              <SortableMetric
                key={id}
                id={id}
                isEditMode={isEditMode}
                className={index === 4 ? "col-span-2 sm:col-span-1" : ""}
              >
                {metrics[id]}
              </SortableMetric>
            ))}
          </div>
        </SortableContext>
      </DndContext>
    </>
  );
}
