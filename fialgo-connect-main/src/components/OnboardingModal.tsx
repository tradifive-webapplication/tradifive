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

  const tooltipLeft = targetRect ? Math.min(window.innerWidth - 290, targetRect.right + 14) : 0;
  const tooltipTop = targetRect
    ? Math.max(14, Math.min(window.innerHeight - 250, targetRect.top - 10))
    : 0;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[220] pointer-events-auto">
        {/* Dimmed neutral dark backdrop (click outside to skip) */}
        {!hasSpotlight && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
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
              className="fixed rounded-[16px] ring-2 ring-white/85 shadow-[0_0_0_9999px_rgba(0,0,0,0.72)] pointer-events-none z-[221]"
            />
          </>
        )}

        {/* Compact Floating Navigation Callout Card */}
        <motion.div
          key={step.id}
          initial={{ opacity: 0, x: hasSpotlight ? -6 : 0, scale: 0.97 }}
          animate={{ opacity: 1, x: 0, scale: 1 }}
          exit={{ opacity: 0, scale: 0.97 }}
          transition={{ duration: 0.2, ease: EASE_OUT }}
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
          className="z-[222] w-[272px] max-w-[calc(100vw-32px)] bg-white dark:bg-[#16171C] border border-slate-200/90 dark:border-white/10 rounded-xl shadow-[0_20px_55px_-12px_rgba(0,0,0,0.55)] p-3.5"
        >
          {/* Pointer arrow toward sidebar icon */}
          {hasSpotlight && targetRect && (
            <div
              style={{
                top: Math.max(16, Math.min(180, targetRect.top - tooltipTop + targetRect.height / 2 - 5)),
              }}
              className="hidden sm:block absolute -left-1.5 w-2.5 h-2.5 rotate-45 bg-white dark:bg-[#16171C] border-l border-b border-slate-200/90 dark:border-white/10"
            />
          )}

          <div className="flex items-center justify-between gap-2 mb-2">
            <div className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/[0.08] border border-slate-200/70 dark:border-white/10 text-[9.5px] font-mono font-bold uppercase tracking-wider text-slate-700 dark:text-slate-300">
              <StepIcon size={10} />
              <span>{step.tag}</span>
            </div>
            <button
              type="button"
              onClick={handleComplete}
              aria-label="Close tour"
              className="w-5 h-5 rounded-md hover:bg-slate-100 dark:hover:bg-white/10 flex items-center justify-center text-slate-400 hover:text-slate-700 dark:hover:text-white transition-colors cursor-pointer"
            >
              <X size={12} />
            </button>
          </div>

          <h3 className="text-[14px] font-bold text-slate-950 dark:text-white tracking-tight">
            {step.title}
          </h3>
          <p className="text-[11.5px] text-slate-600 dark:text-slate-400 leading-snug mt-1">
            {step.description}
          </p>

          <ul className="mt-2.5 space-y-1">
            {step.features.map((feat) => (
              <li
                key={feat}
                className="flex items-center gap-1.5 text-[11px] font-medium text-slate-700 dark:text-slate-300"
              >
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 shrink-0" />
                <span className="truncate">{feat}</span>
              </li>
            ))}
          </ul>

          <button
            type="button"
            onClick={() => {
              handleComplete();
              navigate(step.route);
            }}
            className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-slate-900 dark:text-white hover:underline cursor-pointer"
          >
            <span>{step.routeLabel}</span>
            <ArrowUpRight size={11} />
          </button>

          {/* Consistent Footer Controls */}
          <div className="pt-3 mt-3 border-t border-slate-100 dark:border-white/[0.07] flex items-center justify-between gap-2">
            <div className="flex items-center gap-1">
              {TOUR_STEPS.map((s, idx) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setCurrentStep(idx)}
                  aria-label={`Step ${idx + 1}`}
                  className={`h-1.5 rounded-full transition-all cursor-pointer ${
                    idx === currentStep
                      ? "w-3.5 bg-slate-900 dark:bg-white"
                      : "w-1.5 bg-slate-300 dark:bg-white/25"
                  }`}
                />
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleComplete}
                className="h-7 px-2.5 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-transparent hover:bg-slate-50 dark:hover:bg-white/[0.05] text-[11px] font-semibold text-slate-600 dark:text-slate-300 inline-flex items-center justify-center transition-colors cursor-pointer"
              >
                Skip
              </button>
              {currentStep > 0 && (
                <button
                  type="button"
                  onClick={handleBack}
                  className="h-7 px-2 rounded-lg border border-slate-200 dark:border-white/10 bg-white dark:bg-transparent hover:bg-slate-50 dark:hover:bg-white/[0.05] text-[11px] font-semibold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center transition-colors cursor-pointer"
                  aria-label="Previous step"
                >
                  <ChevronLeft size={12} />
                </button>
              )}
              <button
                type="button"
                onClick={handleNext}
                className="h-7 px-3 rounded-lg bg-slate-950 hover:bg-slate-800 dark:bg-white dark:hover:bg-slate-200 text-white dark:text-slate-950 text-[11px] font-semibold inline-flex items-center justify-center gap-1 transition-colors cursor-pointer"
              >
                <span>{currentStep === TOUR_STEPS.length - 1 ? "Done" : "Next"}</span>
                <ChevronRight size={12} />
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
};

export default OnboardingModal;
