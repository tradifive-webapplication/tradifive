export interface TradeRecordLike {
  id?: string;
  ticket?: string | number | null;
  symbol?: string | null;
  profit?: number | string | null;
  trade_type?: string | null;
  type?: string | null;
  direction?: string | null;
  lot_size?: number | string | null;
  volume?: number | string | null;
  open_price?: number | string | null;
  entry_price?: number | string | null;
  stop_loss?: number | string | null;
  sl?: number | string | null;
  take_profit?: number | string | null;
  tp?: number | string | null;
  opened_at?: string | null;
  closed_at?: string | null;
  created_at?: string | null;
  is_pending?: boolean | null;
  status?: string | null;
  discipline_score?: number | null;
}

export function isCashflowRecord(trade: TradeRecordLike | null | undefined): boolean {
  if (!trade) return false;
  const src = String((trade as any).source || '').toLowerCase();
  const st = String(trade.status || '').toLowerCase();
  const sym = String(trade.symbol || '').toUpperCase();
  return src === 'metaapi_cashflow' || st === 'cashflow' || sym === 'DEPOSIT' || sym === 'WITHDRAWAL';
}

export function isClosedTrade(trade: TradeRecordLike | null | undefined): boolean {
  if (!trade) return false;
  if (isCashflowRecord(trade)) return false;
  if (trade.is_pending) return false;
  if (String(trade.symbol || '').toUpperCase() === 'DISCIPLINE_HOLD') return false;
  return Boolean(trade.closed_at);
}

export function isOpenPosition(trade: TradeRecordLike | null | undefined): boolean {
  if (!trade) return false;
  if (isCashflowRecord(trade)) return false;
  return !trade.closed_at && !trade.is_pending;
}

export function sortTradesMostRecentClosedFirst<T extends TradeRecordLike>(trades: T[]): T[] {
  return [...trades].sort((a, b) => {
    const aClosed = a.closed_at ? new Date(a.closed_at).getTime() : -Infinity;
    const bClosed = b.closed_at ? new Date(b.closed_at).getTime() : -Infinity;
    if (aClosed !== bClosed) return bClosed - aClosed;
    const aTime = new Date(a.opened_at || a.created_at || 0).getTime();
    const bTime = new Date(b.opened_at || b.created_at || 0).getTime();
    return bTime - aTime;
  });
}

export function computeTradingMetrics<T extends TradeRecordLike>(trades: T[]) {
  const closedTrades = trades.filter(isClosedTrade);
  const openTrades = trades.filter(isOpenPosition);

  const winningTrades = closedTrades.filter((t) => Number(t.profit || 0) > 0);
  const losingTrades = closedTrades.filter((t) => Number(t.profit || 0) < 0);
  const evenTrades = closedTrades.filter((t) => Number(t.profit || 0) === 0);

  const totalWins = winningTrades.length;
  const totalLosses = losingTrades.length;
  const totalEvens = evenTrades.length;
  const decisiveCount = totalWins + totalLosses;

  const grossProfit = winningTrades.reduce((acc, t) => acc + Number(t.profit || 0), 0);
  const grossLoss = Math.abs(
    losingTrades.reduce((acc, t) => acc + Number(t.profit || 0), 0)
  );
  const netClosedProfit = closedTrades.reduce((acc, t) => acc + Number(t.profit || 0), 0);
  const totalNetProfit = trades.reduce((acc, t) => acc + Number(t.profit || 0), 0);

  const avgWin = totalWins > 0 ? grossProfit / totalWins : 0;
  const avgLoss = totalLosses > 0 ? grossLoss / totalLosses : 0;
  const avgWinLossRatio = avgLoss > 0 ? Number((avgWin / avgLoss).toFixed(2)) : 0;

  // Win rate computed over decisive closed trades so breakeven holds don't skew edge %
  const winRate = decisiveCount > 0 ? Math.round((totalWins / decisiveCount) * 100) : 0;

  // Profit factor: null when zero losses (infinite if grossProfit > 0, or N/A if 0/0)
  const profitFactor =
    grossLoss > 0 ? Number((grossProfit / grossLoss).toFixed(2)) : null;

  const sortedClosed = sortTradesMostRecentClosedFirst(closedTrades);
  const lastClosedTrade = sortedClosed.length > 0 ? sortedClosed[0] : null;

  return {
    closedTrades,
    openTrades,
    winningTrades,
    losingTrades,
    evenTrades,
    totalWins,
    totalLosses,
    totalEvens,
    decisiveCount,
    grossProfit,
    grossLoss,
    netClosedProfit,
    totalNetProfit,
    avgWin,
    avgLoss,
    avgWinLossRatio,
    winRate,
    profitFactor,
    lastClosedTrade,
  };
}

export function computeOpenRiskPct(openPositions: TradeRecordLike[]): number | null {
  if (!openPositions.length) return 0;
  let hasValidSl = true;
  let totalRiskSum = 0;

  for (const t of openPositions) {
    const sl = Number(t.stop_loss ?? t.sl ?? 0);
    const entry = Number(t.open_price ?? t.entry_price ?? 0);
    if (!sl || !entry || sl <= 0 || entry <= 0) {
      hasValidSl = false;
      break;
    }
    const riskDiff = Math.abs(entry - sl);
    totalRiskSum += (riskDiff / entry) * 100;
  }

  return hasValidSl ? Number(totalRiskSum.toFixed(2)) : null;
}

export function resolveTradeDirection(trade: TradeRecordLike | null | undefined): string {
  return String(trade?.trade_type || trade?.type || trade?.direction || '').toUpperCase();
}

export interface StreakStats {
  currentDayCount: number;
  currentDayType: 'win' | 'loss' | 'none';
  maxWinDays: number;
  maxLossDays: number;
  currentTradeCount: number;
  currentTradeType: 'win' | 'loss' | 'none';
  maxWinTrades: number;
  maxLossTrades: number;
}

/**
 * Computes consecutive winning/losing streaks by trading day and by closed trade.
 * Excludes pending orders, cashflows, open positions, and breakeven (0 P&L) fills.
 */
export function computeStreakStats<T extends TradeRecordLike>(trades: T[]): StreakStats {
  const closed = trades
    .filter(isClosedTrade)
    .sort((a, b) => {
      const aMs = new Date(a.closed_at || a.opened_at || a.created_at || 0).getTime();
      const bMs = new Date(b.closed_at || b.opened_at || b.created_at || 0).getTime();
      if (aMs !== bMs) return aMs - bMs;
      const aTicket = Number(a.ticket || 0);
      const bTicket = Number(b.ticket || 0);
      if (!Number.isNaN(aTicket) && !Number.isNaN(bTicket) && aTicket !== bTicket) {
        return aTicket - bTicket;
      }
      return String(a.id || '').localeCompare(String(b.id || ''));
    });

  let currentTradeCount = 0;
  let currentTradeType: 'win' | 'loss' | 'none' = 'none';
  let maxWinTrades = 0;
  let maxLossTrades = 0;

  const dailyTotals = new Map<string, number>();

  for (const t of closed) {
    const p = Number(t.profit || 0);
    if (p !== 0) {
      const kind: 'win' | 'loss' = p > 0 ? 'win' : 'loss';
      if (currentTradeType === kind) {
        currentTradeCount += 1;
      } else {
        currentTradeType = kind;
        currentTradeCount = 1;
      }
      if (kind === 'win' && currentTradeCount > maxWinTrades) maxWinTrades = currentTradeCount;
      if (kind === 'loss' && currentTradeCount > maxLossTrades) maxLossTrades = currentTradeCount;
    }

    const rawDate = t.closed_at || t.opened_at || t.created_at;
    if (!rawDate) continue;
    const d = new Date(rawDate);
    if (isNaN(d.getTime())) continue;
    const dayKey = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
      d.getDate()
    ).padStart(2, '0')}`;
    dailyTotals.set(dayKey, (dailyTotals.get(dayKey) || 0) + p);
  }

  let currentDayCount = 0;
  let currentDayType: 'win' | 'loss' | 'none' = 'none';
  let maxWinDays = 0;
  let maxLossDays = 0;

  const sortedDays = Array.from(dailyTotals.entries()).sort((a, b) => a[0].localeCompare(b[0]));
  for (const [, dayPnl] of sortedDays) {
    if (dayPnl === 0) continue;
    const kind: 'win' | 'loss' = dayPnl > 0 ? 'win' : 'loss';
    if (currentDayType === kind) {
      currentDayCount += 1;
    } else {
      currentDayType = kind;
      currentDayCount = 1;
    }
    if (kind === 'win' && currentDayCount > maxWinDays) maxWinDays = currentDayCount;
    if (kind === 'loss' && currentDayCount > maxLossDays) maxLossDays = currentDayCount;
  }

  return {
    currentDayCount,
    currentDayType,
    maxWinDays,
    maxLossDays,
    currentTradeCount,
    currentTradeType,
    maxWinTrades,
    maxLossTrades,
  };
}
