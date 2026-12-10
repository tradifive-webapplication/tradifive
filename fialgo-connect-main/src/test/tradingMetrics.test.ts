// @vitest-environment node
import { describe, it, expect } from 'vitest';
import {
  computeOpenRiskPct,
  computeStreakStats,
  computeTradingMetrics,
  isCashflowRecord,
  isClosedTrade,
  isOpenPosition,
  resolveTradeDirection,
  sortTradesMostRecentClosedFirst,
} from '@/lib/tradingMetrics';

describe('tradingMetrics', () => {
  it('distinguishes closed trades, open positions, pending orders, cashflows, and discipline holds', () => {
    const openTrade = { id: '1', symbol: 'XAUUSD', profit: 50, closed_at: null, is_pending: false };
    const pendingOrder = { id: '2', symbol: 'EURUSD', profit: 0, closed_at: null, is_pending: true };
    const noTradeHold = { id: '3', symbol: 'DISCIPLINE_HOLD', profit: 0, closed_at: '2026-12-01T12:00:00Z' };
    const cashflowDeposit = { id: 'cf-1', symbol: 'DEPOSIT', profit: 4852.98, closed_at: '2026-11-23T15:39:11Z', status: 'cashflow' };
    const cashflowWithdrawal = { id: 'cf-2', symbol: 'WITHDRAWAL', profit: -67.42, closed_at: '2026-11-27T15:14:40Z', status: 'cashflow' };
    const closedTrade = { id: '4', symbol: 'GBPUSD', profit: 120, closed_at: '2026-12-01T14:00:00Z' };

    expect(isCashflowRecord(cashflowDeposit)).toBe(true);
    expect(isCashflowRecord(cashflowWithdrawal)).toBe(true);
    expect(isCashflowRecord(closedTrade)).toBe(false);

    expect(isClosedTrade(openTrade)).toBe(false);
    expect(isClosedTrade(pendingOrder)).toBe(false);
    expect(isClosedTrade(noTradeHold)).toBe(false);
    expect(isClosedTrade(cashflowDeposit)).toBe(false);
    expect(isClosedTrade(cashflowWithdrawal)).toBe(false);
    expect(isClosedTrade(closedTrade)).toBe(true);

    expect(isOpenPosition(openTrade)).toBe(true);
    expect(isOpenPosition(pendingOrder)).toBe(false);
    expect(isOpenPosition(cashflowDeposit)).toBe(false);
    expect(isOpenPosition(closedTrade)).toBe(false);
  });

  it('orders closed trades descending with open NULL trades pushed last', () => {
    const trades = [
      { id: 'open-1', closed_at: null, opened_at: '2026-12-02T10:00:00Z' },
      { id: 'closed-old', closed_at: '2026-12-01T08:00:00Z' },
      { id: 'closed-new', closed_at: '2026-12-01T16:00:00Z' },
    ];
    const sorted = sortTradesMostRecentClosedFirst(trades);
    expect(sorted.map((t) => t.id)).toEqual(['closed-new', 'closed-old', 'open-1']);
  });

  it('computes win rate, breakevens, profit factor, and lastClosedTrade accurately', () => {
    const sampleTrades = [
      { id: 'open', symbol: 'NAS100', profit: 500, closed_at: null }, // excluded from closed metrics
      { id: 'hold', symbol: 'DISCIPLINE_HOLD', profit: 0, closed_at: '2026-12-01T12:00:00Z' },
      { id: 'even', symbol: 'XAUUSD', profit: 0, closed_at: '2026-12-01T11:00:00Z' },
      { id: 'w1', symbol: 'EURUSD', profit: 300, closed_at: '2026-12-01T13:00:00Z' },
      { id: 'w2', symbol: 'EURUSD', profit: 150, closed_at: '2026-12-01T15:00:00Z' },
      { id: 'l1', symbol: 'GBPUSD', profit: -150, closed_at: '2026-12-01T14:00:00Z' },
    ];

    const m = computeTradingMetrics(sampleTrades);
    expect(m.closedTrades).toHaveLength(4);
    expect(m.openTrades).toHaveLength(1);
    expect(m.totalWins).toBe(2);
    expect(m.totalLosses).toBe(1);
    expect(m.totalEvens).toBe(1);
    expect(m.winRate).toBe(67); // 2 decisive wins / 3 decisive closed trades
    expect(m.grossProfit).toBe(450);
    expect(m.grossLoss).toBe(150);
    expect(m.profitFactor).toBe(3);
    expect(m.avgWin).toBe(225);
    expect(m.avgLoss).toBe(150);
    expect(m.avgWinLossRatio).toBe(1.5);
    expect(m.lastClosedTrade?.id).toBe('w2');
  });

  it('returns null profitFactor when zero losing trades exist instead of fake numbers', () => {
    const m = computeTradingMetrics([
      { id: 'w1', symbol: 'XAUUSD', profit: 250, closed_at: '2026-12-01T10:00:00Z' },
    ]);
    expect(m.profitFactor).toBeNull();
    expect(m.winRate).toBe(100);
  });

  it('computes open risk using stop_loss/sl and returns null when any open position lacks stop loss', () => {
    expect(computeOpenRiskPct([])).toBe(0);
    expect(
      computeOpenRiskPct([
        { open_price: 2000, stop_loss: 1980 }, // 1% distance
        { entry_price: 100, sl: 98 }, // 2% distance
      ])
    ).toBe(3);
    expect(
      computeOpenRiskPct([{ open_price: 2000, stop_loss: null }])
    ).toBeNull();
  });

  it('resolves direction consistently across trade_type, type, and direction fields', () => {
    expect(resolveTradeDirection({ trade_type: 'sell' })).toBe('SELL');
    expect(resolveTradeDirection({ type: 'buy' })).toBe('BUY');
    expect(resolveTradeDirection({ direction: 'Short' })).toBe('SHORT');
  });

  it('computes active & max win/loss streaks across days and closed trades', () => {
    const streaks = computeStreakStats([
      { profit: 50, closed_at: '2026-11-24T10:00:00Z' },
      { profit: 30, closed_at: '2026-11-24T11:00:00Z' },
      { profit: 20, closed_at: '2026-11-25T10:00:00Z' },
      { profit: -10, closed_at: '2026-11-26T10:00:00Z' },
      { profit: -25, closed_at: '2026-11-26T11:00:00Z' },
    ]);
    expect(streaks.maxWinTrades).toBe(3);
    expect(streaks.maxLossTrades).toBe(2);
    expect(streaks.currentTradeCount).toBe(2);
    expect(streaks.currentTradeType).toBe('loss');
    expect(streaks.maxWinDays).toBe(2);
    expect(streaks.maxLossDays).toBe(1);
    expect(streaks.currentDayCount).toBe(1);
    expect(streaks.currentDayType).toBe('loss');
  });

  it('tie-breaks simultaneous close timestamps deterministically by ticket', () => {
    const streaks = computeStreakStats([
      { ticket: '100', profit: -40, closed_at: '2026-12-10T06:33:23.614Z' },
      { ticket: '101', profit: 50, closed_at: '2026-12-10T06:33:23.614Z' },
      { ticket: '102', profit: 60, closed_at: '2026-12-10T06:33:23.614Z' },
    ]);
    expect(streaks.currentTradeType).toBe('win');
    expect(streaks.currentTradeCount).toBe(2);
    expect(streaks.maxWinTrades).toBe(2);
    expect(streaks.maxLossTrades).toBe(1);
  });
});
