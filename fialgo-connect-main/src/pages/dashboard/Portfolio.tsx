import React, { useMemo } from 'react';
import {
  Wallet,
  PieChart,
  ArrowUpRight,
  ArrowDownRight,
  Activity,
  Link2,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { Link } from 'react-router-dom';
import { useDashboardData } from '@/hooks/useDashboardData';
import { useMarket } from '@/contexts/MarketContext';

const GlassCard = ({
  children,
  className = '',
  noPadding = false,
}: {
  children: React.ReactNode;
  className?: string;
  noPadding?: boolean;
}) => (
  <motion.div
    initial={{ opacity: 0, y: 16 }}
    animate={{ opacity: 1, y: 0 }}
    transition={{ duration: 0.35 }}
    className={`bg-gradient-to-b from-[#F8F9FC] to-[#FFFFFF] border-2 border-white rounded-[22px] ${
      noPadding ? '' : 'p-5'
    } shadow-[0_4px_7px_-5px_rgba(0,0,0,0.12),0_0_0_2px_#E2E8F0] transition-all dark:bg-none dark:bg-[#1E1E1E] dark:border-[1px] dark:border-white/5 dark:rounded-[20px] dark:shadow-none ${className}`}
  >
    {children}
  </motion.div>
);

const Portfolio = () => {
  const {
    balance,
    equity,
    drawdown,
    totalProfit,
    recentTrades,
    accountMetrics,
    isConnected,
    loading,
  } = useDashboardData();
  const { activeMarket } = useMarket();

  const currencySymbol = activeMarket === 'indian' ? '₹' : '$';
  const formatMoney = (val: number, showSign = false) => {
    const num = Number(val || 0);
    const absStr = Math.abs(num).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    });
    if (showSign) {
      return `${num >= 0 ? '+' : '-'}${currencySymbol}${absStr}`;
    }
    return `${num < 0 ? '-' : ''}${currencySymbol}${absStr}`;
  };

  const activePositions = useMemo(
    () => (recentTrades || []).filter((t: any) => !t.closed_at && !t.is_pending),
    [recentTrades]
  );

  const floatingPnl = useMemo(() => {
    if (isConnected && (equity !== 0 || balance !== 0)) {
      return equity - balance;
    }
    return activePositions.reduce((sum: number, p: any) => sum + Number(p.profit || 0), 0);
  }, [isConnected, equity, balance, activePositions]);

  const symbolBreakdown = useMemo(() => {
    const map = new Map<string, { symbol: string; count: number; pnl: number; lots: number }>();
    (recentTrades || []).forEach((t: any) => {
      const sym = String(t.symbol || 'UNKNOWN').toUpperCase();
      const existing = map.get(sym) || { symbol: sym, count: 0, pnl: 0, lots: 0 };
      existing.count += 1;
      existing.pnl += Number(t.profit || 0);
      existing.lots += Number(t.lot_size || 0);
      map.set(sym, existing);
    });
    const list = Array.from(map.values()).sort((a, b) => b.count - a.count);
    const totalCount = list.reduce((s, x) => s + x.count, 0) || 1;
    return list.slice(0, 4).map((x) => ({
      ...x,
      sharePct: Math.round((x.count / totalCount) * 100),
    }));
  }, [recentTrades]);

  const pnlPct =
    balance > 0 ? ((floatingPnl / balance) * 100).toFixed(2) : '0.00';

  return (
    <div className="space-y-5 animate-in fade-in duration-300">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-2">
        <div className="flex flex-col gap-1">
          <h1 className="text-[22px] font-bold tracking-tight text-slate-900 dark:text-white">
            Portfolio & Holdings
          </h1>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Real-time exposure, live broker equity, and open positions synced from your connected account.
          </p>
        </div>
        {!isConnected && !loading && (
          <Link
            to="/broker-connect"
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold shadow-sm transition-colors w-fit"
          >
            <Link2 size={14} />
            Connect Broker Account
          </Link>
        )}
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        <GlassCard>
          <div className="flex items-center gap-2 mb-3 text-slate-500 dark:text-slate-400">
            <Wallet className="w-4 h-4 text-indigo-500" />
            <h3 className="text-xs font-bold uppercase tracking-wider">Account Balance</h3>
          </div>
          <p className="text-3xl font-extrabold text-slate-900 dark:text-white mb-2 tabular-nums">
            {loading ? '—' : formatMoney(balance)}
          </p>
          <div
            className={`flex items-center gap-1.5 px-2.5 py-0.5 rounded-md w-fit ${
              floatingPnl >= 0
                ? 'text-emerald-600 dark:text-emerald-400 bg-emerald-50 dark:bg-emerald-500/10'
                : 'text-rose-600 dark:text-rose-400 bg-rose-50 dark:bg-rose-500/10'
            }`}
          >
            {floatingPnl >= 0 ? (
              <ArrowUpRight className="w-3.5 h-3.5" />
            ) : (
              <ArrowDownRight className="w-3.5 h-3.5" />
            )}
            <span className="text-xs font-bold tabular-nums">
              {floatingPnl >= 0 ? '+' : ''}
              {pnlPct}% floating ({formatMoney(floatingPnl, true)})
            </span>
          </div>
        </GlassCard>

        <GlassCard>
          <div className="flex items-center gap-2 mb-3 text-slate-500 dark:text-slate-400">
            <PieChart className="w-4 h-4 text-purple-500" />
            <h3 className="text-xs font-bold uppercase tracking-wider">Live Equity & Drawdown</h3>
          </div>
          <p className="text-3xl font-extrabold text-slate-900 dark:text-white mb-2 tabular-nums">
            {loading ? '—' : formatMoney(equity)}
          </p>
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-white/5 px-2.5 py-0.5 rounded-md tabular-nums">
              DD: {drawdown.toFixed(2)}%
            </span>
            <span className="text-xs font-bold text-slate-600 dark:text-slate-400 bg-slate-100 dark:bg-white/5 px-2.5 py-0.5 rounded-md tabular-nums">
              Net Realized: {formatMoney(totalProfit, true)}
            </span>
          </div>
        </GlassCard>

        <GlassCard className="flex flex-col justify-between">
          <div className="flex items-center justify-between mb-2">
            <div className="flex items-center gap-2 text-slate-500 dark:text-slate-400">
              <Activity className="w-4 h-4 text-blue-500" />
              <h3 className="text-xs font-bold uppercase tracking-wider">Top Traded Pairs</h3>
            </div>
            <span className="text-[11px] font-semibold text-slate-400">
              {accountMetrics?.broker_server || (isConnected ? 'Live Sync' : 'Manual / Unlinked')}
            </span>
          </div>
          {symbolBreakdown.length > 0 ? (
            <div className="space-y-1.5">
              {symbolBreakdown.map((item) => (
                <div key={item.symbol} className="flex items-center justify-between text-xs">
                  <span className="font-bold text-slate-800 dark:text-slate-200">{item.symbol}</span>
                  <div className="flex items-center gap-2">
                    <span className="text-slate-400 tabular-nums">{item.sharePct}%</span>
                    <span
                      className={`font-bold tabular-nums ${
                        item.pnl >= 0 ? 'text-emerald-500' : 'text-rose-500'
                      }`}
                    >
                      {formatMoney(item.pnl, true)}
                    </span>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="py-2 text-xs text-slate-500 dark:text-slate-400">
              No synced trade history yet. Connect MT5 or import trades in Journal.
            </div>
          )}
        </GlassCard>
      </div>

      <GlassCard noPadding>
        <div className="px-5 py-4 border-b border-slate-100 dark:border-white/5 flex justify-between items-center">
          <h2 className="text-sm font-bold text-slate-900 dark:text-white">Active Positions</h2>
          <span className="text-xs font-bold text-blue-500 bg-blue-50 dark:bg-blue-500/10 px-2.5 py-1 rounded-md tabular-nums">
            {activePositions.length} {activePositions.length === 1 ? 'Open Trade' : 'Open Trades'}
          </span>
        </div>
        {activePositions.length === 0 ? (
          <div className="px-5 py-10 text-center">
            <p className="text-sm font-semibold text-slate-700 dark:text-slate-300">
              No active open positions
            </p>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              {isConnected
                ? 'Live positions from your MetaAPI bridge appear here automatically while trades are open.'
                : 'Connect your MT5 account via MetaAPI or log trades in the Trading Journal.'}
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/50 dark:bg-[#1E1E1E]/50 border-b border-slate-100 dark:border-white/5">
                  <th className="px-5 py-3 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Symbol</th>
                  <th className="px-5 py-3 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Type</th>
                  <th className="px-5 py-3 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Size</th>
                  <th className="px-5 py-3 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Entry Price</th>
                  <th className="px-5 py-3 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">Current Price</th>
                  <th className="px-5 py-3 text-[11px] font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider text-right">Unrealized P&L</th>
                </tr>
              </thead>
              <tbody className="text-sm divide-y divide-slate-100 dark:divide-white/5">
                {activePositions.map((pos: any) => {
                  const isBuy =
                    pos.trade_type === 0 ||
                    String(pos.trade_type || '').toUpperCase().includes('BUY');
                  const pnl = Number(pos.profit || 0);
                  return (
                    <tr
                      key={pos.id || pos.ticket}
                      className="hover:bg-slate-50 dark:hover:bg-white/[0.02] transition-colors"
                    >
                      <td className="px-5 py-3 font-bold text-slate-900 dark:text-white">
                        {pos.symbol}
                      </td>
                      <td className="px-5 py-3">
                        <span
                          className={`text-xs font-bold px-2 py-0.5 rounded-sm ${
                            isBuy
                              ? 'bg-emerald-100 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400'
                              : 'bg-rose-100 text-rose-700 dark:bg-rose-500/10 dark:text-rose-400'
                          }`}
                        >
                          {isBuy ? 'BUY' : 'SELL'}
                        </span>
                      </td>
                      <td className="px-5 py-3 font-medium text-slate-700 dark:text-slate-300 tabular-nums">
                        {Number(pos.lot_size || 0).toFixed(2)}
                      </td>
                      <td className="px-5 py-3 font-medium text-slate-700 dark:text-slate-300 tabular-nums">
                        {pos.open_price ?? pos.entry_price ?? '—'}
                      </td>
                      <td className="px-5 py-3 font-medium text-slate-700 dark:text-slate-300 tabular-nums">
                        {pos.close_price ?? pos.exit_price ?? '—'}
                      </td>
                      <td
                        className={`px-5 py-3 font-bold text-right tabular-nums ${
                          pnl >= 0 ? 'text-emerald-500' : 'text-rose-500'
                        }`}
                      >
                        {formatMoney(pnl, true)}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </GlassCard>
    </div>
  );
};

export default Portfolio;
