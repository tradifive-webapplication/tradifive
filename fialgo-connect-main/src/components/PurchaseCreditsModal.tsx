import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, ArrowRight, Loader2, Check, ShieldCheck } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { initiateRazorpayCheckout } from "@/lib/razorpay";
import { usePlan } from "@/hooks/usePlan";
import { toast } from "sonner";

interface PurchaseCreditsModalProps {
  isOpen: boolean;
  onClose: () => void;
  creditsRemaining: number;
  creditsMax: number;
}

interface CreditPack {
  id: "pack_50" | "pack_200" | "pack_500";
  name: string;
  credits: number;
  priceInr: number;
  priceUsd: string;
  unitRate: string;
  savingsBadge?: string;
  featured?: boolean;
  description: string;
}

const CREDIT_PACKS: CreditPack[] = [
  {
    id: "pack_50",
    name: "Quick Top-Up",
    credits: 50,
    priceInr: 99,
    priceUsd: "$1.20",
    unitRate: "₹1.98 / credit",
    description: "Short session reviews, risk checks, and trade Q&A.",
  },
  {
    id: "pack_200",
    name: "Active Desk",
    credits: 200,
    priceInr: 249,
    priceUsd: "$2.99",
    unitRate: "₹1.25 / credit",
    savingsBadge: "Save 37%",
    featured: true,
    description: "Built for daily intraday journaling and chart analysis.",
  },
  {
    id: "pack_500",
    name: "Volume Desk",
    credits: 500,
    priceInr: 499,
    priceUsd: "$5.99",
    unitRate: "₹1.00 / credit",
    savingsBadge: "Save 50%",
    description: "Extended multi-session audits and strategy tuning.",
  },
];

export const PurchaseCreditsModal: React.FC<PurchaseCreditsModalProps> = ({
  isOpen,
  onClose,
  creditsRemaining,
  creditsMax,
}) => {
  const navigate = useNavigate();
  const { isStarter, isPro, isElite, limits } = usePlan();
  const [purchasingPackId, setPurchasingPackId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const planDailyQuota = limits.aiCreditsPerDay; // 5 Standard, 50 Pro, 150 Elite
  const planName = isElite ? "Elite" : isPro ? "Pro" : "Standard";

  // Guard against un-migrated RPC default of 10 on Standard while keeping booster packs intact
  const safeMax =
    isStarter && creditsMax <= 10
      ? planDailyQuota
      : creditsMax > 0
      ? Math.max(creditsMax, planDailyQuota)
      : planDailyQuota;

  const rawRemaining =
    typeof creditsRemaining === "number" && !Number.isNaN(creditsRemaining)
      ? creditsRemaining
      : planDailyQuota;

  const safeRemaining =
    isStarter && rawRemaining <= 10 ? Math.min(rawRemaining, safeMax) : Math.max(0, rawRemaining);

  const remainingPercent = Math.min(100, Math.max(0, Math.round((safeRemaining / safeMax) * 100)));

  const handlePurchase = async (pack: CreditPack) => {
    setPurchasingPackId(pack.id);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();
      if (!user) {
        toast.error("Please sign in to purchase AI credits.");
        setPurchasingPackId(null);
        return;
      }

      await initiateRazorpayCheckout({
        kind: "credits",
        packId: pack.id,
        name: "TradiFive AI",
        description: `${pack.name} — ${pack.credits} AI Credits`,
        prefill: {
          email: user.email || undefined,
          name: user.user_metadata?.full_name || undefined,
        },
        onSuccess: async (res) => {
          const fulfillment = res.fulfillment || {};
          const newRemaining =
            typeof fulfillment.creditsRemaining === "number"
              ? fulfillment.creditsRemaining
              : safeRemaining + pack.credits;
          const newMax =
            typeof fulfillment.creditsMax === "number"
              ? fulfillment.creditsMax
              : Math.max(safeMax, newRemaining);

          localStorage.setItem("tradifive_ai_credits_remaining", String(newRemaining));
          localStorage.setItem("tradifive_ai_credits_max", String(newMax));
          window.dispatchEvent(
            new CustomEvent("tradifive_credits_updated", {
              detail: { creditsRemaining: newRemaining, creditsMax: newMax },
            })
          );
          setPurchasingPackId(null);
          toast.success(`Added ${pack.credits} AI credits to your balance.`);
          onClose();
        },
        onError: () => {
          setPurchasingPackId(null);
        },
        onDismiss: () => {
          setPurchasingPackId(null);
        },
      });
    } catch (err: any) {
      console.error("Credits checkout error:", err?.message);
      toast.error(err?.message || "Checkout could not be completed. No amount was charged.");
      setPurchasingPackId(null);
    }
  };

  return (
    <AnimatePresence>
      <div
        className="fixed inset-0 z-[9999] flex items-center justify-center p-3.5 sm:p-4 bg-black/60 backdrop-blur-[3px]"
        onClick={onClose}
      >
        <motion.div
          initial={{ opacity: 0, scale: 0.97, y: 8 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97, y: 8 }}
          transition={{ duration: 0.16, ease: "easeOut" }}
          className="relative w-full max-w-[492px] bg-[#F7F8FA] dark:bg-[#0D0E12] rounded-[22px] border border-slate-200/90 dark:border-white/10 shadow-[0_24px_64px_-16px_rgba(15,23,42,0.28)] overflow-hidden flex flex-col"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Minimal Editorial Header */}
          <div className="flex items-center justify-between px-5 sm:px-6 py-4 bg-white dark:bg-[#131419] border-b border-slate-200/80 dark:border-white/[0.08] shrink-0">
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-[15.5px] font-bold tracking-tight text-slate-900 dark:text-white leading-none">
                  AI Coach Credits
                </h3>
                <span className="px-2 py-0.5 rounded-full bg-slate-100 dark:bg-white/[0.08] border border-slate-200/80 dark:border-white/10 text-[10px] font-semibold text-slate-700 dark:text-neutral-200">
                  {planName} · {planDailyQuota}/day
                </span>
              </div>
              <p className="text-[12px] text-slate-500 dark:text-neutral-400 mt-1">
                Daily reset quota plus non-expiring top-up packs
              </p>
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-slate-100/80 hover:bg-slate-200/80 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] flex items-center justify-center text-slate-500 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white transition-colors cursor-pointer"
              aria-label="Close credits modal"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          {/* Body */}
          <div className="p-4 sm:p-5 space-y-4 max-h-[82dvh] overflow-y-auto">
            {/* Balance Ledger Card */}
            <div className="rounded-2xl bg-white dark:bg-[#131419] border border-slate-200/80 dark:border-white/[0.08] p-4 sm:p-5">
              <div className="flex items-center justify-between gap-2 mb-3">
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-slate-500 dark:text-neutral-400">
                  Available Balance
                </span>
                <span className="text-[11px] font-medium text-slate-400 dark:text-neutral-500 tabular-nums">
                  Resets daily at 00:00 IST
                </span>
              </div>

              <div className="flex items-end justify-between gap-3">
                <div className="flex items-baseline gap-1.5">
                  <span className="text-[32px] font-bold tracking-tight text-slate-900 dark:text-white tabular-nums leading-none">
                    {safeRemaining}
                  </span>
                  <span className="text-[13.5px] font-medium text-slate-400 dark:text-neutral-500 tabular-nums">
                    / {safeMax} credits
                  </span>
                </div>

                <span className="px-2.5 py-1 rounded-full bg-slate-100 dark:bg-white/[0.07] text-[11px] font-semibold text-slate-700 dark:text-neutral-200 tabular-nums">
                  {remainingPercent}% left
                </span>
              </div>

              <div className="mt-3.5 w-full h-1.5 rounded-full bg-slate-100 dark:bg-white/[0.08] overflow-hidden">
                <div
                  className="h-full bg-slate-900 dark:bg-white rounded-full transition-all duration-300"
                  style={{ width: `${remainingPercent}%` }}
                />
              </div>

              <div className="mt-3 pt-3 border-t border-slate-100 dark:border-white/[0.06] flex items-center justify-between text-[11px] text-slate-500 dark:text-neutral-400">
                <span>
                  {isStarter
                    ? "General coaching & psychology"
                    : isPro
                    ? "Live MT5 trade review + screenshots"
                    : "Live review + Weekly AI PDF + deep coaching"}
                </span>
                <span className="inline-flex items-center gap-1 text-slate-600 dark:text-neutral-300 font-medium">
                  <ShieldCheck className="w-3.5 h-3.5" />
                  Razorpay Secured
                </span>
              </div>
            </div>

            {/* Booster Section */}
            <div className="space-y-2.5">
              <div className="flex items-center justify-between px-0.5">
                <span className="text-[12.5px] font-semibold text-slate-900 dark:text-white">
                  One-Time Top-Up Packs
                </span>
                <span className="text-[11px] text-slate-500 dark:text-neutral-400">
                  Carry over past midnight
                </span>
              </div>

              <div className="space-y-2">
                {CREDIT_PACKS.map((pack) => {
                  const isBusy = purchasingPackId === pack.id;
                  const isFeatured = Boolean(pack.featured);
                  return (
                    <div
                      key={pack.id}
                      className={`rounded-2xl border p-3.5 sm:p-4 flex items-center justify-between gap-3 transition-colors ${
                        isFeatured
                          ? "bg-[#111216] dark:bg-[#171920] border-slate-900 dark:border-white/20 text-white"
                          : "bg-white dark:bg-[#131419] border-slate-200/80 dark:border-white/[0.08] hover:border-slate-300 dark:hover:border-white/20"
                      }`}
                    >
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={`text-[14.5px] font-bold tracking-tight tabular-nums ${
                              isFeatured ? "text-white" : "text-slate-900 dark:text-white"
                            }`}
                          >
                            +{pack.credits} Credits
                          </span>
                          <span
                            className={`text-[11px] font-medium ${
                              isFeatured ? "text-neutral-400" : "text-slate-400 dark:text-neutral-500"
                            }`}
                          >
                            {pack.unitRate}
                          </span>
                          {pack.savingsBadge && (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                isFeatured
                                  ? "bg-white text-slate-900"
                                  : "bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-neutral-200"
                              }`}
                            >
                              {pack.savingsBadge}
                            </span>
                          )}
                        </div>
                        <p
                          className={`text-[11.5px] mt-1 leading-snug ${
                            isFeatured ? "text-neutral-300" : "text-slate-500 dark:text-neutral-400"
                          }`}
                        >
                          {pack.description}
                        </p>
                      </div>

                      <div className="flex items-center gap-3 shrink-0">
                        <div className="text-right tabular-nums">
                          <div
                            className={`text-[15px] font-bold leading-tight ${
                              isFeatured ? "text-white" : "text-slate-900 dark:text-white"
                            }`}
                          >
                            ₹{pack.priceInr}
                          </div>
                          <div
                            className={`text-[10.5px] leading-tight ${
                              isFeatured ? "text-neutral-400" : "text-slate-400 dark:text-neutral-500"
                            }`}
                          >
                            {pack.priceUsd}
                          </div>
                        </div>

                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => handlePurchase(pack)}
                          className={`h-9 px-3.5 rounded-full text-[12px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer transition-all disabled:opacity-60 ${
                            isFeatured
                              ? "bg-white text-slate-900 hover:bg-neutral-100"
                              : "bg-slate-900 text-white hover:bg-slate-800 dark:bg-white dark:text-slate-900 dark:hover:bg-neutral-100"
                          }`}
                        >
                          {isBusy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <span>Add</span>}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Tier Upgrade / Plan Footer */}
            {!isElite ? (
              <div className="rounded-2xl bg-white dark:bg-[#131419] border border-slate-200/80 dark:border-white/[0.08] p-4 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[13px] font-semibold text-slate-900 dark:text-white leading-snug">
                    {isStarter
                      ? "Need 50 or 150 daily credits + live review?"
                      : "Need 150 daily credits + Weekly AI PDF Review?"}
                  </p>
                  <p className="text-[11.5px] text-slate-500 dark:text-neutral-400 mt-0.5 leading-snug">
                    {isStarter
                      ? "Pro gives 50 credits/day + live MT5 trade review. Elite gives 150/day + Weekly PDF."
                      : "Upgrade to Elite for 150 daily credits, Weekly AI PDF exports, and deep coaching."}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    navigate("/upgrade");
                  }}
                  className="h-9 px-3.5 rounded-full border border-slate-200 dark:border-white/15 bg-slate-50 hover:bg-slate-100 dark:bg-white/[0.06] dark:hover:bg-white/[0.12] text-[12px] font-semibold text-slate-900 dark:text-white inline-flex items-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                >
                  <span>Plans</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>
            ) : (
              <div className="rounded-2xl bg-white dark:bg-[#131419] border border-slate-200/80 dark:border-white/[0.08] px-4 py-3 flex items-center justify-between gap-2 text-[11.5px] text-slate-600 dark:text-neutral-300">
                <span className="inline-flex items-center gap-1.5 font-medium">
                  <Check className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                  Elite Desk allocation active (150 daily credits + Weekly AI PDF)
                </span>
              </div>
            )}
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};
