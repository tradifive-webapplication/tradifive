import React, { useEffect, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { ArrowRight, Clock, Sparkles } from "lucide-react";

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
}

const RollingDigit: React.FC<RollingDigitProps> = ({ digit }) => {
  const reduceMotion = useReducedMotion();

  if (reduceMotion) {
    return (
      <span className="inline-flex items-center justify-center w-[0.66em] tabular-nums">
        {digit}
      </span>
    );
  }

  return (
    <span className="relative inline-flex items-center justify-center w-[0.64em] h-[1.16em] overflow-hidden select-none">
      <AnimatePresence mode="popLayout" initial={false}>
        <motion.span
          key={digit}
          initial={{ y: "100%", opacity: 0, scale: 0.92, filter: "blur(3px)" }}
          animate={{ y: "0%", opacity: 1, scale: 1, filter: "blur(0px)" }}
          exit={{ y: "-100%", opacity: 0, scale: 0.92, filter: "blur(3px)" }}
          transition={{
            type: "spring",
            stiffness: 360,
            damping: 30,
            mass: 0.72,
          }}
          className="absolute inset-0 flex items-center justify-center tabular-nums will-change-transform"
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
  const d0 = two[0];
  const d1 = two[1];

  return (
    <div className="flex flex-col items-center gap-1.5">
      <div
        className={`relative px-2.5 sm:px-3.5 py-2 sm:py-2.5 rounded-2xl border backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_10px_28px_rgba(2,6,23,0.45)] overflow-hidden ${
          accent
            ? "bg-gradient-to-b from-blue-500/20 via-slate-900/85 to-slate-950/95 border-sky-300/30"
            : "bg-gradient-to-b from-white/[0.10] via-slate-900/80 to-slate-950/95 border-white/15"
        }`}
      >
        {/* Subtle horizontal split-flap hairline */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-1/2 h-px bg-white/[0.08]"
        />
        {/* Top & bottom interior cylinder depth fade */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 h-2.5 bg-gradient-to-b from-black/35 to-transparent"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 h-2.5 bg-gradient-to-t from-black/40 to-transparent"
        />

        <div
          style={{ fontFamily: "'Manrope', 'Plus Jakarta Sans', sans-serif" }}
          className={`relative z-10 flex items-center justify-center text-[24px] sm:text-[34px] md:text-[38px] font-bold tracking-[-0.02em] leading-none ${
            accent
              ? "bg-gradient-to-b from-white via-sky-100 to-sky-300 bg-clip-text text-transparent"
              : "bg-gradient-to-b from-white via-white to-slate-300 bg-clip-text text-transparent"
          }`}
        >
          <RollingDigit digit={d0} />
          <RollingDigit digit={d1} />
        </div>
      </div>

      <span className="text-[9.5px] sm:text-[10.5px] font-semibold uppercase tracking-[0.22em] text-blue-200/75 select-none">
        {label}
      </span>
    </div>
  );
};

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
    <motion.div
      initial={{ opacity: 0, y: 14, scale: 0.98 }}
      animate={{ opacity: 1, y: 0, scale: 1 }}
      transition={{ duration: 0.55, delay: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="relative mt-6 sm:mt-8 w-full max-w-[460px] mx-auto"
    >
      {/* Ambient cosmic glow halo behind the launch timer */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -inset-3 rounded-3xl opacity-70 blur-xl"
        style={{
          background:
            "radial-gradient(ellipse 75% 60% at 50% 50%, rgba(56,189,248,0.22) 0%, rgba(37,99,235,0.12) 55%, transparent 80%)",
        }}
      />

      <div className="relative rounded-3xl border border-white/15 bg-slate-950/65 backdrop-blur-xl px-4 sm:px-6 py-4 sm:py-5 shadow-[0_20px_50px_rgba(2,6,23,0.65),inset_0_1px_0_rgba(255,255,255,0.12)]">
        <AnimatePresence mode="wait">
          {remaining.isLive ? (
            <motion.div
              key="launch-live"
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.35 }}
              className="flex flex-col items-center gap-3 py-1"
            >
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-[11px] font-bold uppercase tracking-[0.18em]">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
                </span>
                <span>Officially Live • 5:55 PM IST</span>
              </div>
              <p className="text-sm sm:text-[15px] font-semibold text-white">
                TradiFive Evening Launch is Live
              </p>
              {onLaunchCta && (
                <button
                  type="button"
                  onClick={onLaunchCta}
                  className="inline-flex items-center gap-2 px-5 h-10 rounded-full bg-gradient-to-r from-blue-500 to-sky-400 hover:brightness-110 text-white text-xs sm:text-[13px] font-bold shadow-[0_8px_24px_rgba(56,189,248,0.35)] cursor-pointer transition-all active:scale-95"
                >
                  <Sparkles size={14} />
                  <span>Enter TradiFive</span>
                  <ArrowRight size={14} />
                </button>
              )}
            </motion.div>
          ) : (
            <motion.div
              key="launch-counting"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              className="flex flex-col items-center"
            >
              {/* Status eyebrow pill */}
              <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-white/[0.06] border border-white/10 text-[10.5px] sm:text-[11px] font-semibold uppercase tracking-[0.18em] text-sky-200/95 mb-3.5">
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-sky-400 opacity-75" />
                  <span className="relative inline-flex rounded-full h-2 w-2 bg-sky-400" />
                </span>
                <Clock size={11} className="text-sky-300 shrink-0" />
                <span>Launching Today • 5:55 PM IST</span>
              </div>

              {/* Rolling Digit Tumbler Row */}
              <div
                aria-live="off"
                aria-label={`Launching in ${remaining.hours} hours, ${remaining.minutes} minutes, ${remaining.seconds} seconds`}
                className="flex items-start justify-center gap-1.5 sm:gap-2.5"
              >
                {remaining.days > 0 && (
                  <>
                    <DigitUnitCard value={remaining.days} label="Days" />
                    <motion.span
                      animate={{ opacity: [0.35, 1, 0.35] }}
                      transition={{ duration: 1, repeat: Infinity, ease: "easeInOut" }}
                      className="pt-2.5 sm:pt-3 text-[20px] sm:text-[26px] font-bold text-sky-300/75 select-none leading-none"
                    >
                      :
                    </motion.span>
                  </>
                )}

                <DigitUnitCard value={remaining.hours} label="Hours" />

                <motion.span
                  animate={{ opacity: [0.35, 1, 0.35] }}
                  transition={{ duration: 1, repeat: Infinity, ease: "easeInOut" }}
                  className="pt-2.5 sm:pt-3 text-[20px] sm:text-[26px] font-bold text-sky-300/75 select-none leading-none"
                >
                  :
                </motion.span>

                <DigitUnitCard value={remaining.minutes} label="Minutes" />

                <motion.span
                  animate={{ opacity: [0.35, 1, 0.35] }}
                  transition={{ duration: 1, repeat: Infinity, ease: "easeInOut" }}
                  className="pt-2.5 sm:pt-3 text-[20px] sm:text-[26px] font-bold text-sky-300/75 select-none leading-none"
                >
                  :
                </motion.span>

                <DigitUnitCard value={remaining.seconds} label="Seconds" accent />
              </div>

              <p className="mt-3 text-[11px] sm:text-[11.5px] font-medium text-slate-300/80 tracking-wide">
                Full public access unlocks at <span className="text-white font-semibold">5:55 PM IST</span>
              </p>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </motion.div>
  );
};

export default LaunchCountdown;
