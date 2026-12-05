import { useState } from "react";
import {
  X,
  Info,
  Check,
  Minus
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { useTrading } from "@/contexts/TradingContext";
import { supabase } from "@/lib/supabase";
import { PricingCards } from "@/components/PricingCards";
import { initiateRazorpayCheckout } from "@/lib/razorpay";
import { readStoredCoupon } from "@/lib/systemSettings";
import { toast } from "sonner";

export default function Upgrade() {
  const navigate = useNavigate();
  const { setSubscription } = useTrading();

  const [selectedPlan, setSelectedPlan] = useState<"starter" | "pro" | "elite">(() => {
    const params = new URLSearchParams(window.location.search);
    const planParam = params.get('plan');
    if (planParam && ["starter", "pro", "elite"].includes(planParam)) {
      return planParam as "starter" | "pro" | "elite";
    }
    return "pro";
  });

  const [processingPlan, setProcessingPlan] = useState<"starter" | "pro" | "elite" | null>(null);
  const activePlan = localStorage.getItem('tradifive_cached_plan') || 'starter';

  const handleDowngradeToStarter = async () => {
    setProcessingPlan('starter');
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.access_token) {
        const res = await fetch('/api/verify-payment', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${session.access_token}`,
          },
          body: JSON.stringify({ action: 'downgrade', targetPlan: 'starter' }),
        });
        const json = await res.json().catch(() => ({}));
        if (!res.ok || json.success === false) {
          throw new Error(json.error || 'Failed to switch plan cleanly.');
        }
        localStorage.setItem('tradifive_selected_plan', 'starter');
        localStorage.setItem('tradifive_cached_plan', 'starter');
        localStorage.setItem(`tradifive_ai_credits_${session.user.id}`, '5');
        window.dispatchEvent(new Event('tradifive_profile_update'));
      }
      setSubscription('starter' as any, 'demo');
      toast.success('Switched to Standard (Free) Plan.');
      navigate('/settings?tab=subscription');
    } catch (err: any) {
      console.error(err);
      toast.error(err?.message || 'Failed to update plan. Please try again.');
    } finally {
      setProcessingPlan(null);
    }
  };

  // Launch Razorpay Standard Checkout directly according to clicked plan & billing interval
  const handleDirectPlanCheckout = async (
    targetPlan: "starter" | "pro" | "elite",
    intervalOverride?: "monthly" | "annually"
  ) => {
    setSelectedPlan(targetPlan);

    if (targetPlan === 'starter') {
      await handleDowngradeToStarter();
      return;
    }

    const planLabel = targetPlan === 'pro' ? 'Pro' : 'Elite';
    const billingInterval =
      intervalOverride ||
      (localStorage.getItem('tradifive_billing_interval') === 'annually' ? 'annually' : 'monthly');

    setProcessingPlan(targetPlan);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error('Please sign in first to upgrade.');
        setProcessingPlan(null);
        navigate('/login', { state: { mode: 'login' } });
        return;
      }

      const activeCoupon = readStoredCoupon();
      await initiateRazorpayCheckout({
        kind: 'subscription',
        plan: targetPlan,
        billingInterval,
        couponCode: activeCoupon?.code || '',
        name: 'TradiFive',
        description: `${planLabel} Plan (${billingInterval === 'annually' ? 'Annual' : 'Monthly'})${activeCoupon ? ` · ${activeCoupon.code}` : ''}`,
        prefill: {
          email: user.email || undefined,
          name: user.user_metadata?.full_name || user.user_metadata?.name || undefined,
        },
        onSuccess: async (res) => {
          setSubscription(targetPlan as any, 'real');
          toast.success(`${planLabel} Plan payment verified & activated!`);
          setProcessingPlan(null);
          const qp = new URLSearchParams({ tab: 'subscription', upgraded: targetPlan });
          if (billingInterval) qp.set('interval', billingInterval);
          if (res?.razorpay_payment_id) qp.set('payment_id', res.razorpay_payment_id);
          if (res?.razorpay_order_id) qp.set('order_id', res.razorpay_order_id);
          if (res?.fulfillment?.amountInr) qp.set('amount', String(res.fulfillment.amountInr));
          if (activeCoupon?.code) {
            qp.set('coupon', activeCoupon.code);
            qp.set('discount', String(activeCoupon.percentOff));
          }
          navigate(`/settings?${qp.toString()}`);
        },
        onError: () => {
          setProcessingPlan(null);
        },
        onDismiss: () => {
          setProcessingPlan(null);
        },
      });
    } catch (err: any) {
      console.error('Payment error:', err);
      toast.error(err.message || 'Failed to start payment.');
      setProcessingPlan(null);
    }
  };

  return (
    <div className="min-h-screen bg-[#FFFFFF] dark:bg-[#0B0C0E] font-sans overflow-x-hidden overflow-y-auto no-scrollbar relative flex flex-col items-center pb-28">
      {/* Subtle Top Luxury Atmosphere */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 top-0 h-[420px]"
        style={{
          background:
            "radial-gradient(ellipse 68% 60% at 50% 0%, rgba(37,99,235,0.06) 0%, rgba(255,255,255,0) 75%)",
        }}
      />

      {/* Minimal Sticky Back Control */}
      <div className="w-full max-w-6xl mx-auto px-4 sm:px-6 pt-6 sm:pt-8 pb-2 flex items-center justify-end relative z-20">
        <button
          onClick={() => navigate(-1)}
          className="inline-flex items-center gap-1.5 px-3.5 py-1.5 bg-white dark:bg-[#16171D] hover:bg-slate-50 dark:hover:bg-[#1E2028] border border-slate-200/90 dark:border-white/10 rounded-full text-slate-700 dark:text-slate-200 transition-all text-xs font-semibold shadow-2xs cursor-pointer"
        >
          <X size={14} />
          Back
        </button>
      </div>

      {/* Editorial Hero Header */}
      <div className="text-center mb-10 sm:mb-12 relative z-10 max-w-3xl px-4 mt-2 sm:mt-4">
        <p className="text-[11.5px] font-semibold uppercase tracking-[0.12em] text-blue-600 dark:text-blue-400 mb-2.5">
          Pricing &amp; Plans
        </p>
        <h1 className="text-3xl sm:text-[42px] font-bold text-slate-950 dark:text-white tracking-[-0.03em] leading-[1.12] mb-3.5">
          Plans built for serious traders
        </h1>
        <p className="text-[14.5px] sm:text-[15.5px] text-slate-500 dark:text-slate-400 leading-relaxed max-w-xl mx-auto">
          Switch billing or cancel anytime with zero setup fees. Instant activation through Razorpay.
        </p>
      </div>

      <div className="relative z-10 w-full px-4 sm:px-6">
        <PricingCards
          selectedPlan={selectedPlan}
          onSelectPlan={setSelectedPlan}
          onUpgradeClick={(plan, billingInterval) => {
            handleDirectPlanCheckout(plan, billingInterval);
          }}
          onDowngradeClick={(plan, billingInterval) => {
            handleDirectPlanCheckout(plan, billingInterval);
          }}
          processingPlan={processingPlan}
          isStandalone={true}
          activePlan={activePlan}
          showCheckoutBar={false}
        />

        {/* Compare Plans Section */}
        <div className="max-w-6xl mx-auto mt-20 mb-12">
          <div className="mb-8 text-center">
            <h2 className="text-2xl sm:text-[28px] font-bold tracking-[-0.025em] text-slate-950 dark:text-white">
              Compare every capability
            </h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1.5">
              Side-by-side breakdown across Starter, Pro, and Elite memberships
            </p>
          </div>

          <div className="space-y-5">
            {[
              {
                category: "Broker & Journal Core",
                features: [
                  { name: "Live MT5 Broker Sync", starter: "0 (Manual & CSV)", pro: "1 Account", elite: "Up to 3 Accounts" },
                  { name: "Trading Journal & Calendar", starter: "Basic overview", pro: "Full breakdown + Intraday P&L", elite: "Full + AI Strategy Grading" },
                  { name: "TradiFive Score & Behavioral Radar", starter: "Preview (Locked)", pro: "Full 5-Axis Diagnostics", elite: "Full + Peer Benchmarks" },
                  { name: "Drawdown & Duration Curves", starter: false, pro: true, elite: true },
                  { name: "Economic News & Calendar", starter: "Preview (Blurred)", pro: "Full Real-Time", elite: "Full + High Impact Alerts" },
                  { name: "PDF Statement Exports", starter: false, pro: true, elite: true },
                  { name: "AI Auto-Trade", tooltip: "AI-assisted automated execution (Coming Soon).", starter: false, pro: false, elite: "Coming Soon" },
                ]
              },
              {
                category: "AI & Intelligence",
                features: [
                  { name: "AI Coach Credits", starter: "5/day", pro: "50/day", elite: "150/day" },
                  { name: "AI Trade Feedback", starter: "Basic Q&A", pro: "Live trade review", elite: "Weekly Deep Psychology" },
                ]
              },
              {
                category: "Risk Management & Alerts",
                features: [
                  { name: "Risk Guard Protection", starter: "Basic loss alert", pro: "Revenge Shield & Cooldown", elite: "Full Kill-Switch & News Lock" },
                  { name: "Real-Time Alerts", starter: false, pro: "In-app & Push", elite: "Instant Telegram & WhatsApp" },
                ]
              },
              {
                category: "Home Feed, Channels & Privacy",
                features: [
                  { name: "Home Feed Posts & Watchlist", starter: "Unlimited posts · 3 pairs", pro: "Unlimited + Layout Edit", elite: "Unlimited + Priority Boost" },
                  { name: "Channels Creation", starter: "1 Public Channel", pro: "Up to 3 Private/Public", elite: "Unlimited VIP & Paid" },
                  { name: "Balance Hiding (Privacy Mode)", starter: false, pro: true, elite: true },
                  { name: "Trading Competitions", starter: false, pro: "1/month", elite: "2/month (2x XP)" },
                ]
              },
              {
                category: "Elite Mentorship & Referrals",
                features: [
                  { name: "Mentor account monitoring", starter: false, pro: false, elite: true },
                  { name: "Verified Badge & Workspace", starter: false, pro: false, elite: true },
                  { name: "Refer & Earn Commission", starter: true, pro: true, elite: true },
                  { name: "Customer Support", starter: "Community", pro: "Priority Support", elite: "24/7 VIP Dedicated" },
                ]
              }
            ].map((section, idx) => (
              <div key={idx} className="bg-white dark:bg-[#14151A] rounded-[20px] border border-slate-200/90 dark:border-white/10 shadow-[0_4px_16px_rgba(15,23,42,0.03)] overflow-hidden overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[600px]">
                  <thead>
                    <tr className="bg-slate-50/80 dark:bg-white/[0.025] border-b border-slate-200/80 dark:border-white/10">
                      <th className="py-3.5 px-6 text-xs font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 w-[40%]">{section.category}</th>
                      <th className="py-3.5 px-6 text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400 text-center w-[20%]">Starter</th>
                      <th className="py-3.5 px-6 text-xs font-bold uppercase tracking-wider text-blue-600 dark:text-blue-400 text-center w-[20%]">Pro</th>
                      <th className="py-3.5 px-6 text-xs font-bold uppercase tracking-wider text-amber-700 dark:text-amber-400 text-center w-[20%]">Elite</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                    {section.features.map((row, i) => (
                      <tr key={i} className="hover:bg-slate-50/50 dark:hover:bg-white/[0.015] transition-colors">
                        <td className="py-3.5 px-6 text-[13.5px] font-medium text-slate-800 dark:text-slate-200 flex items-center">
                          {row.name}
                          {row.tooltip && (
                            <span className="group relative inline-block ml-2">
                              <Info size={13} className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-help inline align-middle" />
                              <span className="absolute bottom-full left-0 mb-2 hidden w-max max-w-[220px] bg-slate-900 text-white text-[11px] px-2.5 py-1.5 rounded-lg shadow-xl group-hover:block z-50 text-center font-normal">
                                {row.tooltip}
                              </span>
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-6 text-center">
                          {typeof row.starter === 'boolean' ? (
                            row.starter ? (
                              <div className="w-5 h-5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                                <Check size={12.5} strokeWidth={2.8} />
                              </div>
                            ) : (
                              <Minus size={15} className="text-slate-300 dark:text-slate-600 mx-auto" />
                            )
                          ) : (
                            <span className="text-[13px] font-medium text-slate-500 dark:text-slate-400">{row.starter}</span>
                          )}
                        </td>
                        <td className="py-3.5 px-6 text-center">
                          {typeof row.pro === 'boolean' ? (
                            row.pro ? (
                              <div className="w-5 h-5 rounded-full bg-blue-50 dark:bg-blue-950/50 text-blue-600 dark:text-blue-400 flex items-center justify-center mx-auto">
                                <Check size={12.5} strokeWidth={2.8} />
                              </div>
                            ) : (
                              <Minus size={15} className="text-slate-300 dark:text-slate-600 mx-auto" />
                            )
                          ) : (
                            <span className="text-[13px] font-semibold text-slate-800 dark:text-slate-200">{row.pro}</span>
                          )}
                        </td>
                        <td className="py-3.5 px-6 text-center">
                          {typeof row.elite === 'boolean' ? (
                            row.elite ? (
                              <div className="w-5 h-5 rounded-full bg-amber-50 dark:bg-amber-950/50 text-amber-700 dark:text-amber-300 flex items-center justify-center mx-auto">
                                <Check size={12.5} strokeWidth={2.8} />
                              </div>
                            ) : (
                              <Minus size={15} className="text-slate-300 dark:text-slate-600 mx-auto" />
                            )
                          ) : (
                            <span className="text-[13px] font-semibold text-amber-700 dark:text-amber-300">{row.elite}</span>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
