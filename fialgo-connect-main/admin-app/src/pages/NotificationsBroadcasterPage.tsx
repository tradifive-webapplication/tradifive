import { useState, useEffect } from "react";
import { Megaphone, Users, Target, Send, History, AlertTriangle, Info, ShieldAlert, Loader2, Sparkles, Trash2, Plus } from "lucide-react";
import { supabase } from "../lib/supabase";

const CHANGELOG_SETTING_ID = "00000000-0000-4000-8000-000000000006";

function getAlertsApiUrl(action: string) {
  const host = typeof window !== "undefined" ? window.location.hostname : "";
  const isSameWebOrigin = host === "www.tradifive.in" || host === "tradifive.in";
  const base = isSameWebOrigin ? "" : (import.meta.env.VITE_API_BASE_URL || "https://www.tradifive.in").replace(/\/$/, "");
  return `${base}/api/alerts?action=${encodeURIComponent(action)}`;
}

interface AdminChangelogEntry {
  id: string;
  version: string;
  title: string;
  summary: string;
  date: string;
  category: "feature" | "improved" | "fix";
  highlights: string[];
  linkLabel?: string;
  linkTo?: string;
}

export default function NotificationsBroadcasterPage() {
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [type, setType] = useState<"info" | "success" | "warning" | "danger">("info");
  const [target, setTarget] = useState<"all" | "active" | "frozen">("all");
  
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(false);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [deliverExternal, setDeliverExternal] = useState(true);
  const [channelStats, setChannelStats] = useState<{
    telegramConfigured: boolean;
    botUsername: string | null;
    pushConfigured: boolean;
    telegramLinkedUsers: number;
    activePushDevices: number;
  } | null>(null);
  const [registeringWebhook, setRegisteringWebhook] = useState(false);

  // Changelog / What's New Publisher state
  const [releases, setReleases] = useState<AdminChangelogEntry[]>([]);
  const [releasesLoading, setReleasesLoading] = useState(true);
  const [savingRelease, setSavingRelease] = useState(false);
  const [clVersion, setClVersion] = useState("v2.4.1");
  const [clCategory, setClCategory] = useState<"feature" | "improved" | "fix">("feature");
  const [clTitle, setClTitle] = useState("");
  const [clSummary, setClSummary] = useState("");
  const [clHighlightsText, setClHighlightsText] = useState("");
  const [clLinkTo, setClLinkTo] = useState("");
  const [clLinkLabel, setClLinkLabel] = useState("");

  useEffect(() => {
    fetchHistory();
    fetchReleases();
    fetchChannelStats();
  }, []);

  const fetchChannelStats = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) return;
      const res = await fetch(getAlertsApiUrl("admin-stats"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ action: "admin-stats" }),
      });
      const json = await res.json().catch(() => null);
      if (res.ok && json?.success) {
        setChannelStats(json);
      }
    } catch {
      // ignore offline stats errors
    }
  };

  const handleRegisterTelegramWebhook = async () => {
    setRegisteringWebhook(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error("Admin session required");
      const res = await fetch(getAlertsApiUrl("setup-telegram-webhook"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ action: "setup-telegram-webhook" }),
      });
      const json = await res.json().catch(() => null);
      if (!res.ok || !json?.success) {
        throw new Error(json?.error || json?.webhookResult?.description || "Webhook registration failed");
      }
      await fetchChannelStats();
      alert(`Telegram webhook active for @${json.botUsername || "bot"}!`);
    } catch (err: any) {
      alert(err?.message || "Failed to register Telegram webhook");
    } finally {
      setRegisteringWebhook(false);
    }
  };

  const fetchReleases = async () => {
    setReleasesLoading(true);
    try {
      const { data, error } = await supabase
        .from("system_settings")
        .select("value")
        .eq("id", CHANGELOG_SETTING_ID)
        .maybeSingle();
      if (!error && Array.isArray(data?.value)) {
        setReleases(data.value as AdminChangelogEntry[]);
      }
    } catch (err) {
      console.error("Failed to fetch changelog releases:", err);
    } finally {
      setReleasesLoading(false);
    }
  };

  const persistReleases = async (next: AdminChangelogEntry[]) => {
    const { error } = await supabase.from("system_settings").upsert(
      {
        id: CHANGELOG_SETTING_ID,
        value: next,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "id" }
    );
    if (error) throw error;
    setReleases(next);
  };

  const handlePublishRelease = async () => {
    const cleanTitle = clTitle.trim();
    const cleanSummary = clSummary.trim();
    if (!cleanTitle || !cleanSummary) {
      alert("Please enter a release title and summary.");
      return;
    }
    setSavingRelease(true);
    try {
      const highlights = clHighlightsText
        .split("\n")
        .map((line) => line.trim())
        .filter(Boolean);
      const entry: AdminChangelogEntry = {
        id: `rel-${Date.now()}`,
        version: clVersion.trim() || "Update",
        title: cleanTitle,
        summary: cleanSummary,
        date: new Date().toISOString().slice(0, 10),
        category: clCategory,
        highlights,
        ...(clLinkTo.trim() ? { linkTo: clLinkTo.trim(), linkLabel: clLinkLabel.trim() || "Open in App" } : {}),
      };
      await persistReleases([entry, ...releases]);
      setClTitle("");
      setClSummary("");
      setClHighlightsText("");
      setClLinkTo("");
      setClLinkLabel("");
      alert("Published to public /changelog and in-app What's New feed!");
    } catch (err) {
      console.error(err);
      alert("Failed to publish changelog release.");
    } finally {
      setSavingRelease(false);
    }
  };

  const handleDeleteRelease = async (id: string) => {
    if (!confirm("Remove this custom release from the Changelog?")) return;
    try {
      await persistReleases(releases.filter((r) => r.id !== id));
    } catch (err) {
      console.error(err);
      alert("Failed to delete changelog release.");
    }
  };

  const fetchHistory = async () => {
    try {
      const { data, error } = await supabase
        .from('push_notifications')
        .select('*')
        .order('created_at', { ascending: false })
        .limit(10);
      if (error) throw error;
      setHistory(data || []);
    } catch (err) {
      console.error(err);
    } finally {
      setHistoryLoading(false);
    }
  };

  const handleDispatch = async () => {
    if (!title || !message) return alert("Please enter title and message.");
    
    setLoading(true);
    try {
      const { error } = await supabase.from('push_notifications').insert({
        title,
        message,
        type,
        target_audience: target
      });
      if (error) throw error;

      let externalSummary = "";
      if (deliverExternal && target !== "frozen") {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.access_token) {
          const extRes = await fetch(getAlertsApiUrl("broadcast"), {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${session.access_token}`,
            },
            body: JSON.stringify({
              action: "broadcast",
              title,
              message,
              category: "announcements",
              url: "/notifications",
              audience: target === "active" ? "active" : "all",
            }),
          });
          const extJson = await extRes.json().catch(() => null);
          if (extRes.ok && extJson?.success) {
            externalSummary = ` Telegram sent: ${extJson.telegramSent || 0}, Browser Push sent: ${extJson.pushSent || 0}.`;
            fetchChannelStats();
          }
        }
      }
      
      setTitle("");
      setMessage("");
      fetchHistory();
      alert(`Broadcast dispatched successfully!${externalSummary}`);
    } catch (err) {
      console.error(err);
      alert("Failed to send broadcast");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold tracking-widest text-white uppercase">Broadcaster</h1>
          <p className="text-neutral-600 text-[9px] font-bold uppercase tracking-[0.2em] mt-1">
            Global Push, Telegram Bot &amp; Changelog
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="bg-[#1E1E1E] border border-white/10 rounded-lg px-3 py-1.5 text-[10px] font-mono text-neutral-300 flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${channelStats?.telegramConfigured ? "bg-emerald-400" : "bg-amber-400"}`} />
            <span>
              Telegram: {channelStats?.telegramConfigured ? `@${channelStats.botUsername || "bot"} (${channelStats.telegramLinkedUsers} linked)` : "Token Not Set"}
            </span>
          </div>
          <div className="bg-[#1E1E1E] border border-white/10 rounded-lg px-3 py-1.5 text-[10px] font-mono text-neutral-300 flex items-center gap-2">
            <span className={`w-2 h-2 rounded-full ${channelStats?.pushConfigured ? "bg-emerald-400" : "bg-amber-400"}`} />
            <span>
              Browser Push: {channelStats?.pushConfigured ? `${channelStats.activePushDevices} devices` : "VAPID Not Set"}
            </span>
          </div>
          <button
            type="button"
            onClick={handleRegisterTelegramWebhook}
            disabled={registeringWebhook}
            className="px-3 py-1.5 rounded-lg bg-sky-500/15 hover:bg-sky-500/25 border border-sky-500/30 text-sky-300 text-[10px] font-bold uppercase tracking-wider cursor-pointer disabled:opacity-50"
          >
            {registeringWebhook ? "Registering..." : "Sync Telegram Webhook"}
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        {/* Composer */}
        <div className="col-span-1 lg:col-span-2 bg-[#1E1E1E] border border-white/5 rounded-xl p-4 sm:p-6 flex flex-col">
          <div className="flex items-center gap-2 mb-4 sm:mb-6 border-b border-white/5 pb-3 sm:pb-4">
            <Megaphone size={16} className="text-blue-500" />
            <h2 className="text-[12px] font-bold text-white uppercase tracking-widest">Compose Broadcast</h2>
          </div>

          <div className="space-y-4 sm:space-y-6 flex-1">
            <div>
              <label className="block text-[10px] font-bold text-neutral-500 uppercase tracking-widest mb-2">Notification Title</label>
              <input 
                type="text" 
                placeholder="e.g., System Maintenance Upcoming"
                value={title}
                onChange={e => setTitle(e.target.value)}
                className="w-full bg-[#121212] border border-white/5 rounded-lg px-3.5 sm:px-4 py-2.5 sm:py-3 text-[13px] text-white focus:outline-none focus:border-blue-500/50 transition-colors"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-neutral-500 uppercase tracking-widest mb-2">Message Body</label>
              <textarea 
                placeholder="Enter the full broadcast message..."
                value={message}
                onChange={e => setMessage(e.target.value)}
                className="w-full h-[120px] sm:h-[150px] bg-[#121212] border border-white/5 rounded-lg px-3.5 sm:px-4 py-2.5 sm:py-3 text-[13px] text-white focus:outline-none focus:border-blue-500/50 transition-colors resize-none custom-scrollbar"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 sm:gap-6">
              <div>
                <label className="block text-[10px] font-bold text-neutral-500 uppercase tracking-widest mb-2">Priority / Type</label>
                <div className="grid grid-cols-3 gap-1.5 sm:gap-2">
                  {[
                    { val: "info", label: "Info", icon: Info, color: "text-blue-500" },
                    { val: "warning", label: "Warn", icon: AlertTriangle, color: "text-amber-500" },
                    { val: "danger", label: "Critical", icon: ShieldAlert, color: "text-rose-500" }
                  ].map(t => (
                    <button 
                      key={t.val}
                      onClick={() => setType(t.val as any)}
                      className={`flex items-center justify-center gap-1 sm:gap-2 px-2 sm:px-3 py-2 border rounded-lg transition-all ${
                        type === t.val ? 'bg-white/10 border-white/20 text-white' : 'bg-[#121212] border-white/5 text-neutral-500 hover:bg-white/5'
                      }`}
                    >
                      <t.icon size={13} className={type === t.val ? t.color : 'text-neutral-600'} />
                      <span className="text-[9px] sm:text-[10px] font-bold uppercase tracking-widest">{t.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-bold text-neutral-500 uppercase tracking-widest mb-2">Target Audience</label>
                <select 
                  value={target}
                  onChange={e => setTarget(e.target.value as any)}
                  className="w-full bg-[#121212] border border-white/5 rounded-lg px-3.5 sm:px-4 py-2.5 sm:py-3 text-[11px] sm:text-[12px] text-white focus:outline-none focus:border-blue-500/50"
                >
                  <option value="all">All Registered Users (Global)</option>
                  <option value="active">Active Subscriptions Only</option>
                  <option value="frozen">Frozen/Suspended Accounts</option>
                </select>
              </div>
            </div>
          </div>

          <div className="pt-4 sm:pt-6 border-t border-white/5 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-[11px] text-neutral-300 cursor-pointer select-none">
              <input
                type="checkbox"
                checked={deliverExternal}
                onChange={(e) => setDeliverExternal(e.target.checked)}
                className="rounded border-white/20 bg-[#121212]"
              />
              <span>Also push to connected Telegram Bots &amp; Web Push browsers</span>
            </label>
            <button 
              onClick={handleDispatch}
              disabled={loading}
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 bg-blue-500 hover:bg-blue-600 text-white rounded-lg transition-colors text-[11px] font-bold uppercase tracking-widest shadow-[0_0_20px_rgba(59,130,246,0.3)] disabled:opacity-50"
            >
              {loading ? <Loader2 size={14} className="animate-spin" /> : <Send size={14} />}
              Dispatch Broadcast
            </button>
          </div>
        </div>

        {/* Live Preview & History */}
        <div className="space-y-6">
          <div className="bg-[#1E1E1E] border border-white/5 rounded p-6">
            <h2 className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest mb-4">Device Preview</h2>
            <div className="bg-[#0A0A0A] border border-white/10 rounded-xl p-4 shadow-2xl relative overflow-hidden">
              <div className={`absolute top-0 left-0 w-1 h-full ${
                type === 'info' ? 'bg-blue-500' : type === 'warning' ? 'bg-amber-500' : 'bg-rose-500'
              }`} />
              <div className="flex items-start gap-3">
                <div className={`mt-0.5 ${type === 'info' ? 'text-blue-500' : type === 'warning' ? 'text-amber-500' : 'text-rose-500'}`}>
                  {type === 'info' ? <Info size={16} /> : type === 'warning' ? <AlertTriangle size={16} /> : <ShieldAlert size={16} />}
                </div>
                <div>
                  <p className="text-[13px] font-bold text-white leading-tight">{title || "Notification Title"}</p>
                  <p className="text-[11px] text-neutral-400 mt-1 line-clamp-3">{message || "The notification message body will appear here..."}</p>
                  <p className="text-[9px] text-neutral-600 mt-2">Just now</p>
                </div>
              </div>
            </div>
          </div>

          <div className="bg-[#1E1E1E] border border-white/5 rounded p-6 flex-1">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest">Recent Broadcasts</h2>
              <History size={14} className="text-neutral-600" />
            </div>
            
            <div className="space-y-3 overflow-auto custom-scrollbar h-[200px]">
              {historyLoading ? (
                 <Loader2 size={16} className="text-blue-500 animate-spin mx-auto mt-4" />
              ) : history.length === 0 ? (
                 <p className="text-[10px] text-neutral-500 text-center mt-4">No broadcasts sent yet.</p>
              ) : history.map((h, i) => (
                <div key={h.id} className="bg-black/50 border border-white/5 rounded p-3 flex justify-between items-center">
                  <div>
                    <p className="text-[11px] font-bold text-white">{h.title}</p>
                    <p className="text-[9px] text-neutral-500 mt-0.5">{new Date(h.created_at).toLocaleString()}</p>
                  </div>
                  <div className={`w-2 h-2 rounded-full ${h.type === 'info' ? 'bg-blue-500' : h.type === 'warning' ? 'bg-amber-500' : 'bg-rose-500'}`} />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Changelog & In-App What's New Publisher */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 sm:gap-6">
        <div className="col-span-1 lg:col-span-2 bg-[#1E1E1E] border border-white/5 rounded-xl p-4 sm:p-6 flex flex-col">
          <div className="flex items-center justify-between gap-2 mb-4 sm:mb-6 border-b border-white/5 pb-3 sm:pb-4">
            <div className="flex items-center gap-2">
              <Sparkles size={16} className="text-emerald-400" />
              <h2 className="text-[12px] font-bold text-white uppercase tracking-widest">
                Publish Changelog / What's New
              </h2>
            </div>
            <span className="text-[10px] text-neutral-500 font-mono">
              Syncs to /changelog &amp; In-App Feed
            </span>
          </div>

          <div className="space-y-4 flex-1">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-neutral-500 uppercase tracking-widest mb-2">
                  Version
                </label>
                <input
                  type="text"
                  placeholder="e.g. v2.5"
                  value={clVersion}
                  onChange={(e) => setClVersion(e.target.value)}
                  className="w-full bg-[#121212] border border-white/5 rounded-lg px-3.5 py-2.5 text-[13px] text-white focus:outline-none focus:border-emerald-500/50"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-[10px] font-bold text-neutral-500 uppercase tracking-widest mb-2">
                  Category
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {[
                    { val: "feature" as const, label: "New Feature" },
                    { val: "improved" as const, label: "Improved" },
                    { val: "fix" as const, label: "Fix" },
                  ].map((c) => (
                    <button
                      key={c.val}
                      type="button"
                      onClick={() => setClCategory(c.val)}
                      className={`px-3 py-2.5 border rounded-lg text-[10px] font-bold uppercase tracking-wider transition-all ${
                        clCategory === c.val
                          ? "bg-emerald-500/15 border-emerald-500/40 text-emerald-300"
                          : "bg-[#121212] border-white/5 text-neutral-500 hover:bg-white/5"
                      }`}
                    >
                      {c.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div>
              <label className="block text-[10px] font-bold text-neutral-500 uppercase tracking-widest mb-2">
                Release Title
              </label>
              <input
                type="text"
                placeholder="e.g., WhatsApp Risk Alerts & Faster Sync"
                value={clTitle}
                onChange={(e) => setClTitle(e.target.value)}
                className="w-full bg-[#121212] border border-white/5 rounded-lg px-3.5 py-2.5 text-[13px] text-white focus:outline-none focus:border-emerald-500/50"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-neutral-500 uppercase tracking-widest mb-2">
                Summary
              </label>
              <textarea
                placeholder="One-paragraph overview of what shipped and why traders will love it..."
                value={clSummary}
                onChange={(e) => setClSummary(e.target.value)}
                className="w-full h-[90px] bg-[#121212] border border-white/5 rounded-lg px-3.5 py-2.5 text-[13px] text-white focus:outline-none focus:border-emerald-500/50 resize-none"
              />
            </div>

            <div>
              <label className="block text-[10px] font-bold text-neutral-500 uppercase tracking-widest mb-2">
                Highlights (One bullet per line)
              </label>
              <textarea
                placeholder={"Instant alert notifications\nCleaner mobile layout\nZero extra latency"}
                value={clHighlightsText}
                onChange={(e) => setClHighlightsText(e.target.value)}
                className="w-full h-[90px] bg-[#121212] border border-white/5 rounded-lg px-3.5 py-2.5 text-[13px] text-white focus:outline-none focus:border-emerald-500/50 resize-none"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-[10px] font-bold text-neutral-500 uppercase tracking-widest mb-2">
                  CTA Route (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. /ai-coach"
                  value={clLinkTo}
                  onChange={(e) => setClLinkTo(e.target.value)}
                  className="w-full bg-[#121212] border border-white/5 rounded-lg px-3.5 py-2.5 text-[13px] text-white focus:outline-none focus:border-emerald-500/50"
                />
              </div>
              <div>
                <label className="block text-[10px] font-bold text-neutral-500 uppercase tracking-widest mb-2">
                  CTA Label (Optional)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Open AI Coach"
                  value={clLinkLabel}
                  onChange={(e) => setClLinkLabel(e.target.value)}
                  className="w-full bg-[#121212] border border-white/5 rounded-lg px-3.5 py-2.5 text-[13px] text-white focus:outline-none focus:border-emerald-500/50"
                />
              </div>
            </div>
          </div>

          <div className="pt-4 sm:pt-6 mt-4 border-t border-white/5 flex justify-end">
            <button
              type="button"
              onClick={handlePublishRelease}
              disabled={savingRelease}
              className="w-full sm:w-auto flex items-center justify-center gap-2 px-6 py-3 bg-emerald-500 hover:bg-emerald-600 text-black font-bold rounded-lg transition-colors text-[11px] uppercase tracking-widest disabled:opacity-50"
            >
              {savingRelease ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
              Publish Release
            </button>
          </div>
        </div>

        <div className="bg-[#1E1E1E] border border-white/5 rounded-xl p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-[10px] font-bold text-neutral-500 uppercase tracking-widest">
              Custom Published Releases
            </h2>
            <span className="text-[10px] font-mono text-neutral-500">{releases.length}</span>
          </div>

          <div className="space-y-2.5 overflow-auto custom-scrollbar max-h-[420px]">
            {releasesLoading ? (
              <Loader2 size={16} className="text-emerald-400 animate-spin mx-auto mt-6" />
            ) : releases.length === 0 ? (
              <p className="text-[11px] text-neutral-500 leading-relaxed">
                No custom entries published yet. Built-in defaults stay visible until you publish custom releases here.
              </p>
            ) : (
              releases.map((rel) => (
                <div
                  key={rel.id}
                  className="bg-black/50 border border-white/5 rounded-lg p-3 flex items-start justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-[10px] font-bold px-1.5 py-0.5 rounded bg-white/10 text-white">
                        {rel.version}
                      </span>
                      <span className="text-[10px] text-neutral-500 uppercase">{rel.category}</span>
                    </div>
                    <p className="text-[12px] font-bold text-white mt-1 truncate">{rel.title}</p>
                    <p className="text-[10px] text-neutral-500 mt-0.5">{rel.date}</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleDeleteRelease(rel.id)}
                    className="p-1.5 text-neutral-500 hover:text-rose-400 transition-colors shrink-0"
                    title="Delete release"
                  >
                    <Trash2 size={13} />
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
