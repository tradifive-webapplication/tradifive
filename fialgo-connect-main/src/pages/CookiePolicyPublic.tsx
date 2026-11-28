import React, { useEffect } from "react";
import LegalLayout from "@/components/LegalLayout";

export default function CookiePolicyPublic() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <LegalLayout
      activeTab="cookie"
      title="Cookie Policy"
      lastUpdated="Last Updated: November 2026"
    >
      <div className="space-y-4">
        <p className="text-[15.5px] leading-relaxed text-slate-800 font-medium">
          This Cookie Policy explains how TradiFive uses essential cookies and browser storage across tradifive.in and companion applications.
        </p>
      </div>

      <div className="border-t border-slate-200/80 pt-8 space-y-4">
        <span className="font-mono text-[10.5px] font-bold text-[#2563EB] block tracking-widest uppercase">
          Section 01
        </span>
        <h2 className="text-xl md:text-2xl font-bold text-slate-950 tracking-tight">
          Types of Cookies Used
        </h2>

        <div className="rounded-r-xl bg-[#EFF6FF] border-l-2 border-[#2563EB] px-4 py-3 text-[13px] text-slate-700 leading-relaxed">
          <strong>Summary:</strong> Cookies keep you authenticated safely, store workspace preferences, and protect connected sessions against unauthorized access.
        </div>

        <div className="grid grid-cols-1 gap-3 mt-4">
          {[
            {
              title: "Strictly Necessary Session Tokens",
              desc: "Required to keep your signed-in workspace session active and secure checkout state.",
            },
            {
              title: "Performance & Latency Caching",
              desc: "Caches non-sensitive UI states so dashboard analytics and Risk Guard meters render instantaneously.",
            },
            {
              title: "Security Protection",
              desc: "Guards API routes and cross-origin authentication callbacks from automated abuse.",
            },
          ].map((c) => (
            <div
              key={c.title}
              className="rounded-[20px_10px_20px_10px] bg-white border border-slate-200/90 p-4 shadow-2xs"
            >
              <h3 className="text-xs font-mono font-bold text-[#2563EB] uppercase tracking-wider mb-1">
                {c.title}
              </h3>
              <p className="text-[13px] text-slate-600 leading-relaxed">{c.desc}</p>
            </div>
          ))}
        </div>
      </div>

      <div className="border-t border-slate-200/80 pt-8 space-y-3">
        <span className="font-mono text-[10.5px] font-bold text-[#2563EB] block tracking-widest uppercase">
          Section 02
        </span>
        <h2 className="text-xl md:text-2xl font-bold text-slate-950 tracking-tight">
          Managing Cookies
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          You can inspect, block, or clear cookies anytime in your browser privacy settings. Disabling essential session cookies may prevent authenticated login to your TradiFive workspace.
        </p>
      </div>
    </LegalLayout>
  );
}
