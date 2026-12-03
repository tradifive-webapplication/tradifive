import { useState, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { supabase } from "@/lib/supabase";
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
  Trophy,
  Sparkles,
  Settings,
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
    title: "Home, Discover & Marketplace",
    tag: "01 · Community & Store",
    description:
      "See real trades shared by traders, browse the Strategy Marketplace, join channels, and chat with peers.",
    features: [
      "Home Feed & Discover verified traders",
      "Explore algos & tools in Marketplace",
      "Signal channels, Inbox DMs & Contests",
    ],
    route: "/home",
    routeLabel: "Go to Home Feed",
    icon: Users,
  },
  {
    id: "dashboard",
    selector: '[data-tour="pillar-dashboard"]',
    title: "Dashboard & Discipline Score",
    tag: "02 · Analytics",
    description:
      "Check your total profit, win rate, daily P&L calendar, and live Discipline Score all in one place.",
    features: [
      "Track wins, losses & profit factor",
      "Monitor your Discipline Score out of 100",
      "Connect MT5 for automatic trade sync",
    ],
    route: "/dashboard",
    routeLabel: "Open Dashboard",
    icon: BarChart3,
  },
  {
    id: "journal",
    selector: '[data-tour="pillar-journal"]',
    title: "Trade Journal",
    tag: "03 · Journal",
    description:
      "Review every trade you took, add chart screenshots and notes, and spot your best setups.",
    features: [
      "Log trades manually or via MT5 sync",
      "Save setup notes & chart screenshots",
      "Download PDF or CSV reports anytime",
    ],
    route: "/journal",
    routeLabel: "Open Journal",
    icon: BookOpen,
  },
  {
    id: "riskGuard",
    selector: '[data-tour="pillar-riskGuard"]',
    title: "Risk Guard",
    tag: "04 · Protection",
    description:
      "Set your daily loss limit so you never blow your account or overtrade after a loss.",
    features: [
      "Set daily max loss & max trades limits",
      "Auto-pause trading after a losing streak",
      "Quick rule checklist before trading",
    ],
    route: "/risk-guard",
    routeLabel: "Open Risk Guard",
    icon: ShieldCheck,
  },
  {
    id: "aiCoach",
    selector: '[data-tour="pillar-aiCoach"]',
    title: "Full AI Coach",
    tag: "05 · AI Coach",
    description:
      "Ask your AI Coach why you won or lost, and get simple tips to improve your trading every day.",
    features: [
      "Get instant feedback on recent trades",
      "See which times & pairs you trade best",
      "Chat in English, Hindi, Kannada & more",
    ],
    route: "/ai-coach",
    routeLabel: "Open AI Coach",
    icon: Bot,
  },
  {
    id: "rewards",
    selector: '[data-tour="pillar-rewards"]',
    title: "Rewards & XP",
    tag: "06 · Rewards",
    description:
      "Earn XP and keep your daily streak alive by following your rules and journaling consistently.",
    features: [
      "Earn XP for disciplined trades & streaks",
      "Track your level & Discipline badges",
      "View your total XP anytime in top bar",
    ],
    route: "/rewards",
    routeLabel: "Open Rewards Hub",
    icon: Trophy,
  },
  {
    id: "miniCoach",
    selector: '[data-tour="topbar-mini-coach"]',
    title: "Mini AI Coach & Credits",
    tag: "07 · Quick Copilot",
    description:
      "Open the Mini AI Coach from any page without leaving your screen—right next to your XP & AI Credits.",
    features: [
      "Quick AI help while viewing any chart",
      "Check your daily AI Credits balance",
      "Fast answers without switching pages",
    ],
    route: "/dashboard",
    routeLabel: "View Top Bar",
    icon: Sparkles,
  },
  {
    id: "profileSettings",
    selector: '[data-tour="sidebar-profile"]',
    title: "Public Profile & Settings",
    tag: "08 · Profile & Settings",
    description:
      "Open your Public Profile, control what stats other traders can see, and manage Settings, Theme & Brokers.",
    features: [
      "Control public vs private profile stats",
      "Change Theme, Language & MT5 Brokers",
      "Replay this App Tour anytime in Settings",
    ],
    route: "/settings",
    routeLabel: "Open Settings",
    icon: Settings,
  },
];

export const OnboardingModal = ({ onComplete, userId }: OnboardingModalProps) => {
  const navigate = useNavigate();
  const [currentStep, setCurrentStep] = useState(0);
  const [isVisible, setIsVisible] = useState(false);
  const [targetRect, setTargetRect] = useState<DOMRect | null>(null);
  const [isMobile, setIsMobile] = useState(() =>
    typeof window !== "undefined" ? window.innerWidth < 768 : false
  );

  useEffect(() => {
    const checkViewport = () => setIsMobile(window.innerWidth < 768);
    checkViewport();
    window.addEventListener("resize", checkViewport);
    return () => window.removeEventListener("resize", checkViewport);
  }, []);

  const markTourSeen = useCallback((uid?: string) => {
    if (uid) {
      try {
        localStorage.setItem(`tradifive_onboarding_seen_${uid}`, "true");
      } catch {
        // ignore storage errors
      }
    }
    supabase.auth.updateUser({ data: { app_tour_seen: true } }).catch(() => {});
  }, []);

  useEffect(() => {
    if (!userId) return;
    if (typeof window !== "undefined" && window.innerWidth < 768) return;

    let cancelled = false;
    let timer: ReturnType<typeof setTimeout> | null = null;

    const checkAndShowOnce = async () => {
      const userKey = `tradifive_onboarding_seen_${userId}`;
      try {
        if (localStorage.getItem(userKey) === "true") return;
      } catch {
        // ignore storage errors
      }

      const { data: { session } } = await supabase.auth.getSession();
      if (cancelled) return;
      const meta = session?.user?.user_metadata;
      if (meta?.app_tour_seen === true) {
        try {
          localStorage.setItem(userKey, "true");
        } catch {
          // ignore
        }
        return;
      }

      timer = setTimeout(() => {
        if (cancelled || window.innerWidth < 768) return;
        markTourSeen(userId);
        setIsVisible(true);
      }, 900);
    };

    checkAndShowOnce();
    return () => {
      cancelled = true;
      if (timer) clearTimeout(timer);
    };
  }, [userId, markTourSeen]);

  useEffect(() => {
    const onOpenTour = () => {
      if (window.innerWidth < 768) return;
      if (window.location.pathname.startsWith("/settings")) {
        navigate("/home", { replace: true });
        setTimeout(() => {
          setCurrentStep(0);
          setIsVisible(true);
        }, 250);
      } else {
        setCurrentStep(0);
        setIsVisible(true);
      }
    };
    window.addEventListener(OPEN_TOUR_EVENT, onOpenTour);
    return () => window.removeEventListener(OPEN_TOUR_EVENT, onOpenTour);
  }, [navigate]);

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
    markTourSeen(userId);
    onComplete();
  }, [userId, markTourSeen, onComplete]);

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

  if (!isVisible || isMobile) return null;

  const step = TOUR_STEPS[currentStep];
  const StepIcon = step.icon;

  const cardWidth = 312;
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

  const isTopRightTarget = Boolean(targetRect && targetRect.left > window.innerWidth * 0.55);

  const tooltipLeft = targetRect
    ? isTopRightTarget
      ? Math.max(16, Math.min(window.innerWidth - cardWidth - 16, targetRect.right - cardWidth))
      : Math.min(window.innerWidth - cardWidth - 16, targetRect.right + 14)
    : 0;

  const tooltipTop = targetRect
    ? isTopRightTarget
      ? Math.min(window.innerHeight - 280, targetRect.bottom + 14)
      : Math.max(14, Math.min(window.innerHeight - 280, targetRect.top - 12))
    : 0;

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[220] pointer-events-auto">
        {!hasSpotlight && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/70 backdrop-blur-[2px]"
            onClick={handleComplete}
          />
        )}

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

        <motion.div
          key={step.id}
          initial={{ opacity: 0, x: hasSpotlight && !isTopRightTarget ? -6 : 0, scale: 0.97 }}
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
          className="z-[222] w-[312px] max-w-[calc(100vw-32px)] bg-white dark:bg-[#16171C] border border-slate-200/90 dark:border-white/10 rounded-2xl shadow-[0_22px_60px_-14px_rgba(0,0,0,0.55)] p-4"
        >
          {hasSpotlight && targetRect && !isTopRightTarget && (
            <div
              style={{
                top: Math.max(16, Math.min(200, targetRect.top - tooltipTop + targetRect.height / 2 - 5)),
              }}
              className="hidden sm:block absolute -left-1.5 w-2.5 h-2.5 rotate-45 bg-white dark:bg-[#16171C] border-l border-b border-slate-200/90 dark:border-white/10"
            />
          )}

          {hasSpotlight && targetRect && isTopRightTarget && (
            <div
              style={{
                left: Math.max(24, Math.min(cardWidth - 28, targetRect.left + targetRect.width / 2 - tooltipLeft - 5)),
              }}
              className="hidden sm:block absolute -top-1.5 w-2.5 h-2.5 rotate-45 bg-white dark:bg-[#16171C] border-l border-t border-slate-200/90 dark:border-white/10"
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
              navigate(step.route);
              setTimeout(updateTargetRect, 120);
            }}
            className="mt-2.5 inline-flex items-center gap-1 text-[11px] font-semibold text-slate-900 dark:text-white hover:underline cursor-pointer"
          >
            <span>{step.routeLabel}</span>
            <ArrowUpRight size={11} />
          </button>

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
                className="h-7 px-3 rounded-full tactile-white-pill text-[11.5px] font-bold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center active:scale-95 transition-all cursor-pointer"
              >
                Skip
              </button>
              {currentStep > 0 && (
                <button
                  type="button"
                  onClick={handleBack}
                  className="h-7 px-2.5 rounded-full tactile-white-pill text-[11.5px] font-bold text-slate-700 dark:text-slate-200 inline-flex items-center justify-center active:scale-95 transition-all cursor-pointer"
                  aria-label="Previous step"
                >
                  <ChevronLeft size={12} />
                </button>
              )}
              <button
                type="button"
                onClick={handleNext}
                className="h-7 px-3.5 rounded-full tactile-black-pill text-[11.5px] font-bold inline-flex items-center justify-center gap-1 active:scale-95 transition-all cursor-pointer"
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
