import type { VercelRequest, VercelResponse } from '@vercel/node';
import crypto from 'crypto';
import {
  applyCorsHeaders,
  authenticateBearerUser,
  getSupabaseClients,
  sendJson,
} from './_paymentCatalog.js';

const METAAPI_PROVISIONING_BASE =
  'https://mt-provisioning-api-v1.agiliumtrade.agiliumtrade.ai/users/current/accounts';

export function resolveMt5SlotLimit(rawPlan?: string | null): number {
  const plan = String(rawPlan || 'starter').toLowerCase().trim();
  if (plan === 'elite' || plan === 'advanced' || plan === 'institutional') return 3;
  if (plan === 'pro' || plan === 'intermediate') return 1;
  return 0;
}

export function extractBrokerDisplayName(serverName: string): string {
  const clean = String(serverName || '').trim();
  if (!clean) return 'MT5';
  const prefix = clean.split(/[-_.]/)[0]?.trim();
  return prefix || 'MT5';
}

async function resolveCanonicalMt5Server(rawServer: string, metaApiToken: string): Promise<string> {
  const clean = String(rawServer || '').trim();
  if (!clean) return clean;
  try {
    const searchUrl = `https://mt-provisioning-api-v1.agiliumtrade.agiliumtrade.ai/known-mt-servers/5/search?query=${encodeURIComponent(clean)}`;
    const res = await fetch(searchUrl, {
      headers: { 'auth-token': metaApiToken },
    });
    if (!res.ok) return clean;
    const data = await res.json().catch(() => null);
    if (data && typeof data === 'object') {
      const targetLower = clean.toLowerCase();
      for (const servers of Object.values(data)) {
        if (Array.isArray(servers)) {
          const exactCaseInsensitive = servers.find(
            (s) => typeof s === 'string' && s.toLowerCase() === targetLower
          );
          if (exactCaseInsensitive) return String(exactCaseInsensitive);
        }
      }
    }
  } catch {
    // Fallback to user-entered server name
  }
  return clean;
}

function formatMetaApiError(raw: any, fallback: string): string {
  const msg = String(raw?.message || raw?.error || '').trim();
  if (!msg) return fallback;
  if (msg.toLowerCase().includes('top up') || raw?.status === 403) {
    return 'MetaAPI account balance needs a top-up before deploying live containers.';
  }
  if (msg.toLowerCase().includes('invalid password') || msg.toLowerCase().includes('authorization failed')) {
    return 'Broker rejected MT5 login or password. Make sure you entered your Master Password and exact server name.';
  }
  if (msg === 'Validation failed' && Array.isArray(raw?.details)) {
    return `Invalid MT5 details: ${raw.details.map((d: any) => `${d.path || 'field'}: ${d.message}`).join(', ')}`;
  }
  return msg;
}

export default async function handler(req: VercelRequest | any, res: VercelResponse | any) {
  applyCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    if (typeof res.status === 'function') {
      return res.status(200).end();
    }
    res.statusCode = 200;
    return res.end();
  }

  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method not allowed. Only POST is supported.' });
  }

  const metaApiToken = (process.env.META_API_TOKEN || '').trim();
  if (!metaApiToken) {
    console.error('META_API_TOKEN missing from server environment');
    return sendJson(res, 500, { error: 'MetaAPI credentials not configured on server.' });
  }

  const auth = await authenticateBearerUser(req);
  if (!auth.user || !auth.userClient) {
    return sendJson(res, 401, { error: auth.error || 'Authentication required.' });
  }

  const { admin, hasServiceRole } = getSupabaseClients();
  const dbClient = hasServiceRole && admin ? admin : auth.userClient;

  try {
    let body = req.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch {
        return sendJson(res, 400, { error: 'Invalid JSON body' });
      }
    }

    const action = String(body?.action || 'deploy').toLowerCase();

    // Handle explicit Disconnect -> immediately undeploy MetaAPI node & free user's MT5 slot
    if (action === 'disconnect') {
      const targetAccountNumber = body?.accountNumber ? String(body.accountNumber).trim() : null;
      const targetRowId = body?.accountRowId ? String(body.accountRowId).trim() : null;

      let query = dbClient
        .from('mt5_accounts')
        .select('id, account_number, metaapi_account_id')
        .eq('user_id', auth.user.id)
        .eq('is_connected', true);

      if (targetRowId) {
        query = query.eq('id', targetRowId);
      } else if (targetAccountNumber) {
        query = query.eq('account_number', targetAccountNumber);
      }

      const { data: rowsToDisconnect, error: fetchErr } = await query;
      if (fetchErr) {
        throw new Error(fetchErr.message || 'Failed to look up connected MT5 account.');
      }

      const undeployedIds: string[] = [];
      for (const row of (rowsToDisconnect || []) as any[]) {
        if (row.metaapi_account_id) {
          try {
            const undeployRes = await fetch(
              `${METAAPI_PROVISIONING_BASE}/${row.metaapi_account_id}/undeploy`,
              {
                method: 'POST',
                headers: { 'auth-token': metaApiToken },
              }
            );
            if (undeployRes.ok || undeployRes.status === 204 || undeployRes.status === 404) {
              undeployedIds.push(row.metaapi_account_id);
            }
          } catch (undeployErr) {
            console.warn('MetaAPI undeploy warning:', undeployErr);
          }
        }

        const { error: updErr } = await dbClient
          .from('mt5_accounts')
          .update({
            is_connected: false,
            is_active: false,
            connection_status: 'pending',
          } as any)
          .eq('id', row.id)
          .eq('user_id', auth.user.id);

        if (updErr) {
          console.warn('Could not mark mt5_accounts row disconnected:', updErr);
        }
      }

      return sendJson(res, 200, {
        success: true,
        disconnected: true,
        undeployedCount: undeployedIds.length,
        message: 'MT5 account disconnected and cloud terminal put into standby.',
      });
    }

    // Standard Deploy / Connect flow
    const accountNumber = String(body?.accountNumber || '').trim();
    const masterPassword = String(body?.masterPassword || '').trim();
    const rawBrokerServer = String(body?.brokerServer || '').trim();
    const purpose = String(body?.purpose || 'risk_journal').trim() || 'risk_journal';

    if (!accountNumber || !masterPassword || !rawBrokerServer) {
      return sendJson(res, 400, {
        error: 'Missing required credentials. Please provide Account Number, Master Password, and Broker Server.',
      });
    }

    const brokerServer = await resolveCanonicalMt5Server(rawBrokerServer, metaApiToken);

    // 1. Server-side subscription & slot entitlement verification
    const [{ data: profileRow }, { data: connectedRows }] = await Promise.all([
      dbClient
        .from('profiles')
        .select('subscription_status')
        .eq('id', auth.user.id)
        .maybeSingle(),
      dbClient
        .from('mt5_accounts')
        .select('id, account_number, metaapi_account_id')
        .eq('user_id', auth.user.id)
        .eq('is_connected', true),
    ]);

    const slotLimit = resolveMt5SlotLimit((profileRow as any)?.subscription_status);
    if (slotLimit <= 0) {
      return sendJson(res, 403, {
        error: 'Live MT5 sync requires a Pro (1 account) or Elite (up to 3 accounts) subscription.',
      });
    }

    const existingSameUserRow = (connectedRows || []).find(
      (r: any) => String(r.account_number) === accountNumber
    );
    if (!existingSameUserRow && (connectedRows || []).length >= slotLimit) {
      return sendJson(res, 403, {
        error:
          slotLimit === 1
            ? 'Pro supports 1 live MT5 account. Disconnect your current account or upgrade to Elite (up to 3 accounts).'
            : `Your plan allows up to ${slotLimit} connected MT5 accounts.`,
      });
    }

    // 2. Register or reuse MetaAPI cloud-g2 account (verify stored ID actually exists in MetaAPI!)
    let metaapiAccountId: string | null = (existingSameUserRow as any)?.metaapi_account_id || null;

    if (metaapiAccountId) {
      try {
        const verifyRes = await fetch(`${METAAPI_PROVISIONING_BASE}/${metaapiAccountId}`, {
          headers: { 'auth-token': metaApiToken },
        });
        if (!verifyRes.ok) {
          console.warn(`Stored metaapi_account_id "${metaapiAccountId}" is invalid/missing (${verifyRes.status}); re-provisioning.`);
          metaapiAccountId = null;
        }
      } catch {
        metaapiAccountId = null;
      }
    }

    if (!metaapiAccountId) {
      const listRes = await fetch(METAAPI_PROVISIONING_BASE, {
        headers: { 'auth-token': metaApiToken },
      });
      if (listRes.status === 401 || listRes.status === 403) {
        return sendJson(res, 502, {
          error: 'MetaAPI token is invalid or expired. Please update META_API_TOKEN on the server.',
        });
      }
      if (listRes.ok) {
        const accounts = await listRes.json();
        const existing = Array.isArray(accounts)
          ? accounts.find(
              (a: any) =>
                String(a.login) === accountNumber &&
                String(a.server || '').toLowerCase() === brokerServer.toLowerCase()
            )
          : null;
        if (existing) {
          metaapiAccountId = String(existing._id || existing.id);
        }
      }
    }

    if (metaapiAccountId) {
      // Ensure password/server updates take effect when reconnecting
      const updMetaRes = await fetch(`${METAAPI_PROVISIONING_BASE}/${metaapiAccountId}`, {
        method: 'PUT',
        headers: {
          'auth-token': metaApiToken,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: `Tradifive-${accountNumber}`,
          password: masterPassword,
          server: brokerServer,
        }),
      });
      if (!updMetaRes.ok) {
        const updErr = await updMetaRes.json().catch(() => ({}));
        return sendJson(res, 400, {
          error: formatMetaApiError(updErr, 'Failed to update MetaAPI account credentials.'),
        });
      }
    } else {
      const regPayload = {
        name: `Tradifive-${accountNumber}`,
        type: 'cloud-g2',
        login: accountNumber,
        password: masterPassword,
        server: brokerServer,
        platform: 'mt5',
        magic: 1000,
        reliability: 'regular',
      };

      const rawTx = String(body?.transactionId || '').replace(/[^a-zA-Z0-9]/g, '');
      const txId = rawTx.length === 32 ? rawTx : crypto.randomBytes(16).toString('hex');

      const startedAt = Date.now();
      let regRes: Response;
      let regData: any = {};

      while (true) {
        regRes = await fetch(METAAPI_PROVISIONING_BASE, {
          method: 'POST',
          headers: {
            'auth-token': metaApiToken,
            'Content-Type': 'application/json',
            'transaction-id': txId,
          },
          body: JSON.stringify(regPayload),
        });

        regData = await regRes.json().catch(() => ({}));

        if (regRes.status !== 202) {
          break;
        }

        // MetaAPI returned 202 Accepted: poll with identical transaction-id within safe serverless budget
        const retryAfterSec = Number(regRes.headers.get('retry-after') || 0);
        const recMs = Number(regData?.recommendedRetryTime || 0);
        const waitMs = Math.min(5000, Math.max(2000, recMs || (retryAfterSec ? retryAfterSec * 1000 : 3000)));

        if (Date.now() - startedAt + waitMs > 18000) {
          return sendJson(res, 202, {
            pending: true,
            transactionId: txId,
            retryAfterMs: waitMs,
            message: 'MetaAPI is provisioning your broker terminal. Continuing automatically...',
          });
        }

        await new Promise((r) => setTimeout(r, waitMs));
      }

      if (!regRes.ok) {
        if (
          regData?.message?.includes('already exists') ||
          JSON.stringify(regData).includes('already exists')
        ) {
          const listRes = await fetch(METAAPI_PROVISIONING_BASE, {
            headers: { 'auth-token': metaApiToken },
          });
          const accounts = await listRes.json().catch(() => []);
          const existing = Array.isArray(accounts)
            ? accounts.find((a: any) => String(a.login) === accountNumber)
            : null;
          if (existing) {
            metaapiAccountId = String(existing._id || existing.id);
          } else {
            return sendJson(res, 400, {
              error: 'Account already exists in MetaAPI but could not be retrieved.',
            });
          }
        } else {
          console.error('MetaAPI createAccount error:', regRes.status, regData);
          return sendJson(res, 400, {
            error: formatMetaApiError(
              { ...regData, status: regRes.status },
              'MetaAPI registration failed. Please verify account number, password, and exact broker server.'
            ),
          });
        }
      } else {
        const resolvedId = regData?.id || regData?._id || regData?.accountId;
        if (!resolvedId || typeof resolvedId !== 'string') {
          console.error('MetaAPI unexpected createAccount body:', regRes.status, regData);
          return sendJson(res, 502, {
            error:
              regData?.message ||
              `MetaAPI returned an unexpected response (HTTP ${regRes.status}). Please try again.`,
          });
        }
        metaapiAccountId = resolvedId;
      }
    }

    // 3. Deploy container on MetaAPI
    let deploymentStatus: 'deployed' | 'pending' | 'failed' = 'deployed';
    let isConnected = true;
    let warningMsg = '';

    if (metaapiAccountId) {
      const deployRes = await fetch(`${METAAPI_PROVISIONING_BASE}/${metaapiAccountId}/deploy`, {
        method: 'POST',
        headers: { 'auth-token': metaApiToken },
      });

      if (!deployRes.ok && deployRes.status !== 204) {
        const deployErr = await deployRes.json().catch(() => ({}));
        console.warn('MetaAPI deploy response:', deployRes.status, deployErr);
        if (deployErr?.message?.includes('top up') || deployRes.status === 403) {
          warningMsg =
            'Account registered in MetaAPI, but deployment is paused until MetaAPI balance is topped up.';
          deploymentStatus = 'pending';
          isConnected = false;
        } else {
          return sendJson(res, 400, {
            error: formatMetaApiError(
              { ...deployErr, status: deployRes.status },
              `MetaAPI failed to deploy account (HTTP ${deployRes.status}).`
            ),
          });
        }
      }
    }

    // 4. Persist using valid mt5_accounts columns only
    const accountPayload = {
      user_id: auth.user.id,
      account_number: accountNumber,
      broker_server: brokerServer,
      broker_name: extractBrokerDisplayName(brokerServer),
      metaapi_account_id: metaapiAccountId,
      connection_status: deploymentStatus,
      connection_purpose: purpose,
      is_active: isConnected,
      is_connected: isConnected,
    };

    const { data: existingRows } = await dbClient
      .from('mt5_accounts')
      .select('id')
      .eq('user_id', auth.user.id)
      .eq('account_number', accountNumber)
      .limit(1);

    if (existingRows && existingRows.length > 0) {
      const { error: updErr } = await dbClient
        .from('mt5_accounts')
        .update(accountPayload as any)
        .eq('id', existingRows[0].id);
      if (updErr) console.warn('Could not update mt5_accounts:', updErr);
    } else {
      const { error: insErr } = await dbClient
        .from('mt5_accounts')
        .insert(accountPayload as any);
      if (insErr) console.warn('Could not insert mt5_accounts:', insErr);
    }

    return sendJson(res, 200, {
      success: true,
      message: warningMsg || 'Account registered and booting on MetaAPI Cloud G2.',
      accountId: metaapiAccountId,
      brokerName: accountPayload.broker_name,
      warning: warningMsg || undefined,
    });
  } catch (err: any) {
    console.error('MetaAPI handler error:', err);
    return sendJson(res, 500, {
      error: err?.message || 'Internal server error during MT5 account connection.',
    });
  }
}
