import React, { useEffect, useRef, useState } from "react";
import { motion, AnimatePresence, useReducedMotion } from "framer-motion";
import { Sparkles } from "lucide-react";

export const LAUNCH_CELEBRATION_SESSION_KEY = "tf_grand_launch_celebrated_v1";

interface BalloonSpec {
  id: number;
  left: string;
  targetTop: string;
  delay: number;
  riseDuration: number;
  popAt: number;
  scale: number;
  color: string;
  highlight: string;
  sway: number;
}

const BALLOONS: BalloonSpec[] = [
  { id: 1, left: "8%", targetTop: "24%", delay: 0.0, riseDuration: 1.05, popAt: 1.15, scale: 0.95, color: "#2563EB", highlight: "#93C5FD", sway: 12 },
  { id: 2, left: "20%", targetTop: "16%", delay: 0.12, riseDuration: 0.98, popAt: 1.25, scale: 1.08, color: "#F59E0B", highlight: "#FDE68A", sway: -14 },
  { id: 3, left: "34%", targetTop: "20%", delay: 0.05, riseDuration: 0.92, popAt: 1.02, scale: 1.12, color: "#0EA5E9", highlight: "#BAE6FD", sway: 10 },
  { id: 4, left: "50%", targetTop: "14%", delay: 0.18, riseDuration: 0.95, popAt: 1.38, scale: 1.16, color: "#EC4899", highlight: "#FBCFE8", sway: -11 },
  { id: 5, left: "66%", targetTop: "19%", delay: 0.08, riseDuration: 1.0, popAt: 1.12, scale: 1.06, color: "#10B981", highlight: "#A7F3D0", sway: 14 },
  { id: 6, left: "80%", targetTop: "15%", delay: 0.16, riseDuration: 1.06, popAt: 1.48, scale: 1.02, color: "#EAB308", highlight: "#FEF08A", sway: -10 },
  { id: 7, left: "91%", targetTop: "25%", delay: 0.06, riseDuration: 1.1, popAt: 1.28, scale: 0.94, color: "#6366F1", highlight: "#C7D2FE", sway: 9 },
  { id: 8, left: "15%", targetTop: "48%", delay: 0.45, riseDuration: 0.95, popAt: 1.75, scale: 0.9, color: "#F43F5E", highlight: "#FECDD3", sway: -12 },
  { id: 9, left: "84%", targetTop: "45%", delay: 0.52, riseDuration: 0.95, popAt: 1.85, scale: 0.92, color: "#38BDF8", highlight: "#E0F2FE", sway: 12 },
  { id: 10, left: "44%", targetTop: "38%", delay: 0.65, riseDuration: 0.9, popAt: 2.05, scale: 1.0, color: "#F59E0B", highlight: "#FEF3C7", sway: -9 },
];

const TWINKLE_STARS = [
  { left: "12%", top: "22%", size: 22, delay: 0.25, color: "#F59E0B" },
  { left: "26%", top: "14%", size: 28, delay: 0.55, color: "#2563EB" },
  { left: "42%", top: "12%", size: 24, delay: 0.35, color: "#EC4899" },
  { left: "58%", top: "11%", size: 28, delay: 0.65, color: "#F59E0B" },
  { left: "74%", top: "16%", size: 26, delay: 0.45, color: "#0EA5E9" },
  { left: "88%", top: "24%", size: 22, delay: 0.75, color: "#10B981" },
  { left: "18%", top: "68%", size: 24, delay: 0.85, color: "#F59E0B" },
  { left: "82%", top: "64%", size: 26, delay: 0.7, color: "#6366F1" },
];

interface ConfettiParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  color: string;
  rot: number;
  vRot: number;
  kind: "ribbon" | "sparkle";
  life: number;
  maxLife: number;
}

const CONFETTI_COLORS = [
  "#2563EB",
  "#0EA5E9",
  "#F59E0B",
  "#FBBF24",
  "#10B981",
  "#EC4899",
  "#6366F1",
  "#F43F5E",
];

interface LaunchFestivalRevealProps {
  onComplete: () => void;
}

/**
 * Non-blocking, transparent festive overlay played directly over the live page
 * at launch time (or once per session for new post-launch visitors):
 * - Balloons rise across the viewport and pop with expanding rings & sparkle blasts
 * - Multi-wave cannon confetti, golden glints, and twinkling stars shower the screen
 * - Sleek floating "We Are Live!" celebration pill animates briefly and disappears cleanly,
 *   leaving zero modal/card behind after the festival completes.
 */
export const LaunchFestivalReveal: React.FC<LaunchFestivalRevealProps> = ({
  onComplete,
}) => {
  const reduceMotion = useReducedMotion();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [poppedIds, setPoppedIds] = useState<number[]>([]);
  const [showLivePill, setShowLivePill] = useState(Boolean(reduceMotion));

  useEffect(() => {
    if (reduceMotion) {
      setShowLivePill(true);
      const doneTimer = window.setTimeout(onComplete, 2600);
      return () => window.clearTimeout(doneTimer);
    }

    const timers: number[] = [];
    BALLOONS.forEach((b) => {
      const t = window.setTimeout(() => {
        setPoppedIds((prev) => (prev.includes(b.id) ? prev : [...prev, b.id]));
      }, Math.round(b.popAt * 1000));
      timers.push(t);
    });

    const pillIn = window.setTimeout(() => setShowLivePill(true), 650);
    const pillOut = window.setTimeout(() => setShowLivePill(false), 3850);
    const done = window.setTimeout(onComplete, 4300);
    timers.push(pillIn, pillOut, done);

    return () => timers.forEach((id) => window.clearTimeout(id));
  }, [onComplete, reduceMotion]);

  // Multi-wave high-DPI confetti, firework & starlight burst engine
  useEffect(() => {
    if (reduceMotion) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    const dpr = Math.min(2, window.devicePixelRatio || 1);

    const resize = () => {
      canvas.width = Math.floor(window.innerWidth * dpr);
      canvas.height = Math.floor(window.innerHeight * dpr);
      canvas.style.width = `${window.innerWidth}px`;
      canvas.style.height = `${window.innerHeight}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener("resize", resize);

    const particles: ConfettiParticle[] = [];

    const spawnBurst = (cx: number, cy: number, count: number, power: number) => {
      for (let i = 0; i < count; i++) {
        const angle = (Math.PI * 2 * i) / count + (Math.random() - 0.5) * 0.5;
        const speed = power * (0.45 + Math.random() * 0.9);
        particles.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed - 2.6,
          w: 6 + Math.random() * 6,
          h: 4 + Math.random() * 5,
          color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
          rot: Math.random() * Math.PI * 2,
          vRot: (Math.random() - 0.5) * 0.28,
          kind: i % 3 === 0 ? "sparkle" : "ribbon",
          life: 0,
          maxLife: 105 + Math.random() * 70,
        });
      }
    };

    const W = () => window.innerWidth;
    const H = () => window.innerHeight;

    // Immediate opening festival cannons
    spawnBurst(W() * 0.12, H() * 0.85, 65, 14);
    spawnBurst(W() * 0.88, H() * 0.85, 65, 14);

    // Mid-air balloon pop blasts & golden sparkle shower waves
    const wave1 = window.setTimeout(() => {
      spawnBurst(W() * 0.5, H() * 0.28, 100, 13.5);
      spawnBurst(W() * 0.25, H() * 0.24, 55, 10);
      spawnBurst(W() * 0.75, H() * 0.24, 55, 10);
    }, 950);

    const wave2 = window.setTimeout(() => {
      spawnBurst(W() * 0.35, H() * 0.22, 65, 11);
      spawnBurst(W() * 0.65, H() * 0.22, 65, 11);
    }, 1700);

    const wave3 = window.setTimeout(() => {
      spawnBurst(W() * 0.5, H() * 0.32, 75, 11.5);
    }, 2400);

    const tick = () => {
      ctx.clearRect(0, 0, W(), H());
      for (let i = particles.length - 1; i >= 0; i--) {
        const p = particles[i];
        p.life += 1;
        if (p.life >= p.maxLife) {
          particles.splice(i, 1);
          continue;
        }
        p.vx *= 0.985;
        p.vy = p.vy * 0.985 + 0.19;
        p.x += p.vx;
        p.y += p.vy;
        p.rot += p.vRot;

        const alpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.save();
        ctx.globalAlpha = alpha;
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillStyle = p.color;

        if (p.kind === "sparkle") {
          const s = p.w * 0.85;
          ctx.beginPath();
          ctx.moveTo(0, -s);
          ctx.quadraticCurveTo(0, 0, s, 0);
          ctx.quadraticCurveTo(0, 0, 0, s);
          ctx.quadraticCurveTo(0, 0, -s, 0);
          ctx.quadraticCurveTo(0, 0, 0, -s);
          ctx.fill();
        } else {
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        }
        ctx.restore();
      }
      rafId = window.requestAnimationFrame(tick);
    };
    rafId = window.requestAnimationFrame(tick);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(wave1);
      window.clearTimeout(wave2);
      window.clearTimeout(wave3);
      window.removeEventListener("resize", resize);
    };
  }, [reduceMotion]);

  return (
    <div
      aria-live="polite"
      className="pointer-events-none fixed inset-0 z-[10050] overflow-hidden"
    >
      {/* Full-viewport firework & confetti sparkle canvas */}
      <canvas
        ref={canvasRef}
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-20"
      />

      {/* Twinkling festival diamond stars */}
      {!reduceMotion &&
        TWINKLE_STARS.map((star, idx) => (
          <motion.svg
            key={`twinkle-star-${idx}`}
            aria-hidden="true"
            viewBox="0 0 24 24"
            initial={{ opacity: 0, scale: 0 }}
            animate={{
              opacity: [0, 1, 0.35, 1, 0],
              scale: [0.4, 1.25, 0.7, 1.25, 0.4],
              rotate: [0, 20, -10, 35, 0],
            }}
            transition={{
              duration: 2.2,
              delay: star.delay,
              repeat: 1,
              ease: "easeInOut",
            }}
            style={{
              left: star.left,
              top: star.top,
              width: star.size,
              height: star.size,
            }}
            className="pointer-events-none fixed z-10"
          >
            <path
              d="M12 1 Q12 12 23 12 Q12 12 12 23 Q12 12 1 12 Q12 12 12 1 Z"
              fill={star.color}
            />
          </motion.svg>
        ))}

      {/* Rising Festive Balloons + Pop Burst Shockwave Rings */}
      {!reduceMotion &&
        BALLOONS.map((b) => {
          const isPopped = poppedIds.includes(b.id);
          return (
            <React.Fragment key={`balloon-${b.id}`}>
              <AnimatePresence>
                {!isPopped ? (
                  <motion.div
                    initial={{ y: "105vh", x: 0, opacity: 0.96, scale: b.scale }}
                    animate={{
                      y: b.targetTop,
                      x: [0, b.sway, -b.sway * 0.7, b.sway * 0.4],
                      opacity: 1,
                    }}
                    exit={{
                      scale: [1, 1.4, 0],
                      opacity: [1, 1, 0],
                      transition: { duration: 0.18, ease: "easeOut" },
                    }}
                    transition={{
                      y: { duration: b.riseDuration, delay: b.delay, ease: [0.22, 1, 0.36, 1] },
                      x: { duration: 1.4, delay: b.delay, ease: "easeInOut" },
                    }}
                    style={{ left: b.left, top: 0 }}
                    className="pointer-events-none fixed z-10 -translate-x-1/2"
                  >
                    <svg width="56" height="86" viewBox="0 0 56 86" className="drop-shadow-[0_10px_18px_rgba(15,23,42,0.18)]">
                      <defs>
                        <radialGradient id={`bg-${b.id}`} cx="32%" cy="28%" r="70%">
                          <stop offset="0%" stopColor={b.highlight} />
                          <stop offset="55%" stopColor={b.color} />
                          <stop offset="100%" stopColor={b.color} stopOpacity="0.92" />
                        </radialGradient>
                      </defs>
                      <ellipse cx="28" cy="29" rx="22" ry="27" fill={`url(#bg-${b.id})`} />
                      <ellipse cx="20" cy="18" rx="4.5" ry="8" transform="rotate(-18 20 18)" fill="#ffffff" opacity="0.45" />
                      <polygon points="28,55 24,60 32,60" fill={b.color} />
                      <path d="M28 60 Q24 70 30 76 Q34 80 27 86" fill="none" stroke="#94A3B8" strokeWidth="1.4" strokeLinecap="round" />
                    </svg>
                  </motion.div>
                ) : (
                  <motion.div
                    initial={{ scale: 0.25, opacity: 1 }}
                    animate={{ scale: 2.3, opacity: 0 }}
                    transition={{ duration: 0.55, ease: "easeOut" }}
                    style={{ left: b.left, top: b.targetTop }}
                    className="pointer-events-none fixed z-10 -translate-x-1/2 -translate-y-1/2"
                  >
                    <div
                      className="w-20 h-20 rounded-full border-[3px]"
                      style={{ borderColor: b.color }}
                    />
                  </motion.div>
                )}
              </AnimatePresence>
            </React.Fragment>
          );
        })}

      {/* Lightweight Floating "We Are Live!" Celebration Ribbon (no blocking box) */}
      <div className="fixed inset-x-0 top-16 sm:top-20 z-30 flex justify-center px-4">
        <AnimatePresence>
          {showLivePill && (
            <motion.div
              initial={{ opacity: 0, y: -18, scale: 0.88 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.94 }}
              transition={{ type: "spring", stiffness: 320, damping: 22 }}
              className="pointer-events-auto inline-flex items-center gap-2.5 sm:gap-3 px-4 sm:px-6 py-2.5 sm:py-3 rounded-full bg-white/95 backdrop-blur-xl border border-amber-300/70 shadow-[0_16px_44px_rgba(15,23,42,0.16),0_0_24px_rgba(245,158,11,0.22)]"
            >
              <span className="relative flex h-2.5 w-2.5 shrink-0">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-500 opacity-75" />
                <span className="relative inline-flex rounded-full h-2.5 w-2.5 bg-emerald-500" />
              </span>
              <Sparkles size={15} className="text-amber-500 shrink-0" />
              <span
                style={{ fontFamily: "'Manrope', 'Plus Jakarta Sans', sans-serif" }}
                className="text-[13.5px] sm:text-[16px] font-extrabold tracking-[-0.02em] text-slate-900 whitespace-nowrap"
              >
                We Are Live!
              </span>
              <span className="hidden sm:inline text-[12px] font-semibold text-slate-500">
                • Welcome to TradiFive
              </span>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  );
};

export default LaunchFestivalReveal;
