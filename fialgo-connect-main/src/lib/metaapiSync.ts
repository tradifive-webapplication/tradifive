import { supabase } from '@/lib/supabase';

export interface DeployMt5Payload {
  accountNumber: string;
  masterPassword: string;
  brokerServer: string;
  manualAccountId?: string;
  purpose?: string;
}

function createMetaApiTransactionId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID().replace(/-/g, '').slice(0, 32);
  }
  return Array.from({ length: 32 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
}

/**
 * Connects & deploys an MT5 account via MetaAPI Cloud G2 (/api/deploy-metaapi primary,
 * with Supabase Edge Function fallback for Electron/offline builds).
 */
export async function deployMetaApiAccount(payload: DeployMt5Payload) {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const transactionId = createMetaApiTransactionId();

  if (session?.access_token && typeof window !== 'undefined' && window.location.protocol.startsWith('http')) {
    try {
      for (let round = 0; round < 6; round++) {
        const res = await fetch('/api/deploy-metaapi', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ ...payload, action: 'deploy', transactionId }),
        });

        if (res.status === 404) {
          break;
        }

        const data = await res.json().catch(() => ({}));
        if (res.status === 202 || data?.pending) {
          const waitMs = Math.min(6000, Math.max(2000, Number(data?.retryAfterMs || 3000)));
          await new Promise((r) => setTimeout(r, waitMs));
          continue;
        }

        if (!res.ok) {
          throw new Error(data?.error || 'Failed to deploy MT5 account.');
        }
        return data;
      }
      throw new Error('MetaAPI terminal provisioning is still taking longer than expected. Please check again in 30 seconds.');
    } catch (err: any) {
      if (err?.message && !String(err.message).includes('Failed to fetch')) {
        throw err;
      }
    }
  }

  const { data, error } = await supabase.functions.invoke('deploy-metaapi-account', {
    body: {
      accountNumber: payload.accountNumber,
      masterPassword: payload.masterPassword,
      brokerServer: payload.brokerServer,
      manualAccountId: payload.manualAccountId,
      purpose: payload.purpose || 'risk_journal',
    },
  });

  if (error) {
    let msg = error.message || 'MetaAPI deployment failed';
    try {
      const errorData = await (error as any).context?.json?.();
      if (errorData?.error) msg = errorData.error;
    } catch {
      // Ignore unparseable edge error payload
    }
    throw new Error(msg);
  }

  return data;
}

/**
 * Disconnects user's MT5 account cleanly, immediately undeploying its MetaAPI
 * container so idle cloud charges stop and the user's Pro/Elite slot is freed.
 */
export async function disconnectMetaApiAccount(options?: {
  accountNumber?: string;
  accountRowId?: string;
}) {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (session?.access_token && typeof window !== 'undefined' && window.location.protocol.startsWith('http')) {
    try {
      const res = await fetch('/api/deploy-metaapi', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          action: 'disconnect',
          accountNumber: options?.accountNumber,
          accountRowId: options?.accountRowId,
        }),
      });

      if (res.status !== 404) {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.error || 'Failed to disconnect MT5 account.');
        }
        clearLocalMt5Cache();
        return data;
      }
    } catch (err: any) {
      if (err?.message && !String(err.message).includes('Failed to fetch')) {
        throw err;
      }
    }
  }

  if (session?.user?.id) {
    let query = supabase
      .from('mt5_accounts')
      .update({ is_connected: false, is_active: false, connection_status: 'pending' })
      .eq('user_id', session.user.id)
      .eq('is_connected', true);
    if (options?.accountNumber) {
      query = query.eq('account_number', options.accountNumber);
    }
    const { error } = await query;
    if (error) throw error;

    const { count: remainingCount } = await supabase
      .from('mt5_accounts')
      .select('id', { count: 'exact', head: true })
      .eq('user_id', session.user.id)
      .eq('is_connected', true);

    if ((remainingCount ?? 0) === 0) {
      await supabase
        .from('trades')
        .delete()
        .eq('user_id', session.user.id)
        .in('source', ['metaapi', 'metaapi_cashflow']);
    }
  }

  clearLocalMt5Cache();
  return { success: true, disconnected: true };
}

function clearLocalMt5Cache() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem('tradifive_broker_connected');
    localStorage.removeItem('tradifive_cached_account_number');
    localStorage.removeItem('tradifive_broker_name');
    localStorage.removeItem('tradifive_broker_server');
    localStorage.removeItem('tradifive_selected_mt5_account_id');
    localStorage.removeItem('tradifive_cached_mt5_acc');
    localStorage.removeItem('tradifive_dashboard_snapshot_global');
    localStorage.removeItem('tradifive_dashboard_snapshot_indian');
    window.dispatchEvent(new Event('tradifive_broker_connected_update'));
  } catch {
    // Ignore storage errors
  }
}

const inFlightSyncByUser = new Map<string, Promise<any>>();

export interface SyncMetaApiOptions {
  guardOnly?: boolean;
}

/**
 * Pulls live balance, equity, open positions, and closed deals from MetaAPI
 * into Supabase (mt5_accounts, trades), enforces active Risk Guard rules
 * against live positions, and notifies Journal/RiskGuard listeners.
 * Deduplicates concurrent callers for the same user so overlapping UI mounts
 * never fire parallel inserts.
 */
export async function syncMetaApiAccount(userId?: string, options?: SyncMetaApiOptions) {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  const resolvedUserId = userId || session?.user?.id || 'anonymous';
  const existingPromise = inFlightSyncByUser.get(resolvedUserId);
  if (existingPromise) {
    return existingPromise;
  }

  const syncPromise = (async () => {
    if (session?.access_token && typeof window !== 'undefined' && window.location.protocol.startsWith('http')) {
      try {
        const res = await fetch('/api/sync-metaapi', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({
            user_id: userId || session.user.id,
            guardOnly: Boolean(options?.guardOnly),
          }),
        });

        if (res.status !== 404) {
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            throw new Error(data?.error || 'MetaAPI sync failed');
          }
          if (Array.isArray(data?.enforcedViolations) && data.enforcedViolations.length > 0) {
            window.dispatchEvent(
              new CustomEvent('tradifive:risk-breach-enforced', {
                detail: data.enforcedViolations,
              })
            );
          }
          window.dispatchEvent(new Event('tradifive:trades-updated'));
          return data;
        }
      } catch (err: any) {
        if (err?.message && !String(err.message).includes('Failed to fetch')) {
          throw err;
        }
      }
    }

    const { data, error } = await supabase.functions.invoke('sync-metaapi-trades', {
      body: { user_id: userId || session?.user?.id },
    });

    if (error) throw error;
    window.dispatchEvent(new Event('tradifive:trades-updated'));
    return data;
  })().finally(() => {
    if (inFlightSyncByUser.get(resolvedUserId) === syncPromise) {
      inFlightSyncByUser.delete(resolvedUserId);
    }
  });

  inFlightSyncByUser.set(resolvedUserId, syncPromise);
  return syncPromise;
}

/**
 * Polls `syncMetaApiAccount` across the 15-60s MetaAPI container boot window so
 * freshly connected or waking accounts finish syncing balance & initial trades.
 */
export async function waitForMetaApiInitialSync(
  userId?: string,
  options?: { maxAttempts?: number; intervalMs?: number; onReady?: (data: any) => void }
) {
  const maxAttempts = options?.maxAttempts ?? 12;
  const intervalMs = options?.intervalMs ?? 5000;

  try {
    if (typeof window !== 'undefined') {
      sessionStorage.removeItem('tradifive_last_metaapi_sync');
    }
  } catch {
    // Ignore storage errors
  }

  let lastResult: any = null;
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      lastResult = await syncMetaApiAccount(userId);
      if (lastResult?.ready) {
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new Event('tradifive:trades-updated'));
        }
        options?.onReady?.(lastResult);
        return lastResult;
      }
    } catch {
      // Non-fatal while container warms up
    }
    if (attempt < maxAttempts - 1) {
      await new Promise((r) => setTimeout(r, intervalMs));
    }
  }
  return lastResult;
}
