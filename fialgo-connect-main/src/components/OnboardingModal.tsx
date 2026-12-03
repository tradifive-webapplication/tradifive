import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  ChevronRight,
  ChevronLeft,
  ShieldCheck,
  BarChart3,
  Users,
  Bot,
  BookOpen,
  X,
  ArrowUpRight,
} from "lucide-react";

interface OnboardingModalProps {
  onComplete: () => void;
  userId?: string;
}

export const OPEN_TOUR_EVENT = "tradifive:open-tour";

const EASE_OUT: [number, number, number, number] = [0.22, 1, 0.36, 1];

interface TourStep {
  id: string;
  selector: string;
  title: string;
  tag: string;
  description: string;
  features: string[];
  route: string;
  routeLabel: string;
  icon: any;
}

const TOUR_STEPS: TourStep[] = [
  {
    id: "home",
    selector: '[data-tour="pillar-home"]',
    title: "Home & Community Feed",
    tag: "01 · Social & Channels",
    description:
      "Your trader social hub — see real setups posted from synced journals, join public/private channels, and message peers in Inbox.",
    features: [
      "Home Feed & Discover verified traders",
      "Public & Private Signal Channels + Direct DMs",
      "Trading Competitions & XP Leaderboards",
    ],
    route: "/home",
    routeLabel: "Go to Home Feed",
    icon: Users,
  },
  {
    id: "dashboard",
    selector: '[data-tour="pillar-dashboard"]',
    title: "Trading Dashboard",
    tag: "02 · Analytics & MT5 Sync",
    description:
      "Track your live equity curve, win rate, profit factor, Discipline Score, and MT5 synced performance in one view.",
    features: [
      "Real-time KPI metrics & equity curve",
      "Daily P&L calendar & session breakdown",
      "Connect MT5 for automatic trade sync",
    ],
    route: "/dashboard",
    routeLabel: "Open Dashboard",
    icon: BarChart3,
  },
  {
    id: "journal",
    selector: '[data-tour="pillar-journal"]',
    title: "Smart Trade Journal",
    tag: "03 · Execution & Review",
    description:
      "Every synced or manual trade lands here with entry/exit details, R-multiple, chart screenshots, and rule notes.",
    features: [
      "Daily journal & full Trade History",
      "Tag setups, emotions & rule adherence",
      "Export clean PDF & CSV statements",
    ],
    route: "/journal",
    routeLabel: "Open Journal",
    icon: BookOpen,
  },
  {
    id: "riskGuard",
    selector: '[data-tour="pillar-riskGuard"]',
    title: "Risk Guard Protection",
    tag: "04 · Tilt & Drawdown Shield",
    description:
      "Protect your capital automatically with daily loss limits, post-loss cooldown locks, and pre-market discipline checklists.",
    features: [
      "Daily drawdown & max trades caps",
      "Automatic post-loss cooldown lock",
      "Pre-market rule checklist before trading",
    ],
    route: "/risk-guard",
    routeLabel: "Open Risk Guard",
    icon: ShieldCheck,
  },
  {
    id: "aiCoach",
    selector: '[data-tour="pillar-aiCoach"]',
    title: "TradiFive AI Coach",
    tag: "05 · Personal AI Copilot",
    description:
      "Ask anything about your trades, Discipline Score, or setups — your AI Coach analyzes your real history and replies in your language.",
    features: [
      "Instant post-trade & weekly AI debriefs",
      "Spots overtrading & weak session patterns",
      "Replies in English, हिन्दी, ಕನ್ನಡ, + more",
    ],
    route: "/ai-coach",
    routeLabel: "Open AI Coach",
    icon: Bot,
  },
];

export const OnboardingModal = ({ onComplete, userId }: OnboardingModalProps) => {
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);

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

  const updateTargetRect = useCallback(() => {
    if (!isVisible) return;
    const step = TOUR_STEPS[currentStep];
    const el = document.querySelector(step.selector) as HTMLElement | null;
    if (el) {
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        setTargetRect(rect);
        return;
      }
    }
    setTargetRect(null);
  }, [isVisible, currentStep]);

  useEffect(() => {
    updateTargetRect();
    window.addEventListener("resize", updateTargetRect);
    window.addEventListener("scroll", updateTargetRect, true);
    return () => {
      window.removeEventListener("resize", updateTargetRect);
      window.removeEventListener("scroll", updateTargetRect, true);
    };
  }, [updateTargetRect]);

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

  const handleNext = useCallback(() => {
    if (currentStep < TOUR_STEPS.length - 1) {
      setCurrentStep((s) => s + 1);
    } else {
      handleComplete();
    }
  }, [currentStep, handleComplete]);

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

  const step = TOUR_STEPS[currentStep];
  const StepIcon = step.icon;

  // Calculate popover position right next to the highlighted sidebar icon
  const hasSpotlight = Boolean(targetRect);
  const pad = 6;
  const spotlightStyle = targetRect
    ? {
        top: targetRect.top - pad,
        left: targetRect.left - pad,
        width: targetRect.width + pad * 2,
        height: targetRect.height + pad * 2,
      }
    : null;

  const tooltipLeft = targetRect ? Math.min(window.innerWidth - 360, targetRect.right + 18) : 0;
  const tooltipTop = targetRect
    ? Math.max(16, Math.min(window.innerHeight - 310, targetRect.top - 16))
    : 0;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[220] pointer-events-auto">
        {/* Dimmed backdrop (click outside to skip) */}
        {!hasSpotlight && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[2px]"
            onClick={handleComplete}
          />
        )}

        {/* Spotlight cutout over the actual navigation item */}
        {spotlightStyle && (
          <>
            <div className="fixed inset-0" onClick={handleComplete} />
            <motion.div
              layout
              initial={false}
              animate={spotlightStyle}
              transition={{ type: "spring", stiffness: 380, damping: 32 }}
              className="fixed rounded-[18px] ring-2 ring-blue-500 shadow-[0_0_0_9999px_rgba(2,6,23,0.62)] pointer-events-none z-[221]"
            />
          </>
        )}

        {/* Floating Navigation Callout Card */}
        <motion.div
          key={step.id}
          initial={{ opacity: 0, x: hasSpotlight ? -8 : 0, scale: 0.97 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, scale: 0.97 }}
          transition={{ duration: 0.22, ease: EASE_OUT }}
          style={
            hasSpotlight
              ? { top: tooltipTop, left: tooltipLeft, position: "fixed" }
              : {
                  top: "50%",
                  left: "50%",
                  transform: "translate(-50%, -50%)",
                  position: "fixed",
                }
          }
          className="z-[222] w-[340px] max-w-[calc(100vw-32px)] bg-white dark:bg-[#16171C] border border-slate-200/90 dark:border-white/10 rounded-2xl shadow-[0_24px_70px_-16px_rgba(15,23,42,0.45)] p-5"
        >
          {/* Pointer arrow toward sidebar icon */}
          {hasSpotlight && targetRect && (
            <div
              style={{
                top: Math.max(18, Math.min(220, targetRect.top - tooltipTop + targetRect.height / 2 - 6)),
              }}
              className="hidden sm:block absolute -left-1.5 w-3 h-3 rotate-45 bg-white dark:bg-[#16171C] border-l border-b border-slate-200/90 dark:border-white/10"
            />
          )}

          <div className="flex items-start justify-between gap-2 mb-2.5">
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-blue-50 dark:bg-blue-500/15 border border-blue-200/80 dark:border-blue-500/30 text-[10px] font-mono font-bold uppercase tracking-wider text-blue-700 dark:text-blue-300">
              <StepIcon size={11} />
              <span>{step.tag}</span>
            </div>
            <button
              type="button"
              onClick={handleComplete}
              aria-label="Close tour"
              className="w-6 h-6 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors cursor-pointer"
            >
              <X size={13} />
            </button>
          </div>

          <h3 className="text-[16px] font-bold text-slate-950 dark:text-white tracking-tight">
            {step.title}
          </h3>
          <p className="text-[12.5px] text-slate-600 dark:text-slate-400 leading-relaxed mt-1.5">
            {step.description}
          </p>

          <ul className="mt-3 space-y-1.5">
            {step.features.map((feat) => (
              <li
                key={feat}
                className="flex items-center gap-2 text-[11.5px] font-medium text-slate-700 dark:text-slate-300"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                <span>{feat}</span>
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={() => {
              handleComplete();
              navigate(step.route);
            }}
            className="mt-3.5 inline-flex items-center gap-1 text-[11.5px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
          >
            <span>{step.routeLabel}</span>
            <ArrowUpRight size={12} />
          </button>

          {/* Footer controls */}
          <div className="pt-3.5 mt-3.5 border-t border-slate-100 dark:border-white/[0.07] flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {TOUR_STEPS.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setCurrentStep(idx)}
                  aria-label={`Step ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    idx === currentStep
                      ? "w-4 bg-slate-900 dark:bg-white"
                      : "w-1.5 bg-slate-300 dark:bg-white/25"
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleComplete}
                className="text-[11px] font-medium text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 px-2 py-1 cursor-pointer"
              >
                Skip
              </button>
              {currentStep > 0 && (
                <button
                  type="button"
                  onClick={handleBack}
                  className="h-8 px-2.5 rounded-lg border border-slate-200 dark:border-white/10 text-[11.5px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-white/[0.05] inline-flex items-center cursor-pointer"
                >
                  <ChevronLeft size={13} />
                </button>
              )}
              <button
                type="button"
                onClick={handleNext}
                className="h-8 px-3.5 rounded-lg bg-slate-950 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-950 text-[11.5px] font-semibold inline-flex items-center gap-1 cursor-pointer"
              >
                <span>{currentStep === TOUR_STEPS.length - 1 ? "Done" : "Next"}</span>
                <ChevronRight size={13} />
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default OnboardingModal;
