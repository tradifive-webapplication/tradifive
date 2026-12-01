import React, { useState } from "react";
import {
  CheckCircle2,
  Copy,
  Check,
  FileDown,
  Loader2,
  ShieldCheck,
  Sparkles,
  Calendar,
  CreditCard,
  ArrowRight,
} from "lucide-react";
import { toast } from "sonner";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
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
    receipt.billingInterval === "annually" ? "Annual Subscription" : "Monthly Subscription";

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
    ? "Verified Today"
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

  const subscriberLabel =
    customer?.name?.trim() ||
    (customer?.username ? `@${customer.username}` : null) ||
    customer?.email ||
    "TradiFive Member";

  const entitlements = isElite
    ? [
        `${creditsPerDay} AI Coach credits/day`,
        "Up to 3 Live MT5 accounts",
        "Strategy Kill-Switch & News Lock",
        "WhatsApp, Telegram & VIP Channels",
      ]
    : [
        `${creditsPerDay} AI Coach credits/day`,
        "1 Live MT5 broker sync",
        "Revenge-Trade Shield & Cooldown",
        "PDF Exports & Unlimited Posts",
      ];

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
        paymentMethod: "Razorpay Secure Checkout",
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
      <DialogContent className="sm:max-w-[520px] p-0 overflow-hidden bg-white dark:bg-[#141418] border border-slate-200/80 dark:border-white/10 rounded-[24px] shadow-2xl">
        {/* Top Architectural Verification Header */}
        <div className="relative bg-[#0B0F19] text-white px-6 pt-6 pb-5 border-b border-white/10">
          <div className="flex items-center justify-between gap-3 mb-4 pr-7">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-white text-[#0B0F19] font-black text-xs flex items-center justify-center tracking-tight">
                T5
              </div>
              <div>
                <div className="text-[11px] font-bold tracking-wider uppercase text-slate-300">
                  TradiFive Billing
                </div>
                <div className="text-[11px] text-slate-400">{formattedIssued}</div>
              </div>
            </div>
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-[10.5px] font-bold uppercase tracking-wider">
              <ShieldCheck size={12} />
              Paid · Verified
            </span>
          </div>

          <div className="flex items-end justify-between gap-4">
            <div className="min-w-0">
              <DialogTitle className="text-[21px] font-bold tracking-tight text-white leading-tight">
                {planName} Activated
              </DialogTitle>
              <DialogDescription className="text-slate-300/85 text-xs leading-relaxed mt-1">
                Razorpay payment settled &amp; entitlements unlocked immediately.
              </DialogDescription>
            </div>
            {amountDisplay && (
              <div className="text-right shrink-0">
                <div className="text-[10px] uppercase tracking-wider text-slate-400 font-semibold">
                  Total Paid
                </div>
                <div className="text-2xl font-extrabold text-white tabular-nums tracking-tight">
                  {amountDisplay}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Receipt Body */}
        <div className="p-6 space-y-4">
          {/* Structured Transaction Ledger */}
          <div className="rounded-2xl border border-slate-200/80 dark:border-white/10 bg-slate-50/75 dark:bg-white/[0.03] divide-y divide-slate-200/70 dark:divide-white/[0.07]">
            <div className="grid grid-cols-2 gap-3 p-3.5 text-xs">
              <div>
                <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                  Billed To
                </div>
                <div className="font-semibold text-slate-900 dark:text-white mt-0.5 truncate">
                  {subscriberLabel}
                </div>
                {customer?.email && subscriberLabel !== customer.email && (
                  <div className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                    {customer.email}
                  </div>
                )}
              </div>
              <div className="text-right">
                <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                  Subscription Tier
                </div>
                <div className="font-semibold text-slate-900 dark:text-white mt-0.5">
                  {planName}
                </div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  {billingCycleLabel}
                </div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 p-3.5 text-xs">
              <div className="flex items-start gap-2">
                <CreditCard size={14} className="text-slate-400 mt-0.5 shrink-0" />
                <div>
                  <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                    Gateway
                  </div>
                  <div className="font-medium text-slate-800 dark:text-slate-200 mt-0.5">
                    Razorpay Checkout
                  </div>
                </div>
              </div>
              <div className="flex items-start justify-end gap-2 text-right">
                <div>
                  <div className="text-[10.5px] font-semibold uppercase tracking-wider text-slate-400">
                    Next Renewal
                  </div>
                  <div className="font-semibold text-slate-900 dark:text-white mt-0.5 tabular-nums">
                    {formattedRenewal}
                  </div>
                </div>
                <Calendar size={14} className="text-slate-400 mt-0.5 shrink-0" />
              </div>
            </div>

            {(receipt.paymentId || receipt.orderId) && (
              <div className="p-3.5 space-y-2 text-xs">
                {receipt.paymentId && (
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">Payment ID</span>
                    <button
                      type="button"
                      onClick={() => handleCopy(receipt.paymentId!, "payment")}
                      className="inline-flex items-center gap-1.5 font-mono text-[11px] font-semibold text-slate-800 dark:text-slate-200 hover:text-slate-950 dark:hover:text-white cursor-pointer"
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
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-500 dark:text-slate-400">Order Reference</span>
                    <button
                      type="button"
                      onClick={() => handleCopy(receipt.orderId!, "order")}
                      className="inline-flex items-center gap-1.5 font-mono text-[11px] text-slate-600 dark:text-slate-300 hover:text-slate-950 dark:hover:text-white cursor-pointer"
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
            )}
          </div>

          {/* Unlocked Entitlements */}
          <div>
            <div className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 mb-2">
              <Sparkles size={12} className="text-emerald-500" />
              Unlocked on your account
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {entitlements.map((item) => (
                <div
                  key={item}
                  className="flex items-center gap-2 px-3 py-2 rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/70 dark:border-white/[0.07] text-[11.5px] font-medium text-slate-700 dark:text-slate-200"
                >
                  <CheckCircle2 size={13.5} className="text-emerald-500 shrink-0" />
                  <span className="truncate">{item}</span>
                </div>
              ))}
            </div>
          </div>

          {/* Dual Actions: Download PDF Invoice + Continue */}
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center gap-2.5 pt-2">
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
              className="sm:flex-1 h-10 px-4 rounded-xl bg-slate-900 dark:bg-white text-white dark:text-slate-900 font-bold text-xs inline-flex items-center justify-center gap-1.5 cursor-pointer hover:opacity-90 transition-opacity"
            >
              Continue to TradiFive
              <ArrowRight size={14} />
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
};
