import { useEffect, useState } from "react";
import { supabase } from "@/lib/supabase";
import {
  Search,
  Trash2,
  RefreshCcw,
  Clock,
  Send,
  Mail,
  Users,
  CheckCircle2,
  Sparkles,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

export default function AdminWaitlist() {
  const [waitlist, setWaitlist] = useState<any[]>([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [loading, setLoading] = useState(true);

  // Launch-Day Email Broadcast State
  const [counts, setCounts] = useState<{ waitlist: number; users: number; all: number }>({
    waitlist: 0,
    users: 0,
    all: 0,
  });
  const [audience, setAudience] = useState<"all" | "waitlist" | "users" | "custom">("all");
  const [customEmails, setCustomEmails] = useState("");
  const [subject, setSubject] = useState("TradiFive is Officially Live — Your Access Is Ready");
  const [headline, setHeadline] = useState("Welcome to TradiFive. Launch Day Is Here.");
  const [messageBody, setMessageBody] = useState(
    "Thank you for backing TradiFive early.\n\nOur trading workspace—complete with AI Coach, RiskGuard protection, real-time Journal analytics, and Community Channels—is officially open today.\n\nSign up or sign in below to claim your account and start tracking every trade with institutional discipline."
  );
  const [ctaLabel, setCtaLabel] = useState("Launch TradiFive Workspace");
  const [ctaUrl, setCtaUrl] = useState("https://www.tradifive.in/signup");
  const [testEmail, setTestEmail] = useState("");
  const [sendingTest, setSendingTest] = useState(false);
  const [sendingBroadcast, setSendingBroadcast] = useState(false);
  const [lastResult, setLastResult] = useState<{ sentCount: number; failedCount: number } | null>(null);

  const fetchAudienceCounts = async () => {
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) return;
      const resp = await fetch("/api/launch-broadcast", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ action: "preview_counts" }),
      });
      const json = await resp.json().catch(() => ({}));
      if (resp.ok && json?.counts) {
        setCounts(json.counts);
      }
    } catch {
      // ignore non-blocking count preview failure
    }
  };

  useEffect(() => {
    fetchAudienceCounts();
  }, []);

  const handleSendTestEmail = async () => {
    setSendingTest(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        toast.error("Admin session expired. Please sign in again.");
        return;
      }
      const resp = await fetch("/api/launch-broadcast", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          action: "send_test",
          testEmail: testEmail.trim() || undefined,
          subject,
          headline,
          messageBody,
          ctaLabel,
          ctaUrl,
        }),
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok || !json?.success) {
        toast.error(json?.error || "Failed to send test launch email.");
      } else {
        toast.success(`Test launch email sent to ${json.testEmail}`);
      }
    } catch {
      toast.error("Failed to reach broadcast server.");
    } finally {
      setSendingTest(false);
    }
  };

  const handleSendLaunchBroadcast = async () => {
    const targetCount =
      audience === "all"
        ? counts.all
        : audience === "waitlist"
        ? counts.waitlist
        : audience === "users"
        ? counts.users
        : customEmails.split(/[\n,;]+/).map((s) => s.trim()).filter(Boolean).length;

    if (targetCount === 0) {
      toast.error("No recipients found for the selected audience.");
      return;
    }

    const confirmed = window.confirm(
      `Send launch announcement "${subject}" to ${targetCount} recipient(s) via Resend?`
    );
    if (!confirmed) return;

    setSendingBroadcast(true);
    setLastResult(null);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.access_token) {
        toast.error("Admin session expired. Please sign in again.");
        return;
      }
      const resp = await fetch("/api/launch-broadcast", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({
          action: "send_broadcast",
          confirmSend: true,
          audience,
          customEmails,
          subject,
          headline,
          messageBody,
          ctaLabel,
          ctaUrl,
        }),
      });
      const json = await resp.json().catch(() => ({}));
      if (!resp.ok || !json?.success) {
        toast.error(json?.error || "Broadcast failed.");
      } else {
        setLastResult({ sentCount: json.sentCount, failedCount: json.failedCount || 0 });
        toast.success(`Launch email delivered to ${json.sentCount} recipients!`);
        fetchWaitlist();
        fetchAudienceCounts();
      }
    } catch {
      toast.error("Failed to send launch broadcast.");
    } finally {
      setSendingBroadcast(false);
    }
  };

  const fetchWaitlist = async () => {
    setLoading(true);
    let query = supabase.from('waitlist').select('*');
    
    if (searchTerm) {
      query = query.or(`name.ilike.%${searchTerm}%,email.ilike.%${searchTerm}%`);
    }

    const { data } = await query.order('created_at', { ascending: false });
    setWaitlist(data || []);
    setLoading(false);
  };

  useEffect(() => {
    fetchWaitlist();
  }, [searchTerm]);

  const handleDelete = async (id: string) => {
    if (!window.confirm("Are you sure you want to remove this entry from the waitlist?")) return;

    try {
      const { error } = await supabase.from('waitlist').delete().eq('id', id);
      if (error) throw error;
      toast.success("Waitlist entry removed");
      fetchWaitlist();
    } catch (err: any) {
      toast.error(err.message || "Failed to remove entry");
    }
  };

  const handleUpdateStatus = async (id: string, status: string) => {
    try {
      const { error } = await supabase.from('waitlist').update({ status }).eq('id', id);
      if (error) throw error;
      toast.success("Status updated");
      fetchWaitlist();
    } catch (err: any) {
      toast.error(err.message || "Failed to update status");
    }
  };

  return (
    <div className="space-y-8">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-white font-sans">Waitlist & Launch Broadcast</h1>
          <p className="text-slate-400">Manage waitlist signups and send launch-day announcements to everyone via Resend.</p>
        </div>
        <div className="flex items-center gap-3">
            <div className="relative">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" size={16} />
                <Input 
                    placeholder="Search waitlist..." 
                    className="bg-slate-900 border-slate-800 pl-10 w-[250px] focus:ring-blue-500/50"
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                />
            </div>
            <Button onClick={() => { fetchWaitlist(); fetchAudienceCounts(); }} variant="outline" className="bg-slate-900 border-slate-800">
                <RefreshCcw size={16} className={loading ? "animate-spin" : ""} />
            </Button>
        </div>
      </div>

      {/* Launch-Day Broadcast Studio */}
      <div className="bg-slate-900/70 border border-slate-800 rounded-2xl p-6 space-y-5 backdrop-blur-xl">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-blue-500/30 flex items-center justify-center text-blue-400">
              <Sparkles size={18} />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">Launch-Day Email Broadcast</h2>
              <p className="text-xs text-slate-400">Sends personalized emails from security@tradifive.in via Resend Batch API.</p>
            </div>
          </div>
          <div className="flex items-center gap-2 text-xs">
            <span className="px-3 py-1 rounded-full bg-slate-800 text-slate-300 font-semibold flex items-center gap-1.5">
              <Users size={13} className="text-blue-400" />
              All Unique: {counts.all} · Waitlist: {counts.waitlist} · Users: {counts.users}
            </span>
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="space-y-3">
            <div>
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5 block">Audience</label>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {[
                  { id: "all", label: `Everyone (${counts.all})` },
                  { id: "waitlist", label: `Waitlist (${counts.waitlist})` },
                  { id: "users", label: `Users (${counts.users})` },
                  { id: "custom", label: "Custom List" },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setAudience(opt.id as any)}
                    className={`px-3 py-2 rounded-xl text-xs font-semibold border transition-colors cursor-pointer ${
                      audience === opt.id
                        ? "bg-blue-600 text-white border-blue-500"
                        : "bg-slate-950/60 text-slate-300 border-slate-800 hover:border-slate-700"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            {audience === "custom" && (
              <div>
                <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5 block">
                  Custom Recipient Emails (comma or newline separated)
                </label>
                <textarea
                  rows={3}
                  value={customEmails}
                  onChange={(e) => setCustomEmails(e.target.value)}
                  placeholder="trader1@gmail.com, trader2@gmail.com"
                  className="w-full rounded-xl bg-slate-950/60 border border-slate-800 px-3 py-2 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500"
                />
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5 block">Email Subject</label>
              <Input
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                className="bg-slate-950/60 border-slate-800 text-white"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5 block">Headline</label>
              <Input
                value={headline}
                onChange={(e) => setHeadline(e.target.value)}
                className="bg-slate-950/60 border-slate-800 text-white"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5 block">Button Text</label>
                <Input
                  value={ctaLabel}
                  onChange={(e) => setCtaLabel(e.target.value)}
                  className="bg-slate-950/60 border-slate-800 text-white"
                />
              </div>
              <div>
                <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5 block">Button Link</label>
                <Input
                  value={ctaUrl}
                  onChange={(e) => setCtaUrl(e.target.value)}
                  className="bg-slate-950/60 border-slate-800 text-white"
                />
              </div>
            </div>
          </div>

          <div className="flex flex-col space-y-3">
            <div className="flex-1 flex flex-col">
              <label className="text-xs font-semibold text-slate-400 uppercase tracking-wider mb-1.5 block">Message Body</label>
              <textarea
                rows={7}
                value={messageBody}
                onChange={(e) => setMessageBody(e.target.value)}
                className="flex-1 w-full rounded-xl bg-slate-950/60 border border-slate-800 p-3 text-sm text-white placeholder:text-slate-500 focus:outline-none focus:border-blue-500 resize-none"
              />
            </div>

            <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
              <Input
                value={testEmail}
                onChange={(e) => setTestEmail(e.target.value)}
                placeholder="Optional test email (defaults to your admin email)"
                className="bg-slate-950/60 border-slate-800 text-white sm:max-w-[260px]"
              />
              <Button
                type="button"
                variant="outline"
                disabled={sendingTest || sendingBroadcast}
                onClick={handleSendTestEmail}
                className="bg-slate-900 border-slate-700 hover:bg-slate-800 text-white cursor-pointer"
              >
                <Mail size={14} className="mr-1.5" />
                {sendingTest ? "Sending Test..." : "Send Test Email"}
              </Button>
              <Button
                type="button"
                disabled={sendingBroadcast || sendingTest}
                onClick={handleSendLaunchBroadcast}
                className="bg-blue-600 hover:bg-blue-700 text-white font-semibold cursor-pointer sm:ml-auto"
              >
                <Send size={14} className="mr-1.5" />
                {sendingBroadcast ? "Sending Broadcast..." : "Send Launch Email"}
              </Button>
            </div>

            {lastResult && (
              <div className="flex items-center gap-2 text-xs text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 rounded-xl px-3.5 py-2">
                <CheckCircle2 size={14} />
                <span>
                  Campaign completed: {lastResult.sentCount} delivered
                  {lastResult.failedCount > 0 ? `, ${lastResult.failedCount} failed` : ""}.
                </span>
              </div>
            )}
          </div>
        </div>
      </div>

      <div className="bg-slate-900/50 border border-slate-800 rounded-2xl overflow-hidden backdrop-blur-xl">
        <div className="overflow-x-auto">
          <table className="w-full">
            <thead>
              <tr className="border-b border-slate-800/80 bg-slate-900/80">
                <th className="px-6 py-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Date</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Name</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Email</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Status</th>
                <th className="px-6 py-4 text-left text-xs font-semibold text-slate-400 uppercase tracking-wider">Feedback</th>
                <th className="px-6 py-4 text-right text-xs font-semibold text-slate-400 uppercase tracking-wider">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/50">
              {waitlist.length === 0 ? (
                <tr>
                    <td colSpan={6} className="px-6 py-12 text-center text-slate-500">
                        {loading ? "Loading..." : "No waitlist entries found."}
                    </td>
                </tr>
              ) : (
                  waitlist.map((entry) => (
                    <tr key={entry.id} className="hover:bg-slate-800/30 transition-colors">
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="flex items-center text-sm text-slate-400 gap-2">
                          <Clock size={14} className="text-slate-500" />
                          {new Date(entry.created_at).toLocaleDateString()}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm font-medium text-white">{entry.name}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                        <div className="text-sm text-slate-400">{entry.email}</div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap">
                         <select 
                            value={entry.status || "pending"}
                            onChange={(e) => handleUpdateStatus(entry.id, e.target.value)}
                            className="bg-slate-800 border-none text-xs rounded-full px-3 py-1 outline-none text-slate-200"
                         >
                            <option value="pending">Pending</option>
                            <option value="invited">Invited</option>
                            <option value="approved">Approved</option>
                         </select>
                      </td>
                      <td className="px-6 py-4">
                        <div className="text-sm text-slate-400 max-w-[200px] truncate" title={entry.feedback}>
                            {entry.feedback || "-"}
                        </div>
                      </td>
                      <td className="px-6 py-4 whitespace-nowrap text-right text-sm font-medium">
                        <Button variant="ghost" size="icon" onClick={() => handleDelete(entry.id)} className="text-red-400 hover:text-red-300 hover:bg-red-500/10 h-8 w-8">
                          <Trash2 size={16} />
                        </Button>
                      </td>
                    </tr>
                  ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
