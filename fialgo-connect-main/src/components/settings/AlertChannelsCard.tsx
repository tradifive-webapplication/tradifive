import React, { useCallback, useEffect, useState } from "react";
import {
  BellRing,
  CheckCircle2,
  Copy,
  ExternalLink,
  Loader2,
  RefreshCw,
  Send,
  Smartphone,
  Unlink,
} from "lucide-react";
import { toast } from "sonner";
import {
  AlertCategory,
  AlertChannelStatus,
  AlertPreferences,
  createTelegramConnectLink,
  disconnectTelegram,
  fetchAlertChannelsStatus,
  getActivePushSubscription,
  getBrowserPushPermission,
  isWebPushSupported,
  sendTestAlert,
  subscribeBrowserPush,
  unsubscribeBrowserPush,
  updateAlertPreferences,
} from "@/lib/alertsClient";

const TelegramMark = ({ size = 16 }: { size?: number }) => (
  <svg
    width={size}
    height={size}
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth="2"
    strokeLinecap="round"
    strokeLinejoin="round"
  >
    <line x1="22" y1="2" x2="11" y2="13" />
    <polygon points="22 2 15 22 11 13 2 9 22 2" />
  </svg>
);

const CATEGORY_OPTIONS: { id: AlertCategory; label: string }[] = [
  { id: "trade", label: "Trade Fills" },
  { id: "risk", label: "Risk Guard" },
  { id: "ai_coach", label: "AI Coach" },
  { id: "announcements", label: "Announcements" },
  { id: "community", label: "Community & DMs" },
];

export function AlertChannelsCard() {
  const [status, setStatus] = useState<AlertChannelStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [deviceSubscribed, setDeviceSubscribed] = useState(false);
  const [permission, setPermission] = useState(() => getBrowserPushPermission());
  const [pushWorking, setPushWorking] = useState(false);
  const [tgWorking, setTgWorking] = useState(false);
  const [testing, setTesting] = useState(false);
  const [pendingConnectUrl, setPendingConnectUrl] = useState<string | null>(null);
  const [pendingToken, setPendingToken] = useState<string | null>(null);

  const pushSupported = isWebPushSupported();

  const loadStatus = useCallback(async () => {
    try {
      const [remote, sub] = await Promise.all([
        fetchAlertChannelsStatus(),
        getActivePushSubscription(),
      ]);
      setStatus(remote);
      setDeviceSubscribed(Boolean(sub));
      setPermission(getBrowserPushPermission());
      if (remote.connectUrl) setPendingConnectUrl(remote.connectUrl);
      if (remote.channel?.linkToken) setPendingToken(remote.channel.linkToken);
    } catch {
      // keep silent if offline or unauthenticated
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadStatus();
  }, [loadStatus]);

  const handleEnablePush = async () => {
    setPushWorking(true);
    try {
      await subscribeBrowserPush(status?.vapidPublicKey);
      toast.success("Browser push notifications enabled on this device.");
      await loadStatus();
    } catch (err: any) {
      toast.error(err?.message || "Could not enable browser notifications.");
      setPermission(getBrowserPushPermission());
    } finally {
      setPushWorking(false);
    }
  };

  const handleDisablePush = async () => {
    setPushWorking(true);
    try {
      await unsubscribeBrowserPush();
      toast.success("Browser push removed for this device.");
      await loadStatus();
    } catch (err: any) {
      toast.error(err?.message || "Could not disable browser push.");
    } finally {
      setPushWorking(false);
    }
  };

  const handleConnectTelegram = async () => {
    setTgWorking(true);
    try {
      const res = await createTelegramConnectLink();
      setPendingToken(res.linkToken);
      setPendingConnectUrl(res.connectUrl);
      if (res.connectUrl) {
        window.open(res.connectUrl, "_blank", "noopener,noreferrer");
        toast.info("Tap Start inside Telegram, then click Refresh Status here.");
      } else {
        toast.info("Telegram deep link token created.");
      }
      await loadStatus();
    } catch (err: any) {
      toast.error(err?.message || "Could not generate Telegram link.");
    } finally {
      setTgWorking(false);
    }
  };

  const handleDisconnectTelegram = async () => {
    setTgWorking(true);
    try {
      await disconnectTelegram();
      setPendingConnectUrl(null);
      setPendingToken(null);
      toast.success("Telegram account unlinked.");
      await loadStatus();
    } catch (err: any) {
      toast.error(err?.message || "Could not disconnect Telegram.");
    } finally {
      setTgWorking(false);
    }
  };

  const handleToggleTelegramEnabled = async () => {
    if (!status) return;
    const next = !status.channel.telegramEnabled;
    setStatus({
      ...status,
      channel: { ...status.channel, telegramEnabled: next },
    });
    try {
      await updateAlertPreferences({ telegramEnabled: next });
      toast.success(next ? "Telegram alerts resumed." : "Telegram alerts paused.");
    } catch (err: any) {
      toast.error(err?.message || "Failed to save preference.");
      loadStatus();
    }
  };

  const handleToggleCategory = async (cat: AlertCategory) => {
    if (!status) return;
    const current = status.channel.alertPreferences[cat];
    const nextPrefs: AlertPreferences = {
      ...status.channel.alertPreferences,
      [cat]: !current,
    };
    setStatus({
      ...status,
      channel: { ...status.channel, alertPreferences: nextPrefs },
    });
    try {
      await updateAlertPreferences({ alertPreferences: { [cat]: !current } });
    } catch (err: any) {
      toast.error(err?.message || "Failed to update alert category.");
      loadStatus();
    }
  };

  const handleSendTest = async () => {
    setTesting(true);
    try {
      const res = await sendTestAlert();
      const parts: string[] = [];
      if (res.telegramSent) parts.push("Telegram");
      if (res.pushSent > 0) parts.push(`${res.pushSent} browser${res.pushSent > 1 ? "s" : ""}`);
      if (parts.length > 0) {
        toast.success(`Test alert sent to ${parts.join(" & ")}!`);
      } else {
        toast.info("No active Telegram or Browser Push channels connected yet.");
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to send test alert.");
    } finally {
      setTesting(false);
    }
  };

  const isTgConnected = Boolean(status?.channel?.telegramVerified);
  const canSendTest = isTgConnected || deviceSubscribed || (status?.pushSubscriptionsCount || 0) > 0;

  return (
    <div className="rounded-[22px] bg-white dark:bg-[#1B1B20] border border-slate-200/80 dark:border-white/[0.08] shadow-[0_2px_14px_rgba(15,23,42,0.04)] dark:shadow-none p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b border-slate-100 dark:border-white/[0.06]">
        <div>
          <h3 className="text-[14.5px] font-bold text-slate-900 dark:text-white tracking-tight">
            Instant Delivery Channels
          </h3>
          <p className="text-[12px] text-slate-400 dark:text-neutral-500 mt-0.5">
            Connect free Telegram Bot alerts and Browser Push notifications for real-time execution, Risk Guard &amp; updates.
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={loadStatus}
            disabled={loading}
            className="tactile-white-pill h-8 px-3 rounded-full text-[12px] font-semibold inline-flex items-center gap-1.5 text-slate-600 dark:text-neutral-300 cursor-pointer"
            title="Refresh connection status"
          >
            <RefreshCw size={12.5} className={loading ? "animate-spin" : ""} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleSendTest}
            disabled={testing || !canSendTest}
            className="tactile-black-pill h-8 px-3.5 rounded-full text-[12px] font-semibold inline-flex items-center gap-1.5 disabled:opacity-45 cursor-pointer"
          >
            {testing ? <Loader2 size={12.5} className="animate-spin" /> : <Send size={12.5} />}
            <span>Test Alert</span>
          </button>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <div className="h-36 rounded-2xl bg-slate-100/70 dark:bg-white/[0.04] animate-pulse" />
          <div className="h-36 rounded-2xl bg-slate-100/70 dark:bg-white/[0.04] animate-pulse" />
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
            {/* Browser Web Push Card */}
            <div className="rounded-2xl bg-slate-50/75 dark:bg-white/[0.03] border border-slate-200/75 dark:border-white/[0.08] p-4 flex flex-col justify-between gap-3.5">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-blue-50 dark:bg-blue-500/15 border border-blue-200/80 dark:border-blue-500/25 text-blue-600 dark:text-blue-400 flex items-center justify-center shrink-0">
                      <BellRing size={16} />
                    </div>
                    <div>
                      <h4 className="text-[13.5px] font-bold text-slate-900 dark:text-white leading-tight">
                        Browser Push
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-neutral-400 mt-0.5">
                        Desktop &amp; Android lock-screen alerts
                      </p>
                    </div>
                  </div>

                  {deviceSubscribed ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-500/25 text-[10.5px] font-bold shrink-0">
                      <CheckCircle2 size={10.5} />
                      Active
                    </span>
                  ) : permission === "denied" ? (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-200/70 dark:border-rose-500/25 text-[10.5px] font-bold shrink-0">
                      Blocked
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/[0.08] text-slate-600 dark:text-neutral-300 text-[10.5px] font-semibold shrink-0">
                      Off
                    </span>
                  )}
                </div>

                <p className="text-[11.5px] text-slate-500 dark:text-neutral-400 leading-relaxed">
                  {!pushSupported
                    ? "Your browser doesn't support Web Push here. On iPhone, add TradiFive to your Home Screen first."
                    : permission === "denied"
                      ? "Notifications are blocked in your browser site permissions. Allow notifications for www.tradifive.in and retry."
                      : deviceSubscribed
                        ? `This device is registered (${status?.pushSubscriptionsCount || 1} active browser${(status?.pushSubscriptionsCount || 1) > 1 ? "s" : ""}).`
                        : "Receive instant notifications even when the TradiFive tab is minimized."}
                </p>
              </div>

              <div className="flex items-center justify-between gap-2 pt-1">
                {deviceSubscribed ? (
                  <button
                    type="button"
                    onClick={handleDisablePush}
                    disabled={pushWorking}
                    className="tactile-white-pill h-8 px-3.5 rounded-full text-[12px] font-semibold text-slate-700 dark:text-neutral-200 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    {pushWorking ? <Loader2 size={12} className="animate-spin" /> : <Smartphone size={12} />}
                    <span>Disable on This Device</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleEnablePush}
                    disabled={pushWorking || !pushSupported || !status?.pushConfigured}
                    className="tactile-black-pill h-8 px-4 rounded-full text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                  >
                    {pushWorking ? <Loader2 size={12} className="animate-spin" /> : <BellRing size={12} />}
                    <span>Enable Browser Push</span>
                  </button>
                )}
              </div>
            </div>

            {/* Telegram Bot Card */}
            <div className="rounded-2xl bg-slate-50/75 dark:bg-white/[0.03] border border-slate-200/75 dark:border-white/[0.08] p-4 flex flex-col justify-between gap-3.5">
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-xl bg-sky-50 dark:bg-sky-500/15 border border-sky-200/80 dark:border-sky-500/25 text-sky-600 dark:text-sky-400 flex items-center justify-center shrink-0">
                      <TelegramMark size={16} />
                    </div>
                    <div>
                      <h4 className="text-[13.5px] font-bold text-slate-900 dark:text-white leading-tight">
                        Telegram Bot
                      </h4>
                      <p className="text-[11px] text-slate-500 dark:text-neutral-400 mt-0.5">
                        {status?.botUsername ? `@${status.botUsername}` : "Instant mobile & desktop pings"}
                      </p>
                    </div>
                  </div>

                  {isTgConnected ? (
                    <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-500/25 text-[10.5px] font-bold shrink-0">
                      <CheckCircle2 size={10.5} />
                      {status?.channel?.telegramEnabled ? "Connected" : "Paused"}
                    </span>
                  ) : !status?.telegramConfigured ? (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-amber-50 dark:bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-200/70 dark:border-amber-500/25 text-[10.5px] font-semibold shrink-0">
                      Bot Setup Needed
                    </span>
                  ) : (
                    <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/[0.08] text-slate-600 dark:text-neutral-300 text-[10.5px] font-semibold shrink-0">
                      Not Linked
                    </span>
                  )}
                </div>

                <p className="text-[11.5px] text-slate-500 dark:text-neutral-400 leading-relaxed">
                  {isTgConnected
                    ? `Linked${status?.channel?.telegramUsername ? ` as @${status.channel.telegramUsername}` : ""}. Zero-cost real-time delivery for executions, Risk Guard lockouts, and broadcasts.`
                    : !status?.telegramConfigured
                      ? "The server Telegram bot token is not configured yet. Once configured by admin, one tap links your Telegram chat."
                      : pendingToken
                        ? "Tap Open Telegram and press Start in the bot chat, then click Refresh above."
                        : "Link your Telegram account in one tap to receive instant trade alerts anywhere."}
                </p>

                {!isTgConnected && pendingToken && status?.telegramConfigured && (
                  <div className="flex items-center justify-between gap-2 rounded-xl bg-white dark:bg-[#141418] border border-slate-200/80 dark:border-white/[0.08] px-3 py-1.5">
                    <code className="text-[11px] font-mono text-slate-700 dark:text-neutral-200 truncate">
                      /start {pendingToken}
                    </code>
                    <button
                      type="button"
                      onClick={() => {
                        navigator.clipboard?.writeText(`/start ${pendingToken}`);
                        toast.success("Copied /start command");
                      }}
                      className="text-slate-500 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white cursor-pointer shrink-0"
                      title="Copy command"
                    >
                      <Copy size={12.5} />
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center flex-wrap gap-2 pt-1">
                {isTgConnected ? (
                  <>
                    <button
                      type="button"
                      onClick={handleToggleTelegramEnabled}
                      className="tactile-white-pill h-8 px-3 rounded-full text-[12px] font-semibold text-slate-700 dark:text-neutral-200 cursor-pointer"
                    >
                      {status?.channel?.telegramEnabled ? "Pause Bot" : "Resume Bot"}
                    </button>
                    <button
                      type="button"
                      onClick={handleDisconnectTelegram}
                      disabled={tgWorking}
                      className="tactile-white-pill h-8 px-3 rounded-full text-[12px] font-semibold text-rose-600 dark:text-rose-400 inline-flex items-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      <Unlink size={11.5} />
                      <span>Disconnect</span>
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={handleConnectTelegram}
                      disabled={tgWorking || !status?.telegramConfigured}
                      className="tactile-black-pill h-8 px-4 rounded-full text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-45"
                    >
                      {tgWorking ? <Loader2 size={12} className="animate-spin" /> : <TelegramMark size={12} />}
                      <span>{pendingConnectUrl ? "Regenerate Link" : "Connect Telegram"}</span>
                    </button>
                    {pendingConnectUrl && status?.telegramConfigured && (
                      <a
                        href={pendingConnectUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="tactile-white-pill h-8 px-3 rounded-full text-[12px] font-semibold text-sky-600 dark:text-sky-400 inline-flex items-center gap-1"
                      >
                        <span>Open Telegram</span>
                        <ExternalLink size={11.5} />
                      </a>
                    )}
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Per-Category External Routing Pills */}
          <div className="pt-2 border-t border-slate-100 dark:border-white/[0.06] flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
            <span className="text-[11.5px] font-semibold text-slate-500 dark:text-neutral-400">
              Send via Telegram &amp; Browser Push:
            </span>
            <div className="flex items-center flex-wrap gap-1.5">
              {CATEGORY_OPTIONS.map((cat) => {
                const active = Boolean(status?.channel?.alertPreferences?.[cat.id]);
                return (
                  <button
                    key={cat.id}
                    type="button"
                    onClick={() => handleToggleCategory(cat.id)}
                    className={`h-7 px-3 rounded-full text-[11px] font-semibold cursor-pointer select-none transition-colors ${
                      active
                        ? "tactile-black-pill font-bold"
                        : "tactile-white-pill text-slate-600 dark:text-neutral-300"
                    }`}
                  >
                    {cat.label}
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
}
