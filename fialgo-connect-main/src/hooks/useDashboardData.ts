import { useState, useEffect } from 'react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';
import { recordUserActivity } from '@/lib/activity';
import { createNotification } from '@/lib/notifications';
import { useTrading } from '@/contexts/TradingContext';
import { useMarket } from '@/contexts/MarketContext';
import { syncMetaApiAccount } from '@/lib/metaapiSync';

let lastGuardWatchdogAt = 0;
let activeGuardWatchdogOwners = 0;
let guardWatchdogTimer: ReturnType<typeof setInterval> | null = null;
let latestDbRiskActive = false;
const notifiedViolationTickets = new Set<string>();

function hasActiveRiskGuardRules(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = localStorage.getItem('fialgo_risk_config');
    if (!raw) return false;
    const cfg = JSON.parse(raw);
    return Boolean(
      cfg?.killSwitchActive ||
        (cfg?.maxLotActive && Number(cfg?.maxLot || 0) > 0) ||
        cfg?.drawdownGuardActive ||
        cfg?.oneInstrumentMode ||
        cfg?.noAveragingDown ||
        cfg?.stopLossRequired ||
        cfg?.equityHardStopActive
    );
  } catch {
    return false;
  }
}
import {
  computeOpenRiskPct,
  computeTradingMetrics,
  isCashflowRecord,
  sortTradesMostRecentClosedFirst,
} from '@/lib/tradingMetrics';
import { filterTradesByCutoff, readReelCutoff } from '@/lib/systemSettings';
import { syncTelemetryGamification } from '@/utils/gamification';

interface DashboardSnapshot {
  todayProfit: number;
  totalProfit: number;
  tradesToday: number;
  winRate: number;
  drawdown: number;
  recentTrades: any[];
  cashflows: any[];
  connectedAccountsCount: number;
  lastClosedTrade: any;
  profitFactor: number | null;
  openRiskPct: number | null;
  isAlgoRunning: boolean;
  balance: number;
  equity: number;
  accountMetrics: any;
  lastImportTime: string;
  avgDisciplineScore: number | null;
  dailyXpEarned: number;
  riskConfig: any | null;
  breachLogs: any[];
}

const SNAPSHOT_STORAGE_PREFIX = 'tradifive_dashboard_snapshot_v1_';
const memoryDashboardCache = new Map<string, DashboardSnapshot>();

function readDashboardSnapshot(market: string): DashboardSnapshot | null {
  const mem = memoryDashboardCache.get(market);
  if (mem) return mem;
  try {
    if (typeof window === 'undefined') return null;
    const raw = sessionStorage.getItem(`${SNAPSHOT_STORAGE_PREFIX}${market}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as DashboardSnapshot;
    if (parsed && typeof parsed === 'object') {
      memoryDashboardCache.set(market, parsed);
      return parsed;
    }
  } catch {
    // Ignore storage read errors
  }
  return null;
}

function writeDashboardSnapshot(market: string, snap: DashboardSnapshot) {
  memoryDashboardCache.set(market, snap);
  try {
    if (typeof window !== 'undefined') {
      sessionStorage.setItem(`${SNAPSHOT_STORAGE_PREFIX}${market}`, JSON.stringify(snap));
    }
  } catch {
    // Ignore storage quota errors
  }
}

export function clearDashboardSnapshotCache() {
  memoryDashboardCache.clear();
  try {
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem(`${SNAPSHOT_STORAGE_PREFIX}forex`);
      sessionStorage.removeItem(`${SNAPSHOT_STORAGE_PREFIX}indian`);
    }
  } catch {
    // Ignore storage errors
  }
}

export function useDashboardData() {
  const { activeMarket } = useMarket();
  const initialSnap = readDashboardSnapshot(activeMarket);

  const [todayProfit, setTodayProfit] = useState(() => initialSnap?.todayProfit ?? 0);
  const [totalProfit, setTotalProfit] = useState(() => initialSnap?.totalProfit ?? 0);
  const [tradesToday, setTradesToday] = useState(() => initialSnap?.tradesToday ?? 0);
  const [winRate, setWinRate] = useState(() => initialSnap?.winRate ?? 0);
  const [drawdown, setDrawdown] = useState(() => initialSnap?.drawdown ?? 0);
  const [recentTrades, setRecentTrades] = useState<any[]>(() => initialSnap?.recentTrades ?? []);
  const [cashflows, setCashflows] = useState<any[]>(() => initialSnap?.cashflows ?? []);
  const [connectedAccountsCount, setConnectedAccountsCount] = useState(() => initialSnap?.connectedAccountsCount ?? 0);
  const [connectedAccounts, setConnectedAccounts] = useState<any[]>(() => initialSnap?.connectedAccounts ?? []);
  const [selectedAccountId, setSelectedAccountId] = useState<string>(() => {
    try {
      return localStorage.getItem('tradifive_selected_mt5_account_id') || 'all';
    } catch {
      return 'all';
    }
  });
  const [lastClosedTrade, setLastClosedTrade] = useState<any>(() => initialSnap?.lastClosedTrade ?? null);
  const [profitFactor, setProfitFactor] = useState<number | null>(() => initialSnap?.profitFactor ?? null);
  const [openRiskPct, setOpenRiskPct] = useState<number | null>(() => initialSnap?.openRiskPct ?? null);
  const [isAlgoRunning, setIsAlgoRunning] = useState(() => initialSnap?.isAlgoRunning ?? false);
  const [balance, setBalance] = useState(() => initialSnap?.balance ?? 0);
  const [equity, setEquity] = useState(() => initialSnap?.equity ?? 0);
  const [accountMetrics, setAccountMetrics] = useState<any>(() => initialSnap?.accountMetrics ?? null);
  const [isLoading, setIsLoading] = useState(() => !initialSnap);
  const [lastImportTime, setLastImportTime] = useState<string>(() => initialSnap?.lastImportTime ?? "Feb 18, 2026 05:17 AM");

  // New Live Telemetry State Variables
  const [avgDisciplineScore, setAvgDisciplineScore] = useState<number | null>(() => initialSnap?.avgDisciplineScore ?? null);
  const [dailyXpEarned, setDailyXpEarned] = useState<number>(() => initialSnap?.dailyXpEarned ?? 0);
  const [riskConfig, setRiskConfig] = useState<any | null>(() => initialSnap?.riskConfig ?? null);
  const [breachLogs, setBreachLogs] = useState<any[]>(() => initialSnap?.breachLogs ?? []);

  // Auto-sync Indian broker data (balance + trades) whenever on Indian market
  useEffect(() => {
    if (activeMarket !== 'indian') return;

    const triggerIndianSync = async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.user) return;

        // Check if user has an active Indian broker connection
        const { data: brokerData } = await supabase
          .from('broker_connections')
          .select('id, broker_name, connection_status')
          .eq('user_id', session.user.id)
          .eq('connection_status', 'active')
          .limit(1)
          .maybeSingle();

        if (brokerData) {
          // Fire sync in background — do not block the UI
          supabase.functions.invoke('sync-indian-trades', {
            body: { action: 'sync' }
          }).then(() => {
            // After sync completes, re-fetch the updated balance
            fetchData();
          }).catch((err) => {
            console.warn('Indian broker sync error (non-blocking):', err?.message || err);
          });
        }
      } catch (err) {
        // Silently swallow — sync is best-effort
      }
    };

    triggerIndianSync();
    // Re-sync every 5 minutes while on Indian market
    const interval = setInterval(triggerIndianSync, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, [activeMarket]);

  // Auto-sync Global MT5 accounts via MetaAPI -> Journal & live 8s Risk Guard Watchdog
  useEffect(() => {
    if (activeMarket === 'indian') return;

    const triggerMetaApiSync = async (force = false, guardOnly = false) => {
      try {
        const lastRun = Number(sessionStorage.getItem('tradifive_last_metaapi_sync') || 0);
        if (!force && !guardOnly && Date.now() - lastRun < 45_000) return;

        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.user) return;

        const { data: mt5Rows } = await supabase
          .from('mt5_accounts')
          .select('id, metaapi_account_id, connection_status')
          .eq('user_id', session.user.id)
          .eq('is_connected', true)
          .limit(3);

        const hasPendingMetaApi = Boolean(
          mt5Rows && mt5Rows.some((r: any) => r.metaapi_account_id && r.connection_status === 'pending')
        );
        if (mt5Rows && mt5Rows.some((r: any) => r.metaapi_account_id)) {
          if (!guardOnly) {
            sessionStorage.setItem('tradifive_last_metaapi_sync', String(Date.now()));
          }
          syncMetaApiAccount(session.user.id, { guardOnly })
            .then((res) => {
              if (!guardOnly || (res?.enforcedViolations && res.enforcedViolations.length > 0)) {
                fetchData();
              }
              if (hasPendingMetaApi && !res?.ready && !guardOnly) {
                setTimeout(() => triggerMetaApiSync(true, false), 6_000);
              }
            })
            .catch(() => {});
        }
      } catch {
        // Non-blocking best-effort background sync
      }
    };

    latestDbRiskActive =
      Number(riskConfig?.max_lot_size || 0) > 0 ||
      Number(riskConfig?.max_daily_loss_percent || 0) > 0;

    const handleBreachEnforced = (ev: Event) => {
      const detail = (ev as CustomEvent)?.detail;
      if (!Array.isArray(detail)) return;
      for (const v of detail) {
        const key = `${v?.ticket || ''}:${v?.reason || ''}`;
        if (!key || notifiedViolationTickets.has(key)) continue;
        notifiedViolationTickets.add(key);
        toast.error(`Risk Guard Closed ${v?.symbol || 'MT5'} (#${v?.ticket || 'Trade'})`, {
          description: v?.friendlyReason || 'Trade violated an active Risk Guard rule.',
          duration: 7000,
        });
      }
      fetchData();
    };

    const runGuardTickIfNeeded = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
      const now = Date.now();
      if (now - lastGuardWatchdogAt < 7_500) return;
      if (!hasActiveRiskGuardRules() && !latestDbRiskActive) return;
      lastGuardWatchdogAt = now;
      triggerMetaApiSync(true, true);
    };

    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible' && (hasActiveRiskGuardRules() || latestDbRiskActive)) {
        lastGuardWatchdogAt = Date.now();
        triggerMetaApiSync(true, true);
      }
    };

    window.addEventListener('tradifive:risk-breach-enforced', handleBreachEnforced);
    document.addEventListener('visibilitychange', handleVisibilityChange);
    triggerMetaApiSync(false, false);

    activeGuardWatchdogOwners += 1;
    if (!guardWatchdogTimer) {
      guardWatchdogTimer = setInterval(runGuardTickIfNeeded, 8_000);
    }

    const fullInterval = setInterval(() => triggerMetaApiSync(true, false), 2 * 60 * 1000);
    return () => {
      window.removeEventListener('tradifive:risk-breach-enforced', handleBreachEnforced);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearInterval(fullInterval);
      activeGuardWatchdogOwners = Math.max(0, activeGuardWatchdogOwners - 1);
      if (activeGuardWatchdogOwners === 0 && guardWatchdogTimer) {
        clearInterval(guardWatchdogTimer);
        guardWatchdogTimer = null;
      }
    };
  }, [activeMarket, riskConfig?.max_lot_size, riskConfig?.max_daily_loss_percent]);

  const fetchData = async () => {
    const existingSnap = readDashboardSnapshot(activeMarket);
    if (!existingSnap) {
      setIsLoading(true);
    }
    try {
      // Use getSession() instead of getUser() to avoid acquiring the
      // Supabase auth lock. Multiple components calling getUser()
      // simultaneously causes NavigatorLockAcquireTimeoutError.
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (user) {
        let nextAccountMetrics: any = null;
        let nextConnectedCount = 0;
        let nextBalance = 0;
        let nextEquity = 0;
        let nextDrawdown = 0;
        let nextIsAlgoRunning = false;
        let nextLastImportTime = existingSnap?.lastImportTime || "Feb 18, 2026 05:17 AM";

        const formatTime = (date: Date) => date.toLocaleString('en-US', {
          month: 'short', day: 'numeric', year: 'numeric',
          hour: '2-digit', minute: '2-digit', hour12: true
        });

        if (activeMarket === 'indian') {
          // ── INDIAN MARKET ── Read from dedicated indian_broker_accounts table
          const { data: indianAccount } = await supabase
            .from('indian_broker_accounts')
            .select('*')
            .eq('user_id', user.id)
            .limit(1)
            .maybeSingle();

          if (indianAccount) {
            nextConnectedCount = 1;
            nextAccountMetrics = {
              broker: indianAccount.broker_name,
              account_number: indianAccount.client_id || indianAccount.account_number || 'Connected',
              broker_server: `${indianAccount.broker_name?.toUpperCase()} API`,
              connection_status: indianAccount.connection_status,
              balance: indianAccount.balance,
              equity: indianAccount.equity,
            };
            nextBalance = indianAccount.balance || 0;
            nextEquity = indianAccount.equity || 0;
            nextDrawdown = nextBalance > 0 && nextEquity < nextBalance ? ((nextBalance - nextEquity) / nextBalance) * 100 : 0;
            nextIsAlgoRunning = false;
            nextLastImportTime = formatTime(new Date(indianAccount.last_synced_at || indianAccount.updated_at));
            setConnectedAccountsCount(nextConnectedCount);
            setAccountMetrics(nextAccountMetrics);
            setBalance(nextBalance);
            setEquity(nextEquity);
            setDrawdown(nextDrawdown);
            setIsAlgoRunning(nextIsAlgoRunning); // Indian market has no algo runner yet
            setLastImportTime(nextLastImportTime);
          } else {
            // No indian_broker_accounts record yet — check if we at least have a broker_connections entry
            const { data: connData } = await supabase
              .from('broker_connections')
              .select('*')
              .eq('user_id', user.id)
              .eq('connection_status', 'active')
              .limit(1)
              .maybeSingle();

            if (connData) {
              nextConnectedCount = 1;
              nextAccountMetrics = {
                broker: connData.broker_name,
                account_number: connData.client_id || 'Connected',
                broker_server: `${connData.broker_name?.toUpperCase()} API`,
                connection_status: connData.connection_status,
                balance: (connData as any).balance || 0,
                equity: (connData as any).balance || 0,
              };
              nextBalance = (connData as any).balance || 0;
              nextEquity = (connData as any).balance || 0;
              nextDrawdown = 0;
              nextIsAlgoRunning = false;
              nextLastImportTime = formatTime(new Date(connData.updated_at));
              setConnectedAccountsCount(nextConnectedCount);
              // Broker connected but not yet synced — show connected state with 0 balance until sync runs
              setAccountMetrics(nextAccountMetrics);
              setBalance(nextBalance);
              setEquity(nextEquity);
              setDrawdown(nextDrawdown);
              setIsAlgoRunning(nextIsAlgoRunning);
              setLastImportTime(nextLastImportTime);
            } else {
              setConnectedAccountsCount(0);
              setAccountMetrics(null);
              setBalance(0);
              setEquity(0);
              setDrawdown(0);
              setIsAlgoRunning(false);
            }
          }
        } else {
          // ── GLOBAL MARKET (Forex) ── Read from connected mt5_accounts rows (supports multi-account Elite)
          const { data: mt5List } = await supabase
            .from('mt5_accounts')
            .select('*')
            .eq('user_id', user.id)
            .eq('is_connected', true)
            .order('created_at', { ascending: false });

          const activeId = (() => {
            try {
              return localStorage.getItem('tradifive_selected_mt5_account_id') || selectedAccountId || 'all';
            } catch {
              return selectedAccountId || 'all';
            }
          })();
          const matchedAccount = activeId !== 'all' && mt5List ? mt5List.find((a: any) => String(a.id) === String(activeId)) : null;
          const accountData = matchedAccount || (mt5List && mt5List.length > 0 ? mt5List[0] : null);
          if (accountData && mt5List) {
            setConnectedAccounts(mt5List);
            nextConnectedCount = mt5List.length;
            nextAccountMetrics = accountData;
            const scopedList = matchedAccount ? [matchedAccount] : mt5List;
            nextBalance = scopedList.reduce((sum, a: any) => sum + Number(a.balance || 0), 0);
            nextEquity = scopedList.reduce((sum, a: any) => sum + Number(a.equity ?? a.balance ?? 0), 0);
            nextIsAlgoRunning = scopedList.some((a: any) => Boolean(a.algo_status));
            nextDrawdown = nextBalance > 0 && nextEquity < nextBalance ? ((nextBalance - nextEquity) / nextBalance) * 100 : 0;
            nextLastImportTime = formatTime(new Date());
            setConnectedAccountsCount(nextConnectedCount);
            setAccountMetrics(nextAccountMetrics);
            setBalance(nextBalance);
            setEquity(nextEquity);
            setIsAlgoRunning(nextIsAlgoRunning);
            setDrawdown(nextDrawdown);
            setLastImportTime(nextLastImportTime);
          } else {
            setConnectedAccounts([]);
            setConnectedAccountsCount(0);
            setAccountMetrics(null);
            setBalance(0);
            setEquity(0);
            setIsAlgoRunning(false);
            setDrawdown(0);
          }
        }

        // 2. Fetch trades + synced deposit/withdrawal cashflow rows (plus optional temporary reel cutoff)
        const [{ data: rawTradesData }, reelCutoff] = await Promise.all([
          supabase
            .from('trades')
            .select('*')
            .eq('user_id', user.id)
            .order('closed_at', { ascending: false, nullsFirst: false })
            .limit(5000),
          readReelCutoff(),
        ]);

        const { kept: tradesData, excludedNetProfit } = filterTradesByCutoff(
          rawTradesData || [],
          user.id,
          reelCutoff
        );

        if (excludedNetProfit !== 0 && nextAccountMetrics) {
          nextBalance = Math.max(0, Number((nextBalance - excludedNetProfit).toFixed(2)));
          nextEquity = Math.max(0, Number((nextEquity - excludedNetProfit).toFixed(2)));
          nextDrawdown =
            nextBalance > 0 && nextEquity < nextBalance
              ? ((nextBalance - nextEquity) / nextBalance) * 100
              : 0;
          nextAccountMetrics = {
            ...nextAccountMetrics,
            balance: nextBalance,
            equity: nextEquity,
          };
          setAccountMetrics(nextAccountMetrics);
          setBalance(nextBalance);
          setEquity(nextEquity);
          setDrawdown(nextDrawdown);
        }

        let uniqueTrades: any[] = [];
        let uniqueCashflows: any[] = [];
        if (tradesData && tradesData.length > 0) {
          // Deduplicate records based on ticket or Supabase ID to prevent inflated sums
          const uniqueMap = new Map();
          tradesData.forEach(t => {
            const key = t.ticket || t.id;
            if (!uniqueMap.has(key)) {
              uniqueMap.set(key, t);
            }
          });
          const allUnique = Array.from(uniqueMap.values()).filter((t: any) => {
            if (activeMarket !== 'indian' && nextConnectedCount === 0) {
              const src = String(t?.source || '').toLowerCase();
              if (src === 'metaapi' || src === 'metaapi_cashflow') {
                return false;
              }
            }
            return true;
          });
          uniqueCashflows = allUnique
            .filter(isCashflowRecord)
            .sort((a, b) => new Date(a.closed_at || a.opened_at || 0).getTime() - new Date(b.closed_at || b.opened_at || 0).getTime());
          uniqueTrades = sortTradesMostRecentClosedFirst(allUnique.filter(t => !isCashflowRecord(t)));
        }

        setCashflows(uniqueCashflows);
        syncTelemetryGamification(user.id, uniqueTrades, nextConnectedCount > 0);

        if (uniqueTrades.length > 0) {
          setRecentTrades(uniqueTrades);
          const metrics = computeTradingMetrics(uniqueTrades);

          // Track the most recently closed trade for revenge-trade detection (excludes open NULL rows)
          setLastClosedTrade(metrics.lastClosedTrade);
          setWinRate(metrics.winRate);

          // Overall P&L across closed + open trades
          setTotalProfit(metrics.totalNetProfit);

          const startOfToday = new Date();
          startOfToday.setHours(0, 0, 0, 0);
          const todays = uniqueTrades.filter(t => {
            if (String(t?.symbol || '').toUpperCase() === 'DISCIPLINE_HOLD') return false;
            return new Date(t.closed_at || t.opened_at || t.created_at) >= startOfToday;
          });
          setTodayProfit(todays.reduce((acc, t) => acc + Number(t.profit || 0), 0));
          setTradesToday(todays.length);

          // Calculate average discipline score from explicit scores or SL & win-rate telemetry
          const scoredTrades = metrics.closedTrades.filter(t => t.discipline_score !== null && t.discipline_score !== undefined);
          const slCount = metrics.closedTrades.filter(t => Number(t.stop_loss ?? t.sl ?? 0) > 0).length;
          const slRatio = metrics.closedTrades.length > 0 ? slCount / metrics.closedTrades.length : 0;
          const avgScore = scoredTrades.length > 0
            ? Math.round(scoredTrades.reduce((acc, t) => acc + Number(t.discipline_score || 0), 0) / scoredTrades.length)
            : metrics.closedTrades.length > 0
              ? Math.max(25, Math.min(100, Math.round(55 + slRatio * 35 + (metrics.winRate >= 50 ? 10 : -5))))
              : null;
          setAvgDisciplineScore(avgScore);

          // Profit Factor Calculation (null if zero losses -> avoids fake 99.9 cap)
          setProfitFactor(metrics.profitFactor);

          // Open Risk Calculation using actual stop_loss/sl and open_price/entry_price
          setOpenRiskPct(computeOpenRiskPct(metrics.openTrades));

        } else {
          setRecentTrades([]);
          setLastClosedTrade(null);
          setWinRate(0);
          setTotalProfit(0);
          setTodayProfit(0);
          setTradesToday(0);
          setAvgDisciplineScore(null);
          setProfitFactor(null);
          setOpenRiskPct(0);
        }


        // 3. Fetch today's accumulated XP
        const startOfToday = new Date();
        startOfToday.setHours(0, 0, 0, 0);
        const { data: xpData } = await supabase
          .from('user_xp_ledger')
          .select('xp_amount')
          .eq('user_id', user.id)
          .gte('created_at', startOfToday.toISOString());

        const xpSum = xpData ? xpData.reduce((acc, r) => acc + (r.xp_amount || 0), 0) : 0;
        setDailyXpEarned(xpSum);

        // 4. Fetch risk limit configurations
        const { data: configData } = await supabase
          .from('user_risk_configs')
          .select('*')
          .eq('user_id', user.id)
          .maybeSingle();
        setRiskConfig(configData);

        // 5. Fetch today's active risk logs
        const { data: logsData } = await supabase
          .from('risk_breach_logs')
          .select('*')
          .eq('user_id', user.id)
          .gte('created_at', startOfToday.toISOString())
          .order('created_at', { ascending: false });
        setBreachLogs(logsData || []);

        const computedMetrics = uniqueTrades.length > 0 ? computeTradingMetrics(uniqueTrades) : null;
        const todaysTrades = uniqueTrades.filter(t => {
          if (String(t?.symbol || '').toUpperCase() === 'DISCIPLINE_HOLD') return false;
          return new Date(t.closed_at || t.opened_at || t.created_at) >= startOfToday;
        });
        const scored = computedMetrics
          ? computedMetrics.closedTrades.filter(t => t.discipline_score !== null && t.discipline_score !== undefined)
          : [];
        const computedDiscipline =
          scored.length > 0
            ? Math.round(scored.reduce((acc, t) => acc + Number(t.discipline_score || 0), 0) / scored.length)
            : computedMetrics && computedMetrics.closedTrades.length > 0
              ? Math.max(
                  25,
                  Math.min(
                    100,
                    Math.round(
                      55 +
                        (computedMetrics.closedTrades.filter(t => Number(t.stop_loss ?? t.sl ?? 0) > 0).length /
                          computedMetrics.closedTrades.length) *
                          35 +
                        (computedMetrics.winRate >= 50 ? 10 : -5)
                    )
                  )
                )
              : null;

        writeDashboardSnapshot(activeMarket, {
          todayProfit: todaysTrades.reduce((acc, t) => acc + Number(t.profit || 0), 0),
          totalProfit: computedMetrics?.totalNetProfit ?? 0,
          tradesToday: todaysTrades.length,
          winRate: computedMetrics?.winRate ?? 0,
          drawdown: nextDrawdown,
          recentTrades: uniqueTrades,
          cashflows: uniqueCashflows,
          connectedAccountsCount: nextConnectedCount,
          lastClosedTrade: computedMetrics?.lastClosedTrade ?? null,
          profitFactor: computedMetrics?.profitFactor ?? null,
          openRiskPct: computedMetrics ? computeOpenRiskPct(computedMetrics.openTrades) : 0,
          isAlgoRunning: nextIsAlgoRunning,
          balance: nextBalance,
          equity: nextEquity,
          accountMetrics: nextAccountMetrics,
          lastImportTime: nextLastImportTime,
          avgDisciplineScore: computedDiscipline,
          dailyXpEarned: xpSum,
          riskConfig: configData ?? null,
          breachLogs: logsData || [],
        });
      }
    } catch (err) {
      console.error("Dashboard Data Sync Failure:", err);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    const { data: authSub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        clearDashboardSnapshotCache();
      }
    });
    return () => {
      authSub.subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    let channel: any = null;
    let isMounted = true;

    fetchData();

    const setupRealtime = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;
      if (!user || !isMounted) return;

      const uniqueId = Math.random().toString(36).substring(2, 9);
      channel = supabase.channel(`dashboard_sync_v4_${user.id}_${Date.now()}_${uniqueId}`)
        .on('postgres_changes', { event: '*', schema: 'public', table: 'mt5_accounts', filter: `user_id=eq.${user.id}` },
          () => {
            if (isMounted) fetchData();
          })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'trades', filter: `user_id=eq.${user.id}` },
          () => { if (isMounted) fetchData(); })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'user_xp_ledger', filter: `user_id=eq.${user.id}` },
          () => { if (isMounted) fetchData(); })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'user_risk_configs', filter: `user_id=eq.${user.id}` },
          () => { if (isMounted) fetchData(); })
        .on('postgres_changes', { event: '*', schema: 'public', table: 'risk_breach_logs', filter: `user_id=eq.${user.id}` },
          () => { if (isMounted) fetchData(); })
        .subscribe();
    };

    const handleTradesUpdated = () => {
      if (isMounted) fetchData();
    };
    window.addEventListener('tradifive:trades-updated', handleTradesUpdated);
    window.addEventListener('tradifive_broker_connected_update', handleTradesUpdated);

    setupRealtime();

    return () => {
      isMounted = false;
      window.removeEventListener('tradifive:trades-updated', handleTradesUpdated);
      window.removeEventListener('tradifive_broker_connected_update', handleTradesUpdated);
      if (channel) supabase.removeChannel(channel);
    };
  }, [activeMarket]);

  const toggleAlgoStatus = async (forcedState?: boolean) => {
    const newState = typeof forcedState === 'boolean' ? forcedState : !isAlgoRunning;
    setIsAlgoRunning(newState);

    const { data: { session } } = await supabase.auth.getSession();
    const user = session?.user;
    if (user) {
      await supabase.from('mt5_accounts').update({ algo_status: newState }).eq('user_id', user.id);
      await recordUserActivity(newState ? 'SWITCH_ON' : 'SWITCH_OFF', `User manually ${newState ? 'activated' : 'paused'} the trading engine.`);
      await createNotification({
        userId: user.id,
        type: 'TRADE',
        title: newState ? 'Trading Engine Active' : 'Trading Engine Paused',
        message: newState ? 'System synchronized. Automated executions are now active.' : 'Operational halt initiated. No new trades will be placed.'
      });
    }
  };

  const selectMt5Account = (accountId: string) => {
    setSelectedAccountId(accountId);
    try {
      localStorage.setItem('tradifive_selected_mt5_account_id', accountId);
    } catch {
      // Ignore storage errors
    }
    if (connectedAccounts.length === 0) return;
    const matched = accountId !== 'all' ? connectedAccounts.find((a: any) => String(a.id) === String(accountId)) : null;
    const scoped = matched ? [matched] : connectedAccounts;
    const nextAcc = matched || connectedAccounts[0];
    const nextBal = scoped.reduce((sum, a: any) => sum + Number(a.balance || 0), 0);
    const nextEq = scoped.reduce((sum, a: any) => sum + Number(a.equity ?? a.balance ?? 0), 0);
    setAccountMetrics(nextAcc);
    setBalance(nextBal);
    setEquity(nextEq);
    setIsAlgoRunning(scoped.some((a: any) => Boolean(a.algo_status)));
    setDrawdown(nextBal > 0 && nextEq < nextBal ? ((nextBal - nextEq) / nextBal) * 100 : 0);
  };

  const isConnected = !!accountMetrics?.account_number;

  const { terminalState } = useTrading();

  return {
    activeMarket,
    todayProfit: todayProfit,
    totalProfit: totalProfit,
    tradesToday: tradesToday,
    winRate: winRate,
    drawdown: drawdown,
    recentTrades: recentTrades,
    cashflows,
    connectedAccountsCount,
    connectedAccounts,
    selectedAccountId,
    selectMt5Account,
    isAlgoRunning,
    balance: balance,
    equity: equity,
    accountMetrics,
    isDemoMode: !isConnected,
    serverData: accountMetrics,
    isConnected,
    loading: isLoading,
    toggleAlgoStatus,
    lastImportTime,
    refetch: fetchData,

    // New live fields
    avgDisciplineScore: avgDisciplineScore,
    dailyXpEarned: dailyXpEarned,
    riskConfig,
    breachLogs: breachLogs,
    lastClosedTrade,
    profitFactor,
    openRiskPct
  };
}
