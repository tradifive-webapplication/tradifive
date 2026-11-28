import React, { useEffect, useState } from "react";
import PublicNavbar from "@/components/PublicNavbar";
import PublicFooter from "@/components/PublicFooter";
import {
  Monitor,
  Smartphone,
  Laptop,
  Globe,
  Zap,
  Shield,
  Bell,
  BarChart2,
  MessageSquare,
  Trophy,
  LayoutDashboard,
  ShieldCheck,
  BookOpen,
  Users,
  BookText,
  Sparkles,
  Crown,
  Rss,
  ArrowRight,
  Check,
  CheckCircle2,
  Download,
  QrCode,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const MOBILE_FEATURES = [
  {
    num: "01",
    icon: BarChart2,
    title: "Live Portfolio",
    desc: "Monitor connected MT5 accounts on the move — equity, drawdown headroom, win rate, and open exposure.",
  },
  {
    num: "02",
    icon: Bell,
    title: "Smart Session Alerts",
    desc: "Instant threshold notifications when daily drawdown rules approach or cooldown locks arm.",
  },
  {
    num: "03",
    icon: Shield,
    title: "Risk Guard Control",
    desc: "Review daily loss boundaries or trigger cooldown protection from anywhere.",
  },
  {
    num: "04",
    icon: MessageSquare,
    title: "Community Pulse",
    desc: "Follow disciplined traders, read structured setups, and message inside private channels.",
  },
  {
    num: "05",
    icon: Trophy,
    title: "Competition Radar",
    desc: "Track rule-weighted tournament standings cleanly across active market sessions.",
  },
  {
    num: "06",
    icon: Zap,
    title: "Auto-Synced Journal",
    desc: "Every trade syncs straight to your workspace journal without manual spreadsheet entry.",
  },
];

const SCREENS = [
  {
    num: "01",
    title: "Dashboard",
    desc: "Real-time equity & session health",
    icon: LayoutDashboard,
    accent: "text-[#2563EB] bg-blue-50 border-blue-200/80",
  },
  {
    num: "02",
    title: "Risk Guard",
    desc: "Drawdown caps & cooldown shield",
    icon: ShieldCheck,
    accent: "text-emerald-600 bg-emerald-50 border-emerald-200/80",
  },
  {
    num: "03",
    title: "Pulse Feed",
    desc: "Disciplined trader network",
    icon: Rss,
    accent: "text-slate-800 bg-slate-100 border-slate-200",
  },
  {
    num: "04",
    title: "Smart Journal",
    desc: "Automated fill & note memory",
    icon: BookOpen,
    accent: "text-sky-600 bg-sky-50 border-sky-200/80",
  },
];

const DESKTOP_FEATURES = [
  {
    num: "01",
    icon: Monitor,
    title: "Multi-Workspace Layouts",
    desc: "Arrange your journal, analytics curves, Risk Guard rules, and community feeds in one unified desktop shell.",
  },
  {
    num: "02",
    icon: Zap,
    title: "Seamless Broker Sync",
    desc: "Reliable broker telemetry syncing directly into your private journal with zero manual imports.",
  },
  {
    num: "03",
    icon: BarChart2,
    title: "Session Expectancy Suite",
    desc: "Evaluate win rate, R-multiples, session bias, and time-of-day consistency across accounts.",
  },
  {
    num: "04",
    icon: Shield,
    title: "Autonomous Risk Guard",
    desc: "Background session locking, daily loss limits, and trade-count boundaries enforced consistently.",
  },
];

const APP_SHOWCASE_TABS = [
  {
    num: "01",
    icon: Users,
    badge: "bg-blue-50 text-[#2563EB] border-blue-200",
    label: "Community",
    title: "A focused network built for serious traders.",
    desc: "Follow consistent performers, explore structured session notes, join channels, and stay sharp inside a noise-free feed.",
    bullets: [
      "Clean social trade stream",
      "Public & private analyst channels",
      "Direct messaging with peers & mentors",
      "Discipline-focused leaderboard views",
    ],
    btnText: "Explore Community",
    mobileShot: "/community.jpeg",
    desktopShot: "/homedesktop.png",
  },
  {
    num: "02",
    icon: ShieldCheck,
    badge: "bg-emerald-50 text-emerald-700 border-emerald-200",
    label: "Risk Guard",
    title: "Protect your capital before emotions take over.",
    desc: "Track live drawdown headroom, configure automated daily limits, and arm cooldown locks cleanly from desktop or mobile.",
    bullets: [
      "Daily loss limit enforcement",
      "Max drawdown kill-switch",
      "Post-loss cooldown timer",
      "Instant exposure alerts",
    ],
    btnText: "Activate Risk Guard",
    mobileShot: "/risk_guard_.jpeg",
    desktopShot: "/riskguarddesktop.png",
  },
  {
    num: "03",
    icon: BookText,
    badge: "bg-sky-50 text-sky-700 border-sky-200",
    label: "AI Journal",
    title: "Every trade logged and structured automatically.",
    desc: "Connect once and let TradiFive catalog every execution cleanly with chart screenshots, setups, and reflections.",
    bullets: [
      "Zero manual trade entry",
      "Clear R-multiple breakdowns",
      "Session & instrument expectancy maps",
      "Structured post-session tags",
    ],
    btnText: "Open Journal",
    mobileShot: "/journal page.jpeg",
    desktopShot: "/journaldesktop.png",
  },
  {
    num: "04",
    icon: Sparkles,
    badge: "bg-amber-50 text-amber-800 border-amber-200",
    label: "AI Coach",
    title: "Your calm post-session trading mentor.",
    desc: "Review your actual trade history with objective AI insights — spotting overtrading windows before habits compound.",
    bullets: [
      "Objective session debriefs",
      "Behavioral habit pattern detection",
      "Rule-adherence reflections",
      "Weekly improvement checklists",
    ],
    btnText: "Try AI Coach",
    mobileShot: "/aicoach page.jpeg",
    desktopShot: "/aicoachdesktop.png",
  },
  {
    num: "05",
    icon: Crown,
    badge: "bg-slate-100 text-slate-800 border-slate-200",
    label: "Creator Hub",
    title: "Run private rooms and mentor rooms with clarity.",
    desc: "Host curated signal broadcast rooms, share structured recaps, and keep your community organized in one place.",
    bullets: [
      "Structured signal broadcast channels",
      "Clean member & tier controls",
      "Organized market breakdown archives",
      "Unified channel analytics",
    ],
    btnText: "Explore Creator Hub",
    mobileShot: "/creator hub.jpeg",
    desktopShot: "/mentordesktop.png",
  },
];

function GoldSep() {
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

export default function DownloadAppPublic() {
  const navigate = useNavigate();
  const handleStart = () => navigate("/login", { state: { mode: "signup" } });
  const handleSignIn = () => navigate("/login", { state: { mode: "login" } });
  const [activeFeature, setActiveFeature] = useState(0);
  const [activePocket, setActivePocket] = useState(0);
  const [deviceView, setDeviceView] = useState<"mobile" | "desktop">("mobile");
  const [showQrModal, setShowQrModal] = useState(false);

  useEffect(() => {
    document.documentElement.classList.remove("dark");
    document.body.style.backgroundColor = "#ffffff";
    document.body.style.color = "#0F172A";
  }, []);

  const active = APP_SHOWCASE_TABS[activeFeature];

  return (
    <div className="min-h-screen bg-white text-slate-900 overflow-x-hidden">
      <PublicNavbar
        alwaysLight
        onSignIn={handleSignIn}
        onSignUp={handleStart}
        onDownloadClick={() => {}}
      />

      <main>
        {/* HERO & SYSTEMATIC 3-PLATFORM DISTRIBUTION MATRIX */}
        <section className="pt-28 sm:pt-36 pb-20 px-4 sm:px-7 relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-16 left-1/2 -translate-x-1/2 w-[720px] h-[320px] rounded-full opacity-55"
            style={{
              background:
                "radial-gradient(60% 70% at 50% 45%, rgba(239, 246, 255, 0.95) 0%, rgba(255, 255, 255, 0) 100%)",
            }}
          />

          <div className="max-w-[1160px] mx-auto relative z-10">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: EASE }}
              className="text-center max-w-[700px] mx-auto mb-12 sm:mb-14"
            >
              <span className="tactile-black-pill inline-flex items-center justify-center rounded-full px-4 py-1.5 text-[12px] font-semibold tracking-[-0.01em] text-white mb-5">
                Apps &amp; Platforms
              </span>

              <h1
                style={{ fontFamily: "'Manrope', 'Plus Jakarta Sans', sans-serif" }}
                className="text-[36px] sm:text-[54px] tracking-[-0.036em] leading-[1.06] text-slate-950 mb-5"
              >
                <span className="font-bold">Take TradiFive</span>
                <span className="block font-normal text-slate-400">
                  everywhere you trade.
                </span>
              </h1>

              <p className="text-[15.5px] sm:text-[17px] font-normal text-slate-600 leading-relaxed max-w-[560px] mx-auto">
                Full execution governance on your desktop. Instant journal reviews and Risk Guard visibility in your pocket across macOS, Windows, Web, iOS, and Android.
              </p>
            </motion.div>

            {/* 3 Systematic Platform Cards (Desktop · Flagship Mobile · Web Terminal) */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-5 sm:gap-6 items-stretch">
              {/* Card 01: Desktop Suite (macOS & Windows) */}
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.08, ease: EASE }}
                className="rounded-[26px] border border-slate-200/90 bg-[#FAFAFC] p-6 sm:p-7 flex flex-col justify-between shadow-[0_14px_36px_-20px_rgba(15,23,42,0.08)] hover:bg-white hover:border-slate-300/80 transition-all"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-5">
                    <span className="w-11 h-11 rounded-[14px_6px_14px_6px] bg-white border border-slate-200/90 text-slate-900 flex items-center justify-center shadow-2xs">
                      <Laptop size={20} />
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-[10.5px] font-mono font-bold text-emerald-700">
                      Desktop Live
                    </span>
                  </div>

                  <h2 className="text-[20px] font-bold tracking-tight text-slate-950 mb-2">
                    Desktop Terminal
                  </h2>
                  <p className="text-[13.5px] text-slate-600 leading-relaxed mb-6">
                    Dedicated native workspace built for multi-monitor setups, quick journal review, and continuous Risk Guard monitoring.
                  </p>

                  <div className="rounded-xl bg-white border border-slate-200/80 px-3.5 py-2.5 space-y-1.5 mb-6 text-[12px]">
                    <div className="flex items-center justify-between text-slate-600">
                      <span>macOS Universal</span>
                      <span className="font-mono font-semibold text-slate-900">.DMG Installer</span>
                    </div>
                    <div className="flex items-center justify-between text-slate-600">
                      <span>Windows / Cross-OS</span>
                      <span className="font-mono font-semibold text-slate-900">Instant Web App</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <a
                    href="/Tradifive_macOS_Installer.dmg"
                    download
                    className="tactile-black-pill w-full h-11 rounded-full text-[13.5px] font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <Download size={15} />
                    <span>Download for macOS</span>
                  </a>
                  <button
                    type="button"
                    onClick={handleStart}
                    className="w-full h-10 rounded-full text-[13px] font-semibold inline-flex items-center justify-center gap-1.5 bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 transition-colors cursor-pointer"
                  >
                    <span>Open Windows / Web Access</span>
                    <ArrowRight size={13.5} />
                  </button>
                </div>
              </motion.div>

              {/* Card 02: Flagship Obsidian Center Card — Mobile Companion (iOS & Android) */}
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.14, ease: EASE }}
                className="relative overflow-hidden rounded-[26px] border border-slate-800 bg-[#0B0F19] text-white p-6 sm:p-7 flex flex-col justify-between shadow-[0_32px_70px_-20px_rgba(11,15,25,0.5)] lg:-my-3 lg:py-9"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-64 h-40 rounded-full bg-blue-600/20 blur-3xl"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-blue-400/50 to-transparent"
                />

                <div className="relative z-10">
                  <div className="flex items-center justify-between gap-2 mb-5">
                    <span className="w-11 h-11 rounded-[14px_6px_14px_6px] bg-white/10 border border-white/15 text-white flex items-center justify-center">
                      <Smartphone size={20} />
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-blue-500/15 border border-blue-400/30 text-[10.5px] font-mono font-bold text-blue-300">
                      iOS &amp; Android
                    </span>
                  </div>

                  <h2 className="text-[21px] font-bold tracking-tight text-white mb-2">
                    TradiFive Companion
                  </h2>
                  <p className="text-[13.5px] text-slate-300 leading-relaxed mb-5">
                    Check open drawdown rules, review AI debriefs, and stay synced with your channels anywhere you go.
                  </p>

                  {/* Android QR Preview Strip */}
                  <div className="rounded-xl bg-white/[0.06] border border-white/10 p-3 flex items-center justify-between gap-3 mb-6">
                    <div className="flex items-center gap-3 min-w-0">
                      <img
                        src="/apk_download_qr.png"
                        alt="Android App QR"
                        className="w-11 h-11 rounded-lg bg-white p-0.5 object-contain shrink-0"
                      />
                      <div className="min-w-0">
                        <div className="text-[12px] font-semibold text-white truncate">
                          Scan for Android APK
                        </div>
                        <div className="text-[10.5px] text-slate-400 truncate">
                          Instant direct mobile build
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowQrModal(true)}
                      className="px-2.5 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 border border-white/15 text-[11px] font-semibold text-white inline-flex items-center gap-1 shrink-0 cursor-pointer transition-colors"
                    >
                      <QrCode size={12} />
                      <span>Enlarge</span>
                    </button>
                  </div>
                </div>

                <div className="relative z-10 space-y-2.5">
                  <button
                    type="button"
                    onClick={handleStart}
                    className="tactile-blue-pill w-full h-11 rounded-full text-[13.5px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>App Store — iOS Early Access</span>
                    <ArrowRight size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowQrModal(true)}
                    className="w-full h-10 rounded-full text-[13px] font-semibold inline-flex items-center justify-center gap-2 bg-white/[0.08] hover:bg-white/[0.14] border border-white/15 text-white transition-colors cursor-pointer"
                  >
                    <Smartphone size={14} />
                    <span>Android Beta &amp; QR Scan</span>
                  </button>
                </div>
              </motion.div>

              {/* Card 03: Cloud Web Workspace */}
              <motion.div
                initial={{ opacity: 0, y: 18 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.45, delay: 0.2, ease: EASE }}
                className="rounded-[26px] border border-slate-200/90 bg-[#FAFAFC] p-6 sm:p-7 flex flex-col justify-between shadow-[0_14px_36px_-20px_rgba(15,23,42,0.08)] hover:bg-white hover:border-slate-300/80 transition-all"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 mb-5">
                    <span className="w-11 h-11 rounded-[14px_6px_14px_6px] bg-white border border-slate-200/90 text-[#2563EB] flex items-center justify-center shadow-2xs">
                      <Globe size={20} />
                    </span>
                    <span className="px-2.5 py-1 rounded-full bg-slate-100 border border-slate-200 text-[10.5px] font-mono font-bold text-slate-600">
                      Zero Install
                    </span>
                  </div>

                  <h2 className="text-[20px] font-bold tracking-tight text-slate-950 mb-2">
                    Web Workspace
                  </h2>
                  <p className="text-[13.5px] text-slate-600 leading-relaxed mb-6">
                    Launch your entire trading cockpit directly inside Chrome, Safari, or Arc with automatic state sync across every device.
                  </p>

                  <div className="rounded-xl bg-white border border-slate-200/80 px-3.5 py-2.5 space-y-1.5 mb-6 text-[12px]">
                    <div className="flex items-center justify-between text-slate-600">
                      <span>Cloud State Sync</span>
                      <span className="font-mono font-semibold text-emerald-700">Always Active</span>
                    </div>
                    <div className="flex items-center justify-between text-slate-600">
                      <span>Storage Overhead</span>
                      <span className="font-mono font-semibold text-slate-900">0 MB Local</span>
                    </div>
                  </div>
                </div>

                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={handleStart}
                    className="tactile-blue-pill w-full h-11 rounded-full text-[13.5px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer"
                  >
                    <span>Launch Web App</span>
                    <ArrowRight size={14} />
                  </button>
                  <button
                    type="button"
                    onClick={handleSignIn}
                    className="w-full h-10 rounded-full text-[13px] font-semibold inline-flex items-center justify-center bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 transition-colors cursor-pointer"
                  >
                    Sign In to Existing Account
                  </button>
                </div>
              </motion.div>
            </div>

            {/* Clean Compatibility Assurance Strip */}
            <div className="mt-8 pt-6 border-t border-slate-100 flex flex-wrap items-center justify-center gap-x-8 gap-y-2 text-[12px] font-medium text-slate-500">
              {[
                "macOS 12+ Apple Silicon & Intel",
                "Windows 10 / 11 via Web",
                "iOS & Android Companion",
                "Encrypted Cross-Device Sync",
              ].map((badge) => (
                <span key={badge} className="inline-flex items-center gap-1.5">
                  <CheckCircle2 size={13.5} className="text-emerald-600" />
                  <span>{badge}</span>
                </span>
              ))}
            </div>
          </div>
        </section>

        <GoldSep />

        {/* INTERACTIVE 5-SYSTEM SHOWCASE (MOBILE + DESKTOP PREVIEW TOGGLE) */}
        <section id="app-preview" className="py-20 sm:py-24 px-4 sm:px-7 bg-white">
          <div className="max-w-[1160px] mx-auto">
            <div className="text-center max-w-[680px] mx-auto mb-10">
              <span className="tactile-black-pill inline-flex items-center justify-center rounded-full px-4 py-1.5 text-[12px] font-semibold tracking-[-0.01em] text-white mb-4">
                Inside TradiFive
              </span>
              <h2
                style={{ fontFamily: "'Manrope', 'Plus Jakarta Sans', sans-serif" }}
                className="text-[30px] sm:text-[44px] font-bold tracking-[-0.035em] leading-[1.08] text-slate-950 mb-3"
              >
                Five core systems.{" "}
                <span className="block font-normal text-slate-400">
                  One synchronized ecosystem.
                </span>
              </h2>
            </div>

            {/* Control Dock: Feature Tabs + Mobile/Desktop Switch */}
            <div className="flex flex-col md:flex-row items-center justify-between gap-4 mb-12">
              <div className="flex flex-wrap justify-center gap-2">
                {APP_SHOWCASE_TABS.map((tab, idx) => {
                  const Icon = tab.icon;
                  const isSelected = activeFeature === idx;
                  return (
                    <button
                      key={tab.label}
                      type="button"
                      onClick={() => setActiveFeature(idx)}
                      className={`relative px-4 py-2 rounded-full text-[12.5px] font-semibold transition-colors cursor-pointer inline-flex items-center gap-2 border ${
                        isSelected
                          ? "bg-slate-950 text-white border-slate-950 shadow-sm"
                          : "bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-950"
                      }`}
                    >
                      <Icon size={14} />
                      <span>{tab.label}</span>
                    </button>
                  );
                })}
              </div>

              {/* Mobile vs Desktop Frame Switcher */}
              <div className="inline-flex items-center p-1 rounded-full bg-slate-100 border border-slate-200/80 shrink-0">
                {(
                  [
                    { id: "mobile", label: "Mobile", icon: Smartphone },
                    { id: "desktop", label: "Desktop", icon: Monitor },
                  ] as const
                ).map((mode) => {
                  const MIcon = mode.icon;
                  const activeMode = deviceView === mode.id;
                  return (
                    <button
                      key={mode.id}
                      type="button"
                      onClick={() => setDeviceView(mode.id)}
                      className={`relative px-3.5 py-1.5 rounded-full text-[12px] font-semibold inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
                        activeMode ? "text-slate-950" : "text-slate-500 hover:text-slate-800"
                      }`}
                    >
                      {activeMode && (
                        <motion.span
                          layoutId="app-device-mode-pill"
                          transition={{ type: "spring", stiffness: 460, damping: 32 }}
                          className="absolute inset-0 rounded-full bg-white shadow-xs border border-slate-200/80"
                        />
                      )}
                      <MIcon size={13} className="relative z-10" />
                      <span className="relative z-10">{mode.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Active Feature Stage */}
            <div className="rounded-[30px] border border-slate-200/90 bg-gradient-to-br from-[#FAFAFC] via-white to-[#F5F9FF] p-6 sm:p-10 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center shadow-[0_22px_54px_-24px_rgba(15,23,42,0.1)]">
              <div className="lg:col-span-5">
                <AnimatePresence mode="wait">
                  <motion.div
                    key={active.num}
                    initial={{ opacity: 0, x: -10 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 10 }}
                    transition={{ duration: 0.24, ease: EASE }}
                  >
                    <span
                      className={`inline-flex items-center gap-2 px-3 py-1 rounded-full border text-[11px] font-mono font-bold uppercase tracking-wider mb-5 ${active.badge}`}
                    >
                      Module {active.num} · {active.label}
                    </span>
                    <h3
                      style={{ fontFamily: "'Manrope', 'Plus Jakarta Sans', sans-serif" }}
                      className="text-[26px] sm:text-[34px] font-bold tracking-[-0.03em] leading-[1.12] text-slate-950 mb-4"
                    >
                      {active.title}
                    </h3>
                    <p className="text-[14.5px] text-slate-600 leading-relaxed mb-6">
                      {active.desc}
                    </p>
                    <ul className="space-y-2.5 mb-8">
                      {active.bullets.map((b) => (
                        <li
                          key={b}
                          className="flex items-center gap-2.5 text-[13.5px] font-medium text-slate-700"
                        >
                          <span className="w-5 h-5 rounded-full bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center shrink-0">
                            <Check size={11} strokeWidth={2.8} />
                          </span>
                          <span>{b}</span>
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      onClick={handleStart}
                      className="tactile-blue-pill h-11 px-7 rounded-full text-[13.5px] font-bold inline-flex items-center gap-2 cursor-pointer"
                    >
                      <span>{active.btnText}</span>
                      <ArrowRight size={14} />
                    </button>
                  </motion.div>
                </AnimatePresence>
              </div>

              <div className="lg:col-span-7 flex justify-center">
                <AnimatePresence mode="wait">
                  {deviceView === "mobile" ? (
                    <motion.div
                      key={`mob-${active.mobileShot}`}
                      initial={{ opacity: 0, scale: 0.96, y: 8 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.96, y: -8 }}
                      transition={{ duration: 0.28, ease: EASE }}
                      className="relative w-[268px] sm:w-[290px] h-[540px] sm:h-[580px] rounded-[42px] border-[10px] border-slate-900 bg-slate-950 shadow-[0_32px_68px_-18px_rgba(15,23,42,0.32)] overflow-hidden"
                    >
                      <div className="absolute top-3 left-1/2 -translate-x-1/2 w-24 h-6 bg-slate-950 rounded-full z-10 border border-white/10" />
                      <img
                        src={active.mobileShot}
                        alt={`${active.label} Mobile Preview`}
                        className="w-full h-full object-cover"
                      />
                    </motion.div>
                  ) : (
                    <motion.div
                      key={`desk-${active.desktopShot}`}
                      initial={{ opacity: 0, scale: 0.97, y: 8 }}
                      animate={{ opacity: 1, scale: 1, y: 0 }}
                      exit={{ opacity: 0, scale: 0.97, y: -8 }}
                      transition={{ duration: 0.28, ease: EASE }}
                      className="w-full rounded-2xl border border-slate-200/90 bg-white shadow-[0_28px_64px_-20px_rgba(15,23,42,0.22)] overflow-hidden"
                    >
                      <div className="h-9 bg-slate-50 border-b border-slate-200/80 px-4 flex items-center justify-between">
                        <div className="flex items-center gap-1.5">
                          <span className="w-2.5 h-2.5 rounded-full bg-rose-400/80" />
                          <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                          <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
                        </div>
                        <span className="text-[11px] font-mono text-slate-400">
                          tradifive.in — {active.label}
                        </span>
                        <div className="w-10" />
                      </div>
                      <img
                        src={active.desktopShot}
                        alt={`${active.label} Desktop Preview`}
                        className="w-full h-auto max-h-[430px] object-cover object-top"
                      />
                    </motion.div>
                  )}
                </AnimatePresence>
              </div>
            </div>
          </div>
        </section>

        <GoldSep />

        {/* MOBILE ARCHITECTURE SHOWCASE (HARDWARE PREVIEW + CLEAN OPEN FEATURE MATRIX) */}
        <section className="py-20 sm:py-24 px-4 sm:px-7 bg-white">
          <div className="max-w-[1160px] mx-auto">
            <div className="text-center mb-14">
              <span className="tactile-black-pill inline-flex items-center justify-center rounded-full px-4 py-1.5 text-[12px] font-semibold tracking-[-0.01em] text-white mb-4">
                Mobile Companion
              </span>
              <h2
                style={{ fontFamily: "'Manrope', 'Plus Jakarta Sans', sans-serif" }}
                className="text-[30px] sm:text-[44px] font-bold tracking-[-0.035em] text-slate-950"
              >
                Everything <span className="font-normal text-slate-400">in your pocket.</span>
              </h2>
              <p className="mt-3 text-[15px] text-slate-500 max-w-[520px] mx-auto leading-relaxed">
                Your live workspace distilled into a calm, thumb-ready companion for monitoring rules and logging notes anywhere.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-14 items-center">
              {/* Left: Sculpted Interactive Mobile Hardware Showcase (Zero Box Clutter) */}
              <div className="lg:col-span-5 flex flex-col items-center">
                {/* Interactive Pill Tabs Above Hardware Frame */}
                <div className="inline-flex flex-wrap justify-center gap-1.5 p-1 rounded-full bg-slate-100/90 border border-slate-200/80 mb-6">
                  {SCREENS.map((s, idx) => {
                    const selected = activePocket === idx;
                    return (
                      <button
                        key={s.title}
                        type="button"
                        onClick={() => setActivePocket(idx)}
                        className={`relative px-3.5 py-1.5 rounded-full text-[11.5px] font-semibold cursor-pointer transition-colors ${
                          selected ? "text-slate-950" : "text-slate-500 hover:text-slate-800"
                        }`}
                      >
                        {selected && (
                          <motion.span
                            layoutId="pocket-hardware-tab"
                            transition={{ type: "spring", stiffness: 450, damping: 32 }}
                            className="absolute inset-0 rounded-full bg-white shadow-xs border border-slate-200/80"
                          />
                        )}
                        <span className="relative z-10">{s.title}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Tactile Sculpted Phone Frame */}
                <div className="relative w-[290px] sm:w-[310px] rounded-[44px] bg-[#0B0F19] p-3 border border-slate-800 shadow-[0_36px_76px_-22px_rgba(11,15,25,0.48),0_0_0_1px_rgba(255,255,255,0.06)_inset]">
                  {/* Top Dynamic Notch */}
                  <div className="w-24 h-5 bg-black rounded-full mx-auto mb-3 border border-white/10" />

                  {/* Inner Crisp Light Screen */}
                  <div className="rounded-[30px] bg-white text-slate-900 p-5 min-h-[360px] flex flex-col justify-between overflow-hidden relative">
                    <div className="flex items-center justify-between pb-3 border-b border-slate-100">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
                        <span className="text-[11px] font-bold tracking-tight text-slate-900">
                          {SCREENS[activePocket].title}
                        </span>
                      </div>
                      <span className="text-[10px] font-mono text-slate-400">
                        {SCREENS[activePocket].num} / 04
                      </span>
                    </div>

                    <AnimatePresence mode="wait">
                      <motion.div
                        key={activePocket}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, y: -10 }}
                        transition={{ duration: 0.22, ease: EASE }}
                        className="my-auto py-4 space-y-4"
                      >
                        {activePocket === 0 && (
                          <>
                            <div>
                              <div className="text-[10.5px] font-mono uppercase tracking-wider text-slate-400">
                                Active Session Equity
                              </div>
                              <div className="text-[28px] font-bold tracking-tight text-slate-950 font-mono tabular-nums mt-0.5">
                                +3.4%
                              </div>
                              <div className="text-[11px] text-emerald-600 font-semibold mt-0.5">
                                Rule adherence 96 / 100
                              </div>
                            </div>
                            <svg viewBox="0 0 220 56" className="w-full h-14 overflow-visible" aria-hidden="true">
                              <path
                                d="M 4 48 C 42 44, 64 28, 106 31 C 145 34, 174 12, 214 6"
                                fill="none"
                                stroke="#2563EB"
                                strokeWidth="2.5"
                                strokeLinecap="round"
                              />
                              <circle cx="214" cy="6" r="3.5" fill="#10B981" />
                            </svg>
                            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-100 text-[11px]">
                              <div>
                                <div className="text-slate-400">Daily Trades</div>
                                <div className="font-bold text-slate-900 font-mono">2 / 5</div>
                              </div>
                              <div>
                                <div className="text-slate-400">Streak</div>
                                <div className="font-bold text-emerald-600 font-mono">14 Clean</div>
                              </div>
                            </div>
                          </>
                        )}

                        {activePocket === 1 && (
                          <div className="space-y-4">
                            <div className="flex items-center justify-between">
                              <span className="text-[12px] font-semibold text-slate-800">Drawdown Shield</span>
                              <span className="px-2 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[10px] font-mono font-bold text-emerald-700">
                                Armed
                              </span>
                            </div>
                            <div className="space-y-1.5">
                              <div className="flex justify-between text-[11px] font-mono">
                                <span className="text-slate-500">Current Buffer</span>
                                <span className="font-bold text-slate-950">0.8% / 3.0%</span>
                              </div>
                              <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                                <div className="h-full w-[28%] rounded-full bg-gradient-to-r from-emerald-500 to-blue-500" />
                              </div>
                            </div>
                            <div className="rounded-xl bg-[#F8FAFC] border border-slate-200/80 p-3 text-[11.5px] text-slate-600 leading-snug">
                              Revenge-trade lock active · Cooldown prevents impulsive entries after red sessions.
                            </div>
                          </div>
                        )}

                        {activePocket === 2 && (
                          <div className="space-y-3">
                            <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200/80 p-3.5 space-y-2">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-bold text-slate-900">Rohan M.</span>
                                <span className="font-mono font-bold text-emerald-600">+2.4R</span>
                              </div>
                              <p className="text-[11.5px] text-slate-600 leading-snug">
                                Clean London sweep setup. Closed on rule target without moving stop.
                              </p>
                            </div>
                            <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200/80 p-3.5 space-y-1.5">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-bold text-slate-900">Priya K.</span>
                                <span className="font-mono text-slate-400">NY Desk</span>
                              </div>
                              <p className="text-[11.5px] text-slate-600 leading-snug">
                                Zero trades on choppy CPI morning — protected weekly buffer.
                              </p>
                            </div>
                          </div>
                        )}

                        {activePocket === 3 && (
                          <div className="space-y-3">
                            <div className="rounded-2xl bg-[#F8FAFC] border border-slate-200/80 p-3.5 space-y-2">
                              <div className="flex items-center justify-between text-[11px]">
                                <span className="font-mono font-bold text-[#2563EB]">XAU/USD · Long</span>
                                <span className="text-emerald-600 font-semibold">Auto-Logged ✓</span>
                              </div>
                              <p className="text-[11.5px] text-slate-600">
                                Chart snapshot, session tag, and rule compliance score synced cleanly.
                              </p>
                            </div>
                            <div className="flex items-center justify-between px-1 text-[11px] text-slate-500">
                              <span>Setup Quality</span>
                              <span className="font-bold text-slate-900">A+ Process</span>
                            </div>
                          </div>
                        )}
                      </motion.div>
                    </AnimatePresence>

                    {/* Subtle Home Bar Inside Screen */}
                    <div className="pt-3 border-t border-slate-100 flex items-center justify-between text-[10.5px] text-slate-400">
                      <span>TradiFive Companion</span>
                      <span className="font-semibold text-slate-700">Live Sync</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right: Clean Open Architectural 2x3 Capabilities Grid (NO Box Clutter) */}
              <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-8">
                {MOBILE_FEATURES.map((f) => {
                  const Icon = f.icon;
                  return (
                    <div key={f.title} className="group flex flex-col items-start gap-3 pb-5 border-b border-slate-200/75">
                      <div className="w-full flex items-center justify-between">
                        <div className="w-10 h-10 rounded-[13px_5px_13px_5px] bg-[#F4F8FF] border border-blue-200/80 text-[#2563EB] group-hover:bg-[#2563EB] group-hover:text-white group-hover:border-[#2563EB] flex items-center justify-center transition-colors">
                          <Icon size={17} />
                        </div>
                        <span className="text-[11px] font-mono font-bold text-slate-300 group-hover:text-[#2563EB] transition-colors">
                          {f.num}
                        </span>
                      </div>
                      <h4 className="text-[16px] font-bold tracking-tight text-slate-950">
                        {f.title}
                      </h4>
                      <p className="text-[13px] text-slate-600 leading-relaxed">
                        {f.desc}
                      </p>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <GoldSep />

        {/* DESKTOP COMMAND ARCHITECTURE */}
        <section className="py-20 sm:py-24 px-4 sm:px-7 bg-white">
          <div className="max-w-[1160px] mx-auto">
            <div className="text-center mb-12">
              <span className="tactile-black-pill inline-flex items-center justify-center rounded-full px-4 py-1.5 text-[12px] font-semibold tracking-[-0.01em] text-white mb-4">
                Desktop &amp; Web Terminal
              </span>
              <h2
                style={{ fontFamily: "'Manrope', 'Plus Jakarta Sans', sans-serif" }}
                className="text-[30px] sm:text-[42px] font-bold tracking-[-0.035em] text-slate-950"
              >
                Built for <span className="font-normal text-slate-400">focused desks.</span>
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              {DESKTOP_FEATURES.map((f) => {
                const Icon = f.icon;
                return (
                  <div
                    key={f.title}
                    className="rounded-[24px_12px_24px_12px] bg-[#FAFAFC] border border-slate-200/90 p-6 sm:p-7 hover:bg-white hover:border-blue-300/70 transition-all shadow-[0_12px_30px_-18px_rgba(15,23,42,0.08)] flex items-start gap-4"
                  >
                    <div className="w-11 h-11 rounded-[14px_6px_14px_6px] bg-white border border-slate-200/90 text-[#2563EB] flex items-center justify-center shrink-0 shadow-2xs">
                      <Icon size={20} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center justify-between gap-2 mb-1.5">
                        <h4 className="text-[16px] font-bold text-slate-950">
                          {f.title}
                        </h4>
                        <span className="text-[10.5px] font-mono font-bold text-slate-400">
                          {f.num}
                        </span>
                      </div>
                      <p className="text-[13.5px] text-slate-600 leading-relaxed">
                        {f.desc}
                      </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>

        <GoldSep />

        {/* OPEN EDITORIAL CTA */}
        <section className="py-24 px-4 sm:px-7 text-center bg-white">
          <div className="max-w-[600px] mx-auto">
            <h2
              style={{ fontFamily: "'Manrope', 'Plus Jakarta Sans', sans-serif" }}
              className="text-[32px] sm:text-[44px] font-bold tracking-[-0.035em] text-slate-950 mb-4"
            >
              Start on any device. <span className="font-normal text-slate-400">Free.</span>
            </h2>
            <p className="text-[15.5px] text-slate-600 leading-relaxed mb-8">
              One workspace synced smoothly across web, macOS desktop, iOS, and Android.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <button
                type="button"
                onClick={handleStart}
                className="tactile-blue-pill h-11 px-8 rounded-full text-[14px] font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <span>Create Free Account</span>
                <ArrowRight size={15} />
              </button>
              <a
                href="/Tradifive_macOS_Installer.dmg"
                download
                className="h-11 px-6 rounded-full text-[14px] font-semibold inline-flex items-center gap-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-800 shadow-2xs transition-colors"
              >
                <Download size={14} />
                <span>macOS DMG</span>
              </a>
            </div>
          </div>
        </section>
      </main>

      {/* Android QR Lightbox Modal */}
      <AnimatePresence>
        {showQrModal && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setShowQrModal(false)}
            className="fixed inset-0 z-50 bg-slate-950/60 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-[340px] rounded-3xl bg-white border border-slate-200 p-7 text-center shadow-2xl"
            >
              <div className="text-[11px] font-mono uppercase tracking-widest text-[#2563EB] font-bold mb-1">
                Android Beta
              </div>
              <h3 className="text-[19px] font-bold text-slate-950 mb-4">
                Scan to Download APK
              </h3>
              <div className="rounded-2xl bg-slate-50 border border-slate-200 p-4 inline-flex mb-4">
                <img
                  src="/apk_download_qr.png"
                  alt="Scan Android APK QR"
                  className="w-44 h-44 object-contain"
                />
              </div>
              <p className="text-[12.5px] text-slate-500 mb-5">
                Point your Android camera at the QR code to install TradiFive Companion directly.
              </p>
              <button
                type="button"
                onClick={() => setShowQrModal(false)}
                className="tactile-black-pill w-full h-10 rounded-full text-[13px] font-semibold cursor-pointer"
              >
                Close
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <PublicFooter lightMode />
    </div>
  );
}
