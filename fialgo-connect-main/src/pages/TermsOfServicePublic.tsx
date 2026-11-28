import React, { useEffect } from "react";
import LegalLayout from "@/components/LegalLayout";

export default function TermsOfServicePublic() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <LegalLayout
      activeTab="terms"
      title="Terms of Service"
      lastUpdated="Last Updated: November 2026"
    >
      <div className="space-y-4">
        <p className="text-[15.5px] leading-relaxed text-slate-800 font-medium">
          Welcome to TradiFive. These Terms of Service (&quot;Terms&quot;) form a binding agreement between you and TradiFive Technologies (&quot;Company&quot;, &quot;we&quot;, &quot;us&quot;, or &quot;our&quot;) governing access to and use of our web, desktop, and mobile workspace applications.
        </p>
        <p className="text-[14.5px] leading-relaxed text-slate-600">
          By creating an account or accessing our Services, you agree to these Terms. If you do not agree, please discontinue use of the platform.
        </p>
      </div>

      {/* Section 0 */}
      <div className="border-t border-slate-200/80 pt-8 space-y-4">
        <span className="font-mono text-[10.5px] font-bold text-[#2563EB] block tracking-widest uppercase">
          Section 01
        </span>
        <h2 className="text-xl md:text-2xl font-bold text-slate-950 tracking-tight">
          Software Provider &amp; Non-Custodial Model
        </h2>

        <div className="rounded-r-xl bg-[#EFF6FF] border-l-2 border-[#2563EB] px-4 py-3 text-[13px] text-slate-700 leading-relaxed">
          <strong>Summary:</strong> TradiFive is a trading analytics and discipline software platform — not a brokerage, financial advisor, or custodian of client funds.
        </div>

        <ul className="space-y-2.5 pl-1 text-[13.5px] text-slate-600">
          <li className="flex items-start gap-2.5">
            <span className="text-[#2563EB] font-mono font-bold">—</span>
            <span>
              <strong className="text-slate-900">Zero Fund Custody:</strong> TradiFive never accepts client deposits, holds trading capital, or executes brokerage clearing. Connected accounts remain solely with your chosen regulated broker.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#2563EB] font-mono font-bold">—</span>
            <span>
              <strong className="text-slate-900">Educational &amp; Analytical Only:</strong> Journal metrics, Risk Guard insights, and AI Coach debriefs are informational tools and do not constitute personalized investment advice.
            </span>
          </li>
        </ul>
      </div>

      {/* Section 2 */}
      <div className="border-t border-slate-200/80 pt-8 space-y-4">
        <span className="font-mono text-[10.5px] font-bold text-[#2563EB] block tracking-widest uppercase">
          Section 02
        </span>
        <h2 className="text-xl md:text-2xl font-bold text-slate-950 tracking-tight">
          Broker Connectivity &amp; User Authority
        </h2>

        <div className="rounded-r-xl bg-[#EFF6FF] border-l-2 border-[#2563EB] px-4 py-3 text-[13px] text-slate-700 leading-relaxed">
          <strong>Summary:</strong> Linking an account authorizes TradiFive to sync execution telemetry and run user-configured Risk Guard rules for accounts you lawfully own or manage.
        </div>

        <ul className="space-y-2.5 pl-1 text-[13.5px] text-slate-600">
          <li className="flex items-start gap-2.5">
            <span className="text-[#2563EB] font-mono font-bold">—</span>
            <span>You confirm you hold lawful authority over every connected trading account.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#2563EB] font-mono font-bold">—</span>
            <span>All risk rules, drawdown limits, and position sizing parameters are configured directly by you inside your workspace.</span>
          </li>
        </ul>
      </div>

      {/* Section 3 */}
      <div className="border-t border-slate-200/80 pt-8 space-y-4">
        <span className="font-mono text-[10.5px] font-bold text-[#2563EB] block tracking-widest uppercase">
          Section 03
        </span>
        <h2 className="text-xl md:text-2xl font-bold text-slate-950 tracking-tight">
          Subscriptions &amp; Acceptable Use
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          Paid tiers renew on the selected billing cadence unless cancelled prior to renewal in Workspace Settings. Users must not reverse-engineer, scrape, overload API gateways, or share deceptive/manipulated trading claims.
        </p>
      </div>

      {/* Section 4 */}
      <div className="border-t border-slate-200/80 pt-8 space-y-4">
        <span className="font-mono text-[10.5px] font-bold text-[#2563EB] block tracking-widest uppercase">
          Section 04
        </span>
        <h2 className="text-xl md:text-2xl font-bold text-slate-950 tracking-tight">
          Disclaimers, Liability &amp; Regional Compliance
        </h2>
        <div className="rounded-2xl bg-amber-50 border border-amber-200/90 px-4 py-3.5 text-amber-900 font-semibold text-xs leading-relaxed">
          Services are provided &quot;as is&quot; and &quot;as available.&quot; TradiFive is not registered with SEBI, RBI, CFTC, or FCA as an investment advisor or broker. Users remain solely responsible for verifying compliance with local financial and tax regulations.
        </div>
      </div>
    </LegalLayout>
  );
}
