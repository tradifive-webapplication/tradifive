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
      const { data: { user } } = await supabase.auth.getUser();
      if (user) {
        const { error } = await supabase
          .from('profiles')
          .update({
            subscription_status: 'starter',
            plan_type: 'starter',
            is_pro: false,
            next_billing_at: null,
          })
          .eq('id', user.id);
        if (error) throw error;
        localStorage.setItem('tradifive_selected_plan', 'starter');
        localStorage.setItem('tradifive_cached_plan', 'starter');
        localStorage.setItem(`tradifive_ai_credits_${user.id}`, '5');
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

    let savedCouponCode = '';
    try {
      const raw = localStorage.getItem('tradifive_applied_coupon');
      if (raw) savedCouponCode = JSON.parse(raw)?.code || '';
    } catch {}

    setProcessingPlan(targetPlan);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        toast.error('Please sign in first to upgrade.');
        setProcessingPlan(null);
        navigate('/login', { state: { mode: 'login' } });
        return;
      }

      await initiateRazorpayCheckout({
        kind: 'subscription',
        plan: targetPlan,
        billingInterval,
        couponCode: savedCouponCode,
        name: 'TradiFive',
        description: `${planLabel} Plan (${billingInterval === 'annually' ? 'Annual' : 'Monthly'})`,
        prefill: {
          email: user.email || undefined,
          name: user.user_metadata?.full_name || user.user_metadata?.name || undefined,
        },
        onSuccess: async () => {
          setSubscription(targetPlan as any, 'real');
          toast.success(`${planLabel} Plan activated!`, {
            description:
              targetPlan === 'elite'
                ? 'Go to Settings -> Creator Account to configure Creator tools.'
                : 'Your new plan is active.',
          });
          setProcessingPlan(null);
          navigate(targetPlan === 'elite' ? '/settings?tab=creator' : '/settings?tab=subscription');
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
    <div className="min-h-screen bg-[#F8FAFC] dark:bg-[#0B0C0E] font-sans overflow-x-hidden overflow-y-auto no-scrollbar relative flex flex-col items-center pt-12 pb-32">
      {/* BACK BUTTON */}
      <div className="absolute top-6 right-6 sm:top-8 sm:right-8 z-[50]">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 px-4 py-2 bg-white dark:bg-[#161618] hover:bg-slate-50 dark:hover:bg-[#1E1E22] border border-slate-200 dark:border-white/10 rounded-full text-slate-700 dark:text-slate-200 transition-all text-xs font-bold shadow-sm"
        >
          <X size={15} />
          Back
        </button>
      </div>

      {/* Header section */}
      <div className="text-center mb-12 relative z-10 max-w-2xl px-4 mt-4">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-50 dark:bg-indigo-950/50 border border-indigo-200/60 dark:border-indigo-800/50 text-indigo-700 dark:text-indigo-300 text-xs font-bold uppercase tracking-wider mb-3">
          Transparent & Simple Pricing
        </div>
        <h1 className="text-3xl sm:text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight mb-3">
          Predictable plans for serious traders
        </h1>
        <p className="text-base text-slate-500 dark:text-slate-400">
          Switch, upgrade or downgrade anytime. Zero setup fees. Instant activation with secure Razorpay checkout.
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
        <div className="max-w-5xl mx-auto mt-16 mb-12">
          <div className="mb-6 text-center">
            <h2 className="text-2xl font-bold text-slate-900 dark:text-white">Compare Plan Features</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400 mt-1">Detailed feature breakdown across all membership tiers</p>
          </div>

          <div className="space-y-6">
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
                  { name: "Home Feed Posts & Watchlist", starter: "1 post/day · 3 pairs", pro: "Unlimited + Layout Edit", elite: "Unlimited + Priority Boost" },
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
              <div key={idx} className="bg-white dark:bg-[#161618] rounded-2xl border border-slate-200 dark:border-white/10 shadow-sm overflow-hidden overflow-x-auto">
                <table className="w-full text-left border-collapse min-w-[600px]">
                  <thead>
                    <tr className="bg-slate-50 dark:bg-white/[0.02] border-b border-slate-200 dark:border-white/10">
                      <th className="py-3.5 px-6 text-sm font-bold text-slate-900 dark:text-white w-[40%]">{section.category}</th>
                      <th className="py-3.5 px-6 text-sm font-bold text-slate-900 dark:text-white text-center w-[20%]">Standard</th>
                      <th className="py-3.5 px-6 text-sm font-bold text-indigo-600 dark:text-indigo-400 text-center w-[20%]">Pro</th>
                      <th className="py-3.5 px-6 text-sm font-bold text-purple-600 dark:text-purple-400 text-center w-[20%]">Elite</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-white/5">
                    {section.features.map((row, i) => (
                      <tr key={i} className="hover:bg-slate-50/50 dark:hover:bg-white/[0.01] transition-colors">
                        <td className="py-3.5 px-6 text-sm font-semibold text-slate-800 dark:text-slate-200 flex items-center">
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
                                <Check size={13} strokeWidth={3} />
                              </div>
                            ) : (
                              <Minus size={16} className="text-slate-300 dark:text-slate-600 mx-auto" />
                            )
                          ) : (
                            <span className="text-sm font-medium text-slate-600 dark:text-slate-400">{row.starter}</span>
                          )}
                        </td>
                        <td className="py-3.5 px-6 text-center">
                          {typeof row.pro === 'boolean' ? (
                            row.pro ? (
                              <div className="w-5 h-5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                                <Check size={13} strokeWidth={3} />
                              </div>
                            ) : (
                              <Minus size={16} className="text-slate-300 dark:text-slate-600 mx-auto" />
                            )
                          ) : (
                            <span className="text-sm font-semibold text-slate-800 dark:text-slate-200">{row.pro}</span>
                          )}
                        </td>
                        <td className="py-3.5 px-6 text-center">
                          {typeof row.elite === 'boolean' ? (
                            row.elite ? (
                              <div className="w-5 h-5 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center mx-auto">
                                <Check size={13} strokeWidth={3} />
                              </div>
                            ) : (
                              <Minus size={16} className="text-slate-300 dark:text-slate-600 mx-auto" />
                            )
                          ) : (
                            <span className="text-sm font-semibold text-purple-600 dark:text-purple-400">{row.elite}</span>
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
