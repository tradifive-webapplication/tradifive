import { useState, useMemo, useEffect } from "react";
import { motion } from "framer-motion";
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  ScatterChart,
  Scatter,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  ReferenceLine,
  Cell,
} from "recharts";
import JournalCalendar from "./JournalCalendar";
import { useDashboardData } from "@/hooks/useDashboardData";
import {
  JournalDateRange,
  filterTradesByDateRange,
  computeRangeEndBalance,
} from "@/lib/dateRange";
import { useJournalSettings } from "@/contexts/JournalSettingsContext";
import { useTradingTheme } from "@/hooks/useTradingTheme";
import { useNavigate } from "react-router-dom";
import { usePlan } from "@/hooks/usePlan";
import { Lock as IconlyLock } from "react-iconly";

const CARD_SURFACE =
  "bg-white dark:bg-[#17171A] rounded-[18px] border border-slate-200/70 dark:border-white/[0.07] shadow-[0_2px_10px_rgba(15,23,42,0.04),0_10px_26px_-10px_rgba(15,23,42,0.07)] dark:shadow-none";

const tickStyle = { fontSize: 10, fill: "#94a3b8", fontWeight: 500 as const };

function ChartSkeleton() {
  return (
    <div className="h-full w-full flex items-end gap-2.5 pt-6 animate-pulse">
      {Array.from({ length: 12 }).map((_, idx) => {
        const heights = [
          "h-12",
          "h-20",
          "h-16",
          "h-28",
          "h-36",
          "h-24",
          "h-40",
          "h-44",
          "h-32",
          "h-36",
          "h-28",
          "h-20",
        ];
        return (
          <div
            key={idx}
            className={`flex-1 ${heights[idx % heights.length]} bg-slate-100 dark:bg-white/[0.06] rounded-t-lg`}
          />
        );
      })}
    </div>
  );
}

function ChartCard({
  title,
  legend,
  children,
  footer,
  filter,
  onFilter,
  filters,
  chartHeight = 250,
  frameless = false,
  isLocked = false,
  lockedOverlay,
}: {
  title: string;
  legend?: React.ReactNode;
  children: React.ReactNode;
  footer?: React.ReactNode;
  filter?: string;
  onFilter?: (v: string) => void;
  filters?: string[];
  chartHeight?: number;
  frameless?: boolean;
  isLocked?: boolean;
  lockedOverlay?: React.ReactNode;
}) {
  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className={
        frameless
          ? "flex flex-col h-full relative px-0.5 pt-0.5 pb-1 overflow-hidden"
          : `${CARD_SURFACE} px-4 pt-4 pb-3 sm:px-5 sm:pt-5 sm:pb-3.5 flex flex-col h-full min-h-[310px] sm:min-h-[330px] relative overflow-hidden`
      }
    >
      <div className={`flex flex-col flex-1 min-h-0 ${isLocked ? "blur-[2px] select-none pointer-events-none opacity-75" : ""}`}>
        <div
          className={`flex items-start justify-between gap-2 ${
            frameless ? "mb-3 min-h-[42px]" : "mb-4"
          }`}
        >
          <div className="min-w-0">
            <h3 className="text-[13.5px] font-semibold text-slate-900 dark:text-white tracking-tight leading-tight">
              {title}
            </h3>
            {legend && <div className="mt-1">{legend}</div>}
          </div>
          {filters && (
            <div
              className={`inline-flex items-center p-0.5 rounded-[9px] shrink-0 ${
                frameless
                  ? "bg-slate-200/70 dark:bg-white/[0.07]"
                  : "bg-slate-100/90 dark:bg-white/[0.06]"
              }`}
            >
              {filters.map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => onFilter?.(f)}
                  className={`px-2.5 py-1 rounded-[7px] text-[10.5px] font-semibold transition-all cursor-pointer ${
                    filter === f
                      ? "bg-white dark:bg-[#26262B] text-slate-900 dark:text-white shadow-xs"
                      : "text-slate-400 hover:text-slate-700 dark:hover:text-white"
                  }`}
                >
                  {f}
                </button>
              ))}
            </div>
          )}
        </div>
        <div
          className="w-full relative flex-1 flex flex-col min-h-0"
          style={{ minHeight: chartHeight }}
        >
          {children}
        </div>
        {footer}
      </div>

      {isLocked && lockedOverlay && (
        <div className="absolute inset-0 z-20 flex items-center justify-center p-4 pointer-events-auto">
          {lockedOverlay}
        </div>
      )}
    </motion.div>
  );
}

function RecentTradesCard({
  demoData,
  dateRange,
}: {
  demoData?: { allTrades: any[]; balance: number } | null;
  dateRange?: JournalDateRange | null;
}) {
  const [tab, setTab] = useState<"recent" | "open">("recent");
  const { recentTrades: rawRecentTrades, loading: dataLoading } = useDashboardData();
  const allRecentTrades = demoData ? demoData.allTrades : rawRecentTrades || [];
  const recentTrades = useMemo(
    () => filterTradesByDateRange(allRecentTrades, dateRange),
    [allRecentTrades, dateRange]
  );
  const { formatMoney: fmtMoney, hideBalance, percentageOnly, isSettingsLoading } =
    useJournalSettings();
  const { config: tradingTheme } = useTradingTheme();
  const loading = demoData ? isSettingsLoading : dataLoading || isSettingsLoading;
  const rows =
    tab === "recent"
      ? (recentTrades || []).filter((t: any) => !!t.closed_at)
      : (recentTrades || []).filter((t: any) => !t.closed_at && !t.is_pending);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className={`${CARD_SURFACE} p-4 sm:p-5 flex flex-col h-full min-h-[340px] sm:min-h-[370px] relative`}
    >
      <div className="flex items-center gap-6 mb-4 border-b border-slate-100 dark:border-white/[0.06]">
        <button
          type="button"
          onClick={() => setTab("recent")}
          className={`pb-2 text-[12px] font-semibold transition-all relative cursor-pointer ${
            tab === "recent"
              ? "text-slate-900 dark:text-white"
              : "text-slate-400 hover:text-slate-600"
          }`}
        >
          Recent trades
          {tab === "recent" && (
            <div className="absolute bottom-0 left-0 w-full h-0.5 rounded-full bg-slate-900 dark:bg-white" />
          )}
        </button>
        <button
          type="button"
          onClick={() => setTab("open")}
          className={`pb-2 text-[12px] font-semibold transition-all relative cursor-pointer ${
            tab === "open"
              ? "text-slate-900 dark:text-white"
              : "text-slate-400 hover:text-slate-600"
          }`}
        >
          Open positions
          {tab === "open" && (
            <div className="absolute bottom-0 left-0 w-full h-0.5 rounded-full bg-slate-900 dark:bg-white" />
          )}
        </button>
      </div>

      <div className="flex-1 overflow-y-auto min-h-0 amazing-scrollbar pr-1">
        <table className="w-full">
          <thead className="sticky top-0 bg-white dark:bg-[#17171A] z-10">
            <tr className="bg-slate-50 dark:bg-white/[0.04]">
              <th className="text-center py-2.5 text-[10.5px] font-semibold text-slate-400 uppercase tracking-wider rounded-l-lg">
                Close Date
              </th>
              <th className="text-center py-2.5 text-[10.5px] font-semibold text-slate-400 uppercase tracking-wider">
                Symbol
              </th>
              <th className="text-right py-2.5 pr-3 text-[10.5px] font-semibold text-slate-400 uppercase tracking-wider rounded-r-lg">
                Net P&amp;L
              </th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
            {loading ? (
              Array.from({ length: 5 }).map((_, idx) => (
                <tr key={idx} className="animate-pulse">
                  <td className="py-3 text-center">
                    <div className="h-3.5 w-16 bg-slate-100 dark:bg-white/10 rounded mx-auto" />
                  </td>
                  <td className="py-3 text-center">
                    <div className="h-3.5 w-14 bg-slate-100 dark:bg-white/10 rounded mx-auto" />
                  </td>
                  <td className="py-3 text-right pr-3">
                    <div className="h-3.5 w-14 bg-slate-100 dark:bg-white/10 rounded ml-auto" />
                  </td>
                </tr>
              ))
            ) : rows.length === 0 ? (
              <tr>
                <td colSpan={3} className="py-10 text-center text-[12px] text-slate-400">
                  No trades yet
                </td>
              </tr>
            ) : (
              rows.map((t: any, i: number) => (
                <tr
                  key={t.id || i}
                  className="hover:bg-slate-50/70 dark:hover:bg-white/[0.02] transition-colors"
                >
                  <td className="py-3 text-center text-[11.5px] font-medium text-slate-500 dark:text-neutral-400 tabular-nums">
                    {t.closed_at
                      ? (() => {
                          const parsed = new Date(t.closed_at);
                          return isNaN(parsed.getTime())
                            ? "Open"
                            : parsed.toLocaleDateString();
                        })()
                      : "Open"}
                  </td>
                  <td className="py-3 text-center text-[12px] font-semibold text-slate-900 dark:text-white">
                    {t.symbol}
                  </td>
                  <td
                    className={`py-3 text-right pr-3 text-[12px] font-semibold tabular-nums ${
                      Number(t.profit || 0) >= 0
                        ? tradingTheme.profitText
                        : tradingTheme.lossText
                    }`}
                  >
                    {hideBalance || percentageOnly ? (
                      <span className="blur-[5px] select-none opacity-60">
                        {fmtMoney(t.profit, { showSign: true, raw: true })}
                      </span>
                    ) : (
                      fmtMoney(t.profit, { showSign: true })
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </motion.div>
  );
}

const EmptyChartHint = ({ message }: { message: string }) => (
  <div className="h-full min-h-[240px] rounded-xl border border-dashed border-slate-200 dark:border-white/[0.08] bg-slate-50/50 dark:bg-white/[0.015] flex flex-col items-center justify-center text-center px-4">
    <p className="text-[12px] text-slate-400">{message}</p>
  </div>
);

export default function JournalCharts({
  cardId,
  demoData,
  frameless = false,
  dateRange,
}: {
  cardId?: string;
  demoData?: { allTrades: any[]; balance: number } | null;
  frameless?: boolean;
  dateRange?: JournalDateRange | null;
}) {
  const {
    recentTrades: rawRecentTrades,
    cashflows: rawCashflows,
    balance: rawBalance,
    loading: dataLoading,
  } = useDashboardData();
  const { isStarter } = usePlan();
  const navigate = useNavigate();

  const allRecentTrades = demoData ? demoData.allTrades : rawRecentTrades || [];
  const allCashflows = demoData ? [] : rawCashflows || [];
  const baseBalance = demoData ? demoData.balance : rawBalance || 0;

  const isRangeFiltered = Boolean(
    dateRange && dateRange.preset !== "all" && (dateRange.from || dateRange.to)
  );
  const recentTrades = useMemo(
    () =>
      isRangeFiltered
        ? filterTradesByDateRange(allRecentTrades, dateRange)
        : allRecentTrades,
    [allRecentTrades, dateRange, isRangeFiltered]
  );
  const cashflows = useMemo(
    () =>
      isRangeFiltered
        ? filterTradesByDateRange(allCashflows, dateRange)
        : allCashflows,
    [allCashflows, dateRange, isRangeFiltered]
  );
  const initialBalance = useMemo(
    () =>
      isRangeFiltered
        ? computeRangeEndBalance(baseBalance, allRecentTrades, allCashflows, dateRange)
        : baseBalance,
    [baseBalance, allRecentTrades, allCashflows, dateRange, isRangeFiltered]
  );
  const hasAccountCashflows = allCashflows.length > 0;

  const {
    formatMoney: fmtMoney,
    hideBalance,
    hideOnlyBalance,
    percentageOnly,
    isSettingsLoading,
  } = useJournalSettings();
  const loading = demoData ? isSettingsLoading : dataLoading || isSettingsLoading;
  const [isDark, setIsDark] = useState(false);
  const { config: tradingTheme } = useTradingTheme();
  const profitColor = isDark ? tradingTheme.profitHexDark : tradingTheme.profitHex;
  const lossColor = isDark ? tradingTheme.lossHexDark : tradingTheme.lossHex;

  useEffect(() => {
    setIsDark(document.documentElement.classList.contains("dark"));
    const observer = new MutationObserver(() => {
      setIsDark(document.documentElement.classList.contains("dark"));
    });
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"],
    });
    return () => observer.disconnect();
  }, []);

  const dynamicTooltipStyle = useMemo(() => {
    if (isDark) {
      return {
        backgroundColor: "rgba(22, 22, 27, 0.96)",
        backdropFilter: "blur(12px)",
        border: "1px solid rgba(255, 255, 255, 0.12)",
        borderRadius: "14px",
        boxShadow: "0 14px 32px -6px rgba(0, 0, 0, 0.55)",
        fontSize: "12px",
        fontWeight: "600",
        color: "#F8FAFC",
        padding: "10px 14px",
      };
    }
    return {
      backgroundColor: "#FFFFFF",
      border: "1px solid #CBD5E1",
      borderRadius: "14px",
      boxShadow: "0 16px 36px -6px rgba(15, 23, 42, 0.18), 0 4px 12px -2px rgba(15, 23, 42, 0.08)",
      fontSize: "12px",
      fontWeight: "600",
      color: "#0F172A",
      padding: "10px 14px",
    };
  }, [isDark]);

  const tooltipItemStyle = useMemo(
    () => ({
      color: isDark ? "#F8FAFC" : "#0F172A",
      fontWeight: 700,
      fontSize: "12.5px",
      paddingTop: "2px",
    }),
    [isDark]
  );

  const tooltipLabelStyle = useMemo(
    () => ({
      color: isDark ? "#94A3B8" : "#64748B",
      fontSize: "11px",
      fontWeight: 600,
      marginBottom: "3px",
    }),
    [isDark]
  );

  const [cumFilter, setCumFilter] = useState("All");
  const [balFilter, setBalFilter] = useState("All");
  const [ddFilter, setDdFilter] = useState("All");
  const [netFilter, setNetFilter] = useState("All");

  const closedTradesList = useMemo(
    () => recentTrades.filter((t: any) => !!t.closed_at && !t.is_pending),
    [recentTrades]
  );
  const hasData = closedTradesList.length > 0;

  const getFilteredData = (data: any[], filterValue: string) => {
    if (filterValue === "All" || !data) return data;
    const limit = filterValue === "1W" ? 7 : filterValue === "1M" ? 30 : data.length;
    return data.slice(-limit);
  };

  const {
    cumulativePnL,
    netDailyPnL,
    accountBalance,
    drawdownData,
    scatterData,
    totalDepositsSum,
    totalWithdrawalsSum,
    hasBalanceSeries,
  } = useMemo(() => {
    const hasCashflows = cashflows.length > 0;
    if (!hasData && !hasCashflows) {
      return {
        cumulativePnL: [],
        netDailyPnL: [],
        accountBalance: [],
        drawdownData: [],
        scatterData: { profit: [], loss: [] },
        totalDepositsSum: 0,
        totalWithdrawalsSum: 0,
        hasBalanceSeries: false,
      };
    }

    const sortedTrades = [...closedTradesList].sort(
      (a: any, b: any) =>
        new Date(a.closed_at).getTime() - new Date(b.closed_at).getTime()
    );

    const totalTradeProfit = sortedTrades.reduce(
      (acc: number, t: any) => acc + Number(t.profit || 0),
      0
    );

    const toDayKey = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
        d.getDate()
      ).padStart(2, "0")}`;

    const dayBuckets = new Map<
      string,
      {
        dateStr: string;
        time: number;
        tradeProfit: number;
        deposited: number;
        withdrawn: number;
      }
    >();

    const ensureBucket = (d: Date) => {
      const key = toDayKey(d);
      const existing = dayBuckets.get(key);
      if (existing) return existing;
      const bucket = {
        dateStr: d.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        time: new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime(),
        tradeProfit: 0,
        deposited: 0,
        withdrawn: 0,
      };
      dayBuckets.set(key, bucket);
      return bucket;
    };

    const sData: { profit: any[]; loss: any[] } = { profit: [], loss: [] };

    sortedTrades.forEach((t: any) => {
      const dateVal = t.closed_at || t.created_at;
      if (!dateVal) return;
      const d = new Date(dateVal);
      if (isNaN(d.getTime())) return;
      const bucket = ensureBucket(d);
      bucket.tradeProfit += Number(t.profit || 0);

      let durationSec = 60;
      if (t.opened_at && t.closed_at) {
        durationSec = Math.max(
          1,
          Math.round(
            (new Date(t.closed_at).getTime() - new Date(t.opened_at).getTime()) / 1000
          )
        );
      }
      const ptPnl = Number(t.profit || 0);
      const ptObj = { dur: durationSec, pnl: ptPnl, symbol: t.symbol || "MT5" };
      if (ptPnl >= 0) {
        sData.profit.push(ptObj);
      } else {
        sData.loss.push(ptObj);
      }
    });

    let depositsSum = 0;
    let withdrawalsSum = 0;
    cashflows.forEach((cf: any) => {
      const dateVal = cf.closed_at || cf.opened_at;
      if (!dateVal) return;
      const d = new Date(dateVal);
      if (isNaN(d.getTime())) return;
      const bucket = ensureBucket(d);
      const amt = Number(cf.profit || 0);
      if (amt >= 0) {
        bucket.deposited += amt;
        depositsSum += amt;
      } else {
        bucket.withdrawn += Math.abs(amt);
        withdrawalsSum += Math.abs(amt);
      }
    });

    const dailyList = Array.from(dayBuckets.values()).sort((a, b) => a.time - b.time);

    const inferredStartDeposit = hasAccountCashflows
      ? 0
      : Math.max(0, initialBalance - totalTradeProfit);
    if (!hasAccountCashflows) {
      depositsSum = inferredStartDeposit;
    }

    const rangeCashflowDelta = depositsSum - withdrawalsSum;
    const openingEquity = isRangeFiltered
      ? Math.max(
          0,
          Number((initialBalance - rangeCashflowDelta - totalTradeProfit).toFixed(2))
        )
      : hasAccountCashflows
      ? 0
      : inferredStartDeposit;

    let cum = 0;
    let cumDeposited = hasAccountCashflows ? 0 : inferredStartDeposit;
    let cumWithdrawn = 0;
    let runningBalance = openingEquity;
    let maxEquity = runningBalance;

    const cPnL: any[] = [];
    const nDPnL: any[] = [];
    const aBal: any[] = [];
    const dData: any[] = [];

    if (sortedTrades.length > 0 && dailyList.length > 0 && !hasAccountCashflows) {
      const prevDate = new Date(dailyList[0].time - 24 * 60 * 60 * 1000);
      const prevDateStr = !isNaN(prevDate.getTime())
        ? prevDate.toLocaleDateString("en-US", { month: "short", day: "numeric" })
        : "Start";

      cPnL.push({ date: prevDateStr, value: 0 });
      aBal.push({
        date: prevDateStr,
        balance: Number(runningBalance.toFixed(2)),
        deposits: Number(cumDeposited.toFixed(2)),
        grossDeposits: Number(cumDeposited.toFixed(2)),
        netCapital: Number((cumDeposited - cumWithdrawn).toFixed(2)),
        depositedToday: Number(cumDeposited.toFixed(2)),
        withdrawnToday: 0,
        totalWithdrawn: 0,
      });
      dData.push({ date: prevDateStr, value: 0 });
    } else if (dailyList.length > 0 && sortedTrades.length > 0) {
      const prevDate = new Date(dailyList[0].time - 24 * 60 * 60 * 1000);
      const prevDateStr = !isNaN(prevDate.getTime())
        ? prevDate.toLocaleDateString("en-US", { month: "short", day: "numeric" })
        : "Start";
      cPnL.push({ date: prevDateStr, value: 0 });
      dData.push({ date: prevDateStr, value: 0 });
    }

    dailyList.forEach((item) => {
      cumDeposited += item.deposited;
      cumWithdrawn += item.withdrawn;
      const netCapital = cumDeposited - cumWithdrawn;
      runningBalance += item.deposited - item.withdrawn + item.tradeProfit;

      if (item.tradeProfit !== 0 || cPnL.length > 0) {
        cum += item.tradeProfit;
        cPnL.push({ date: item.dateStr, value: Number(cum.toFixed(2)) });
        nDPnL.push({ date: item.dateStr, value: Number(item.tradeProfit.toFixed(2)) });
      }

      aBal.push({
        date: item.dateStr,
        balance: Number(runningBalance.toFixed(2)),
        deposits: Number(netCapital.toFixed(2)),
        netCapital: Number(netCapital.toFixed(2)),
        grossDeposits: Number(cumDeposited.toFixed(2)),
        totalWithdrawn: Number(cumWithdrawn.toFixed(2)),
        depositedToday: Number(item.deposited.toFixed(2)),
        withdrawnToday: Number(item.withdrawn.toFixed(2)),
      });

      if (runningBalance > maxEquity) maxEquity = runningBalance;
      const dd = runningBalance - maxEquity;
      dData.push({ date: item.dateStr, value: Number(dd.toFixed(2)) });
    });

    return {
      cumulativePnL: cPnL,
      netDailyPnL: nDPnL,
      accountBalance: aBal,
      drawdownData: dData,
      scatterData: sData,
      totalDepositsSum: Number(depositsSum.toFixed(2)),
      totalWithdrawalsSum: Number(withdrawalsSum.toFixed(2)),
      hasBalanceSeries: aBal.length > 0,
    };
  }, [closedTradesList, cashflows, initialBalance, hasData, hasAccountCashflows, isRangeFiltered]);

  if (cardId === "calendar")
    return <JournalCalendar loading={demoData ? false : loading} demoData={demoData} dateRange={dateRange} />;
  if (cardId === "trades") return <RecentTradesCard demoData={demoData} dateRange={dateRange} />;

  if (cardId === "cumulative-pnl") {
    const filteredData = getFilteredData(cumulativePnL, cumFilter);
    const isPositive =
      filteredData.length === 0 ||
      filteredData[filteredData.length - 1].value >= 0;
    const chartColor = isPositive ? profitColor : lossColor;
    return (
      <ChartCard
        title="Daily Net Cumulative P&L"
        legend={
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: chartColor }}
            />
            Cumulative P&amp;L
          </div>
        }
        filter={cumFilter}
        onFilter={setCumFilter}
        filters={["1W", "1M", "All"]}
      >
        {loading ? (
          <ChartSkeleton />
        ) : !hasData ? (
          <EmptyChartHint message="Plots live after your first closed trade." />
        ) : (
          <div
            className={`flex-1 min-h-[250px] h-[250px] md:h-auto w-full flex flex-col transition-[filter,opacity] duration-200 ${
              hideBalance || percentageOnly
                ? "blur-[6px] select-none pointer-events-none opacity-75"
                : ""
            }`}
          >
            <ResponsiveContainer width="100%" height="100%" minHeight={250}>
              <AreaChart
                data={filteredData}
                margin={{ top: 6, right: 8, left: -6, bottom: 2 }}
              >
                <defs>
                  <linearGradient id="tfCumPnlGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={chartColor} stopOpacity={0.54} />
                    <stop offset="45%" stopColor={chartColor} stopOpacity={0.28} />
                    <stop offset="80%" stopColor={chartColor} stopOpacity={0.09} />
                    <stop offset="100%" stopColor={chartColor} stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  vertical={false}
                  stroke={isDark ? "rgba(255,255,255,0.05)" : "rgba(148,163,184,0.16)"}
                  strokeDasharray="3 3"
                />
                <XAxis
                  dataKey="date"
                  tick={tickStyle}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={22}
                />
                <YAxis
                  width={62}
                  tick={tickStyle}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => fmtMoney(v, { raw: true })}
                />
                <Tooltip
                  cursor={{
                    stroke: isDark ? "rgba(255,255,255,0.2)" : "rgba(15,23,42,0.18)",
                    strokeWidth: 1,
                    strokeDasharray: "3 3",
                  }}
                  contentStyle={dynamicTooltipStyle}
                  itemStyle={tooltipItemStyle}
                  labelStyle={tooltipLabelStyle}
                  formatter={(value: any) => [
                    fmtMoney(Number(value), { showSign: true, raw: true }),
                    "Cumulative P&L",
                  ]}
                />
                <ReferenceLine
                  y={0}
                  stroke={isDark ? "rgba(255,255,255,0.12)" : "#cbd5e1"}
                  strokeDasharray="3 3"
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke={chartColor}
                  strokeWidth={2.4}
                  strokeLinecap="round"
                  fill="url(#tfCumPnlGrad)"
                  dot={false}
                  activeDot={{
                    r: 5,
                    strokeWidth: 2.5,
                    stroke: isDark ? "#17171A" : "#FFFFFF",
                    fill: chartColor,
                  }}
                  isAnimationActive={true}
                  animationBegin={70}
                  animationDuration={1100}
                  animationEasing="ease-out"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </ChartCard>
    );
  }

  if (cardId === "net-daily-pnl") {
    const filteredData = getFilteredData(netDailyPnL, netFilter);
    return (
      <ChartCard
        title="Net Daily P&L"
        legend={
          <div className="flex items-center gap-3 text-[11px] font-medium text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: profitColor }} />
              Profit
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: lossColor }} />
              Loss
            </span>
          </div>
        }
        filter={netFilter}
        onFilter={setNetFilter}
        filters={["1W", "1M", "All"]}
      >
        {loading ? (
          <ChartSkeleton />
        ) : !hasData ? (
          <EmptyChartHint message="Daily P&L bars populate once trades close." />
        ) : (
          <div
            className={`flex-1 min-h-[250px] h-[250px] md:h-auto w-full flex flex-col transition-[filter,opacity] duration-200 ${
              hideBalance || percentageOnly
                ? "blur-[6px] select-none pointer-events-none opacity-75"
                : ""
            }`}
          >
            <ResponsiveContainer width="100%" height="100%" minHeight={250}>
              <BarChart
                data={filteredData}
                margin={{ top: 6, right: 8, left: -6, bottom: 2 }}
              >
                <defs>
                  <linearGradient id="tfBarProfitGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={profitColor} stopOpacity={0.95} />
                    <stop offset="100%" stopColor={profitColor} stopOpacity={0.68} />
                  </linearGradient>
                  <linearGradient id="tfBarLossGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={lossColor} stopOpacity={0.95} />
                    <stop offset="100%" stopColor={lossColor} stopOpacity={0.68} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  vertical={false}
                  stroke={isDark ? "rgba(255,255,255,0.05)" : "rgba(148,163,184,0.16)"}
                  strokeDasharray="3 3"
                />
                <XAxis
                  dataKey="date"
                  tick={tickStyle}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={22}
                />
                <YAxis
                  width={62}
                  tick={tickStyle}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => fmtMoney(v, { raw: true })}
                />
                <Tooltip
                  cursor={{
                    fill: isDark ? "rgba(255,255,255,0.05)" : "rgba(15,23,42,0.035)",
                    radius: 6,
                  }}
                  contentStyle={dynamicTooltipStyle}
                  itemStyle={tooltipItemStyle}
                  labelStyle={tooltipLabelStyle}
                  formatter={(value: any) => [
                    fmtMoney(Number(value), { showSign: true, raw: true }),
                    "Daily P&L",
                  ]}
                />
                <ReferenceLine
                  y={0}
                  stroke={isDark ? "rgba(255,255,255,0.12)" : "#cbd5e1"}
                  strokeDasharray="3 3"
                />
                <Bar
                  dataKey="value"
                  radius={[7, 7, 2, 2]}
                  maxBarSize={26}
                  isAnimationActive={true}
                  animationBegin={80}
                  animationDuration={1000}
                  animationEasing="ease-out"
                >
                  {filteredData.map((d, i) => (
                    <Cell
                      key={i}
                      fill={d.value >= 0 ? "url(#tfBarProfitGrad)" : "url(#tfBarLossGrad)"}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </ChartCard>
    );
  }

  if (cardId === "account-balance") {
    const filteredData = getFilteredData(accountBalance, balFilter);
    const cashflowValues = filteredData.flatMap((d) => [
      Number(d.grossDeposits ?? d.deposits ?? 0),
      Number(d.totalWithdrawn ?? 0),
    ]);
    const maxVal = cashflowValues.length ? Math.max(...cashflowValues, 100) : 1000;
    const niceStep = (() => {
      const rough = (maxVal * 1.18) / 4;
      const mag = Math.pow(10, Math.floor(Math.log10(Math.max(rough, 1))));
      const norm = rough / mag;
      return (norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10) * mag;
    })();
    const domainMin = 0;
    const domainMax = Math.ceil((maxVal * 1.14) / niceStep) * niceStep;

    const latestNetCapital =
      filteredData.length > 0
        ? Number(filteredData[filteredData.length - 1].netCapital ?? filteredData[filteredData.length - 1].deposits ?? 0)
        : 0;

    const formatCompactAxis = (v: number) => {
      const sample = fmtMoney(0, { raw: true });
      const symMatch = sample.match(/^[^0-9-]+/);
      const sym = symMatch ? symMatch[0] : "$";
      const abs = Math.abs(v);
      const sign = v < 0 ? "-" : "";
      if (abs >= 1000) {
        const k = abs / 1000;
        return `${sign}${sym}${Number.isInteger(k) ? k : k.toFixed(1)}k`;
      }
      return `${sign}${sym}${Math.round(abs)}`;
    };

    const CashflowTooltip = ({ active, payload }: any) => {
      if (!active || !payload || !payload.length) return null;
      const pt = payload[0]?.payload;
      if (!pt) return null;
      const totalDep = Number(pt.grossDeposits ?? pt.deposits ?? 0);
      const totalWd = Number(pt.totalWithdrawn ?? 0);
      return (
        <div
          className={`px-3.5 py-2.5 rounded-2xl border text-[12px] backdrop-blur-md space-y-1 min-w-[190px] ${
            isDark
              ? "bg-[#16161B]/95 border-white/12 text-white shadow-[0_14px_32px_rgba(0,0,0,0.45)]"
              : "bg-white/97 border-slate-200/90 text-slate-900 shadow-[0_12px_30px_-6px_rgba(15,23,42,0.12),0_4px_10px_-2px_rgba(15,23,42,0.05)]"
          }`}
        >
          <p className="text-[11px] font-semibold text-slate-400 dark:text-neutral-400">
            {pt.date}
          </p>
          <div className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-slate-500 dark:text-neutral-400">
              <span className="w-2 h-2 rounded-full bg-[#2563EB]" />
              Deposits
            </span>
            <span className="font-bold tabular-nums text-[#2563EB] dark:text-blue-400">
              {fmtMoney(totalDep, { raw: true })}
            </span>
          </div>
          <div className="flex items-center justify-between gap-4">
            <span className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-slate-500 dark:text-neutral-400">
              <span className="w-2 h-2 rounded-full bg-[#F43F5E]" />
              Withdrawals
            </span>
            <span className="font-bold tabular-nums text-rose-500">
              {fmtMoney(totalWd, { raw: true })}
            </span>
          </div>
        </div>
      );
    };

    return (
      <ChartCard
        title="Deposits & Withdrawals"
        frameless={frameless}
        chartHeight={frameless ? 235 : 250}
        legend={
          <div className="flex items-center flex-wrap gap-3 text-[11px] font-medium text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#2563EB]" />
              Deposits ({fmtMoney(totalDepositsSum, { raw: true })})
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full bg-[#F43F5E]" />
              Withdrawals ({fmtMoney(totalWithdrawalsSum, { raw: true })})
            </span>
          </div>
        }
        filter={balFilter}
        onFilter={setBalFilter}
        filters={["1W", "1M", "All"]}
        footer={
          frameless ? (
            <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-white/[0.06] flex items-center justify-between text-[11px] tabular-nums">
              <span className="text-slate-400 font-medium">
                Deposited{" "}
                <span className="text-[#2563EB] dark:text-blue-400 font-semibold">
                  {hasBalanceSeries ? fmtMoney(totalDepositsSum, { raw: true }) : "—"}
                </span>
              </span>
              <span className="font-semibold text-rose-500">
                {hasBalanceSeries
                  ? `Withdrawn ${fmtMoney(totalWithdrawalsSum, { raw: true })}`
                  : "No activity yet"}
              </span>
            </div>
          ) : undefined
        }
      >
        {loading ? (
          <ChartSkeleton />
        ) : !hasBalanceSeries ? (
          <EmptyChartHint message="Syncs broker deposits and withdrawals directly from MT5." />
        ) : (
          <div
            className={`${frameless ? "min-h-[235px] h-[235px] lg:h-auto flex-1 flex flex-col" : "flex-1 min-h-[250px] h-[250px] md:h-auto flex flex-col"} w-full transition-[filter,opacity] duration-200 ${
              hideBalance || hideOnlyBalance || percentageOnly
                ? "blur-[6px] select-none pointer-events-none opacity-75"
                : ""
            }`}
          >
            <ResponsiveContainer width="100%" height="100%" minHeight={frameless ? 235 : 250}>
              <AreaChart
                data={filteredData}
                margin={{ top: 8, right: 8, left: -12, bottom: 2 }}
              >
                <defs>
                  <linearGradient id="tfDepositsGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#2563EB" stopOpacity={0.44} />
                    <stop offset="50%" stopColor="#2563EB" stopOpacity={0.18} />
                    <stop offset="100%" stopColor="#2563EB" stopOpacity={0.01} />
                  </linearGradient>
                  <linearGradient id="tfWithdrawalsGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#F43F5E" stopOpacity={0.38} />
                    <stop offset="55%" stopColor="#F43F5E" stopOpacity={0.14} />
                    <stop offset="100%" stopColor="#F43F5E" stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  vertical={false}
                  stroke={isDark ? "rgba(255,255,255,0.06)" : "rgba(148,163,184,0.16)"}
                  strokeDasharray="3 3"
                />
                <XAxis
                  dataKey="date"
                  tick={tickStyle}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={26}
                  dy={4}
                />
                <YAxis
                  width={52}
                  domain={[domainMin, domainMax]}
                  tick={tickStyle}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={formatCompactAxis}
                />
                <Tooltip
                  cursor={{
                    stroke: isDark ? "rgba(255,255,255,0.2)" : "rgba(15,23,42,0.18)",
                    strokeWidth: 1,
                    strokeDasharray: "3 3",
                  }}
                  content={<CashflowTooltip />}
                />
                <Area
                  type="monotone"
                  dataKey="grossDeposits"
                  stroke="#2563EB"
                  strokeWidth={2.3}
                  strokeLinecap="round"
                  fill="url(#tfDepositsGrad)"
                  dot={(props: any) => {
                    const { cx, cy, payload, index } = props;
                    if (payload?.depositedToday > 0) {
                      return (
                        <circle
                          key={`dep-${index}`}
                          cx={cx}
                          cy={cy}
                          r={4}
                          fill="#2563EB"
                          stroke={isDark ? "#17171A" : "#FFFFFF"}
                          strokeWidth={1.75}
                        />
                      );
                    }
                    return <g key={`dep-empty-${index}`} />;
                  }}
                  activeDot={{
                    r: 5,
                    strokeWidth: 2,
                    stroke: isDark ? "#17171A" : "#FFFFFF",
                    fill: "#2563EB",
                  }}
                  isAnimationActive={true}
                  animationBegin={70}
                  animationDuration={950}
                  animationEasing="ease-out"
                />
                <Area
                  type="monotone"
                  dataKey="totalWithdrawn"
                  stroke="#F43F5E"
                  strokeWidth={2.2}
                  strokeLinecap="round"
                  fill="url(#tfWithdrawalsGrad)"
                  dot={(props: any) => {
                    const { cx, cy, payload, index } = props;
                    if (payload?.withdrawnToday > 0) {
                      return (
                        <circle
                          key={`wd-${index}`}
                          cx={cx}
                          cy={cy}
                          r={4}
                          fill="#F43F5E"
                          stroke={isDark ? "#17171A" : "#FFFFFF"}
                          strokeWidth={1.75}
                        />
                      );
                    }
                    return <g key={`wd-empty-${index}`} />;
                  }}
                  activeDot={{
                    r: 5,
                    strokeWidth: 2,
                    stroke: isDark ? "#17171A" : "#FFFFFF",
                    fill: "#F43F5E",
                  }}
                  isAnimationActive={true}
                  animationBegin={110}
                  animationDuration={1050}
                  animationEasing="ease-out"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </ChartCard>
    );
  }

  if (cardId === "drawdown") {
    const chartColor = "#E11D48";
    const filteredData = getFilteredData(drawdownData, ddFilter);
    return (
      <ChartCard
        title="Drawdown"
        legend={
          <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
            <span
              className="w-2 h-2 rounded-full"
              style={{ backgroundColor: chartColor }}
            />
            Max Drawdown Curve
          </div>
        }
        filter={ddFilter}
        onFilter={isStarter ? () => navigate("/upgrade") : setDdFilter}
        filters={["1W", "1M", "All"]}
        isLocked={isStarter}
        lockedOverlay={
          <div className="backdrop-blur-md bg-white/95 dark:bg-[#1A1A1E]/95 border border-slate-200/80 dark:border-white/15 px-3.5 py-2.5 rounded-2xl shadow-xl flex items-center justify-between gap-3 max-w-[340px] w-full">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-white/[0.08] border border-slate-200/70 dark:border-white/10 text-slate-700 dark:text-neutral-200 flex items-center justify-center shrink-0">
                <IconlyLock set="curved" primaryColor="currentColor" size={16} stroke="bold" />
              </div>
              <div className="min-w-0 flex flex-col justify-center">
                <span className="btn-shine text-[13px] font-bold leading-tight">
                  Drawdown Analysis
                </span>
                <p className="text-[10px] font-semibold text-slate-400 dark:text-neutral-400 mt-0.5">
                  Pro &amp; Elite
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate("/upgrade")}
              className="tactile-blue-pill h-8 px-4 rounded-full text-[11.5px] font-bold shrink-0 inline-flex items-center justify-center cursor-pointer"
            >
              Upgrade
            </button>
          </div>
        }
      >
        {loading ? (
          <ChartSkeleton />
        ) : !hasData && !isStarter ? (
          <EmptyChartHint message="Measures peak-to-trough equity drawdown." />
        ) : (
          <div
            className={`flex-1 min-h-[250px] h-[250px] md:h-auto w-full flex flex-col transition-[filter,opacity] duration-200 ${
              hideBalance || percentageOnly
                ? "blur-[6px] select-none pointer-events-none opacity-75"
                : ""
            }`}
          >
            <ResponsiveContainer width="100%" height="100%" minHeight={250}>
              <AreaChart
                data={filteredData.length > 0 ? filteredData : [{ date: 'Nov 12', value: -140 }, { date: 'Nov 19', value: -280 }, { date: 'Nov 25', value: 0 }]}
                margin={{ top: 6, right: 8, left: -6, bottom: 2 }}
              >
                <defs>
                  <linearGradient id="tfDdGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor={chartColor} stopOpacity={0.52} />
                    <stop offset="45%" stopColor={chartColor} stopOpacity={0.26} />
                    <stop offset="80%" stopColor={chartColor} stopOpacity={0.08} />
                    <stop offset="100%" stopColor={chartColor} stopOpacity={0.01} />
                  </linearGradient>
                </defs>
                <CartesianGrid
                  vertical={false}
                  stroke={isDark ? "rgba(255,255,255,0.05)" : "rgba(148,163,184,0.16)"}
                  strokeDasharray="3 3"
                />
                <XAxis
                  dataKey="date"
                  tick={tickStyle}
                  axisLine={false}
                  tickLine={false}
                  minTickGap={22}
                />
                <YAxis
                  width={62}
                  tick={tickStyle}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => fmtMoney(v, { raw: true })}
                />
                <Tooltip
                  cursor={{
                    stroke: isDark ? "rgba(255,255,255,0.2)" : "rgba(15,23,42,0.18)",
                    strokeWidth: 1,
                    strokeDasharray: "3 3",
                  }}
                  contentStyle={dynamicTooltipStyle}
                  itemStyle={tooltipItemStyle}
                  labelStyle={tooltipLabelStyle}
                  formatter={(value: any) => [
                    fmtMoney(Number(value), { raw: true }),
                    "Drawdown",
                  ]}
                />
                <ReferenceLine
                  y={0}
                  stroke={isDark ? "rgba(255,255,255,0.12)" : "#cbd5e1"}
                  strokeDasharray="3 3"
                />
                <Area
                  type="monotone"
                  dataKey="value"
                  stroke={chartColor}
                  strokeWidth={2.4}
                  strokeLinecap="round"
                  fill="url(#tfDdGrad)"
                  dot={false}
                  activeDot={{
                    r: 5,
                    strokeWidth: 2.5,
                    stroke: isDark ? "#17171A" : "#FFFFFF",
                    fill: chartColor,
                  }}
                  isAnimationActive={true}
                  animationBegin={80}
                  animationDuration={1100}
                  animationEasing="ease-out"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        )}
      </ChartCard>
    );
  }

  if (cardId === "trade-duration") {
    return (
      <ChartCard
        title="Trade Duration Performance"
        legend={
          <div className="flex items-center gap-3 text-[11px] font-medium text-slate-400">
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: profitColor }} />
              Profit
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: lossColor }} />
              Loss
            </span>
          </div>
        }
        isLocked={isStarter}
        lockedOverlay={
          <div className="backdrop-blur-md bg-white/95 dark:bg-[#1A1A1E]/95 border border-slate-200/80 dark:border-white/15 px-3.5 py-2.5 rounded-2xl shadow-xl flex items-center justify-between gap-3 max-w-[340px] w-full">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-xl bg-slate-100 dark:bg-white/[0.08] border border-slate-200/70 dark:border-white/10 text-slate-700 dark:text-neutral-200 flex items-center justify-center shrink-0">
                <IconlyLock set="curved" primaryColor="currentColor" size={16} stroke="bold" />
              </div>
              <div className="min-w-0 flex flex-col justify-center">
                <span className="btn-shine text-[13px] font-bold leading-tight">
                  Trade Duration
                </span>
                <p className="text-[10px] font-semibold text-slate-400 dark:text-neutral-400 mt-0.5">
                  Pro &amp; Elite
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate("/upgrade")}
              className="tactile-blue-pill h-8 px-4 rounded-full text-[11.5px] font-bold shrink-0 inline-flex items-center justify-center cursor-pointer"
            >
              Upgrade
            </button>
          </div>
        }
      >
        {loading ? (
          <ChartSkeleton />
        ) : !hasData && !isStarter ? (
          <EmptyChartHint message="Compare trade hold time against P&L." />
        ) : (
          <div
            className={`flex-1 min-h-[250px] h-[250px] md:h-auto w-full flex flex-col transition-[filter,opacity] duration-200 ${
              hideBalance || percentageOnly
                ? "blur-[6px] select-none pointer-events-none opacity-75"
                : ""
            }`}
          >
            <ResponsiveContainer width="100%" height="100%" minHeight={250}>
              <ScatterChart margin={{ top: 10, right: 10, left: -6, bottom: 2 }}>
                <CartesianGrid
                  vertical={false}
                  stroke={isDark ? "rgba(255,255,255,0.05)" : "rgba(148,163,184,0.16)"}
                  strokeDasharray="3 3"
                />
                <XAxis
                  dataKey="dur"
                  type="number"
                  tick={tickStyle}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) =>
                    v < 60
                      ? `${v}s`
                      : v < 3600
                      ? `${Math.floor(v / 60)}m`
                      : `${(v / 3600).toFixed(1)}h`
                  }
                />
                <YAxis
                  width={62}
                  dataKey="pnl"
                  type="number"
                  tick={tickStyle}
                  axisLine={false}
                  tickLine={false}
                  tickFormatter={(v) => fmtMoney(v, { raw: true })}
                />
                <Tooltip
                  cursor={{ strokeDasharray: "3 3", stroke: isDark ? "rgba(255,255,255,0.22)" : "rgba(15,23,42,0.22)" }}
                  content={({ active, payload }: any) => {
                    if (!active || !payload || !payload.length) return null;
                    const pt = payload[0]?.payload;
                    if (!pt) return null;
                    const durVal = Number(pt.dur || 0);
                    const durFormatted =
                      durVal < 60
                        ? `${durVal}s`
                        : durVal < 3600
                        ? `${Math.floor(durVal / 60)}m ${durVal % 60}s`
                        : `${Math.floor(durVal / 3600)}h ${Math.floor((durVal % 3600) / 60)}m`;
                    const pnlVal = Number(pt.pnl || 0);
                    const isPositive = pnlVal >= 0;
                    return (
                      <div
                        className={`px-3.5 py-2.5 rounded-2xl border text-[12px] space-y-1.5 min-w-[168px] ${
                          isDark
                            ? "bg-[#16161B] border-white/15 text-white shadow-[0_16px_36px_rgba(0,0,0,0.55)]"
                            : "bg-white border-slate-300 text-slate-900 shadow-[0_16px_36px_-6px_rgba(15,23,42,0.18),0_4px_12px_-2px_rgba(15,23,42,0.08)]"
                        }`}
                      >
                        <div className="flex items-center justify-between gap-3">
                          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-slate-700 dark:text-neutral-200">
                            <span
                              className="w-2 h-2 rounded-full shrink-0"
                              style={{ backgroundColor: isPositive ? profitColor : lossColor }}
                            />
                            {pt.symbol || "Trade"}
                          </span>
                          <span className="text-[10.5px] font-semibold text-slate-400 tabular-nums">
                            {durFormatted}
                          </span>
                        </div>
                        <div className="flex items-center justify-between gap-4 pt-1 border-t border-slate-100 dark:border-white/[0.08]">
                          <span className="text-[11px] font-medium text-slate-500 dark:text-neutral-400">
                            Trade P&amp;L
                          </span>
                          <span
                            className={`text-[13.5px] font-extrabold tabular-nums ${
                              isPositive ? tradingTheme.profitText : tradingTheme.lossText
                            }`}
                          >
                            {fmtMoney(pnlVal, { showSign: true, raw: true })}
                          </span>
                        </div>
                      </div>
                    );
                  }}
                />
                <ReferenceLine
                  y={0}
                  stroke={isDark ? "rgba(255,255,255,0.12)" : "#cbd5e1"}
                  strokeDasharray="4 4"
                />
                <Scatter
                  data={scatterData.profit}
                  fill={profitColor}
                  opacity={0.85}
                  isAnimationActive={true}
                  animationBegin={110}
                  animationDuration={850}
                  animationEasing="ease-out"
                />
                <Scatter
                  data={scatterData.loss}
                  fill={lossColor}
                  opacity={0.85}
                  isAnimationActive={true}
                  animationBegin={150}
                  animationDuration={850}
                  animationEasing="ease-out"
                />
              </ScatterChart>
            </ResponsiveContainer>
          </div>
        )}
      </ChartCard>
    );
  }

  return null;
}
