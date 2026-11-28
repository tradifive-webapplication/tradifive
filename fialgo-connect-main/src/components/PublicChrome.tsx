import React, { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";

export function GoldSep() {
  return (
    <div className="w-full max-w-[1160px] mx-auto px-4 sm:px-7 py-1">
      <div className="relative flex items-center justify-center">
        <div
          className="h-[1.5px] w-full"
          style={{
            background:
              "linear-gradient(90deg, rgba(212,175,55,0) 0%, rgba(212,175,55,0.22) 16%, rgba(234,179,8,0.68) 44%, rgba(254,240,138,0.95) 50%, rgba(234,179,8,0.68) 56%, rgba(212,175,55,0.22) 84%, rgba(212,175,55,0) 100%)",
          }}
        />
        <div aria-hidden="true" className="absolute flex items-center gap-2 px-3 bg-white">
          <span className="w-1 h-1 rounded-full bg-[#D4AF37]/65" />
          <span
            className="w-2.5 h-2.5 rotate-45 rounded-[2px] border border-[#FEF08A]/90 shadow-[0_0_10px_rgba(212,175,55,0.55)]"
            style={{
              background: "linear-gradient(135deg, #FEF9C3 0%, #D4AF37 52%, #92660A 100%)",
            }}
          />
          <span className="w-1 h-1 rounded-full bg-[#D4AF37]/65" />
        </div>
      </div>
    </div>
  );
}

/**
 * Scroll-driven 3D perspective stage for platform consoles and product mockups.
 * Smoothly tilts from subtle 3D perspective into flat crisp focus as the user scrolls.
 */
export function Scroll3DStage({
  children,
  className = "",
}: {
  children: React.ReactNode;
  className?: string;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({
    target: ref,
    offset: ["start end", "center center"],
  });

  const rotateX = useTransform(scrollYProgress, [0, 1], [7, 0]);
  const scale = useTransform(scrollYProgress, [0, 1], [0.965, 1]);
  const y = useTransform(scrollYProgress, [0, 1], [26, 0]);
  const opacity = useTransform(scrollYProgress, [0, 0.45, 1], [0.65, 0.94, 1]);

  return (
    <div ref={ref} style={{ perspective: "1200px" }} className={className}>
      <motion.div
        style={{
          rotateX,
          scale,
          y,
          opacity,
          transformStyle: "preserve-3d",
        }}
      >
        {children}
      </motion.div>
    </div>
  );
}
