import React, { useState, useEffect, useRef } from "react";
import { User } from "@supabase/supabase-js";
import { supabase } from "@/lib/supabase";
import { motion, AnimatePresence } from "framer-motion";
import { 
  Check, ChevronLeft, Loader2, ArrowRight, Sun, TrendingUp, Zap, Shield, 
  BarChart2, Sliders, Globe, Coins, MoreHorizontal, Target, Layers, Activity, 
  Scale, PenTool, Clock, Compass, Trophy, Ban, Briefcase, Sparkles, MessageCircle,
  CheckCircle2, X
} from "lucide-react";
import { toast } from "sonner";
import { validateUsername } from "@/utils/usernameValidation";
import { AnimatedInput } from "@/components/ui/animated-input";

interface OnboardingFlowProps {
  user: User;
  initialStep?: 'username' | 'market';
  onComplete: () => void;
}

type StepKey = 'NAME' | 'HANDLE' | 'STYLE' | 'MARKET' | 'EDGE' | 'HERE TO' | 'FOUND US' | 'ACCOUNT';

const STEPS_ORDER: StepKey[] = [
  'NAME',
  'HANDLE',
  'STYLE',
  'MARKET',
  'EDGE',
  'HERE TO',
  'FOUND US',
  'ACCOUNT'
];

export const OnboardingFlow: React.FC<OnboardingFlowProps> = ({ user, onComplete }) => {
  const [currentStepIndex, setCurrentStepIndex] = useState(0);

  // Form State
  const [name, setName] = useState(() => {
    return user.user_metadata?.full_name || user.user_metadata?.name || "";
  });
  const [handle, setHandle] = useState("");
  const [isCheckingHandle, setIsCheckingHandle] = useState(false);
  const [handleAvailable, setHandleAvailable] = useState<boolean | null>(null);
  const [handleError, setHandleError] = useState<string | null>(null);

  const [style, setStyle] = useState<string>("");
  const [market, setMarket] = useState<string>("");
  const [selectedEdges, setSelectedEdges] = useState<string[]>([]);
  const [selectedHereTo, setSelectedHereTo] = useState<string[]>([]);
  const [foundUs, setFoundUs] = useState<string>("");

  const [isSaving, setIsSaving] = useState(false);
  const debounceTimerRef = useRef<NodeJS.Timeout | null>(null);

  const currentStep = STEPS_ORDER[currentStepIndex];

  const getChipClass = (isSelected: boolean) =>
    `inline-flex items-center gap-2 h-8 px-3.5 rounded-full text-xs font-semibold transition-all duration-150 cursor-pointer select-none border ${
      isSelected
        ? "bg-slate-900 text-white border-slate-900 shadow-sm dark:bg-white dark:text-zinc-950 dark:border-white dark:shadow-[0_2px_8px_rgba(255,255,255,0.18)]"
        : "bg-slate-50 text-slate-700 hover:text-slate-950 border-slate-200 hover:border-slate-300 hover:bg-slate-100 dark:bg-[#171717] dark:text-zinc-300 dark:hover:text-white dark:border-white/[0.08] dark:hover:border-white/[0.18] dark:hover:bg-[#1f2026]"
    }`;

  const getChipIconClass = (isSelected: boolean) =>
    isSelected ? "text-white dark:text-zinc-950" : "text-slate-500 dark:text-zinc-500";

  // Auto-generate suggested handle if empty when name is typed
  useEffect(() => {
    if (!handle && name) {
      const suggested = name.toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 15);
      if (suggested.length >= 3) {
        setHandle(suggested);
        checkHandleAvailability(suggested);
      }
    }
  }, [name]);

  const checkHandleAvailability = async (value: string) => {
    const clean = value.toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (!clean) {
      setHandleAvailable(null);
      setHandleError(null);
      return;
    }

    if (clean.length < 3) {
      setHandleAvailable(false);
      setHandleError("Handle must be at least 3 characters.");
      return;
    }

    // Check policy restrictions (deities/gods, prime ministers, heads of state, reserved keywords)
    const policyResult = validateUsername(clean);
    if (!policyResult.isValid) {
      setHandleAvailable(false);
      setHandleError(policyResult.message || "This handle is not allowed.");
      return;
    }

    setIsCheckingHandle(true);
    setHandleError(null);

    try {
      const { data, error } = await supabase
        .from('profiles')
        .select('id')
        .eq('username', clean)
        .maybeSingle();

      if (error) throw error;

      if (data && data.id !== user.id) {
        setHandleAvailable(false);
        setHandleError("This handle is already taken.");
      } else {
        setHandleAvailable(true);
        setHandleError(null);
      }
    } catch (err) {
      setHandleAvailable(null);
      setHandleError("Unable to verify handle.");
    } finally {
      setIsCheckingHandle(false);
    }
  };

  const handleHandleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value.toLowerCase().replace(/[^a-z0-9_]/g, '');
    setHandle(val);
    setHandleAvailable(null);
    setHandleError(null);

    if (debounceTimerRef.current) clearTimeout(debounceTimerRef.current);
    debounceTimerRef.current = setTimeout(() => {
      checkHandleAvailability(val);
    }, 300);
  };

  const toggleMultiSelect = (item: string, currentList: string[], setList: (val: string[]) => void) => {
    if (currentList.includes(item)) {
      setList(currentList.filter(x => x !== item));
    } else {
      setList([...currentList, item]);
    }
  };

  const handleNext = () => {
    if (currentStepIndex < STEPS_ORDER.length - 1) {
      setCurrentStepIndex(prev => prev + 1);
    } else {
      handleFinalSave();
    }
  };

  const handleBack = () => {
    if (currentStepIndex > 0) {
      setCurrentStepIndex(prev => prev - 1);
    }
  };

  const handleFinalSave = async () => {
    if (isSaving) return;
    setIsSaving(true);

    try {
      if (handle) {
        const policyResult = validateUsername(handle);
        if (!policyResult.isValid) {
          toast.error(policyResult.message || "This handle is not allowed.");
          setIsSaving(false);
          return;
        }
      }

      const derivedHandle =
        handle.trim() ||
        name.toLowerCase().replace(/[^a-z0-9_]/g, '').slice(0, 15) ||
        user.email?.split('@')[0]?.toLowerCase().replace(/[^a-z0-9_]/g, '') ||
        `trader_${user.id.slice(0, 6)}`;
      const finalUsername = derivedHandle.length >= 3 ? derivedHandle : `${derivedHandle}_${user.id.slice(0, 4)}`;
      const finalName = name.trim() || user.email?.split('@')[0] || "Trader";

      // Combine style and edge tags into comma-separated list for profile badges
      const combinedStyle = Array.from(new Set([style, ...selectedEdges].filter(Boolean))).join(',') || style || "Day trading";

      // 1. Update existing profile row (or insert if missing) so RLS UPDATE works cleanly
      const profilePayload = {
        email: user.email,
        full_name: finalName,
        display_name: finalName,
        username: finalUsername,
        trading_style: combinedStyle,
        preferred_market: market ? market.toLowerCase() : "forex",
        has_chosen_username: true,
      };

      const { data: updatedRow, error: updateError } = await supabase
        .from('profiles')
        .update(profilePayload)
        .eq('id', user.id)
        .select('id')
        .maybeSingle();

      if (updateError) {
        console.warn("Profile update note:", updateError);
        if (updateError.code === '23505') {
          toast.error("This handle is already taken. Please pick another one.");
          setIsSaving(false);
          return;
        }
      }

      if (!updatedRow) {
        const { error: insertError } = await supabase
          .from('profiles')
          .upsert({ id: user.id, ...profilePayload }, { onConflict: 'id' });
        if (insertError) {
          console.warn("Profile upsert note:", insertError);
          if (insertError.code === '23505') {
            toast.error("This handle is already taken. Please pick another one.");
            setIsSaving(false);
            return;
          }
        }
      }

      // 2. Update user metadata
      await supabase.auth.updateUser({
        data: {
          full_name: finalName,
          display_name: finalName,
          username: finalUsername,
          trading_style: style || "Day trading",
          preferred_market: market || "Forex",
          onboarding_completed: true,
          edge: selectedEdges,
          here_to: selectedHereTo,
          found_us: foundUs
        }
      }).catch(() => {});

      // 3. Local sync & events
      localStorage.setItem("tradifive_cached_username", finalUsername);
      localStorage.setItem("tradifive_cached_display_name", finalName);
      localStorage.setItem("tradifive_onboarding_completed", "true");
      window.dispatchEvent(new Event("tradifive_profile_update"));

      toast.success(`Welcome to TradiFive, @${finalUsername}!`);
      onComplete();
    } catch (err: any) {
      console.error("Error saving onboarding profile:", err);
      toast.error("Failed to save profile. Proceeding to dashboard.");
      onComplete();
    } finally {
      setIsSaving(false);
    }
  };

  // Determine if Continue button should be enabled on current step
  const isContinueEnabled = () => {
    switch (currentStep) {
      case 'NAME':
        return name.trim().length >= 2;
      case 'HANDLE':
        return handle.length >= 3 && handleAvailable === true;
      case 'STYLE':
        return style.length > 0;
      case 'MARKET':
        return market.length > 0;
      case 'EDGE':
        return selectedEdges.length > 0;
      case 'HERE TO':
        return selectedHereTo.length > 0;
      case 'FOUND US':
        return foundUs.length > 0;
      case 'ACCOUNT':
        return true;
      default:
        return true;
    }
  };

  return (
    <div className="fixed inset-0 z-[99999] bg-white text-slate-900 dark:bg-[#08080A] dark:text-white flex flex-col overflow-y-auto selection:bg-slate-900/10 selection:text-slate-900 dark:selection:bg-white/20 dark:selection:text-white">
      {/* ── TOP HEADER BAR ── */}
      <header className="w-full h-14 sm:h-16 px-5 sm:px-10 flex items-center justify-between shrink-0 bg-white/90 dark:bg-[#08080A]/90 backdrop-blur-md sticky top-0 z-50 border-b border-slate-200/70 dark:border-white/[0.05] md:border-b-0">
        <div className="flex items-center gap-2.5 sm:gap-3">
          <img 
            src="/tf-logo.png" 
            alt="TradiFive Icon" 
            className="w-[28px] h-[28px] sm:w-[36px] sm:h-[36px] object-contain shrink-0" 
          />
          <img 
            src="/Tradifive_logo1.png" 
            alt="TradiFive" 
            className="h-[22px] sm:h-[31px] w-auto object-contain shrink-0 dark:hidden" 
          />
          <img 
            src="/Dark mode logo with white.png" 
            alt="TradiFive" 
            className="h-[22px] sm:h-[31px] w-auto object-contain shrink-0 hidden dark:block" 
          />
        </div>

        <div className="flex items-center gap-4 text-xs">
          <span className="text-slate-500 dark:text-zinc-500 hidden sm:inline-block truncate max-w-[180px]">
            {user.email}
          </span>
          <button
            type="button"
            onClick={handleFinalSave}
            className="text-slate-600 hover:text-slate-950 dark:text-zinc-400 dark:hover:text-white transition-colors font-medium px-2.5 py-1 rounded-full hover:bg-slate-100 dark:hover:bg-white/[0.07] cursor-pointer"
          >
            Skip
          </button>
        </div>
      </header>

      {/* ── MAIN CONTENT WORKSPACE ── */}
      <div className="flex-1 w-full flex items-center justify-center px-4 sm:px-8 md:px-10 lg:px-16 py-4 md:py-6 min-h-0">
        <div className="w-full max-w-4xl lg:max-w-5xl flex flex-col md:flex-row items-center md:items-center justify-center gap-10 md:gap-14 lg:gap-20">
          {/* ── DESKTOP LEFT SIDEBAR (md+) ── */}
          <aside className="hidden md:flex flex-col justify-center w-[260px] lg:w-[280px] shrink-0 select-none pr-4 lg:pr-6 my-auto">
            <div className="flex flex-col">
            {/* Dynamic Steps */}
            {STEPS_ORDER.map((s, idx) => {
              const isCurrent = idx === currentStepIndex;
              const isPassed = idx < currentStepIndex;

              // Resolved value display
              let valDisplay = "";
              if (s === 'NAME') valDisplay = name;
              else if (s === 'HANDLE') valDisplay = handle ? `@${handle}` : "";
              else if (s === 'STYLE') valDisplay = style;
              else if (s === 'MARKET') valDisplay = market;
              else if (s === 'EDGE') valDisplay = selectedEdges.join(', ');
              else if (s === 'HERE TO') valDisplay = selectedHereTo.join(', ');
              else if (s === 'FOUND US') valDisplay = foundUs;
              else if (s === 'ACCOUNT') valDisplay = isPassed ? "Complete" : "";

              return (
                <div 
                  key={s} 
                  onClick={() => isPassed && setCurrentStepIndex(idx)}
                  className={`h-[62px] lg:h-[66px] flex flex-col justify-center border-b border-slate-200/80 dark:border-white/[0.08] transition-all duration-200 ${isPassed ? 'cursor-pointer hover:opacity-80' : ''}`}
                >
                  <div className="flex items-center">
                    <span className={`text-[11.5px] lg:text-[12px] font-sans font-bold tracking-[0.15em] uppercase transition-colors ${
                      isCurrent 
                        ? 'text-slate-950 dark:text-white' 
                        : isPassed 
                        ? 'text-slate-600 dark:text-zinc-300' 
                        : 'text-slate-400 dark:text-zinc-500'
                    }`}>
                      {s}
                    </span>
                  </div>

                  <div className="h-5 flex items-center mt-1">
                    {valDisplay ? (
                      <span className={`text-[13px] lg:text-[13.5px] font-medium truncate max-w-[220px] lg:max-w-[245px] ${
                        isCurrent ? 'text-slate-950 dark:text-white' : 'text-slate-500 dark:text-zinc-400'
                      }`}>
                        {valDisplay}
                      </span>
                    ) : isCurrent ? (
                      <div className="w-7 h-[2px] bg-slate-900 dark:bg-white rounded-full" />
                    ) : (
                      <div className="w-7 h-[1.5px] bg-slate-200 dark:bg-zinc-800 rounded-full" />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* ── CENTER QUESTION CANVAS (True dead center of the screen) ── */}
        <div className="w-full flex-1 max-w-lg lg:max-w-xl flex flex-col items-center md:items-start justify-center my-auto px-2 sm:px-4">
          {/* ── MOBILE SYSTEMIC STEP PROGRESS BAR (< md) ── */}
          <div className="md:hidden w-full max-w-lg space-y-2.5 mb-6 shrink-0">
            <div className="flex items-center justify-between text-[11px]">
              <span className="font-semibold text-slate-500 dark:text-zinc-400 tabular-nums">
                Step {currentStepIndex + 1} of {STEPS_ORDER.length}
              </span>
              <span className="font-bold tracking-[0.14em] uppercase text-slate-950 dark:text-white">
                {currentStep}
              </span>
            </div>
            <div className="grid grid-cols-8 gap-1.5 w-full">
              {STEPS_ORDER.map((s, idx) => {
                const isCurrent = idx === currentStepIndex;
                const isPassed = idx < currentStepIndex;
                return (
                  <button
                    key={s}
                    type="button"
                    disabled={!isPassed}
                    onClick={() => isPassed && setCurrentStepIndex(idx)}
                    aria-label={s}
                    className={`h-[3.5px] rounded-full transition-all duration-300 ${
                      isCurrent
                        ? "bg-slate-900 dark:bg-white dark:shadow-[0_0_8px_rgba(255,255,255,0.7)]"
                        : isPassed
                        ? "bg-slate-700 dark:bg-white/75 cursor-pointer"
                        : "bg-slate-200 dark:bg-white/12"
                    }`}
                  />
                );
              })}
            </div>
          </div>

          <main className="w-full max-w-lg lg:max-w-xl flex flex-col justify-center">
            {/* Back button */}
            <div className="h-7 md:h-8 mb-2 flex items-center">
              {currentStepIndex > 0 && (
                <button
                  type="button"
                  onClick={handleBack}
                  className="inline-flex items-center gap-1.5 text-xs text-slate-500 hover:text-slate-950 dark:text-zinc-400 dark:hover:text-white transition-colors cursor-pointer"
                >
                  <ChevronLeft size={16} />
                  <span>Back</span>
                </button>
              )}
            </div>

            {/* Current Step Label */}
            <div className="text-[11px] font-sans font-bold tracking-[0.18em] text-slate-400 dark:text-zinc-400 uppercase mb-2.5 md:mb-3">
              {currentStep}
            </div>

            <AnimatePresence mode="wait">
              {/* ── STEP 1: NAME ── */}
              {currentStep === 'NAME' && (
                <motion.div
                  key="step-name"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.2 }}
                  className="flex flex-col"
                >
                  <h1 className="text-[28px] sm:text-4xl md:text-5xl font-extrabold text-slate-950 dark:text-white tracking-tight leading-[1.12] mb-6 sm:mb-8">
                    What should we call you?
                  </h1>

                  <div className="mb-2 relative flex items-center border-b border-slate-200 focus-within:border-slate-900 dark:border-zinc-800 dark:focus-within:border-white transition-colors">
                    <AnimatedInput
                      type="text"
                      autoFocus
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      onKeyDown={(e) => e.key === 'Enter' && isContinueEnabled() && handleNext()}
                      placeholder="Your name"
                      className="w-full bg-transparent text-[22px] sm:text-3xl text-slate-950 dark:text-white placeholder-slate-400 dark:placeholder-zinc-600 py-2.5 sm:py-3 outline-none transition-colors"
                    />
                  </div>
                  <p className="text-[12.5px] sm:text-sm text-slate-500 dark:text-zinc-500 leading-relaxed mb-7 sm:mb-8">
                    Your display name across the TradiFive ecosystem — journal, AI coach, community, and leaderboards.
                  </p>
                </motion.div>
              )}

              {/* ── STEP 2: HANDLE ── */}
              {currentStep === 'HANDLE' && (
                <motion.div
                  key="step-handle"
                  initial={{ opacity: 0, y: 12 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -12 }}
                  transition={{ duration: 0.2 }}
                  className="flex flex-col"
                >
                  <h1 className="text-[28px] sm:text-4xl md:text-5xl font-extrabold text-slate-950 dark:text-white tracking-tight leading-[1.12] mb-6 sm:mb-8">
                    Claim your handle.
                  </h1>

                  <div className="mb-2 relative flex items-center border-b border-slate-200 focus-within:border-slate-900 dark:border-zinc-800 dark:focus-within:border-white transition-colors">
                    <span className="text-[22px] sm:text-3xl text-slate-400 dark:text-zinc-600 font-bold mr-1">@</span>
                    <AnimatedInput
                      type="text"
                      autoFocus
                      value={handle}
                      onChange={handleHandleChange}
                      onKeyDown={(e) => e.key === 'Enter' && isContinueEnabled() && handleNext()}
                      placeholder="yourhandle"
                      className="w-full bg-transparent text-[22px] sm:text-3xl text-slate-950 dark:text-white placeholder-slate-400 dark:placeholder-zinc-600 py-2.5 sm:py-3 outline-none transition-colors"
                    />
                    {isCheckingHandle && (
                      <div className="absolute right-2 text-slate-400 dark:text-zinc-400">
                        <Loader2 className="w-5 h-5 animate-spin" />
                      </div>
                    )}
                  </div>

                  <div className="h-6 mb-8 flex items-center">
                    {handleAvailable === true && (
                      <span className="text-xs font-semibold text-emerald-600 dark:text-emerald-400 flex items-center gap-1.5">
                        <Check size={14} strokeWidth={3} /> @{handle} is free
                      </span>
                    )}
                    {handleAvailable === false && (
                      <span className="text-xs font-semibold text-red-600 dark:text-red-400 flex items-center gap-1.5">
                        <X size={14} strokeWidth={3} /> {handleError || "This handle is already taken."}
                      </span>
                    )}
                    {handleAvailable === null && !isCheckingHandle && (
                      <span className="text-xs sm:text-sm text-slate-500 dark:text-zinc-500">
                        This will be your unique trader identity across TradiFive.
                      </span>
                    )}
                  </div>
                </motion.div>
              )}

            {/* ── STEP 3: STYLE ── */}
            {currentStep === 'STYLE' && (
              <motion.div
                key="step-style"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.2 }}
                className="flex flex-col"
              >
                <h1 className="text-[28px] sm:text-4xl md:text-5xl font-extrabold text-slate-950 dark:text-white tracking-tight leading-[1.12] mb-6 sm:mb-8">
                  How do you trade?
                </h1>

                <div className="flex flex-wrap gap-2 sm:gap-2.5 mb-8">
                  {[
                    { label: "Day trading", icon: Sun },
                    { label: "Swing", icon: TrendingUp },
                    { label: "Scalping", icon: Zap },
                    { label: "Position", icon: Shield },
                  ].map((item) => {
                    const isSelected = style === item.label;
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => setStyle(item.label)}
                        className={getChipClass(isSelected)}
                      >
                        <Icon size={14} className={getChipIconClass(isSelected)} />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {/* ── STEP 4: MARKET ── */}
            {currentStep === 'MARKET' && (
              <motion.div
                key="step-market"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.2 }}
                className="flex flex-col"
              >
                <h1 className="text-[28px] sm:text-4xl md:text-5xl font-extrabold text-slate-950 dark:text-white tracking-tight leading-[1.12] mb-6 sm:mb-8">
                  What do you trade?
                </h1>

                <div className="flex flex-wrap gap-2 sm:gap-2.5 mb-8">
                  {[
                    { label: "Futures", icon: BarChart2 },
                    { label: "Stocks", icon: TrendingUp },
                    { label: "Options", icon: Sliders },
                    { label: "Forex", icon: Globe },
                    { label: "Crypto", icon: Coins },
                    { label: "Other", icon: MoreHorizontal },
                  ].map((item) => {
                    const isSelected = market === item.label;
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => setMarket(item.label)}
                        className={getChipClass(isSelected)}
                      >
                        <Icon size={14} className={getChipIconClass(isSelected)} />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {/* ── STEP 5: EDGE ── */}
            {currentStep === 'EDGE' && (
              <motion.div
                key="step-edge"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.2 }}
                className="flex flex-col"
              >
                <h1 className="text-[28px] sm:text-4xl md:text-5xl font-extrabold text-slate-950 dark:text-white tracking-tight leading-[1.12] mb-6 sm:mb-8">
                  What's your edge?
                </h1>

                <div className="flex flex-wrap gap-2 sm:gap-2.5 mb-8">
                  {[
                    { label: "ICT concepts", icon: Target },
                    { label: "SMC", icon: Layers },
                    { label: "Order flow", icon: Activity },
                    { label: "Supply & demand", icon: Scale },
                    { label: "Price action", icon: BarChart2 },
                    { label: "Breakout", icon: Zap },
                    { label: "My own", icon: PenTool },
                    { label: "Something else", icon: Clock },
                  ].map((item) => {
                    const isSelected = selectedEdges.includes(item.label);
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => toggleMultiSelect(item.label, selectedEdges, setSelectedEdges)}
                        className={getChipClass(isSelected)}
                      >
                        <Icon size={14} className={getChipIconClass(isSelected)} />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {/* ── STEP 6: HERE TO ── */}
            {currentStep === 'HERE TO' && (
              <motion.div
                key="step-here-to"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.2 }}
                className="flex flex-col"
              >
                <h1 className="text-[28px] sm:text-4xl md:text-5xl font-extrabold text-slate-950 dark:text-white tracking-tight leading-[1.12] mb-6 sm:mb-8">
                  What are you here to do?
                </h1>

                <div className="flex flex-wrap gap-2 sm:gap-2.5 mb-8">
                  {[
                    { label: "Find consistency", icon: Compass },
                    { label: "Grow my account", icon: TrendingUp },
                    { label: "Pass a prop eval", icon: Trophy },
                    { label: "Build discipline", icon: Shield },
                    { label: "Track my performance", icon: BarChart2 },
                    { label: "Stop revenge trading", icon: Ban },
                    { label: "Go full-time", icon: Briefcase },
                    { label: "Something else", icon: Sparkles },
                  ].map((item) => {
                    const isSelected = selectedHereTo.includes(item.label);
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.label}
                        type="button"
                        onClick={() => toggleMultiSelect(item.label, selectedHereTo, setSelectedHereTo)}
                        className={getChipClass(isSelected)}
                      >
                        <Icon size={14} className={getChipIconClass(isSelected)} />
                        <span>{item.label}</span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {/* ── STEP 7: FOUND US ── */}
            {currentStep === 'FOUND US' && (
              <motion.div
                key="step-found-us"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.2 }}
                className="flex flex-col"
              >
                <h1 className="text-[28px] sm:text-4xl md:text-5xl font-extrabold text-slate-950 dark:text-white tracking-tight leading-[1.12] mb-6 sm:mb-8">
                  Where did you hear about us?
                </h1>

                <div className="flex flex-wrap gap-2 sm:gap-2.5 mb-8">
                  {[
                    "Discord", "Instagram", "TikTok", "YouTube", "X", 
                    "A friend", "Google", "AI", "Reddit", "Somewhere else"
                  ].map((item) => {
                    const isSelected = foundUs === item;
                    return (
                      <button
                        key={item}
                        type="button"
                        onClick={() => setFoundUs(item)}
                        className={getChipClass(isSelected)}
                      >
                        <span>{item}</span>
                      </button>
                    );
                  })}
                </div>
              </motion.div>
            )}

            {/* ── STEP 8: ACCOUNT (Completion) ── */}
            {currentStep === 'ACCOUNT' && (
              <motion.div
                key="step-account"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -12 }}
                transition={{ duration: 0.2 }}
                className="flex flex-col"
              >
                <h1 className="text-[28px] sm:text-4xl md:text-5xl font-extrabold text-slate-950 dark:text-white tracking-tight leading-[1.12] mb-3 sm:mb-4">
                  You're all set!
                </h1>
                <p className="text-sm text-slate-500 dark:text-zinc-400 mb-8">
                  Your profile has been created. Welcome to the TradiFive ecosystem.
                </p>

                <div className="bg-slate-50 border border-slate-200/80 dark:border-transparent dark:bg-[#121316] rounded-2xl p-6 mb-8 space-y-4">
                  <div className="flex items-center justify-between pb-1">
                    <span className="text-xs font-mono text-slate-400 dark:text-zinc-500">TRADER IDENTITY</span>
                    <span className="text-sm font-bold text-slate-950 dark:text-white">{name} <span className="text-slate-500 dark:text-zinc-400">(@{handle})</span></span>
                  </div>
                  <div className="flex items-center justify-between pb-1">
                    <span className="text-xs font-mono text-slate-400 dark:text-zinc-500">STYLE & MARKET</span>
                    <span className="text-sm font-semibold text-slate-700 dark:text-zinc-200">{style || "Day trading"} · {market || "Forex"}</span>
                  </div>
                  {selectedEdges.length > 0 && (
                    <div className="flex items-center justify-between pb-1">
                      <span className="text-xs font-mono text-slate-400 dark:text-zinc-500">TRADING EDGE</span>
                      <span className="text-sm font-semibold text-slate-700 dark:text-zinc-200">{selectedEdges.join(", ")}</span>
                    </div>
                  )}
                  {selectedHereTo.length > 0 && (
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-mono text-slate-400 dark:text-zinc-500">PRIMARY GOAL</span>
                      <span className="text-sm font-semibold text-slate-700 dark:text-zinc-200">{selectedHereTo.join(", ")}</span>
                    </div>
                  )}
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {/* ── ACTION BUTTONS ── */}
          <div className="flex items-center gap-4 mt-2">
            <button
              type="button"
              disabled={!isContinueEnabled() || isSaving}
              onClick={handleNext}
              className={`group h-11 px-7 rounded-full text-sm font-bold tracking-wide transition-all duration-200 inline-flex items-center justify-center gap-2 border-0 outline-none select-none ${
                isContinueEnabled() && !isSaving
                  ? "tactile-black-pill text-white hover:text-white shadow-md active:scale-95 cursor-pointer"
                  : "bg-slate-200 border border-slate-200 text-slate-400 dark:bg-zinc-900 dark:border-white/5 dark:text-zinc-600 shadow-none cursor-not-allowed opacity-70"
              }`}
            >
              {isSaving ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin text-white" />
                  <span>Saving...</span>
                </>
              ) : currentStep === 'ACCOUNT' ? (
                <>
                  <span>Enter Dashboard</span>
                  <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
                </>
              ) : (
                <>
                  <span>Continue</span>
                  <ArrowRight size={16} className="transition-transform group-hover:translate-x-0.5" />
                </>
              )}
            </button>

            {currentStepIndex > 1 && currentStepIndex < STEPS_ORDER.length - 1 && (
              <button
                type="button"
                onClick={handleNext}
                className="text-xs text-slate-500 hover:text-slate-950 dark:text-zinc-400 dark:hover:text-white font-medium transition-colors px-2 py-1 cursor-pointer"
              >
                Skip this
              </button>
            )}
          </div>
        </main>
        </div>
      </div>
    </div>
  </div>
);
};
