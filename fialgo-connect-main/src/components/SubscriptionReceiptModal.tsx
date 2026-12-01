import React, { useState } from "react";
import { Check, Copy, FileDown, Loader2 } from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { getPlanIncludedFeatures } from "@/lib/planFeatures";
import { downloadBillingInvoicePdf } from "@/utils/billingInvoicePdf";

export interface SubscriptionReceiptInfo {
  plan: "pro" | "elite";
  amountInr?: number;
  paymentId?: string;
  orderId?: string;
  creditsMax?: number;
  nextBillingAt?: string;
  billingInterval?: "monthly" | "annually";
  couponCode?: string | null;
  discountPercent?: number | null;
  createdAt?: string;
}

interface SubscriptionReceiptModalProps {
  receipt: SubscriptionReceiptInfo | null;
  onClose: () => void;
  customer?: {
    name?: string | null;
    username?: string | null;
    email?: string | null;
    userId?: string | null;
  };
}

export const SubscriptionReceiptModal: React.FC<SubscriptionReceiptModalProps> = ({
  receipt,
  onClose,
  customer,
}) => {
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [copiedKey, setCopiedKey] = useState<"payment" | "order" | null>(null);

  if (!receipt) return null;

  const isElite = receipt.plan === "elite";
  const planName = isElite ? "Elite Plan" : "Pro Plan";
  const creditsPerDay = receipt.creditsMax || (isElite ? 150 : 50);
  const billingCycleLabel =
    receipt.billingInterval === "annually" ? "Annual" : "Monthly";

  const issuedAt = receipt.createdAt ? new Date(receipt.createdAt) : new Date();
  const nextRenewalDate = receipt.nextBillingAt
    ? new Date(receipt.nextBillingAt)
    : (() => {
        const d = new Date(issuedAt);
        if (receipt.billingInterval === "annually") d.setFullYear(d.getFullYear() + 1);
        else d.setMonth(d.getMonth() + 1);
        return d;
      })();

  const formattedIssued = Number.isNaN(issuedAt.getTime())
    ? "Today"
    : issuedAt.toLocaleString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        hour12: true,
      });

  const formattedRenewal = Number.isNaN(nextRenewalDate.getTime())
    ? "Active"
    : nextRenewalDate.toLocaleDateString("en-IN", {
        day: "2-digit",
        month: "short",
        year: "numeric",
      });

  const amountDisplay =
    typeof receipt.amountInr === "number" && Number.isFinite(receipt.amountInr)
      ? `₹${receipt.amountInr.toLocaleString("en-IN", {
          minimumFractionDigits: receipt.amountInr % 1 === 0 ? 0 : 2,
          maximumFractionDigits: 2,
        })}`
      : null;

  const subscriberName =
    customer?.name?.trim() ||
    (customer?.username ? `@${customer.username}` : null) ||
    customer?.email ||
    "TradiFive Member";

  const planFeatures = getPlanIncludedFeatures(receipt.plan);

  const handleCopy = async (value: string, type: "payment" | "order") => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(type);
      toast.success(type === "payment" ? "Payment ID copied" : "Order ID copied");
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      toast.error("Could not copy to clipboard");
    }
  };

  const handleDownloadPdf = async () => {
    setIsDownloadingPdf(true);
    try {
      const { invoiceNumber } = await downloadBillingInvoicePdf({
        invoiceId: receipt.paymentId || receipt.orderId || `${receipt.plan}-${Date.now()}`,
        plan: receipt.plan,
        status: "paid",
        amountInr: typeof receipt.amountInr === "number" ? receipt.amountInr : 0,
        currency: "INR",
        billingInterval: receipt.billingInterval || "monthly",
        createdAt: issuedAt,
        nextBillingAt: nextRenewalDate,
        paymentId: receipt.paymentId || null,
        orderId: receipt.orderId || null,
        paymentMethod: "Razorpay Checkout",
        couponCode: receipt.couponCode || null,
        discountPercent: receipt.discountPercent || null,
        customerName: customer?.name || null,
        customerUsername: customer?.username || null,
        customerEmail: customer?.email || null,
        customerUserId: customer?.userId || null,
        creditsPerDay,
      });
      toast.success(`Invoice ${invoiceNumber} downloaded (PDF)`);
    } catch (err: any) {
      console.error("Failed to generate PDF receipt:", err);
      toast.error(err?.message || "Failed to generate PDF invoice");
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  return (
    <Dialog open={Boolean(receipt)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="sm:max-w-[520px] p-6 bg-white dark:bg-[#161618] border border-slate-200/80 dark:border-white/10 rounded-[22px] shadow-xl">
        {/* Official TradiFive Logo Bar */}
        <div className="flex items-center justify-between gap-3 pr-7 pb-4 border-b border-slate-100 dark:border-white/10">
          <div className="flex items-center gap-2">
            <img
              src="/tf-logo.png"
              alt="TradiFive"
              className="w-6 h-6 object-contain shrink-0"
            />
            <img
              src="/Tradifive_logo1.png"
              alt="TradiFive"
              className="h-4 w-auto object-contain dark:hidden"
            />
            <img
              src="/Dark mode logo with white.png"
              alt="TradiFive"
              className="hidden dark:block h-4 w-auto object-contain"
            />
          </div>
          <span className="text-xs font-medium text-slate-400 dark:text-neutral-500 tabular-nums">
            {formattedIssued}
          </span>
        </div>

        {/* Confirmation Header + Price */}
        <div className="flex items-start justify-between gap-4 pt-1">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <span className="w-5 h-5 rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
                <Check size={12} strokeWidth={2.75} />
              </span>
              <DialogTitle className="text-[18px] font-bold text-slate-900 dark:text-white tracking-tight">
                {planName} active
              </DialogTitle>
            </div>
            <DialogDescription className="text-xs text-slate-500 dark:text-neutral-400 mt-1 leading-relaxed">
              Your payment was verified by Razorpay and your subscription is now active.
            </DialogDescription>
          </div>

          {amountDisplay && (
            <div className="text-right shrink-0">
              <div className="text-xl font-bold text-slate-900 dark:text-white tabular-nums">
                {amountDisplay}
              </div>
              <div className="text-[11px] font-medium text-emerald-600 dark:text-emerald-400">
                Paid · {billingCycleLabel}
              </div>
            </div>
          )}
        </div>

        {/* Clean Hairline Receipt Rows */}
        <div className="rounded-xl border border-slate-200/80 dark:border-white/10 bg-slate-50/60 dark:bg-white/[0.02] px-4 divide-y divide-slate-200/70 dark:divide-white/[0.06] text-xs">
          <div className="flex items-center justify-between gap-3 py-2.5">
            <span className="text-slate-500 dark:text-neutral-400">Account</span>
            <span className="font-medium text-slate-900 dark:text-white text-right truncate">
              {subscriberName}
              {customer?.email && subscriberName !== customer.email ? ` · ${customer.email}` : ""}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3 py-2.5">
            <span className="text-slate-500 dark:text-neutral-400">Plan &amp; billing</span>
            <span className="font-semibold text-slate-900 dark:text-white">
              {planName} · {billingCycleLabel}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3 py-2.5">
            <span className="text-slate-500 dark:text-neutral-400">Payment method</span>
            <span className="font-medium text-slate-800 dark:text-neutral-200">
              Razorpay Checkout
            </span>
          </div>
          <div className="flex items-center justify-between gap-3 py-2.5">
            <span className="text-slate-500 dark:text-neutral-400">Next renewal</span>
            <span className="font-medium text-slate-900 dark:text-white tabular-nums">
              {formattedRenewal}
            </span>
          </div>
          {receipt.paymentId && (
            <div className="flex items-center justify-between gap-3 py-2.5">
              <span className="text-slate-500 dark:text-neutral-400">Payment ID</span>
              <button
                type="button"
                onClick={() => handleCopy(receipt.paymentId!, "payment")}
                className="inline-flex items-center gap-1.5 font-mono text-[11px] font-medium text-slate-800 dark:text-neutral-200 hover:text-slate-950 dark:hover:text-white cursor-pointer"
              >
                {receipt.paymentId}
                {copiedKey === "payment" ? (
                  <Check size={12} className="text-emerald-500" />
                ) : (
                  <Copy size={12} className="text-slate-400" />
                )}
              </button>
            </div>
          )}
          {receipt.orderId && (
            <div className="flex items-center justify-between gap-3 py-2.5">
              <span className="text-slate-500 dark:text-neutral-400">Order ID</span>
              <button
                type="button"
                onClick={() => handleCopy(receipt.orderId!, "order")}
                className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-600 dark:text-neutral-300 hover:text-slate-950 dark:hover:text-white cursor-pointer"
              >
                {receipt.orderId}
                {copiedKey === "order" ? (
                  <Check size={12} className="text-emerald-500" />
                ) : (
                  <Copy size={12} className="text-slate-400" />
                )}
              </button>
            </div>
          )}
        </div>

        {/* Full Pricing Card Features Included in This Plan */}
        <div>
          <div className="flex items-center justify-between gap-2 mb-2">
            <span className="text-xs font-semibold text-slate-900 dark:text-white">
              Included in {planName}
            </span>
            <span className="text-[11px] text-slate-400 dark:text-neutral-500">
              Scroll for all features
            </span>
          </div>
          <div className="max-h-[195px] overflow-y-scroll visible-scrollbar rounded-xl border border-slate-200/80 dark:border-white/10 pl-4 pr-3 py-3 space-y-2.5">
            {planFeatures.map((item, idx) => {
              if (item.type === "header") {
                return (
                  <div
                    key={`hdr-${idx}-${item.text}`}
                    className={`text-[11px] font-semibold text-slate-400 dark:text-neutral-500 ${
                      idx > 0 ? "pt-1.5 border-t border-slate-100 dark:border-white/[0.06]" : ""
                    }`}
                  >
                    {item.text}
                  </div>
                );
              }
              return (
                <div
                  key={`feat-${idx}-${item.text}`}
                  className="flex items-start gap-2 text-xs text-slate-700 dark:text-neutral-200 leading-snug"
                >
                  <Check
                    size={13.5}
                    strokeWidth={2.4}
                    className="text-emerald-600 dark:text-emerald-400 mt-0.5 shrink-0"
                  />
                  <span>{item.text}</span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Actions */}
        <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5 pt-1">
          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={isDownloadingPdf}
            className="sm:flex-1 h-10 px-4 rounded-xl border border-slate-200 dark:border-white/15 bg-white dark:bg-white/[0.04] hover:bg-slate-50 dark:hover:bg-white/[0.08] text-slate-800 dark:text-white font-semibold text-xs inline-flex items-center justify-center gap-2 transition-colors cursor-pointer disabled:opacity-60"
          >
            {isDownloadingPdf ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <FileDown size={14} />
            )}
            {isDownloadingPdf ? "Generating PDF..." : "Download PDF Invoice"}
          </button>
          <button
            type="button"
            onClick={onClose}
            className="sm:flex-1 h-10 px-4 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-semibold text-xs inline-flex items-center justify-center cursor-pointer hover:opacity-90 transition-opacity"
          >
            Done
          </button>
        </div>
      </DialogContent>
    </Dialog>
  );
};
