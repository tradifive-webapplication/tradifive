import React, { useMemo } from "react";
import { useTradingTheme } from "@/hooks/useTradingTheme";
import {
  Area,
  AreaChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  CartesianGrid,
  ReferenceLine,
} from "recharts";

interface PerformanceChartProps {
  trades: any[];
  isDark: boolean;
  currencySymbol?: string;
}

function computeNiceScale(minVal: number, maxVal: number) {
  const low = Math.min(0, minVal);
  const high = Math.max(0, maxVal);
  const rawSpan = high - low || 100;
  const roughStep = rawSpan / 4;
  const mag = Math.pow(10, Math.floor(Math.log10(roughStep)));
  const norm = roughStep / mag;
  const niceNorm = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 2.5 ? 2.5 : norm <= 5 ? 5 : 10;
  const step = niceNorm * mag;

  const niceMax = high === 0 ? 0 : Math.ceil(high / step) * step;

  // If the negative dip is small relative to `step`, pad tightly instead of adding a huge empty negative band
  let domainMin = 0;
  let tickStart = 0;
  if (low < 0) {
    if (Math.abs(low) < step * 0.35) {
      const subStep = step / 4;
      domainMin = Math.floor(low / subStep) * subStep;
      tickStart = 0;
    } else {
      domainMin = Math.floor(low / step) * step;
      tickStart = domainMin;
    }
  }

  const ticks: number[] = [];
  for (let v = tickStart; v <= niceMax + step * 0.001; v += step) {
    ticks.push(Math.round(v * 100) / 100);
  }
  return { domain: [domainMin, niceMax] as [number, number], ticks };
}

function formatAxisCurrency(val: number, sym: string): string {
  const abs = Math.abs(val);
  const sign = val < 0 ? "-" : "";
  if (abs === 0) return `${sym}0`;
  if (abs >= 1000) {
    const k = abs / 1000;
    return `${sign}${sym}${Number.isInteger(k) ? k : k.toFixed(1)}k`;
  }
  return `${sign}${sym}${abs.toFixed(0)}`;
}

function formatTooltipCurrency(val: number, sym: string): string {
  const abs = Math.abs(val);
  const sign = val < 0 ? "-" : val > 0 ? "+" : "";
  return `${sign}${sym}${abs.toLocaleString("en-US", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export default function PerformanceChart({
  trades,
  isDark,
  currencySymbol = "$",
}: PerformanceChartProps) {
  const { data, domain, ticks } = useMemo(() => {
    const sorted = [...(trades || [])]
      .filter((t) => t.closed_at)
      .sort(
        (a, b) =>
          new Date(a.closed_at).getTime() - new Date(b.closed_at).getTime()
      );

    if (sorted.length === 0) {
      return {
        data: [{ idx: 0, label: "Today", fullDate: "Today", profit: 0, delta: 0, symbol: "" }],
        domain: [0, 100] as [number, number],
        ticks: [0, 50, 100],
      };
    }

    let cumulative = 0;
    let minP = 0;
    let maxP = 0;

    const firstDate = new Date(sorted[0].closed_at);
    const startLabel = firstDate.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
    });

    const points = sorted.map((t, i) => {
      const p = Number(t.profit || 0);
      cumulative = Math.round((cumulative + p) * 100) / 100;
      if (cumulative < minP) minP = cumulative;
      if (cumulative > maxP) maxP = cumulative;
      const dt = new Date(t.closed_at);
      return {
        idx: i + 1,
        label: dt.toLocaleDateString("en-US", { month: "short", day: "numeric" }),
        fullDate: dt.toLocaleDateString("en-US", {
          month: "short",
          day: "numeric",
          hour: "numeric",
          minute: "2-digit",
        }),
        profit: cumulative,
        delta: p,
        symbol: t.symbol || "",
      };
    });

    const series = [
      {
        idx: 0,
        label: startLabel,
        fullDate: "Start",
        profit: 0,
        delta: 0,
        symbol: "",
      },
      ...points,
    ];

    const scale = computeNiceScale(minP, maxP);
    return { data: series, domain: scale.domain, ticks: scale.ticks };
  }, [trades]);

  const { config: tradingTheme } = useTradingTheme();
  const finalProfit = data.length > 0 ? data[data.length - 1].profit : 0;
  const strokeColor =
    finalProfit < 0
      ? isDark
        ? tradingTheme.lossHexDark
        : tradingTheme.lossHex
      : isDark
      ? tradingTheme.profitHexDark
      : tradingTheme.profitHex;
  const gradientId =
    finalProfit < 0 ? "tfEquityLoss" : "tfEquityProfit";

  const CustomTooltip = ({ active, payload }: any) => {
    if (!active || !payload || !payload.length) return null;
    const pt = payload[0].payload;
    return (
      <div
        className={`px-3.5 py-2.5 rounded-2xl border text-[12px] backdrop-blur-md ${
          isDark
            ? "bg-[#16161B]/95 border-white/12 text-white shadow-[0_14px_32px_rgba(0,0,0,0.45)]"
            : "bg-white/95 border-slate-200/90 text-slate-900 shadow-[0_12px_30px_-6px_rgba(15,23,42,0.12),0_4px_10px_-2px_rgba(15,23,42,0.05)]"
        }`}
      >
        <p className="text-[10.5px] text-slate-400 dark:text-neutral-400 font-semibold">{pt.fullDate}</p>
        <p className="text-[14.5px] font-bold tabular-nums mt-0.5 text-slate-900 dark:text-white">
          {formatTooltipCurrency(pt.profit, currencySymbol)}
        </p>
        {pt.fullDate !== "Start" && (
          <p className="text-[11px] text-slate-500 dark:text-neutral-400 tabular-nums mt-0.5 flex items-center gap-1">
            {pt.symbol ? <span className="font-semibold text-slate-600 dark:text-neutral-300">{pt.symbol} ·</span> : null}
            <span
              className={
                pt.delta >= 0
                  ? `${tradingTheme.profitText} font-semibold`
                  : `${tradingTheme.lossText} font-semibold`
              }
            >
              {formatTooltipCurrency(pt.delta, currencySymbol)}
            </span>
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="w-full h-full min-h-[235px] flex-1 select-none outline-none focus:outline-none focus:ring-0">
      <ResponsiveContainer width="100%" height="100%" minHeight={235}>
        <AreaChart
          data={data}
          margin={{ top: 8, right: 8, left: -12, bottom: 0 }}
          accessibilityLayer={false}
        >
          <defs>
            <linearGradient id="tfEquityProfit" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity={0.5} />
              <stop offset="45%" stopColor={strokeColor} stopOpacity={0.25} />
              <stop offset="80%" stopColor={strokeColor} stopOpacity={0.08} />
              <stop offset="100%" stopColor={strokeColor} stopOpacity={0.01} />
            </linearGradient>
            <linearGradient id="tfEquityLoss" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity={0.5} />
              <stop offset="45%" stopColor={strokeColor} stopOpacity={0.25} />
              <stop offset="80%" stopColor={strokeColor} stopOpacity={0.08} />
              <stop offset="100%" stopColor={strokeColor} stopOpacity={0.01} />
            </linearGradient>
            <linearGradient id="tfEquityFlat" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={strokeColor} stopOpacity={0.26} />
              <stop offset="100%" stopColor={strokeColor} stopOpacity={0.01} />
            </linearGradient>
          </defs>

          <CartesianGrid
            vertical={false}
            stroke={isDark ? "rgba(255,255,255,0.06)" : "rgba(15,23,42,0.06)"}
          />

          <ReferenceLine
            y={0}
            stroke={isDark ? "rgba(255,255,255,0.12)" : "rgba(15,23,42,0.12)"}
            strokeDasharray="2 3"
          />

          <XAxis
            dataKey="idx"
            axisLine={false}
            tickLine={false}
            interval="preserveStartEnd"
            minTickGap={48}
            tickFormatter={(val) => data[Number(val)]?.label ?? ""}
            tick={{
              fill: isDark ? "#71717A" : "#94A3B8",
              fontSize: 11,
              fontWeight: 500,
            }}
            dy={8}
          />

          <YAxis
            domain={domain}
            ticks={ticks}
            axisLine={false}
            tickLine={false}
            width={54}
            tick={{
              fill: isDark ? "#71717A" : "#94A3B8",
              fontSize: 11,
              fontWeight: 500,
              fontFamily: "ui-monospace, SFMono-Regular, Menlo, monospace",
            }}
            tickFormatter={(val) => formatAxisCurrency(val, currencySymbol)}
          />

          <Tooltip
            content={<CustomTooltip />}
            isAnimationActive={false}
            cursor={{
              stroke: isDark ? "rgba(255,255,255,0.18)" : "rgba(15,23,42,0.18)",
              strokeWidth: 1,
              strokeDasharray: "3 3",
            }}
          />

          <Area
            type="monotone"
            dataKey="profit"
            stroke={strokeColor}
            strokeWidth={2.4}
            strokeLinecap="round"
            fillOpacity={1}
            fill={`url(#${gradientId})`}
            dot={false}
            activeDot={{
              r: 5,
              strokeWidth: 2.5,
              stroke: isDark ? "#17171A" : "#FFFFFF",
              fill: strokeColor,
            }}
            isAnimationActive={true}
            animationBegin={60}
            animationDuration={1150}
            animationEasing="ease-out"
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}
