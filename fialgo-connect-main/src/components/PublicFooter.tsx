import React, { useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { motion, useScroll, useTransform } from "framer-motion";
import { Mail, ArrowUpRight, ArrowUp, Check } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { DiscordLogoIcon } from "@/components/icons/DiscordLogoIcon";
import { useTradifiveDiscordUrl } from "@/lib/communityLinks";

type FooterLink = {
  label: string;
  href: string;
  sectionId?: string;
  external?: boolean;
};

const COLS: { title: string; links: FooterLink[] }[] = [
  {
    title: "Product",
    links: [
      { label: "AI Journal", href: "/#features", sectionId: "features" },
      { label: "Risk Guard", href: "/#features", sectionId: "features" },
      { label: "Community", href: "/#social-network", sectionId: "social-network" },
      { label: "AI Coach", href: "/#solution", sectionId: "solution" },
    ],
  },
  {
    title: "Access & Support",
    links: [
      { label: "Download Apps", href: "/download" },
      { label: "Changelog & Updates", href: "/changelog" },
      { label: "Pricing Plans", href: "/#pricing", sectionId: "pricing" },
      { label: "Contact & Support", href: "/contact" },
      { label: "Sign In", href: "/login" },
    ],
  },
  {
    title: "Legal & Compliance",
    links: [
      { label: "Privacy Policy", href: "/privacy-policy" },
      { label: "Terms of Service", href: "/terms-of-service" },
      { label: "Risk Disclosure", href: "/risk-disclosure" },
      { label: "Refund Policy", href: "/refund-policy" },
      { label: "Account Deletion", href: "/delete-account" },
    ],
  },
];

const SOCIALS = [
  {
    label: "Instagram",
    href: "https://instagram.com/tradifive",
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
        <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
        <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
      </svg>
    ),
  },
  {
    label: "Telegram",
    href: "https://t.me/tradifive",
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="22" y1="2" x2="11" y2="13" />
        <polygon points="22 2 15 22 11 13 2 9 22 2" />
      </svg>
    ),
  },
  {
    label: "X (Twitter)",
    href: "https://twitter.com/tradifive",
    icon: (
      <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 4l11.733 16h4.267l-11.733 -16z" />
        <path d="M4 20l6.768 -6.768m2.46 -2.46l6.772 -6.772" />
      </svg>
    ),
  },
  {
    label: "LinkedIn",
    href: "https://linkedin.com/company/tradifive",
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
        <rect x="2" y="9" width="4" height="12" />
        <circle cx="4" cy="4" r="2" />
      </svg>
    ),
  },
  {
    label: "YouTube",
    href: "https://youtube.com/@tradifive",
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" />
        <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" />
      </svg>
    ),
  },
];

export function PublicFooter({ lightMode: _lightMode = true }: { lightMode?: boolean }) {
  const [newsletterEmail, setNewsletterEmail] = useState("");
  const [subscribed, setSubscribed] = useState(false);
  const [isSubscribing, setIsSubscribing] = useState(false);
  const discordUrl = useTradifiveDiscordUrl();
  const footerRef = useRef<HTMLElement>(null);
  const location = useLocation();
  const navigate = useNavigate();

  const socialItems = [
    {
      label: "Discord",
      href: discordUrl,
      icon: <DiscordLogoIcon size={15} />,
    },
    ...SOCIALS,
  ];

  const footerCols = COLS.map((col) =>
    col.title === "Access & Support"
      ? {
          ...col,
          links: [
            { label: "Discord Community", href: discordUrl, external: true },
            ...col.links,
          ],
        }
      : col
  );

  const { scrollYProgress } = useScroll({
    target: footerRef,
    offset: ["start end", "end end"],
  });
  const horizonY = useTransform(scrollYProgress, [0, 1], [18, 0]);
  const horizonOpacity = useTransform(scrollYProgress, [0, 1], [0.35, 1]);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleLinkClick = (e: React.MouseEvent, link: FooterLink) => {
    if (!link.sectionId) return;
    e.preventDefault();
    if (location.pathname === "/") {
      document.getElementById(link.sectionId)?.scrollIntoView({ behavior: "smooth" });
    } else {
      navigate(`/#${link.sectionId}`);
      setTimeout(() => {
        document.getElementById(link.sectionId!)?.scrollIntoView({ behavior: "smooth" });
      }, 180);
    }
  };

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanEmail = newsletterEmail.trim().toLowerCase();
    if (!cleanEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      toast.error("Please enter a valid email address");
      return;
    }
    if (isSubscribing) return;

    setIsSubscribing(true);
    try {
      const { error } = await supabase.from("waitlist").insert({
        name: cleanEmail.split("@")[0] || "Subscriber",
        email: cleanEmail,
        feedback: "Release Notes & Product Updates Subscription",
        status: "newsletter",
      });
      if (error) throw error;

      setSubscribed(true);
      toast.success("Subscribed to TradiFive product updates.");
      setNewsletterEmail("");
      setTimeout(() => setSubscribed(false), 4000);
    } catch (err: any) {
      console.error("Newsletter subscription error:", err);
      toast.error("Could not subscribe right now. Please try again.");
    } finally {
      setIsSubscribing(false);
    }
  };

  return (
    <footer ref={footerRef} className="relative overflow-hidden bg-white text-slate-900 font-inter select-none z-20">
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

      {/* Subtle Scroll-Linked 3D Ambient Horizon Glow */}
      <motion.div
        aria-hidden="true"
        style={{ y: horizonY, opacity: horizonOpacity }}
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[240px]"
      >
        <div
          className="w-full h-full"
          style={{
            background:
              "radial-gradient(60% 90% at 50% 100%, rgba(254, 243, 199, 0.36) 0%, rgba(219, 234, 254, 0.28) 45%, rgba(255, 255, 255, 0) 100%)",
          }}
        />
        <div
          className="absolute inset-x-0 bottom-0 h-[1px]"
          style={{
            background:
              "linear-gradient(90deg, rgba(212,175,55,0) 5%, rgba(212,175,55,0.45) 50%, rgba(212,175,55,0) 95%)",
          }}
        />
      </motion.div>

      <div className="max-w-7xl mx-auto px-6 sm:px-10 md:px-12 pt-16 pb-12 relative z-10">
        {/* Main Brand + 3 Balanced Navigation Columns */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 pb-12 border-b border-slate-200/80">
          {/* Left Brand Column */}
          <div className="lg:col-span-5 flex flex-col items-start gap-5">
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

            <p className="text-[13.5px] leading-relaxed text-slate-600 max-w-[330px]">
              A disciplined trading workspace combining automated trade journaling, autonomous Risk Guard
              boundaries, and AI-assisted session reviews.
            </p>

            {/* Newsletter Capsule */}
            <div className="w-full max-w-[320px] mt-1">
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

            {/* Direct Contact + Clean Social Suite */}
            <div className="w-full max-w-[360px] flex flex-col items-start gap-3.5 pt-1">
              <div className="flex flex-wrap items-center gap-3">
                <a
                  href="mailto:hello@tradifive.in"
                  className="inline-flex items-center gap-2 text-[13px] font-semibold text-blue-600 hover:text-blue-700 transition-colors"
                >
                  <Mail size={14} />
                  hello@tradifive.in
                </a>
                <a
                  href={discordUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EEF2FF] hover:bg-[#5865F2] text-[#4338CA] hover:text-white border border-indigo-200/80 hover:border-[#5865F2] text-[11.5px] font-bold transition-colors"
                >
                  <DiscordLogoIcon size={13} />
                  <span>Join Discord</span>
                </a>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                {socialItems.map((soc) => (
                  <a
                    key={soc.label}
                    href={soc.href}
                    title={soc.label}
                    aria-label={soc.label}
                    target="_blank"
                    rel="noreferrer"
                    className={`w-9 h-9 rounded-[12px_5px_12px_5px] border shadow-2xs flex items-center justify-center transition-all duration-200 hover:-translate-y-0.5 ${
                      soc.label === "Discord"
                        ? "bg-[#EEF2FF] border-indigo-200 text-[#5865F2] hover:bg-[#5865F2] hover:text-white hover:border-[#5865F2]"
                        : "bg-[#FAFBFD] border-slate-200/90 text-slate-600 hover:bg-[#0B0F19] hover:text-white hover:border-slate-800"
                    }`}
                  >
                    {soc.icon}
                  </a>
                ))}
              </div>
            </div>
          </div>

          {/* Balanced 3-Column Navigation Matrix */}
          <div className="lg:col-span-7 grid grid-cols-2 sm:grid-cols-3 gap-8">
            {footerCols.map((col) => (
              <div key={col.title} className="flex flex-col gap-4">
                <h3 className="text-[10.5px] font-bold uppercase tracking-[0.2em] text-slate-900 leading-none mb-0.5">
                  {col.title}
                </h3>
                <ul className="flex flex-col gap-3">
                  {col.links.map((link) => (
                    <li key={link.label}>
                      {link.external ? (
                        <a
                          href={link.href}
                          target="_blank"
                          rel="noreferrer"
                          className="text-[13.5px] font-medium text-slate-600 hover:text-slate-950 hover:translate-x-0.5 inline-flex items-center gap-1.5 transition-all duration-150 group"
                        >
                          <span>{link.label}</span>
                          <ArrowUpRight
                            size={12}
                            className="opacity-0 group-hover:opacity-75 transition-opacity"
                          />
                        </a>
                      ) : (
                        <Link
                          to={link.href}
                          onClick={(e) => handleLinkClick(e, link)}
                          className="text-[13.5px] font-medium text-slate-600 hover:text-slate-950 hover:translate-x-0.5 inline-flex items-center gap-1.5 transition-all duration-150 group"
                        >
                          <span>{link.label}</span>
                          <ArrowUpRight
                            size={12}
                            className="opacity-0 group-hover:opacity-75 transition-opacity"
                          />
                        </Link>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        </div>

        {/* Complete Legal & Regulatory Disclosures */}
        <div className="pt-8 space-y-2.5 text-[11px] text-slate-500 leading-relaxed">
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
          <div className="flex items-center gap-5">
            <Link to="/privacy-policy" className="hover:text-slate-900 transition-colors">Privacy</Link>
            <Link to="/terms-of-service" className="hover:text-slate-900 transition-colors">Terms</Link>
            <Link to="/risk-disclosure" className="hover:text-slate-900 transition-colors">Risk Notice</Link>
            <Link to="/delete-account" className="hover:text-slate-900 transition-colors">Delete Account</Link>
            <button
              type="button"
              onClick={scrollToTop}
              className="inline-flex items-center gap-1 font-semibold text-slate-700 hover:text-slate-950 transition-colors cursor-pointer"
            >
              <span>Top</span>
              <ArrowUp size={12} />
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}

export default PublicFooter;
