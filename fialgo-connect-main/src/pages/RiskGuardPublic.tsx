import React, { useEffect, useState } from "react";
import PublicNavbar from "@/components/PublicNavbar";
import PublicFooter from "@/components/PublicFooter";
import { GoldSep, Scroll3DStage } from "@/components/PublicChrome";
import {
  TrendingDown,
  Target,
  Zap,
  Lock,
  Eye,
  Bell,
  ArrowRight,
  ShieldCheck,
  AlertTriangle,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { PublicFAQ } from "@/components/PublicFAQ";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const CARD_THEMES = [
  "bg-gradient-to-br from-[#EFF6FF] via-[#F7FAFF] to-white border-blue-200/80 text-slate-900",
  "bg-gradient-to-br from-[#FEF9E7] via-[#FFFCF5] to-white border-[#D4AF37]/30 text-slate-900",
  "bg-[#0B0F19] border-slate-800 text-white shadow-[0_20px_44px_-16px_rgba(11,15,25,0.45)]",
  "bg-gradient-to-br from-[#ECFDF5] via-[#F7FCFA] to-white border-emerald-200/80 text-slate-900",
  "bg-gradient-to-br from-[#EFF6FF] via-[#F7FAFF] to-white border-blue-200/80 text-slate-900",
  "bg-gradient-to-br from-[#ECFDF5] via-[#F7FCFA] to-white border-emerald-200/80 text-slate-900",
];

const FEATURES = [
  {
    icon: TrendingDown,
    color: "text-rose-600",
    bg: "bg-white border-rose-200",
    title: "Drawdown Kill-Switch",
    desc: "Set a hard daily drawdown limit. The moment equity hits your cap, open exposure flattens and new orders lock automatically.",
  },
  {
    icon: Target,
    color: "text-[#9A710B]",
    bg: "bg-white border-[#D4AF37]/35",
    title: "Per-Trade Risk Cap",
    desc: "Enforce maximum % risk per position across your connected accounts. Oversized orders are flagged and blocked before slippage compounds.",
  },
  {
    icon: Lock,
    color: "text-blue-300",
    bg: "bg-white/10 border-white/15",
    title: "Session Time Lock",
    desc: "Restrict trading windows cleanly to London, New York, or your tested edge hours — preventing midnight boredom entries.",
    dark: true,
  },
  {
    icon: Eye,
    color: "text-emerald-600",
    bg: "bg-white border-emerald-200",
    title: "Live Exposure Monitor",
    desc: "Track real-time equity, floating P&L, margin load, and rule headroom across all MT5 & Indian broker portfolios at once.",
  },
  {
    icon: Bell,
    color: "text-[#2563EB]",
    bg: "bg-white border-blue-200",
    title: "Threshold Alerts",
    desc: "Receive escalating warnings at 50%, 75%, and 90% of your daily budget so you adjust deliberately before circuit breakers trigger.",
  },
  {
    icon: Zap,
    color: "text-emerald-600",
    bg: "bg-white border-emerald-200",
    title: "Millisecond Bridge",
    desc: "Direct bridge execution talks straight to MT5 and broker APIs with sub-second response when protection must act immediately.",
  },
];

const STEPS = [
  {
    n: "01",
    title: "Connect your broker",
    desc: "Link your MT5 or Indian broker cleanly. Funds stay safely with your regulated broker.",
    cardClass: "bg-gradient-to-br from-[#EFF6FF] via-[#F7FAFF] to-white border-blue-200/80 text-slate-900",
    badgeClass: "bg-white border-blue-200 text-[#2563EB]",
  },
  {
    n: "02",
    title: "Configure hard limits",
    desc: "Choose max daily drawdown %, consecutive loss limits, lot caps, and allowed sessions.",
    cardClass: "bg-gradient-to-br from-[#ECFDF5] via-[#F7FCFA] to-white border-emerald-200/80 text-slate-900",
    badgeClass: "bg-white border-emerald-200 text-emerald-600",
  },
  {
    n: "03",
    title: "24/7 rule enforcement",
    desc: "Risk Guard checks live floating equity and open orders continuously throughout every session.",
    cardClass: "bg-gradient-to-br from-[#FEF9E7] via-[#FFFCF5] to-white border-[#D4AF37]/30 text-slate-900",
    badgeClass: "bg-white border-[#D4AF37]/35 text-[#9A710B]",
  },
  {
    n: "04",
    title: "Cooldown on breach",
    desc: "When any boundary is crossed, open risk closes cleanly and a disciplined cooldown protects capital.",
    cardClass: "bg-[#0B0F19] border-slate-800 text-white shadow-[0_20px_44px_-16px_rgba(11,15,25,0.45)]",
    badgeClass: "bg-white/10 border-white/15 text-blue-300",
    dark: true,
  },
];

type SimState = "safe" | "warn" | "locked";

export default function RiskGuardPublic() {
  const navigate = useNavigate();
  const handleStart = () => navigate("/login", { state: { mode: "signup" } });
  const handleSignIn = () => navigate("/login", { state: { mode: "login" } });
  const [simState, setSimState] = useState<SimState>("safe");

  useEffect(() => {
    document.documentElement.classList.remove("dark");
    document.body.style.backgroundColor = "#ffffff";
    document.body.style.color = "#0F172A";
  }, []);

  const simConfig: Record<
    SimState,
    {
      dd: string;
      ddBar: number;
      lot: string;
      lotBar: number;
      killSwitch: string;
      statusLabel: string;
      statusColor: string;
      equity: string;
      pnl: string;
      pnlColor: string;
    }
  > = {
    safe: {
      dd: "0.8% / 3.0%",
      ddBar: 27,
      lot: "1.2 / 3.0 lots",
      lotBar: 40,
      killSwitch: "ARMED · STANDBY",
      statusLabel: "Active",
      statusColor: "bg-emerald-500/15 text-emerald-300 border-emerald-400/30",
      equity: "$37,790.00",
      pnl: "+$412.20",
      pnlColor: "text-emerald-400",
    },
    warn: {
      dd: "2.2% / 3.0%",
      ddBar: 74,
      lot: "2.6 / 3.0 lots",
      lotBar: 86,
      killSwitch: "ALERT SENT (74%)",
      statusLabel: "Warning",
      statusColor: "bg-amber-500/15 text-amber-300 border-amber-400/30",
      equity: "$36,810.00",
      pnl: "-$567.80",
      pnlColor: "text-amber-300",
    },
    locked: {
      dd: "3.0% / 3.0%",
      ddBar: 100,
      lot: "0.0 / 3.0 lots",
      lotBar: 0,
      killSwitch: "TRIGGERED · LOCKED",
      statusLabel: "Cooldown Active",
      statusColor: "bg-rose-500/15 text-rose-300 border-rose-400/30",
      equity: "$36,520.00",
      pnl: "Protected · -$750 max",
      pnlColor: "text-rose-400",
    },
  };

  const sim = simConfig[simState];

  return (
    <div className="min-h-screen bg-white text-slate-900 overflow-x-hidden">
      <PublicNavbar
        alwaysLight
        onSignIn={handleSignIn}
        onSignUp={handleStart}
        onDownloadClick={() => navigate("/download")}
      />

      <main>
        {/* HERO */}
        <section className="pt-28 sm:pt-36 pb-16 sm:pb-24 px-4 sm:px-7 relative">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 w-[720px] h-[300px] rounded-full opacity-55"
            style={{
              background:
                "radial-gradient(60% 70% at 50% 45%, rgba(219, 234, 254, 0.78) 0%, rgba(255, 255, 255, 0) 100%)",
            }}
          />

          <div className="max-w-[1160px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center relative z-10">
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: EASE }}
              className="lg:col-span-6"
            >
              <span className="tactile-black-pill inline-flex items-center justify-center rounded-full px-4 py-1.5 text-[12px] font-semibold tracking-[-0.01em] text-white mb-6">
                Risk Guard Engine
              </span>

              <h1
                style={{ fontFamily: "'Manrope', 'Plus Jakarta Sans', sans-serif" }}
                className="text-[36px] sm:text-[52px] lg:text-[56px] tracking-[-0.036em] leading-[1.06] text-slate-950 mb-5"
              >
                <span className="font-bold block">Never blow</span>
                <span className="font-normal text-slate-400">another </span>
                <span className="font-bold text-[#2563EB]">account.</span>
              </h1>

              <p className="text-[15.5px] sm:text-[17px] font-normal text-slate-600 leading-relaxed max-w-[500px] mb-8">
                Autonomous capital protection connected straight to your broker. Enforce daily drawdown caps, session locks, and instant kill-switches before one red trade snowballs.
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={handleStart}
                  className="tactile-blue-pill h-11 px-7 rounded-full text-[14px] font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>Enable Risk Guard</span>
                  <ArrowRight size={15} />
                </button>
                <button
                  onClick={() =>
                    document
                      .getElementById("how-rg-works")
                      ?.scrollIntoView({ behavior: "smooth" })
                  }
                  className="h-11 px-6 rounded-full bg-white border border-slate-200 hover:border-slate-300 text-slate-800 text-[14px] font-semibold shadow-2xs transition-colors cursor-pointer"
                >
                  How it works
                </button>
              </div>
            </motion.div>

            {/* Right: Flagship Obsidian Live Risk Monitor Console */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.1, ease: EASE }}
              className="lg:col-span-6"
            >
              <div className="relative overflow-hidden rounded-[26px] bg-[#0B0F19] border border-slate-800 shadow-[0_30px_70px_-20px_rgba(11,15,25,0.55)] p-5 sm:p-6 text-white">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-64 h-44 rounded-full bg-blue-600/20 blur-3xl"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-blue-400/50 to-transparent"
                />

                <div className="relative z-10">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-4 mb-4 border-b border-white/10">
                    <div>
                      <div className="flex items-center gap-2 text-[14px] font-bold text-white">
                        <ShieldCheck size={16} className="text-emerald-400" />
                        <span>Live Risk Monitor</span>
                      </div>
                      <p className="text-[11.5px] text-slate-400 mt-0.5">
                        Exness MT5 · Automated Guardrails
                      </p>
                    </div>
                    <span
                      className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-bold border ${sim.statusColor}`}
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-current" />
                      {sim.statusLabel}
                    </span>
                  </div>

                  {/* Interactive Scenario Selector */}
                  <div className="flex items-center justify-between gap-2 mb-4 bg-white/[0.06] p-1 rounded-full border border-white/10">
                    <span className="text-[11px] font-semibold text-slate-300 pl-3 hidden sm:inline">
                      Simulate:
                    </span>
                    <div className="grid grid-cols-3 gap-1 flex-1 sm:flex-none">
                      {(
                        [
                          { id: "safe", label: "Normal" },
                          { id: "warn", label: "Warning" },
                          { id: "locked", label: "Kill-Switch" },
                        ] as const
                      ).map((s) => (
                        <button
                          key={s.id}
                          type="button"
                          onClick={() => setSimState(s.id)}
                          className={`px-3 py-1.5 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                            simState === s.id
                              ? "bg-white text-slate-950 shadow-xs"
                              : "text-slate-300 hover:text-white"
                          }`}
                        >
                          {s.label}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-3 mb-4">
                    <div className="rounded-2xl bg-white/[0.05] border border-white/10 p-4">
                      <div className="flex justify-between text-[12px] mb-2">
                        <span className="font-semibold text-slate-300">Max Daily Drawdown</span>
                        <span className="font-bold text-white font-mono">{sim.dd}</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all duration-300 ${
                            simState === "locked"
                              ? "bg-rose-500"
                              : simState === "warn"
                              ? "bg-amber-400"
                              : "bg-emerald-400"
                          }`}
                          style={{ width: `${sim.ddBar}%` }}
                        />
                      </div>
                    </div>

                    <div className="rounded-2xl bg-white/[0.05] border border-white/10 p-4">
                      <div className="flex justify-between text-[12px] mb-2">
                        <span className="font-semibold text-slate-300">Open Exposure Limit</span>
                        <span className="font-bold text-white font-mono">{sim.lot}</span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                        <div
                          className="h-full rounded-full bg-blue-500 transition-all duration-300"
                          style={{ width: `${sim.lotBar}%` }}
                        />
                      </div>
                    </div>

                    <div className="rounded-2xl bg-white/[0.05] border border-white/10 p-4 flex items-center justify-between">
                      <span className="text-[12px] font-semibold text-slate-300">
                        Kill-Switch Engine
                      </span>
                      <span
                        className={`text-[11.5px] font-bold font-mono inline-flex items-center gap-1.5 ${
                          simState === "locked" ? "text-rose-400" : "text-blue-300"
                        }`}
                      >
                        {simState === "locked" && <AlertTriangle size={13} />}
                        {sim.killSwitch}
                      </span>
                    </div>
                  </div>

                  <div className="rounded-2xl bg-white/[0.08] border border-white/15 p-4 flex items-center justify-between">
                    <div>
                      <div className="text-[10.5px] font-semibold text-slate-400 uppercase tracking-wider">
                        Account Equity
                      </div>
                      <div className="text-[22px] font-extrabold text-white font-mono tabular-nums mt-0.5">
                        {sim.equity}
                      </div>
                    </div>
                    <div className="text-right">
                      <div className={`text-[13px] font-bold font-mono ${sim.pnlColor}`}>
                        {sim.pnl}
                      </div>
                      <div className="text-[11px] text-slate-400 mt-0.5">Session status</div>
                    </div>
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        <GoldSep />

        {/* 3D SCROLL PLATFORM CONSOLE */}
        <section className="py-16 px-4 sm:px-7">
          <div className="max-w-[1160px] mx-auto">
            <div className="text-center max-w-[660px] mx-auto mb-10">
              <span className="tactile-black-pill inline-flex items-center justify-center rounded-full px-4 py-1.5 text-[11px] font-semibold text-white mb-4">
                Platform Console
              </span>
              <h2
                style={{ fontFamily: "'Manrope', 'Plus Jakarta Sans', sans-serif" }}
                className="text-[28px] sm:text-[42px] font-bold tracking-[-0.03em] leading-[1.12] text-slate-950"
              >
                Protect your capital{" "}
                <span className="font-normal text-slate-400">before emotions take over.</span>
              </h2>
            </div>

            <Scroll3DStage>
              <div className="rounded-[28px] bg-[#0B0F19] border border-slate-800 shadow-[0_32px_72px_-20px_rgba(11,15,25,0.45)] overflow-hidden p-3 sm:p-4 text-white">
                <div className="flex items-center justify-between px-3 pb-3 border-b border-white/10">
                  <div className="flex gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
                    <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
                    <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
                  </div>
                  <span className="text-[11px] font-semibold text-slate-300">
                    TradiFive Terminal · Risk Guard Console
                  </span>
                  <span className="text-[10.5px] font-mono font-semibold text-emerald-400">Live</span>
                </div>
                <div className="rounded-2xl overflow-hidden mt-3 bg-slate-950 border border-white/10">
                  <img
                    src="/riskguarddesktop.png"
                    alt="Risk Guard Platform"
                    className="w-full h-auto block object-contain"
                  />
                </div>
              </div>
            </Scroll3DStage>
          </div>
        </section>

        <GoldSep />

        {/* CAPABILITIES */}
        <section className="py-16 sm:py-20 px-4 sm:px-7">
          <div className="max-w-[1160px] mx-auto">
            <div className="text-center mb-12">
              <h2
                style={{ fontFamily: "'Manrope', 'Plus Jakarta Sans', sans-serif" }}
                className="text-[28px] sm:text-[42px] font-bold tracking-[-0.03em] text-slate-950"
              >
                Everything Risk Guard <span className="font-normal text-slate-400">enforces.</span>
              </h2>
              <p className="text-[15px] text-slate-600 mt-3 max-w-[480px] mx-auto">
                Six automated layers of capital protection for live and funded accounts.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {FEATURES.map((f, i) => {
                const Icon = f.icon;
                const num = String(i + 1).padStart(2, "0");
                return (
                  <motion.div
                    key={f.title}
                    initial={{ opacity: 0, y: 14 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: false, amount: 0.2 }}
                    transition={{ duration: 0.4, delay: i * 0.05, ease: EASE }}
                    className={`rounded-[24px_12px_24px_12px] border p-6 hover:-translate-y-0.5 transition-all ${CARD_THEMES[i]}`}
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div
                        className={`w-10 h-10 rounded-[13px_5px_13px_5px] border flex items-center justify-center ${f.bg} ${f.color}`}
                      >
                        <Icon size={18} />
                      </div>
                      <span
                        className={`text-[10.5px] font-mono font-bold ${
                          f.dark ? "text-blue-300" : "text-slate-400"
                        }`}
                      >
                        {num}
                      </span>
                    </div>
                    <h3
                      className={`text-[16.5px] font-bold mb-2 ${
                        f.dark ? "text-white" : "text-slate-950"
                      }`}
                    >
                      {f.title}
                    </h3>
                    <p
                      className={`text-[13.5px] leading-relaxed ${
                        f.dark ? "text-slate-300" : "text-slate-600"
                      }`}
                    >
                      {f.desc}
                    </p>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </section>

        <GoldSep />

        {/* STEPS */}
        <section id="how-rg-works" className="py-16 sm:py-20 px-4 sm:px-7">
          <div className="max-w-[1160px] mx-auto">
            <div className="text-center mb-12">
              <h2
                style={{ fontFamily: "'Manrope', 'Plus Jakarta Sans', sans-serif" }}
                className="text-[28px] sm:text-[42px] font-bold tracking-[-0.03em] text-slate-950"
              >
                How Risk Guard <span className="font-normal text-slate-400">works.</span>
              </h2>
              <p className="text-[15px] text-slate-600 mt-3">
                Four structured steps — takes under 5 minutes.
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
              {STEPS.map((s) => (
                <div
                  key={s.n}
                  className={`rounded-[24px_12px_24px_12px] border p-6 hover:-translate-y-0.5 transition-all ${s.cardClass}`}
                >
                  <div
                    className={`inline-flex items-center justify-center w-9 h-9 rounded-[12px_5px_12px_5px] border text-[12px] font-bold mb-4 font-mono ${s.badgeClass}`}
                  >
                    {s.n}
                  </div>
                  <h4
                    className={`text-[15.5px] font-bold mb-2 ${
                      s.dark ? "text-white" : "text-slate-950"
                    }`}
                  >
                    {s.title}
                  </h4>
                  <p
                    className={`text-[13px] leading-relaxed ${
                      s.dark ? "text-slate-300" : "text-slate-600"
                    }`}
                  >
                    {s.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <GoldSep />

        {/* CTA */}
        <section className="py-20 px-4 sm:px-7 text-center">
          <div className="max-w-[600px] mx-auto">
            <h2
              style={{ fontFamily: "'Manrope', 'Plus Jakarta Sans', sans-serif" }}
              className="text-[30px] sm:text-[42px] font-bold tracking-[-0.03em] text-slate-950 mb-4"
            >
              Protect your <span className="font-normal text-slate-400">capital today.</span>
            </h2>
            <p className="text-[15px] text-slate-600 mb-8">
              Set up autonomous risk rules in minutes. Free to start with every TradiFive workspace.
            </p>
            <button
              onClick={handleStart}
              className="tactile-blue-pill h-11 px-8 rounded-full text-[14px] font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <span>Start Free</span>
              <ArrowRight size={15} />
            </button>
          </div>
        </section>

        <GoldSep />

        <PublicFAQ lightMode />
      </main>

      <PublicFooter lightMode />
    </div>
  );
}
