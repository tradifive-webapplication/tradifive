import React, { useEffect } from "react";
import LegalLayout from "@/components/LegalLayout";

export default function AmlKycPolicyPublic() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <LegalLayout
      activeTab="aml-kyc"
      title="AML & KYC Policy"
      lastUpdated="Last Updated: November 2026"
    >
      <div className="space-y-4">
        <p className="text-[15.5px] leading-relaxed text-slate-800 font-medium">
          TradiFive maintains strict Anti-Money Laundering (AML) and Know Your Customer (KYC) controls for paid creator disbursements, tournament prize awards, and billing compliance.
        </p>
        <p className="text-[14.5px] leading-relaxed text-slate-600">
          TradiFive operates solely as a non-custodial analytics and workspace software provider — all regulated brokerage deposits and trading custody remain directly with your external broker.
        </p>
      </div>

      <div className="border-t border-slate-200/80 pt-8 space-y-4">
        <span className="font-mono text-[10.5px] font-bold text-[#2563EB] block tracking-widest uppercase">
          Section 01
        </span>
        <h2 className="text-xl md:text-2xl font-bold text-slate-950 tracking-tight">
          Identity Verification &amp; Sanctions Screening
        </h2>

        <div className="rounded-r-xl bg-[#EFF6FF] border-l-2 border-[#2563EB] px-4 py-3 text-[13px] text-slate-700 leading-relaxed">
          <strong>Summary:</strong> Before issuing creator payouts or prize rewards, identity checks and matching payout ownership verification are performed via regulated verification partners.
        </div>

        <ul className="space-y-2.5 pl-1 text-[13.5px] text-slate-600">
          <li className="flex items-start gap-2.5">
            <span className="text-[#2563EB] font-mono font-bold">—</span>
            <span>
              <strong className="text-slate-900">Ownership Match:</strong> Billing and payout accounts must match verified account identity details; third-party transfers are prohibited.
            </span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#2563EB] font-mono font-bold">—</span>
            <span>
              <strong className="text-slate-900">Sanctions Compliance:</strong> Registrations are screened against applicable OFAC, UN, EU, and UK restricted jurisdiction sanctions rules.
            </span>
          </li>
        </ul>
      </div>
    </LegalLayout>
  );
}
