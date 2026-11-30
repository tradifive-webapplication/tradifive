import React, { useState, useEffect, useRef } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  ArrowRight,
  Copy,
  Check,
} from "lucide-react";
import {
  Filter as IconlyFilter,
  Category as IconlyCategory,
  TicketStar as IconlyTicketStar,
  Download as IconlyDownload,
  Message as IconlyMessage,
  Discount as IconlyDiscount,
  ChevronRight as IconlyChevronRight,
  CloseSquare as IconlyCloseSquare,
} from "react-iconly";
import {
  readSystemSetting,
  resolvePromoCode,
  writeStoredCoupon,
} from "@/lib/systemSettings";
import {
  useChristmasTheme,
  useFestiveFavicon,
  SantaHatOverlay,
  ButtonSnowCap,
} from "@/components/ChristmasDecor";

export interface PromoBannerConfig {
  enabled: boolean;
  badge: string;
  headline: string;
  subtext: string;
  discountCode?: string;
  ctaLabel: string;
  ctaScrollTo: string;
}

const DEFAULT_PROMO_BANNER: PromoBannerConfig = {
  enabled: true,
  badge: "Winter Offer",
  headline: "15% off Pro & Elite plans",
  subtext: "",
  discountCode: "XMAS15",
  ctaLabel: "Apply code",
  ctaScrollTo: "pricing",
};

function usePromoBannerConfig() {
  const [config, setConfig] = useState<PromoBannerConfig>(DEFAULT_PROMO_BANNER);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const val = await readSystemSetting<PromoBannerConfig>("landing_promo_banner");
        if (cancelled || !val || typeof val !== "object") return;
        setConfig((prev) => ({
          ...prev,
          enabled: val.enabled !== false,
          badge: typeof val.badge === "string" && val.badge.trim() ? val.badge.trim() : prev.badge,
          headline: typeof val.headline === "string" && val.headline.trim() ? val.headline.trim() : prev.headline,
          subtext: typeof val.subtext === "string" ? val.subtext.trim() : prev.subtext,
          discountCode: typeof val.discountCode === "string" ? val.discountCode.trim().toUpperCase() : prev.discountCode,
          ctaLabel: typeof val.ctaLabel === "string" && val.ctaLabel.trim() ? val.ctaLabel.trim() : prev.ctaLabel,
          ctaScrollTo: typeof val.ctaScrollTo === "string" && val.ctaScrollTo.trim() ? val.ctaScrollTo.trim() : prev.ctaScrollTo,
        }));
      } catch {
        // Default seasonal config applies
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  return config;
}

// ─── Top Announcement / Discount Banner ──────────────────────────────────────
export function ChristmasPromoBanner() {
  const config = usePromoBannerConfig();
  const christmas = useChristmasTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [dismissed, setDismissed] = useState(() => {
    try {
      return sessionStorage.getItem("tradifive_promo_dismissed") === "1";
    } catch {
      return false;
    }
  });
  const [copied, setCopied] = useState(false);

  const visible = config.enabled && !dismissed && !christmas.visitorHidden;

  useEffect(() => {
    window.dispatchEvent(new Event("tradifive_banner_change"));
  }, [visible]);

  if (!visible) return null;

  const activateBannerCoupon = async () => {
    const code = (config.discountCode || "").trim().toUpperCase();
    if (!code) return;
    navigator.clipboard?.writeText(code).catch(() => {});
    const resolved = await resolvePromoCode(code);
    writeStoredCoupon(
      resolved ?? {
        code,
        percentOff: 15,
        label: "Winter Offer · 15% Off",
      }
    );
    setCopied(true);
    setTimeout(() => setCopied(false), 2200);
  };

  const handleCta = async (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    await activateBannerCoupon();
    const targetId = config.ctaScrollTo || "pricing";
    if (location.pathname !== "/") {
      navigate(`/#${targetId}`);
      return;
    }
    const el = document.getElementById(targetId);
    if (el) {
      const y = el.getBoundingClientRect().top + window.scrollY - 88;
      window.scrollTo({ top: y, behavior: "smooth" });
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    try {
      sessionStorage.setItem("tradifive_promo_dismissed", "1");
    } catch {}
    setTimeout(() => window.dispatchEvent(new Event("tradifive_banner_change")), 0);
  };

  return (
    <div
      id="top-promo-bar"
      style={{
        width: "100%",
        background: "linear-gradient(180deg, #090E1A 0%, #050811 100%)",
        borderBottom: "1px solid rgba(255, 255, 255, 0.08)",
        position: "relative",
        zIndex: 990,
      }}
    >
      {/* Subtle architectural top specular hairline */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          inset: "0 auto auto 50%",
          transform: "translateX(-50%)",
          width: "min(62%, 520px)",
          height: 1,
          background:
            "linear-gradient(90deg, rgba(255,255,255,0) 0%, rgba(147,197,253,0.34) 50%, rgba(255,255,255,0) 100%)",
          pointerEvents: "none",
        }}
      />

      <div
        style={{
          maxWidth: 1240,
          margin: "0 auto",
          minHeight: 38,
          padding: "7px 42px 7px 16px",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          flexWrap: "wrap",
          gap: "6px 10px",
          position: "relative",
        }}
      >
        {/* Restrained editorial eyebrow with subtle crimson/gold status dot */}
        <span
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 7,
            fontSize: 12,
            fontWeight: 500,
            letterSpacing: "-0.005em",
            color: "#94A3B8",
            flexShrink: 0,
          }}
        >
          <span
            aria-hidden="true"
            style={{
              width: 6,
              height: 6,
              borderRadius: "50%",
              background: "linear-gradient(135deg, #FB7185 0%, #F59E0B 100%)",
              boxShadow: "0 0 8px rgba(251, 113, 133, 0.55)",
              flexShrink: 0,
            }}
          />
          <span>{config.badge}</span>
        </span>

        <span
          className="hidden sm:inline"
          aria-hidden="true"
          style={{ color: "rgba(148, 163, 184, 0.35)", fontSize: 12 }}
        >
          /
        </span>

        <span
          style={{
            fontSize: 12.5,
            letterSpacing: "-0.01em",
            color: "#E2E8F0",
            fontWeight: 500,
            lineHeight: 1.4,
            textAlign: "center",
          }}
        >
          {config.headline}
          {config.subtext ? (
            <span className="hidden md:inline" style={{ color: "rgba(148, 163, 184, 0.85)", fontWeight: 400 }}>
              {" · "}
              {config.subtext}
            </span>
          ) : null}
        </span>

        {config.discountCode ? (
          <button
            type="button"
            onClick={activateBannerCoupon}
            title="Click to copy & apply 15% promo code"
            style={{
              display: "inline-flex",
              alignItems: "center",
              gap: 5,
              background: copied ? "rgba(16, 185, 129, 0.14)" : "rgba(255, 255, 255, 0.06)",
              border: copied
                ? "1px solid rgba(52, 211, 153, 0.35)"
                : "1px solid rgba(255, 255, 255, 0.14)",
              boxShadow: "inset 0 1px 0 rgba(255, 255, 255, 0.08)",
              borderRadius: 999,
              padding: "2px 9px",
              fontSize: 11,
              fontWeight: 600,
              letterSpacing: "0.06em",
              color: copied ? "#6EE7B7" : "#F8FAFC",
              cursor: "pointer",
              lineHeight: 1.45,
              flexShrink: 0,
              transition: "all 0.18s ease",
            }}
          >
            <span>{config.discountCode}</span>
            {copied ? (
              <>
                <Check size={11} strokeWidth={2.2} color="#34D399" />
                <span style={{ fontSize: 10.5, letterSpacing: "0.01em", fontWeight: 500 }}>Applied</span>
              </>
            ) : (
              <Copy size={10.5} strokeWidth={1.75} color="rgba(226, 232, 240, 0.55)" />
            )}
          </button>
        ) : null}

        <a
          href={`/#${config.ctaScrollTo || "pricing"}`}
          onClick={handleCta}
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: 4,
            fontSize: 12,
            fontWeight: 500,
            letterSpacing: "-0.005em",
            color: "#93C5FD",
            textDecoration: "none",
            flexShrink: 0,
            marginLeft: 2,
            transition: "color 0.15s ease",
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.color = "#FFFFFF";
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.color = "#93C5FD";
          }}
        >
          <span>{copied ? "See pricing" : config.ctaLabel}</span>
          <ArrowRight size={11.5} strokeWidth={1.85} />
        </a>

        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Dismiss announcement"
          style={{
            position: "absolute",
            right: 10,
            top: "50%",
            transform: "translateY(-50%)",
            background: "transparent",
            border: "none",
            cursor: "pointer",
            color: "rgba(148, 163, 184, 0.55)",
            padding: 6,
            borderRadius: 6,
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          <X size={13.5} strokeWidth={1.75} />
        </button>
      </div>
    </div>
  );
}

// ─── Desktop nav links (single source of truth for desktop & mobile drawer) ──
const DESKTOP_NAV = [
  {
    label: "Features",
    desc: "Risk Guard, Journal and AI Coach",
    scrollId: "features",
    path: "/#features",
    icon: IconlyCategory,
  },
  {
    label: "Pricing",
    desc: "Starter, Pro and Elite plans",
    scrollId: "pricing",
    path: "/#pricing",
    icon: IconlyTicketStar,
  },
  {
    label: "App",
    desc: "Desktop, iOS and Android apps",
    scrollId: null,
    path: "/download",
    icon: IconlyDownload,
  },
  {
    label: "Contact",
    desc: "Support desk and inquiries",
    scrollId: null,
    path: "/contact",
    icon: IconlyMessage,
  },
];

// ─── Main Navbar ─────────────────────────────────────────────────────────────
export default function PublicNavbar({
  onSignIn,
  onSignUp,
  onDownloadClick,
  lightOnScroll = false,
  alwaysLight = false,
}: {
  onSignIn?: () => void;
  onSignUp?: () => void;
  onDownloadClick?: () => void;
  lightOnScroll?: boolean;
  alwaysLight?: boolean;
}) {
  const navigate = useNavigate();
  const location = useLocation();
  const isHome = location.pathname === "/";
  const isFeaturesActive = isHome && location.hash === "#features";
  const isAppActive = location.pathname === "/download";
  const isContactActive = location.pathname === "/contact";

  const [scrolled, setScrolled] = useState(false);
  const [inLightZone, setInLightZone] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [inDeepDives, setInDeepDives] = useState(false);
  const [isHoveredTop, setIsHoveredTop] = useState(false);
  const navRef = useRef<HTMLElement | null>(null);

  const promoBanner = usePromoBannerConfig();
  const christmas = useChristmasTheme();
  useFestiveFavicon(christmas.showSantaHat);

  void onDownloadClick;

  const handleSignIn = () => {
    if (onSignIn) onSignIn();
    else navigate("/login", { state: { mode: "login" } });
  };
  const handleSignUp = onSignUp || (() => navigate("/login", { state: { mode: "signup" } }));

  useEffect(() => {
    const updateTopDirect = () => {
      const el = navRef.current;
      if (!el) return;
      const isMob = window.innerWidth <= 1024;
      const bannerEl = document.getElementById("top-promo-bar");
      const bannerBottom = bannerEl ? Math.max(0, Math.round(bannerEl.getBoundingClientRect().bottom)) : 0;
      const topPx = isMob ? bannerBottom : bannerBottom > 0 ? bannerBottom + 8 : 12;
      el.style.top = `${topPx}px`;
    };

    const measure = () => {
      updateTopDirect();

      const y = window.scrollY;
      const nextScrolled = y > 36;
      setScrolled((prev) => (prev === nextScrolled ? prev : nextScrolled));

      if (alwaysLight) {
        setInLightZone((prev) => (prev === false ? prev : false));
      } else if (lightOnScroll) {
        const whiteAnchor = document.getElementById("hero-white-zone");
        const nextLight = whiteAnchor ? whiteAnchor.getBoundingClientRect().top <= 84 : y > 540;
        setInLightZone((prev) => (prev === nextLight ? prev : nextLight));
      } else {
        setInLightZone((prev) => (prev === false ? prev : false));
      }

      const deepDives = document.getElementById("deep-dives");
      const hideNavZone = document.getElementById("hide-nav-zone");
      let isActive = false;
      if (deepDives) {
        const rect = deepDives.getBoundingClientRect();
        if (rect.top <= 0 && rect.bottom > 0) isActive = true;
      }
      if (hideNavZone) {
        const rect = hideNavZone.getBoundingClientRect();
        if (rect.top <= window.innerHeight * 0.7 && rect.bottom > 0) isActive = true;
      }
      setInDeepDives((prev) => (prev === isActive ? prev : isActive));
    };

    window.addEventListener("scroll", measure, { passive: true });
    window.addEventListener("resize", measure, { passive: true });
    window.addEventListener("tradifive_banner_change", measure);

    let ro: ResizeObserver | null = null;
    const bannerEl = document.getElementById("top-promo-bar");
    if (bannerEl && typeof ResizeObserver !== "undefined") {
      ro = new ResizeObserver(measure);
      ro.observe(bannerEl);
    }

    measure();
    return () => {
      window.removeEventListener("scroll", measure);
      window.removeEventListener("resize", measure);
      window.removeEventListener("tradifive_banner_change", measure);
      if (ro) ro.disconnect();
    };
  }, [alwaysLight, lightOnScroll, location.pathname]);

  useEffect(() => {
    const timer = setTimeout(() => {
      import("../pages/Login").catch(() => {});
    }, 1000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? "hidden" : "auto";
    return () => {
      document.body.style.overflow = "auto";
    };
  }, [mobileMenuOpen]);

  const handleLogoClick = () => {
    if (isHome) window.scrollTo({ top: 0, behavior: "smooth" });
    else navigate("/");
  };

  const handleScrollTo = (e: React.MouseEvent<HTMLElement>, id: string) => {
    setMobileMenuOpen(false);
    if (isHome) {
      e.preventDefault();
      const element = document.getElementById(id);
      if (element) {
        const y = element.getBoundingClientRect().top + window.scrollY - 96;
        window.scrollTo({ top: y, behavior: "smooth" });
      }
    }
  };

  const isLinkActive = (item: (typeof DESKTOP_NAV)[number]) => {
    if (item.label === "Features") return isFeaturesActive;
    if (item.label === "App") return isAppActive;
    if (item.label === "Contact") return isContactActive;
    return false;
  };

  const isSolidPill = !isHome || scrolled;

  return (
    <>
      <style>{`
        .nav-link-item {
          font-size: 13px; font-weight: 500; text-decoration: none;
          color: rgba(255,255,255,0.86); padding: 6px 13px;
          border-radius: 999px; transition: color 0.2s ease, background 0.2s ease; position: relative;
        }
        .nav-link-item:hover { color: #fff; background: rgba(255,255,255,0.09); }
        .nav-link-item.active { color: #fff; background: rgba(255,255,255,0.14); }
        .nav-light-scrolled .nav-link-item { color: rgba(15,23,42,0.7); }
        .nav-light-scrolled .nav-link-item:hover { color: #0F172A; }
        .nav-light-scrolled .nav-link-item.active { color: #2563EB; }
        @media (max-width: 1024px) {
          .public-nav-container { display: flex !important; justify-content: space-between !important; padding: 0 16px !important; gap: 8px !important; }
          .public-nav-brand, .public-nav-actions { min-width: 0 !important; }
          .public-nav-logo-icon { height: 26px !important; margin-left: 0; }
          .public-nav-logo-text { height: 22px !important; }
          .hide-sm { display: none !important; }
          .hide-on-mobile { display: none !important; }
          .show-sm { display: flex !important; }
          .public-nav {
            left: 0 !important;
            transform: translateY(var(--nav-translate-y, 0%)) !important;
            width: 100% !important;
            max-width: 100% !important;
            border-radius: 0 !important;
            border-left: none !important;
            border-right: none !important;
            border-top: none !important;
            height: 60px !important;
          }
        }
      `}</style>

      {/* Deep-dives hover trigger */}
      {inDeepDives && !mobileMenuOpen && (
        <div
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            height: "20px",
            background: "transparent",
            zIndex: 999,
            pointerEvents: "auto",
          }}
          onMouseEnter={() => setIsHoveredTop(true)}
        />
      )}

      <nav
        ref={navRef}
        className={`public-nav ${inLightZone ? "nav-light-scrolled" : ""}`}
        onMouseEnter={() => setIsHoveredTop(true)}
        onMouseLeave={() => setIsHoveredTop(false)}
        style={{
          position: "fixed",
          top: 12,
          left: "50%",
          transform: "translateX(-50%) translateY(var(--nav-translate-y, 0%))",
          ["--nav-translate-y" as any]: inDeepDives && !isHoveredTop && !mobileMenuOpen ? "-120%" : "0%",
          width: "min(94%, 1120px)",
          maxWidth: 1120,
          height: 60,
          borderRadius: 999,
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          zIndex: 1000,
          transition: "transform 0.28s cubic-bezier(0.22, 1, 0.36, 1)",
          willChange: "transform",
        }}
      >
        {/* GPU-composited frosted pill backdrop (no layout width/radius/blur reflow on scroll) */}
        <div
          aria-hidden="true"
          style={{
            position: "absolute",
            inset: 0,
            borderRadius: "inherit",
            pointerEvents: "none",
            opacity: isSolidPill ? 1 : 0,
            background: inLightZone ? "rgba(255,255,255,0.92)" : "rgba(8,12,24,0.74)",
            backdropFilter: "blur(18px) saturate(1.3)",
            WebkitBackdropFilter: "blur(18px) saturate(1.3)",
            border: inLightZone
              ? "1px solid rgba(15,23,42,0.09)"
              : "1px solid rgba(255,255,255,0.12)",
            boxShadow: inLightZone
              ? "0 12px 32px rgba(15,23,42,0.08), inset 0 1px 0 rgba(255,255,255,0.92)"
              : "0 14px 36px rgba(2,6,23,0.35), 0 0 0 0.5px rgba(255,255,255,0.08) inset",
            transition: "opacity 0.24s cubic-bezier(0.22, 1, 0.36, 1)",
          }}
        />
        <div
          className="public-nav-container"
          style={{
            position: "relative",
            zIndex: 1,
            width: "100%",
            padding: "0 16px 0 20px",
            display: "grid",
            gridTemplateColumns: "1fr auto 1fr",
            alignItems: "center",
            gap: 16,
          }}
        >
          {/* Brand */}
          <div
            className="public-nav-brand"
            style={{ display: "flex", alignItems: "center", gap: 8, cursor: "pointer", justifySelf: "start" }}
            onClick={handleLogoClick}
          >
            {inLightZone ? (
              <span style={{ position: "relative", display: "inline-flex", alignItems: "center" }}>
                {christmas.showSantaHat && <SantaHatOverlay size={20} />}
                <img
                  className="public-nav-logo-text"
                  src="/Tradifive_logo1.png"
                  style={{ height: 26, width: "auto" }}
                  alt="TradiFive"
                />
              </span>
            ) : (
              <>
                <span style={{ position: "relative", display: "inline-flex", alignItems: "center" }}>
                  {christmas.showSantaHat && <SantaHatOverlay size={22} />}
                  <img
                    className="public-nav-logo-icon"
                    src="/Logo_only.png"
                    style={{ height: 32, width: "auto" }}
                    alt="Icon"
                  />
                </span>
                <img
                  className="public-nav-logo-text"
                  src="/Dark mode logo with white.png"
                  style={{ height: 28, width: "auto" }}
                  alt="TradiFive"
                />
              </>
            )}
          </div>

          {/* Desktop Center Nav */}
          <div
            className="hide-sm"
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              justifySelf: "center",
              gap: 6,
              whiteSpace: "nowrap",
            }}
          >
            {DESKTOP_NAV.map((item) =>
              item.scrollId ? (
                <a
                  key={item.label}
                  href={item.path}
                  onClick={(e) => handleScrollTo(e, item.scrollId!)}
                  className={`nav-link-item ${isLinkActive(item) ? "active" : ""}`}
                >
                  {item.label}
                </a>
              ) : (
                <Link
                  key={item.label}
                  to={item.path}
                  className={`nav-link-item ${isLinkActive(item) ? "active" : ""}`}
                >
                  {item.label}
                </Link>
              )
            )}
          </div>

          {/* Right: CTA + Hamburger */}
          <div
            className="public-nav-actions"
            style={{ display: "flex", alignItems: "center", justifyContent: "flex-end", justifySelf: "end", gap: 10 }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: 10 }} className="hide-on-mobile hide-sm">
              <button
                onClick={handleSignIn}
                className="tactile-black-pill relative overflow-visible rounded-full px-4 py-2 text-[13px] font-semibold cursor-pointer"
              >
                {christmas.showSnow && <ButtonSnowCap />}
                <span>Sign In</span>
              </button>
              <button
                onClick={handleSignUp}
                className="tactile-blue-pill relative overflow-visible rounded-full px-5 py-2 text-[13px] font-bold cursor-pointer"
              >
                {christmas.showSnow && <ButtonSnowCap />}
                <span>Get Started</span>
              </button>
            </div>

            {/* Mobile Controls */}
            <div className="show-sm" style={{ display: "none", alignItems: "center", gap: 8 }}>
              <button
                onClick={handleSignUp}
                className="tactile-blue-pill relative overflow-visible rounded-full px-3.5 py-1.5 text-[12px] font-semibold cursor-pointer whitespace-nowrap"
              >
                {christmas.showSnow && <ButtonSnowCap />}
                <span>Get Started</span>
              </button>
              <button
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open navigation menu"
                style={{
                  background: inLightZone ? "rgba(15,23,42,0.05)" : "rgba(255,255,255,0.08)",
                  border: inLightZone
                    ? "1px solid rgba(15,23,42,0.1)"
                    : "1px solid rgba(255,255,255,0.14)",
                  color: inLightZone ? "#0F172A" : "#FFFFFF",
                  cursor: "pointer",
                  width: 36,
                  height: 36,
                  borderRadius: 10,
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  transition: "background 0.15s ease",
                }}
              >
                <IconlyFilter
                  set="two-tone"
                  size={18}
                  primaryColor={inLightZone ? "#0F172A" : "#FFFFFF"}
                  secondaryColor={inLightZone ? "#2563EB" : "#60A5FA"}
                />
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* ─── White Theme Mobile Navigation Drawer (Exact Desktop Parity) ─────── */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
              style={{
                position: "fixed",
                inset: 0,
                background: "rgba(15, 23, 42, 0.42)",
                backdropFilter: "blur(6px)",
                WebkitBackdropFilter: "blur(6px)",
                zIndex: 10000,
              }}
              onClick={() => setMobileMenuOpen(false)}
            />

            {/* White Drawer Sheet */}
            <motion.aside
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
              aria-label="Mobile navigation"
              style={{
                position: "fixed",
                top: 0,
                right: 0,
                bottom: 0,
                width: "86%",
                maxWidth: 352,
                background: "#FFFFFF",
                borderLeft: "1px solid #E2E8F0",
                zIndex: 10001,
                display: "flex",
                flexDirection: "column",
                boxShadow: "-20px 0 60px rgba(15, 23, 42, 0.16)",
              }}
            >
              {/* Header */}
              <div
                style={{
                  height: 64,
                  padding: "0 18px",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between",
                  borderBottom: "1px solid #F1F5F9",
                  background: "#FFFFFF",
                  flexShrink: 0,
                }}
              >
                <div
                  style={{ display: "flex", alignItems: "center", gap: 6, cursor: "pointer" }}
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleLogoClick();
                  }}
                >
                  <span style={{ position: "relative", display: "inline-flex", alignItems: "center" }}>
                    {christmas.showSantaHat && <SantaHatOverlay size={18} />}
                    <img
                      src="/Tradifive_logo1.png"
                      style={{ height: 24, width: "auto" }}
                      alt="TradiFive"
                    />
                  </span>
                </div>
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen(false)}
                  aria-label="Close navigation menu"
                  style={{
                    width: 36,
                    height: 36,
                    borderRadius: 10,
                    background: "#F8FAFC",
                    border: "1px solid #E2E8F0",
                    color: "#475569",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    cursor: "pointer",
                  }}
                >
                  <IconlyCloseSquare
                    set="two-tone"
                    size={18}
                    primaryColor="#475569"
                    secondaryColor="#2563EB"
                  />
                </button>
              </div>

              {/* Navigation Links — systematic white cards matching desktop header */}
              <div
                style={{
                  flex: 1,
                  overflowY: "auto",
                  padding: "18px 16px",
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  WebkitOverflowScrolling: "touch",
                }}
              >
                <div
                  style={{
                    fontSize: 12,
                    fontWeight: 500,
                    color: "#64748B",
                    padding: "0 4px 2px",
                  }}
                >
                  Navigation
                </div>

                {DESKTOP_NAV.map((item) => {
                  const Icon = item.icon;
                  const active = isLinkActive(item);

                  const cardInner = (
                    <div
                      style={{
                        minHeight: 62,
                        padding: "10px 12px",
                        borderRadius: 14,
                        display: "flex",
                        alignItems: "center",
                        gap: 12,
                        background: active ? "#EFF6FF" : "#F8FAFC",
                        border: active ? "1px solid #BFDBFE" : "1px solid #E2E8F0",
                        boxShadow: "0 1px 2px rgba(15, 23, 42, 0.03)",
                        transition: "background 0.15s ease, border-color 0.15s ease",
                      }}
                    >
                      <div
                        style={{
                          width: 38,
                          height: 38,
                          borderRadius: 10,
                          background: active ? "#2563EB" : "#FFFFFF",
                          border: active ? "1px solid #1D4ED8" : "1px solid #E2E8F0",
                          boxShadow: active ? "none" : "0 1px 2px rgba(15, 23, 42, 0.04)",
                          display: "flex",
                          alignItems: "center",
                          justifyContent: "center",
                          flexShrink: 0,
                        }}
                      >
                        <Icon
                          set="two-tone"
                          size={19}
                          primaryColor={active ? "#FFFFFF" : "#0F172A"}
                          secondaryColor={active ? "#BFDBFE" : "#2563EB"}
                        />
                      </div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div
                          style={{
                            fontSize: 14.5,
                            fontWeight: 600,
                            color: active ? "#1D4ED8" : "#0F172A",
                            letterSpacing: "-0.01em",
                            lineHeight: 1.25,
                          }}
                        >
                          {item.label}
                        </div>
                        <div
                          style={{
                            fontSize: 12,
                            fontWeight: 400,
                            color: "#64748B",
                            marginTop: 2,
                            whiteSpace: "nowrap",
                            overflow: "hidden",
                            textOverflow: "ellipsis",
                          }}
                        >
                          {item.desc}
                        </div>
                      </div>
                      <span style={{ display: "inline-flex", flexShrink: 0 }}>
                        <IconlyChevronRight
                          set="light"
                          size={16}
                          primaryColor={active ? "#2563EB" : "#94A3B8"}
                        />
                      </span>
                    </div>
                  );

                  return item.scrollId ? (
                    <a
                      key={item.label}
                      href={item.path}
                      onClick={(e) => handleScrollTo(e, item.scrollId!)}
                      style={{ textDecoration: "none", display: "block" }}
                    >
                      {cardInner}
                    </a>
                  ) : (
                    <Link
                      key={item.label}
                      to={item.path}
                      onClick={() => setMobileMenuOpen(false)}
                      style={{ textDecoration: "none", display: "block" }}
                    >
                      {cardInner}
                    </Link>
                  );
                })}

                {/* Consistent Offer Card (same 14px card & 38px icon tile language) */}
                {promoBanner.enabled && !christmas.visitorHidden && (
                  <a
                    href={`/#${promoBanner.ctaScrollTo || "pricing"}`}
                    onClick={(e) => handleScrollTo(e, promoBanner.ctaScrollTo || "pricing")}
                    style={{
                      marginTop: 4,
                      minHeight: 62,
                      padding: "10px 12px",
                      borderRadius: 14,
                      background: "#F0F7FF",
                      border: "1px solid #BFDBFE",
                      boxShadow: "0 1px 2px rgba(37, 99, 235, 0.05)",
                      textDecoration: "none",
                      display: "flex",
                      alignItems: "center",
                      gap: 12,
                    }}
                  >
                    <div
                      style={{
                        width: 38,
                        height: 38,
                        borderRadius: 10,
                        background: "#FFFFFF",
                        border: "1px solid #BFDBFE",
                        boxShadow: "0 1px 2px rgba(37, 99, 235, 0.06)",
                        display: "flex",
                        alignItems: "center",
                        justifyContent: "center",
                        flexShrink: 0,
                      }}
                    >
                      <IconlyDiscount
                        set="two-tone"
                        size={19}
                        primaryColor="#1D4ED8"
                        secondaryColor="#60A5FA"
                      />
                    </div>
                    <div style={{ flex: 1, minWidth: 0 }}>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: 8,
                          marginBottom: 2,
                        }}
                      >
                        <span
                          style={{
                            fontSize: 12.5,
                            fontWeight: 600,
                            color: "#1D4ED8",
                          }}
                        >
                          {promoBanner.badge}
                        </span>
                        {promoBanner.discountCode ? (
                          <span
                            style={{
                              fontSize: 10.5,
                              fontFamily:
                                "ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace",
                              fontWeight: 600,
                              color: "#0F172A",
                              background: "#FFFFFF",
                              border: "1px solid #CBD5E1",
                              borderRadius: 6,
                              padding: "1px 6px",
                            }}
                          >
                            {promoBanner.discountCode}
                          </span>
                        ) : null}
                      </div>
                      <div
                        style={{
                          fontSize: 12.5,
                          fontWeight: 500,
                          color: "#334155",
                          lineHeight: 1.35,
                        }}
                      >
                        {promoBanner.headline}
                      </div>
                    </div>
                    <span style={{ display: "inline-flex", flexShrink: 0 }}>
                      <IconlyChevronRight set="light" size={16} primaryColor="#2563EB" />
                    </span>
                  </a>
                )}
              </div>

              {/* Footer Actions — consistent pill buttons on white theme */}
              <div
                style={{
                  padding: "16px 16px 26px",
                  borderTop: "1px solid #E2E8F0",
                  background: "#F8FAFC",
                  display: "flex",
                  flexDirection: "column",
                  gap: 10,
                  flexShrink: 0,
                }}
              >
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleSignIn();
                  }}
                  style={{
                    width: "100%",
                    height: 46,
                    borderRadius: 999,
                    background: "#FFFFFF",
                    border: "1px solid #CBD5E1",
                    boxShadow: "0 1px 2px rgba(15, 23, 42, 0.05)",
                    color: "#0F172A",
                    fontSize: 14,
                    fontWeight: 600,
                    cursor: "pointer",
                  }}
                >
                  Sign In
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleSignUp();
                  }}
                  className="tactile-blue-pill w-full h-[46px] rounded-full text-[14px] font-semibold cursor-pointer"
                >
                  Get Started
                </button>
              </div>
            </motion.aside>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
