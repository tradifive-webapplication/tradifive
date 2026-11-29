import React, { useEffect, useRef, useState } from "react";
import { Snowflake, X } from "lucide-react";
import { supabase } from "@/lib/supabase";

export interface SeasonalThemeConfig {
  enabled: boolean;
  showSnow: boolean;
  showLights: boolean;
  showSantaHat: boolean;
}

const DEFAULT_SEASONAL_THEME: SeasonalThemeConfig = {
  enabled: true,
  showSnow: true,
  showLights: true,
  showSantaHat: true,
};

const VISITOR_HIDE_KEY = "tradifive_christmas_hidden";

function readVisitorHidden(): boolean {
  try {
    return localStorage.getItem(VISITOR_HIDE_KEY) === "1";
  } catch {
    return false;
  }
}

/**
 * Global + visitor-controllable Christmas theme state.
 * - Admin controls `system_settings` row `seasonal_theme` (1-click global disable/enable).
 * - Visitor can click the 1-click toggle pill on the landing page to hide/restore locally.
 */
export function useChristmasTheme() {
  const [remoteConfig, setRemoteConfig] = useState<SeasonalThemeConfig>(DEFAULT_SEASONAL_THEME);
  const [visitorHidden, setVisitorHidden] = useState<boolean>(readVisitorHidden);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const { data } = await (supabase.from("system_settings") as any)
          .select("value")
          .eq("id", "seasonal_theme")
          .maybeSingle();

        if (cancelled || !data?.value) return;
        const val = typeof data.value === "string" ? JSON.parse(data.value) : data.value;
        if (val && typeof val === "object") {
          setRemoteConfig({
            enabled: val.enabled !== false,
            showSnow: val.showSnow !== false,
            showLights: val.showLights !== false,
            showSantaHat: val.showSantaHat !== false,
          });
        }
      } catch {
        // Default seasonal theme applies
      }
    })();

    const onChange = () => {
      setVisitorHidden(readVisitorHidden());
    };
    window.addEventListener("tradifive_seasonal_change", onChange);
    return () => {
      cancelled = true;
      window.removeEventListener("tradifive_seasonal_change", onChange);
    };
  }, []);

  const setHiddenForVisitor = (hide: boolean) => {
    try {
      if (hide) localStorage.setItem(VISITOR_HIDE_KEY, "1");
      else localStorage.removeItem(VISITOR_HIDE_KEY);
    } catch {}
    setVisitorHidden(hide);
    window.dispatchEvent(new Event("tradifive_seasonal_change"));
  };

  const active = remoteConfig.enabled && !visitorHidden;

  return {
    active,
    remoteEnabled: remoteConfig.enabled,
    visitorHidden,
    showSnow: active && remoteConfig.showSnow,
    showLights: active && remoteConfig.showLights,
    showSantaHat: active && remoteConfig.showSantaHat,
    hideAll: () => setHiddenForVisitor(true),
    restoreAll: () => setHiddenForVisitor(false),
  };
}

/**
 * Draws /favicon-cropped.png with a crisp Santa hat directly onto the browser tab favicon
 * when `active` is true, and restores the clean default favicon immediately when false.
 */
export function useFestiveFavicon(active: boolean) {
  useEffect(() => {
    const iconLinks = Array.from(
      document.querySelectorAll<HTMLLinkElement>('link[rel="icon"], link[rel="shortcut icon"]')
    );
    if (iconLinks.length === 0) return;

    const restoreOriginals = () => {
      for (const link of iconLinks) {
        link.href = "/favicon-cropped.png";
      }
    };

    if (!active) {
      restoreOriginals();
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = "/favicon-cropped.png";

    img.onload = () => {
      if (cancelled) return;
      try {
        const size = 64;
        const canvas = document.createElement("canvas");
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;

        // Draw base mark shifted slightly down-right so the hat sits cleanly on top
        ctx.drawImage(img, 6, 14, 50, 50);

        // Draw tilted Santa hat perched on top-left corner of the logo
        ctx.save();
        ctx.translate(22, 16);
        ctx.rotate(-0.26);

        // Red conical cap
        ctx.beginPath();
        ctx.moveTo(-16, 4);
        ctx.quadraticCurveTo(-3, -18, 17, -11);
        ctx.quadraticCurveTo(10, -3, 14, 4);
        ctx.closePath();
        const capGrad = ctx.createLinearGradient(-14, -14, 14, 6);
        capGrad.addColorStop(0, "#EF4444");
        capGrad.addColorStop(1, "#B91C1C");
        ctx.fillStyle = capGrad;
        ctx.fill();

        // White fluffy brim
        ctx.beginPath();
        ctx.roundRect(-18, 1, 34, 8, 4);
        ctx.fillStyle = "#F8FAFC";
        ctx.fill();
        ctx.strokeStyle = "rgba(15, 23, 42, 0.25)";
        ctx.lineWidth = 1;
        ctx.stroke();

        // White pom-pom
        ctx.beginPath();
        ctx.arc(17, -10, 4.8, 0, Math.PI * 2);
        ctx.fillStyle = "#FFFFFF";
        ctx.fill();
        ctx.stroke();

        ctx.restore();

        const dataUrl = canvas.toDataURL("image/png");
        for (const link of iconLinks) {
          link.href = dataUrl;
        }
      } catch {
        restoreOriginals();
      }
    };

    return () => {
      cancelled = true;
      restoreOriginals();
    };
  }, [active]);
}

/**
 * Clean SVG Santa Hat overlay positioned neatly on top of the brand mark in the header & drawer.
 */
export function SantaHatOverlay({ size = 24 }: { size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 36 32"
      fill="none"
      aria-hidden="true"
      style={{
        position: "absolute",
        top: -Math.round(size * 0.44),
        left: -Math.round(size * 0.22),
        transform: "rotate(-16deg)",
        pointerEvents: "none",
        filter: "drop-shadow(0 2px 3px rgba(2, 6, 23, 0.45))",
        zIndex: 5,
      }}
    >
      {/* Cap */}
      <path
        d="M5 20.5C6.5 10.5 15 4.5 27.5 6.5C24.5 9.5 23.5 13 24.5 20.5H5Z"
        fill="url(#santaCapGrad)"
      />
      {/* Highlight */}
      <path
        d="M9.5 18C11 11.8 16 8.2 23 8.2"
        stroke="rgba(255,255,255,0.28)"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      {/* Fur brim */}
      <rect
        x="2.5"
        y="18.5"
        width="24"
        height="6"
        rx="3"
        fill="#F8FAFC"
        stroke="rgba(15,23,42,0.14)"
        strokeWidth="0.75"
      />
      {/* Pom-pom */}
      <circle
        cx="28.5"
        cy="7.5"
        r="3.8"
        fill="#FFFFFF"
        stroke="rgba(15,23,42,0.14)"
        strokeWidth="0.75"
      />
      <defs>
        <linearGradient id="santaCapGrad" x1="6" y1="6" x2="24" y2="21" gradientUnits="userSpaceOnUse">
          <stop stopColor="#EF4444" />
          <stop offset="1" stopColor="#B91C1C" />
        </linearGradient>
      </defs>
    </svg>
  );
}

/**
 * Lightweight 60fps falling snow canvas across the landing page viewport.
 */
export function ChristmasSnowCanvas() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const prefersReduced =
      typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;
    if (prefersReduced) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const flakeCount = width < 640 ? 34 : 58;
    const flakes = Array.from({ length: flakeCount }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.6 + Math.random() * 2.4,
      vy: 0.42 + Math.random() * 0.85,
      vx: (Math.random() - 0.5) * 0.38,
      phase: (i * 0.7) % (Math.PI * 2),
      alpha: 0.45 + Math.random() * 0.45,
      isCrystal: i % 5 === 0,
    }));

    let tick = 0;
    const render = () => {
      tick += 0.014;
      ctx.clearRect(0, 0, width, height);

      for (const f of flakes) {
        f.y += f.vy;
        f.x += f.vx + Math.sin(tick + f.phase) * 0.32;

        if (f.y > height + 10) {
          f.y = -10;
          f.x = Math.random() * width;
        }
        if (f.x > width + 10) f.x = -10;
        if (f.x < -10) f.x = width + 10;

        // Subtle cool-slate outer ring so flakes remain clearly visible on white AND dark backgrounds
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r + 0.85, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(96, 165, 250, ${f.alpha * 0.28})`;
        ctx.fill();

        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(255, 255, 255, ${f.alpha})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(148, 163, 184, ${f.alpha * 0.42})`;
        ctx.lineWidth = 0.6;
        ctx.stroke();

        if (f.isCrystal && f.r >= 2.8) {
          ctx.beginPath();
          const arm = f.r * 1.45;
          ctx.moveTo(f.x - arm, f.y);
          ctx.lineTo(f.x + arm, f.y);
          ctx.moveTo(f.x, f.y - arm);
          ctx.lineTo(f.x, f.y + arm);
          ctx.strokeStyle = `rgba(147, 197, 253, ${f.alpha * 0.55})`;
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }
      }

      rafId = requestAnimationFrame(render);
    };

    window.addEventListener("resize", resize, { passive: true });
    rafId = requestAnimationFrame(render);

    return () => {
      window.removeEventListener("resize", resize);
      cancelAnimationFrame(rafId);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      style={{
        position: "fixed",
        inset: 0,
        pointerEvents: "none",
        zIndex: 35,
      }}
    />
  );
}

/**
 * Warm string fairy lights draped cleanly across dark hero & luxury dark sections.
 */
export function ChristmasFairyLights({ variant = "hero" }: { variant?: "hero" | "section" }) {
  const bulbs = [
    { x: 4, y: 12, color: "#FDE68A" },
    { x: 11, y: 20, color: "#FB7185" },
    { x: 18, y: 23, color: "#6EE7B7" },
    { x: 25, y: 17, color: "#93C5FD" },
    { x: 32, y: 12, color: "#FDE68A" },
    { x: 39, y: 20, color: "#FB7185" },
    { x: 46, y: 23, color: "#93C5FD" },
    { x: 53, y: 17, color: "#6EE7B7" },
    { x: 60, y: 12, color: "#FDE68A" },
    { x: 67, y: 20, color: "#FB7185" },
    { x: 74, y: 23, color: "#93C5FD" },
    { x: 81, y: 17, color: "#6EE7B7" },
    { x: 88, y: 12, color: "#FDE68A" },
    { x: 95, y: 20, color: "#FB7185" },
  ];

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute ${
        variant === "hero" ? "top-[62px] sm:top-[68px] z-[9]" : "top-0 z-[5]"
      } inset-x-0 overflow-hidden select-none`}
      style={{ height: 42 }}
    >
      <style>{`
        @keyframes festiveBulbTwinkle {
          0%, 100% { opacity: 0.48; }
          50% { opacity: 1; }
        }
      `}</style>
      <svg
        viewBox="0 0 1000 42"
        preserveAspectRatio="none"
        className="w-full h-full"
        style={{ opacity: 0.85 }}
      >
        {/* Subtle swag wire */}
        <path
          d="M0 6 Q 140 28 280 8 T 560 8 T 840 8 T 1000 18"
          fill="none"
          stroke="rgba(148, 163, 184, 0.28)"
          strokeWidth="1.2"
        />
      </svg>

      {bulbs.map((b, i) => (
        <span
          key={i}
          style={{
            position: "absolute",
            left: `${b.x}%`,
            top: b.y,
            width: 7,
            height: 10,
            borderRadius: "45% 45% 55% 55%",
            background: b.color,
            boxShadow: `0 0 10px ${b.color}, 0 0 18px ${b.color}66`,
            animation: `festiveBulbTwinkle ${2.2 + (i % 4) * 0.55}s ease-in-out ${(i % 5) * 0.35}s infinite`,
            transform: "translateX(-50%)",
          }}
        >
          <span
            style={{
              position: "absolute",
              top: -3,
              left: "50%",
              transform: "translateX(-50%)",
              width: 4,
              height: 3,
              borderRadius: "2px 2px 0 0",
              background: "#334155",
            }}
          />
        </span>
      ))}
    </div>
  );
}

/**
 * 1-click toggle pill for visitors on the Landing page to disable/restore all Christmas decorations at once.
 */
export function ChristmasQuickToggle({
  active,
  remoteEnabled,
  onToggle,
}: {
  active: boolean;
  remoteEnabled: boolean;
  onToggle: () => void;
}) {
  if (!remoteEnabled) return null;

  return (
    <button
      type="button"
      onClick={onToggle}
      title={active ? "Remove Christmas decorations" : "Show Christmas decorations"}
      style={{
        position: "fixed",
        bottom: 18,
        right: 18,
        zIndex: 90,
        display: "inline-flex",
        alignItems: "center",
        gap: 7,
        height: 34,
        padding: "0 12px",
        borderRadius: 999,
        background: "rgba(11, 15, 25, 0.84)",
        backdropFilter: "blur(12px)",
        WebkitBackdropFilter: "blur(12px)",
        border: "1px solid rgba(255, 255, 255, 0.14)",
        boxShadow: "0 8px 24px rgba(2, 6, 23, 0.32)",
        color: "#E2E8F0",
        fontSize: 12,
        fontWeight: 500,
        cursor: "pointer",
        transition: "background 0.15s ease, border-color 0.15s ease",
      }}
    >
      <Snowflake size={13} strokeWidth={1.75} color={active ? "#93C5FD" : "#64748B"} />
      <span>{active ? "Hide festive theme" : "Festive mode"}</span>
      {active && <X size={12} strokeWidth={1.75} color="#94A3B8" />}
    </button>
  );
}
