import React, { useEffect, useState } from "react";
import PublicNavbar from "@/components/PublicNavbar";
import PublicFooter from "@/components/PublicFooter";
import { GoldSep, Scroll3DStage } from "@/components/PublicChrome";
import {
  RefreshCw,
  TrendingUp,
  CheckCircle2,
  BrainCircuit,
  BarChart2,
  Search,
  Tag,
  Clock,
  DollarSign,
  ArrowRight,
  X,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { PublicFAQ } from "@/components/PublicFAQ";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const METRICS = [
  { label: "Win Rate", value: "72.4%", change: "+3.2%", icon: TrendingUp, color: "text-emerald-400" },
  { label: "Profit Factor", value: "2.14", change: "+0.18", icon: BarChart2, color: "text-blue-400" },
  { label: "Avg RR", value: "1:2.7", change: "+0.4", icon: DollarSign, color: "text-amber-300" },
  { label: "Sharpe Ratio", value: "1.83", change: "+0.22", icon: CheckCircle2, color: "text-violet-300" },
];

const TRADES = [
  { sym: "XAUUSD", dir: "BUY", pnl: "+$1,640.00", rr: "2.4R", tag: "A+ NY Open", win: true, time: "14:15 UTC" },
  { sym: "US30", dir: "SELL", pnl: "-$280.00", rr: "-0.8R", tag: "Stop Hit", win: false, time: "15:40 UTC" },
  { sym: "EURUSD", dir: "BUY", pnl: "+$890.00", rr: "1.9R", tag: "London Sweep", win: true, time: "08:30 UTC" },
];

const CARD_THEMES = [
  "bg-gradient-to-br from-[#EFF6FF] via-[#F7FAFF] to-white border-blue-200/80 text-slate-900",
  "bg-gradient-to-br from-[#ECFDF5] via-[#F7FCFA] to-white border-emerald-200/80 text-slate-900",
  "bg-gradient-to-br from-[#FEF9E7] via-[#FFFCF5] to-white border-[#D4AF37]/30 text-slate-900",
  "bg-[#0B0F19] border-slate-800 text-white shadow-[0_20px_44px_-16px_rgba(11,15,25,0.45)]",
  "bg-gradient-to-br from-[#EFF6FF] via-[#F7FAFF] to-white border-blue-200/80 text-slate-900",
  "bg-gradient-to-br from-[#ECFDF5] via-[#F7FCFA] to-white border-emerald-200/80 text-slate-900",
];

const FEATURES = [
  {
    icon: RefreshCw,
    color: "text-[#2563EB]",
    bg: "bg-white border-blue-200",
    title: "100% Broker Auto-Sync",
    desc: "Every fill, lot size, commission, and swap syncs automatically from MT5 and Indian brokers in real time. Zero spreadsheet typing.",
  },
  {
    icon: TrendingUp,
    color: "text-emerald-600",
    bg: "bg-white border-emerald-200",
    title: "40+ Institutional Metrics",
    desc: "Win rate, profit factor, Sharpe ratio, MAE/MFE excursions, and hold durations computed automatically across every trade.",
  },
  {
    icon: Tag,
    color: "text-[#9A710B]",
    bg: "bg-white border-[#D4AF37]/35",
    title: "Setup & Emotion Tagging",
    desc: "Tag trades as 'A+ Setup', 'FOMO', or 'Early Exit' and filter directly to measure the exact dollar cost of every habit.",
  },
  {
    icon: Clock,
    color: "text-blue-300",
    bg: "bg-white/10 border-white/15",
    title: "Session & Time Expectancy",
    desc: "Discover your strongest trading sessions, days of the week, and peak hourly win windows automatically.",
    dark: true,
  },
  {
    icon: BrainCircuit,
    color: "text-[#2563EB]",
    bg: "bg-white border-blue-200",
    title: "AI Coach Attribution",
    desc: "Plain-English AI diagnostics surface patterns like '89% win rate on London XAUUSD vs 38% during late NY chop.'",
  },
  {
    icon: Search,
    color: "text-emerald-600",
    bg: "bg-white border-emerald-200",
    title: "Deep Multi-Account Filter",
    desc: "Isolate prop firm accounts, live portfolios, symbols, setups, and rule-compliance streaks in one clean click.",
  },
];

const PROBLEMS = [
  "Hours of repetitive manual logging after every market close",
  "Human bias omits bad losing trades and breaks accuracy",
  "Impossible to calculate MAE/MFE & session expectancy manually",
  "Provides zero real-time warning when discipline slips",
];

const SOLUTIONS = [
  "Zero manual entry — executions sync directly from your broker",
  "Captures exact commissions, swap fees, and slippage automatically",
  "Computes true R-multiples, drawdown streaks, and profit factors",
  "AI Coach highlights precisely what to double down on or stop",
];

export default function SmartJournalPublic() {
  const navigate = useNavigate();
  const handleStart = () => navigate("/login", { state: { mode: "signup" } });
  const handleSignIn = () => navigate("/login", { state: { mode: "login" } });
  const [symFilter, setSymFilter] = useState<"ALL" | "XAUUSD" | "US30" | "EURUSD">("ALL");

  useEffect(() => {
    document.documentElement.classList.remove("dark");
    document.body.style.backgroundColor = "#ffffff";
    document.body.style.color = "#0F172A";
  }, []);

  const filteredTrades =
    symFilter === "ALL" ? TRADES : TRADES.filter((t) => t.sym === symFilter);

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
                AI Smart Journal
              </span>

              <h1
                style={{ fontFamily: "'Manrope', 'Plus Jakarta Sans', sans-serif" }}
                className="text-[36px] sm:text-[52px] lg:text-[56px] tracking-[-0.036em] leading-[1.06] text-slate-950 mb-5"
              >
                <span className="font-bold block">Stop trading</span>
                <span className="font-normal text-slate-400">completely </span>
                <span className="font-bold text-[#2563EB]">blind.</span>
              </h1>

              <p className="text-[15.5px] sm:text-[17px] font-normal text-slate-600 leading-relaxed max-w-[500px] mb-8">
                Every trade synced automatically from MT5 and connected brokers into 40+ institutional analytics — exposing which setups pay you and which habits drain equity.
              </p>

              <div className="flex flex-wrap items-center gap-3">
                <button
                  onClick={handleStart}
                  className="tactile-blue-pill h-11 px-7 rounded-full text-[14px] font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>Connect Broker Free</span>
                  <ArrowRight size={15} />
                </button>
                <button
                  onClick={() =>
                    document
                      .getElementById("sj-features")
                      ?.scrollIntoView({ behavior: "smooth" })
                  }
                  className="h-11 px-6 rounded-full bg-white border border-slate-200 hover:border-slate-300 text-slate-800 text-[14px] font-semibold shadow-2xs transition-colors cursor-pointer"
                >
                  Explore metrics
                </button>
              </div>
            </motion.div>

            {/* Right: Flagship Obsidian Journal Console */}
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
                  <div className="grid grid-cols-2 gap-3 mb-4">
                    {METRICS.map((m) => {
                      const Icon = m.icon;
                      return (
                        <div
                          key={m.label}
                          className="rounded-[18px_8px_18px_8px] bg-white/[0.06] border border-white/10 p-3.5"
                        >
                          <div className="flex items-center gap-1.5 text-[11px] font-semibold text-slate-300 mb-1">
                            <Icon size={13} className={m.color} />
                            <span>{m.label}</span>
                          </div>
                          <div className="text-[22px] font-extrabold text-white font-mono tabular-nums">
                            {m.value}
                          </div>
                          <div className={`text-[10.5px] font-semibold ${m.color} mt-0.5`}>
                            {m.change} this month
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="rounded-2xl bg-blue-500/[0.12] border border-blue-400/25 p-4 mb-4">
                    <div className="flex items-center gap-1.5 text-[10.5px] font-bold text-blue-300 uppercase tracking-wider mb-1">
                      <BrainCircuit size={13} />
                      <span>AI Coach Pattern Insight</span>
                    </div>
                    <p className="text-[13px] font-semibold text-white">
                      &ldquo;Your XAUUSD win rate climbs to 89% during London Open.&rdquo;
                    </p>
                    <p className="text-[11.5px] text-slate-300 mt-0.5">
                      Focusing risk there improves monthly expectancy by +1.4R.
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2 mb-2.5">
                    <span className="text-[11px] font-mono font-bold text-slate-400 uppercase tracking-wider">
                      Verified Fills
                    </span>
                    <div className="inline-flex items-center gap-1 bg-white/[0.06] border border-white/10 rounded-full p-0.5">
                      {(["ALL", "XAUUSD", "US30", "EURUSD"] as const).map((f) => (
                        <button
                          key={f}
                          type="button"
                          onClick={() => setSymFilter(f)}
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold cursor-pointer transition-colors ${
                            symFilter === f
                              ? "bg-white text-slate-950"
                              : "text-slate-300 hover:text-white"
                          }`}
                        >
                          {f}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-2">
                    {filteredTrades.map((t) => (
                      <div
                        key={`${t.sym}-${t.time}`}
                        className="rounded-xl bg-white/[0.05] border border-white/10 px-3.5 py-2.5 flex items-center justify-between"
                      >
                        <div className="flex items-center gap-2.5">
                          <span
                            className={`w-2 h-2 rounded-full shrink-0 ${
                              t.win ? "bg-emerald-400" : "bg-rose-400"
                            }`}
                          />
                          <div>
                            <div className="text-[12.5px] font-bold text-white">
                              {t.sym}{" "}
                              <span
                                className={`text-[10.5px] font-bold ${
                                  t.dir === "BUY" ? "text-emerald-400" : "text-rose-400"
                                }`}
                              >
                                {t.dir}
                              </span>
                            </div>
                            <div className="text-[10.5px] text-slate-400">
                              {t.time} · {t.tag}
                            </div>
                          </div>
                        </div>
                        <div className="text-right font-mono">
                          <div
                            className={`text-[13px] font-bold ${
                              t.win ? "text-emerald-400" : "text-rose-400"
                            }`}
                          >
                            {t.pnl}
                          </div>
                          <div className="text-[10px] text-slate-400">RR {t.rr}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </motion.div>
          </div>
        </section>

        <GoldSep />

        {/* 3D SCROLL DESKTOP SHOWCASE */}
        <section className="py-16 px-4 sm:px-7">
          <div className="max-w-[1160px] mx-auto">
            <div className="text-center max-w-[660px] mx-auto mb-10">
              <span className="tactile-black-pill inline-flex items-center justify-center rounded-full px-4 py-1.5 text-[11px] font-semibold text-white mb-4">
                Automated Attribution
              </span>
              <h2
                style={{ fontFamily: "'Manrope', 'Plus Jakarta Sans', sans-serif" }}
                className="text-[28px] sm:text-[42px] font-bold tracking-[-0.03em] leading-[1.12] text-slate-950"
              >
                Every trade tracked{" "}
                <span className="font-normal text-slate-400">automatically.</span>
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
                    TradiFive Terminal · AI Smart Journal
                  </span>
                  <span className="text-[10.5px] font-mono font-semibold text-blue-300">
                    Auto-Sync
                  </span>
                </div>
                <div className="rounded-2xl overflow-hidden mt-3 bg-slate-950 border border-white/10">
                  <img
                    src="/journaldesktop.png"
                    alt="Smart Journal Platform"
                    className="w-full h-auto block object-contain"
                  />
                </div>
              </div>
            </Scroll3DStage>
          </div>
        </section>

        <GoldSep />

        {/* CAPABILITIES */}
        <section id="sj-features" className="py-16 sm:py-20 px-4 sm:px-7">
          <div className="max-w-[1160px] mx-auto">
            <div className="text-center mb-12">
              <h2
                style={{ fontFamily: "'Manrope', 'Plus Jakarta Sans', sans-serif" }}
                className="text-[28px] sm:text-[42px] font-bold tracking-[-0.03em] text-slate-950"
              >
                Everything the Journal <span className="font-normal text-slate-400">tracks.</span>
              </h2>
              <p className="text-[15px] text-slate-600 mt-3 max-w-[480px] mx-auto">
                Institutional-grade analytics automatically structured from live executions.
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

        {/* COMPARISON */}
        <section className="py-16 sm:py-20 px-4 sm:px-7">
          <div className="max-w-[1160px] mx-auto">
            <div className="text-center mb-12">
              <h2
                style={{ fontFamily: "'Manrope', 'Plus Jakarta Sans', sans-serif" }}
                className="text-[26px] sm:text-[40px] font-bold tracking-[-0.03em] text-slate-950"
              >
                Manual Spreadsheets <span className="font-normal text-slate-400">vs Smart Journal.</span>
              </h2>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <div className="rounded-[24px_12px_24px_12px] bg-gradient-to-br from-rose-50/75 via-white to-white border border-rose-200/90 p-7 shadow-2xs">
                <div className="flex items-center gap-3 mb-5">
                  <div className="w-10 h-10 rounded-[13px_5px_13px_5px] bg-white border border-rose-200 flex items-center justify-center text-rose-600">
                    <X size={18} />
                  </div>
                  <div>
                    <h3 className="text-[16px] font-bold text-slate-950">Manual Spreadsheets</h3>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-rose-600">
                      Incomplete &amp; Biased
                    </p>
                  </div>
                </div>
                <ul className="space-y-3">
                  {PROBLEMS.map((p) => (
                    <li key={p} className="flex items-start gap-2.5 text-[13.5px] text-slate-600">
                      <span className="mt-1 w-4 h-4 rounded-full bg-rose-100 border border-rose-200 text-rose-600 text-[10px] font-bold flex items-center justify-center shrink-0">
                        ✕
                      </span>
                      <span>{p}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="rounded-[24px_12px_24px_12px] bg-[#0B0F19] border border-slate-800 p-7 text-white shadow-[0_24px_54px_-18px_rgba(11,15,25,0.45)]">
                <div className="flex items-center gap-3 mb-5">
                  <div className="w-10 h-10 rounded-[13px_5px_13px_5px] bg-emerald-500/15 border border-emerald-400/30 flex items-center justify-center text-emerald-400">
                    <CheckCircle2 size={18} />
                  </div>
                  <div>
                    <h3 className="text-[16px] font-bold text-white">TradiFive Smart Journal</h3>
                    <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
                      Automated &amp; Verified
                    </p>
                  </div>
                </div>
                <ul className="space-y-3">
                  {SOLUTIONS.map((s) => (
                    <li key={s} className="flex items-start gap-2.5 text-[13.5px] text-slate-200 font-medium">
                      <span className="mt-1 w-4 h-4 rounded-full bg-emerald-500/20 border border-emerald-400/35 text-emerald-300 text-[10px] font-bold flex items-center justify-center shrink-0">
                        ✓
                      </span>
                      <span>{s}</span>
                    </li>
                  ))}
                </ul>
              </div>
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
              Know your edge. <span className="font-normal text-slate-400">Scale it cleanly.</span>
            </h2>
            <p className="text-[15px] text-slate-600 mb-8">
              Connect your MT5 or broker account in under a minute.
            </p>
            <button
              onClick={handleStart}
              className="tactile-blue-pill h-11 px-8 rounded-full text-[14px] font-bold inline-flex items-center gap-2 cursor-pointer"
            >
              <span>Start Journaling Free</span>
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
