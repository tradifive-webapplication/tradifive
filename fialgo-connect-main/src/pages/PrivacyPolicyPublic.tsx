import React, { useEffect } from "react";
import LegalLayout from "@/components/LegalLayout";

export default function PrivacyPolicyPublic() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <LegalLayout
      activeTab="privacy"
      title="Privacy Policy"
      lastUpdated="Last Updated: November 2026"
    >
      <div className="space-y-4">
        <p className="text-[15.5px] leading-relaxed text-slate-800 font-medium">
          Your privacy is critically important to us. TradiFive Technologies (&quot;we&quot;, &quot;our&quot;, or &quot;us&quot;) is committed to protecting your personal information and your right to privacy.
        </p>
        <p className="text-[14.5px] leading-relaxed text-slate-600">
          Because TradiFive operates strictly as a technology and software analytics provider rather than a broker-dealer or custodian, we collect only what is strictly necessary to operate automated trade journaling, Risk Guard rules, and workspace security.
        </p>
      </div>

      {/* Section 1 */}
      <div className="border-t border-slate-200/80 pt-8 space-y-4">
        <span className="font-mono text-[10.5px] font-bold text-[#2563EB] block tracking-widest uppercase">
          Section 01
        </span>
        <h2 className="text-xl md:text-2xl font-bold text-slate-950 tracking-tight">
          Information We Collect
        </h2>

        <div className="rounded-r-xl bg-[#EFF6FF] border-l-2 border-[#2563EB] px-4 py-3 text-[13px] text-slate-700 leading-relaxed">
          <strong>Summary:</strong> We collect account basics, subscription tokens via our payment processor, and broker API sync telemetry required to populate your analytics workspace.
        </div>

        <h3 className="text-[12px] font-mono font-bold text-slate-700 uppercase tracking-wider mt-4">
          Personal Information You Provide
        </h3>
        <ul className="space-y-2.5 pl-1 text-[13.5px] text-slate-600">
          <li className="flex items-start gap-2.5">
            <span className="text-[#2563EB] font-mono font-bold">—</span>
            <span>
              <strong className="text-slate-900">Account Data:</strong> Names, email addresses, usernames, and support messages submitted when creating or maintaining a TradiFive profile.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#2563EB] font-mono font-bold">—</span>
            <span>
              <strong className="text-slate-900">Subscription &amp; Billing Data:</strong> Subscription billing is handled via encrypted payment processors. TradiFive never stores raw credit card credentials on application servers.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#2563EB] font-mono font-bold">—</span>
            <span>
              <strong className="text-slate-900">Broker Integration Credentials:</strong> Encrypted API tokens and investor credentials needed to sync historical fills and enforce configured Risk Guard boundaries.
            </span>
          </li>
        </ul>

        <h3 className="text-[12px] font-mono font-bold text-slate-700 uppercase tracking-wider mt-5">
          Automatically Collected Telemetry
        </h3>
        <ul className="space-y-2.5 pl-1 text-[13.5px] text-slate-600">
          <li className="flex items-start gap-2.5">
            <span className="text-[#2563EB] font-mono font-bold">—</span>
            <span>
              <strong className="text-slate-900">Trading &amp; Diagnostic Metrics:</strong> Trade fill timestamps, R-multiples, drawdown series, and standard device/session telemetry to maintain reliability.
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
          How We Use Your Information
        </h2>

        <div className="rounded-r-xl bg-[#EFF6FF] border-l-2 border-[#2563EB] px-4 py-3 text-[13px] text-slate-700 leading-relaxed">
          <strong>Summary:</strong> Data is used strictly to compute your journal metrics, run Risk Guard protection, power private AI Coach reviews, and prevent platform abuse.
        </div>

        <ul className="space-y-2.5 pl-1 text-[13.5px] text-slate-600">
          <li className="flex items-start gap-2.5">
            <span className="text-[#2563EB] font-mono font-bold">—</span>
            <span>
              <strong className="text-slate-900">Dashboard &amp; Journal Rendering:</strong> Populating equity curves, win-rate breakdowns, and session statistics.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#2563EB] font-mono font-bold">—</span>
            <span>
              <strong className="text-slate-900">Private AI Coaching:</strong> Generating session debriefs tailored strictly to your own workspace trade log.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#2563EB] font-mono font-bold">—</span>
            <span>
              <strong className="text-slate-900">Security &amp; Integrity:</strong> Protecting accounts against unauthorized access, duplicate abuse, or automated scraping.
            </span>
          </li>
        </ul>
      </div>

      {/* Section 3 */}
      <div className="border-t border-slate-200/80 pt-8 space-y-4">
        <span className="font-mono text-[10.5px] font-bold text-[#2563EB] block tracking-widest uppercase">
          Section 03
        </span>
        <h2 className="text-xl md:text-2xl font-bold text-slate-950 tracking-tight">
          Information Sharing Policies
        </h2>

        <div className="rounded-r-xl bg-[#EFF6FF] border-l-2 border-[#2563EB] px-4 py-3 text-[13px] text-slate-700 leading-relaxed">
          <strong>Summary:</strong> We never sell your personal or trading data. Access is limited to essential infrastructure subprocessors bound by security obligations.
        </div>

        <div className="rounded-2xl bg-emerald-50 border border-emerald-200/90 px-4 py-3.5 text-emerald-800 font-bold text-xs tracking-wider text-center uppercase">
          Commercial resale or monetization of private trading data is strictly prohibited.
        </div>
      </div>

      {/* Section 4 */}
      <div className="border-t border-slate-200/80 pt-8 space-y-4">
        <span className="font-mono text-[10.5px] font-bold text-[#2563EB] block tracking-widest uppercase">
          Section 04
        </span>
        <h2 className="text-xl md:text-2xl font-bold text-slate-950 tracking-tight">
          Data Security &amp; Erasure Rights
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          Credentials and integration tokens are encrypted at rest and isolated per workspace. Under the Digital Personal Data Protection Act 2023 (India), GDPR, CCPA, and regional privacy frameworks, you may request permanent erasure of your profile and ledger records anytime via{" "}
          <a href="/delete-account" className="text-[#2563EB] font-semibold hover:underline">
            Account Deletion
          </a>
          .
        </p>
      </div>

      {/* Section 5 - OAuth */}
      <div className="border-t border-slate-200/80 pt-8 space-y-4">
        <span className="font-mono text-[10.5px] font-bold text-[#2563EB] block tracking-widest uppercase">
          Section 05
        </span>
        <h2 className="text-xl md:text-2xl font-bold text-slate-950 tracking-tight">
          Google OAuth 2.0 User Data Compliance
        </h2>
        <p className="text-sm text-slate-600 leading-relaxed">
          When authenticating with Google (&quot;Sign in with Google&quot;), TradiFive accesses only your verified email address, display name, and avatar strictly for authentication and session security, adhering to the{" "}
          <a
            href="https://developers.google.com/terms/api-services-user-data-policy"
            target="_blank"
            rel="noopener noreferrer"
            className="text-[#2563EB] font-semibold hover:underline"
          >
            Google API Services User Data Policy
          </a>
          , including Limited Use requirements.
        </p>
      </div>

      {/* Section 6 */}
      <div className="border-t border-slate-200/80 pt-8 space-y-4">
        <span className="font-mono text-[10.5px] font-bold text-[#2563EB] block tracking-widest uppercase">
          Section 06
        </span>
        <h2 className="text-xl md:text-2xl font-bold text-slate-950 tracking-tight">
          Privacy Contact
        </h2>
        <div className="rounded-[20px_10px_20px_10px] bg-white border border-slate-200/90 p-5 text-sm space-y-1.5 text-slate-700 shadow-2xs">
          <p>
            <strong className="text-slate-950">Entity:</strong> TradiFive Technologies
          </p>
          <p>
            <strong className="text-slate-950">Support Email:</strong>{" "}
            <a href="mailto:support@tradifive.in" className="text-[#2563EB] font-semibold hover:underline">
              support@tradifive.in
            </a>
          </p>
          <p>
            <strong className="text-slate-950">Website:</strong>{" "}
            <a href="https://www.tradifive.in" className="text-[#2563EB] font-semibold hover:underline">
              https://www.tradifive.in
            </a>
          </p>
        </div>
      </div>
    </LegalLayout>
  );
}
