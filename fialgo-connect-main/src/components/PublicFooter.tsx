import React, { useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "framer-motion";
import { Twitter, Linkedin, Mail, ArrowUpRight, ArrowUp, ShieldCheck, Check, Sparkles } from "lucide-react";
import { toast } from "sonner";

const COLS = [
  {
    title: "Platform",
    links: [
      { label: "Smart Auto-Journal", href: "/features/smart-journal" },
      { label: "Risk Guard", href: "/features/risk-guard" },
      { label: "TradiFive AI Coach", href: "/features/tradifive-ai" },
      { label: "Auto-Trade Execution", href: "/features/auto-trade", isNew: true },
      { label: "Custom Strategies", href: "/features/custom-strategies" },
    ],
  },
  {
    title: "Community",
    links: [
      { label: "Pulse Social Feeds", href: "/features/pulse-feeds" },
      { label: "Creator Channels", href: "/features/channels" },
      { label: "Trading Competitions", href: "/features/competitions" },
      { label: "Community Hub", href: "/features/community-hub" },
      { label: "Discover Traders", href: "/features/discover" },
    ],
  },
  {
    title: "Resources",
    links: [
      { label: "Download App (Mac & PC)", href: "/download" },
      { label: "Prop Firm Integrations", href: "/features/prop-firm-integrations" },
      { label: "Options Workspace", href: "/features/options-trading" },
      { label: "Help & Support", href: "/contact" },
      { label: "Contact Us", href: "/contact" },
    ],
  },
  {
    title: "Legal & Compliance",
    links: [
      { label: "Privacy Policy", href: "/privacy-policy" },
      { label: "Terms of Service", href: "/terms-of-service" },
      { label: "Risk Disclosure", href: "/risk-disclosure" },
      { label: "Refund & Cancellation", href: "/refund-policy" },
      { label: "Cookie Policy", href: "/cookie-policy" },
      { label: "AML & KYC Policy", href: "/aml-kyc-policy" },
      { label: "Account Deletion", href: "/delete-account" },
    ],
  },
];

const SOCIALS = [
  { icon: Twitter, label: "X (Twitter)", href: "https://twitter.com/tradifive" },
  { icon: Linkedin, label: "LinkedIn", href: "https://linkedin.com/company/tradifive" },
];

export function PublicFooter({ lightMode: _lightMode = true }: { lightMode?: boolean }) {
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
    toast.success("Subscribed to TradiFive product updates.");
    setNewsletterEmail("");
    setTimeout(() => setSubscribed(false), 3500);
  };

  return (
    <footer className="relative overflow-hidden bg-white text-slate-900 font-inter select-none z-20">
      {/* Brushed Champagne-Gold Top Horizon Line & Center Rhombus Seal */}
      <div className="relative w-full flex items-center justify-center">
        <div
          aria-hidden="true"
          className="h-[1.5px] w-full"
          style={{
            background:
              "linear-gradient(90deg, rgba(212,175,55,0) 0%, rgba(212,175,55,0.22) 16%, rgba(234,179,8,0.68) 44%, rgba(254,240,138,0.95) 50%, rgba(234,179,8,0.68) 56%, rgba(212,175,55,0.22) 84%, rgba(212,175,55,0) 100%)",
          }}
        />
        <div aria-hidden="true" className="absolute flex items-center gap-2 px-3 bg-white">
          <span className="w-1 h-1 rounded-full bg-[#D4AF37]/65" />
          <span
            className="w-2.5 h-2.5 rotate-45 rounded-[2px] border border-[#FEF08A]/90 shadow-[0_0_12px_rgba(212,175,55,0.6)]"
            style={{
              background: "linear-gradient(135deg, #FEF9C3 0%, #D4AF37 52%, #92660A 100%)",
            }}
          />
          <span className="w-1 h-1 rounded-full bg-[#D4AF37]/65" />
        </div>
      </div>

      {/* Subtle Warm Ivory & Champagne Radial Horizon Wash */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[320px] opacity-65"
        style={{
          background:
            "radial-gradient(65% 85% at 50% 100%, rgba(254, 243, 199, 0.42) 0%, rgba(239, 246, 255, 0.32) 48%, rgba(255, 255, 255, 0) 100%)",
        }}
      />

      {/* Flowing Silk Champagne-Gold & Cobalt Calligraphic Contours Across Footer Canvas */}
      <svg
        viewBox="0 0 1440 240"
        preserveAspectRatio="none"
        fill="none"
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 inset-x-0 w-full h-44 sm:h-52 opacity-80"
      >
        <defs>
          <linearGradient id="footerSilkGold" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#D4AF37" stopOpacity="0" />
            <stop offset="22%" stopColor="#D4AF37" stopOpacity="0.28" />
            <stop offset="50%" stopColor="#EAB308" stopOpacity="0.52" />
            <stop offset="78%" stopColor="#D4AF37" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#D4AF37" stopOpacity="0" />
          </linearGradient>
          <linearGradient id="footerSilkBlue" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#2563EB" stopOpacity="0" />
            <stop offset="28%" stopColor="#3B82F6" stopOpacity="0.16" />
            <stop offset="55%" stopColor="#60A5FA" stopOpacity="0.24" />
            <stop offset="80%" stopColor="#3B82F6" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#2563EB" stopOpacity="0" />
          </linearGradient>
        </defs>

        <motion.path
          d="M -40 164 C 210 104, 370 198, 560 142 C 660 112, 690 154, 750 132 C 845 96, 1015 178, 1215 124 C 1320 96, 1410 124, 1480 108"
          stroke="url(#footerSilkGold)"
          strokeWidth="1.5"
          strokeLinecap="round"
          initial={{ pathLength: 0.15, opacity: 0.4 }}
          whileInView={{ pathLength: 1, opacity: 1 }}
          viewport={{ once: false, amount: 0.1 }}
          transition={{ duration: 1.5, ease: [0.16, 1, 0.3, 1] }}
        />
        <motion.path
          d="M -40 198 C 240 150, 440 218, 690 172 C 920 130, 1110 192, 1480 146"
          stroke="url(#footerSilkBlue)"
          strokeWidth="1.2"
          strokeLinecap="round"
          initial={{ pathLength: 0.15, opacity: 0.4 }}
          whileInView={{ pathLength: 1, opacity: 1 }}
          viewport={{ once: false, amount: 0.1 }}
          transition={{ duration: 1.7, delay: 0.15, ease: [0.16, 1, 0.3, 1] }}
        />
        <circle cx="560" cy="142" r="2.6" fill="#D4AF37" opacity="0.65" />
        <circle cx="750" cy="132" r="2.2" fill="#2563EB" opacity="0.45" />
        <circle cx="1215" cy="124" r="2.6" fill="#D4AF37" opacity="0.65" />
      </svg>

      <div className="max-w-7xl mx-auto px-6 sm:px-10 md:px-12 pt-16 pb-14 relative z-10">
        {/* Main Brand + 4 Open Architectural Columns */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 pb-14 border-b border-slate-200/80">
          {/* Left Brand Column */}
          <div className="lg:col-span-4 flex flex-col items-start gap-5">
            <button
              type="button"
              onClick={scrollToTop}
              className="flex items-center gap-3 cursor-pointer group focus:outline-none"
              aria-label="TradiFive — scroll to top"
            >
              <img
                src="/Tradifive_logo1.png"
                className="h-7 w-auto group-hover:opacity-85 transition-opacity"
                alt="TradiFive"
              />
            </button>

            <p className="text-[13.5px] leading-relaxed text-slate-600 max-w-[300px]">
              A disciplined trading workspace combining automated trade journaling, autonomous Risk Guard
              boundaries, and AI-assisted session reviews.
            </p>

            {/* Newsletter Capsule */}
            <div className="w-full max-w-[300px] mt-1">
              <div className="flex items-center justify-between mb-2.5">
                <p className="text-[10.5px] font-bold text-slate-500 uppercase tracking-[0.18em]">
                  Release Notes
                </p>
                <span className="text-[10.5px] font-medium text-slate-400">Product updates only</span>
              </div>
              <form onSubmit={handleSubscribe} className="flex items-center relative">
                <input
                  type="email"
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="Enter your email"
                  className="w-full rounded-full py-2.5 pl-4 pr-28 text-[13px] bg-slate-50/90 border border-slate-200 text-slate-900 placeholder-slate-400 focus:outline-none focus:border-blue-500 focus:bg-white transition-all"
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

            {/* Direct Contact + Clean Social Buttons */}
            <div className="w-full flex flex-wrap items-center justify-between gap-4 pt-1">
              <a
                href="mailto:hello@tradifive.in"
                className="inline-flex items-center gap-2 text-[13px] font-semibold text-blue-600 hover:text-blue-700 transition-colors"
              >
                <Mail size={14} />
                hello@tradifive.in
              </a>

              <div className="flex items-center gap-2">
                {SOCIALS.map((soc) => {
                  const Icon = soc.icon;
                  return (
                    <a
                      key={soc.label}
                      href={soc.href}
                      title={soc.label}
                      target="_blank"
                      rel="noreferrer"
                      className="w-9 h-9 rounded-xl bg-white border border-slate-200 text-slate-600 hover:text-slate-950 hover:border-amber-300/80 shadow-2xs flex items-center justify-center transition-all"
                    >
                      <Icon size={15} />
                    </a>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Open 4-Column Navigation Matrix */}
          <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-8">
            {COLS.map((col) => (
              <div key={col.title} className="flex flex-col gap-4">
                <h3 className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-slate-900 leading-none mb-0.5">
                  {col.title}
                </h3>
                <ul className="flex flex-col gap-2.5">
                  {col.links.map((link) => (
                    <li key={link.label}>
                      <Link
                        to={link.href}
                        className="text-[13px] font-medium text-slate-600 hover:text-slate-950 hover:translate-x-0.5 inline-flex items-center gap-1.5 transition-all duration-150 group"
                      >
                        <span>{link.label}</span>
                        {"isNew" in link && link.isNew && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-extrabold tracking-wider uppercase bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <Sparkles size={8} />
                            NEW
                          </span>
                        )}
                        <ArrowUpRight
                          size={12}
                          className="opacity-0 group-hover:opacity-75 transition-opacity"
                        />
                      </Link>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Sleek Crisp Status & Trust Bar */}
        <div className="my-7 rounded-2xl bg-white/85 backdrop-blur-sm border border-slate-200/85 px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-4 shadow-[0_8px_24px_-18px_rgba(15,23,42,0.08)]">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px]">
            <span className="inline-flex items-center gap-2 font-semibold text-emerald-700">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-500" />
              </span>
              All Systems Operational
            </span>
            <span className="text-slate-300 hidden sm:inline">&bull;</span>
            <span className="inline-flex items-center gap-1.5 text-slate-600 font-medium">
              <ShieldCheck size={13.5} className="text-blue-600" />
              Zero-Custody Architecture
            </span>
            <span className="text-slate-300 hidden sm:inline">&bull;</span>
            <span className="text-slate-600 font-medium">Software Analytics Only</span>
          </div>

          <button
            type="button"
            onClick={scrollToTop}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 hover:text-slate-950 shadow-2xs transition-colors cursor-pointer"
          >
            <span>Back to top</span>
            <ArrowUp size={11.5} />
          </button>
        </div>

        {/* Complete Legal & Regulatory Disclosures */}
        <div className="space-y-2.5 text-[11px] text-slate-500 leading-relaxed">
          <p>
            <strong className="text-slate-700 font-semibold">Risk &amp; Non-Advisory Disclosure:</strong>{" "}
            Trading forex, futures, options, and leveraged derivatives involves substantial risk of loss and
            may not be suitable for every investor. TradiFive is an analytics, trade journaling, and risk
            discipline software platform — we are not a broker, investment advisor, or portfolio manager, and
            nothing displayed inside the workspace constitutes personalized financial or investment advice.
          </p>
          <p>
            <strong className="text-slate-700 font-semibold">Non-Custodial &amp; Jurisdiction Notice:</strong>{" "}
            TradiFive never holds client funds, deposits, or trading capital. Connected brokerage accounts
            remain under your exclusive custody with your chosen regulated broker, and users are solely
            responsible for compliance with local laws and regulations.
          </p>
        </div>

        {/* Bottom Copyright & Quick Legal Row */}
        <div className="mt-6 pt-5 border-t border-slate-200/75 flex flex-col sm:flex-row items-center justify-between gap-3 text-[12px] text-slate-500">
          <p className="font-medium">&copy; {new Date().getFullYear()} TradiFive Technologies Inc. All rights reserved.</p>
          <div className="flex items-center gap-4 text-[11.5px] font-medium">
            <Link to="/privacy-policy" className="hover:text-slate-900 transition-colors">
              Privacy
            </Link>
            <Link to="/terms-of-service" className="hover:text-slate-900 transition-colors">
              Terms
            </Link>
            <Link to="/risk-disclosure" className="hover:text-slate-900 transition-colors">
              Risk Notice
            </Link>
            <Link to="/delete-account" className="hover:text-slate-900 transition-colors">
              Delete Account
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default PublicFooter;
