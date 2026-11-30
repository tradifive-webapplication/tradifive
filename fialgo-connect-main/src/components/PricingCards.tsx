import { RunningNumber } from '@/components/ui/RunningNumber';
import React, { useState, useEffect } from 'react';
import { Check, CheckCircle2, Sparkles, X, Info, Loader2, Tag } from 'lucide-react';
import { toast } from 'sonner';
import {
  readSystemSetting,
  readStoredCoupon,
  writeStoredCoupon,
  resolvePromoCode,
  getFeaturedPromoCode,
  COUPON_CHANGE_EVENT,
  type AppliedCoupon,
} from '@/lib/systemSettings';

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
  const [appliedCoupon, setAppliedCoupon] = useState<AppliedCoupon | null>(() => readStoredCoupon());
  const [featuredCoupon, setFeaturedCoupon] = useState<AppliedCoupon>({
    code: 'XMAS15',
    percentOff: 15,
    label: 'Winter Offer · 15% Off',
  });
  const [promoInput, setPromoInput] = useState('');
  const [applyingPromo, setApplyingPromo] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [val, feat] = await Promise.all([
          readSystemSetting<any>('pricing_config'),
          getFeaturedPromoCode('XMAS15'),
        ]);
        if (cancelled) return;
        if (feat) setFeaturedCoupon(feat);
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

    const onSync = () => setAppliedCoupon(readStoredCoupon());
    window.addEventListener(COUPON_CHANGE_EVENT, onSync);
    return () => {
      cancelled = true;
      window.removeEventListener(COUPON_CHANGE_EVENT, onSync);
    };
  }, []);

  const applyPromoCode = async (raw?: string) => {
    const candidate = (raw ?? promoInput).trim().toUpperCase();
    if (!candidate) {
      toast.error('Please enter a coupon code');
      return;
    }
    setApplyingPromo(true);
    try {
      const resolved = await resolvePromoCode(candidate);
      if (!resolved) {
        toast.error(`Coupon "${candidate}" is invalid or expired.`, {
          description: `Try ${featuredCoupon.code} for ${featuredCoupon.percentOff}% off.`,
        });
        return;
      }
      writeStoredCoupon(resolved);
      setPromoInput('');
      toast.success(`Coupon ${resolved.code} applied (${resolved.percentOff}% off)`);
    } finally {
      setApplyingPromo(false);
    }
  };

  const applyPct = (amount: number) =>
    appliedCoupon ? Math.max(1, Math.round(amount * (1 - appliedCoupon.percentOff / 100))) : amount;

  const proMonthlyEff = applyPct(priceCfg.pro_monthly_inr);
  const proAnnualEff = applyPct(priceCfg.pro_annual_inr);
  const eliteMonthlyEff = applyPct(priceCfg.elite_monthly_inr);
  const eliteAnnualEff = applyPct(priceCfg.elite_annual_inr);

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
        className:
          plan === 'pro'
            ? 'bg-white/10 text-slate-300 font-semibold border border-white/15 cursor-default rounded-full'
            : 'bg-slate-100 dark:bg-white/10 text-slate-500 dark:text-slate-400 font-semibold border border-slate-200 dark:border-white/10 cursor-default rounded-full',
      };
    }

    if (targetRank < currentRank) {
      return {
        label: plan === 'starter' ? 'Downgrade to Free' : 'Downgrade to Pro',
        disabled: false,
        className:
          plan === 'pro'
            ? 'bg-white/10 hover:bg-white/15 text-white border border-white/20 font-semibold rounded-full'
            : 'bg-white hover:bg-slate-50 dark:bg-[#1E1E22] dark:hover:bg-[#25252A] text-slate-700 dark:text-slate-200 border border-slate-300 dark:border-white/15 font-semibold shadow-2xs rounded-full',
      };
    }

    if (plan === 'pro') {
      return {
        label: 'Upgrade to Pro',
        disabled: false,
        className:
          'tactile-blue-pill bg-[#2563EB] hover:bg-[#1D4ED8] text-white font-semibold shadow-[0_8px_22px_-6px_rgba(37,99,235,0.65)] active:scale-[0.985] rounded-full cursor-pointer',
      };
    }

    if (plan === 'elite') {
      return {
        label: 'Upgrade to Elite',
        disabled: false,
        className:
          'tactile-black-pill bg-slate-950 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-100 text-white dark:text-slate-950 font-semibold shadow-[0_8px_20px_-6px_rgba(15,23,42,0.45)] active:scale-[0.985] rounded-full cursor-pointer',
      };
    }

    return {
      label: 'Get Started Free',
      disabled: false,
      className:
        'bg-white hover:bg-slate-50 dark:bg-[#1A1C23] dark:hover:bg-[#22252F] text-slate-900 dark:text-white border border-slate-200 dark:border-white/15 hover:border-slate-300 font-semibold shadow-2xs active:scale-[0.985] rounded-full cursor-pointer',
    };
  };

  const renderFeatureList = (
    features: FeatureItem[],
    isExpanded: boolean,
    onToggle: () => void,
    variant: 'alabaster' | 'obsidian' | 'champagne' = 'alabaster'
  ) => {
    let visibleCount = 0;
    const visibleFeatures = [];
    for (const item of features) {
      if (!isExpanded && visibleCount >= 5) break;
      visibleFeatures.push(item);
      if (item.type === 'feature') visibleCount++;
    }

    const isObsidian = variant === 'obsidian';
    const isChampagne = variant === 'champagne';

    return (
      <div
        className={`flex flex-col flex-grow mt-6 pt-5 border-t ${
          isObsidian ? 'border-white/10' : 'border-slate-200/75 dark:border-white/10'
        }`}
      >
        <div className="space-y-2.5">
          {visibleFeatures.map((item, i) => {
            if (item.type === 'header') {
              return (
                <div
                  key={i}
                  className={`text-[10.5px] font-semibold uppercase tracking-[0.07em] ${
                    isObsidian ? 'text-slate-400' : 'text-slate-400 dark:text-slate-500'
                  } ${i !== 0 ? 'mt-3.5 pt-2' : ''}`}
                >
                  {item.text}
                </div>
              );
            }

            return (
              <div key={i} className="flex items-start gap-2.5">
                {item.included ? (
                  <div
                    className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                      isObsidian
                        ? 'bg-blue-500/20 text-blue-300'
                        : isChampagne
                        ? 'bg-amber-100 dark:bg-amber-950/60 text-amber-800 dark:text-amber-300'
                        : 'bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-400'
                    }`}
                  >
                    <Check size={10.5} strokeWidth={2.8} />
                  </div>
                ) : (
                  <div
                    className={`w-4 h-4 rounded-full flex items-center justify-center shrink-0 mt-0.5 ${
                      isObsidian
                        ? 'bg-white/10 text-slate-400'
                        : 'bg-slate-100 dark:bg-white/5 text-slate-400'
                    }`}
                  >
                    <X size={10} strokeWidth={2.5} />
                  </div>
                )}
                <span
                  className={`text-[13px] leading-snug ${
                    item.included
                      ? isObsidian
                        ? 'text-slate-200 font-normal'
                        : 'text-slate-600 dark:text-slate-300 font-normal'
                      : isObsidian
                      ? 'text-slate-500 line-through decoration-slate-600'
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
          className={`mt-5 text-[12px] font-semibold transition-colors text-left cursor-pointer ${
            isObsidian
              ? 'text-blue-300 hover:text-white'
              : isChampagne
              ? 'text-amber-700 hover:text-amber-900 dark:text-amber-400'
              : 'text-slate-500 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
          }`}
        >
          {isExpanded
            ? 'Show fewer features'
            : `View all ${features.filter((f) => f.type === 'feature').length} included features +`}
        </button>
      </div>
    );
  };

  return (
    <div className="flex flex-col w-full">
      {/* Centered Controls Stack: Billing Toggle + Unified Systemic Promo Bar */}
      <div className="flex flex-col items-center gap-3.5 mb-10 sm:mb-12 w-full">
        {/* Row 1: Billing interval switcher */}
        <div className="bg-slate-100/90 dark:bg-[#1A1C23] p-1 rounded-full inline-flex items-center gap-1 border border-slate-200/80 dark:border-white/10 shadow-2xs">
          <button
            type="button"
            onClick={() => handleBillingChange('monthly')}
            className={`px-4 sm:px-5 py-2 rounded-full text-xs font-semibold transition-all cursor-pointer ${
              billingInterval === 'monthly'
                ? 'bg-white dark:bg-[#272A35] text-slate-950 dark:text-white shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            Monthly billing
          </button>
          <button
            type="button"
            onClick={() => handleBillingChange('annually')}
            className={`px-4 sm:px-5 py-2 rounded-full text-xs font-semibold transition-all flex items-center gap-2 cursor-pointer ${
              billingInterval === 'annually'
                ? 'bg-white dark:bg-[#272A35] text-slate-950 dark:text-white shadow-sm'
                : 'text-slate-500 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white'
            }`}
          >
            <span>Annual billing</span>
            <span className="bg-emerald-50 dark:bg-emerald-950/70 text-emerald-700 dark:text-emerald-300 border border-emerald-200/80 dark:border-emerald-800/60 px-2 py-0.5 rounded-full text-[10px] font-mono font-bold">
              Save 20%
            </span>
          </button>
        </div>

        {/* Row 2: Unified Systemic Promo Code Bar */}
        <div className="w-full max-w-[460px] flex justify-center">
          {appliedCoupon ? (
            <div className="w-full flex items-center justify-between gap-3 rounded-2xl bg-emerald-50/90 dark:bg-emerald-950/35 border border-emerald-200 dark:border-emerald-800/60 px-4 py-2.5 text-xs">
              <div className="flex items-center gap-2.5 min-w-0">
                <span className="w-6 h-6 rounded-full bg-emerald-600 text-white inline-flex items-center justify-center shrink-0">
                  <Check size={13} strokeWidth={2.5} />
                </span>
                <div className="min-w-0">
                  <div className="font-semibold text-emerald-950 dark:text-emerald-200 truncate">
                    {appliedCoupon.code} applied · {appliedCoupon.percentOff}% off checkout
                  </div>
                  <div className="text-[11px] text-emerald-700 dark:text-emerald-400">
                    Discount automatically opens in Razorpay when you upgrade
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => writeStoredCoupon(null)}
                className="shrink-0 text-[11px] font-semibold text-emerald-800 dark:text-emerald-300 hover:underline cursor-pointer"
              >
                Remove
              </button>
            </div>
          ) : (
            <div className="w-full flex items-center gap-1.5 rounded-2xl bg-white dark:bg-[#16171D] border border-slate-200/90 dark:border-white/10 p-1.5 pl-3 shadow-[0_2px_10px_rgba(15,23,42,0.04)]">
              <Tag size={13.5} className="text-slate-400 shrink-0" />
              <input
                type="text"
                value={promoInput}
                onChange={(e) => setPromoInput(e.target.value.toUpperCase())}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    applyPromoCode();
                  }
                }}
                placeholder="Enter promo code"
                className="flex-1 min-w-0 bg-transparent text-xs font-medium text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none uppercase tracking-wider"
              />
              <button
                type="button"
                onClick={() => applyPromoCode(featuredCoupon.code)}
                disabled={applyingPromo}
                className="shrink-0 rounded-xl bg-blue-50 dark:bg-blue-950/50 hover:bg-blue-100 dark:hover:bg-blue-900/50 border border-blue-200/80 dark:border-blue-800/60 px-2.5 py-1.5 text-[11px] font-semibold text-blue-700 dark:text-blue-300 transition-colors cursor-pointer"
                title={`Apply ${featuredCoupon.code} (${featuredCoupon.percentOff}% off)`}
              >
                Use {featuredCoupon.code} · {featuredCoupon.percentOff}%
              </button>
              <button
                type="button"
                onClick={() => applyPromoCode()}
                disabled={applyingPromo}
                className="shrink-0 rounded-xl bg-slate-950 dark:bg-white text-white dark:text-slate-950 px-3.5 py-1.5 text-[11.5px] font-semibold hover:opacity-90 disabled:opacity-50 cursor-pointer transition-opacity"
              >
                {applyingPromo ? '...' : 'Apply'}
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 3 Luxury Architectural Pricing Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-6 max-w-6xl mx-auto w-full items-stretch">
        {/* 1. STARTER CARD (ALABASTER) */}
        <div
          onClick={() => onSelectPlan?.('starter')}
          className={`bg-[#FAFAFC] dark:bg-[#14151A] rounded-[26px] border transition-all duration-200 flex flex-col justify-between p-6 sm:p-7 relative cursor-pointer ${
            selectedPlan === 'starter'
              ? 'border-slate-400 dark:border-slate-500 shadow-md ring-2 ring-slate-200/70 dark:ring-white/10'
              : 'border-slate-200/90 dark:border-white/10 hover:bg-white dark:hover:bg-[#181A20] shadow-[0_12px_32px_-16px_rgba(15,23,42,0.06)]'
          }`}
        >
          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="text-[21px] font-bold tracking-tight text-slate-950 dark:text-white">Starter</h3>
              <span className="px-2.5 py-0.5 rounded-full text-[10.5px] font-mono font-semibold tracking-wide bg-white dark:bg-white/10 border border-slate-200 dark:border-white/10 text-slate-500 dark:text-slate-300">
                {isCurrentPlan('starter') ? 'Active Plan' : 'Foundation'}
              </span>
            </div>

            <p className="text-[13px] text-slate-500 dark:text-slate-400 mb-5 min-h-[42px] leading-relaxed">
              Essential journaling and manual risk tracking for building daily discipline.
            </p>

            <div className="flex items-baseline gap-1.5 mb-1.5">
              <RunningNumber
                value={0}
                prefix="₹"
                className="text-[38px] font-bold text-slate-950 dark:text-white tracking-[-0.03em] tabular-nums leading-none"
              />
              <span className="text-[13px] font-medium text-slate-500 dark:text-slate-400">forever</span>
            </div>
            <div className="text-[11.5px] text-slate-400 dark:text-slate-500 mb-5 font-medium">
              Free forever · No credit card required
            </div>

            <button
              onClick={(e) => {
                e.stopPropagation();
                handleAction('starter');
              }}
              disabled={getButtonConfig('starter').disabled || processingPlan !== null}
              className={`w-full h-11 px-4 text-[13px] transition-all flex items-center justify-center gap-2 ${
                getButtonConfig('starter').className
              }`}
            >
              {processingPlan === 'starter' ? (
                <Loader2 size={15} className="animate-spin" />
              ) : isCurrentPlan('starter') ? (
                <CheckCircle2 size={15} className="text-emerald-600" />
              ) : null}
              {processingPlan === 'starter' ? 'Updating Plan...' : getButtonConfig('starter').label}
            </button>
          </div>

          {renderFeatureList(starterFeatures, starterExpanded, () => setStarterExpanded(!starterExpanded), 'alabaster')}
        </div>

        {/* 2. PRO CARD (OBSIDIAN FLAGSHIP) */}
        <div
          onClick={() => onSelectPlan?.('pro')}
          className={`bg-[#0B0F19] text-white rounded-[26px] border transition-all duration-200 flex flex-col justify-between p-6 sm:p-7 relative cursor-pointer lg:-my-2.5 lg:py-9 ${
            selectedPlan === 'pro' || !selectedPlan
              ? 'border-blue-500/50 shadow-[0_32px_70px_-20px_rgba(11,15,25,0.55)] ring-1 ring-blue-500/30'
              : 'border-slate-800 shadow-[0_28px_60px_-22px_rgba(11,15,25,0.48)] hover:border-slate-700'
          }`}
        >
          {/* Subtle top azure specular light */}
          <div aria-hidden="true" className="pointer-events-none absolute inset-0 rounded-[26px] overflow-hidden">
            <div className="absolute -top-24 left-1/2 -translate-x-1/2 w-72 h-44 rounded-full bg-blue-600/20 blur-3xl" />
            <div className="absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-blue-400/55 to-transparent" />
          </div>

          <div className="relative z-10">
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="text-[21px] font-bold tracking-tight text-white">Pro</h3>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-mono font-semibold tracking-wide border ${
                  isCurrentPlan('pro')
                    ? 'bg-emerald-500/20 border-emerald-400/40 text-emerald-300'
                    : 'bg-blue-500/15 border-blue-400/30 text-blue-300'
                }`}
              >
                {isCurrentPlan('pro') ? 'Active Plan' : 'Most Chosen'}
              </span>
            </div>

            <p className="text-[13px] text-slate-300 mb-5 min-h-[42px] leading-relaxed">
              Automated broker sync, active Revenge-Trade Shield, and daily AI debriefs.
            </p>

            <div className="flex items-baseline gap-2 mb-1.5">
              {appliedCoupon && (
                <span className="text-[18px] font-medium text-slate-500 line-through tabular-nums">
                  ₹{(billingInterval === 'monthly' ? priceCfg.pro_monthly_inr : priceCfg.pro_annual_inr).toLocaleString('en-IN')}
                </span>
              )}
              <RunningNumber
                value={billingInterval === 'monthly' ? proMonthlyEff : proAnnualEff}
                prefix="₹"
                className="text-[38px] font-bold text-white tracking-[-0.03em] tabular-nums leading-none"
              />
              <span className="text-[13px] font-medium text-slate-400">{prices.pro.period}</span>
            </div>
            <div className="text-[11.5px] text-blue-300 mb-5 font-medium flex items-center gap-1">
              {billingInterval === 'monthly' ? (
                <span>
                  {appliedCoupon
                    ? `${appliedCoupon.code} applied · Save ₹${(priceCfg.pro_monthly_inr - proMonthlyEff).toLocaleString('en-IN')}/mo`
                    : 'Billed monthly · Cancel anytime'}
                </span>
              ) : (
                <span>
                  Billed <RunningNumber value={proAnnualEff * 12} prefix="₹" /> yearly
                  {appliedCoupon ? ` · ${appliedCoupon.code} active` : ''}
                </span>
              )}
            </div>

            <button
              onClick={(e) => {
                e.stopPropagation();
                handleAction('pro');
              }}
              disabled={getButtonConfig('pro').disabled || processingPlan !== null}
              className={`w-full h-11 px-4 text-[13px] transition-all flex items-center justify-center gap-2 ${
                getButtonConfig('pro').className
              }`}
            >
              {processingPlan === 'pro' ? (
                <Loader2 size={15} className="animate-spin" />
              ) : isCurrentPlan('pro') ? (
                <CheckCircle2 size={15} className="text-emerald-400" />
              ) : null}
              {processingPlan === 'pro' ? 'Opening Razorpay...' : getButtonConfig('pro').label}
            </button>
          </div>

          <div className="relative z-10 flex flex-col flex-grow">
            {renderFeatureList(proFeatures, proExpanded, () => setProExpanded(!proExpanded), 'obsidian')}
          </div>
        </div>

        {/* 3. ELITE CARD (CHAMPAGNE PRIVATE DESK) */}
        <div
          onClick={() => onSelectPlan?.('elite')}
          className={`bg-gradient-to-b from-[#FFFCF5] via-white to-white dark:from-[#1A1712] dark:via-[#141418] dark:to-[#141418] rounded-[26px] border transition-all duration-200 flex flex-col justify-between p-6 sm:p-7 relative cursor-pointer ${
            selectedPlan === 'elite'
              ? 'border-amber-400/80 dark:border-amber-500/60 shadow-[0_22px_52px_-16px_rgba(180,83,9,0.18)] ring-2 ring-amber-400/20'
              : 'border-amber-300/65 dark:border-amber-500/25 ring-1 ring-amber-400/15 shadow-[0_20px_48px_-18px_rgba(180,83,9,0.1)] hover:border-amber-400/80'
          }`}
        >
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-amber-400/70 to-transparent"
          />

          <div>
            <div className="flex items-center justify-between gap-2 mb-3">
              <h3 className="text-[21px] font-bold tracking-tight text-slate-950 dark:text-white">Elite</h3>
              <span
                className={`px-2.5 py-0.5 rounded-full text-[10.5px] font-mono font-semibold tracking-wide border ${
                  isCurrentPlan('elite')
                    ? 'bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300'
                    : 'bg-amber-50 dark:bg-amber-950/40 border-amber-200/80 dark:border-amber-500/30 text-amber-800 dark:text-amber-300'
                }`}
              >
                {isCurrentPlan('elite') ? 'Active Plan' : 'Private Desk'}
              </span>
            </div>

            <p className="text-[13px] text-slate-500 dark:text-slate-400 mb-5 min-h-[42px] leading-relaxed">
              Multi-account execution protection, WhatsApp alerts, and VIP channel reach.
            </p>

            <div className="flex items-baseline gap-2 mb-1.5">
              {appliedCoupon && (
                <span className="text-[18px] font-medium text-slate-400 line-through tabular-nums">
                  ₹{(billingInterval === 'monthly' ? priceCfg.elite_monthly_inr : priceCfg.elite_annual_inr).toLocaleString('en-IN')}
                </span>
              )}
              <RunningNumber
                value={billingInterval === 'monthly' ? eliteMonthlyEff : eliteAnnualEff}
                prefix="₹"
                className="text-[38px] font-bold text-slate-950 dark:text-white tracking-[-0.03em] tabular-nums leading-none"
              />
              <span className="text-[13px] font-medium text-slate-500 dark:text-slate-400">{prices.elite.period}</span>
            </div>
            <div className="text-[11.5px] text-amber-700 dark:text-amber-400 mb-5 font-medium flex items-center gap-1">
              {billingInterval === 'monthly' ? (
                <span>
                  {appliedCoupon
                    ? `${appliedCoupon.code} applied · Save ₹${(priceCfg.elite_monthly_inr - eliteMonthlyEff).toLocaleString('en-IN')}/mo`
                    : 'Billed monthly · Cancel anytime'}
                </span>
              ) : (
                <span>
                  Billed <RunningNumber value={eliteAnnualEff * 12} prefix="₹" /> yearly
                  {appliedCoupon ? ` · ${appliedCoupon.code} active` : ''}
                </span>
              )}
            </div>

            <button
              onClick={(e) => {
                e.stopPropagation();
                handleAction('elite');
              }}
              disabled={getButtonConfig('elite').disabled || processingPlan !== null}
              className={`w-full h-11 px-4 text-[13px] transition-all flex items-center justify-center gap-2 ${
                getButtonConfig('elite').className
              }`}
            >
              {processingPlan === 'elite' ? (
                <Loader2 size={15} className="animate-spin" />
              ) : isCurrentPlan('elite') ? (
                <CheckCircle2 size={15} className="text-emerald-500" />
              ) : null}
              {processingPlan === 'elite' ? 'Opening Razorpay...' : getButtonConfig('elite').label}
            </button>
          </div>

          {renderFeatureList(eliteFeatures, eliteExpanded, () => setEliteExpanded(!eliteExpanded), 'champagne')}
        </div>
      </div>
    </div>
  );
}
export default PricingCards;
