import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Twitter,
  Linkedin,
  Github,
  Mail,
  ArrowUpRight,
  ArrowUp,
  ShieldCheck,
  Sparkles,
  Check,
  Sprout,
} from "lucide-react";
import { toast } from "sonner";

const COLS = [
  {
    title: "Platform",
    links: [
      { label: "FiAlgo", href: "/features/auto-trade", isNew: true },
      { label: "Tradifive AI Assistant", href: "/features/tradifive-ai" },
      { label: "Risk Guard Protection", href: "/features/risk-guard" },
      { label: "Smart Auto-Journal", href: "/features/smart-journal" },
      { label: "Multi-Broker Bridge", href: "/features/smart-journal" },
      { label: "Desktop & Mobile App", href: "/download" },
    ],
  },
  {
    title: "Community",
    links: [
      { label: "Pulse Social Feeds", href: "/features/pulse-feeds" },
      { label: "Creator Hub", href: "/features/channels" },
      { label: "Trading Competitions", href: "/features/competitions" },
      { label: "Community Hub", href: "/features/community-hub" },
      { label: "Discover Top Traders", href: "/features/discover" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "ROI & Profit Simulator", href: "/features/auto-trade" },
      { label: "Partner & IB Program", href: "/auto-trade/setup" },
      { label: "Help & Support", href: "/contact" },
      { label: "Download App (Mac & PC)", href: "/download" },
      { label: "Contact Us", href: "/contact" },
    ],
  },
  {
    title: "Legal & Trust",
    links: [
      { label: "Privacy Policy", href: "/privacy-policy" },
      { label: "Terms of Service", href: "/terms-of-service" },
      { label: "Cancel & Refund Policy", href: "/refund-policy" },
      { label: "Risk Disclosure", href: "/risk-disclosure" },
      { label: "Cookie Policy", href: "/cookie-policy" },
      { label: "AML & KYC Compliance", href: "/aml-kyc-policy" },
    ],
  },
];

const SOCIALS = [
  { icon: Twitter, label: "Twitter", href: "https://twitter.com/tradifive" },
  { icon: Github, label: "GitHub", href: "https://github.com/tradifive" },
  { icon: Linkedin, label: "LinkedIn", href: "https://linkedin.com/company/tradifive" },
];

interface GrassBlade {
  x: number;
  baseY: number;
  height: number;
  curve: number;
  width: number;
  toneIdx: number;
  swayGroup: 0 | 1 | 2;
  hasBloom?: "daisy" | "buttercup" | "forgetmenot";
}

function buildMeadowBlades(): GrassBlade[] {
  const blades: GrassBlade[] = [];
  const count = 78;
  for (let i = 0; i < count; i++) {
    const x = -12 + i * (1464 / (count - 1));
    // Deterministic organic variation (no Math.random flicker across renders)
    const s1 = Math.sin(i * 1.73 + 0.4);
    const s2 = Math.cos(i * 2.41 + 1.1);
    const height = 46 + Math.abs(s1) * 58 + (i % 5 === 0 ? 18 : 0);
    const curve = s2 * 24 + (i % 2 === 0 ? 8 : -8);
    const width = 3.6 + Math.abs(s1) * 3.4;
    const baseY = 205 + Math.sin(x * 0.0065) * 9;
    const toneIdx = (i + (i % 3)) % 5;
    const swayGroup = (i % 3) as 0 | 1 | 2;
    let hasBloom: GrassBlade["hasBloom"];
    if (i % 13 === 4) hasBloom = "daisy";
    else if (i % 17 === 9) hasBloom = "buttercup";
    else if (i % 19 === 11) hasBloom = "forgetmenot";

    blades.push({ x, baseY, height, curve, width, toneIdx, swayGroup, hasBloom });
  }
  return blades;
}

function MeadowGrassHorizon({ lightMode }: { lightMode: boolean }) {
  const blades = useMemo(() => buildMeadowBlades(), []);

  const bladeColors = lightMode
    ? ["#15803D", "#16A34A", "#22C55E", "#4ADE80", "#166534"]
    : ["#065F46", "#059669", "#10B981", "#34D399", "#064E3B"];

  const swayConfigs = [
    { rotate: [-1.4, 2.2, -1.4], duration: 5.4 },
    { rotate: [1.8, -1.9, 1.8], duration: 6.8 },
    { rotate: [-0.9, 2.7, -0.9], duration: 8.1 },
  ];

  const renderBladePath = (b: GrassBlade) => {
    const tipX = b.x + b.curve;
    const tipY = b.baseY - b.height;
    const ctrlLeftX = b.x - b.width * 0.45 + b.curve * 0.45;
    const ctrlRightX = b.x + b.width * 0.45 + b.curve * 0.55;
    const midY = b.baseY - b.height * 0.54;
    return `M ${b.x - b.width / 2} ${b.baseY + 8} Q ${ctrlLeftX} ${midY} ${tipX} ${tipY} Q ${ctrlRightX} ${midY + 4} ${b.x + b.width / 2} ${b.baseY + 8} Z`;
  };

  return (
    <div
      className="relative w-full h-[155px] sm:h-[185px] overflow-hidden pointer-events-none select-none -mt-6"
      aria-hidden="true"
    >
      {/* Floating sunlight spores / morning dew particles above the grass */}
      {[
        { left: "9%", top: "24%", delay: 0, dur: 4.5, size: 5 },
        { left: "21%", top: "14%", delay: 1.1, dur: 5.2, size: 4 },
        { left: "34%", top: "28%", delay: 0.6, dur: 4.8, size: 6 },
        { left: "48%", top: "16%", delay: 1.7, dur: 5.6, size: 4 },
        { left: "63%", top: "22%", delay: 0.3, dur: 4.4, size: 5 },
        { left: "77%", top: "12%", delay: 1.4, dur: 5.9, size: 4 },
        { left: "89%", top: "25%", delay: 0.9, dur: 4.9, size: 5 },
      ].map((mote, idx) => (
        <motion.span
          key={idx}
          style={{ left: mote.left, top: mote.top, width: mote.size, height: mote.size }}
          className={`absolute rounded-full ${
            lightMode
              ? "bg-amber-300/80 shadow-[0_0_10px_rgba(251,191,36,0.75)]"
              : "bg-emerald-300/80 shadow-[0_0_12px_rgba(52,211,153,0.85)]"
          }`}
          animate={{ y: [0, -14, 0], opacity: [0.3, 0.95, 0.3], scale: [0.85, 1.25, 0.85] }}
          transition={{ duration: mote.dur, delay: mote.delay, repeat: Infinity, ease: "easeInOut" }}
        />
      ))}

      <svg
        viewBox="0 0 1440 210"
        preserveAspectRatio="none"
        className="w-full h-full block"
      >
        <defs>
          <linearGradient id="meadowBackHill" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={lightMode ? "#B9E8C8" : "#0B291C"} />
            <stop offset="100%" stopColor={lightMode ? "#6DC68B" : "#061A11"} />
          </linearGradient>
          <linearGradient id="meadowMidHill" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={lightMode ? "#69CA87" : "#0E3926"} />
            <stop offset="100%" stopColor={lightMode ? "#268A49" : "#051910"} />
          </linearGradient>
          <linearGradient id="meadowFrontTurf" x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor={lightMode ? "#238E49" : "#0A2D1E"} />
            <stop offset="55%" stopColor={lightMode ? "#166534" : "#061D13"} />
            <stop offset="100%" stopColor={lightMode ? "#0F4D27" : "#04130C"} />
          </linearGradient>
          <linearGradient id="dewVineStroke" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor={lightMode ? "#34D399" : "#10B981"} stopOpacity="0.1" />
            <stop offset="25%" stopColor={lightMode ? "#10B981" : "#34D399"} stopOpacity="0.7" />
            <stop offset="50%" stopColor={lightMode ? "#84CC16" : "#6EE7B7"} stopOpacity="0.9" />
            <stop offset="75%" stopColor={lightMode ? "#10B981" : "#34D399"} stopOpacity="0.7" />
            <stop offset="100%" stopColor={lightMode ? "#34D399" : "#10B981"} stopOpacity="0.1" />
          </linearGradient>
        </defs>

        {/* Soft curly botanical horizon tendril floating cleanly above meadow hills */}
        <path
          d="M -20 96 C 120 64, 210 112, 330 78 C 390 62, 412 96, 376 96 C 344 96, 360 64, 440 72 C 565 86, 650 56, 755 78 C 808 89, 825 60, 788 58 C 756 56, 772 90, 860 76 C 980 56, 1085 104, 1210 74 C 1300 52, 1385 88, 1460 70"
          fill="none"
          stroke="url(#dewVineStroke)"
          strokeWidth="2.2"
          strokeLinecap="round"
        />

        {/* Back sunlit rolling alpine hill */}
        <path
          d="M -20 132 Q 220 82 470 118 T 960 112 T 1460 120 L 1460 212 L -20 212 Z"
          fill="url(#meadowBackHill)"
          opacity="0.92"
        />

        {/* Mid velvet hillside */}
        <path
          d="M -20 150 Q 280 105 560 138 T 1120 128 T 1460 144 L 1460 212 L -20 212 Z"
          fill="url(#meadowMidHill)"
        />
        <path
          d="M -20 150 Q 280 105 560 138 T 1120 128 T 1460 144"
          fill="none"
          stroke={lightMode ? "#BBF7D0" : "#34D399"}
          strokeOpacity={lightMode ? "0.6" : "0.22"}
          strokeWidth="1.6"
        />

        {/* 3 Asynchronous wind-swaying grass blade clusters */}
        {([0, 1, 2] as const).map((groupIdx) => (
          <motion.g
            key={groupIdx}
            style={{ transformOrigin: "720px 210px" }}
            animate={{ rotate: swayConfigs[groupIdx].rotate }}
            transition={{
              duration: swayConfigs[groupIdx].duration,
              repeat: Infinity,
              ease: "easeInOut",
            }}
          >
            {blades
              .filter((b) => b.swayGroup === groupIdx)
              .map((b, idx) => {
                const tipX = b.x + b.curve;
                const tipY = b.baseY - b.height;
                return (
                  <g key={idx}>
                    <path
                      d={renderBladePath(b)}
                      fill={bladeColors[b.toneIdx]}
                      opacity={0.94}
                    />
                    {b.hasBloom === "daisy" && (
                      <g transform={`translate(${tipX}, ${tipY})`}>
                        {[0, 60, 120, 180, 240, 300].map((deg) => (
                          <ellipse
                            key={deg}
                            cx="0"
                            cy="-4.5"
                            rx="2.1"
                            ry="4"
                            transform={`rotate(${deg})`}
                            fill={lightMode ? "#FFFFFF" : "#ECFDF5"}
                          />
                        ))}
                        <circle r="2.6" fill="#FBBF24" />
                      </g>
                    )}
                    {b.hasBloom === "buttercup" && (
                      <g transform={`translate(${tipX}, ${tipY})`}>
                        <circle r="4.2" fill="#FDE047" opacity="0.95" />
                        <circle r="1.8" fill="#D97706" />
                      </g>
                    )}
                    {b.hasBloom === "forgetmenot" && (
                      <g transform={`translate(${tipX}, ${tipY})`}>
                        <circle r="3.8" fill={lightMode ? "#60A5FA" : "#38BDF8"} opacity="0.95" />
                        <circle r="1.5" fill="#FEF08A" />
                      </g>
                    )}
                  </g>
                );
              })}
          </motion.g>
        ))}

        {/* Curly fern fiddlehead accents along the foreground */}
        {[140, 520, 910, 1295].map((fx, i) => (
          <path
            key={fx}
            d={`M ${fx} 206 C ${fx - 10} 168, ${fx + 26} 145, ${fx + 14} 126 C ${fx + 6} 114, ${fx - 6} 124, ${fx + 4} 133`}
            fill="none"
            stroke={lightMode ? (i % 2 === 0 ? "#16A34A" : "#4ADE80") : "#34D399"}
            strokeWidth="2.4"
            strokeLinecap="round"
            opacity="0.72"
          />
        ))}

        {/* Rich deep chlorophyll turf foreground wave */}
        <path
          d="M -20 176 Q 240 156 540 172 T 1060 164 T 1460 176 L 1460 212 L -20 212 Z"
          fill="url(#meadowFrontTurf)"
        />
      </svg>
    </div>
  );
}

export function PublicFooter({ lightMode = false }: { lightMode?: boolean }) {
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubscribe = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newsletterEmail || !newsletterEmail.includes("@")) {
      toast.error("Please enter a valid email address");
      return;
    }
    setSubscribed(true);
    toast.success("Thank you for subscribing to updates!");
    setNewsletterEmail("");
    setTimeout(() => setSubscribed(false), 3500);
  };

  return (
    <footer
      className={`relative overflow-hidden font-inter select-none z-20 ${
        lightMode
          ? "bg-gradient-to-b from-white via-[#F6FBF7] to-[#E9F6ED] text-slate-900"
          : "bg-gradient-to-b from-[#03060A] via-[#06110D] to-[#081A12] text-white"
      }`}
    >
      {/* Top Curly Botanical Vine Border */}
      <div className="relative w-full pointer-events-none">
        <svg
          viewBox="0 0 1440 36"
          preserveAspectRatio="none"
          className="w-full h-7 sm:h-9 block"
          aria-hidden="true"
        >
          <path
            d="M 0 18 C 180 4, 320 32, 500 16 C 640 4, 720 30, 860 16 C 1020 2, 1200 32, 1440 14"
            fill="none"
            stroke={lightMode ? "rgba(16, 185, 129, 0.28)" : "rgba(52, 211, 153, 0.22)"}
            strokeWidth="1.4"
          />
          <circle cx="500" cy="16" r="3" fill={lightMode ? "#10B981" : "#34D399"} opacity="0.55" />
          <circle cx="860" cy="16" r="3" fill={lightMode ? "#3B82F6" : "#60A5FA"} opacity="0.55" />
        </svg>
      </div>

      {/* Subtle Ambient Meadow Glows */}
      <div
        className={`absolute top-12 left-[10%] w-[360px] h-[220px] rounded-full blur-[110px] pointer-events-none ${
          lightMode ? "bg-emerald-200/35" : "bg-emerald-500/[0.06]"
        }`}
      />
      <div
        className={`absolute top-20 right-[8%] w-[320px] h-[220px] rounded-full blur-[110px] pointer-events-none ${
          lightMode ? "bg-sky-200/30" : "bg-indigo-500/[0.06]"
        }`}
      />

      <div className="max-w-7xl mx-auto px-6 sm:px-10 md:px-12 pt-10 pb-6 relative z-10">
        {/* Main Brand + Columns Sanctuary Card */}
        <div
          className={`rounded-[28px] p-7 sm:p-10 md:p-12 border backdrop-blur-md transition-all ${
            lightMode
              ? "bg-white/85 border-emerald-200/70 shadow-[0_24px_60px_-28px_rgba(16,80,48,0.16)]"
              : "bg-white/[0.025] border-emerald-500/15 shadow-[0_24px_70px_-30px_rgba(0,0,0,0.85)]"
          }`}
        >
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12">
            {/* Brand & Newsletter Column */}
            <div className="lg:col-span-4 flex flex-col items-start gap-5">
              <div className="w-full flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 cursor-pointer group" onClick={scrollToTop}>
                  {lightMode ? (
                    <img src="/Tradifive_logo1.png" className="h-7 w-auto" alt="TradiFive" />
                  ) : (
                    <>
                      <img
                        src="/favicon.png"
                        className="h-9 w-auto group-hover:scale-105 transition-transform duration-300"
                        alt="Icon"
                      />
                      <img src="/Dark mode logo with white.png" className="h-7 w-auto" alt="TradiFive" />
                    </>
                  )}
                </div>

                <span
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10.5px] font-bold tracking-wide border ${
                    lightMode
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200/90"
                      : "bg-emerald-500/10 text-emerald-300 border-emerald-500/25"
                  }`}
                >
                  <Sprout size={12} className="text-emerald-500" />
                  Live Discipline
                </span>
              </div>

              <p
                className={`text-[13.5px] leading-relaxed max-w-[300px] ${
                  lightMode ? "text-slate-600" : "text-slate-300/80"
                }`}
              >
                The next-generation social trading platform connecting verified traders globally. Scale,
                verify, and trade better together.
              </p>

              {/* Newsletter Subscription Capsule */}
              <div className="w-full max-w-[310px] mt-1">
                <div className="flex items-center justify-between mb-2.5">
                  <p
                    className={`text-[10.5px] font-extrabold uppercase tracking-[0.18em] ${
                      lightMode ? "text-slate-500" : "text-slate-400"
                    }`}
                  >
                    Stay Updated
                  </p>
                  <span
                    className={`text-[10px] font-semibold ${
                      lightMode ? "text-emerald-600" : "text-emerald-400"
                    }`}
                  >
                    Weekly desk notes
                  </span>
                </div>
                <form onSubmit={handleSubscribe} className="flex items-center relative">
                  <input
                    type="email"
                    value={newsletterEmail}
                    onChange={(e) => setNewsletterEmail(e.target.value)}
                    placeholder="Enter your email"
                    className={`w-full rounded-full py-2.5 pl-4 pr-28 text-[13px] focus:outline-none transition-all shadow-inner ${
                      lightMode
                        ? "bg-[#F8FBF9] border border-emerald-200/90 text-slate-900 placeholder-slate-400 focus:border-blue-500 focus:bg-white"
                        : "bg-white/[0.04] border border-white/10 text-white placeholder-slate-500 focus:border-emerald-400/50 focus:bg-white/[0.06]"
                    }`}
                  />
                  <button
                    type="submit"
                    className="tactile-blue-pill absolute right-1 top-1 bottom-1 px-4 text-[12px] font-bold rounded-full cursor-pointer inline-flex items-center gap-1"
                  >
                    {subscribed ? (
                      <>
                        <Check size={12} strokeWidth={2.8} />
                        <span>Joined</span>
                      </>
                    ) : (
                      <span>Subscribe</span>
                    )}
                  </button>
                </form>
              </div>

              {/* Direct Contact + Sculpted Leaf Social Buttons */}
              <div className="w-full flex flex-wrap items-center justify-between gap-4 pt-1">
                <a
                  href="mailto:hello@tradifive.in"
                  className={`inline-flex items-center gap-2 text-[13px] font-semibold transition-colors duration-200 ${
                    lightMode
                      ? "text-blue-600 hover:text-blue-700"
                      : "text-emerald-400 hover:text-emerald-300"
                  }`}
                >
                  <Mail size={14} />
                  hello@tradifive.in
                </a>

                <div className="flex items-center gap-2.5">
                  {SOCIALS.map((soc) => {
                    const Icon = soc.icon;
                    return (
                      <a
                        key={soc.label}
                        href={soc.href}
                        title={soc.label}
                        target="_blank"
                        rel="noreferrer"
                        className={`w-9 h-9 rounded-[13px_5px_13px_5px] flex items-center justify-center transition-all duration-200 border hover:-translate-y-0.5 ${
                          lightMode
                            ? "bg-white border-emerald-200/80 text-slate-600 hover:border-emerald-400 hover:text-emerald-700 hover:shadow-sm"
                            : "bg-white/[0.03] border-white/10 hover:border-emerald-400/40 hover:bg-emerald-500/10 hover:text-emerald-300 text-slate-400"
                        }`}
                      >
                        <Icon size={15} />
                      </a>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* Links Columns Grid */}
            <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-8">
              {COLS.map((col, idx) => (
                <div key={idx} className="flex flex-col gap-4">
                  <div className="flex items-center gap-2 mb-0.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500/80" />
                    <h3
                      className={`text-[10.5px] font-black uppercase tracking-[0.2em] leading-none ${
                        lightMode ? "text-slate-900" : "text-slate-300"
                      }`}
                    >
                      {col.title}
                    </h3>
                  </div>
                  <ul className="flex flex-col gap-3">
                    {col.links.map((link) => (
                      <li key={link.label}>
                        {link.href.startsWith("/") ? (
                          <Link
                            to={link.href}
                            className={`text-[13px] font-medium hover:translate-x-1 inline-flex items-center gap-1.5 transition-all duration-200 group ${
                              lightMode
                                ? "text-slate-600 hover:text-emerald-800"
                                : "text-slate-400 hover:text-emerald-300"
                            }`}
                          >
                            <span>{link.label}</span>
                            {"isNew" in link && link.isNew && (
                              <span
                                className={`inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-extrabold tracking-wider uppercase border ${
                                  lightMode
                                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                    : "bg-emerald-500/10 text-emerald-400 border-emerald-500/20"
                                }`}
                              >
                                <Sparkles size={8} />
                                NEW
                              </span>
                            )}
                            {link.href.startsWith("/features") && (
                              <ArrowUpRight
                                size={12}
                                className="opacity-0 group-hover:opacity-100 text-emerald-500 transition-opacity"
                              />
                            )}
                          </Link>
                        ) : (
                          <a
                            href={link.href}
                            className={`text-[13px] font-medium hover:translate-x-1 inline-flex items-center gap-1 transition-all duration-200 ${
                              lightMode
                                ? "text-slate-600 hover:text-emerald-800"
                                : "text-slate-400 hover:text-emerald-300"
                            }`}
                          >
                            {link.label}
                          </a>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </div>

          {/* Curly Botanical Divider Inside Card */}
          <div className="my-7 relative h-4 flex items-center justify-center">
            <div
              className={`h-px w-full ${
                lightMode ? "bg-emerald-900/[0.08]" : "bg-white/[0.06]"
              }`}
            />
            <span
              className={`absolute px-3 inline-flex items-center gap-1.5 text-[10px] font-bold uppercase tracking-[0.2em] ${
                lightMode ? "bg-white text-emerald-700/80" : "bg-[#08150F] text-emerald-400/80"
              }`}
            >
              <ShieldCheck size={12} />
              Zero-Custody Infrastructure
            </span>
          </div>

          {/* Big Tech Trust Badges & System Status Dock */}
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3 sm:gap-4 flex-wrap">
              <div
                className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-semibold border ${
                  lightMode
                    ? "bg-emerald-50 border-emerald-200 text-emerald-700"
                    : "bg-emerald-500/10 border-emerald-500/20 text-emerald-400"
                }`}
              >
                <span className="relative flex h-2 w-2">
                  <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                  <span
                    className={`relative inline-flex rounded-full h-2 w-2 ${
                      lightMode ? "bg-emerald-500" : "bg-emerald-400"
                    }`}
                  />
                </span>
                All Systems Operational
              </div>

              <span className="text-xs text-slate-400 font-medium hidden sm:inline">•</span>
              <span className={`text-xs font-medium ${lightMode ? "text-slate-600" : "text-slate-400"}`}>
                Bank-Grade 256-Bit SSL
              </span>
              <span className="text-xs text-slate-400 font-medium hidden sm:inline">•</span>
              <span className={`text-xs font-medium ${lightMode ? "text-slate-600" : "text-slate-400"}`}>
                MetaTrader 5 Bridge Certified
              </span>
            </div>

            <div className="flex items-center gap-3">
              <span className="text-xs text-slate-500 font-medium">
                Global Execution Infrastructure (NY4 &amp; LD4)
              </span>
              <button
                type="button"
                onClick={scrollToTop}
                className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-bold border transition-all cursor-pointer ${
                  lightMode
                    ? "bg-white hover:bg-emerald-50 border-emerald-200 text-emerald-700"
                    : "bg-white/5 hover:bg-emerald-500/10 border-white/10 text-emerald-300"
                }`}
                title="Back to top"
              >
                <span>Top</span>
                <ArrowUp size={11} />
              </button>
            </div>
          </div>
        </div>

        {/* Frosted Regulatory Disclosure Perched Above the Meadow Crest */}
        <div
          className={`mt-6 rounded-2xl px-5 py-3.5 border backdrop-blur-sm relative z-20 ${
            lightMode
              ? "bg-white/80 border-emerald-200/60 text-slate-600"
              : "bg-black/35 border-emerald-500/15 text-slate-400"
          }`}
        >
          <p className="text-[11px] leading-relaxed text-center md:text-left">
            <strong className={lightMode ? "text-slate-800" : "text-slate-200"}>
              Regulatory &amp; Risk Disclosure:
            </strong>{" "}
            Trading forex, commodities, and derivatives carries a high level of risk and may not be suitable
            for all investors. Leverage can work both to your advantage and disadvantage. TradiFive is a
            financial technology software provider offering analytics, risk management, and algorithmic bridge
            execution tools. We do not provide personalized financial or investment advice.
          </p>
        </div>
      </div>

      {/* Animated Living Alpine Grass & Wildflower Meadow Horizon */}
      <MeadowGrassHorizon lightMode={lightMode} />

      {/* Rooted Earth & Emerald Meadow Copyright Bar */}
      <div
        className={`relative z-20 px-6 sm:px-10 md:px-12 py-3.5 border-t ${
          lightMode
            ? "bg-[#0F4D27] border-emerald-400/20 text-emerald-50"
            : "bg-[#04130C] border-emerald-500/15 text-emerald-100"
        }`}
      >
        <div className="max-w-7xl mx-auto flex flex-col md:flex-row items-center justify-between gap-2.5 text-[12px]">
          <p className="font-medium text-emerald-100/90 text-center md:text-left">
            &copy; {new Date().getFullYear()} TradiFive Technologies Inc. All rights reserved.
          </p>

          <div className="flex items-center gap-2 text-[11.5px] font-semibold text-emerald-200/90">
            <Sprout size={13} className="text-emerald-300" />
            <span>Rooted in discipline &bull; Crafted for serious traders worldwide</span>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default PublicFooter;
