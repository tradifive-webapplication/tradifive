import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  applyCorsHeaders,
  authenticateBearerUser,
  getSupabaseClients,
  sendJson,
  timingSafeEqualStrings,
} from './_paymentCatalog.js';
import { dispatchUserAlert } from './_alertsHelper.js';

const PROVISIONING_BASE = 'https://mt-provisioning-api-v1.agiliumtrade.agiliumtrade.ai';
const AUTO_SLEEP_IDLE_MS = 8 * 60 * 60 * 1000; // 8 hours (exceeds 6.6h MetaAPI deploy break-even)
const inFlightUserSyncs = new Map<string, Promise<any>>();

function getSystemSettingId(key: string): string {
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key)) {
    return key;
  }
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash << 5) - hash + key.charCodeAt(i);
    hash |= 0;
  }
  const hex = Math.abs(hash).toString(16).padStart(8, '0');
  return `00000000-0000-4000-8000-${hex.repeat(2).slice(0, 12)}`;
}

interface EnforcedViolation {
  ticket: string;
  symbol: string;
  volume: number;
  reason: string;
  friendlyReason: string;
  ruleValue: number | null;
  actualValue: number | null;
}

/**
 * Evaluates live MetaAPI open positions against the user's Risk Guard rules
 * (`user_risk_configs`, `profiles.is_locked_for_today`, and `risk_guard_rules_<userId>`)
 * and forcefully closes/modifies violating positions via MetaAPI REST `/trade`.
 */
async function enforceRiskGuardOnPositions(params: {
  dbClient: any;
  adminClient: any;
  userId: string;
  metaAccountId: string;
  clientBase: string;
  metaApiToken: string;
  openPositions: any[];
  accountBalance: number;
  accountEquity: number;
}): Promise<{ remainingPositions: any[]; violations: EnforcedViolation[] }> {
  const {
    dbClient,
    adminClient,
    userId,
    metaAccountId,
    clientBase,
    metaApiToken,
    openPositions,
    accountBalance,
    accountEquity,
  } = params;

  if (!openPositions || openPositions.length === 0) {
    return { remainingPositions: [], violations: [] };
  }

  const [{ data: riskCfg }, { data: profile }, { data: extSettings }] = await Promise.all([
    dbClient
      .from('user_risk_configs')
      .select('max_lot_size, max_open_trades, max_daily_loss_percent')
      .eq('user_id', userId)
      .maybeSingle(),
    dbClient
      .from('profiles')
      .select('is_locked_for_today, max_daily_trades')
      .eq('id', userId)
      .maybeSingle(),
    dbClient
      .from('system_settings')
      .select('value')
      .eq('id', getSystemSettingId(`risk_guard_rules_${userId}`))
      .maybeSingle(),
  ]);

  const rules =
    extSettings?.value && typeof extSettings.value === 'object'
      ? (extSettings.value as Record<string, any>)
      : {};

  const isLocked = Boolean(profile?.is_locked_for_today) || Boolean(rules.kill_switch_active);
  const cfgMaxLot = Number(riskCfg?.max_lot_size || 0);
  const extMaxLot = Number(rules.max_lot || 0);
  const maxLotActive =
    rules.max_lot_active !== undefined ? Boolean(rules.max_lot_active) : cfgMaxLot > 0;
  const activeMaxLot = maxLotActive ? (cfgMaxLot > 0 ? cfgMaxLot : extMaxLot) : 0;

  const oneInstrumentEnabled = Boolean(rules.one_instrument_mode);
  const allowedTicker = String(rules.allowed_ticker || '').trim().toUpperCase();
  const noAvgEnabled = Boolean(rules.no_averaging_down) && rules.no_avg_mode !== 'warning';
  const stopLossRequired = Boolean(rules.stop_loss_required);
  const stopLossAction = rules.stop_loss_action === 'auto' ? 'auto' : 'block';
  const stopLossMethod = String(rules.stop_loss_method || 'pips');
  const defaultStopLossVal = Number(rules.default_stop_loss || 15);
  const minRrActive = Boolean(rules.min_risk_reward_active);
  const minRrRatio = Number(rules.min_risk_reward || 1.5);
  const equityFloorActive = Boolean(rules.equity_hard_stop_active);
  const equityFloor = Number(rules.equity_hard_stop || 0);

  const ddGuardOn = rules.drawdown_guard_active !== false;
  const dailyDdPctLimit = ddGuardOn
    ? Math.max(Number(riskCfg?.max_daily_loss_percent || 0), Number(rules.daily_dd_pct || 0))
    : 0;

  let dailyDdBreached = false;
  if (!isLocked && dailyDdPctLimit > 0 && accountBalance > 0) {
    const nowDt = new Date();
    const startToday = new Date(
      Date.UTC(nowDt.getUTCFullYear(), nowDt.getUTCMonth(), nowDt.getUTCDate())
    );
    const { data: todayRows } = await dbClient
      .from('trades')
      .select('profit, status, source')
      .eq('user_id', userId)
      .gte('closed_at', startToday.toISOString());
    const realizedToday = (todayRows || [])
      .filter((t: any) => t?.status !== 'cashflow' && t?.source !== 'metaapi_cashflow')
      .reduce((sum: number, t: any) => sum + Number(t.profit || 0), 0);
    const floatPnl = accountEquity - accountBalance;
    const netToday = realizedToday + floatPnl;
    const refCap = Math.max(1, accountBalance - realizedToday);
    if (netToday < 0 && (Math.abs(netToday) / refCap) * 100 >= dailyDdPctLimit) {
      dailyDdBreached = true;
    }
  }

  const equityFloorBreached =
    !isLocked && equityFloorActive && equityFloor > 0 && accountEquity > 0 && accountEquity <= equityFloor;

  if (dailyDdBreached || equityFloorBreached) {
    await dbClient
      .from('profiles')
      .update({ is_locked_for_today: true } as any)
      .eq('id', userId);
  }

  // Build losing symbol:dir set for No Averaging Down detection (keep oldest, close newer add-ons)
  const losingGroupCounts = new Map<string, any[]>();
  if (noAvgEnabled) {
    for (const pos of openPositions) {
      const sym = String(pos.symbol || '').toUpperCase();
      const dir = String(pos.type || '').toUpperCase().includes('BUY') ? 'BUY' : 'SELL';
      const key = `${sym}:${dir}`;
      const list = losingGroupCounts.get(key) || [];
      list.push(pos);
      losingGroupCounts.set(key, list);
    }
  }
  const avgDownTicketsToClose = new Set<string>();
  losingGroupCounts.forEach((group) => {
    if (group.length > 1 && group.some((p: any) => Number(p.profit ?? 0) < 0)) {
      const sorted = [...group].sort(
        (a, b) => Date.parse(a.time || '') - Date.parse(b.time || '')
      );
      for (let i = 1; i < sorted.length; i++) {
        const t = String(sorted[i].id || sorted[i].positionId || '').trim();
        if (t) avgDownTicketsToClose.add(t);
      }
    }
  });

  const violations: EnforcedViolation[] = [];
  const remainingPositions: any[] = [];

  for (const pos of openPositions) {
    const ticket = String(pos.id || pos.positionId || '').trim();
    const symbol = String(pos.symbol || 'UNKNOWN').trim();
    const volume = Number(pos.volume ?? 0);

    if (!ticket) {
      remainingPositions.push(pos);
      continue;
    }

    let breachType: string | null = null;
    let friendlyReason = '';
    let ruleValue: number | null = null;
    let actualValue: number | null = null;

    if (isLocked) {
      breachType = 'ACCOUNT_LOCKED';
      friendlyReason = 'Account kill switch / daily lock is active';
    } else if (equityFloorBreached) {
      breachType = 'EQUITY_FLOOR_BREACHED';
      friendlyReason = `Equity fell below hard stop (${equityFloor})`;
      ruleValue = equityFloor;
      actualValue = accountEquity;
    } else if (dailyDdBreached) {
      breachType = 'DAILY_DRAWDOWN_EXCEEDED';
      friendlyReason = `Daily drawdown limit (${dailyDdPctLimit}%) exceeded`;
      ruleValue = dailyDdPctLimit;
    } else if (activeMaxLot > 0 && volume > activeMaxLot + 1e-6) {
      breachType = 'MAX_LOT_EXCEEDED';
      friendlyReason = `Lot size ${volume} exceeds ${activeMaxLot} limit`;
      ruleValue = activeMaxLot;
      actualValue = volume;
    } else if (
      oneInstrumentEnabled &&
      allowedTicker &&
      !symbol.toUpperCase().includes(allowedTicker)
    ) {
      breachType = 'OFF_INSTRUMENT_BLOCKED';
      friendlyReason = `${symbol} is outside allowed ticker ${allowedTicker}`;
    } else if (avgDownTicketsToClose.has(ticket)) {
      breachType = 'AVERAGING_DOWN_BLOCKED';
      friendlyReason = `Averaging down blocked on losing ${symbol} position`;
    } else if (stopLossRequired && (!pos.stopLoss || Number(pos.stopLoss) <= 0)) {
      if (stopLossAction === 'auto' && Number(pos.openPrice || 0) > 0 && defaultStopLossVal > 0) {
        const symUpper = symbol.toUpperCase();
        const isBuy = String(pos.type || '').toUpperCase().includes('BUY');
        const openPrice = Number(pos.openPrice);
        const pipSize = symUpper.includes('JPY')
          ? 0.01
          : symUpper.includes('XAU') || symUpper.includes('XAG')
          ? 0.1
          : openPrice > 5000
          ? 1.0
          : 0.0001;
        const digits =
          symUpper.includes('JPY') || symUpper.includes('XAU') || openPrice > 500 ? 2 : 5;
        const offset =
          stopLossMethod === 'percent'
            ? (openPrice * defaultStopLossVal) / 100
            : defaultStopLossVal * pipSize;
        const computedSl = Number((isBuy ? openPrice - offset : openPrice + offset).toFixed(digits));
        await fetchJsonSafe(`${clientBase}/users/current/accounts/${metaAccountId}/trade`, metaApiToken, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            actionType: 'POSITION_MODIFY',
            positionId: ticket,
            stopLoss: computedSl,
            ...(pos.takeProfit ? { takeProfit: Number(pos.takeProfit) } : {}),
          }),
        }).catch(() => null);
        pos.stopLoss = computedSl;
      } else {
        breachType = 'STOP_LOSS_REQUIRED';
        friendlyReason = `Missing Stop-Loss on ${symbol}`;
      }
    } else if (
      minRrActive &&
      minRrRatio > 0 &&
      Number(pos.stopLoss || 0) > 0 &&
      Number(pos.takeProfit || 0) > 0 &&
      Number(pos.openPrice || 0) > 0
    ) {
      const riskDist = Math.abs(Number(pos.openPrice) - Number(pos.stopLoss));
      const rewardDist = Math.abs(Number(pos.takeProfit) - Number(pos.openPrice));
      if (riskDist > 0 && rewardDist / riskDist < minRrRatio) {
        breachType = 'MIN_RR_NOT_MET';
        friendlyReason = `R:R below minimum 1:${minRrRatio}`;
        ruleValue = minRrRatio;
        actualValue = Number((rewardDist / riskDist).toFixed(2));
      }
    }

    if (!breachType) {
      remainingPositions.push(pos);
      continue;
    }

    const closeRes = await fetchJsonSafe(
      `${clientBase}/users/current/accounts/${metaAccountId}/trade`,
      metaApiToken,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actionType: 'POSITION_CLOSE_ID',
          positionId: ticket,
          comment: 'Tradifive RiskGuard',
        }),
      }
    ).catch(() => ({ ok: false, status: 500, data: null }));

    const closedOk =
      closeRes.ok ||
      closeRes.data?.numericCode === 10009 ||
      closeRes.data?.stringCode === 'TRADE_RETCODE_DONE';

    if (closedOk) {
      violations.push({
        ticket,
        symbol,
        volume,
        reason: breachType,
        friendlyReason,
        ruleValue,
        actualValue,
      });

      const logWriter = adminClient || dbClient;
      await Promise.all([
        logWriter
          .from('risk_breach_logs')
          .insert({
            user_id: userId,
            breach_type: breachType,
            severity: 'critical',
            rule_value: ruleValue,
            actual_value: actualValue,
            resolved: false,
          })
          .catch(() => null),
        logWriter
          .from('system_logs')
          .insert({
            level: 'mt5',
            user_id: userId,
            message: `Risk Guard auto-closed #${ticket} (${symbol} ${volume} lots): ${friendlyReason}`,
            metadata: {
              ticket,
              symbol,
              volume,
              breach_type: breachType,
              rule_value: ruleValue,
              actual_value: actualValue,
              enforced_at: new Date().toISOString(),
            },
          })
          .catch(() => null),
      ]);

      if (adminClient) {
        await dispatchUserAlert(adminClient, {
          userId,
          category: 'risk',
          title: `Risk Guard Closed ${symbol} (#${ticket})`,
          message: friendlyReason,
          url: '/risk-guard',
          tag: `guard-${ticket}-${breachType}`,
        }).catch(() => {});
      }
    } else {
      console.warn(
        `[RiskGuard] MetaAPI closePosition failed for ticket ${ticket}:`,
        closeRes.status,
        closeRes.data
      );
      remainingPositions.push(pos);
    }
  }

  return { remainingPositions, violations };
}

function getClientApiBase(region?: string | null) {
  const clean = (region || '').trim();
  return clean
    ? `https://mt-client-api-v1.${clean}.agiliumtrade.ai`
    : 'https://mt-client-api-v1.agiliumtrade.agiliumtrade.ai';
}

export function formatMetaApiSyncError(status: number, body: any, fallback: string): string {
  const msg = String(body?.message || body?.error || '').trim();
  if (status === 403 || msg.toLowerCase().includes('top up')) {
    return 'MetaAPI account balance needs a top-up before live MT5 terminals can wake and sync trades.';
  }
  if (status === 401) {
    return 'MetaAPI token is invalid or expired. Please check server credentials.';
  }
  if (!msg) return fallback;
  return msg;
}

async function fetchJsonSafe(url: string, token: string, init?: RequestInit) {
  const res = await fetch(url, {
    ...init,
    headers: {
      'auth-token': token,
      ...(init?.headers || {}),
    },
  });
  const data = await res.json().catch(() => null);
  return { ok: res.ok, status: res.status, data };
}

/**
 * Automatic cost-control standby sweep: puts idle deployed MT5 accounts into
 * MetaAPI UNDEPLOYED state when the user has 0 live open positions AND no trade
 * activity in the past 8+ hours. Keeps `is_connected: true` so the user's next
 * visit seamlessly wakes the container via sync-metaapi.
 */
async function runAutoSleepSweep(metaApiToken: string) {
  const { admin, hasServiceRole } = getSupabaseClients();
  if (!admin || !hasServiceRole) {
    return { skipped: true, reason: 'Service role missing for auto-sleep sweep' };
  }

  const { data: activeRows, error } = await admin
    .from('mt5_accounts')
    .select('id, user_id, account_number, metaapi_account_id, created_at')
    .eq('is_connected', true)
    .not('metaapi_account_id', 'is', null);

  if (error || !activeRows || activeRows.length === 0) {
    return { checked: 0, slept: 0 };
  }

  const cutoffMs = Date.now() - AUTO_SLEEP_IDLE_MS;
  let checked = 0;
  let slept = 0;

  for (const row of activeRows as any[]) {
    const metaAccountId = String(row.metaapi_account_id || '').trim();
    if (!metaAccountId) continue;
    checked++;

    try {
      // 1. Check DB open positions first (never sleep while user has open positions)
      const { count: dbOpenCount } = await admin
        .from('trades')
        .select('id', { count: 'exact', head: true })
        .eq('user_id', row.user_id)
        .eq('source', 'metaapi')
        .is('closed_at', null);

      if ((dbOpenCount ?? 0) > 0) continue;

      // 2. Check recent trade timestamps & account creation grace window
      const { data: recentTrade } = await admin
        .from('trades')
        .select('closed_at, opened_at')
        .eq('user_id', row.user_id)
        .eq('source', 'metaapi')
        .order('closed_at', { ascending: false, nullsFirst: false })
        .limit(1)
        .maybeSingle();

      const latestActivityStr =
        (recentTrade as any)?.closed_at ||
        (recentTrade as any)?.opened_at ||
        row.created_at;

      const latestMs = latestActivityStr ? Date.parse(latestActivityStr) : 0;
      if (!latestMs || latestMs > cutoffMs) continue;

      // 3. Verify live MetaAPI state and live open positions before sleeping
      const { ok: accOk, data: accountData } = await fetchJsonSafe(
        `${PROVISIONING_BASE}/users/current/accounts/${metaAccountId}`,
        metaApiToken
      );
      if (!accOk || !accountData || accountData.state !== 'DEPLOYED') continue;

      if (accountData.connectionStatus === 'CONNECTED') {
        const clientBase = getClientApiBase(accountData.region);
        const { ok: posOk, data: positions } = await fetchJsonSafe(
          `${clientBase}/users/current/accounts/${metaAccountId}/positions`,
          metaApiToken
        );
        if (!posOk || (Array.isArray(positions) && positions.length > 0)) {
          continue;
        }
      }

      const undeployRes = await fetch(
        `${PROVISIONING_BASE}/users/current/accounts/${metaAccountId}/undeploy`,
        {
          method: 'POST',
          headers: { 'auth-token': metaApiToken },
        }
      );

      if (undeployRes.ok || undeployRes.status === 204) {
        slept++;
        await admin
          .from('mt5_accounts')
          .update({ connection_status: 'pending' } as any)
          .eq('id', row.id);
      }
    } catch (err) {
      console.warn(`Auto-sleep check skipped for ${metaAccountId}:`, err);
    }
  }

  return { checked, slept };
}

export default async function handler(req: VercelRequest | any, res: VercelResponse | any) {
  applyCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    if (typeof res.status === 'function') return res.status(200).end();
    res.statusCode = 200;
    return res.end();
  }

  const metaApiToken = (process.env.META_API_TOKEN || '').trim();
  if (!metaApiToken) {
    return sendJson(res, 500, { error: 'META_API_TOKEN not configured on server.' });
  }

  // Cron-triggered automatic idle sleep sweep (fail-closed: always requires CRON_SECRET)
  const queryAction = String(req?.query?.action || '').toLowerCase();
  if (req.method === 'GET' && queryAction === 'auto_sleep') {
    const cronSecret = (process.env.CRON_SECRET || '').trim();
    const authHeader = String(req?.headers?.authorization || req?.headers?.Authorization || '');
    const isAuthorized = Boolean(cronSecret) && timingSafeEqualStrings(authHeader, `Bearer ${cronSecret}`);

    if (!isAuthorized) {
      return sendJson(res, 401, { error: 'Unauthorized cron invocation.' });
    }

    const sweep = await runAutoSleepSweep(metaApiToken);
    return sendJson(res, 200, { success: true, ...sweep });
  }

  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method not allowed. Only POST is supported.' });
  }

  const auth = await authenticateBearerUser(req);
  if (!auth.user || !auth.userClient) {
    return sendJson(res, 401, { error: auth.error || 'Authentication required.' });
  }

  let parsedBody: Record<string, any> = {};
  if (req.body && typeof req.body === 'object') {
    parsedBody = req.body;
  } else if (typeof req.body === 'string') {
    try {
      parsedBody = JSON.parse(req.body);
    } catch {
      parsedBody = {};
    }
  }
  const guardOnly = Boolean(parsedBody?.guardOnly);

  const { admin, hasServiceRole } = getSupabaseClients();
  const dbClient = hasServiceRole && admin ? admin : auth.userClient;

  const existingUserSync = inFlightUserSyncs.get(auth.user.id);
  if (existingUserSync) {
    const sharedResult = await existingUserSync.catch((err) => ({ __syncError: err }));
    if (sharedResult?.__syncError) {
      return sendJson(res, 500, { error: sharedResult.__syncError?.message || 'Failed to sync MetaAPI trades.' });
    }
    const { __httpStatus, ...cleanShared } = sharedResult || {};
    return sendJson(res, __httpStatus || 200, cleanShared);
  }

  const runUserSync = async () => {
    // Only sync explicitly connected accounts so disconnected ones never auto-wake
    const { data: accounts, error: accError } = await dbClient
      .from('mt5_accounts')
      .select('*')
      .eq('user_id', auth.user.id)
      .eq('is_connected', true);

    if (accError) throw accError;
    if (!accounts || accounts.length === 0) {
      return {
        success: true,
        ready: true,
        message: 'No active MT5 accounts linked for this user.',
        results: [],
        enforcedViolations: [],
      };
    }

    const syncResults: any[] = [];
    const allEnforcedViolations: EnforcedViolation[] = [];
    let latestBalance: number | null = null;
    let latestEquity: number | null = null;
    let totalOpenSynced = 0;
    let totalClosedSynced = 0;
    let allReady = true;

    for (const account of accounts as any[]) {
      const metaAccountId = account.metaapi_account_id;
      if (!metaAccountId) {
        syncResults.push({ id: account.id, status: 'skipped', reason: 'Missing MetaAPI account ID' });
        continue;
      }

      try {
        // 1. Check provisioning state & region
        const { ok: accOk, status: accStatus, data: accountData } = await fetchJsonSafe(
          `${PROVISIONING_BASE}/users/current/accounts/${metaAccountId}`,
          metaApiToken
        );

        if (!accOk || !accountData) {
          allReady = false;
          syncResults.push({
            id: account.id,
            status: 'failed',
            reason: formatMetaApiSyncError(
              accStatus,
              accountData,
              'Unable to fetch MetaAPI account status'
            ),
          });
          continue;
        }

        if (accountData.state === 'UNDEPLOYED' || accountData.state === 'UNDEPLOYING') {
          allReady = false;
          let deployError: string | null = null;
          if (!guardOnly) {
            try {
              const deployRes = await fetch(
                `${PROVISIONING_BASE}/users/current/accounts/${metaAccountId}/deploy`,
                {
                  method: 'POST',
                  headers: { 'auth-token': metaApiToken },
                }
              );
              if (!deployRes.ok && deployRes.status !== 204) {
                const deployErrBody = await deployRes.json().catch(() => null);
                deployError = formatMetaApiSyncError(
                  deployRes.status,
                  deployErrBody,
                  `Failed to wake MT5 terminal node (HTTP ${deployRes.status})`
                );
              } else {
                await dbClient
                  .from('mt5_accounts')
                  .update({ connection_status: 'pending' } as any)
                  .eq('id', account.id);
              }
            } catch (deployNetErr: any) {
              deployError =
                deployNetErr?.message || 'Network error while waking MT5 terminal node';
            }
          }
          syncResults.push(
            deployError
              ? {
                  id: account.id,
                  status: 'failed',
                  accountState: accountData.state,
                  reason: deployError,
                }
              : {
                  id: account.id,
                  status: 'deploying',
                  accountState: accountData.state,
                  reason: 'Waking MT5 terminal node from standby',
                }
          );
          continue;
        }

        if (accountData.state !== 'DEPLOYED') {
          allReady = false;
          syncResults.push({
            id: account.id,
            status: 'deploying',
            accountState: accountData.state,
            reason: `Booting MT5 node (${accountData.state})`,
          });
          continue;
        }

        if (accountData.connectionStatus !== 'CONNECTED') {
          allReady = false;
          await dbClient
            .from('mt5_accounts')
            .update({ connection_status: 'pending' } as any)
            .eq('id', account.id);
          syncResults.push({
            id: account.id,
            status: 'connecting',
            accountState: accountData.state,
            connectionStatus: accountData.connectionStatus || 'CONNECTING',
            reason: `Connecting to broker server (${accountData.connectionStatus || 'CONNECTING'})`,
          });
          continue;
        }

        const clientBase = getClientApiBase(accountData.region);

        // 2. Fetch live account balance, equity, leverage & currency
        const { ok: infoOk, data: infoData } = await fetchJsonSafe(
          `${clientBase}/users/current/accounts/${metaAccountId}/account-information`,
          metaApiToken
        );

        let currentAccountBalance = Number(account.balance ?? 0);
        let currentAccountEquity = Number(account.equity ?? currentAccountBalance);
        if (infoOk && infoData) {
          const balance = Number(infoData.balance ?? 0);
          const equity = Number(infoData.equity ?? balance);
          currentAccountBalance = balance;
          currentAccountEquity = equity;
          latestBalance = balance;
          latestEquity = equity;

          await dbClient
            .from('mt5_accounts')
            .update({
              balance,
              equity,
              currency: infoData.currency || account.currency || 'USD',
              leverage: infoData.leverage ?? account.leverage ?? null,
              broker_name: infoData.broker || account.broker_name || null,
              connection_status: 'deployed',
              is_connected: true,
              is_active: true,
            } as any)
            .eq('id', account.id);
        }

        // 3. Fetch live OPEN positions from MetaAPI & enforce active Risk Guard rules
        const { ok: posOk, data: positionsData } = await fetchJsonSafe(
          `${clientBase}/users/current/accounts/${metaAccountId}/positions`,
          metaApiToken
        );

        const rawOpenPositions = posOk && Array.isArray(positionsData) ? positionsData : [];
        const guardOutcome = await enforceRiskGuardOnPositions({
          dbClient,
          adminClient: hasServiceRole ? admin : null,
          userId: auth.user.id,
          metaAccountId,
          clientBase,
          metaApiToken,
          openPositions: rawOpenPositions,
          accountBalance: currentAccountBalance,
          accountEquity: currentAccountEquity,
        });

        const openPositions = guardOutcome.remainingPositions;
        if (guardOutcome.violations.length > 0) {
          allEnforcedViolations.push(...guardOutcome.violations);
        }

        const liveOpenTickets = new Set<string>();
        const tradeRowsToUpsert: any[] = [];

        for (const pos of openPositions) {
          const ticket = String(pos.id || pos.positionId || '').trim();
          if (!ticket) continue;
          liveOpenTickets.add(ticket);
          totalOpenSynced++;
          const isBuy = String(pos.type || '').toUpperCase().includes('BUY');
          const totalProfit =
            Number(pos.profit ?? 0) + Number(pos.commission ?? 0) + Number(pos.swap ?? 0);

          tradeRowsToUpsert.push({
            user_id: auth.user.id,
            ticket,
            symbol: String(pos.symbol || 'UNKNOWN'),
            profit: Number(totalProfit.toFixed(2)),
            trade_type: isBuy ? 'BUY' : 'SELL',
            lot_size: Number(pos.volume ?? 0.01),
            open_price: pos.openPrice ?? null,
            entry_price: pos.openPrice ?? null,
            close_price: pos.currentPrice ?? null,
            exit_price: null,
            stop_loss: pos.stopLoss ?? null,
            take_profit: pos.takeProfit ?? null,
            commission: Number(pos.commission ?? 0),
            swap: Number(pos.swap ?? 0),
            opened_at: pos.time || new Date().toISOString(),
            closed_at: null,
            is_pending: false,
            status: 'open',
            source: 'metaapi',
            notes: null,
          });
        }

        // Skip heavy 90-day /history-deals query during fast 8s Risk Guard polls unless open count changed or a violation was force-closed
        let shouldSyncHistory = !guardOnly || guardOutcome.violations.length > 0;
        if (!shouldSyncHistory && posOk) {
          const { count: dbOpenCount } = await dbClient
            .from('trades')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', auth.user.id)
            .eq('source', 'metaapi')
            .is('closed_at', null);
          if ((dbOpenCount ?? 0) !== openPositions.length) {
            shouldSyncHistory = true;
          }
        }

        let dealsRes: { ok: boolean; status: number; data: any } = {
          ok: false,
          status: 200,
          data: [],
        };

        if (shouldSyncHistory) {
          // 4. Fetch recent closed history & balance cashflow deals (90 days)
          const endIso = new Date().toISOString();
          const startIso = new Date(Date.now() - 90 * 24 * 60 * 60 * 1000).toISOString();
          dealsRes = await fetchJsonSafe(
            `${clientBase}/users/current/accounts/${metaAccountId}/history-deals/time/${encodeURIComponent(startIso)}/${encodeURIComponent(endIso)}`,
            metaApiToken
          );
          if (!dealsRes.ok || !Array.isArray(dealsRes.data)) {
            dealsRes = await fetchJsonSafe(
              `${clientBase}/users/current/accounts/${metaAccountId}/history-deals?startTime=${encodeURIComponent(startIso)}`,
              metaApiToken
            );
          }

          const deals = dealsRes.ok && Array.isArray(dealsRes.data) ? dealsRes.data : [];
          const entryByPosition = new Map<string, any>();
          const outCountByPosition = new Map<string, number>();
          for (const d of deals) {
            if (d.entryType === 'DEAL_ENTRY_IN' && d.positionId) {
              entryByPosition.set(String(d.positionId), d);
            } else if (d.entryType === 'DEAL_ENTRY_OUT' && d.positionId) {
              const pId = String(d.positionId);
              outCountByPosition.set(pId, (outCountByPosition.get(pId) || 0) + 1);
            }
          }

          const entryAppliedPositions = new Set<string>();
          for (const deal of deals) {
            if (deal.type === 'DEAL_TYPE_BALANCE' || deal.type === 'DEAL_TYPE_CREDIT') {
              const amount = Number(deal.profit ?? 0);
              if (!Number.isFinite(amount) || amount === 0) continue;
              const dealId = String(deal.id || deal.time || '').trim();
              if (!dealId) continue;
              const isDeposit = amount > 0;
              tradeRowsToUpsert.push({
                user_id: auth.user.id,
                ticket: `cashflow:${dealId}`,
                symbol: isDeposit ? 'DEPOSIT' : 'WITHDRAWAL',
                profit: Number(amount.toFixed(2)),
                trade_type: isDeposit ? 'DEPOSIT' : 'WITHDRAWAL',
                lot_size: 0,
                open_price: null,
                entry_price: null,
                close_price: null,
                exit_price: null,
                stop_loss: null,
                take_profit: null,
                commission: 0,
                swap: 0,
                opened_at: deal.time || new Date().toISOString(),
                closed_at: deal.time || new Date().toISOString(),
                is_pending: false,
                status: 'cashflow',
                source: 'metaapi_cashflow',
                notes: String(deal.brokerComment || deal.comment || '').slice(0, 240) || null,
              });
              continue;
            }

            if (deal.entryType !== 'DEAL_ENTRY_OUT') continue;
            const posId = deal.positionId ? String(deal.positionId) : '';
            const dealId = deal.id ? String(deal.id) : '';
            const isPartialOrStillOpen =
              Boolean(posId) &&
              (liveOpenTickets.has(posId) || (outCountByPosition.get(posId) || 0) > 1);
            const ticket =
              isPartialOrStillOpen && dealId ? `${posId}:${dealId}` : String(posId || dealId).trim();
            if (!ticket) continue;

            const entryDeal = posId ? entryByPosition.get(posId) : null;
            const applyEntryFees = Boolean(entryDeal) && (!posId || !entryAppliedPositions.has(posId));
            if (posId && applyEntryFees) entryAppliedPositions.add(posId);

            const isBuy = entryDeal
              ? String(entryDeal.type || '').toUpperCase().includes('BUY')
              : !String(deal.type || '').toUpperCase().includes('BUY');
            const totalProfit =
              Number(deal.profit ?? 0) +
              Number(deal.commission ?? 0) +
              Number(deal.swap ?? 0) +
              (applyEntryFees ? Number(entryDeal?.commission ?? 0) + Number(entryDeal?.swap ?? 0) : 0);

            totalClosedSynced++;
            tradeRowsToUpsert.push({
              user_id: auth.user.id,
              ticket,
              symbol: String(deal.symbol || entryDeal?.symbol || 'UNKNOWN'),
              profit: Number(totalProfit.toFixed(2)),
              trade_type: isBuy ? 'BUY' : 'SELL',
              lot_size: Number(deal.volume ?? entryDeal?.volume ?? 0.01),
              open_price: entryDeal?.price ?? deal.openPrice ?? null,
              entry_price: entryDeal?.price ?? deal.openPrice ?? null,
              close_price: deal.price ?? null,
              exit_price: deal.price ?? null,
              stop_loss: deal.stopLoss ?? entryDeal?.stopLoss ?? null,
              take_profit: deal.takeProfit ?? entryDeal?.takeProfit ?? null,
              commission: Number(
                (Number(deal.commission ?? 0) + (applyEntryFees ? Number(entryDeal?.commission ?? 0) : 0)).toFixed(2)
              ),
              swap: Number(
                (Number(deal.swap ?? 0) + (applyEntryFees ? Number(entryDeal?.swap ?? 0) : 0)).toFixed(2)
              ),
              opened_at: entryDeal?.time || deal.time,
              closed_at: deal.time,
              is_pending: false,
              status: 'closed',
              source: 'metaapi',
              notes: null,
            });
          }
        }

        // 5. Close any previously open MetaAPI trades only when both /positions and /history-deals succeeded
        if (posOk && dealsRes.ok) {
          const { data: prevOpenRows } = await dbClient
            .from('trades')
            .select('id, ticket')
            .eq('user_id', auth.user.id)
            .eq('source', 'metaapi')
            .is('closed_at', null);

          const upsertingClosedTickets = new Set(
            tradeRowsToUpsert.filter((r) => r.closed_at).map((r) => String(r.ticket))
          );

          for (const prev of prevOpenRows || []) {
            const tkt = String((prev as any).ticket || '');
            if (tkt && !liveOpenTickets.has(tkt) && !upsertingClosedTickets.has(tkt)) {
              await dbClient
                .from('trades')
                .update({ closed_at: new Date().toISOString(), status: 'closed' } as any)
                .eq('id', (prev as any).id);
            }
          }
        }

        // 6. Safe write by matching existing tickets (with dedupe cleanup if duplicates exist)
        if (tradeRowsToUpsert.length > 0) {
          const dedupedByTicket = new Map<string, any>();
          for (const row of tradeRowsToUpsert) {
            const key = String(row.ticket);
            const prev = dedupedByTicket.get(key);
            if (!prev || (!prev.closed_at && row.closed_at)) {
              dedupedByTicket.set(key, row);
            }
          }
          const uniqueRows = Array.from(dedupedByTicket.values());
          const incomingTickets = new Set(uniqueRows.map((r) => String(r.ticket)));
          const { data: existingTrades, error: existingErr } = await dbClient
            .from('trades')
            .select(
              'id, ticket, profit, close_price, exit_price, stop_loss, take_profit, closed_at, status, commission, swap'
            )
            .eq('user_id', auth.user.id)
            .limit(5000);

          if (existingErr) {
            throw existingErr;
          }

          const existingMap = new Map<string, any>();
          const duplicateIdsToDelete: string[] = [];
          (existingTrades || []).forEach((row: any) => {
            if (!row.ticket) return;
            const key = String(row.ticket);
            if (!existingMap.has(key)) {
              existingMap.set(key, row);
            } else if (row.id && incomingTickets.has(key)) {
              duplicateIdsToDelete.push(row.id);
            }
          });

          for (let i = 0; i < duplicateIdsToDelete.length; i += 100) {
            await dbClient
              .from('trades')
              .delete()
              .eq('user_id', auth.user.id)
              .in('id', duplicateIdsToDelete.slice(i, i + 100));
          }

          const toInsert: any[] = [];
          const toUpdate: Array<{ id: string; fields: Record<string, any> }> = [];
          for (const row of uniqueRows) {
            const existing = existingMap.get(String(row.ticket));
            if (existing) {
              const hasChanged =
                String(existing.status || '') !== String(row.status || '') ||
                Boolean(existing.closed_at) !== Boolean(row.closed_at) ||
                Number(existing.profit ?? 0) !== Number(row.profit ?? 0) ||
                Number(existing.close_price ?? 0) !== Number(row.close_price ?? 0) ||
                Number(existing.stop_loss ?? 0) !== Number(row.stop_loss ?? 0) ||
                Number(existing.take_profit ?? 0) !== Number(row.take_profit ?? 0) ||
                Number(existing.commission ?? 0) !== Number(row.commission ?? 0) ||
                Number(existing.swap ?? 0) !== Number(row.swap ?? 0);
              if (hasChanged) {
                toUpdate.push({
                  id: existing.id,
                  fields: {
                    profit: row.profit,
                    close_price: row.close_price,
                    exit_price: row.exit_price,
                    stop_loss: row.stop_loss,
                    take_profit: row.take_profit,
                    closed_at: row.closed_at,
                    status: row.status,
                    commission: row.commission,
                    swap: row.swap,
                  },
                });
              }
            } else {
              toInsert.push(row);
            }
          }

          for (let i = 0; i < toUpdate.length; i += 15) {
            await Promise.all(
              toUpdate
                .slice(i, i + 15)
                .map((item) => dbClient.from('trades').update(item.fields as any).eq('id', item.id))
            );
          }

          if (toInsert.length > 0) {
            let insertErr: any = null;
            for (let i = 0; i < toInsert.length; i += 200) {
              const { error: chunkErr } = await dbClient
                .from('trades')
                .insert(toInsert.slice(i, i + 200) as any);
              if (chunkErr) {
                insertErr = chunkErr;
                break;
              }
            }
            if (insertErr) {
              console.error('MetaAPI trade insert error:', insertErr);
            } else if (hasServiceRole && admin) {
              const executionInserts = toInsert.filter((r) => r.status !== 'cashflow');
              const latestTrade = executionInserts[executionInserts.length - 1];
              if (latestTrade) {
                const isClosed = Boolean(latestTrade.closed_at);
                const pnl = Number(latestTrade.profit ?? 0);
                const pnlLabel = isClosed ? ` (${pnl >= 0 ? '+' : ''}$${pnl.toFixed(2)})` : '';
                await dispatchUserAlert(admin, {
                  userId: auth.user.id,
                  category: 'trade',
                  title: isClosed
                    ? `Trade Closed: ${latestTrade.symbol || 'MT5'}${pnlLabel}`
                    : `New Position: ${latestTrade.symbol || 'MT5'} ${String(latestTrade.trade_type || '').toUpperCase()}`,
                  message:
                    executionInserts.length > 1
                      ? `${executionInserts.length} new MT5 executions synced to your journal.`
                      : `${String(latestTrade.trade_type || 'Trade').toUpperCase()} ${latestTrade.lot_size ?? ''} lots on ${latestTrade.symbol || 'MT5'}${pnlLabel}.`,
                  url: '/journal',
                  tag: `trade-${latestTrade.ticket || Date.now()}`,
                }).catch(() => {});
              }
            }
          }
        }

        syncResults.push({
          id: account.id,
          status: 'success',
          accountState: 'DEPLOYED',
          connectionStatus: 'CONNECTED',
          openPositions: openPositions.length,
          closedDeals: totalClosedSynced,
          enforcedViolations: guardOutcome.violations,
        });
      } catch (err: any) {
        allReady = false;
        console.error(`MetaAPI sync failure for account ${account.id}:`, err);
        syncResults.push({ id: account.id, status: 'failed', reason: err?.message || 'Sync error' });
      }
    }

    const allFailed =
      syncResults.length > 0 && syncResults.every((r) => r.status === 'failed');
    if (allFailed) {
      return {
        __httpStatus: 502,
        success: false,
        ready: false,
        error: syncResults[0]?.reason || 'MetaAPI sync failed.',
        results: syncResults,
        enforcedViolations: allEnforcedViolations,
      };
    }

    return {
      success: true,
      ready: allReady,
      message: allReady ? 'MetaAPI sync completed' : 'MT5 terminal warming up',
      openPositions: totalOpenSynced,
      closedDeals: totalClosedSynced,
      results: syncResults,
      enforcedViolations: allEnforcedViolations,
    };
  };

  const syncPromise = runUserSync();
  inFlightUserSyncs.set(auth.user.id, syncPromise);
  try {
    const payload = await syncPromise;
    const { __httpStatus, ...cleanPayload } = payload || {};
    return sendJson(res, __httpStatus || 200, cleanPayload);
  } catch (err: any) {
    console.error('MetaAPI sync error:', err);
    return sendJson(res, 500, { error: err?.message || 'Failed to sync MetaAPI trades.' });
  } finally {
    if (inFlightUserSyncs.get(auth.user.id) === syncPromise) {
      inFlightUserSyncs.delete(auth.user.id);
    }
  }
}
