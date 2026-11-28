import React, { useState } from "react";
import { Link } from "react-router-dom";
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

export function PublicFooter({ lightMode: _lightMode = false }: { lightMode?: boolean }) {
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
    <footer className="relative overflow-hidden bg-[#111114] text-zinc-100 border-t border-white/[0.08] font-inter select-none z-20">
      {/* Subtle Top Specular Edge & Editorial Horizon Glow */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute top-0 inset-x-0 h-px bg-gradient-to-r from-transparent via-white/25 to-transparent"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 left-[14%] w-[480px] h-[240px] rounded-full bg-blue-500/[0.07] blur-[120px]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-10 right-[10%] w-[380px] h-[220px] rounded-full bg-emerald-500/[0.05] blur-[120px]"
      />

      {/* Faint Fine Architectural Horizon Curve Behind Navigation */}
      <svg
        viewBox="0 0 1440 260"
        fill="none"
        preserveAspectRatio="none"
        aria-hidden="true"
        className="pointer-events-none absolute top-8 inset-x-0 w-full h-56 opacity-40"
      >
        <path
          d="M -40 190 C 260 110, 520 220, 820 135 C 1060 66, 1270 158, 1480 96"
          stroke="rgba(255,255,255,0.045)"
          strokeWidth="1.2"
        />
        <path
          d="M -40 230 C 310 155, 590 245, 890 170 C 1120 112, 1300 188, 1480 134"
          stroke="rgba(59,130,246,0.08)"
          strokeWidth="1"
        />
      </svg>

      <div className="max-w-7xl mx-auto px-6 sm:px-10 md:px-12 pt-16 pb-10 relative z-10">
        {/* Main Brand + 4 Open Architectural Navigation Columns */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 pb-14 border-b border-white/[0.08]">
          {/* Left Brand Column */}
          <div className="lg:col-span-4 flex flex-col items-start gap-5">
            <button
              type="button"
              onClick={scrollToTop}
              className="flex items-center gap-3 cursor-pointer group focus:outline-none"
              aria-label="TradiFive — scroll to top"
            >
              <img
                src="/favicon.png"
                className="h-8 w-auto group-hover:scale-105 transition-transform duration-300"
                alt=""
              />
              <img src="/Dark mode logo with white.png" className="h-6 w-auto" alt="TradiFive" />
            </button>

            <p className="text-[13.5px] leading-relaxed text-zinc-400 max-w-[300px]">
              A disciplined trading workspace combining automated trade journaling, autonomous Risk Guard boundaries, and AI-assisted session reviews.
            </p>

            {/* Newsletter Capsule */}
            <div className="w-full max-w-[300px] mt-1">
              <div className="flex items-center justify-between mb-2.5">
                <p className="text-[10.5px] font-bold text-zinc-500 uppercase tracking-[0.18em]">
                  Release Notes
                </p>
                <span className="text-[10.5px] font-medium text-zinc-500">Product updates only</span>
              </div>
              <form onSubmit={handleSubscribe} className="flex items-center relative">
                <input
                  type="email"
                  value={newsletterEmail}
                  onChange={(e) => setNewsletterEmail(e.target.value)}
                  placeholder="Enter your email"
                  className="w-full rounded-full py-2.5 pl-4 pr-28 text-[13px] bg-[#18181D] border border-white/[0.09] text-zinc-100 placeholder-zinc-500 focus:outline-none focus:border-blue-500/70 focus:bg-[#1C1C22] transition-all"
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

            {/* Direct Contact + Minimal Social Buttons */}
            <div className="w-full flex flex-wrap items-center justify-between gap-4 pt-1">
              <a
                href="mailto:hello@tradifive.in"
                className="inline-flex items-center gap-2 text-[13px] font-medium text-zinc-300 hover:text-white transition-colors"
              >
                <Mail size={14} className="text-blue-400" />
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
                      className="w-9 h-9 rounded-xl bg-[#18181D] border border-white/[0.08] text-zinc-400 hover:text-white hover:border-white/20 hover:bg-white/[0.06] flex items-center justify-center transition-all"
                    >
                      <Icon size={15} />
                    </a>
                  );
                })}
              </div>
            </div>
          </div>

          {/* Open 4-Column Link Matrix */}
          <div className="lg:col-span-8 grid grid-cols-2 sm:grid-cols-4 gap-8">
            {COLS.map((col) => (
              <div key={col.title} className="flex flex-col gap-4">
                <h3 className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-zinc-300 leading-none mb-0.5">
                  {col.title}
                </h3>
                <ul className="flex flex-col gap-2.5">
                  {col.links.map((link) => (
                    <li key={link.label}>
                      <Link
                        to={link.href}
                        className="text-[13px] font-medium text-zinc-400 hover:text-white hover:translate-x-0.5 inline-flex items-center gap-1.5 transition-all duration-150 group"
                      >
                        <span>{link.label}</span>
                        {"isNew" in link && link.isNew && (
                          <span className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full text-[9px] font-extrabold tracking-wider uppercase bg-emerald-500/15 text-emerald-300 border border-emerald-500/25">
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

        {/* Sleek Obsidian Status & Trust Bar */}
        <div className="my-7 rounded-2xl bg-[#18181D] border border-white/[0.07] px-4 sm:px-5 py-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px]">
            <span className="inline-flex items-center gap-2 font-semibold text-emerald-400">
              <span className="relative flex h-2 w-2">
                <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-emerald-400 opacity-75" />
                <span className="relative inline-flex rounded-full h-2 w-2 bg-emerald-400" />
              </span>
              All Systems Operational
            </span>
            <span className="text-zinc-600 hidden sm:inline">&bull;</span>
            <span className="inline-flex items-center gap-1.5 text-zinc-400 font-medium">
              <ShieldCheck size={13.5} className="text-blue-400" />
              Zero-Custody Architecture
            </span>
            <span className="text-zinc-600 hidden sm:inline">&bull;</span>
            <span className="text-zinc-400 font-medium">Software Analytics Only</span>
          </div>

          <button
            type="button"
            onClick={scrollToTop}
            className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-semibold bg-white/[0.05] hover:bg-white/[0.1] border border-white/10 text-zinc-300 hover:text-white transition-colors cursor-pointer"
          >
            <span>Back to top</span>
            <ArrowUp size={11.5} />
          </button>
        </div>

        {/* Complete Legal & Regulatory Disclosures */}
        <div className="space-y-2.5 text-[11px] text-zinc-500 leading-relaxed">
          <p>
            <strong className="text-zinc-300 font-semibold">Risk &amp; Non-Advisory Disclosure:</strong>{" "}
            Trading forex, futures, options, and leveraged derivatives involves substantial risk of loss and
            may not be suitable for every investor. TradiFive is an analytics, trade journaling, and risk
            discipline software platform — we are not a broker, investment advisor, or portfolio manager, and
            nothing displayed inside the workspace constitutes personalized financial or investment advice.
          </p>
          <p>
            <strong className="text-zinc-300 font-semibold">Non-Custodial &amp; Jurisdiction Notice:</strong>{" "}
            TradiFive never holds client funds, deposits, or trading capital. Connected brokerage accounts
            remain under your exclusive custody with your chosen regulated broker, and users are solely
            responsible for compliance with local laws and regulations.
          </p>
        </div>

        {/* Bottom Copyright Row */}
        <div className="mt-6 pt-5 border-t border-white/[0.06] flex flex-col sm:flex-row items-center justify-between gap-3 text-[12px] text-zinc-500">
          <p>&copy; {new Date().getFullYear()} TradiFive Technologies Inc. All rights reserved.</p>
          <div className="flex items-center gap-4 text-[11.5px]">
            <Link to="/privacy-policy" className="hover:text-zinc-300 transition-colors">
              Privacy
            </Link>
            <Link to="/terms-of-service" className="hover:text-zinc-300 transition-colors">
              Terms
            </Link>
            <Link to="/risk-disclosure" className="hover:text-zinc-300 transition-colors">
              Risk Notice
            </Link>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default PublicFooter;
