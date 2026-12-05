import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Clock, Lock, Sparkles } from "lucide-react";
import { useLocation } from "react-router-dom";
import {
  LaunchFestivalReveal,
  LAUNCH_CELEBRATION_SESSION_KEY,
} from "./LaunchFestivalReveal";

export const LAUNCH_TARGET_ISO = "2026-12-05T17:55:00+05:30";
export const LAUNCH_TARGET_MS = new Date(LAUNCH_TARGET_ISO).getTime();

export interface LaunchRemaining {
  totalMs: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isLive: boolean;
}

export function computeLaunchRemaining(
  targetMs: number = LAUNCH_TARGET_MS,
  nowMs: number = Date.now()
): LaunchRemaining {
  const diff = Math.max(0, targetMs - nowMs);
  if (diff <= 0) {
    return {
      totalMs: 0,
      days: 0,
      hours: 0,
      minutes: 0,
      seconds: 0,
      isLive: true,
    };
  }

  const totalSeconds = Math.ceil(diff / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  return {
    totalMs: diff,
    days,
    hours,
    minutes,
    seconds,
    isLive: false,
  };
}

function pad2(n: number): string {
  return String(Math.max(0, Math.floor(n))).padStart(2, "0");
}

interface RollingDigitProps {
  digit: string;
  accent?: boolean;
}

/**
 * Fixed-geometry single digit tumbler using solid ink colors directly on motion.span
 * so vertical AnimatePresence up/down transitions never slice or clip digits.
 */
const RollingDigit: React.FC<RollingDigitProps> = ({ digit, accent = false }) => {
  const reduceMotion = useReducedMotion();
  const colorClass = accent ? "text-blue-600" : "text-slate-900";

  if (reduceMotion) {
    return (
      <span
        className={`inline-flex items-center justify-center w-[23px] sm:w-[33px] md:w-[38px] h-[36px] sm:h-[52px] md:h-[58px] tabular-nums font-bold ${colorClass}`}
      >
        {digit}
      </span>
    );
  }

  return (
    <span className="relative inline-block w-[23px] sm:w-[33px] md:w-[38px] h-[36px] sm:h-[52px] md:h-[58px] overflow-hidden select-none shrink-0">
      <AnimatePresence initial={false}>
        <motion.span
          key={digit}
          initial={{ y: "100%", opacity: 0 }}
          animate={{ y: "0%", opacity: 1 }}
          exit={{ y: "-100%", opacity: 0 }}
          transition={{
            duration: 0.34,
            ease: [0.22, 1, 0.36, 1],
          }}
          className={`absolute inset-0 flex items-center justify-center font-bold tabular-nums leading-none will-change-transform ${colorClass}`}
        >
          {digit}
        </motion.span>
      </AnimatePresence>
    </span>
  );
};

interface DigitUnitCardProps {
  value: number;
  label: string;
  accent?: boolean;
}

const DigitUnitCard: React.FC<DigitUnitCardProps> = ({
  value,
  label,
  accent = false,
}) => {
  const two = pad2(value);

  return (
    <div className="flex flex-col items-center gap-1.5 sm:gap-2">
      <div
        className={`relative px-2.5 sm:px-4 py-2 sm:py-3 rounded-2xl border backdrop-blur-md overflow-hidden ${
          accent
            ? "bg-gradient-to-b from-sky-50/95 via-white to-blue-50/90 border-blue-200/90 shadow-[0_10px_26px_rgba(37,99,235,0.10),inset_0_1px_0_#ffffff]"
            : "bg-gradient-to-b from-white via-slate-50/85 to-slate-100/90 border-slate-200/90 shadow-[0_8px_22px_rgba(15,23,42,0.06),inset_0_1px_0_#ffffff]"
        }`}
      >
        {/* Subtle split-flap center seam */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-slate-200/75"
        />
        {/* Soft architectural depth shading */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-2 bg-gradient-to-b from-slate-900/[0.03] to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-2 bg-gradient-to-t from-slate-900/[0.045] to-transparent"
        />

        <div
          style={{ fontFamily: "'Manrope', 'Plus Jakarta Sans', sans-serif" }}
          className="relative z-10 flex items-center justify-center text-[25px] sm:text-[38px] md:text-[42px] leading-none"
        >
          <RollingDigit digit={two[0]} accent={accent} />
          <RollingDigit digit={two[1]} accent={accent} />
        </div>
      </div>

      <span className="text-[9px] sm:text-[10.5px] font-bold uppercase tracking-[0.22em] text-slate-400 select-none">
        {label}
      </span>
    </div>
  );
};

const ColonPulse: React.FC = () => (
  <motion.span
    aria-hidden="true"
    animate={{ opacity: [0.35, 1, 0.35] }}
    transition={{ duration: 1, repeat: Infinity, ease: "easeInOut" }}
    className="pt-2.5 sm:pt-4 text-[18px] sm:text-[26px] md:text-[30px] font-bold text-blue-500/75 select-none leading-none"
  >
    :
  </motion.span>
);

interface LaunchCountdownProps {
  onLaunchCta?: () => void;
}

export const LaunchCountdown: React.FC<LaunchCountdownProps> = ({
  onLaunchCta,
}) => {
  const [remaining, setRemaining] = useState<LaunchRemaining>(() =>
    computeLaunchRemaining(LAUNCH_TARGET_MS, Date.now())
  );

  useEffect(() => {
    const sync = () => {
      setRemaining(computeLaunchRemaining(LAUNCH_TARGET_MS, Date.now()));
    };
    sync();
    const id = window.setInterval(sync, 250);
    return () => window.clearInterval(id);
  }, []);

  return (
    <div className="relative w-full max-w-[360px] sm:max-w-[520px] mx-auto">
      {/* Soft porcelain & sky-blue luxury radial halo */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-5 rounded-[36px] opacity-90 blur-2xl"
        style={{
          background:
            "radial-gradient(ellipse 75% 65% at 50% 50%, rgba(191,219,254,0.55) 0%, rgba(224,242,254,0.4) 55%, transparent 82%)",
        }}
      />

      <div className="relative rounded-[28px] sm:rounded-[32px] border border-slate-200/90 bg-white/95 backdrop-blur-2xl px-4 sm:px-9 py-6 sm:py-9 shadow-[0_28px_72px_rgba(15,23,42,0.12),0_4px_16px_rgba(15,23,42,0.04),inset_0_1px_0_#ffffff] text-center">
        {/* Top TradiFive official light-theme brand crest */}
        <div className="flex flex-col items-center mb-4 sm:mb-6">
          <div className="inline-flex items-center gap-2 mb-3.5">
            <img
              src="/tf-logo.png"
              alt="TradiFive"
              className="w-6 h-6 sm:w-7 sm:h-7 object-contain"
            />
            <img
              src="/Tradifive_logo1.png"
              alt="TradiFive"
              className="h-[19px] sm:h-[22px] w-auto object-contain"
            />
          </div>

          <div className="inline-flex items-center gap-1.5 sm:gap-2 px-3 py-1 rounded-full bg-blue-50/90 border border-blue-200/80 text-[10px] sm:text-[11px] font-bold uppercase tracking-[0.16em] text-blue-700 shadow-2xs">
            <span className="relative flex h-2 w-2 shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-blue-500 opacity-75" />
              <span className="relative inline-flex rounded-full h-2 w-2 bg-blue-600" />
            </span>
            <Lock size={10} className="text-blue-600 shrink-0" />
            <span>Launching Today • 5:55 PM IST</span>
          </div>
        </div>

        <h1
          style={{ fontFamily: "'Manrope', 'Plus Jakarta Sans', sans-serif" }}
          className="text-[21px] sm:text-[28px] md:text-[30px] font-extrabold tracking-[-0.03em] leading-[1.18] text-slate-900 mb-2"
        >
          Grand Launch Countdown
        </h1>
        <p className="text-[12.5px] sm:text-[14px] text-slate-500 font-normal leading-relaxed max-w-[360px] mx-auto mb-6 sm:mb-7">
          Public landing page, onboarding &amp; portal login unlock automatically at{" "}
          <span className="text-slate-900 font-semibold">5:55 PM IST</span> today.
        </p>

        {remaining.isLive ? (
          <div className="flex flex-col items-center gap-3 py-2">
            <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-700 text-[11px] font-bold uppercase tracking-[0.18em]">
              <span>Officially Live Now</span>
            </div>
            {onLaunchCta && (
              <button
                type="button"
                onClick={onLaunchCta}
                className="inline-flex items-center gap-2 px-5 h-10 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-[13px] font-bold shadow-[0_10px_24px_rgba(15,23,42,0.18)] cursor-pointer transition-all active:scale-95"
              >
                <Sparkles size={14} />
                <span>Enter TradiFive</span>
                <ArrowRight size={14} />
              </button>
            )}
          </div>
        ) : (
          <div
            aria-label={`Launching in ${remaining.hours} hours, ${remaining.minutes} minutes, ${remaining.seconds} seconds`}
            className="flex items-start justify-center gap-1.5 sm:gap-3"
          >
            {remaining.days > 0 && (
              <>
                <DigitUnitCard value={remaining.days} label="Days" />
                <ColonPulse />
              </>
            )}

            <DigitUnitCard value={remaining.hours} label="Hours" />
            <ColonPulse />
            <DigitUnitCard value={remaining.minutes} label="Minutes" />
            <ColonPulse />
            <DigitUnitCard value={remaining.seconds} label="Seconds" accent />
          </div>
        )}

        <div className="mt-6 sm:mt-7 pt-4 border-t border-slate-100 flex items-center justify-center gap-1.5 text-[11px] sm:text-[12px] font-medium text-slate-500">
          <Clock size={12.5} className="text-blue-600 shrink-0" />
          <span>Everything opens automatically at 5:55 PM IST</span>
        </div>
      </div>
    </div>
  );
};

interface PreLaunchGateProps {
  children: React.ReactNode;
}

/**
 * Full-viewport bright frosted-white blur gate that prevents public visitors from
 * viewing or interacting with the landing page, login, or portal routes prior to
 * launch (5:55 PM IST). Unlocks automatically when `nowMs >= LAUNCH_TARGET_MS`
 * and reveals the festive balloon + confetti blast "We Are Live!" celebration.
 * Admin routes (`/admin*`) remain accessible.
 */
export const PreLaunchGate: React.FC<PreLaunchGateProps> = ({ children }) => {
  const location = useLocation();
  const [remaining, setRemaining] = useState<LaunchRemaining>(() =>
    computeLaunchRemaining(LAUNCH_TARGET_MS, Date.now())
  );
  const isAdminPath = location.pathname.startsWith("/admin");
  const isLocked = !remaining.isLive && !isAdminPath;
  const wasLockedRef = useRef<boolean>(isLocked);

  const searchParams = new URLSearchParams(location.search);
  const wantsDemoFestival = searchParams.get("previewLaunch") === "festival";
  const [demoFestivalActive, setDemoFestivalActive] = useState<boolean>(wantsDemoFestival);

  const [showFestival, setShowFestival] = useState<boolean>(() => {
    if (wantsDemoFestival) return true;
    if (isAdminPath || !remaining.isLive) return false;
    try {
      return window.sessionStorage.getItem(LAUNCH_CELEBRATION_SESSION_KEY) !== "1";
    } catch {
      return true;
    }
  });

  useEffect(() => {
    if (wantsDemoFestival) {
      setDemoFestivalActive(true);
      setShowFestival(true);
    }
  }, [wantsDemoFestival]);

  useEffect(() => {
    const sync = () => {
      setRemaining(computeLaunchRemaining(LAUNCH_TARGET_MS, Date.now()));
    };
    sync();
    const id = window.setInterval(sync, 250);
    return () => window.clearInterval(id);
  }, []);

  // When countdown crosses from locked -> live while user is on the page, launch festival celebration!
  useEffect(() => {
    if (remaining.isLive && !isAdminPath && wasLockedRef.current) {
      wasLockedRef.current = false;
      setShowFestival(true);
    } else if (!remaining.isLive) {
      wasLockedRef.current = true;
    }
  }, [remaining.isLive, isAdminPath]);

  const handleFestivalComplete = useCallback(() => {
    if (demoFestivalActive && isLocked) {
      setDemoFestivalActive(false);
      setShowFestival(false);
      return;
    }
    try {
      window.sessionStorage.setItem(LAUNCH_CELEBRATION_SESSION_KEY, "1");
    } catch {
      // Ignore storage errors in private browsing
    }
    setDemoFestivalActive(false);
    setShowFestival(false);
  }, [demoFestivalActive, isLocked]);

  useEffect(() => {
    if (!isLocked) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [isLocked]);

  if (!isLocked && !showFestival) {
    return <>{children}</>;
  }

  const isLocalPreview =
    typeof window !== "undefined" &&
    (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1");

  return (
    <div className="relative w-full min-h-[100dvh]">
      {/* When locked: blurred non-interactive backdrop; during live festival: crisp unblurred live page! */}
      <div
        aria-hidden={isLocked && !showFestival}
        onFocusCapture={(e) => {
          if (isLocked && !showFestival && e.target instanceof HTMLElement) e.target.blur();
        }}
        className={
          isLocked && !showFestival
            ? "w-full h-[100dvh] overflow-hidden pointer-events-none select-none filter blur-[18px] brightness-[1.03] saturate-[0.95] scale-[1.03] transition-all duration-500"
            : "w-full min-h-[100dvh] transition-all duration-500"
        }
      >
        {children}
      </div>

      {isLocked && !showFestival && (
        <div className="fixed inset-0 z-[10000] flex items-center justify-center px-3.5 py-6 sm:p-6 bg-white/60 backdrop-blur-2xl overflow-y-auto">
          <motion.div
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
            className="w-full flex flex-col items-center justify-center gap-3 my-auto"
          >
            <LaunchCountdown />
            {isLocalPreview && (
              <button
                type="button"
                onClick={() => {
                  setDemoFestivalActive(true);
                  setShowFestival(true);
                }}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 rounded-full bg-white/90 hover:bg-white border border-slate-200/90 text-[11.5px] font-semibold text-blue-600 shadow-sm cursor-pointer transition-all"
              >
                <Sparkles size={12} />
                <span>Demo 5:55 PM Festival Reveal</span>
              </button>
            )}
          </motion.div>
        </div>
      )}

      {showFestival && (
        <LaunchFestivalReveal
          onComplete={handleFestivalComplete}
        />
      )}
    </div>
  );
};

export default LaunchCountdown;
