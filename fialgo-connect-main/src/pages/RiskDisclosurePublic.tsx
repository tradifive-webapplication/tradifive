import React, { useEffect } from "react";
import LegalLayout from "@/components/LegalLayout";

export default function RiskDisclosurePublic() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <LegalLayout
      activeTab="risk"
      title="Risk Disclosure"
      lastUpdated="Last Updated: November 2026"
    >
      <div className="space-y-4">
        <p className="text-[15.5px] leading-relaxed text-slate-800 font-medium">
          Trading foreign exchange, futures, indices, commodities, options, and leveraged derivatives carries a substantial level of risk and may not be suitable for every investor.
        </p>
        <div className="rounded-2xl bg-amber-50 border border-amber-200/90 px-5 py-4 text-amber-900 font-bold text-xs tracking-wider text-center uppercase">
          You could sustain a loss of some or all of your initial capital. Never trade with money you cannot afford to lose.
        </div>
      </div>

      {/* Section 1 */}
      <div className="border-t border-slate-200/80 pt-8 space-y-4">
        <span className="font-mono text-[10.5px] font-bold text-[#2563EB] block tracking-widest uppercase">
          Section 01
        </span>
        <h2 className="text-xl md:text-2xl font-bold text-slate-950 tracking-tight">
          Educational &amp; Analytical Purposes Only
        </h2>

        <div className="rounded-r-xl bg-[#EFF6FF] border-l-2 border-[#2563EB] px-4 py-3 text-[13px] text-slate-700 leading-relaxed">
          <strong>Summary:</strong> TradiFive is a discipline and analytics software suite, not a financial advisor. AI Coach commentary and metrics are informational only.
        </div>

        <ul className="space-y-2.5 pl-1 text-[13.5px] text-slate-600">
          <li className="flex items-start gap-2.5">
            <span className="text-[#2563EB] font-mono font-bold">—</span>
            <span>We do not provide personalized financial, legal, or tax advice.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#2563EB] font-mono font-bold">—</span>
            <span>No post, setup card, or AI debrief constitutes an offer or solicitation to buy or sell any financial instrument.</span>
          </li>
        </ul>
      </div>

      {/* Section 2 */}
      <div className="border-t border-slate-200/80 pt-8 space-y-4">
        <span className="font-mono text-[10.5px] font-bold text-[#2563EB] block tracking-widest uppercase">
          Section 02
        </span>
        <h2 className="text-xl md:text-2xl font-bold text-slate-950 tracking-tight">
          Past Performance &amp; Latency Notice
        </h2>

        <div className="rounded-r-xl bg-[#EFF6FF] border-l-2 border-[#2563EB] px-4 py-3 text-[13px] text-slate-700 leading-relaxed">
          <strong>Summary:</strong> Historical win rates or simulated metrics do not guarantee future profits. Connectivity disruptions or broker API downtime can affect monitoring.
        </div>

        <p className="text-sm text-slate-600 leading-relaxed">
          Past performance of any strategy or disciplined routine does not guarantee future results. Internet connectivity, third-party broker API outages, and market slippage can affect live trade execution and automated alerts; you remain 100% responsible for managing active positions and risk directly with your broker.
        </p>
      </div>
    </LegalLayout>
  );
}
