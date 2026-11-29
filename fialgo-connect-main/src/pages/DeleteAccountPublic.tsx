import React, { useState, useEffect } from "react";
import LegalLayout from "@/components/LegalLayout";
import { supabase } from "@/lib/supabase";
import { Trash2, AlertTriangle, CheckCircle2 } from "lucide-react";

export default function DeleteAccountPublic() {
  const [email, setEmail] = useState("");
  const [reason, setReason] = useState("");
  const [confirmText, setConfirmText] = useState("");
  const [status, setStatus] = useState<"idle" | "submitting" | "success" | "error">("idle");
  const [errorMsg, setErrorMsg] = useState("");

  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || !email.includes("@")) {
      setErrorMsg("Please enter a valid registered TradiFive email address.");
      return;
    }
    if (confirmText.trim().toUpperCase() !== "DELETE") {
      setErrorMsg("Please type 'DELETE' in all caps to confirm your deletion request.");
      return;
    }

    setStatus("submitting");
    setErrorMsg("");

    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();

      const headers: Record<string, string> = { "Content-Type": "application/json" };
      if (session?.access_token) {
        headers.Authorization = `Bearer ${session.access_token}`;
      }

      const res = await fetch("/api/delete-account", {
        method: "POST",
        headers,
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          reason: reason.trim(),
          confirm: confirmText.trim().toUpperCase(),
        }),
      });

      const payload = await res.json().catch(() => ({}));
      if (!res.ok || !payload.success) {
        setStatus("error");
        setErrorMsg(
          payload.error ||
            "Could not process your request automatically. Please email support@tradifive.in from your registered address."
        );
        return;
      }

      if (payload.erasedImmediately) {
        await supabase.auth.signOut().catch(() => {});
      }
      setStatus("success");
    } catch (err: any) {
      console.error("Account deletion request error:", err);
      setStatus("error");
      setErrorMsg(
        err?.message ||
          "Network error submitting deletion request. Please email support@tradifive.in."
      );
    }
  };

  return (
    <LegalLayout
      activeTab="delete"
      title="Account & Data Deletion"
      lastUpdated="Data Safety & Erasure Portal"
    >
      <div className="space-y-6">
        <div className="rounded-[20px_10px_20px_10px] bg-amber-50 border border-amber-200/90 p-5 flex items-start gap-4">
          <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h3 className="text-[14px] font-bold text-amber-950">
              Permanent Account &amp; Data Erasure
            </h3>
            <p className="text-[12.5px] text-amber-900/80 leading-relaxed">
              In compliance with Google Play Data Safety guidelines and privacy laws, TradiFive users can request full erasure of their profile, synced trade logs, and account history directly from this portal.
            </p>
          </div>
        </div>

        {status === "success" ? (
          <div className="rounded-[24px_12px_24px_12px] bg-emerald-50 border border-emerald-200 p-7 text-center space-y-3">
            <div className="w-12 h-12 rounded-full bg-white border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto shadow-2xs">
              <CheckCircle2 className="w-6 h-6" />
            </div>
            <h3 className="text-lg font-bold text-slate-950">Deletion Request Received</h3>
            <p className="text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
              Your permanent account erasure request for{" "}
              <strong className="text-emerald-700">{email}</strong> has been logged. Our compliance desk will process and purge your records within 48 to 72 hours.
            </p>
            <p className="text-xs text-slate-500">
              A confirmation message will be sent to your registered email address.
            </p>
          </div>
        ) : (
          <form
            onSubmit={handleSubmit}
            className="rounded-[24px_12px_24px_12px] bg-white border border-slate-200/90 p-6 sm:p-7 space-y-5 shadow-[0_14px_34px_-18px_rgba(15,23,42,0.08)]"
          >
            <h3 className="text-[16px] font-bold text-slate-950 flex items-center gap-2">
              <Trash2 className="w-4 h-4 text-rose-600" />
              <span>Account Deletion Request Form</span>
            </h3>

            {errorMsg && (
              <div className="rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-medium p-3">
                {errorMsg}
              </div>
            )}

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500 mb-1.5">
                Registered Email Address *
              </label>
              <input
                type="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@domain.com"
                className="w-full rounded-xl bg-[#F8FAFC] border border-slate-200 px-4 py-3 text-[14px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#2563EB] transition-colors"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500 mb-1.5">
                Reason for Leaving (Optional)
              </label>
              <textarea
                rows={3}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Share optional feedback..."
                className="w-full rounded-xl bg-[#F8FAFC] border border-slate-200 px-4 py-3 text-[14px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#2563EB] transition-colors resize-none"
              />
            </div>

            <div>
              <label className="block text-[11px] font-bold uppercase tracking-[0.14em] text-rose-600 mb-1.5">
                Type &quot;DELETE&quot; to Confirm *
              </label>
              <input
                type="text"
                required
                value={confirmText}
                onChange={(e) => setConfirmText(e.target.value)}
                placeholder="DELETE"
                className="w-full rounded-xl bg-[#F8FAFC] border border-slate-200 px-4 py-3 text-[14px] font-mono text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-rose-500 transition-colors"
              />
            </div>

            <button
              type="submit"
              disabled={status === "submitting"}
              className="w-full h-12 rounded-full bg-rose-600 hover:bg-rose-700 disabled:opacity-50 text-white font-bold text-[14px] shadow-[0_10px_24px_-8px_rgba(225,29,72,0.45)] transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              {status === "submitting" ? "Submitting Request..." : "Permanently Delete My Account"}
            </button>
          </form>
        )}

        <div className="border-t border-slate-200/80 pt-6 space-y-2.5 text-[13px] text-slate-600">
          <h4 className="font-bold text-slate-900 text-xs uppercase tracking-wider">
            What data is erased?
          </h4>
          <ul className="list-disc list-inside space-y-1.5 pl-1">
            <li>User profile, login credentials, and personal contact info.</li>
            <li>Connected MT5 / broker account associations and read-only tokens.</li>
            <li>Trading journal logs, community posts, comments, and direct messages.</li>
            <li>Subscription entitlement records and cached session metrics.</li>
          </ul>
          <p className="pt-2 text-xs text-slate-500">
            Questions? Contact{" "}
            <a href="mailto:support@tradifive.in" className="text-[#2563EB] font-semibold hover:underline">
              support@tradifive.in
            </a>
            .
          </p>
        </div>
      </div>
    </LegalLayout>
  );
}
