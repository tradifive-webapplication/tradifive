import { RunningNumber } from '@/components/ui/RunningNumber';
import React, { useState, useEffect } from 'react';
import { Check, CheckCircle2, Sparkles, X, Info, Loader2 } from 'lucide-react';
import { toast } from 'sonner';
import { supabase } from '@/lib/supabase';

export interface PricingCardsProps {
  selectedPlan?: 'starter' | 'pro' | 'elite';
  onSelectPlan?: (plan: 'starter' | 'pro' | 'elite') => void;
  onUpgradeClick?: (plan: 'starter' | 'pro' | 'elite', billingInterval: 'monthly' | 'annually') => void;
  onDowngradeClick?: (plan: 'starter' | 'pro' | 'elite', billingInterval: 'monthly' | 'annually') => void;
  isStandalone?: boolean;
  activePlan?: string;
  showCheckoutBar?: boolean;
  processingPlan?: 'starter' | 'pro' | 'elite' | null;
}

type FeatureItem =
  | { type: 'header'; text: string }
  | { type: 'feature'; text: string; included: boolean; isLimitation?: boolean; tooltip?: string };

const starterFeatures: FeatureItem[] = [
  { type: 'header', text: 'Includes' },
  { type: 'feature', text: 'Manual trade logging & CSV import', included: true },
  { type: 'feature', text: 'Basic Journal, Calendar & P&L tracking', included: true },
  { type: 'feature', text: 'Home Feed: 1 post/day · 3 Watchlist pairs', included: true },
  { type: 'feature', text: 'Create 1 Public Channel & join all public', included: true },
  { type: 'feature', text: '5 AI Coach chats/day', included: true },
  { type: 'feature', text: 'Basic daily loss limit alert (manual)', included: true },
  { type: 'feature', text: 'Refer & Earn recurring monthly commission', included: true },
  { type: 'header', text: 'Limitations' },
  { type: 'feature', text: 'No live MT5 / broker auto-sync', included: false, isLimitation: true },
  { type: 'feature', text: 'No Home layout customization or Privacy Hide', included: false, isLimitation: true },
  { type: 'feature', text: 'No Private channels, Competitions, or Push alerts', included: false, isLimitation: true }
];

const proFeatures: FeatureItem[] = [
  { type: 'header', text: 'Broker & Journal' },
  { type: 'feature', text: '1 Live MT5 Account (Auto-sync + Verified)', included: true },
  { type: 'feature', text: 'Full Smart Journal + Chart Screenshots', included: true },
  { type: 'feature', text: 'Balance Privacy Hide & PDF Statement Exports', included: true },
  { type: 'header', text: 'Home, Community & AI' },
  { type: 'feature', text: 'Unlimited posts · Unlimited Watchlist pairs', included: true },
  { type: 'feature', text: 'Customize Home Page Layout (show/hide widgets)', included: true },
  { type: 'feature', text: '50 AI Coach credits/day + Live trade review', included: true, tooltip: '1 credit = 1 trade analysis or coaching action' },
  { type: 'feature', text: 'Revenge-Trade Shield & Loss Cooldowns', included: true },
  { type: 'header', text: 'Alerts & Channels' },
  { type: 'feature', text: 'Basic Alerts (In-app & Browser Push)', included: true },
  { type: 'feature', text: 'Create up to 3 Private or Public Channels', included: true },
  { type: 'feature', text: 'Join 1 Competition/month + Refer & Earn', included: true },
];

const eliteFeatures: FeatureItem[] = [
  { type: 'header', text: 'Scale & Automation' },
  { type: 'feature', text: 'Up to 3 Live MT5 Accounts (Multi-sync)', included: true },
  { type: 'feature', text: 'Full Risk Guard (Strategy Kill-Switch & News Lock)', included: true },
  { type: 'feature', text: 'AI Auto-Trade (Coming Soon · Early Access)', included: true },
  { type: 'header', text: 'Mentorship & Reach' },
  { type: 'feature', text: 'Unlimited VIP & Paid Signal Channels', included: true },
  { type: 'feature', text: 'Mentor Account Monitoring & Shared Workspace', included: true },
  { type: 'feature', text: 'Verified Elite Badge + Priority Feed Reach', included: true },
  { type: 'header', text: 'AI Power & Instant Alerts' },
  { type: 'feature', text: '150 AI Coach credits/day + Weekly AI PDF Review', included: true },
  { type: 'feature', text: 'Instant Telegram & WhatsApp Alerts', included: true },
  { type: 'feature', text: 'Join 2 Competitions/month (2x XP rewards)', included: true },
  { type: 'feature', text: '24/7 VIP Support + Refer & Earn Commission', included: true },
];

export function PricingCards({
  selectedPlan = 'pro',
  onSelectPlan,
  onUpgradeClick,
  onDowngradeClick,
  isStandalone = false,
  activePlan = 'starter',
  showCheckoutBar = false,
  processingPlan = null
}: PricingCardsProps) {
  const [billingInterval, setBillingInterval] = useState<'monthly' | 'annually'>(() => {
    try {
      return localStorage.getItem('tradifive_billing_interval') === 'annually' ? 'annually' : 'monthly';
    } catch {
      return 'monthly';
    }
  });
  const handleBillingChange = (next: 'monthly' | 'annually') => {
    setBillingInterval(next);
    try {
      localStorage.setItem('tradifive_billing_interval', next);
    } catch {}
  };
  const [starterExpanded, setStarterExpanded] = useState(false);
  const [proExpanded, setProExpanded] = useState(false);
  const [eliteExpanded, setEliteExpanded] = useState(false);

  const [priceCfg, setPriceCfg] = useState({
    pro_monthly_inr: 1399,
    pro_annual_inr: 1119,
    elite_monthly_inr: 2799,
    elite_annual_inr: 2239,
  });

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await (supabase.from('system_settings') as any)
          .select('value')
          .eq('id', 'pricing_config')
          .maybeSingle();
        if (cancelled || !data?.value) return;
        const val = typeof data.value === 'string' ? JSON.parse(data.value) : data.value;
        if (val && typeof val === 'object') {
          setPriceCfg((prev) => ({
            pro_monthly_inr: Number(val.pro_monthly_inr) || prev.pro_monthly_inr,
            pro_annual_inr: Number(val.pro_annual_inr) || prev.pro_annual_inr,
            elite_monthly_inr: Number(val.elite_monthly_inr) || prev.elite_monthly_inr,
            elite_annual_inr: Number(val.elite_annual_inr) || prev.elite_annual_inr,
          }));
        }
      } catch {
        // Default pricing applies
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  // Updated pricing in INR (₹) synced with admin pricing_config
  const prices = {
    starter: {
      monthly: 0,
      annual: 0,
      display: '₹0',
      period: 'forever',
      sub: 'Free forever · No card required'
    },
    pro: {
      monthly: priceCfg.pro_monthly_inr,
      annual: priceCfg.pro_annual_inr,
      display:
        billingInterval === 'monthly'
          ? `₹${priceCfg.pro_monthly_inr.toLocaleString('en-IN')}`
          : `₹${priceCfg.pro_annual_inr.toLocaleString('en-IN')}`,
      period: '/ month',
      sub:
        billingInterval === 'monthly'
          ? 'Billed monthly'
          : `Billed annually (₹${(priceCfg.pro_annual_inr * 12).toLocaleString('en-IN')} / year)`
    },
    elite: {
      monthly: priceCfg.elite_monthly_inr,
      annual: priceCfg.elite_annual_inr,
      display:
        billingInterval === 'monthly'
          ? `₹${priceCfg.elite_monthly_inr.toLocaleString('en-IN')}`
          : `₹${priceCfg.elite_annual_inr.toLocaleString('en-IN')}`,
      period: '/ month',
      sub:
        billingInterval === 'monthly'
          ? 'Billed monthly'
          : `Billed annually (₹${(priceCfg.elite_annual_inr * 12).toLocaleString('en-IN')} / year)`
    }
  };

  const normalizeTier = (p: string) => {
    const l = (p || '').toLowerCase();
    if (l === 'pro' || l === 'intermediate') return 'pro';
    if (l === 'elite' || l === 'advanced' || l === 'institutional') return 'elite';
    return 'starter';
  };
  const isCurrentPlan = (plan: string) => normalizeTier(activePlan) === normalizeTier(plan);

  const planRank: Record<string, number> = {
    starter: 0,
    pro: 1,
    elite: 2
  };

  const handleAction = (plan: 'starter' | 'pro' | 'elite') => {
    onSelectPlan?.(plan);

    if (isCurrentPlan(plan)) {
      toast.info(`You are currently on the ${plan.charAt(0).toUpperCase() + plan.slice(1)} plan.`);
      return;
    }

    const currentRank = planRank[activePlan] ?? 0;
    const targetRank = planRank[plan] ?? 0;

    if (targetRank < currentRank) {
      if (onDowngradeClick) {
        onDowngradeClick(plan, billingInterval);
      } else if (onUpgradeClick) {
        onUpgradeClick(plan, billingInterval);
      }
    } else {
      if (onUpgradeClick) {
        onUpgradeClick(plan, billingInterval);
      }
    }
  };

  const getButtonConfig = (plan: 'starter' | 'pro' | 'elite') => {
    const current = isCurrentPlan(plan);
    const currentRank = planRank[activePlan] ?? 0;
    const targetRank = planRank[plan] ?? 0;

    if (current) {
      return {
        label: 'Current Plan',
        disabled: true,
        className: 'bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-400 font-bold border border-slate-200 dark:border-white/10 cursor-default'
      };
    }

    if (targetRank < currentRank) {
      return {
        label: plan === 'starter' ? 'Downgrade to Free' : 'Downgrade to Pro',
        disabled: false,
        className: 'bg-white hover:bg-slate-50 dark:bg-[#1E1E22] dark:hover:bg-[#25252A] text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-white/15 font-bold shadow-sm'
      };
    }

    // Upgrade
    if (plan === 'pro') {
      return {
        label: 'Upgrade to Pro',
        disabled: false,
        className: 'bg-gradient-to-r from-blue-600 to-blue-700 hover:from-blue-700 hover:to-blue-800 text-white font-bold shadow-md shadow-blue-600/30 active:scale-[0.985] rounded-full'
      };
    }

    if (plan === 'elite') {
      return {
        label: 'Upgrade to Elite',
        disabled: false,
        className: 'bg-gradient-to-r from-orange-500 to-orange-600 hover:from-orange-600 hover:to-orange-700 text-white font-bold shadow-md shadow-orange-500/30 active:scale-[0.985] rounded-full'
      };
    }

    return {
      label: 'Get Started Free',
      disabled: false,
      className: 'bg-white hover:bg-slate-50 text-slate-800 border-1.5 border-slate-200 hover:border-orange-500 font-bold shadow-sm active:scale-[0.985] rounded-full'
    };
  };

  const renderFeatureList = (
    features: FeatureItem[],
    isExpanded: boolean,
    onToggle: () => void
  ) => {
    let visibleCount = 0;
    const visibleFeatures = [];
    for (const item of features) {
      if (!isExpanded && visibleCount >= 5) break;
      visibleFeatures.push(item);
      if (item.type === 'feature') visibleCount++;
    }

    return (
      <div className="flex flex-col flex-grow mt-6 pt-6 border-t border-slate-100 dark:border-white/10">
        <div className="space-y-3">
          {visibleFeatures.map((item, i) => {
            if (item.type === 'header') {
              return (
                <div
                  key={i}
                  className={`text-[11px] font-bold text-slate-400 dark:text-slate-500 uppercase tracking-wider ${
                    i !== 0 ? 'mt-4 pt-2' : ''
                  }`}
                >
                  {item.text}
                </div>
              );
            }

            return (
              <div key={i} className="flex items-start gap-2.5">
                {item.included ? (
                  <div className="w-4 h-4 rounded-full bg-emerald-50 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0 mt-0.5">
                    <Check size={11} strokeWidth={3} />
                  </div>
                ) : (
                  <div className="w-4 h-4 rounded-full bg-slate-100 dark:bg-white/5 text-slate-400 flex items-center justify-center shrink-0 mt-0.5">
                    <X size={10} strokeWidth={2.5} />
                  </div>
                )}
                <span
                  className={`text-[13px] leading-snug ${
                    item.included
                      ? 'text-slate-700 dark:text-slate-200 font-medium'
                      : 'text-slate-400 dark:text-slate-500 line-through decoration-slate-300'
                  }`}
                >
                  {item.text}
                  {item.tooltip && (
                    <span className="group relative inline-block ml-1">
                      <Info
                        size={12}
                        className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-help inline align-middle"
                      />
                      <span className="absolute bottom-full left-1/2 -translate-x-1/2 mb-2 hidden w-max max-w-[200px] bg-slate-900 text-white text-[11px] px-2.5 py-1.5 rounded-lg shadow-xl group-hover:block z-50">
                        {item.tooltip}
                      </span>
                    </span>
                  )}
                </span>
              </div>
            );
          })}
        </div>
        <button
          onClick={(e) => {
            e.stopPropagation();
            onToggle();
          }}
          className="mt-5 text-[12px] font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-500 dark:hover:text-indigo-300 transition-colors text-left"
        >
          {isExpanded ? 'Show fewer features' : `View all features (${features.filter(f => f.type === 'feature').length})`}
        </button>
      </div>
    );
  };

  return (
    <div className="flex flex-col w-full">
      {/* Billing interval switcher */}
      <div className="flex justify-center mb-10 w-full">
        <div className="bg-slate-100 dark:bg-[#1E1E22] p-1 rounded-full inline-flex items-center gap-1 border border-slate-200/80 dark:border-white/10 shadow-sm">
          <button
            onClick={() => handleBillingChange('monthly')}
            className={`px-5 py-2 rounded-full text-xs font-bold transition-all ${
              billingInterval === 'monthly'
                ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Monthly billing
          </button>
          <button
            onClick={() => handleBillingChange('annually')}
            className={`px-5 py-2 rounded-full text-xs font-bold transition-all flex items-center gap-2 ${
              billingInterval === 'annually'
                ? 'bg-white dark:bg-zinc-800 text-slate-900 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Annual billing
            <span className="bg-emerald-100 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 px-2 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider">
              SAVE 20%
            </span>
          </button>
        </div>
      </div>

      {/* 3 Clean White Pricing Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8 max-w-6xl mx-auto w-full items-stretch">
        {/* 1. STANDARD CARD */}
        <div
          onClick={() => onSelectPlan?.('starter')}
          className={`bg-white dark:bg-[#161618] rounded-3xl border transition-all duration-200 flex flex-col justify-between p-7 sm:p-8 relative ${
            selectedPlan === 'starter'
              ? 'border-slate-400 dark:border-slate-500 shadow-md ring-2 ring-slate-200 dark:ring-white/10'
              : 'border-slate-200/90 dark:border-white/10 shadow-sm hover:shadow-md hover:border-slate-300'
          }`}
        >
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold text-slate-900 dark:text-white">Free</h3>
              {isCurrentPlan('starter') && (
                <span className="text-[10px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-white/10 text-slate-600 dark:text-slate-300 px-2.5 py-1 rounded-full border border-slate-200 dark:border-white/10">
                  Active Plan
                </span>
              )}
            </div>

            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6 min-h-[40px] leading-relaxed">
              Smart execution & journaling for beginner traders learning discipline.
            </p>

            <div className="flex items-baseline gap-1.5 mb-2">
              <RunningNumber value={0} prefix="₹" className="text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight" />
              <span className="text-sm font-medium text-slate-500 dark:text-slate-400">forever</span>
            </div>
            <div className="text-xs text-slate-400 dark:text-slate-500 mb-6 font-medium">
              Free forever · No credit card required
            </div>

            <button
              onClick={(e) => {
                e.stopPropagation();
                handleAction('starter');
              }}
              disabled={getButtonConfig('starter').disabled || processingPlan !== null}
              className={`w-full py-3.5 px-4 rounded-full text-sm font-bold transition-all flex items-center justify-center gap-2 ${
                getButtonConfig('starter').className
              }`}
            >
              {processingPlan === 'starter' ? (
                <Loader2 size={16} className="animate-spin" />
              ) : isCurrentPlan('starter') ? (
                <CheckCircle2 size={16} className="text-emerald-500" />
              ) : null}
              {processingPlan === 'starter' ? 'Updating Plan...' : getButtonConfig('starter').label}
            </button>
          </div>

          {renderFeatureList(starterFeatures, starterExpanded, () => setStarterExpanded(!starterExpanded))}
        </div>

        {/* 2. PRO CARD (MOST POPULAR) */}
        <div
          onClick={() => onSelectPlan?.('pro')}
          className={`bg-white dark:bg-[#161618] rounded-3xl border-2 transition-all duration-200 flex flex-col justify-between p-7 sm:p-8 relative ${
            selectedPlan === 'pro' || !selectedPlan
              ? 'border-blue-600 shadow-xl ring-4 ring-blue-50 dark:ring-blue-950/30 md:-translate-y-1'
              : 'border-slate-200/90 dark:border-white/10 shadow-sm hover:shadow-md'
          }`}
        >
          {/* Badge */}
          <div className="absolute -top-3.5 right-6 px-3 py-1 bg-blue-600 text-white text-[11px] font-bold uppercase tracking-wider rounded-full shadow-sm flex items-center gap-1">
            <Sparkles size={12} /> Most Popular
          </div>

          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold text-slate-900 dark:text-white flex items-center gap-2">
                Pro
              </h3>
              {isCurrentPlan('pro') && (
                <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 px-2.5 py-1 rounded-full border border-emerald-200 dark:border-emerald-800">
                  Active Plan
                </span>
              )}
            </div>

            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6 min-h-[40px] leading-relaxed">
              For active traders seeking automated risk controls & real-time AI trade coaching.
            </p>

            <div className="flex items-baseline gap-1.5 mb-2">
              <RunningNumber
                value={billingInterval === 'monthly' ? 1399 : 1119}
                prefix="₹"
                className="text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight tabular-nums"
              />
              <span className="text-sm font-medium text-slate-500 dark:text-slate-400">{prices.pro.period}</span>
            </div>
            <div className="text-xs text-blue-600 dark:text-blue-500 mb-6 font-semibold flex items-center gap-1">
              {billingInterval === 'monthly' ? (
                <span>Billed monthly</span>
              ) : (
                <span>
                  Billed annually (<RunningNumber value={13428} prefix="₹" /> / year)
                </span>
              )}
            </div>

            <button
              onClick={(e) => {
                e.stopPropagation();
                handleAction('pro');
              }}
              disabled={getButtonConfig('pro').disabled || processingPlan !== null}
              className={`w-full py-3.5 px-4 rounded-full text-sm font-bold transition-all flex items-center justify-center gap-2 ${
                getButtonConfig('pro').className
              }`}
            >
              {processingPlan === 'pro' ? (
                <Loader2 size={16} className="animate-spin" />
              ) : isCurrentPlan('pro') ? (
                <CheckCircle2 size={16} className="text-emerald-500" />
              ) : null}
              {processingPlan === 'pro' ? 'Opening Razorpay...' : getButtonConfig('pro').label}
            </button>
          </div>

          {renderFeatureList(proFeatures, proExpanded, () => setProExpanded(!proExpanded))}
        </div>

        {/* 3. ELITE CARD */}
        <div
          onClick={() => onSelectPlan?.('elite')}
          className={`bg-white dark:bg-[#161618] rounded-3xl border transition-all duration-200 flex flex-col justify-between p-7 sm:p-8 relative ${
            selectedPlan === 'elite'
              ? 'border-slate-900 dark:border-orange-500 shadow-xl ring-2 ring-slate-200 dark:ring-orange-950/30'
              : 'border-slate-200/90 dark:border-white/10 shadow-sm hover:shadow-md hover:border-slate-300'
          }`}
        >
          <div>
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-xl font-bold text-slate-900 dark:text-white">Elite</h3>
              {isCurrentPlan('elite') ? (
                <span className="text-[10px] font-bold uppercase tracking-wider bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 px-2.5 py-1 rounded-full border border-emerald-200 dark:border-emerald-800">
                  Active Plan
                </span>
              ) : (
                <span className="text-[10px] font-bold uppercase tracking-wider bg-slate-100 dark:bg-white/10 text-slate-700 dark:text-slate-300 px-2.5 py-1 rounded-full border border-slate-200 dark:border-white/10">
                  Full Power
                </span>
              )}
            </div>

            <p className="text-sm text-slate-500 dark:text-slate-400 mb-6 min-h-[40px] leading-relaxed">
              For prop traders, mentors, and automation users scaling multiple broker portfolios.
            </p>

            <div className="flex items-baseline gap-1.5 mb-2">
              <RunningNumber
                value={billingInterval === 'monthly' ? 2799 : 2239}
                prefix="₹"
                className="text-4xl font-extrabold text-slate-900 dark:text-white tracking-tight tabular-nums"
              />
              <span className="text-sm font-medium text-slate-500 dark:text-slate-400">{prices.elite.period}</span>
            </div>
            <div className="text-xs text-orange-600 dark:text-orange-500 mb-6 font-semibold flex items-center gap-1">
              {billingInterval === 'monthly' ? (
                <span>Billed monthly</span>
              ) : (
                <span>
                  Billed annually (<RunningNumber value={26868} prefix="₹" /> / year)
                </span>
              )}
            </div>

            <button
              onClick={(e) => {
                e.stopPropagation();
                handleAction('elite');
              }}
              disabled={getButtonConfig('elite').disabled || processingPlan !== null}
              className={`w-full py-3.5 px-4 rounded-full text-sm font-bold transition-all flex items-center justify-center gap-2 ${
                getButtonConfig('elite').className
              }`}
            >
              {processingPlan === 'elite' ? (
                <Loader2 size={16} className="animate-spin" />
              ) : isCurrentPlan('elite') ? (
                <CheckCircle2 size={16} className="text-emerald-500" />
              ) : null}
              {processingPlan === 'elite' ? 'Opening Razorpay...' : getButtonConfig('elite').label}
            </button>
          </div>

          {renderFeatureList(eliteFeatures, eliteExpanded, () => setEliteExpanded(!eliteExpanded))}
        </div>
      </div>
    </div>
  );
}
export default PricingCards;
