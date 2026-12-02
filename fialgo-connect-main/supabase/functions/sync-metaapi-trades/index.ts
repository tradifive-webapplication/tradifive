import { serve } from "https://deno.land/std@0.168.0/http/server.ts"
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

const PROVISIONING_BASE = 'https://mt-provisioning-api-v1.agiliumtrade.agiliumtrade.ai'

function getClientApiBase(region?: string | null) {
  const clean = (region || '').trim()
  return clean
    ? `https://mt-client-api-v1.${clean}.agiliumtrade.ai`
    : 'https://mt-client-api-v1.agiliumtrade.agiliumtrade.ai'
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders })
  }

  try {
    const serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') ?? '';
    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL') ?? '',
      serviceKey
    )

    const META_API_TOKEN = Deno.env.get('META_API_TOKEN')
    if (!META_API_TOKEN) throw new Error('META_API_TOKEN not configured')

    let scopedUserId: string | null = null
    const authHeader = req.headers.get('Authorization')
    const token = authHeader && authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : ''
    const isEqualConstTime = (a: string, b: string) => {
      if (!a || !b || a.length !== b.length) return false;
      let diff = 0;
      for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
      return diff === 0;
    };
    const isServiceCaller = isEqualConstTime(token, serviceKey);

    if (!isServiceCaller) {
      if (!token) {
        return new Response(
          JSON.stringify({ error: 'Unauthorized: Missing session token' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401 }
        )
      }
      const { data: { user }, error: userErr } = await supabaseAdmin.auth.getUser(token)
      if (userErr || !user?.id) {
        return new Response(
          JSON.stringify({ error: 'Unauthorized: Invalid session token' }),
          { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 401 }
        )
      }
      scopedUserId = user.id
    } else {
      try {
        const body = await req.json()
        if (body?.user_id) scopedUserId = String(body.user_id)
      } catch {
        // Service cron invocation without body syncs all active deployed accounts
      }
    }

    let query = supabaseAdmin.from('mt5_accounts').select('*')
    if (scopedUserId) {
      query = query.eq('user_id', scopedUserId)
    } else {
      query = query.in('connection_status', ['deployed', 'deploying', 'connecting'])
    }

    const { data: accounts, error: accError } = await query
    if (accError) throw accError

    if (!accounts || accounts.length === 0) {
      return new Response(
        JSON.stringify({ message: 'No active accounts to sync', results: [] }),
        { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
      )
    }

    const syncResults: any[] = []

    for (const account of accounts) {
      const accountId = account.metaapi_account_id
      if (!accountId) continue

      try {
        const accountRes = await fetch(
          `${PROVISIONING_BASE}/users/current/accounts/${accountId}`,
          { headers: { 'auth-token': META_API_TOKEN } }
        )
        const accountData = await accountRes.json().catch(() => null)
        if (!accountRes.ok || !accountData) {
          syncResults.push({ id: account.id, status: 'failed', reason: 'Account status lookup failed' })
          continue
        }

        if (accountData.state === 'UNDEPLOYED') {
          await fetch(`${PROVISIONING_BASE}/users/current/accounts/${accountId}/deploy`, {
            method: 'POST',
            headers: { 'auth-token': META_API_TOKEN },
          }).catch(() => {})
          syncResults.push({ id: account.id, status: 'deploying' })
          continue
        }

        if (accountData.state !== 'DEPLOYED' || accountData.connectionStatus !== 'CONNECTED') {
          syncResults.push({
            id: account.id,
            status: 'skipped',
            reason: `State: ${accountData.state}, Connection: ${accountData.connectionStatus}`,
          })
          continue
        }

        const clientBase = getClientApiBase(accountData.region)

        // 1. Sync Account Balance & Equity
        const infoRes = await fetch(
          `${clientBase}/users/current/accounts/${accountId}/account-information`,
          { headers: { 'auth-token': META_API_TOKEN } }
        )
        if (infoRes.ok) {
          const infoData = await infoRes.json()
          const bal = Number(infoData.balance ?? 0)
          const eq = Number(infoData.equity ?? bal)
          await supabaseAdmin
            .from('mt5_accounts')
            .update({
              balance: bal,
              equity: eq,
              currency: infoData.currency || account.currency || 'USD',
              leverage: infoData.leverage ?? account.leverage ?? null,
              broker_name: infoData.broker || account.broker_name || null,
              connection_status: 'deployed',
              is_connected: true,
              is_active: true,
            })
            .eq('id', account.id)

          await supabaseAdmin
            .from('profiles')
            .update({ broker_balance: bal, broker_equity: eq })
            .eq('id', account.user_id)
        }

        const rowsToSave: any[] = []
        const openTickets = new Set<string>()

        // 2. Sync Open Positions
        const posRes = await fetch(
          `${clientBase}/users/current/accounts/${accountId}/positions`,
          { headers: { 'auth-token': META_API_TOKEN } }
        )
        const positions = posRes.ok ? await posRes.json().catch(() => []) : []
        if (Array.isArray(positions)) {
          for (const pos of positions) {
            const ticket = String(pos.id || pos.positionId || '').trim()
            if (!ticket) continue
            openTickets.add(ticket)
            const isBuy = String(pos.type || '').toUpperCase().includes('BUY')
            const pnl = Number(pos.profit ?? 0) + Number(pos.commission ?? 0) + Number(pos.swap ?? 0)
            rowsToSave.push({
              user_id: account.user_id,
              ticket,
              symbol: String(pos.symbol || 'UNKNOWN'),
              profit: Number(pnl.toFixed(2)),
              trade_type: isBuy ? 'BUY' : 'SELL',
              lot_size: Number(pos.volume ?? 0.01),
              open_price: pos.openPrice ?? null,
              entry_price: pos.openPrice ?? null,
              close_price: pos.currentPrice ?? null,
              stop_loss: pos.stopLoss ?? null,
              take_profit: pos.takeProfit ?? null,
              commission: Number(pos.commission ?? 0),
              swap: Number(pos.swap ?? 0),
              opened_at: pos.time || new Date().toISOString(),
              closed_at: null,
              is_pending: false,
              status: 'open',
              source: 'metaapi',
            })
          }
        }

        // 3. Sync Closed History Deals (30-day lookback + entry price matching)
        const endIso = new Date().toISOString()
        const startIso = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
        let dealsRes = await fetch(
          `${clientBase}/users/current/accounts/${accountId}/history-deals/time/${encodeURIComponent(startIso)}/${encodeURIComponent(endIso)}`,
          { headers: { 'auth-token': META_API_TOKEN } }
        )
        if (!dealsRes.ok) {
          dealsRes = await fetch(
            `${clientBase}/users/current/accounts/${accountId}/history-deals?startTime=${encodeURIComponent(startIso)}`,
            { headers: { 'auth-token': META_API_TOKEN } }
          )
        }
        const deals = dealsRes.ok ? await dealsRes.json().catch(() => []) : []
        if (Array.isArray(deals)) {
          const entryMap = new Map<string, any>()
          for (const d of deals) {
            if (d.entryType === 'DEAL_ENTRY_IN' && d.positionId) {
              entryMap.set(String(d.positionId), d)
            }
          }

          for (const deal of deals) {
            if (deal.entryType !== 'DEAL_ENTRY_OUT') continue
            const posId = deal.positionId ? String(deal.positionId) : ''
            const ticket = String(deal.positionId || deal.id || '').trim()
            if (!ticket || openTickets.has(ticket)) continue

            const entryDeal = posId ? entryMap.get(posId) : null
            const isBuy = entryDeal
              ? String(entryDeal.type || '').toUpperCase().includes('BUY')
              : !String(deal.type || '').toUpperCase().includes('BUY')
            const pnl =
              Number(deal.profit ?? 0) +
              Number(deal.commission ?? 0) +
              Number(deal.swap ?? 0) +
              Number(entryDeal?.commission ?? 0) +
              Number(entryDeal?.swap ?? 0)

            rowsToSave.push({
              user_id: account.user_id,
              ticket,
              symbol: String(deal.symbol || entryDeal?.symbol || 'UNKNOWN'),
              profit: Number(pnl.toFixed(2)),
              trade_type: isBuy ? 'BUY' : 'SELL',
              lot_size: Number(deal.volume ?? entryDeal?.volume ?? 0.01),
              open_price: entryDeal?.price ?? deal.openPrice ?? null,
              entry_price: entryDeal?.price ?? deal.openPrice ?? null,
              close_price: deal.price ?? null,
              exit_price: deal.price ?? null,
              stop_loss: deal.stopLoss ?? entryDeal?.stopLoss ?? null,
              take_profit: deal.takeProfit ?? entryDeal?.takeProfit ?? null,
              commission: Number((Number(deal.commission ?? 0) + Number(entryDeal?.commission ?? 0)).toFixed(2)),
              swap: Number((Number(deal.swap ?? 0) + Number(entryDeal?.swap ?? 0)).toFixed(2)),
              opened_at: entryDeal?.time || deal.time,
              closed_at: deal.time,
              is_pending: false,
              status: 'closed',
              source: 'metaapi',
            })
          }
        }

        // 4. Close stale open MetaAPI rows that are no longer open on broker
        if (posRes.ok) {
          const { data: prevOpen } = await supabaseAdmin
            .from('trades')
            .select('id, ticket')
            .eq('user_id', account.user_id)
            .eq('source', 'metaapi')
            .is('closed_at', null)

          const closingSet = new Set(rowsToSave.filter((r) => r.closed_at).map((r) => r.ticket))
          for (const prev of prevOpen || []) {
            if (prev.ticket && !openTickets.has(prev.ticket) && !closingSet.has(prev.ticket)) {
              await supabaseAdmin
                .from('trades')
                .update({ closed_at: new Date().toISOString(), status: 'closed' })
                .eq('id', prev.id)
            }
          }
        }

        // 5. Match existing tickets cleanly before insert/update
        if (rowsToSave.length > 0) {
          const tickets = rowsToSave.map((r) => r.ticket)
          const { data: existingRows } = await supabaseAdmin
            .from('trades')
            .select('id, ticket')
            .eq('user_id', account.user_id)
            .in('ticket', tickets)

          const existingMap = new Map<string, string>()
          ;(existingRows || []).forEach((r: any) => {
            if (r.ticket) existingMap.set(String(r.ticket), r.id)
          })

          const inserts: any[] = []
          for (const row of rowsToSave) {
            const eid = existingMap.get(row.ticket)
            if (eid) {
              await supabaseAdmin
                .from('trades')
                .update({
                  profit: row.profit,
                  close_price: row.close_price,
                  exit_price: row.exit_price,
                  stop_loss: row.stop_loss,
                  take_profit: row.take_profit,
                  closed_at: row.closed_at,
                  status: row.status,
                  commission: row.commission,
                  swap: row.swap,
                })
                .eq('id', eid)
            } else {
              inserts.push(row)
            }
          }

          if (inserts.length > 0) {
            const { error: insErr } = await supabaseAdmin.from('trades').insert(inserts)
            if (insErr) console.error(`Trade insert error for account ${account.id}:`, insErr)
          }
        }

        syncResults.push({ id: account.id, status: 'success', synced: rowsToSave.length })
      } catch (err: any) {
        console.error(`Sync failure for account ${account.id}:`, err)
        syncResults.push({ id: account.id, status: 'failed', error: err.message })
      }
    }

    return new Response(
      JSON.stringify({ message: 'Sync completed', results: syncResults }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 200 }
    )
  } catch (error: any) {
    return new Response(
      JSON.stringify({ error: error.message }),
      { headers: { ...corsHeaders, 'Content-Type': 'application/json' }, status: 400 }
    )
  }
})
