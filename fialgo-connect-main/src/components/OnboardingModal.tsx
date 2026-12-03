import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronRight,
  ChevronLeft,
  ShieldCheck,
  BarChart3,
  Sparkles,
  Users,
  Trophy,
  X,
  CheckCircle2,
  Flame,
  MessageSquare,
  ArrowUpRight,
  Bot,
  CalendarDays,
} from "lucide-react";
import { VerifiedBadge } from "./VerifiedBadge";

interface OnboardingModalProps {
  onComplete: () => void;
  userId?: string;
}

export const OPEN_TOUR_EVENT = "tradifive:open-tour";

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

export const OnboardingModal = ({ onComplete, userId }: OnboardingModalProps) => {
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(0);
  const [isVisible, setIsVisible] = useState(false);

  useEffect(() => {
    if (!userId) return;
    const userKey = `tradifive_onboarding_seen_${userId}`;
    const hasSeen = localStorage.getItem(userKey);
    if (!hasSeen) {
      const timer = setTimeout(() => setIsVisible(true), 900);
      return () => clearTimeout(timer);
    }
  }, [userId]);

  useEffect(() => {
    const onOpenTour = () => {
      setCurrentStep(0);
      setIsVisible(true);
    };
    window.addEventListener(OPEN_TOUR_EVENT, onOpenTour);
    return () => window.removeEventListener(OPEN_TOUR_EVENT, onOpenTour);
  }, []);

  const handleComplete = useCallback(() => {
    setIsVisible(false);
    if (userId) {
      try {
        localStorage.setItem(`tradifive_onboarding_seen_${userId}`, "true");
      } catch {
        // ignore storage errors
      }
    }
    onComplete();
  }, [userId, onComplete]);

  const steps = [
    {
      id: "journal",
      badge: "01 · Smart Journal & Analytics",
      title: "Welcome to TradiFive",
      subtitle: "Your complete trading OS — journal, risk protection, AI coach, and community in one clean workspace.",
      highlights: [
        "Auto-sync MT5 trades or log manual setups in seconds",
        "Visual P&L calendar, R-multiples, win rate & profit factor",
        "Export clean PDF & CSV performance statements anytime",
      ],
      route: "/journal",
      routeLabel: "Open Trade Journal",
      accentClass: "from-blue-50 to-indigo-50/80 dark:from-blue-950/30 dark:to-indigo-950/20",
      icon: BarChart3,
      preview: (
        <div className="w-full max-w-[320px] rounded-2xl bg-white dark:bg-[#16171D] border border-slate-200/90 dark:border-white/10 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.12)] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-blue-600 text-white flex items-center justify-center">
                <CalendarDays size={14} />
              </div>
              <div>
                <div className="text-[11px] font-bold text-slate-900 dark:text-white">Performance Overview</div>
                <div className="text-[9.5px] text-slate-400">Live Synced Journal</div>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 border border-emerald-200 dark:border-emerald-500/30 text-[10px] font-mono font-bold text-emerald-700 dark:text-emerald-300">
              +$2,480
            </span>
          </div>
          <div className="grid grid-cols-3 gap-2">
            {[
              { label: "Win Rate", val: "68%" },
              { label: "Profit Factor", val: "2.42" },
              { label: "Discipline", val: "94%" },
            ].map((s) => (
              <div key={s.label} className="rounded-xl bg-slate-50 dark:bg-white/[0.04] border border-slate-200/60 dark:border-white/[0.06] p-2">
                <div className="text-[9px] text-slate-400">{s.label}</div>
                <div className="text-[13px] font-bold font-mono text-slate-900 dark:text-white tabular-nums mt-0.5">{s.val}</div>
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-1 pt-1">
            {[
              { d: "1", pos: true },
              { d: "2", pos: true },
              { d: "3", pos: false },
              { d: "4", pos: true },
              { d: "5", pos: null },
              { d: "6", pos: true },
              { d: "7", pos: true },
            ].map((c) => (
              <div
                key={c.d}
                className={`h-7 rounded-md flex items-center justify-center text-[10px] font-bold ${
                  c.pos === true
                    ? "bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-200/70 dark:border-emerald-500/20"
                    : c.pos === false
                    ? "bg-rose-50 dark:bg-rose-500/15 text-rose-600 dark:text-rose-300 border border-rose-200/70 dark:border-rose-500/20"
                    : "bg-slate-50 dark:bg-white/[0.03] text-slate-400 border border-slate-200/50 dark:border-white/[0.05]"
                }`}
              >
                {c.d}
              </div>
            ))}
          </div>
        </div>
      ),
    },
    {
      id: "risk",
      badge: "02 · Risk Guard & Tilt Shield",
      title: "Protect Your Capital",
      subtitle: "Stop revenge trading before it happens with automated drawdown limits, cooldown locks, and rule checklists.",
      highlights: [
        "Set custom Daily Drawdown & Max Loss Limits",
        "Auto-triggered Post-Loss Cooldown prevents tilt",
        "Pre-market discipline checklist keeps every session structured",
      ],
      route: "/risk-guard",
      routeLabel: "Configure Risk Guard",
      accentClass: "from-rose-50 to-amber-50/70 dark:from-rose-950/30 dark:to-amber-950/20",
      icon: ShieldCheck,
      preview: (
        <div className="w-full max-w-[320px] rounded-2xl bg-white dark:bg-[#16171D] border border-slate-200/90 dark:border-white/10 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.12)] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-rose-500/15 text-rose-600 dark:text-rose-400 flex items-center justify-center">
                <ShieldCheck size={15} />
              </div>
              <span className="text-[11.5px] font-bold text-slate-900 dark:text-white">Risk Guard Active</span>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[9.5px] font-bold">
              ARMED
            </span>
          </div>
          <div className="space-y-2">
            {[
              { label: "Daily Drawdown Limit", value: "0.8% / 3.0%", pct: 27, bar: "bg-emerald-500" },
              { label: "Post-Loss Cooldown", value: "30 mins", pct: 100, bar: "bg-blue-500" },
              { label: "Max Trades Today", value: "2 / 4", pct: 50, bar: "bg-amber-500" },
            ].map((item) => (
              <div key={item.label} className="rounded-xl bg-slate-50 dark:bg-white/[0.04] p-2.5">
                <div className="flex items-center justify-between text-[10px] mb-1.5">
                  <span className="font-medium text-slate-600 dark:text-slate-300">{item.label}</span>
                  <span className="font-mono font-bold text-slate-900 dark:text-white">{item.value}</span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-white/10 overflow-hidden">
                  <div className={`h-full rounded-full ${item.bar}`} style={{ width: `${item.pct}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>
      ),
    },
    {
      id: "ai",
      badge: "03 · TradiFive AI Coach",
      title: "Your Personal AI Copilot",
      subtitle: "Get instant post-trade debriefs, pattern diagnostics, and discipline coaching backed by your own trade history.",
      highlights: [
        "Analyzes your best & worst sessions, R:R, and rule adherence",
        "Daily & weekly coaching insights tailored to your style",
        "Speaks your preferred language (English, हिन्दी, ಕನ್ನಡ, + more)",
      ],
      route: "/ai-coach",
      routeLabel: "Open AI Coach",
      accentClass: "from-indigo-50 to-sky-50/80 dark:from-indigo-950/30 dark:to-sky-950/20",
      icon: Bot,
      preview: (
        <div className="w-full max-w-[320px] rounded-2xl bg-white dark:bg-[#16171D] border border-slate-200/90 dark:border-white/10 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.12)] p-4 space-y-2.5">
          <div className="flex items-center gap-2 pb-2 border-b border-slate-100 dark:border-white/[0.06]">
            <div className="w-7 h-7 rounded-lg bg-slate-950 dark:bg-blue-600 text-white flex items-center justify-center">
              <Sparkles size={13} />
            </div>
            <div>
              <div className="text-[11px] font-bold text-slate-900 dark:text-white">TradiFive AI Coach</div>
              <div className="text-[9.5px] text-emerald-600 dark:text-emerald-400 font-medium">Synced with your trades</div>
            </div>
          </div>
          <div className="rounded-xl bg-slate-100 dark:bg-white/[0.05] px-3 py-2 text-[10.5px] text-slate-700 dark:text-slate-300 w-fit ml-auto">
            Why did my win rate drop this week?
          </div>
          <div className="rounded-xl bg-blue-50 dark:bg-blue-500/15 border border-blue-200/70 dark:border-blue-500/25 px-3 py-2.5 text-[10.5px] text-slate-800 dark:text-slate-200 leading-relaxed">
            <span className="font-bold text-blue-700 dark:text-blue-300 block mb-0.5">AI Insight</span>
            Your London open setups averaged <strong>+2.1R (74% win)</strong>, while late NY re-entries dropped to <strong>0.4R</strong>. Enable a 20m cooldown after losses.
          </div>
        </div>
      ),
    },
    {
      id: "community",
      badge: "04 · Community, Channels & DMs",
      title: "Trade With Verified Peers",
      subtitle: "Share real setups from your journal, join signal & mentor channels, and chat directly with disciplined traders.",
      highlights: [
        "Home Feed & Discover page with verified trader profiles",
        "Public & Private Channels plus direct Inbox messaging",
        "Earn verified green checkmarks & showcase your track record",
      ],
      route: "/discover",
      routeLabel: "Explore Community",
      accentClass: "from-emerald-50 to-teal-50/70 dark:from-emerald-950/30 dark:to-teal-950/20",
      icon: Users,
      preview: (
        <div className="w-full max-w-[320px] rounded-2xl bg-white dark:bg-[#16171D] border border-slate-200/90 dark:border-white/10 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.12)] p-4 space-y-2.5">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-full bg-slate-900 text-white text-[10px] font-bold flex items-center justify-center">
                TF
              </div>
              <div>
                <div className="flex items-center gap-1">
                  <span className="text-[11.5px] font-bold text-slate-900 dark:text-white">TradiFive Official</span>
                  <VerifiedBadge size={13} />
                </div>
                <div className="text-[9.5px] text-slate-400">@tradifive · #NYOpen</div>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-emerald-50 dark:bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 text-[9.5px] font-mono font-bold">
              +2.4R
            </span>
          </div>
          <p className="text-[10.5px] text-slate-600 dark:text-slate-300 leading-relaxed">
            Waited for 5m sweep confirmation before entry. Zero impulse clicks today.
          </p>
          <div className="flex items-center justify-between pt-2 border-t border-slate-100 dark:border-white/[0.06] text-[10px] text-slate-500">
            <span className="inline-flex items-center gap-1 font-medium">
              <MessageSquare size={11} /> #ny-open-channel
            </span>
            <span className="text-emerald-600 dark:text-emerald-400 font-semibold">38 active</span>
          </div>
        </div>
      ),
    },
    {
      id: "gamification",
      badge: "05 · Competitions, XP & Broker Sync",
      title: "Level Up Your Discipline",
      subtitle: "Connect MT5 for automated sync, earn Discipline XP & streaks, and climb verified trading competitions.",
      highlights: [
        "Connect MetaTrader 5 (MT5) for automatic real-time trade sync",
        "Earn XP & maintain daily streaks for disciplined execution",
        "Compete in leaderboards & unlock Rewards & Elite perks",
      ],
      route: "/competitions",
      routeLabel: "View Competitions",
      accentClass: "from-amber-50 to-orange-50/70 dark:from-amber-950/30 dark:to-orange-950/20",
      icon: Trophy,
      preview: (
        <div className="w-full max-w-[320px] rounded-2xl bg-[#0B0F19] text-white border border-slate-800 shadow-[0_20px_50px_-15px_rgba(15,23,42,0.35)] p-4 space-y-3">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-amber-500/15 border border-amber-400/35 flex items-center justify-center text-amber-300">
                <Trophy size={17} />
              </div>
              <div>
                <div className="text-[9.5px] font-mono font-bold uppercase text-emerald-400">Active Challenge</div>
                <div className="text-[12.5px] font-bold">Discipline Sprint · 7D</div>
              </div>
            </div>
            <span className="px-2 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/30 text-amber-300 text-[10px] font-mono font-bold">
              +1,450 XP
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div className="rounded-xl bg-white/[0.05] border border-white/[0.08] p-2.5">
              <div className="text-[9px] text-slate-400">Current Streak</div>
              <div className="text-[13px] font-bold flex items-center gap-1 mt-0.5">
                <Flame size={13} className="text-amber-400" /> 14 Days
              </div>
            </div>
            <div className="rounded-xl bg-white/[0.05] border border-white/[0.08] p-2.5">
              <div className="text-[9px] text-slate-400">MT5 Auto-Sync</div>
              <div className="text-[12px] font-bold text-emerald-400 mt-0.5">Ready to Link</div>
            </div>
          </div>
        </div>
      ),
    },
  ];

  const handleNext = useCallback(() => {
    if (currentStep < steps.length - 1) {
      setCurrentStep((s) => s + 1);
    } else {
      handleComplete();
    }
  }, [currentStep, steps.length, handleComplete]);

  const handleBack = useCallback(() => {
    if (currentStep > 0) setCurrentStep((s) => s - 1);
  }, [currentStep]);

  useEffect(() => {
    if (!isVisible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") handleComplete();
      else if (e.key === "ArrowRight") handleNext();
      else if (e.key === "ArrowLeft") handleBack();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isVisible, handleComplete, handleNext, handleBack]);

  if (!isVisible) return null;

  const step = steps[currentStep];
  const StepIcon = step.icon;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[220] flex items-center justify-center p-4 sm:p-6">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="absolute inset-0 bg-slate-950/60 backdrop-blur-md"
          onClick={handleComplete}
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.95, y: 16 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.95, y: 16 }}
          transition={{ duration: 0.3, ease: EASE_OUT }}
          className="relative w-full max-w-4xl bg-white dark:bg-[#16171C] rounded-[28px] shadow-[0_32px_90px_-20px_rgba(15,23,42,0.4)] overflow-hidden flex flex-col md:flex-row border border-slate-200/80 dark:border-white/10"
        >
          {/* Close button */}
          <button
            type="button"
            onClick={handleComplete}
            aria-label="Close onboarding tour"
            className="absolute top-4 right-4 z-30 w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.07] dark:hover:bg-white/[0.12] flex items-center justify-center text-slate-500 dark:text-slate-300 transition-colors cursor-pointer"
          >
            <X size={15} />
          </button>

          {/* Left Visual Interactive Preview Stage */}
          <div
            className={`relative w-full md:w-[46%] min-h-[260px] md:min-h-[450px] bg-gradient-to-br ${step.accentClass} p-6 flex flex-col items-center justify-center border-b md:border-b-0 md:border-r border-slate-200/70 dark:border-white/[0.07] overflow-hidden`}
          >
            <AnimatePresence mode="wait">
              <motion.div
                key={step.id}
                initial={{ opacity: 0, y: 14, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -12, scale: 0.97 }}
                transition={{ duration: 0.25, ease: EASE_OUT }}
                className="w-full flex justify-center"
              >
                {step.preview}
              </motion.div>
            </AnimatePresence>

            {/* Step Dots */}
            <div className="flex items-center gap-1.5 mt-6">
              {steps.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setCurrentStep(idx)}
                  aria-label={`Go to step ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    idx === currentStep
                      ? "w-6 bg-slate-900 dark:bg-white"
                      : "w-1.5 bg-slate-300 dark:bg-white/25 hover:bg-slate-400"
                  }`}
                />
              ))}
            </div>
          </div>

          {/* Right Editorial Content & Navigation */}
          <div className="flex-1 p-6 sm:p-8 flex flex-col justify-between">
            <AnimatePresence mode="wait">
              <motion.div
                key={step.id}
                initial={{ opacity: 0, x: 10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.22, ease: EASE_OUT }}
              >
                <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-slate-100 dark:bg-white/[0.07] text-[10.5px] font-mono font-bold uppercase tracking-wider text-slate-600 dark:text-slate-300 mb-3">
                  <StepIcon size={12} className="text-blue-600 dark:text-blue-400" />
                  <span>{step.badge}</span>
                </div>

                <h2 className="text-2xl font-bold tracking-tight text-slate-950 dark:text-white leading-tight">
                  {step.title}
                </h2>
                <p className="text-[13.5px] text-slate-600 dark:text-slate-400 leading-relaxed mt-2">
                  {step.subtitle}
                </p>

                <ul className="mt-5 space-y-2.5">
                  {step.highlights.map((item) => (
                    <li
                      key={item}
                      className="flex items-start gap-2.5 text-[12.5px] text-slate-700 dark:text-slate-300"
                    >
                      <CheckCircle2 size={15} className="text-emerald-500 shrink-0 mt-0.5" />
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>

                <button
                  type="button"
                  onClick={() => {
                    handleComplete();
                    navigate(step.route);
                  }}
                  className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  <span>{step.routeLabel}</span>
                  <ArrowUpRight size={13} />
                </button>
              </motion.div>
            </AnimatePresence>

            {/* Footer Controls */}
            <div className="pt-6 mt-6 border-t border-slate-100 dark:border-white/[0.07] flex items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleComplete}
                className="text-xs font-medium text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-colors cursor-pointer"
              >
                Skip tour
              </button>

              <div className="flex items-center gap-2">
                {currentStep > 0 && (
                  <button
                    type="button"
                    onClick={handleBack}
                    className="h-9 px-3.5 rounded-full border border-slate-200 dark:border-white/10 text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.05] inline-flex items-center gap-1 transition-colors cursor-pointer"
                  >
                    <ChevronLeft size={14} />
                    <span>Back</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleNext}
                  className="h-9 px-5 rounded-full bg-slate-950 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-950 text-xs font-semibold inline-flex items-center gap-1.5 shadow-sm transition-colors cursor-pointer"
                >
                  <span>{currentStep === steps.length - 1 ? "Start Trading" : "Next"}</span>
                  <ChevronRight size={14} />
                </button>
              </div>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default OnboardingModal;
