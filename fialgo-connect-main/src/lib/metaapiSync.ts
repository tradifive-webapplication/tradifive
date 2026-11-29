import { supabase } from '@/lib/supabase';

export interface DeployMt5Payload {
  accountNumber: string;
  masterPassword: string;
  brokerServer: string;
  manualAccountId?: string;
  purpose?: string;
}

/**
 * Connects & deploys an MT5 account via MetaAPI (/api/deploy-metaapi primary,
 * with Supabase Edge Function fallback for Electron/offline builds).
 */
export async function deployMetaApiAccount(payload: DeployMt5Payload) {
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
        body: JSON.stringify(payload),
      });

      if (res.status !== 404) {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.error || 'Failed to deploy MT5 account.');
        }
        return data;
      }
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
    } catch {}
    throw new Error(msg);
  }

  return data;
}

/**
 * Pulls live balance, equity, open positions, and closed deals from MetaAPI
 * into Supabase (mt5_accounts, profiles, trades) and notifies Journal/RiskGuard listeners.
 */
export async function syncMetaApiAccount(userId?: string) {
  const {
    data: { session },
  } = await supabase.auth.getSession();

  if (session?.access_token && typeof window !== 'undefined' && window.location.protocol.startsWith('http')) {
    try {
      const res = await fetch('/api/sync-metaapi', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ user_id: userId || session.user.id }),
      });

      if (res.status !== 404) {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) {
          throw new Error(data?.error || 'MetaAPI sync failed');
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
}
