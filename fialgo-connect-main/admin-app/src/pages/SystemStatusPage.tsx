import { useState, useEffect, useCallback } from "react";
import {
  Database,
  HardDrive,
  Server,
  RefreshCw,
  CheckCircle,
  AlertTriangle,
  XCircle,
  ExternalLink,
  Activity,
  Users,
  Layers,
  ShieldCheck,
  FileImage,
} from "lucide-react";
import { supabase } from "../lib/supabase";

interface BucketStorageStat {
  id: string;
  name: string;
  public: boolean;
  fileCount: number;
  totalBytes: number;
}

interface MetaApiQuotaMetric {
  quota: number;
  used: number;
  remaining: number;
  usageInPercents: number;
}

interface MetaApiRegionQuota {
  region: string;
  maxAccounts: MetaApiQuotaMetric | null;
  maxDeployedG2Accounts: MetaApiQuotaMetric | null;
  maxDeployedG1Accounts: MetaApiQuotaMetric | null;
  maxDeployedCopyFactoryAccounts: MetaApiQuotaMetric | null;
}

interface MetaApiAccountSummary {
  id: string;
  name: string;
  login: string;
  server: string;
  state: string;
  connectionStatus: string;
  type: string;
  region: string;
}

interface SystemStorageSnapshot {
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
  aiCoach?: {
    configured: boolean;
    billingDashboardUrl: string;
    todayIST: string;
    totalCreditsUsedToday: number;
    totalDailyAllocationAcrossUsers: number;
    activeUsersToday: number;
    messagesLast24h: number;
  };
  resend?: {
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

type SupabasePlanTier = "free" | "pro";

const SUPABASE_PLAN_LIMITS: Record<
  SupabasePlanTier,
  { label: string; storageLimitBytes: number; storageLabel: string; dbLimitMb: number; dbLabel: string }
> = {
  free: {
    label: "Supabase Free",
    storageLimitBytes: 1024 * 1024 * 1024, // 1 GB
    storageLabel: "1 GB",
    dbLimitMb: 500,
    dbLabel: "500 MB",
  },
  pro: {
    label: "Supabase Pro",
    storageLimitBytes: 100 * 1024 * 1024 * 1024, // 100 GB
    storageLabel: "100 GB",
    dbLimitMb: 8 * 1024,
    dbLabel: "8 GB",
  },
};

function getSystemStorageApiUrl() {
  const host = typeof window !== "undefined" ? window.location.hostname : "";
  const isSameWebOrigin = host === "www.tradifive.in" || host === "tradifive.in";
  const base = isSameWebOrigin
    ? ""
    : (import.meta.env.VITE_API_BASE_URL || "https://www.tradifive.in").replace(/\/$/, "");
  return `${base}/api/alerts?action=system-storage`;
}

function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return "0 MB";
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb.toFixed(1)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(2)} MB`;
  const gb = mb / 1024;
  return `${gb.toFixed(2)} GB`;
}

function UsageCard({
  label,
  primaryValue,
  sublabel,
  remainingText,
  percent,
  color,
  icon: Icon,
}: {
  label: string;
  primaryValue: string;
  sublabel: string;
  remainingText: string;
  percent: number;
  color: string;
  icon: any;
}) {
  const safePct = Math.max(0, Math.min(100, percent));
  const barColor = safePct > 85 ? "#ef4444" : safePct > 65 ? "#f59e0b" : color;

  return (
    <div className="bg-[#1E1E1E] border border-white/5 rounded-xl p-5 flex flex-col justify-between gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div
            className="w-9 h-9 rounded-lg bg-black/30 border flex items-center justify-center shrink-0"
            style={{ borderColor: `${color}30` }}
          >
            <Icon size={15} style={{ color }} />
          </div>
          <div className="min-w-0">
            <p className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest truncate">
              {label}
            </p>
            <p className="text-[10px] text-neutral-600 truncate mt-0.5">{sublabel}</p>
          </div>
        </div>
        <div className="text-right shrink-0">
          <p className="text-lg sm:text-xl font-black text-white font-mono leading-none">
            {primaryValue}
          </p>
          <p className="text-[10px] font-mono text-neutral-400 mt-1">{safePct.toFixed(1)}%</p>
        </div>
      </div>

      <div>
        <div className="h-1.5 bg-black/40 rounded-full overflow-hidden mb-2">
          <div
            className="h-full rounded-full transition-all duration-700"
            style={{ width: `${Math.max(safePct, 2)}%`, background: barColor }}
          />
        </div>
        <div className="flex items-center justify-between text-[10px] font-mono">
          <span className="text-neutral-500">Remaining</span>
          <span className="text-neutral-200 font-bold">{remainingText}</span>
        </div>
      </div>
    </div>
  );
}

export default function SystemStatusPage() {
  const [time, setTime] = useState(new Date());
  const [planTier, setPlanTier] = useState<SupabasePlanTier>(() => {
    try {
      const saved = localStorage.getItem("tradifive_admin_supabase_tier");
      return saved === "pro" ? "pro" : "free";
    } catch {
      return "free";
    }
  });
  const [snapshot, setSnapshot] = useState<SystemStorageSnapshot | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const handlePlanChange = (tier: SupabasePlanTier) => {
    setPlanTier(tier);
    try {
      localStorage.setItem("tradifive_admin_supabase_tier", tier);
    } catch {
      // ignore storage failure
    }
  };

  const refresh = useCallback(async () => {
    setRefreshing(true);
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      if (!session?.access_token) {
        setErrorMsg("Sign in with your Admin account to inspect live infrastructure storage.");
        setRefreshing(false);
        setLoading(false);
        return;
      }

      const res = await fetch(getSystemStorageApiUrl(), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ action: "system-storage" }),
      });

      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.snapshot) {
        throw new Error(json?.error || `Failed to load system storage metrics (HTTP ${res.status}).`);
      }

      setSnapshot(json.snapshot as SystemStorageSnapshot);
      setErrorMsg(null);
    } catch (err: any) {
      setErrorMsg(err?.message || "Unable to load live Supabase & MetaAPI telemetry.");
    } finally {
      setRefreshing(false);
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
    const clock = setInterval(() => setTime(new Date()), 1000);
    const poller = setInterval(refresh, 30000);
    return () => {
      clearInterval(clock);
      clearInterval(poller);
    };
  }, [refresh]);

  const planSpec = SUPABASE_PLAN_LIMITS[planTier];
  const totalStorageBytes = snapshot?.supabase.storage.totalBytes ?? 0;
  const storageRemainingBytes = Math.max(0, planSpec.storageLimitBytes - totalStorageBytes);
  const storageUsedPct = (totalStorageBytes / planSpec.storageLimitBytes) * 100;

  const g2Quota = snapshot?.metaApi.primarySummary.maxDeployedG2Accounts ?? null;
  const accQuota = snapshot?.metaApi.primarySummary.maxAccounts ?? null;

  const g2Used = g2Quota ? g2Quota.used : snapshot?.metaApi.deployedCount ?? 0;
  const g2Limit = g2Quota ? g2Quota.quota : 0;
  const g2Remaining = g2Quota ? g2Quota.remaining : 0;
  const g2Pct = g2Limit > 0 ? (g2Used / g2Limit) * 100 : g2Quota?.usageInPercents ?? 0;

  const accUsed = accQuota ? accQuota.used : snapshot?.metaApi.totalAccounts ?? 0;
  const accLimit = accQuota ? accQuota.quota : 0;
  const accRemaining = accQuota ? accQuota.remaining : 0;
  const accPct = accLimit > 0 ? (accUsed / accLimit) * 100 : accQuota?.usageInPercents ?? 0;

  const totalDbRecords = snapshot
    ? Object.values(snapshot.supabase.database.tables).reduce((a, b) => a + b, 0)
    : 0;

  const metaHealthy = Boolean(snapshot?.metaApi.configured && snapshot?.metaApi.reachable);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div>
          <h1 className="text-lg sm:text-xl font-bold tracking-widest text-white uppercase">
            System Storage &amp; Quotas
          </h1>
          <p className="text-neutral-500 text-[10px] font-bold uppercase tracking-[0.2em] mt-0.5">
            Live Supabase Buckets, Postgres Footprint &amp; MetaAPI Remaining Capacity
          </p>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          {/* Supabase Tier Selector */}
          <div className="inline-flex bg-[#1E1E1E] border border-white/5 rounded-lg p-0.5">
            {(["free", "pro"] as SupabasePlanTier[]).map((tier) => (
              <button
                key={tier}
                type="button"
                onClick={() => handlePlanChange(tier)}
                className={`px-2.5 py-1 rounded-md text-[10px] font-bold uppercase tracking-wider transition-colors cursor-pointer ${
                  planTier === tier
                    ? "bg-white text-black"
                    : "text-neutral-400 hover:text-white"
                }`}
              >
                {tier === "free" ? "SB Free (1 GB)" : "SB Pro (100 GB)"}
              </button>
            ))}
          </div>

          <div className="px-3 py-1.5 bg-[#1E1E1E] border border-white/5 rounded-lg font-mono">
            <span className="text-[10px] text-neutral-400">{time.toLocaleTimeString()}</span>
          </div>

          <button
            type="button"
            onClick={refresh}
            disabled={refreshing}
            className="flex items-center gap-2 px-3 py-1.5 bg-[#1E1E1E] border border-white/5 rounded-lg hover:border-white/15 text-[10px] font-bold text-neutral-300 hover:text-white cursor-pointer"
          >
            <RefreshCw size={11} className={refreshing ? "animate-spin" : ""} />
            Refresh
          </button>

          <div
            className={`flex items-center gap-2 px-3 py-1.5 rounded-lg border ${
              errorMsg
                ? "bg-amber-500/10 border-amber-500/20 text-amber-400"
                : "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
            }`}
          >
            <div
              className={`w-1.5 h-1.5 rounded-full ${
                errorMsg ? "bg-amber-400" : "bg-emerald-500 animate-pulse"
              }`}
            />
            <span className="text-[9px] font-bold uppercase tracking-widest">
              {errorMsg ? "Telemetry Degraded" : "Live Sync Active"}
            </span>
          </div>
        </div>
      </div>

      {errorMsg && (
        <div className="bg-amber-500/10 border border-amber-500/25 rounded-xl px-4 py-3 flex items-center gap-3 text-amber-300 text-xs">
          <AlertTriangle size={16} className="shrink-0" />
          <span>{errorMsg}</span>
        </div>
      )}

      {/* Top Capacity Overview */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-3 sm:gap-4">
        <UsageCard
          label="Supabase Storage"
          primaryValue={loading ? "..." : formatBytes(totalStorageBytes)}
          sublabel={`${snapshot?.supabase.storage.totalFiles ?? 0} files across ${snapshot?.supabase.storage.buckets.length ?? 0} buckets (${planSpec.storageLabel})`}
          remainingText={formatBytes(storageRemainingBytes)}
          percent={storageUsedPct}
          color="#10b981"
          icon={HardDrive}
        />

        <UsageCard
          label="MetaAPI Deployed G2"
          primaryValue={loading ? "..." : g2Limit > 0 ? `${g2Used} / ${g2Limit}` : String(g2Used)}
          sublabel={`${snapshot?.metaApi.connectedCount ?? 0} broker-connected · ${snapshot?.metaApi.undeployedCount ?? 0} standby`}
          remainingText={g2Limit > 0 ? `${g2Remaining} G2 slots` : metaHealthy ? "Unlimited / Check Billing" : "Unavailable"}
          percent={g2Pct}
          color="#6366f1"
          icon={Server}
        />

        <UsageCard
          label="MetaAPI Provisioned"
          primaryValue={loading ? "..." : accLimit > 0 ? `${accUsed} / ${accLimit}` : String(accUsed)}
          sublabel={`${snapshot?.metaApi.cloudG2Count ?? 0} G2 · ${snapshot?.metaApi.cloudG1Count ?? 0} G1 containers`}
          remainingText={accLimit > 0 ? `${accRemaining} account slots` : metaHealthy ? "Check Billing" : "Unavailable"}
          percent={accPct}
          color="#3b82f6"
          icon={Activity}
        />

        <UsageCard
          label="Supabase DB Latency"
          primaryValue={loading ? "..." : `${snapshot?.dbLatencyMs ?? 0} ms`}
          sublabel={`${totalDbRecords.toLocaleString()} indexed rows · ${snapshot?.supabase.database.tables.profiles ?? 0} users`}
          remainingText={
            snapshot?.activeDbConnections !== null && snapshot?.activeDbConnections !== undefined
              ? `${snapshot.activeDbConnections} active conns`
              : `${planSpec.dbLabel} DB quota`
          }
          percent={Math.min(100, ((snapshot?.dbLatencyMs ?? 20) / 500) * 100)}
          color="#f59e0b"
          icon={Database}
        />
      </div>

      {/* Main Detail Columns: Left = Supabase Storage & DB, Right = MetaAPI Remaining & Containers */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-6">
        {/* Left: Supabase Buckets + Story DB Bloat + Table Counts */}
        <div className="space-y-4">
          <div className="bg-[#1E1E1E] border border-white/5 rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest flex items-center gap-2">
                <HardDrive size={13} className="text-emerald-400" />
                Supabase Storage Buckets
              </h3>
              <span className="text-[10px] font-mono text-neutral-400">
                {formatBytes(totalStorageBytes)} / {planSpec.storageLabel}
              </span>
            </div>

            {!snapshot || snapshot.supabase.storage.buckets.length === 0 ? (
              <p className="text-xs text-neutral-500 py-6 text-center">
                {loading ? "Scanning storage buckets..." : "No storage buckets returned."}
              </p>
            ) : (
              <div className="space-y-3">
                {snapshot.supabase.storage.buckets.map((bucket) => {
                  const pct =
                    planSpec.storageLimitBytes > 0
                      ? (bucket.totalBytes / planSpec.storageLimitBytes) * 100
                      : 0;
                  return (
                    <div
                      key={bucket.id}
                      className="p-3 rounded-lg bg-black/25 border border-white/[0.04]"
                    >
                      <div className="flex items-center justify-between mb-1.5">
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-white font-mono">
                            {bucket.name}
                          </span>
                          <span className="text-[9px] uppercase px-1.5 py-0.5 rounded bg-white/5 text-neutral-400 font-bold">
                            {bucket.public ? "Public" : "Private"}
                          </span>
                        </div>
                        <div className="text-right font-mono text-xs">
                          <span className="text-white font-bold">
                            {formatBytes(bucket.totalBytes)}
                          </span>
                          <span className="text-neutral-500 ml-2">
                            ({bucket.fileCount.toLocaleString()} files)
                          </span>
                        </div>
                      </div>
                      <div className="h-1 bg-black/40 rounded-full overflow-hidden">
                        <div
                          className="h-full bg-emerald-500 rounded-full"
                          style={{ width: `${Math.max(pct, bucket.totalBytes > 0 ? 2 : 0)}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {/* Story Inline Base64 DB Footprint Monitor */}
            <div className="mt-4 p-3 rounded-lg bg-black/30 border border-white/[0.05] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <FileImage size={14} className="text-amber-400 shrink-0" />
                <div className="min-w-0">
                  <p className="text-[11px] font-bold text-white truncate">
                    Inline Base64 Stories in Postgres
                  </p>
                  <p className="text-[10px] text-neutral-500 truncate">
                    {snapshot?.supabase.database.storyBase64Count ?? 0} stories stored directly in `social_posts.media_url`
                  </p>
                </div>
              </div>
              <span className="text-xs font-mono font-bold text-amber-300 shrink-0">
                {formatBytes(snapshot?.supabase.database.storyBase64Bytes ?? 0)}
              </span>
            </div>
          </div>

          {/* Core Postgres Table Counts & Plan Split */}
          <div className="bg-[#1E1E1E] border border-white/5 rounded-xl p-5">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest flex items-center gap-2">
                <Layers size={13} className="text-amber-400" />
                Database Tables &amp; User Tiers
              </h3>
              <div className="flex items-center gap-2 text-[10px] font-mono">
                <span className="text-neutral-400">
                  Starter {snapshot?.supabase.database.plans.starter ?? 0}
                </span>
                <span className="text-blue-400">
                  Pro {snapshot?.supabase.database.plans.pro ?? 0}
                </span>
                <span className="text-emerald-400">
                  Elite {snapshot?.supabase.database.plans.elite ?? 0}
                </span>
              </div>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
              {snapshot &&
                Object.entries(snapshot.supabase.database.tables).map(([tableName, rowCount]) => (
                  <div
                    key={tableName}
                    className="p-3 rounded-lg bg-black/25 border border-white/[0.04]"
                  >
                    <p className="text-[9px] font-bold text-neutral-500 uppercase tracking-wider truncate">
                      {tableName}
                    </p>
                    <p className="text-base font-black text-white font-mono mt-1">
                      {rowCount.toLocaleString()}
                    </p>
                  </div>
                ))}
              <div className="p-3 rounded-lg bg-black/25 border border-white/[0.04]">
                <p className="text-[9px] font-bold text-neutral-500 uppercase tracking-wider truncate">
                  MT5 Linked Rows
                </p>
                <p className="text-base font-black text-emerald-400 font-mono mt-1">
                  {(snapshot?.supabase.database.mt5ConnectedRows ?? 0).toLocaleString()}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Right: MetaAPI Remaining Quotas, Wallet Link & Active Terminals */}
        <div className="space-y-4">
          <div className="bg-[#1E1E1E] border border-white/5 rounded-xl p-5">
            <div className="flex items-center justify-between gap-2 mb-4 flex-wrap">
              <h3 className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest flex items-center gap-2">
                <Server size={13} className="text-indigo-400" />
                MetaAPI Quotas &amp; Remaining Capacity
              </h3>
              <a
                href={snapshot?.metaApi.billingDashboardUrl || "https://app.metaapi.cloud/billing"}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white text-black hover:bg-neutral-200 text-[10px] font-bold transition-colors"
              >
                <span>Open MetaAPI Billing Wallet</span>
                <ExternalLink size={11} />
              </a>
            </div>

            {snapshot?.metaApi.error && (
              <div className="mb-3 p-3 rounded-lg bg-rose-500/10 border border-rose-500/20 text-rose-300 text-xs">
                {snapshot.metaApi.error}
              </div>
            )}

            {snapshot && snapshot.metaApi.regions.length > 0 ? (
              <div className="space-y-3">
                {snapshot.metaApi.regions.map((reg) => (
                  <div
                    key={reg.region}
                    className="p-3 rounded-lg bg-black/25 border border-white/[0.04] space-y-2"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-neutral-300">
                        Region: {reg.region}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2 text-[11px] font-mono">
                      {[
                        { label: "Max Accounts", metric: reg.maxAccounts },
                        { label: "Deployed G2", metric: reg.maxDeployedG2Accounts },
                        { label: "Deployed G1", metric: reg.maxDeployedG1Accounts },
                        { label: "CopyFactory", metric: reg.maxDeployedCopyFactoryAccounts },
                      ].map(
                        (item) =>
                          item.metric && (
                            <div
                              key={item.label}
                              className="p-2 rounded bg-black/30 border border-white/[0.03]"
                            >
                              <div className="flex items-center justify-between text-[9px] text-neutral-500 uppercase">
                                <span>{item.label}</span>
                                <span>{item.metric.usageInPercents}%</span>
                              </div>
                              <div className="flex items-baseline justify-between mt-1">
                                <span className="text-white font-bold">
                                  {item.metric.used}/{item.metric.quota}
                                </span>
                                <span className="text-emerald-400 text-[10px]">
                                  {item.metric.remaining} left
                                </span>
                              </div>
                            </div>
                          )
                      )}
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="p-4 rounded-lg bg-black/25 border border-white/[0.04] text-xs text-neutral-400">
                {loading
                  ? "Fetching MetaAPI regional quotas..."
                  : "MetaAPI regional quota data unavailable right now."}
              </div>
            )}

            <p className="text-[10px] text-neutral-500 mt-3 leading-relaxed">
              {snapshot?.metaApi.billingNote ||
                "MetaAPI REST API reports live account & G2 container slot quotas. Exact USD wallet balance is only shown inside MetaAPI Billing Dashboard."}
            </p>
          </div>

          {/* Live MetaAPI Terminals List */}
          <div className="bg-[#1E1E1E] border border-white/5 rounded-xl p-5">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest flex items-center gap-2">
                <Users size={13} className="text-blue-400" />
                Live MetaAPI Containers ({snapshot?.metaApi.totalAccounts ?? 0})
              </h3>
              <span className="text-[10px] font-mono text-neutral-500">
                {snapshot?.metaApi.deployedCount ?? 0} deployed ·{" "}
                {snapshot?.metaApi.undeployedCount ?? 0} asleep
              </span>
            </div>

            {!snapshot || snapshot.metaApi.accounts.length === 0 ? (
              <p className="text-xs text-neutral-500 py-5 text-center">
                {loading ? "Loading containers..." : "No provisioned MetaAPI terminals found."}
              </p>
            ) : (
              <div className="max-h-60 overflow-y-auto space-y-2 pr-1">
                {snapshot.metaApi.accounts.map((acc) => {
                  const isDeployed = acc.state.toUpperCase() === "DEPLOYED";
                  const isConnected = acc.connectionStatus.toUpperCase() === "CONNECTED";
                  return (
                    <div
                      key={acc.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-black/25 border border-white/[0.04]"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-bold text-white font-mono truncate">
                          {acc.login || acc.name} ·{" "}
                          <span className="text-neutral-400 font-normal">{acc.server}</span>
                        </p>
                        <p className="text-[10px] text-neutral-500 font-mono">
                          {acc.type} · {acc.region}
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          className={`text-[9px] font-bold px-2 py-0.5 rounded uppercase ${
                            isDeployed
                              ? "bg-emerald-500/15 text-emerald-400"
                              : "bg-neutral-700/40 text-neutral-400"
                          }`}
                        >
                          {acc.state}
                        </span>
                        <span
                          className={`text-[9px] font-bold px-2 py-0.5 rounded uppercase ${
                            isConnected
                              ? "bg-blue-500/15 text-blue-400"
                              : "bg-amber-500/10 text-amber-400"
                          }`}
                        >
                          {acc.connectionStatus}
                        </span>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Bottom Row: AI Coach Usage + Resend Email Quota + Integrations */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-4 sm:gap-6">
        {/* AI Coach & Gemini Capacity */}
        <div className="bg-[#1E1E1E] border border-white/5 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h3 className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest flex items-center gap-2">
              <Activity size={13} className="text-purple-400" />
              AI Coach Credits &amp; Gemini Load
            </h3>
            <a
              href={snapshot?.aiCoach?.billingDashboardUrl || "https://aistudio.google.com/usage"}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white text-black hover:bg-neutral-200 text-[10px] font-bold transition-colors"
            >
              <span>Open AI Studio Billing</span>
              <ExternalLink size={11} />
            </a>
          </div>
          <div className="grid grid-cols-3 gap-2.5 font-mono">
            <div className="p-3 rounded-lg bg-black/25 border border-white/[0.04]">
              <p className="text-[9px] text-neutral-500 uppercase">Used Today (IST)</p>
              <p className="text-lg font-black text-white mt-1">
                {snapshot?.aiCoach?.totalCreditsUsedToday ?? 0}
              </p>
              <p className="text-[9px] text-neutral-500">
                {snapshot?.aiCoach?.activeUsersToday ?? 0} active users
              </p>
            </div>
            <div className="p-3 rounded-lg bg-black/25 border border-white/[0.04]">
              <p className="text-[9px] text-neutral-500 uppercase">User Daily Cap</p>
              <p className="text-lg font-black text-emerald-400 mt-1">
                {(snapshot?.aiCoach?.totalDailyAllocationAcrossUsers ?? 0).toLocaleString()}
              </p>
              <p className="text-[9px] text-neutral-500">5/50/150 per tier</p>
            </div>
            <div className="p-3 rounded-lg bg-black/25 border border-white/[0.04]">
              <p className="text-[9px] text-neutral-500 uppercase">24h Messages</p>
              <p className="text-lg font-black text-white mt-1">
                {snapshot?.aiCoach?.messagesLast24h ?? 0}
              </p>
              <p className="text-[9px] text-neutral-500">AI chats</p>
            </div>
          </div>
          <p className="text-[10px] text-neutral-500 leading-relaxed">
            Shows real TradiFive daily credit consumption vs user plan caps. Google Gemini RPM/dollar spend is visible in Google AI Studio.
          </p>
        </div>

        {/* Resend Email Quota */}
        <div className="bg-[#1E1E1E] border border-white/5 rounded-xl p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <h3 className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest flex items-center gap-2">
              <Server size={13} className="text-sky-400" />
              Resend Email Quota (OTP &amp; Alerts)
            </h3>
            <a
              href={snapshot?.resend?.billingDashboardUrl || "https://resend.com/overview"}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white text-black hover:bg-neutral-200 text-[10px] font-bold transition-colors"
            >
              <span>Open Resend Usage</span>
              <ExternalLink size={11} />
            </a>
          </div>
          <div className="grid grid-cols-3 gap-2.5 font-mono">
            <div className="p-3 rounded-lg bg-black/25 border border-white/[0.04]">
              <p className="text-[9px] text-neutral-500 uppercase">Sent Today (UTC)</p>
              <p className="text-lg font-black text-white mt-1">
                {snapshot?.resend?.sentTodayUtc ?? 0}
              </p>
              <p className="text-[9px] text-neutral-500">Free cap: 100/day</p>
            </div>
            <div className="p-3 rounded-lg bg-black/25 border border-white/[0.04]">
              <p className="text-[9px] text-neutral-500 uppercase">Recent Sample</p>
              <p className="text-lg font-black text-white mt-1">
                {snapshot?.resend?.sentRecentSampleCount ?? 0}
                {snapshot?.resend?.hasMoreSample ? "+" : ""}
              </p>
              <p className="text-[9px] text-neutral-500">Free: 3,000/mo</p>
            </div>
            <div className="p-3 rounded-lg bg-black/25 border border-white/[0.04]">
              <p className="text-[9px] text-neutral-500 uppercase">Verified Domain</p>
              <p className="text-xs font-black text-emerald-400 mt-1.5 truncate">
                {snapshot?.resend?.verifiedDomains?.length
                  ? snapshot.resend.verifiedDomains[0]
                  : snapshot?.resend?.reachable
                  ? "None verified"
                  : "Check Resend"}
              </p>
            </div>
          </div>
          <p className="text-[10px] text-neutral-500 leading-relaxed">
            Every signup OTP, password reset, and new-device login alert sends 1 email. Upgrade Resend before daily volume exceeds 100/day.
          </p>
        </div>
      </div>

      {/* Production Service Configuration Status */}
      <div className="bg-[#1E1E1E] border border-white/5 rounded-xl p-5">
        <h3 className="text-[10px] font-bold text-neutral-400 uppercase tracking-widest mb-4 flex items-center gap-2">
          <ShieldCheck size={13} className="text-emerald-400" />
          Production Service Configuration Status
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2.5">
          {[
            { label: "Supabase Admin", ok: snapshot?.integrations.supabaseServiceRole },
            { label: "MetaAPI Bridge", ok: snapshot?.integrations.metaApi },
            { label: "Gemini AI", ok: snapshot?.integrations.geminiAi },
            { label: "Resend Email", ok: snapshot?.integrations.resendEmail },
            { label: "Razorpay Keys", ok: snapshot?.integrations.razorpay },
            { label: "Telegram Bot", ok: snapshot?.integrations.telegramBot },
            { label: "Web Push VAPID", ok: snapshot?.integrations.webPush },
          ].map((item) => (
            <div
              key={item.label}
              className="p-3 rounded-lg bg-black/25 border border-white/[0.04] flex items-center justify-between gap-2"
            >
              <span className="text-[10px] font-bold text-neutral-300 truncate">{item.label}</span>
              {loading ? (
                <span className="w-2 h-2 rounded-full bg-neutral-600 shrink-0" />
              ) : item.ok ? (
                <CheckCircle size={13} className="text-emerald-400 shrink-0" />
              ) : (
                <XCircle size={13} className="text-rose-400 shrink-0" />
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
