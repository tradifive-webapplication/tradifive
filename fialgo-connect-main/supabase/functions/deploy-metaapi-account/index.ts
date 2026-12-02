import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const ALLOWED_ORIGINS = [
  'https://www.tradifive.in',
  'https://tradifive.in',
  'https://fialgo-connect-main.vercel.app',
];

function getCorsHeaders(req: Request) {
  const origin = req.headers.get('origin') || '';
  const allowed = ALLOWED_ORIGINS.includes(origin) ? origin : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allowed,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
}

const isValidMetaApiId = (id: unknown): id is string =>
  typeof id === 'string' && /^[a-zA-Z0-9_-]{8,64}$/.test(id.trim());

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const body = await req.json()
    const { accountNumber, masterPassword, brokerServer, manualAccountId, purpose } = body

    // Validate input before calling MetaApi
    if (!accountNumber || !masterPassword || !brokerServer) {
      throw new Error('Missing required fields. Please ensure MT5 ID, Password, and Server are all filled out.');
    }

    const cleanAccNum = String(accountNumber).trim();
    const cleanServer = String(brokerServer).trim();
    if (!/^[A-Za-z0-9._-]{3,24}$/.test(cleanAccNum) || cleanServer.length > 120) {
      throw new Error('Invalid MT5 account number or broker server format.');
    }

    // 1. Initialize Supabase Admin and verify authenticated user BEFORE deploying MetaAPI account
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? ''
    )

    const authHeader = req.headers.get('Authorization')
    const bearerToken = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
    if (!bearerToken) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized: Missing authentication token' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401 }
      )
    }

    const { data: { user: authUser }, error: authErr } = await supabaseAdmin.auth.getUser(bearerToken)
    if (authErr || !authUser?.id) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized: Invalid session token' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401 }
      )
    }

    // Verify subscription entitlement & slot limit + cross-user account ownership
    const [{ data: profileRow }, { data: conflictingAcc }] = await Promise.all([
      supabaseAdmin
        .from('profiles')
        .select('subscription_status, next_billing_at')
        .eq('id', authUser.id)
        .maybeSingle(),
      supabaseAdmin
        .from('mt5_accounts')
        .select('user_id')
        .eq('account_number', cleanAccNum)
        .neq('user_id', authUser.id)
        .limit(1)
        .maybeSingle(),
    ]);

    if (conflictingAcc) {
      return new Response(
        JSON.stringify({ error: 'This MT5 account number is already linked to another user.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 409 }
      );
    }

    const tier = String(profileRow?.subscription_status || 'starter').toLowerCase();
    const isExpired = Boolean(profileRow?.next_billing_at && new Date(profileRow.next_billing_at).getTime() <= Date.now());
    if (isExpired || !['pro', 'elite', 'intermediate', 'advanced', 'institutional'].includes(tier)) {
      return new Response(
        JSON.stringify({ error: 'Active Pro or Elite subscription required for MT5 cloud sync.' }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 403 }
      );
    }

    const META_API_TOKEN = Deno.env.get('META_API_TOKEN')
    if (!META_API_TOKEN) throw new Error('META_API_TOKEN not configured in Supabase')

    let metaapiAccountId: string | undefined;
    if (manualAccountId) {
      if (!isValidMetaApiId(manualAccountId)) {
        throw new Error('Invalid MetaAPI account identifier');
      }
      const { data: idOwner } = await supabaseAdmin
        .from('mt5_accounts')
        .select('user_id')
        .eq('metaapi_account_id', String(manualAccountId).trim())
        .neq('user_id', authUser.id)
        .limit(1)
        .maybeSingle();
      if (idOwner) {
        return new Response(
          JSON.stringify({ error: 'Unauthorized MetaAPI container reference.' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 403 }
        );
      }
      metaapiAccountId = String(manualAccountId).trim();
    }

    const metaApiUrl = 'https://mt-provisioning-api-v1.agiliumtrade.agiliumtrade.ai/users/current/accounts';

    if (!metaapiAccountId) {
      let existingAccount: any = null;
      try {
        const listRes = await fetch(metaApiUrl, {
          headers: { 'auth-token': META_API_TOKEN }
        });
        if (listRes.ok) {
          const accounts = await listRes.json();
          existingAccount = Array.isArray(accounts)
            ? accounts.find((a: any) => String(a.login) === cleanAccNum && String(a.server || '').toLowerCase() === cleanServer.toLowerCase())
            : null;
        }
      } catch (e) {
        console.warn("Could not check existing accounts", e);
      }

      if (existingAccount) {
        const candidateId = String(existingAccount.id || existingAccount._id || '').trim();
        if (!isValidMetaApiId(candidateId)) throw new Error('Invalid existing MetaAPI container');
        const { data: idOwner } = await supabaseAdmin
          .from('mt5_accounts')
          .select('user_id')
          .eq('metaapi_account_id', candidateId)
          .neq('user_id', authUser.id)
          .limit(1)
          .maybeSingle();
        if (idOwner) {
          return new Response(
            JSON.stringify({ error: 'This MT5 container belongs to another TradiFive user.' }),
            { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 409 }
          );
        }
        metaapiAccountId = candidateId;
      } else {
        const registrationPayload = {
          name: `Tradifive-${cleanAccNum}`,
          type: 'cloud-g2',
          login: cleanAccNum,
          password: masterPassword,
          server: cleanServer,
          platform: 'mt5',
          magic: 1000,
          reliability: 'regular'
        };

        const txId = crypto.randomUUID().replace(/-/g, '').slice(0, 32);
        const registerResponse = await fetch(metaApiUrl, {
          method: 'POST',
          headers: {
            'auth-token': META_API_TOKEN,
            'Content-Type': 'application/json',
            'transaction-id': txId,
          },
          body: JSON.stringify(registrationPayload)
        });

        const metaApiData = await registerResponse.json();

        if (!registerResponse.ok) {
          if (registerResponse.status === 400 && (metaApiData.message?.includes('already exists') || JSON.stringify(metaApiData).includes('already exists'))) {
            const listRes = await fetch(metaApiUrl, { headers: { 'auth-token': META_API_TOKEN } });
            const accounts = await listRes.json();
            const existing = Array.isArray(accounts)
              ? accounts.find((a: any) => String(a.login) === cleanAccNum && String(a.server || '').toLowerCase() === cleanServer.toLowerCase())
              : null;
            if (existing) {
              const cid = String(existing.id || existing._id || '').trim();
              const { data: idOwner } = await supabaseAdmin
                .from('mt5_accounts')
                .select('user_id')
                .eq('metaapi_account_id', cid)
                .neq('user_id', authUser.id)
                .limit(1)
                .maybeSingle();
              if (idOwner) {
                return new Response(
                  JSON.stringify({ error: 'Account already connected to another user.' }),
                  { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 409 }
                );
              }
              metaapiAccountId = cid;
            } else {
              throw new Error('Account exists under a different server and could not be retrieved');
            }
          } else {
            throw new Error(metaApiData.message || 'MetaApi registration failed');
          }
        } else {
          metaapiAccountId = String(metaApiData.id || metaApiData.accountId || '').trim();
        }
      }
    }

    // Always verify/sync credentials with MetaAPI PUT when reusing a container
    if (metaapiAccountId && isValidMetaApiId(metaapiAccountId)) {
      const updRes = await fetch(`${metaApiUrl}/${encodeURIComponent(metaapiAccountId)}`, {
        method: 'PUT',
        headers: { 'auth-token': META_API_TOKEN, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: `Tradifive-${cleanAccNum}`,
          password: masterPassword,
          server: cleanServer,
        }),
      });
      if (!updRes.ok) {
        throw new Error('Failed to verify MT5 credentials against MetaAPI.');
      }
    }

    let deploymentStatus = 'deployed';
    if (metaapiAccountId && isValidMetaApiId(metaapiAccountId)) {
      try {
        const deployRes = await fetch(
          `https://mt-provisioning-api-v1.agiliumtrade.agiliumtrade.ai/users/current/accounts/${encodeURIComponent(metaapiAccountId)}/deploy`,
          {
            method: 'POST',
            headers: { 'auth-token': META_API_TOKEN },
          }
        );
        if (!deployRes.ok && deployRes.status === 403) {
          deploymentStatus = 'pending_topup';
        }
      } catch (deployErr) {
        console.warn("Deploy call warning:", deployErr);
      }
    }

    const targetUserId = authUser.id;
    {
      const payload = {
        user_id: targetUserId,
        account_number: cleanAccNum,
        broker_server: cleanServer,
        metaapi_account_id: metaapiAccountId,
        connection_status: deploymentStatus,
        connection_purpose: purpose || 'risk_journal',
        is_active: true,
        is_connected: deploymentStatus === 'deployed',
      };

      const { data: existingRows } = await supabaseAdmin
        .from('mt5_accounts')
        .select('id')
        .eq('user_id', targetUserId)
        .eq('account_number', cleanAccNum)
        .limit(1);

      const { error: updateError } = existingRows && existingRows.length > 0
        ? await supabaseAdmin.from('mt5_accounts').update(payload).eq('id', existingRows[0].id).eq('user_id', targetUserId)
        : await supabaseAdmin.from('mt5_accounts').insert(payload);

      if (updateError) {
        console.warn("Save notice for mt5_accounts:", updateError)
      }
    }

    return new Response(
      JSON.stringify({
        message: 'Account deployed successfully',
        accountId: metaapiAccountId
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    )
  } catch (error: any) {
    console.error("Critical Function Error:", error);
    return new Response(
      JSON.stringify({
        error: 'MetaAPI deployment error. Please verify credentials and try again.',
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
    )
  }
})
