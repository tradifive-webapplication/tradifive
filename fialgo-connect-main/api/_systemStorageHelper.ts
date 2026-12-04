import type { SupabaseClient } from '@supabase/supabase-js';

const METAAPI_PROVISIONING_BASE = 'https://mt-provisioning-api-v1.agiliumtrade.ai';

export interface BucketStorageStat {
  id: string;
  name: string;
  public: boolean;
  fileCount: number;
  totalBytes: number;
}

export interface MetaApiQuotaMetric {
  quota: number;
  used: number;
  remaining: number;
  usageInPercents: number;
}

export interface MetaApiRegionQuota {
  region: string;
  maxAccounts: MetaApiQuotaMetric | null;
  maxDeployedG2Accounts: MetaApiQuotaMetric | null;
  maxDeployedG1Accounts: MetaApiQuotaMetric | null;
  maxDeployedCopyFactoryAccounts: MetaApiQuotaMetric | null;
}

export interface MetaApiAccountSummary {
  id: string;
  name: string;
  login: string;
  server: string;
  state: string;
  connectionStatus: string;
  type: string;
  region: string;
}

export interface SystemStorageSnapshot {
  generatedAt: string;
  dbLatencyMs: number;
  activeDbConnections: number | null;
  supabase: {
    storage: {
      totalBytes: number;
      totalFiles: number;
      buckets: BucketStorageStat[];
    };
    database: {
      tables: {
        profiles: number;
        trades: number;
        mt5_accounts: number;
        social_posts: number;
        social_post_comments: number;
        notifications: number;
        ai_chat_messages: number;
      };
      plans: {
        starter: number;
        pro: number;
        elite: number;
      };
      mt5ConnectedRows: number;
      storyBase64Count: number;
      storyBase64Bytes: number;
    };
  };
  metaApi: {
    configured: boolean;
    reachable: boolean;
    error: string | null;
    billingDashboardUrl: string;
    billingNote: string;
    totalAccounts: number;
    deployedCount: number;
    undeployedCount: number;
    connectedCount: number;
    cloudG2Count: number;
    cloudG1Count: number;
    regions: MetaApiRegionQuota[];
    primarySummary: {
      maxAccounts: MetaApiQuotaMetric | null;
      maxDeployedG2Accounts: MetaApiQuotaMetric | null;
    };
    accounts: MetaApiAccountSummary[];
  };
  aiCoach: {
    configured: boolean;
    billingDashboardUrl: string;
    todayIST: string;
    totalCreditsUsedToday: number;
    totalDailyAllocationAcrossUsers: number;
    activeUsersToday: number;
    messagesLast24h: number;
  };
  resend: {
    configured: boolean;
    reachable: boolean;
    error: string | null;
    billingDashboardUrl: string;
    sentTodayUtc: number;
    sentRecentSampleCount: number;
    hasMoreSample: boolean;
    verifiedDomains: string[];
  };
  integrations: {
    supabaseServiceRole: boolean;
    metaApi: boolean;
    geminiAi: boolean;
    resendEmail: boolean;
    razorpay: boolean;
    telegramBot: boolean;
    webPush: boolean;
  };
}

function normalizeQuotaMetric(raw: any): MetaApiQuotaMetric | null {
  if (!raw || typeof raw !== 'object') return null;
  const quota = Number(raw.quota);
  const pct = Number(raw.usageInPercents ?? 0);
  if (!Number.isFinite(quota) || quota < 0) return null;
  const clampedPct = Number.isFinite(pct) ? Math.max(0, pct) : 0;
  const used = Math.min(quota, Math.round((clampedPct / 100) * quota));
  const remaining = Math.max(0, quota - used);
  return {
    quota,
    used,
    remaining,
    usageInPercents: Number(clampedPct.toFixed(1)),
  };
}

async function fetchJsonWithTimeout(url: string, headers: Record<string, string>, timeoutMs = 6000) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { headers, signal: controller.signal });
    const data = await res.json().catch(() => null);
    return { ok: res.ok, status: res.status, data };
  } catch (err: any) {
    return { ok: false, status: 0, data: null, error: err?.message || 'Request failed' };
  } finally {
    clearTimeout(timer);
  }
}

async function measureBucketUsage(admin: SupabaseClient, bucket: { id: string; name: string; public: boolean }): Promise<BucketStorageStat> {
  let fileCount = 0;
  let totalBytes = 0;

  const { data: rootItems, error } = await admin.storage.from(bucket.id).list('', {
    limit: 1000,
    sortBy: { column: 'name', order: 'asc' },
  });

  if (error || !Array.isArray(rootItems)) {
    return { id: bucket.id, name: bucket.name, public: Boolean(bucket.public), fileCount: 0, totalBytes: 0 };
  }

  const folders: string[] = [];
  for (const item of rootItems as any[]) {
    const size = Number(item?.metadata?.size ?? 0);
    if (item?.id && Number.isFinite(size)) {
      fileCount += 1;
      totalBytes += Math.max(0, size);
    } else if (item?.name) {
      folders.push(String(item.name));
    }
  }

  // Walk user/entity folders in bounded parallel batches so 100+ users stay fast
  const BATCH_SIZE = 15;
  for (let i = 0; i < folders.length; i += BATCH_SIZE) {
    const slice = folders.slice(i, i + BATCH_SIZE);
    const results = await Promise.all(
      slice.map((folder) =>
        admin.storage.from(bucket.id).list(folder, { limit: 1000 })
      )
    );
    for (const { data: children } of results) {
      if (!Array.isArray(children)) continue;
      for (const child of children as any[]) {
        const size = Number(child?.metadata?.size ?? 0);
        if (child?.id && Number.isFinite(size)) {
          fileCount += 1;
          totalBytes += Math.max(0, size);
        }
      }
    }
  }

  return {
    id: bucket.id,
    name: bucket.name,
    public: Boolean(bucket.public),
    fileCount,
    totalBytes,
  };
}

async function safeCountTable(admin: SupabaseClient, table: string, applyFilter?: (q: any) => any): Promise<number> {
  try {
    let q: any = admin.from(table).select('id', { count: 'exact', head: true });
    if (applyFilter) q = applyFilter(q);
    const { count, error } = await q;
    if (error) return 0;
    return Number(count || 0);
  } catch {
    return 0;
  }
}

export async function collectSystemStorageSnapshot(admin: SupabaseClient): Promise<SystemStorageSnapshot> {
  const pingStart = Date.now();

  const [
    profilesCount,
    tradesCount,
    mt5Count,
    mt5ConnectedCount,
    postsCount,
    commentsCount,
    notificationsCount,
    aiMsgsCount,
    proCount,
    eliteCount,
    dbStatsRes,
    bucketsRes,
    storyDataRes,
    aiCreditsRowsRes,
    aiMessages24hCount,
  ] = await Promise.all([
    safeCountTable(admin, 'profiles'),
    safeCountTable(admin, 'trades'),
    safeCountTable(admin, 'mt5_accounts'),
    safeCountTable(admin, 'mt5_accounts', (q) => q.eq('is_connected', true)),
    safeCountTable(admin, 'social_posts'),
    safeCountTable(admin, 'social_post_comments'),
    safeCountTable(admin, 'notifications'),
    safeCountTable(admin, 'ai_chat_messages'),
    safeCountTable(admin, 'profiles', (q) => q.ilike('subscription_status', '%pro%')),
    safeCountTable(admin, 'profiles', (q) => q.ilike('subscription_status', '%elite%')),
    Promise.resolve(admin.rpc('get_db_stats')).catch(() => ({ data: null })),
    admin.storage.listBuckets().catch(() => ({ data: [] as any[], error: null })),
    admin
      .from('social_posts')
      .select('media_url')
      .eq('post_type', 'story')
      .ilike('media_url', 'data:%')
      .limit(500),
    admin
      .from('profiles')
      .select('ai_credits_remaining, ai_credits_max, ai_credits_last_reset')
      .limit(2000),
    safeCountTable(admin, 'ai_chat_messages', (q) =>
      q.gte('created_at', new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString())
    ),
  ]);

  const dbLatencyMs = Math.max(1, Date.now() - pingStart);
  const activeDbConnections =
    typeof (dbStatsRes as any)?.data?.active_connections === 'number'
      ? Number((dbStatsRes as any).data.active_connections)
      : null;

  const bucketList = Array.isArray((bucketsRes as any)?.data) ? (bucketsRes as any).data : [];
  const bucketStats = await Promise.all(bucketList.map((b: any) => measureBucketUsage(admin, b)));
  bucketStats.sort((a, b) => b.totalBytes - a.totalBytes);

  const totalStorageBytes = bucketStats.reduce((sum, b) => sum + b.totalBytes, 0);
  const totalStorageFiles = bucketStats.reduce((sum, b) => sum + b.fileCount, 0);

  const base64Stories = Array.isArray((storyDataRes as any)?.data) ? (storyDataRes as any).data : [];
  const storyBase64Count = base64Stories.length;
  const storyBase64Bytes = base64Stories.reduce((sum: number, row: any) => {
    const val = typeof row?.media_url === 'string' ? row.media_url : '';
    return sum + Buffer.byteLength(val, 'utf8');
  }, 0);

  const starterCount = Math.max(0, profilesCount - proCount - eliteCount);

  // Real AI Coach daily IST credit telemetry from profiles + ai_chat_messages
  const todayIST = new Date(Date.now() + 5.5 * 60 * 60 * 1000).toISOString().slice(0, 10);
  const aiRows = Array.isArray((aiCreditsRowsRes as any)?.data) ? (aiCreditsRowsRes as any).data : [];
  let totalCreditsUsedToday = 0;
  let activeUsersToday = 0;
  for (const row of aiRows as any[]) {
    if (String(row?.ai_credits_last_reset || '') === todayIST) {
      const maxC = Number(row?.ai_credits_max ?? 0);
      const remC = Number(row?.ai_credits_remaining ?? maxC);
      const used = Math.max(0, maxC - remC);
      if (used > 0) {
        activeUsersToday += 1;
        totalCreditsUsedToday += used;
      }
    }
  }
  const totalDailyAllocationAcrossUsers = starterCount * 5 + proCount * 50 + eliteCount * 150;

  // Real Resend email usage telemetry via Resend REST API
  const resendKey = (process.env.RESEND_API_KEY || '').trim();
  const resendResult: SystemStorageSnapshot['resend'] = {
    configured: Boolean(resendKey),
    reachable: false,
    error: resendKey ? null : 'RESEND_API_KEY is not configured on the server.',
    billingDashboardUrl: 'https://resend.com/overview',
    sentTodayUtc: 0,
    sentRecentSampleCount: 0,
    hasMoreSample: false,
    verifiedDomains: [],
  };

  if (resendKey) {
    const resendHeaders = { Authorization: `Bearer ${resendKey}`, Accept: 'application/json' };
    const [emailsRes, domainsRes] = await Promise.all([
      fetchJsonWithTimeout('https://api.resend.com/emails?limit=100', resendHeaders),
      fetchJsonWithTimeout('https://api.resend.com/domains', resendHeaders),
    ]);

    if (emailsRes.ok || domainsRes.ok) {
      resendResult.reachable = true;
    } else {
      resendResult.error =
        emailsRes.status === 401 || emailsRes.status === 403
          ? 'Resend API key rejected (401/403).'
          : `Resend API unreachable (HTTP ${emailsRes.status || domainsRes.status || 'ERR'}).`;
    }

    if (emailsRes.ok && Array.isArray(emailsRes.data?.data)) {
      const todayUtc = new Date().toISOString().slice(0, 10);
      const emails = emailsRes.data.data as any[];
      resendResult.sentRecentSampleCount = emails.length;
      resendResult.hasMoreSample = Boolean(emailsRes.data?.has_more);
      resendResult.sentTodayUtc = emails.filter((e) =>
        String(e?.created_at || '').startsWith(todayUtc)
      ).length;
    }

    if (domainsRes.ok && Array.isArray(domainsRes.data?.data)) {
      resendResult.verifiedDomains = (domainsRes.data.data as any[])
        .filter((d) => String(d?.status || '').toLowerCase() === 'verified')
        .map((d) => String(d?.name || ''))
        .filter(Boolean);
    }
  }

  // Query MetaAPI Quotas & Accounts cleanly on server
  const metaToken = (process.env.META_API_TOKEN || '').trim();
  const metaApiResult: SystemStorageSnapshot['metaApi'] = {
    configured: Boolean(metaToken),
    reachable: false,
    error: metaToken ? null : 'META_API_TOKEN is not configured on the server.',
    billingDashboardUrl: 'https://app.metaapi.cloud/billing',
    billingNote:
      'MetaAPI REST API reports live account & G2 container slot quotas. Exact USD wallet balance is only shown inside the MetaAPI Billing Dashboard.',
    totalAccounts: 0,
    deployedCount: 0,
    undeployedCount: 0,
    connectedCount: 0,
    cloudG2Count: 0,
    cloudG1Count: 0,
    regions: [],
    primarySummary: {
      maxAccounts: null,
      maxDeployedG2Accounts: null,
    },
    accounts: [],
  };

  if (metaToken) {
    const headers = { 'auth-token': metaToken, Accept: 'application/json' };
    const [accountsRes, quotasRes] = await Promise.all([
      fetchJsonWithTimeout(`${METAAPI_PROVISIONING_BASE}/users/current/accounts`, headers),
      fetchJsonWithTimeout(`${METAAPI_PROVISIONING_BASE}/users/current/quotas`, headers),
    ]);

    if (accountsRes.ok || quotasRes.ok) {
      metaApiResult.reachable = true;
    } else {
      metaApiResult.error =
        accountsRes.status === 401 || accountsRes.status === 403
          ? 'MetaAPI token rejected (401/403).'
          : `MetaAPI unreachable (HTTP ${accountsRes.status || quotasRes.status || 'ERR'}).`;
    }

    let deployedG2Count = 0;

    if (accountsRes.ok && Array.isArray(accountsRes.data)) {
      const list = accountsRes.data as any[];
      metaApiResult.totalAccounts = list.length;
      for (const acc of list) {
        const state = String(acc?.state || 'UNKNOWN').toUpperCase();
        const conn = String(acc?.connectionStatus || 'UNKNOWN').toUpperCase();
        const type = String(acc?.type || 'unknown').toLowerCase();
        if (state === 'DEPLOYED') metaApiResult.deployedCount += 1;
        else metaApiResult.undeployedCount += 1;
        if (conn === 'CONNECTED') metaApiResult.connectedCount += 1;
        if (type === 'cloud-g2') {
          metaApiResult.cloudG2Count += 1;
          if (state === 'DEPLOYED') deployedG2Count += 1;
        } else if (type === 'cloud-g1') metaApiResult.cloudG1Count += 1;
      }
      metaApiResult.accounts = list.slice(0, 50).map((acc: any) => ({
        id: String(acc?._id || acc?.id || ''),
        name: String(acc?.name || `MT5-${acc?.login || ''}`),
        login: String(acc?.login || ''),
        server: String(acc?.server || ''),
        state: String(acc?.state || 'UNKNOWN'),
        connectionStatus: String(acc?.connectionStatus || 'DISCONNECTED'),
        type: String(acc?.type || 'cloud-g2'),
        region: String(acc?.region || 'default'),
      }));
    }

    if (quotasRes.ok && Array.isArray(quotasRes.data)) {
      const parsedRegions: MetaApiRegionQuota[] = quotasRes.data.map((r: any) => ({
        region: String(r?.region || 'global'),
        maxAccounts: normalizeQuotaMetric(r?.maxAccounts),
        maxDeployedG2Accounts: normalizeQuotaMetric(r?.maxDeployedG2Accounts),
        maxDeployedG1Accounts: normalizeQuotaMetric(r?.maxDeployedG1Accounts),
        maxDeployedCopyFactoryAccounts: normalizeQuotaMetric(r?.maxDeployedCopyFactoryAccounts),
      }));
      metaApiResult.regions = parsedRegions;

      const primary =
        parsedRegions.find((r) => r.maxDeployedG2Accounts && r.maxDeployedG2Accounts.quota > 0) ||
        parsedRegions[0];
      if (primary) {
        // Prefer exact account counts if quota API only gives rounded usage percentages
        const exactMaxAccounts = primary.maxAccounts
          ? {
              ...primary.maxAccounts,
              used: Math.max(primary.maxAccounts.used, metaApiResult.totalAccounts),
              remaining: Math.max(
                0,
                primary.maxAccounts.quota - Math.max(primary.maxAccounts.used, metaApiResult.totalAccounts)
              ),
            }
          : null;

        const exactDeployedG2 = primary.maxDeployedG2Accounts
          ? {
              ...primary.maxDeployedG2Accounts,
              used: Math.max(primary.maxDeployedG2Accounts.used, deployedG2Count),
              remaining: Math.max(
                0,
                primary.maxDeployedG2Accounts.quota -
                  Math.max(primary.maxDeployedG2Accounts.used, deployedG2Count)
              ),
            }
          : null;

        metaApiResult.primarySummary = {
          maxAccounts: exactMaxAccounts,
          maxDeployedG2Accounts: exactDeployedG2,
        };
      }
    }
  }

  return {
    generatedAt: new Date().toISOString(),
    dbLatencyMs,
    activeDbConnections,
    supabase: {
      storage: {
        totalBytes: totalStorageBytes,
        totalFiles: totalStorageFiles,
        buckets: bucketStats,
      },
      database: {
        tables: {
          profiles: profilesCount,
          trades: tradesCount,
          mt5_accounts: mt5Count,
          social_posts: postsCount,
          social_post_comments: commentsCount,
          notifications: notificationsCount,
          ai_chat_messages: aiMsgsCount,
        },
        plans: {
          starter: starterCount,
          pro: proCount,
          elite: eliteCount,
        },
        mt5ConnectedRows: mt5ConnectedCount,
        storyBase64Count,
        storyBase64Bytes,
      },
    },
    metaApi: metaApiResult,
    aiCoach: {
      configured: Boolean((process.env.GEMINI_API_KEY || '').trim()),
      billingDashboardUrl: 'https://aistudio.google.com/usage',
      todayIST,
      totalCreditsUsedToday,
      totalDailyAllocationAcrossUsers,
      activeUsersToday,
      messagesLast24h: aiMessages24hCount,
    },
    resend: resendResult,
    integrations: {
      supabaseServiceRole: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
      metaApi: Boolean(metaToken) && metaApiResult.reachable,
      geminiAi: Boolean((process.env.GEMINI_API_KEY || '').trim()),
      resendEmail: Boolean((process.env.RESEND_API_KEY || '').trim()),
      razorpay: Boolean(
        (process.env.RAZORPAY_KEY_ID || '').trim() && (process.env.RAZORPAY_KEY_SECRET || '').trim()
      ),
      telegramBot: Boolean((process.env.TELEGRAM_BOT_TOKEN || '').trim()),
      webPush: Boolean(
        (process.env.VAPID_PUBLIC_KEY || '').trim() && (process.env.VAPID_PRIVATE_KEY || '').trim()
      ),
    },
  };
}
