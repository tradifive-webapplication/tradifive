import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  applyCorsHeaders,
  authenticateBearerUser,
  getSupabaseClients,
  sendJson,
} from './_paymentCatalog.js';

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

  const metaApiToken = process.env.META_API_TOKEN;
  if (!metaApiToken) {
    console.error('META_API_TOKEN missing from server environment');
    return sendJson(res, 500, { error: 'MetaAPI credentials not configured on server.' });
  }

  const auth = await authenticateBearerUser(req);
  if (!auth.user || !auth.userClient) {
    return sendJson(res, 401, { error: auth.error || 'Authentication required to deploy MT5 account.' });
  }

  try {
    let body = req.body;
    if (typeof body === 'string') {
      try {
        body = JSON.parse(body);
      } catch {
        return sendJson(res, 400, { error: 'Invalid JSON body' });
      }
    }

    const { accountNumber, masterPassword, brokerServer } = body || {};

    if (!accountNumber || !masterPassword || !brokerServer) {
      return sendJson(res, 400, {
        error: 'Missing required credentials. Please provide accountNumber, masterPassword, and brokerServer.',
      });
    }

    const metaApiUrl = 'https://mt-provisioning-api-v1.agiliumtrade.agiliumtrade.ai/users/current/accounts';

    let metaapiAccountId: string | null = null;
    try {
      const listRes = await fetch(metaApiUrl, {
        headers: { 'auth-token': metaApiToken },
      });
      if (listRes.ok) {
        const accounts = await listRes.json();
        const existing = accounts.find(
          (a: any) => String(a.login) === String(accountNumber) && a.server === brokerServer
        );
        if (existing) {
          metaapiAccountId = String(existing._id || existing.id);
        }
      }
    } catch (e) {
      console.warn('Could not list MetaAPI accounts:', e);
    }

    if (!metaapiAccountId) {
      const regPayload = {
        name: `Tradifive-${accountNumber}`,
        type: 'cloud-g1',
        login: String(accountNumber),
        password: masterPassword,
        server: brokerServer,
        platform: 'mt5',
        magic: 1000,
        reliability: 'regular',
      };

      const regRes = await fetch(metaApiUrl, {
        method: 'POST',
        headers: {
          'auth-token': metaApiToken,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(regPayload),
      });

      const regData = await regRes.json();

      if (!regRes.ok) {
        if (regData.message?.includes('already exists') || JSON.stringify(regData).includes('already exists')) {
          const listRes = await fetch(metaApiUrl, { headers: { 'auth-token': metaApiToken } });
          const accounts = await listRes.json();
          const existing = accounts.find((a: any) => String(a.login) === String(accountNumber));
          if (existing) {
            metaapiAccountId = String(existing._id || existing.id);
          } else {
            return sendJson(res, 400, { error: 'Account already exists in MetaAPI but could not be retrieved.' });
          }
        } else {
          return sendJson(res, 400, {
            error: regData.message || 'MetaAPI registration failed. Please verify login and server.',
          });
        }
      } else {
        metaapiAccountId = String(regData.id || regData._id || regData.accountId);
      }
    }

    let deploymentStatus = 'deployed';
    let warningMsg = '';

    if (metaapiAccountId) {
      try {
        const deployRes = await fetch(`${metaApiUrl}/${metaapiAccountId}/deploy`, {
          method: 'POST',
          headers: { 'auth-token': metaApiToken },
        });

        if (!deployRes.ok) {
          const deployErr = await deployRes.json().catch(() => ({}));
          console.warn('MetaAPI deploy response:', deployRes.status, deployErr);
          if (deployErr.message?.includes('top up') || deployRes.status === 403) {
            warningMsg =
              'Account registered in MetaAPI, but deployment is paused until MetaAPI balance is topped up.';
            deploymentStatus = 'pending_topup';
          }
        }
      } catch (deployEx) {
        console.warn('Deploy call exception:', deployEx);
      }
    }

    const { admin, hasServiceRole } = getSupabaseClients();
    const dbClient = hasServiceRole && admin ? admin : auth.userClient;

    try {
      const accountPayload = {
        user_id: auth.user.id,
        account_number: String(accountNumber),
        broker_server: String(brokerServer),
        metaapi_account_id: metaapiAccountId,
        connection_status: deploymentStatus,
        connection_purpose: 'risk_journal',
        is_active: true,
        is_connected: deploymentStatus === 'deployed',
      };

      const { data: existingRows } = await dbClient
        .from('mt5_accounts')
        .select('id')
        .eq('user_id', auth.user.id)
        .eq('account_number', String(accountNumber))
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
    } catch (dbErr) {
      console.warn('Could not save to Supabase mt5_accounts:', dbErr);
    }

    return sendJson(res, 200, {
      success: true,
      message: warningMsg || 'Account successfully registered and deployed with MetaAPI.',
      accountId: metaapiAccountId,
      warning: warningMsg || undefined,
    });
  } catch (err: any) {
    console.error('MetaAPI handler error:', err);
    return sendJson(res, 500, {
      error: err?.message || 'Internal server error during MT5 account connection.',
    });
  }
}
