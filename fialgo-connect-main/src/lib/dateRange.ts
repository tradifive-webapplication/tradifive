export type JournalRangePreset =
  | "all"
  | "today"
  | "yesterday"
  | "7d"
  | "30d"
  | "this_month"
  | "last_month"
  | "custom";

export interface JournalDateRange {
  preset: JournalRangePreset;
  from: string | null; // Local YYYY-MM-DD (inclusive)
  to: string | null;   // Local YYYY-MM-DD (inclusive)
}

export const DEFAULT_JOURNAL_DATE_RANGE: JournalDateRange = {
  preset: "all",
  from: null,
  to: null,
};

/**
 * Formats a Date into local YYYY-MM-DD so calendar cells and date-range filters match 1:1.
 */
export function formatLocalDateKey(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function toLocalDateKey(ts?: string | null): string | null {
  if (!ts) return null;
  const d = new Date(ts);
  if (Number.isNaN(d.getTime())) return null;
  return formatLocalDateKey(d);
}

/**
 * Resolves inclusive local YYYY-MM-DD bounds for any preset or custom start/end pair.
 */
export function resolveDateRangeBounds(
  preset: JournalRangePreset,
  customFrom?: string | null,
  customTo?: string | null,
  now: Date = new Date()
): JournalDateRange {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayKey = formatLocalDateKey(today);

  switch (preset) {
    case "all":
      return { preset: "all", from: null, to: null };
    case "today":
      return { preset: "today", from: todayKey, to: todayKey };
    case "yesterday": {
      const y = new Date(today);
      y.setDate(y.getDate() - 1);
      const yKey = formatLocalDateKey(y);
      return { preset: "yesterday", from: yKey, to: yKey };
    }
    case "7d": {
      const start = new Date(today);
      start.setDate(start.getDate() - 6);
      return { preset: "7d", from: formatLocalDateKey(start), to: todayKey };
    }
    case "30d": {
      const start = new Date(today);
      start.setDate(start.getDate() - 29);
      return { preset: "30d", from: formatLocalDateKey(start), to: todayKey };
    }
    case "this_month": {
      const start = new Date(today.getFullYear(), today.getMonth(), 1);
      return { preset: "this_month", from: formatLocalDateKey(start), to: todayKey };
    }
    case "last_month": {
      const start = new Date(today.getFullYear(), today.getMonth() - 1, 1);
      const end = new Date(today.getFullYear(), today.getMonth(), 0);
      return {
        preset: "last_month",
        from: formatLocalDateKey(start),
        to: formatLocalDateKey(end),
      };
    }
    case "custom": {
      let from = customFrom?.trim() || null;
      let to = customTo?.trim() || null;
      if (from && to && from > to) {
        [from, to] = [to, from];
      }
      if (!from && !to) {
        return { preset: "all", from: null, to: null };
      }
      return { preset: "custom", from, to };
    }
  }
}

export function filterTradesByDateRange<
  T extends { closed_at?: string | null; opened_at?: string | null; created_at?: string | null }
>(trades: T[], range?: JournalDateRange | null): T[] {
  if (!range || range.preset === "all" || (!range.from && !range.to)) {
    return trades;
  }

  return trades.filter((t) => {
    const key = toLocalDateKey(t.closed_at || t.opened_at || t.created_at);
    if (!key) return false;
    if (range.from && key < range.from) return false;
    if (range.to && key > range.to) return false;
    return true;
  });
}

/**
 * Estimates historical ending balance as of `range.to` by subtracting trades & cashflows
 * that settled strictly after `range.to`. When `range.to` is unset or today, returns `currentBalance`.
 */
export function computeRangeEndBalance(
  currentBalance: number,
  allTrades: Array<{ closed_at?: string | null; opened_at?: string | null; created_at?: string | null; profit?: number | string | null }>,
  cashflows: Array<{ closed_at?: string | null; opened_at?: string | null; created_at?: string | null; profit?: number | string | null }>,
  range?: JournalDateRange | null
): number {
  if (!range || range.preset === "all" || !range.to) {
    return currentBalance;
  }

  let postRangeDelta = 0;
  for (const t of allTrades) {
    const key = toLocalDateKey(t.closed_at || t.opened_at || t.created_at);
    if (key && key > range.to) {
      postRangeDelta += Number(t.profit || 0);
    }
  }
  for (const cf of cashflows) {
    const key = toLocalDateKey(cf.closed_at || cf.opened_at || cf.created_at);
    if (key && key > range.to) {
      postRangeDelta += Number(cf.profit || 0);
    }
  }

  return Math.max(0, Number((currentBalance - postRangeDelta).toFixed(2)));
}

function formatShortDate(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  if (!y || !m || !d) return dateKey;
  const dt = new Date(y, m - 1, d);
  return dt.toLocaleDateString("en-US", { month: "short", day: "numeric" });
}

export function formatDateRangeLabel(range?: JournalDateRange | null): string {
  if (!range || range.preset === "all" || (!range.from && !range.to)) {
    return "All Dates";
  }
  switch (range.preset) {
    case "today":
      return "Today";
    case "yesterday":
      return "Yesterday";
    case "7d":
      return "Last 7D";
    case "30d":
      return "Last 30D";
    case "this_month":
      return "This Month";
    case "last_month":
      return "Last Month";
    case "custom": {
      if (range.from && range.to) {
        return range.from === range.to
          ? formatShortDate(range.from)
          : `${formatShortDate(range.from)} – ${formatShortDate(range.to)}`;
      }
      if (range.from) return `From ${formatShortDate(range.from)}`;
      if (range.to) return `Until ${formatShortDate(range.to)}`;
      return "All Dates";
    }
  }
}
