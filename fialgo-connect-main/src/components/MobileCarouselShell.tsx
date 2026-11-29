import React, { useRef, useState, useEffect, useCallback } from "react";
import { motion } from "framer-motion";
import { ChevronLeft, ChevronRight } from "lucide-react";

export interface MobileCarouselShellProps {
  children: React.ReactNode;
  total: number;
  trackClassName: string;
  wrapperClassName?: string;
  breakpoint?: "sm" | "md" | "lg";
  tone?: "light" | "frosted";
  hintLabel?: string;
}

const HIDE_CLS: Record<"sm" | "md" | "lg", string> = {
  sm: "sm:hidden",
  md: "md:hidden",
  lg: "lg:hidden",
};

/**
 * Shared mobile horizontal carousel shell used across Landing sections.
 * Desktop layout passes straight through via `trackClassName`; on mobile viewports
 * below `breakpoint`, renders edge prev/next buttons, scroll-synced progress dots,
 * and an unobtrusive nudge hint so users immediately see cards slide horizontally.
 */
export function MobileCarouselShell({
  children,
  total,
  trackClassName,
  wrapperClassName = "",
  breakpoint = "lg",
  tone = "light",
  hintLabel = "Slide",
}: MobileCarouselShellProps) {
  const trackRef = useRef<HTMLDivElement | null>(null);
  const [activeIdx, setActiveIdx] = useState(0);
  const [hasInteracted, setHasInteracted] = useState(false);

  const syncIndex = useCallback(() => {
    const el = trackRef.current;
    if (!el || total <= 1) return;
    const maxScroll = el.scrollWidth - el.clientWidth;
    if (maxScroll <= 4) {
      setActiveIdx(0);
      return;
    }

    // Measure distance to each direct child center for accurate snap-card tracking
    const cards = Array.from(el.children) as HTMLElement[];
    if (cards.length > 0) {
      const containerCenter = el.scrollLeft + el.clientWidth / 2;
      let closestIdx = 0;
      let minDist = Infinity;
      cards.forEach((card, idx) => {
        const cardCenter = card.offsetLeft + card.offsetWidth / 2;
        const dist = Math.abs(containerCenter - cardCenter);
        if (dist < minDist) {
          minDist = dist;
          closestIdx = idx;
        }
      });
      setActiveIdx(Math.min(total - 1, Math.max(0, closestIdx)));
      if (el.scrollLeft > 14) setHasInteracted(true);
      return;
    }

    const ratio = el.scrollLeft / maxScroll;
    setActiveIdx(Math.min(total - 1, Math.max(0, Math.round(ratio * (total - 1)))));
  }, [total]);

  useEffect(() => {
    syncIndex();
    window.addEventListener("resize", syncIndex, { passive: true });
    return () => window.removeEventListener("resize", syncIndex);
  }, [syncIndex]);

  const scrollToCard = (targetIdx: number) => {
    const el = trackRef.current;
    if (!el) return;
    const clamped = Math.max(0, Math.min(total - 1, targetIdx));
    setHasInteracted(true);
    const cards = Array.from(el.children) as HTMLElement[];
    const card = cards[clamped];
    if (card) {
      const targetLeft = card.offsetLeft - (el.clientWidth - card.offsetWidth) / 2;
      el.scrollTo({ left: Math.max(0, targetLeft), behavior: "smooth" });
    } else {
      const step = (el.scrollWidth - el.clientWidth) / Math.max(1, total - 1);
      el.scrollTo({ left: step * clamped, behavior: "smooth" });
    }
    setActiveIdx(clamped);
  };

  const hideOnDesktop = HIDE_CLS[breakpoint];
  const canPrev = activeIdx > 0;
  const canNext = activeIdx < total - 1;
  const isFrosted = tone === "frosted";

  return (
    <div className={`relative ${wrapperClassName}`}>
      {/* Card track (flex snap carousel on mobile, untouched grid on desktop) */}
      <div
        ref={trackRef}
        onScroll={syncIndex}
        className={trackClassName}
      >
        {children}
      </div>

      {/* Left Edge Arrow (mobile only, shown after scrolling past card 1) */}
      {total > 1 && canPrev && (
        <button
          type="button"
          onClick={() => scrollToCard(activeIdx - 1)}
          aria-label="Previous card"
          className={`${hideOnDesktop} absolute left-1.5 top-[44%] -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-white/95 border border-slate-200/90 shadow-[0_6px_18px_rgba(15,23,42,0.14)] flex items-center justify-center text-slate-800 active:scale-95 transition-transform cursor-pointer`}
        >
          <ChevronLeft size={16} strokeWidth={2.2} />
        </button>
      )}

      {/* Right Edge Nudge Arrow (mobile only, gently points right until scrolled) */}
      {total > 1 && canNext && (
        <motion.button
          type="button"
          onClick={() => scrollToCard(activeIdx + 1)}
          aria-label="Next card"
          animate={!hasInteracted ? { x: [0, 4, 0] } : { x: 0 }}
          transition={
            !hasInteracted
              ? { duration: 1.4, repeat: Infinity, ease: "easeInOut" }
              : { duration: 0.2 }
          }
          className={`${hideOnDesktop} absolute right-1.5 top-[44%] -translate-y-1/2 z-20 w-8 h-8 rounded-full bg-white/95 border border-slate-200/90 shadow-[0_6px_18px_rgba(15,23,42,0.16)] flex items-center justify-center text-[#2563EB] active:scale-95 cursor-pointer`}
        >
          <ChevronRight size={16} strokeWidth={2.4} />
        </motion.button>
      )}

      {/* Bottom Interactive Progress Dots + Arrows Pill (mobile only) */}
      {total > 1 && (
        <div
          className={`${hideOnDesktop} mt-3 flex items-center justify-center gap-2`}
        >
          <button
            type="button"
            disabled={!canPrev}
            onClick={() => scrollToCard(activeIdx - 1)}
            aria-label="Slide left"
            className={`w-7 h-7 rounded-full border flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-default ${
              isFrosted
                ? "bg-white/90 border-white/80 text-slate-800 shadow-sm"
                : "bg-white border-slate-200 text-slate-700 hover:bg-slate-50 shadow-2xs"
            }`}
          >
            <ChevronLeft size={14} strokeWidth={2} />
          </button>

          <div
            className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full border ${
              isFrosted
                ? "bg-white/92 backdrop-blur-md border-white/85 shadow-sm"
                : "bg-white border-slate-200/90 shadow-2xs"
            }`}
          >
            <div className="flex items-center gap-1.5">
              {Array.from({ length: total }).map((_, i) => {
                const active = i === activeIdx;
                return (
                  <button
                    key={i}
                    type="button"
                    onClick={() => scrollToCard(i)}
                    aria-label={`Go to slide ${i + 1}`}
                    className={`h-1.5 rounded-full transition-all duration-200 cursor-pointer ${
                      active
                        ? "w-4 bg-[#2563EB]"
                        : "w-1.5 bg-slate-300 hover:bg-slate-400"
                    }`}
                  />
                );
              })}
            </div>
            <span className="text-[10.5px] font-medium text-slate-500 tabular-nums pl-1 border-l border-slate-200">
              {activeIdx + 1}/{total} · {hintLabel}
            </span>
          </div>

          <button
            type="button"
            disabled={!canNext}
            onClick={() => scrollToCard(activeIdx + 1)}
            aria-label="Slide right"
            className={`w-7 h-7 rounded-full border flex items-center justify-center transition-colors cursor-pointer disabled:opacity-35 disabled:cursor-default ${
              isFrosted
                ? "bg-white/90 border-white/80 text-[#2563EB] shadow-sm"
                : "bg-white border-slate-200 text-[#2563EB] hover:bg-blue-50 shadow-2xs"
            }`}
          >
            <ChevronRight size={14} strokeWidth={2} />
          </button>
        </div>
      )}
    </div>
  );
}
