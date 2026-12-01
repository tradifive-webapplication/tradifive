import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const body = await req.json()
    console.log("Received deployment request:", { ...body, masterPassword: '***' })
    const { accountNumber, masterPassword, brokerServer, manualAccountId, purpose } = body

    // Validate input before calling MetaApi
    if (!accountNumber || !masterPassword || !brokerServer) {
      console.error("Missing fields in request:", { accountNumber: !!accountNumber, masterPassword: !!masterPassword, brokerServer: !!brokerServer });
      throw new Error('Missing required fields. Please ensure MT5 ID, Password, and Server are all filled out.');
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

    let metaapiAccountId = manualAccountId;

    if (!metaapiAccountId) {
      // 2. Fetch the MetaApi Token from Env
      const META_API_TOKEN = Deno.env.get('META_API_TOKEN')
      if (!META_API_TOKEN) throw new Error('META_API_TOKEN not configured in Supabase')

      // 3. Register Account with MetaApi
      const metaApiUrl = 'https://mt-provisioning-api-v1.agiliumtrade.agiliumtrade.ai/users/current/accounts';
      
      // FIRST: Check if an account with this login already exists in MetaApi to avoid slow re-provisioning
      let existingAccount: any = null;
      try {
        const listRes = await fetch(metaApiUrl, {
          headers: { 'auth-token': META_API_TOKEN }
        });
        if (listRes.ok) {
          const accounts = await listRes.json();
          existingAccount = accounts.find((a: any) => a.login === String(accountNumber) && a.server === brokerServer);
        }
      } catch (e) {
        console.warn("Could not check existing accounts", e);
      }

      if (existingAccount) {
        console.log("Reusing existing MetaApi account:", existingAccount.id);
        metaapiAccountId = String(existingAccount.id || existingAccount._id);
      } else {
        const registrationPayload = {
          name: `Tradifive-${accountNumber}`,
          type: 'cloud-g2',
          login: String(accountNumber),
          password: masterPassword,
          server: brokerServer,
          platform: 'mt5',
          magic: 1000,
          reliability: 'regular'
        };

        console.log("Registering with MetaApi. Payload:", JSON.stringify({ ...registrationPayload, password: '***' }));
        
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
          console.error('MetaApi Registration Error:', metaApiData);
          
          if (metaApiData.message === 'Validation failed' && metaApiData.details) {
            const details = metaApiData.details.map((d: any) => `${d.path}: ${d.message}`).join(', ');
            throw new Error(`MetaApi Validation Failed: ${details}`);
          }

          if (registerResponse.status === 400 && (metaApiData.message?.includes('already exists') || JSON.stringify(metaApiData).includes('already exists'))) {
            const listRes = await fetch(metaApiUrl, { headers: { 'auth-token': META_API_TOKEN } });
            const accounts = await listRes.json();
            const existing = accounts.find((a: any) => a.login === accountNumber);
            if (existing) {
              metaApiData.id = existing.id;
            } else {
              throw new Error('Account exists but could not be retrieved');
            }
          } else {
            throw new Error(metaApiData.message || 'MetaApi: ' + JSON.stringify(metaApiData));
          }
        }

        metaapiAccountId = String(metaApiData.id || metaApiData.accountId || '');
        console.log("MetaApi account created successfully:", metaapiAccountId);
      }
    }

    let deploymentStatus = 'deployed';
    if (metaapiAccountId) {
      try {
        const META_API_TOKEN = Deno.env.get('META_API_TOKEN');
        if (META_API_TOKEN) {
          const deployRes = await fetch(
            `https://mt-provisioning-api-v1.agiliumtrade.agiliumtrade.ai/users/current/accounts/${metaapiAccountId}/deploy`,
            {
              method: 'POST',
              headers: { 'auth-token': META_API_TOKEN },
            }
          );
          if (!deployRes.ok && deployRes.status === 403) {
            deploymentStatus = 'pending_topup';
          }
        }
      } catch (deployErr) {
        console.warn("Deploy call warning:", deployErr);
      }
    }

    // 5. Update the authenticated user's mt5_accounts record cleanly
    const targetUserId = authUser.id;
    {
      console.log("Saving to mt5_accounts for user:", targetUserId)
      const payload = {
        user_id: targetUserId,
        account_number: String(accountNumber),
        broker_server: String(brokerServer),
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
        .eq('account_number', String(accountNumber))
        .limit(1);

      const { error: updateError } = existingRows && existingRows.length > 0
        ? await supabaseAdmin.from('mt5_accounts').update(payload).eq('id', existingRows[0].id)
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
  } catch (error) {
    console.error("Critical Function Error:", error);
    return new Response(
      JSON.stringify({ 
        error: error?.message || 'MetaApi deployment error',
      }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
    )
  }
})
