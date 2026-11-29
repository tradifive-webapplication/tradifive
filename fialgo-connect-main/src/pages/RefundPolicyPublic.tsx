import React, { useEffect } from "react";
import LegalLayout from "@/components/LegalLayout";

export default function RefundPolicyPublic() {
  useEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <LegalLayout
      activeTab="refund"
      title="Refund & Cancellation Policy"
      lastUpdated="Last Updated: November 2026"
    >
      <div className="space-y-4">
        <p className="text-[15.5px] leading-relaxed text-slate-800 font-medium">
          At TradiFive, we strive to deliver dependable analytics, AI coaching, and risk discipline software. Because workspace access provisions digital tools and live infrastructure immediately upon checkout, we maintain clear refund guidelines below.
        </p>
        <div className="rounded-2xl bg-rose-50 border border-rose-200/90 px-5 py-4 text-rose-800 font-bold text-xs tracking-wider text-center uppercase">
          Please review this policy prior to starting a paid subscription.
        </div>
      </div>

      {/* Section 1 */}
      <div className="border-t border-slate-200/80 pt-8 space-y-4">
        <span className="font-mono text-[10.5px] font-bold text-[#2563EB] block tracking-widest uppercase">
          Section 01
        </span>
        <h2 className="text-xl md:text-2xl font-bold text-slate-950 tracking-tight">
          Subscription Cancellations
        </h2>

        <div className="rounded-r-xl bg-[#EFF6FF] border-l-2 border-[#2563EB] px-4 py-3 text-[13px] text-slate-700 leading-relaxed">
          <strong>Summary:</strong> You may cancel anytime inside Workspace Settings to return immediately to the Free tier with zero future charges, or submit a refund request to Billing Support.
        </div>

        <ul className="space-y-2.5 pl-1 text-[13.5px] text-slate-600">
          <li className="flex items-start gap-2.5">
            <span className="text-[#2563EB] font-mono font-bold">—</span>
            <span>Canceling immediately stops any future billing cycles and reverts the workspace to the Free tier.</span>
          </li>
          <li className="flex items-start gap-2.5">
            <span className="text-[#2563EB] font-mono font-bold">—</span>
            <span>Eligible refund requests (such as accidental or duplicate charges) can be submitted directly from Settings -&gt; Subscription and are reviewed within 24–48 hours.</span>
          </li>
        </ul>
      </div>

      {/* Section 2 */}
      <div className="border-t border-slate-200/80 pt-8 space-y-4">
        <span className="font-mono text-[10.5px] font-bold text-[#2563EB] block tracking-widest uppercase">
          Section 02
        </span>
        <h2 className="text-xl md:text-2xl font-bold text-slate-950 tracking-tight">
          Billing Errors &amp; Duplicate Charges
        </h2>

        <div className="rounded-r-xl bg-[#EFF6FF] border-l-2 border-[#2563EB] px-4 py-3 text-[13px] text-slate-700 leading-relaxed">
          <strong>Summary:</strong> Verified duplicate billings or charges occurring after a completed cancellation will be refunded in full within 14 days of reporting.
        </div>

        <p className="text-sm text-slate-600 leading-relaxed">
          If you observe an unexpected duplicate charge or renewal error, email{" "}
          <a href="mailto:support@tradifive.in" className="text-[#2563EB] font-semibold hover:underline">
            support@tradifive.in
          </a>{" "}
          with your receipt reference before filing a bank dispute so our billing desk can resolve it rapidly.
        </p>
      </div>
    </LegalLayout>
  );
}
