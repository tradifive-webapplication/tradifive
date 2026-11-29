import React, { useState, useEffect } from "react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  Menu, X, Sparkles, ChevronRight, Tag, Smartphone, Mail,
  Zap, TrendingUp, Gift, Star,
} from "lucide-react";

// ─── Christmas / Promo Banner ──────────────────────────────────────────────
export function ChristmasPromoBanner() {
  const [visible, setVisible] = useState(true);

  if (!visible) return null;

  return (
    <div
      style={{
        width: "100%",
        background: "linear-gradient(90deg, #0d1b0f 0%, #0a2010 40%, #0d1b0f 100%)",
        borderBottom: "1px solid rgba(34, 197, 94, 0.18)",
        position: "relative",
        zIndex: 1001,
        overflow: "hidden",
      }}
    >
      {/* subtle sparkle line */}
      <div style={{
        position: "absolute", inset: 0, pointerEvents: "none",
        background: "linear-gradient(90deg, transparent 0%, rgba(34,197,94,0.04) 50%, transparent 100%)",
      }} />

      <div style={{
        maxWidth: 1200, margin: "0 auto",
        padding: "9px 16px",
        display: "flex", alignItems: "center", justifyContent: "center",
        gap: 10, flexWrap: "wrap",
        position: "relative",
      }}>
        {/* Christmas icon pill */}
        <div style={{
          display: "flex", alignItems: "center", gap: 5,
          background: "rgba(34,197,94,0.12)",
          border: "1px solid rgba(34,197,94,0.25)",
          borderRadius: 100, padding: "2px 10px 2px 7px",
          flexShrink: 0,
        }}>
          <span style={{ fontSize: 14 }}>🎄</span>
          <span style={{
            fontSize: 10, fontWeight: 800, color: "#4ade80",
            letterSpacing: "0.08em", textTransform: "uppercase",
          }}>
            Holiday Offer
          </span>
        </div>

        {/* Message */}
        <span style={{
          fontSize: 13, color: "rgba(255,255,255,0.88)", fontWeight: 500,
          textAlign: "center", lineHeight: 1.4,
        }}>
          🎅 <strong style={{ color: "#fff" }}>Christmas Special</strong> — Upgrade to Pro or Elite this festive season and trade smarter in 2025!
          <span style={{
            marginLeft: 8,
            background: "linear-gradient(90deg, #4ade80, #22c55e)",
            WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
            fontWeight: 700, fontSize: 13,
          }}>
            Limited slots 🎁
          </span>
        </span>

        {/* CTA */}
        <a
          href="/#pricing"
          onClick={(e) => {
            e.preventDefault();
            const el = document.getElementById("pricing");
            if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
          }}
          style={{
            display: "inline-flex", alignItems: "center", gap: 4,
            background: "linear-gradient(135deg, #16a34a, #15803d)",
            color: "#fff", fontSize: 11.5, fontWeight: 700,
            padding: "5px 14px", borderRadius: 100,
            textDecoration: "none", flexShrink: 0,
            border: "1px solid rgba(74,222,128,0.3)",
            boxShadow: "0 2px 8px rgba(34,197,94,0.25)",
            transition: "all 0.2s ease",
          }}
        >
          <Gift size={11} />
          Claim Offer
        </a>

        {/* Close */}
        <button
          onClick={() => setVisible(false)}
          style={{
            position: "absolute", right: 12, top: "50%", transform: "translateY(-50%)",
            background: "none", border: "none", cursor: "pointer",
            color: "rgba(255,255,255,0.35)", padding: 4, lineHeight: 1,
            display: "flex", alignItems: "center",
          }}
          aria-label="Dismiss banner"
        >
          <X size={13} />
        </button>
      </div>
    </div>
  );
}

// ─── Desktop nav links (single source of truth) ───────────────────────────
const DESKTOP_NAV = [
  { label: "Features",  scrollId: "features",  path: "/#features",  icon: Zap,         color: "#818cf8" },
  { label: "Pricing",   scrollId: "pricing",   path: "/#pricing",   icon: Tag,         color: "#34d399" },
  { label: "App",       scrollId: null,        path: "/download",   icon: Smartphone,  color: "#60a5fa" },
  { label: "Contact",   scrollId: null,        path: "/contact",    icon: Mail,        color: "#f472b6" },
];

// ─── Main Navbar ───────────────────────────────────────────────────────────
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

  void onDownloadClick;

  const handleSignIn = () => {
    if (onSignIn) onSignIn();
    else navigate("/login", { state: { mode: "login" } });
  };
  const handleSignUp = onSignUp || (() => navigate("/login", { state: { mode: "signup" } }));

  useEffect(() => {
    const h = () => {
      const y = window.scrollY;
      setScrolled(y > 20);

      if (alwaysLight) {
        setInLightZone(false);
      } else if (lightOnScroll) {
        const whiteAnchor = document.getElementById("hero-white-zone");
        if (whiteAnchor) setInLightZone(whiteAnchor.getBoundingClientRect().top <= 84);
        else setInLightZone(y > 540);
      } else {
        setInLightZone(false);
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
      setInDeepDives(isActive);
    };
    window.addEventListener("scroll", h, { passive: true });
    window.addEventListener("resize", h, { passive: true });
    h();
    return () => { window.removeEventListener("scroll", h); window.removeEventListener("resize", h); };
  }, [alwaysLight, lightOnScroll]);

  useEffect(() => {
    const timer = setTimeout(() => { import("../pages/Login").catch(() => {}); }, 1000);
    return () => clearTimeout(timer);
  }, []);

  useEffect(() => {
    document.body.style.overflow = mobileMenuOpen ? "hidden" : "auto";
    return () => { document.body.style.overflow = "auto"; };
  }, [mobileMenuOpen]);

  const handleLogoClick = () => {
    if (isHome) window.scrollTo({ top: 0, behavior: "smooth" });
    else navigate("/");
  };

  const handleScrollTo = (e: React.MouseEvent<HTMLElement>, id: string) => {
    if (isHome) {
      e.preventDefault();
      const element = document.getElementById(id);
      if (element) {
        const y = element.getBoundingClientRect().top + window.scrollY - 100;
        window.scrollTo({ top: y, behavior: "smooth" });
      }
      setMobileMenuOpen(false);
    }
  };

  const isLinkActive = (item: typeof DESKTOP_NAV[number]) => {
    if (item.label === "Features") return isFeaturesActive;
    if (item.label === "App") return isAppActive;
    if (item.label === "Contact") return isContactActive;
    return false;
  };

  return (
    <>
      <style>{`
        .nav-link-item {
          font-size: 13px; font-weight: 500; text-decoration: none;
          color: rgba(255,255,255,0.86); padding: 6px 13px;
          border-radius: 999px; transition: all 0.22s cubic-bezier(0.4,0,0.2,1); position: relative;
        }
        .nav-link-item:hover { color: #fff; background: rgba(255,255,255,0.09); }
        .nav-link-item.active { color: #fff; background: rgba(255,255,255,0.14); }
        .nav-light-scrolled .nav-link-item { color: rgba(15,23,42,0.7); }
        .nav-light-scrolled .nav-link-item:hover { color: #0F172A; }
        .nav-light-scrolled .nav-link-item.active { color: #2563EB; }
        @media (max-width: 1024px) {
          .public-nav-container { display: flex !important; justify-content: space-between !important; padding: 0 14px !important; gap: 8px !important; }
          .public-nav-brand, .public-nav-actions { min-width: 0 !important; }
          .public-nav-logo-icon { height: 26px !important; margin-left: 0; }
          .public-nav-logo-text { height: 22px !important; }
          .hide-sm { display: none !important; }
          .hide-on-mobile { display: none !important; }
          .show-sm { display: flex !important; }
          .public-nav { top: 0 !important; left: 0 !important; transform: translateY(var(--nav-translate-y, 0%)) !important; width: 100% !important; max-width: 100% !important; border-radius: 0 !important; border-left: none !important; border-right: none !important; border-top: none !important; height: 60px !important; }
        }
      `}</style>

      {/* Deep-dives hover trigger */}
      {inDeepDives && !mobileMenuOpen && (
        <div
          style={{ position: "fixed", top: 0, left: 0, right: 0, height: "20px", background: "transparent", zIndex: 999, pointerEvents: "auto" }}
          onMouseEnter={() => setIsHoveredTop(true)}
        />
      )}

      <nav
        className={`public-nav ${inLightZone ? "nav-light-scrolled" : ""}`}
        onMouseEnter={() => setIsHoveredTop(true)}
        onMouseLeave={() => setIsHoveredTop(false)}
        style={{
          position: "fixed",
          top: !isHome || scrolled ? 12 : 8,
          left: "50%",
          transform: "translateX(-50%) translateY(var(--nav-translate-y, 0%))",
          ["--nav-translate-y" as any]: inDeepDives && !isHoveredTop && !mobileMenuOpen ? "-120%" : "0%",
          width: !isHome || scrolled ? "min(94%, 1040px)" : "min(96%, 1240px)",
          maxWidth: 1240,
          height: 60,
          borderRadius: !isHome || scrolled ? 999 : 0,
          background: inLightZone
            ? scrolled ? "rgba(255,255,255,0.90)" : "transparent"
            : !isHome || scrolled ? "rgba(8,12,24,0.56)" : "transparent",
          backdropFilter: !isHome || scrolled ? "blur(24px) saturate(1.4)" : "none",
          WebkitBackdropFilter: !isHome || scrolled ? "blur(24px) saturate(1.4)" : "none",
          border: !isHome || scrolled
            ? inLightZone ? "1px solid rgba(15,23,42,0.09)" : "1px solid rgba(255,255,255,0.14)"
            : "1px solid transparent",
          boxShadow: !isHome || scrolled
            ? inLightZone ? "0 12px 32px rgba(15,23,42,0.08), inset 0 1px 0 rgba(255,255,255,0.92)" : "0 14px 36px rgba(2,6,23,0.35), 0 0 0 0.5px rgba(255,255,255,0.08) inset"
            : "none",
          display: "flex", alignItems: "center", justifyContent: "center",
          zIndex: 1000,
          transition: "all 0.4s cubic-bezier(0.22,1,0.36,1)"
        }}
      >
        <div
          className="public-nav-container"
          style={{
            width: "100%",
            padding: !isHome || scrolled ? "0 14px 0 20px" : "0 24px",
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
              <img className="public-nav-logo-text" src="/Tradifive_logo1.png" style={{ height: 26, width: "auto" }} alt="TradiFive" />
            ) : (
              <>
                <img className="public-nav-logo-icon" src="/Logo_only.png" style={{ height: 32, width: "auto" }} alt="Icon" />
                <img className="public-nav-logo-text" src="/Dark mode logo with white.png" style={{ height: 28, width: "auto" }} alt="TradiFive" />
              </>
            )}
          </div>

          {/* Desktop Center Nav */}
          <div
            className="hide-sm"
            style={{ display: "flex", alignItems: "center", justifyContent: "center", justifySelf: "center", gap: 6, whiteSpace: "nowrap" }}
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
              <button onClick={handleSignIn} className="tactile-black-pill rounded-full px-4 py-2 text-[13px] font-semibold cursor-pointer">
                Sign In
              </button>
              <button onClick={handleSignUp} className="tactile-blue-pill rounded-full px-5 py-2 text-[13px] font-bold cursor-pointer">
                Get Started
              </button>
            </div>

            {/* Mobile */}
            <div className="show-sm" style={{ display: "none", alignItems: "center", gap: 8 }}>
              <button
                onClick={handleSignUp}
                className="tactile-blue-pill rounded-full px-3.5 py-1.5 text-[11.5px] font-bold cursor-pointer whitespace-nowrap"
              >
                Get Started
              </button>
              <button
                onClick={() => setMobileMenuOpen(true)}
                aria-label="Open menu"
                style={{
                  background: "rgba(255,255,255,0.08)",
                  border: "1px solid rgba(255,255,255,0.12)",
                  color: inLightZone ? "#0F172A" : "#fff",
                  cursor: "pointer",
                  padding: "7px",
                  borderRadius: "12px",
                  display: "flex",
                  transition: "all 0.15s",
                }}
              >
                <Menu size={20} />
              </button>
            </div>
          </div>
        </div>
      </nav>

      {/* ─── Mobile Drawer ─────────────────────────────────────────────── */}
      <AnimatePresence>
        {mobileMenuOpen && (
          <>
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.2 }}
              style={{
                position: "fixed", inset: 0,
                background: "rgba(0,0,0,0.65)",
                backdropFilter: "blur(10px)",
                WebkitBackdropFilter: "blur(10px)",
                zIndex: 10000,
              }}
              onClick={() => setMobileMenuOpen(false)}
            />

            {/* Panel */}
            <motion.div
              initial={{ x: "100%" }}
              animate={{ x: 0 }}
              exit={{ x: "100%" }}
              transition={{ type: "spring", damping: 28, stiffness: 240 }}
              style={{
                position: "fixed", top: 0, right: 0, bottom: 0,
                width: "82%", maxWidth: 340,
                background: "#080c14",
                borderLeft: "1px solid rgba(255,255,255,0.07)",
                zIndex: 10001,
                display: "flex", flexDirection: "column",
                boxShadow: "-30px 0 80px rgba(0,0,0,0.9)",
                overflow: "hidden",
                borderTopLeftRadius: 24,
                borderBottomLeftRadius: 24,
              }}
            >
              {/* Top gradient accent */}
              <div style={{
                position: "absolute", top: 0, left: "10%", right: "10%", height: 1,
                background: "linear-gradient(to right, transparent, rgba(99,102,241,0.6), transparent)",
              }} />

              {/* Ambient glow top-right */}
              <div style={{
                position: "absolute", top: -60, right: -60, width: 220, height: 220,
                background: "radial-gradient(circle, rgba(99,102,241,0.1) 0%, transparent 70%)",
                pointerEvents: "none",
              }} />
              {/* Ambient glow bottom-left */}
              <div style={{
                position: "absolute", bottom: -40, left: -40, width: 180, height: 180,
                background: "radial-gradient(circle, rgba(16,185,129,0.06) 0%, transparent 70%)",
                pointerEvents: "none",
              }} />

              {/* ── Header ── */}
              <div style={{
                padding: "20px 20px 16px",
                display: "flex", justifyContent: "space-between", alignItems: "center",
                flexShrink: 0,
              }}>
                <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
                  <img src="/favicon.png" style={{ height: 26, width: "auto" }} alt="Icon" />
                  <img src="/Dark mode logo with white.png" style={{ height: 20, width: "auto" }} alt="TradiFive" />
                </div>
                <motion.button
                  whileTap={{ scale: 0.88 }}
                  onClick={() => setMobileMenuOpen(false)}
                  style={{
                    background: "rgba(255,255,255,0.06)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    borderRadius: 12, width: 32, height: 32,
                    display: "flex", alignItems: "center", justifyContent: "center",
                    color: "rgba(255,255,255,0.6)", cursor: "pointer",
                  }}
                >
                  <X size={15} />
                </motion.button>
              </div>

              {/* Divider */}
              <div style={{ height: 1, background: "rgba(255,255,255,0.05)", marginInline: 20 }} />

              {/* ── Nav Links ── */}
              <div style={{
                flex: 1, overflowY: "auto",
                padding: "20px 16px",
                display: "flex", flexDirection: "column", gap: 8,
                WebkitOverflowScrolling: "touch",
              }}>
                {/* Section label */}
                <div style={{
                  fontSize: 10, fontWeight: 700, color: "rgba(255,255,255,0.3)",
                  letterSpacing: "0.14em", textTransform: "uppercase",
                  padding: "0 4px 8px",
                }}>
                  Navigate
                </div>

                {DESKTOP_NAV.map((item, i) => {
                  const Icon = item.icon;
                  const isActive = isLinkActive(item);

                  const content = (
                    <motion.div
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: 0.06 + i * 0.055, duration: 0.3, ease: [0.16, 1, 0.3, 1] }}
                      style={{
                        display: "flex", alignItems: "center", gap: 14,
                        padding: "13px 14px",
                        borderRadius: 16,
                        background: isActive ? "rgba(99,102,241,0.1)" : "rgba(255,255,255,0.03)",
                        border: isActive ? "1px solid rgba(99,102,241,0.25)" : "1px solid rgba(255,255,255,0.07)",
                        cursor: "pointer",
                        transition: "all 0.18s ease",
                      }}
                    >
                      {/* Icon box */}
                      <div style={{
                        width: 38, height: 38, borderRadius: 11,
                        background: `${item.color}18`,
                        border: `1px solid ${item.color}30`,
                        display: "flex", alignItems: "center", justifyContent: "center",
                        flexShrink: 0,
                        color: item.color,
                      }}>
                        <Icon size={16} />
                      </div>

                      {/* Label */}
                      <span style={{
                        flex: 1,
                        fontSize: 15, fontWeight: 600,
                        color: isActive ? "#fff" : "rgba(255,255,255,0.88)",
                        letterSpacing: "-0.01em",
                      }}>
                        {item.label}
                      </span>

                      {/* Arrow */}
                      <ChevronRight
                        size={15}
                        color={isActive ? "rgba(99,102,241,0.7)" : "rgba(255,255,255,0.22)"}
                        style={{ flexShrink: 0 }}
                      />
                    </motion.div>
                  );

                  return item.scrollId ? (
                    <a
                      key={item.label}
                      href={item.path}
                      onClick={(e) => handleScrollTo(e, item.scrollId!)}
                      style={{ textDecoration: "none", display: "block" }}
                    >
                      {content}
                    </a>
                  ) : (
                    <Link
                      key={item.label}
                      to={item.path}
                      onClick={() => setMobileMenuOpen(false)}
                      style={{ textDecoration: "none", display: "block" }}
                    >
                      {content}
                    </Link>
                  );
                })}

                {/* Christmas promo card inside drawer */}
                <motion.div
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.32, duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
                  style={{
                    marginTop: 12,
                    padding: "14px 16px",
                    borderRadius: 18,
                    background: "linear-gradient(135deg, rgba(16,185,129,0.09) 0%, rgba(5,150,105,0.05) 100%)",
                    border: "1px solid rgba(16,185,129,0.18)",
                    display: "flex", alignItems: "center", gap: 12,
                  }}
                >
                  <div style={{
                    width: 40, height: 40, borderRadius: 12,
                    background: "rgba(16,185,129,0.12)",
                    border: "1px solid rgba(16,185,129,0.25)",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 18, flexShrink: 0,
                  }}>
                    🎄
                  </div>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ fontSize: 12.5, fontWeight: 700, color: "#4ade80", marginBottom: 2 }}>
                      Christmas Special
                    </div>
                    <div style={{ fontSize: 11, color: "rgba(255,255,255,0.5)", lineHeight: 1.4 }}>
                      Upgrade this festive season & trade smarter in 2025!
                    </div>
                  </div>
                  <Star size={13} color="rgba(74,222,128,0.5)" style={{ flexShrink: 0 }} />
                </motion.div>
              </div>

              {/* ── Bottom CTA ── */}
              <motion.div
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.2, duration: 0.4, ease: [0.16, 1, 0.3, 1] }}
                style={{
                  padding: "16px 16px 36px",
                  borderTop: "1px solid rgba(255,255,255,0.05)",
                  display: "flex", flexDirection: "column", gap: 10,
                  flexShrink: 0,
                  background: "rgba(255,255,255,0.01)",
                }}
              >
                {/* Sign In */}
                <motion.button
                  whileTap={{ scale: 0.985 }}
                  onClick={(e: any) => { setMobileMenuOpen(false); handleSignIn(e); }}
                  style={{
                    background: "rgba(255,255,255,0.06)",
                    border: "1px solid rgba(255,255,255,0.1)",
                    color: "rgba(255,255,255,0.88)",
                    padding: "13px",
                    borderRadius: 100,
                    fontSize: 14.5, fontWeight: 600,
                    width: "100%",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    gap: 8, cursor: "pointer", outline: "none",
                    transition: "all 0.2s ease",
                  }}
                >
                  Sign In
                </motion.button>

                {/* Get Started */}
                <motion.button
                  whileTap={{ scale: 0.985 }}
                  onClick={() => { setMobileMenuOpen(false); handleSignUp(); }}
                  style={{
                    background: "linear-gradient(135deg, #1e3a5f 0%, #0f2040 100%)",
                    border: "1px solid rgba(96,165,250,0.2)",
                    boxShadow: "0 2px 12px rgba(37,99,235,0.3), inset 0 1px 0 rgba(255,255,255,0.08)",
                    color: "#93c5fd",
                    padding: "14px",
                    borderRadius: 100,
                    fontSize: 14.5, fontWeight: 700,
                    width: "100%",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    gap: 8, cursor: "pointer", outline: "none",
                    transition: "all 0.2s ease",
                  }}
                >
                  <Sparkles size={15} />
                  <span>Get Started Free</span>
                  <TrendingUp size={13} style={{ opacity: 0.7 }} />
                </motion.button>
              </motion.div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </>
  );
}
