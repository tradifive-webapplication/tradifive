import React, { useEffect, useState } from "react";
import PublicNavbar from "@/components/PublicNavbar";
import PublicFooter from "@/components/PublicFooter";
import { GoldSep, Scroll3DStage } from "@/components/PublicChrome";
import {
  Sparkles,
  Brain,
  Shield,
  MessageCircle,
  BarChart3,
  Zap,
  Target,
  ChevronDown,
  ArrowRight,
  AudioLines,
  ArrowUp,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const CARD_THEMES = [
  "bg-gradient-to-br from-[#EFF6FF] via-[#F7FAFF] to-white border-blue-200/80 text-slate-900",
  "bg-[#0B0F19] border-slate-800 text-white shadow-[0_20px_44px_-16px_rgba(11,15,25,0.45)]",
  "bg-gradient-to-br from-[#ECFDF5] via-[#F7FCFA] to-white border-emerald-200/80 text-slate-900",
  "bg-gradient-to-br from-[#FEF9E7] via-[#FFFCF5] to-white border-[#D4AF37]/30 text-slate-900",
  "bg-gradient-to-br from-[#EFF6FF] via-[#F7FAFF] to-white border-blue-200/80 text-slate-900",
  "bg-gradient-to-br from-[#ECFDF5] via-[#F7FCFA] to-white border-emerald-200/80 text-slate-900",
];

const aiCoachFeatures = [
  {
    icon: Brain,
    color: "text-[#2563EB]",
    bg: "bg-white border-blue-200",
    title: "Real-Time Behavioral Interventions",
    description:
      "Detects position sizing spikes, rapid re-entries after losses, and tilt patterns before damage compounds across your live account.",
  },
  {
    icon: Shield,
    color: "text-blue-300",
    bg: "bg-white/10 border-white/15",
    title: "Risk Guard Integration",
    description:
      "Works hand-in-hand with your daily drawdown guardrails. Warns with full trade context rather than generic alert noise.",
    dark: true,
  },
  {
    icon: MessageCircle,
    color: "text-emerald-600",
    bg: "bg-white border-emerald-200",
    title: "Natural Language Session Audits",
    description:
      "Ask \"Why did I miss my target on Tuesday?\" or \"Compare NY Open vs London fills\" and receive structured debriefs in seconds.",
  },
  {
    icon: BarChart3,
    color: "text-[#9A710B]",
    bg: "bg-white border-[#D4AF37]/35",
    title: "Psychological Edge Diagnostics",
    description:
      "Quantifies whether you cut winners early, move stops wider under stress, or overtrade during choppy low-volume sessions.",
  },
  {
    icon: Zap,
    color: "text-[#2563EB]",
    bg: "bg-white border-blue-200",
    title: "Instant Voice & Chat Mode",
    description:
      "Switch between text coaching and Psychology Talks voice mode during pre-market prep or right after a tense close.",
  },
  {
    icon: Target,
    color: "text-emerald-600",
    bg: "bg-white border-emerald-200",
    title: "Adaptive Pattern Memory",
    description:
      "Builds a living playbook around your real broker history — reinforcing winning behaviors as your capital scales.",
  },
];

const faqItems = [
  {
    question: "How does the AI Coach analyze my trades?",
    answer:
      "TradiFive AI audits your synced execution history — entry/exit timing, risk per trade, streaks, and rule adherence — cross-referenced directly with your trading plan.",
  },
  {
    question: "Is my trading data secure and private?",
    answer:
      "Yes. Your execution data is encrypted end-to-end, isolated per workspace, and never shared with third parties or trained across other traders.",
  },
  {
    question: "Can the AI Coach prevent me from overtrading?",
    answer:
      "Yes. Coupled with Risk Guard, the coach detects post-loss impulse windows and automatically enforces your cooldown lockouts when thresholds hit.",
  },
  {
    question: "Does it work with MT5 and Indian brokers?",
    answer:
      "Yes. Both MetaTrader 5 accounts and supported Indian brokers sync cleanly into your TradiFive AI Coach memory.",
  },
  {
    question: "Is there a free plan available?",
    answer:
      "Yes. Every free account includes core AI journaling queries and session insights, with Pro & Elite unlocking higher daily AI reasoning limits.",
  },
];

const SAMPLE_PROMPTS = [
  {
    label: "Audit Tilt Windows",
    q: "When am I most likely to take impulsive entries?",
    a: "Impulse entries peak within 18 minutes of a stop-out between 15:30–16:30 UTC. Activating a 30-min Risk Guard cooldown recovers ~$1,850/month.",
  },
  {
    label: "Best Session Edge",
    q: "Which market session generates my cleanest R-multiple?",
    a: "NY Open XAU/USD holds an 84% win rate (+2.64R avg) when capped at 2 trades per session. Asian session fills average -0.35R expectancy.",
  },
  {
    label: "Drawdown Safety",
    q: "Check my current weekly drawdown & rule adherence",
    a: "Weekly drawdown sits at 0.8% against your 3.0% hard stop (73% headroom remaining) across 14 consecutive rule-compliant sessions.",
  },
];

function FAQItem({
  item,
  isOpen,
  onToggle,
}: {
  item: (typeof faqItems)[0];
  isOpen: boolean;
  onToggle: () => void;
}) {
  return (
    <div
      onClick={onToggle}
      style={{ borderRadius: "20px 10px 20px 10px" }}
      className={`border p-5 sm:p-6 cursor-pointer transition-all ${
        isOpen
          ? "bg-[#EFF6FF]/65 border-blue-200 shadow-sm"
          : "bg-[#FAFBFD] border-slate-200/90 hover:border-slate-300 shadow-2xs"
      }`}
    >
      <div className="flex justify-between items-center gap-4">
        <h4 className="text-[15px] font-bold text-slate-950">{item.question}</h4>
        <motion.div animate={{ rotate: isOpen ? 180 : 0 }} transition={{ duration: 0.2 }}>
          <ChevronDown size={17} className="text-slate-400 shrink-0" />
        </motion.div>
      </div>
      <AnimatePresence initial={false}>
        {isOpen && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.25 }}
            className="overflow-hidden"
          >
            <div className="pt-4 mt-4 border-t border-slate-200/80 text-[14px] text-slate-600 leading-relaxed">
              {item.answer}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default function TradifiveAIPublic() {
  const navigate = useNavigate();
  const handleStart = () => navigate("/login", { state: { mode: "signup" } });
  const handleSignIn = () => navigate("/login", { state: { mode: "login" } });
  const [openFaq, setOpenFaq] = useState<number | null>(null);
  const [promptIdx, setPromptIdx] = useState(0);

  useEffect(() => {
    document.documentElement.classList.remove("dark");
    document.body.style.backgroundColor = "#ffffff";
    document.body.style.color = "#0F172A";
  }, []);

  const currentSample = SAMPLE_PROMPTS[promptIdx];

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
        <section className="pt-28 sm:pt-36 pb-14 sm:pb-20 px-4 sm:px-7 relative">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 w-[720px] h-[300px] rounded-full opacity-55"
            style={{
              background:
                "radial-gradient(60% 70% at 50% 45%, rgba(219, 234, 254, 0.78) 0%, rgba(255, 255, 255, 0) 100%)",
            }}
          />

          <div className="max-w-[1100px] mx-auto text-center relative z-10">
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5, ease: EASE }}
            >
              <span className="tactile-black-pill inline-flex items-center justify-center rounded-full px-4 py-1.5 text-[12px] font-semibold tracking-[-0.01em] text-white mb-6">
                TradiFive AI Coach
              </span>

              <h1
                style={{ fontFamily: "'Manrope', 'Plus Jakarta Sans', sans-serif" }}
                className="text-[36px] sm:text-[54px] lg:text-[60px] tracking-[-0.036em] leading-[1.06] text-slate-950 max-w-[820px] mx-auto mb-5"
              >
                <span className="font-bold">Meet your AI </span>
                <span className="font-normal text-slate-400">trading </span>
                <span className="font-bold text-[#2563EB]">psychologist.</span>
              </h1>

              <p className="text-[15.5px] sm:text-[17.5px] font-normal text-slate-600 leading-relaxed max-w-[600px] mx-auto mb-9">
                TradiFive AI reads every trade across your broker history, spots discipline leaks before they escalate, and coaches you back to peak execution.
              </p>

              <div className="flex flex-wrap items-center justify-center gap-3 mb-12">
                <button
                  onClick={handleStart}
                  className="tactile-blue-pill h-11 px-7 rounded-full text-[14px] font-bold inline-flex items-center gap-2 cursor-pointer"
                >
                  <span>Try TradiFive AI Free</span>
                  <ArrowRight size={15} />
                </button>
                <button
                  onClick={() =>
                    document
                      .getElementById("ai-capabilities")
                      ?.scrollIntoView({ behavior: "smooth" })
                  }
                  className="h-11 px-6 rounded-full bg-white border border-slate-200 hover:border-slate-300 text-slate-800 text-[14px] font-semibold shadow-2xs transition-colors cursor-pointer"
                >
                  Explore capabilities
                </button>
              </div>
            </motion.div>

            {/* Flagship Obsidian Interactive Prompt Console */}
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.55, delay: 0.1, ease: EASE }}
              className="relative overflow-hidden max-w-[800px] mx-auto text-left rounded-[26px] bg-[#0B0F19] border border-slate-800 shadow-[0_30px_70px_-20px_rgba(11,15,25,0.55)] p-5 sm:p-6 mb-14 text-white"
            >
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-64 h-44 rounded-full bg-blue-600/20 blur-3xl"
              />
              <div className="relative z-10">
                <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
                  <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-blue-300">
                    Interactive AI Preview
                  </span>
                  <div className="flex flex-wrap gap-1.5">
                    {SAMPLE_PROMPTS.map((sp, idx) => (
                      <button
                        key={sp.label}
                        type="button"
                        onClick={() => setPromptIdx(idx)}
                        className={`px-3 py-1 rounded-full text-[11px] font-semibold border transition-all cursor-pointer ${
                          promptIdx === idx
                            ? "bg-white text-slate-950 border-white"
                            : "bg-white/[0.06] text-slate-300 border-white/10 hover:bg-white/[0.12]"
                        }`}
                      >
                        {sp.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="rounded-2xl bg-white/[0.06] border border-white/10 p-4 sm:p-5 space-y-4">
                  <div className="flex items-center justify-between gap-3 pb-3 border-b border-white/10">
                    <div className="flex items-center gap-2 text-[14px] font-semibold text-white">
                      <Sparkles size={15} className="text-blue-400 shrink-0" />
                      <span>{currentSample.q}</span>
                    </div>
                    <div className="flex items-center gap-1.5 shrink-0">
                      <span className="w-8 h-8 rounded-full bg-white/10 border border-white/15 inline-flex items-center justify-center text-white">
                        <AudioLines size={13} />
                      </span>
                      <span className="tactile-blue-pill w-8 h-8 rounded-full inline-flex items-center justify-center">
                        <ArrowUp size={13} />
                      </span>
                    </div>
                  </div>

                  <AnimatePresence mode="wait">
                    <motion.p
                      key={promptIdx}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.2 }}
                      className="text-[13.5px] sm:text-[14.5px] leading-relaxed text-slate-200"
                    >
                      {currentSample.a}
                    </motion.p>
                  </AnimatePresence>
                </div>
              </div>
            </motion.div>

            {/* 3D Scroll Desktop Preview */}
            <Scroll3DStage>
              <div className="rounded-[28px] bg-[#0B0F19] border border-slate-800 shadow-[0_32px_72px_-20px_rgba(11,15,25,0.45)] overflow-hidden p-3 sm:p-4 text-white text-left">
                <div className="flex items-center justify-between px-3 pb-3 border-b border-white/10">
                  <div className="flex gap-1.5">
                    <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
                    <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
                    <span className="w-2.5 h-2.5 rounded-full bg-white/20" />
                  </div>
                  <span className="text-[11px] font-semibold text-slate-300">
                    TradiFive Terminal · AI Coach Workspace
                  </span>
                  <span className="text-[10.5px] font-mono text-blue-300">Active Memory</span>
                </div>
                <div className="rounded-2xl overflow-hidden mt-3 bg-slate-950 border border-white/10">
                  <img
                    src="/aicoachdesktop.png"
                    alt="TradiFive AI Coach Dashboard"
                    className="w-full h-auto block object-contain"
                  />
                </div>
              </div>
            </Scroll3DStage>
          </div>
        </section>

        <GoldSep />

        {/* MINI AI COACH SPOTLIGHT */}
        <section className="py-16 sm:py-20 px-4 sm:px-7">
          <div className="max-w-[1100px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
            <div className="lg:col-span-6">
              <span className="tactile-black-pill inline-flex items-center gap-1.5 px-3.5 py-1 rounded-full text-[11px] font-semibold text-white mb-5">
                Always with you
              </span>
              <h2
                style={{ fontFamily: "'Manrope', 'Plus Jakarta Sans', sans-serif" }}
                className="text-[30px] sm:text-[42px] font-bold tracking-[-0.03em] leading-[1.1] text-slate-950 mb-4"
              >
                Mini AI Coach.{" "}
                <span className="block font-normal text-slate-400">
                  Always ready on every screen.
                </span>
              </h2>
              <p className="text-[15px] text-slate-600 leading-relaxed mb-6">
                Summon instant coaching directly inside your journal, dashboard, or Risk Guard panel the moment hesitation or FOMO hits — no context switching required.
              </p>
              <button
                onClick={handleStart}
                className="tactile-blue-pill h-10 px-6 rounded-full text-[13px] font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <span>Unlock AI Coach</span>
                <ArrowRight size={14} />
              </button>
            </div>

            <div className="lg:col-span-6 flex justify-center">
              <div className="rounded-[26px] bg-[#0B0F19] border border-slate-800 p-4 shadow-[0_26px_60px_-20px_rgba(11,15,25,0.45)] max-w-[380px] w-full">
                <img
                  src="/minicoach.png"
                  alt="Mini AI Coach Preview"
                  className="w-full h-auto rounded-2xl block border border-white/10"
                />
              </div>
            </div>
          </div>
        </section>

        <GoldSep />

        {/* CAPABILITIES */}
        <section id="ai-capabilities" className="py-16 sm:py-24 px-4 sm:px-7">
          <div className="max-w-[1160px] mx-auto">
            <div className="text-center mb-14">
              <span className="tactile-black-pill inline-flex items-center justify-center rounded-full px-4 py-1.5 text-[11px] font-semibold text-white mb-4">
                AI Capabilities
              </span>
              <h2
                style={{ fontFamily: "'Manrope', 'Plus Jakarta Sans', sans-serif" }}
                className="text-[28px] sm:text-[42px] font-bold tracking-[-0.03em] text-slate-950 mb-3"
              >
                Your trading psychology,{" "}
                <span className="font-normal text-slate-400">decoded &amp; coached.</span>
              </h2>
              <p className="text-[15px] text-slate-600 max-w-[520px] mx-auto">
                Six intelligent systems working together to shift your execution from impulsive to systematic.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {aiCoachFeatures.map((feat, i) => {
                const Icon = feat.icon;
                const num = String(i + 1).padStart(2, "0");
                return (
                  <motion.div
                    key={feat.title}
                    initial={{ opacity: 0, y: 16 }}
                    whileInView={{ opacity: 1, y: 0 }}
                    viewport={{ once: false, amount: 0.2 }}
                    transition={{ duration: 0.45, delay: i * 0.05, ease: EASE }}
                    className={`rounded-[24px_12px_24px_12px] border p-6 hover:-translate-y-0.5 transition-all ${CARD_THEMES[i]}`}
                  >
                    <div className="flex items-center justify-between mb-4">
                      <div
                        className={`w-10 h-10 rounded-[13px_5px_13px_5px] border flex items-center justify-center ${feat.bg} ${feat.color}`}
                      >
                        <Icon size={18} />
                      </div>
                      <span
                        className={`text-[10.5px] font-mono font-bold ${
                          feat.dark ? "text-blue-300" : "text-slate-400"
                        }`}
                      >
                        {num}
                      </span>
                    </div>
                    <h4
                      className={`text-[16.5px] font-bold mb-2 ${
                        feat.dark ? "text-white" : "text-slate-950"
                      }`}
                    >
                      {feat.title}
                    </h4>
                    <p
                      className={`text-[13.5px] leading-relaxed ${
                        feat.dark ? "text-slate-300" : "text-slate-600"
                      }`}
                    >
                      {feat.description}
                    </p>
                  </motion.div>
                );
              })}
            </div>
          </div>
        </section>

        <GoldSep />

        {/* FAQ */}
        <section className="py-16 sm:py-20 px-4 sm:px-7">
          <div className="max-w-[780px] mx-auto">
            <div className="text-center mb-12">
              <h2
                style={{ fontFamily: "'Manrope', 'Plus Jakarta Sans', sans-serif" }}
                className="text-[28px] sm:text-[38px] font-bold tracking-[-0.03em] text-slate-950 mb-3"
              >
                Frequently Asked{" "}
                <span className="font-normal text-slate-400">Questions</span>
              </h2>
              <p className="text-[14.5px] text-slate-600">
                Everything you need to know about TradiFive AI Coach.
              </p>
            </div>

            <div className="space-y-3">
              {faqItems.map((item, i) => (
                <FAQItem
                  key={item.question}
                  item={item}
                  isOpen={openFaq === i}
                  onToggle={() => setOpenFaq(openFaq === i ? null : i)}
                />
              ))}
            </div>

            <div className="text-center mt-14">
              <p className="text-[14.5px] text-slate-600 mb-4">
                Start free and test the AI Coach on your own trade log.
              </p>
              <button
                onClick={handleStart}
                className="tactile-blue-pill h-11 px-8 rounded-full text-[14px] font-bold inline-flex items-center gap-2 cursor-pointer"
              >
                <span>Get Started Free</span>
                <ArrowRight size={15} />
              </button>
            </div>
          </div>
        </section>
      </main>

      <PublicFooter lightMode />
    </div>
  );
}
