import React, { useEffect, useRef, useState } from "react";
import { Snowflake, X } from "lucide-react";
import { readSystemSetting } from "@/lib/systemSettings";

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

export function useChristmasTheme() {
  const [remoteConfig, setRemoteConfig] = useState<SeasonalThemeConfig>(DEFAULT_SEASONAL_THEME);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const val = await readSystemSetting<SeasonalThemeConfig>("seasonal_theme");
        if (cancelled || !val || typeof val !== "object") return;
        setRemoteConfig({
          enabled: val.enabled !== false,
          showSnow: val.showSnow !== false,
          showLights: val.showLights !== false,
          showSantaHat: val.showSantaHat !== false,
        });
      } catch {
        // Default seasonal theme applies
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const active = remoteConfig.enabled;

  return {
    active,
    remoteEnabled: remoteConfig.enabled,
    visitorHidden: false,
    showSnow: active && remoteConfig.showSnow,
    showLights: active && remoteConfig.showLights,
    showSantaHat: active && remoteConfig.showSantaHat,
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
 * Pre-renders a crisp 6-fold icy crystalline snowflake onto an offscreen canvas
 * so animation frames only perform cheap rotated drawImage calls (60fps smooth).
 */
function createCrystalSnowflakeSprite(variant: 0 | 1 | 2): HTMLCanvasElement {
  const size = 96;
  const off = document.createElement("canvas");
  off.width = size;
  off.height = size;
  const c = off.getContext("2d");
  if (!c) return off;

  const cx = size / 2;
  const cy = size / 2;
  const radius = 40;

  c.translate(cx, cy);

  // Soft icy frost aura so crystals read on both dark hero and white sections
  const aura = c.createRadialGradient(0, 0, 2, 0, 0, radius);
  aura.addColorStop(0, "rgba(255, 255, 255, 0.9)");
  aura.addColorStop(0.35, "rgba(224, 242, 254, 0.45)");
  aura.addColorStop(1, "rgba(147, 197, 253, 0)");
  c.fillStyle = aura;
  c.beginPath();
  c.arc(0, 0, radius, 0, Math.PI * 2);
  c.fill();

  const drawSingleCrystalArm = () => {
    // Main crystal spine + beveled spear tip
    const spineW = variant === 2 ? 2.4 : 2.0;
    c.beginPath();
    c.moveTo(-spineW, 0);
    c.lineTo(-spineW * 0.72, -radius + 8);
    c.lineTo(0, -radius);
    c.lineTo(spineW * 0.72, -radius + 8);
    c.lineTo(spineW, 0);
    c.closePath();

    const armGrad = c.createLinearGradient(-4, 0, 4, -radius);
    armGrad.addColorStop(0, "#FFFFFF");
    armGrad.addColorStop(0.55, "#E0F2FE");
    armGrad.addColorStop(1, "#93C5FD");
    c.fillStyle = armGrad;
    c.fill();
    c.strokeStyle = "rgba(37, 99, 235, 0.58)";
    c.lineWidth = 1.1;
    c.stroke();

    // Inner bright highlight ridge along spine
    c.beginPath();
    c.moveTo(0, -4);
    c.lineTo(0, -radius + 3);
    c.strokeStyle = "rgba(255, 255, 255, 0.95)";
    c.lineWidth = 1.1;
    c.stroke();

    // Dendritic side branches (3 tiered pairs along each arm, just like natural ice crystals)
    const tiers =
      variant === 0
        ? [
            { y: -15, len: 10.5 },
            { y: -24, len: 13.5 },
            { y: -32, len: 7.5 },
          ]
        : variant === 1
          ? [
              { y: -14, len: 12 },
              { y: -23, len: 11 },
              { y: -31, len: 6.5 },
            ]
          : [
              { y: -16, len: 9.5 },
              { y: -25, len: 12.5 },
              { y: -33, len: 7 },
            ];

    for (const tier of tiers) {
      for (const dir of [-1, 1] as const) {
        c.beginPath();
        c.moveTo(0, tier.y);
        c.lineTo(dir * tier.len * 0.76, tier.y - tier.len * 0.72);
        c.lineTo(dir * tier.len, tier.y - tier.len * 0.52);
        c.lineTo(dir * 1.4, tier.y + 2.4);
        c.closePath();

        c.fillStyle = "rgba(240, 249, 255, 0.95)";
        c.fill();
        c.strokeStyle = "rgba(59, 130, 246, 0.52)";
        c.lineWidth = 0.95;
        c.stroke();
      }
    }
  };

  for (let b = 0; b < 6; b++) {
    c.save();
    c.rotate((b * Math.PI) / 3);
    drawSingleCrystalArm();
    c.restore();
  }

  // Central hexagonal crystal star hub
  c.beginPath();
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3;
    const x = Math.cos(a) * 8.5;
    const y = Math.sin(a) * 8.5;
    if (i === 0) c.moveTo(x, y);
    else c.lineTo(x, y);
  }
  c.closePath();
  c.fillStyle = "#FFFFFF";
  c.fill();
  c.strokeStyle = "rgba(59, 130, 246, 0.52)";
  c.lineWidth = 1.1;
  c.stroke();

  return off;
}

/**
 * Lightweight 60fps falling crystalline snow canvas + settled interactive bottom snow bank.
 * Snow settles smoothly along the bottom edge and kicks up/swirls naturally when cursor or touch moves.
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

    const sprites = [
      createCrystalSnowflakeSprite(0),
      createCrystalSnowflakeSprite(1),
      createCrystalSnowflakeSprite(2),
    ];

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const bankHeightAt = (x: number) => {
      const wave1 = Math.sin((x / Math.max(width, 320)) * Math.PI * 3 + 0.4) * 4.5;
      const wave2 = Math.cos((x / Math.max(width, 320)) * Math.PI * 6.5) * 2.5;
      return (width < 640 ? 12 : 16) + wave1 + wave2;
    };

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

    // Pointer wind & interaction state (passive listeners, never blocks UI clicks)
    const pointer = {
      x: width * 0.5,
      y: height * 0.5,
      vx: 0,
      vy: 0,
      speed: 0,
      active: false,
      lastMoveAt: 0,
    };

    const updatePointer = (clientX: number, clientY: number) => {
      const now = performance.now();
      const dx = pointer.active ? clientX - pointer.x : 0;
      const dy = pointer.active ? clientY - pointer.y : 0;
      pointer.x = clientX;
      pointer.y = clientY;
      pointer.vx = Math.max(-28, Math.min(28, dx));
      pointer.vy = Math.max(-28, Math.min(28, dy));
      pointer.speed = Math.hypot(pointer.vx, pointer.vy);
      pointer.active = true;
      pointer.lastMoveAt = now;
    };

    const onMouseMove = (e: MouseEvent) => updatePointer(e.clientX, e.clientY);
    const onTouchMove = (e: TouchEvent) => {
      if (e.touches && e.touches.length > 0) {
        updatePointer(e.touches[0].clientX, e.touches[0].clientY);
      }
    };
    const onScroll = () => {
      pointer.lastMoveAt = performance.now();
      pointer.speed = Math.max(pointer.speed, 6);
      pointer.vx = (Math.random() - 0.5) * 8;
    };

    const crystalCount = width < 640 ? 22 : 38;
    const crystals = Array.from({ length: crystalCount }, (_, i) => {
      const layer = i % 3;
      const size =
        layer === 0
          ? 10 + Math.random() * 4
          : layer === 1
            ? 14 + Math.random() * 6
            : 20 + Math.random() * 7;
      return {
        x: Math.random() * width,
        y: Math.random() * height,
        size,
        spriteIdx: i % 3,
        vy: layer === 0 ? 0.35 + Math.random() * 0.28 : layer === 1 ? 0.55 + Math.random() * 0.35 : 0.78 + Math.random() * 0.42,
        vx: (Math.random() - 0.5) * 0.32,
        windVx: 0,
        windVy: 0,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.012,
        phase: (i * 0.8) % (Math.PI * 2),
        alpha: layer === 0 ? 0.5 + Math.random() * 0.25 : layer === 1 ? 0.68 + Math.random() * 0.22 : 0.8 + Math.random() * 0.18,
      };
    });

    const speckCount = width < 640 ? 14 : 24;
    const specks = Array.from({ length: speckCount }, (_, i) => ({
      x: Math.random() * width,
      y: Math.random() * height,
      r: 1.1 + Math.random() * 1.4,
      vy: 0.45 + Math.random() * 0.55,
      windVx: 0,
      phase: (i * 0.6) % (Math.PI * 2),
      alpha: 0.35 + Math.random() * 0.35,
    }));

    // Settled bottom snow particles that kick up and swirl when the cursor/finger moves
    const bottomCount = width < 640 ? 85 : 155;
    const bottomSnow = Array.from({ length: bottomCount }, (_, i) => {
      const homeX = (i / bottomCount) * width + (Math.random() - 0.5) * 14;
      const depth = Math.random();
      return {
        homeX,
        x: homeX,
        y: height - 2 - depth * bankHeightAt(homeX),
        depth,
        vx: 0,
        vy: 0,
        r: 1.5 + Math.random() * 2.9,
        isCrystal: i % 7 === 0,
        spriteIdx: i % 3,
        angle: Math.random() * Math.PI * 2,
        spin: (Math.random() - 0.5) * 0.06,
        alpha: 0.65 + Math.random() * 0.32,
      };
    });

    let tick = 0;
    const render = () => {
      tick += 0.014;
      ctx.clearRect(0, 0, width, height);

      const now = performance.now();
      const pointerMoving = pointer.active && now - pointer.lastMoveAt < 180;
      if (!pointerMoving) {
        pointer.vx *= 0.88;
        pointer.vy *= 0.88;
        pointer.speed *= 0.86;
      }

      // 1. Falling tiny frost specks + gentle pointer breeze
      for (const s of specks) {
        if (pointerMoving) {
          const dx = s.x - pointer.x;
          const dy = s.y - pointer.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 140) {
            const force = (1 - dist / 140) * 0.65;
            s.windVx += (pointer.vx * 0.14 + (dx / (dist + 1)) * force * 2) * 0.25;
          }
        }
        s.windVx *= 0.94;
        s.y += s.vy;
        s.x += s.windVx + Math.sin(tick + s.phase) * 0.25;
        if (s.y > height - 6) {
          s.y = -6;
          s.x = Math.random() * width;
          s.windVx = 0;
        }
        if (s.x > width + 8) s.x = -8;
        if (s.x < -8) s.x = width + 8;

        ctx.beginPath();
        ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2);
        ctx.fillStyle = `rgba(186, 230, 253, ${Math.min(0.88, s.alpha + 0.22)})`;
        ctx.fill();
        ctx.strokeStyle = `rgba(59, 130, 246, ${s.alpha * 0.32})`;
        ctx.lineWidth = 0.6;
        ctx.stroke();
      }

      // 2. Falling 6-fold crystal snowflakes with interactive wind response
      for (const f of crystals) {
        if (pointerMoving) {
          const dx = f.x - pointer.x;
          const dy = f.y - pointer.y;
          const dist = Math.hypot(dx, dy);
          if (dist < 160) {
            const boost = 1 - dist / 160;
            f.windVx += pointer.vx * 0.04 * boost + (dx / (dist + 1)) * boost * 0.45;
            f.windVy += (dy / (dist + 1)) * boost * 0.28 - Math.abs(pointer.vx) * 0.012 * boost;
          }
        }
        f.windVx *= 0.95;
        f.windVy *= 0.95;

        f.y += f.vy + f.windVy;
        f.x += f.vx + f.windVx + Math.sin(tick + f.phase) * 0.38;
        f.angle += f.spin + f.windVx * 0.015;

        if (f.y > height + f.size * 0.4) {
          f.y = -f.size;
          f.x = Math.random() * width;
          f.windVx = 0;
          f.windVy = 0;
        }
        if (f.x > width + f.size) f.x = -f.size;
        if (f.x < -f.size) f.x = width + f.size;

        const half = f.size / 2;
        ctx.save();
        ctx.translate(f.x, f.y);
        ctx.rotate(f.angle);
        ctx.globalAlpha = f.alpha;
        ctx.drawImage(sprites[f.spriteIdx], -half, -half, f.size, f.size);
        ctx.restore();
      }

      // 3. Soft sculpted bottom snow bank cushion along the lower viewport edge
      ctx.save();
      ctx.beginPath();
      ctx.moveTo(0, height);
      const step = Math.max(24, Math.floor(width / 28));
      for (let x = 0; x <= width + step; x += step) {
        const clampedX = Math.min(width, x);
        const ripple =
          pointerMoving && Math.abs(clampedX - pointer.x) < 160
            ? Math.sin((clampedX - pointer.x) * 0.04) * Math.min(5, pointer.speed * 0.28)
            : 0;
        ctx.lineTo(clampedX, height - bankHeightAt(clampedX) - Math.max(0, ripple));
      }
      ctx.lineTo(width, height);
      ctx.closePath();
      const bankGrad = ctx.createLinearGradient(0, height - 24, 0, height);
      bankGrad.addColorStop(0, "rgba(255, 255, 255, 0.72)");
      bankGrad.addColorStop(0.55, "rgba(241, 245, 249, 0.86)");
      bankGrad.addColorStop(1, "rgba(224, 242, 254, 0.92)");
      ctx.fillStyle = bankGrad;
      ctx.fill();
      ctx.strokeStyle = "rgba(186, 230, 253, 0.75)";
      ctx.lineWidth = 1.2;
      ctx.stroke();
      ctx.restore();

      // 4. Interactive bottom snow grains that kick up & swirl when moving mouse or finger
      const nearBottom = pointer.y > height - 220;
      const fastSweep = pointer.speed > 7.5;
      for (const p of bottomSnow) {
        const restY = height - 2 - p.depth * bankHeightAt(p.homeX);

        if (pointerMoving) {
          const dx = p.x - pointer.x;
          const dy = p.y - pointer.y;
          const dist = Math.hypot(dx, dy);

          // Direct strong swirl when pointer moves near bottom snow
          if (nearBottom && dist < 170) {
            const intensity = (1 - dist / 170) * Math.min(2.2, 0.55 + pointer.speed * 0.11);
            p.vy -= (1.4 + Math.random() * 2.6) * intensity;
            p.vx += pointer.vx * 0.24 * intensity + (dx >= 0 ? 1 : -1) * (0.8 + Math.random() * 1.4) * intensity;
          } else if (fastSweep && Math.abs(dx) < 260) {
            // Even moving higher on screen kicks up a light wind gust along bottom snow!
            const gust = (1 - Math.abs(dx) / 260) * Math.min(1.1, pointer.speed * 0.045);
            p.vy -= (0.7 + Math.random() * 1.5) * gust;
            p.vx += pointer.vx * 0.14 * gust;
          }
        }

        // Apply gentle gravity + air resistance when airborne, smoothly return to bottom bank
        if (p.y < restY - 0.5 || Math.abs(p.vy) > 0.05 || Math.abs(p.vx) > 0.05) {
          p.vy += 0.085; // gravity
          p.vx *= 0.97;
          p.x += p.vx + Math.sin(tick * 2 + p.homeX * 0.05) * 0.25;
          p.y += p.vy;
          p.angle += p.spin + p.vx * 0.03;

          if (p.y >= restY) {
            p.y = restY;
            p.vy = 0;
            p.vx *= 0.45;
          }
        } else {
          // Gentle horizontal drift back toward resting spot
          p.x += (p.homeX - p.x) * 0.02;
          p.y = restY;
        }

        if (p.x > width + 10) p.x = -10;
        if (p.x < -10) p.x = width + 10;

        if (p.isCrystal) {
          const sz = p.r * 3.1;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.angle);
          ctx.globalAlpha = p.alpha;
          ctx.drawImage(sprites[p.spriteIdx], -sz / 2, -sz / 2, sz, sz);
          ctx.restore();
        } else {
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
          ctx.fillStyle = `rgba(255, 255, 255, ${p.alpha})`;
          ctx.fill();
          ctx.strokeStyle = "rgba(147, 197, 253, 0.55)";
          ctx.lineWidth = 0.7;
          ctx.stroke();
        }
      }

      rafId = requestAnimationFrame(render);
    };

    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("mousemove", onMouseMove, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("scroll", onScroll, { passive: true });
    rafId = requestAnimationFrame(render);

    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("scroll", onScroll);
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
 * Warm string fairy lights draped cleanly across dark hero, luxury dark sections, and /home header.
 */
export function ChristmasFairyLights({ variant = "hero" }: { variant?: "hero" | "section" | "home" }) {
  const isHome = variant === "home";
  const bulbs = isHome
    ? [
        { x: 5, y: 11, color: "#FBBF24" },
        { x: 13, y: 16, color: "#FB7185" },
        { x: 21, y: 18, color: "#34D399" },
        { x: 29, y: 14, color: "#60A5FA" },
        { x: 37, y: 10, color: "#FBBF24" },
        { x: 45, y: 16, color: "#FB7185" },
        { x: 53, y: 18, color: "#60A5FA" },
        { x: 61, y: 13, color: "#34D399" },
        { x: 69, y: 10, color: "#FBBF24" },
        { x: 77, y: 16, color: "#FB7185" },
        { x: 85, y: 17, color: "#60A5FA" },
        { x: 93, y: 12, color: "#34D399" },
      ]
    : [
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
      className={`pointer-events-none ${
        isHome
          ? "absolute left-0 right-0 -bottom-[24px] z-[25]"
          : `absolute ${variant === "hero" ? "top-[62px] sm:top-[68px] z-[9]" : "top-0 z-[5]"} inset-x-0`
      } overflow-visible select-none`}
      style={{ height: isHome ? 28 : 42 }}
    >
      <style>{`
        @keyframes festiveBulbTwinkle {
          0%, 100% { opacity: 0.5; transform: translateX(-50%) scale(0.92); }
          50% { opacity: 1; transform: translateX(-50%) scale(1.1); }
        }
      `}</style>
      <svg
        viewBox={isHome ? "0 0 1000 28" : "0 0 1000 42"}
        preserveAspectRatio="none"
        className="w-full h-full"
        style={{ opacity: isHome ? 0.9 : 0.85 }}
      >
        <path
          d={
            isHome
              ? "M0 2 Q 140 22 280 4 T 560 4 T 840 4 T 1000 12"
              : "M0 6 Q 140 28 280 8 T 560 8 T 840 8 T 1000 18"
          }
          fill="none"
          stroke={isHome ? "rgba(100, 116, 139, 0.35)" : "rgba(148, 163, 184, 0.28)"}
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
            width: isHome ? 6.5 : 7,
            height: isHome ? 9 : 10,
            borderRadius: "45% 45% 55% 55%",
            background: b.color,
            boxShadow: `0 0 9px ${b.color}, 0 0 18px ${b.color}88`,
            animation: `festiveBulbTwinkle ${2.1 + (i % 4) * 0.5}s ease-in-out ${(i % 5) * 0.32}s infinite`,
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

/**
 * Subtle, sculpted fresh-snow ridge resting naturally across the top arc of pill CTAs
 * without visual clipping or jagged protrusions. Non-interactive.
 */
export function ButtonSnowCap() {
  return (
    <svg
      viewBox="0 0 120 14"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="pointer-events-none absolute bottom-[calc(100%-0.5px)] left-[16%] w-[68%] h-[7px] z-20 select-none overflow-visible"
      style={{ filter: "drop-shadow(0 -1px 2px rgba(15, 23, 42, 0.14))" }}
    >
      {/* Crisp white snow bank resting cleanly above the button top edge */}
      <path
        d="M3 13.5 C 12 7.5, 28 5.2, 46 6.8 C 60 8.0, 74 3.2, 92 4.8 C 105 5.9, 113 9.2, 117 13.5 Z"
        fill="#FFFFFF"
      />
      {/* Subtle icy blue highlight near the contact rim above the button */}
      <path
        d="M5 13.5 C 24 11.4, 48 11.8, 72 11.3 C 92 10.9, 106 11.6, 115 13.5 Z"
        fill="rgba(219, 234, 254, 0.85)"
      />
    </svg>
  );
}

/**
 * Soft accumulated snowbank & delicate icicles resting on top edge of cards
 * (Hero AI Coach Composer, Hero Dashboard bezel, Workflow steps, Pricing cards, etc.).
 */
export function CardSnowDrift({ compact = false }: { compact?: boolean }) {
  return (
    <svg
      viewBox="0 0 600 22"
      preserveAspectRatio="none"
      aria-hidden="true"
      className={
        compact
          ? "pointer-events-none absolute -top-[6px] left-3 right-3 w-[calc(100%-24px)] h-[14px] z-20 select-none overflow-visible"
          : "pointer-events-none absolute -top-[8px] left-3 right-3 w-[calc(100%-24px)] h-[18px] z-20 select-none overflow-visible"
      }
      style={{ filter: "drop-shadow(0 3px 5px rgba(15, 23, 42, 0.16))" }}
    >
      {/* Translucent frost rim & soft shadow */}
      <path
        d="M4 11.5 C 24 4, 54 6, 86 9 C 118 11.8, 148 3, 188 6.2 C 228 9.2, 258 10.5, 304 5.5 C 348 1, 384 9.2, 424 7.5 C 464 5.8, 496 2.5, 536 6.8 C 562 9.5, 582 7, 596 11.5 C 580 14, 558 12.2, 534 13.8 C 502 15.8, 466 12, 428 13.8 C 386 15.8, 344 12.2, 302 13.6 C 258 15, 222 12.2, 180 13.8 C 138 15.4, 96 12, 54 13.6 C 30 14.5, 14 13.6, 4 11.5 Z"
        fill="#E0F2FE"
      />
      {/* Pure crisp white upper snow drift */}
      <path
        d="M6 10.5 C 25 3.2, 55 5.2, 87 8 C 119 10.6, 149 2, 189 5.2 C 229 8.2, 259 9.2, 305 4.4 C 349 0, 385 8.2, 425 6.4 C 465 4.6, 497 1.6, 537 5.8 C 562 8.4, 581 6, 594 10.5 C 570 11.5, 538 11.2, 504 11.5 C 458 11.8, 412 11.2, 366 11.6 C 314 12, 260 11.2, 206 11.6 C 148 12, 92 11.2, 40 11.5 C 22 11.6, 12 11.2, 6 10.5 Z"
        fill="#FFFFFF"
      />
      {/* Subtle delicate icicle drips */}
      <path
        d="M68 11.5 C 68 15.2, 70.2 18, 71.2 18 C 72.2 18, 74.2 15.2, 74.2 11.5 Z"
        fill="rgba(224, 242, 254, 0.9)"
      />
      <path
        d="M196 11.5 C 196 14.6, 197.8 16.8, 198.6 16.8 C 199.4 16.8, 201 14.6, 201 11.5 Z"
        fill="rgba(255, 255, 255, 0.88)"
      />
      <path
        d="M446 11.2 C 446 15.6, 448.2 18.8, 449.2 18.8 C 450.2 18.8, 452.4 15.6, 452.4 11.2 Z"
        fill="rgba(224, 242, 254, 0.92)"
      />
      <path
        d="M526 11.5 C 526 14.2, 527.5 16.2, 528.3 16.2 C 529.1 16.2, 530.5 14.2, 530.5 11.5 Z"
        fill="rgba(255, 255, 255, 0.88)"
      />
    </svg>
  );
}
