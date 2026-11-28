import React, { useEffect, useState } from "react";
import PublicNavbar from "@/components/PublicNavbar";
import PublicFooter from "@/components/PublicFooter";
import {
  Headset,
  Handshake,
  Briefcase,
  MessageSquare,
  Lock,
  Zap,
  Globe,
  Shield,
  ArrowRight,
  CheckCircle2,
  Send,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { PublicFAQ } from "@/components/PublicFAQ";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const SOCIAL_ICONS = {
  instagram: (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="2" width="20" height="20" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" y1="6.5" x2="17.51" y2="6.5" />
    </svg>
  ),
  telegram: (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <line x1="22" y1="2" x2="11" y2="13" />
      <polygon points="22 2 15 22 11 13 2 9 22 2" />
    </svg>
  ),
  x: (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M4 4l11.733 16h4.267l-11.733 -16z" />
      <path d="M4 20l6.768 -6.768m2.46 -2.46l6.772 -6.772" />
    </svg>
  ),
  linkedin: (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M16 8a6 6 0 0 1 6 6v7h-4v-7a2 2 0 0 0-2-2 2 2 0 0 0-2 2v7h-4v-7a6 6 0 0 1 6-6z" />
      <rect x="2" y="9" width="4" height="12" />
      <circle cx="4" cy="4" r="2" />
    </svg>
  ),
  youtube: (
    <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22.54 6.42a2.78 2.78 0 0 0-1.94-2C18.88 4 12 4 12 4s-6.88 0-8.6.46a2.78 2.78 0 0 0-1.94 2A29 29 0 0 0 1 11.75a29 29 0 0 0 .46 5.33A2.78 2.78 0 0 0 3.4 19c1.72.46 8.6.46 8.6.46s6.88 0 8.6-.46a2.78 2.78 0 0 0 1.94-2 29 29 0 0 0 .46-5.25 29 29 0 0 0-.46-5.33z" />
      <polygon points="9.75 15.02 15.5 11.75 9.75 8.48 9.75 15.02" />
    </svg>
  ),
};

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

export default function ContactPublic() {
  const navigate = useNavigate();
  const handleStart = () => navigate("/login", { state: { mode: "signup" } });
  const handleSignIn = () => navigate("/login", { state: { mode: "login" } });

  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [subject, setSubject] = useState("");
  const [category, setCategory] = useState("");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sent, setSent] = useState(false);

  useEffect(() => {
    document.documentElement.classList.remove("dark");
    document.body.style.backgroundColor = "#ffffff";
    document.body.style.color = "#0F172A";
  }, []);

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !subject || !category || !message) {
      toast.error("Please fill out all required fields.");
      return;
    }

    setIsSubmitting(true);
    setTimeout(() => {
      setIsSubmitting(false);
      setSent(true);
      toast.success("Message sent successfully! We will get back to you shortly.");
      setName("");
      setEmail("");
      setSubject("");
      setCategory("");
      setMessage("");
      setTimeout(() => setSent(false), 4500);
    }, 900);
  };

  const contactCards = [
    {
      num: "01",
      title: "Support",
      icon: Headset,
      desc: "Need help with broker sync, Risk Guard rules, or workspace access?",
      email: "support@tradifive.in",
      smallText: "Reply within 24 hours",
      badgeStyle: "bg-blue-50 border-blue-200/80 text-[#2563EB]",
    },
    {
      num: "02",
      title: "Partnerships",
      icon: Handshake,
      desc: "Interested in trading desk, prop firm, or creator collaborations?",
      email: "partnerships@tradifive.in",
      smallText: "Desk & Creator inquiries",
      badgeStyle: "bg-emerald-50 border-emerald-200/80 text-emerald-600",
    },
    {
      num: "03",
      title: "Business & Media",
      icon: Briefcase,
      desc: "Press kits, institutional desk queries, and ecosystem inquiries.",
      email: "business@tradifive.in",
      smallText: "Press & Brand desk",
      badgeStyle: "bg-amber-50 border-amber-200/80 text-amber-600",
    },
    {
      num: "04",
      title: "General Enquiries",
      icon: MessageSquare,
      desc: "Questions about accounts, privacy, or features? Reach out anytime.",
      email: "hello@tradifive.in",
      smallText: "Direct inbox",
      badgeStyle: "bg-slate-100 border-slate-200 text-slate-800",
    },
  ];

  const socialLinks = [
    { name: "Instagram", handle: "@tradifive", url: "https://instagram.com/tradifive", icon: SOCIAL_ICONS.instagram },
    { name: "Telegram", handle: "Announcements", url: "https://t.me/tradifive", icon: SOCIAL_ICONS.telegram },
    { name: "X (Twitter)", handle: "@tradifive", url: "https://twitter.com/tradifive", icon: SOCIAL_ICONS.x },
    { name: "LinkedIn", handle: "TradiFive", url: "https://linkedin.com/company/tradifive", icon: SOCIAL_ICONS.linkedin },
    { name: "YouTube", handle: "Walkthroughs", url: "https://youtube.com/@tradifive", icon: SOCIAL_ICONS.youtube },
  ];

  const trustBadges = [
    { num: "01", icon: Lock, color: "text-[#2563EB]", bg: "bg-blue-50 border-blue-200/80", title: "Secure Platform", desc: "Encrypted communication & workspace tokens." },
    { num: "02", icon: Zap, color: "text-emerald-600", bg: "bg-emerald-50 border-emerald-200/80", title: "Direct Replies", desc: "Real support answers from our team." },
    { num: "03", icon: Globe, color: "text-amber-600", bg: "bg-amber-50 border-amber-200/80", title: "Global Access", desc: "Serving active traders across regions." },
    { num: "04", icon: Shield, color: "text-slate-800", bg: "bg-slate-100 border-slate-200", title: "Privacy First", desc: "Zero fund custody. Your data stays private." },
  ];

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
        <section className="pt-28 sm:pt-36 pb-14 px-4 sm:px-7 text-center relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 w-[680px] h-[280px] rounded-full opacity-55"
            style={{
              background:
                "radial-gradient(60% 70% at 50% 45%, rgba(239, 246, 255, 0.95) 0%, rgba(255, 255, 255, 0) 100%)",
            }}
          />

          <div className="max-w-[720px] mx-auto relative z-10">
            <span className="tactile-black-pill inline-flex items-center justify-center rounded-full px-4 py-1.5 text-[12px] font-semibold tracking-[-0.01em] text-white mb-5">
              Contact &amp; Support
            </span>
            <h1
              style={{ fontFamily: "'Manrope', 'Plus Jakarta Sans', sans-serif" }}
              className="text-[36px] sm:text-[54px] tracking-[-0.036em] leading-[1.06] text-slate-950 mb-4"
            >
              <span className="font-bold">Get in </span>
              <span className="font-normal text-slate-400">touch.</span>
            </h1>
            <p className="text-[15.5px] sm:text-[17px] font-normal text-slate-600 leading-relaxed max-w-[540px] mx-auto">
              Questions about TradiFive workspaces, technical support, partnerships, or billing? Reach our team directly.
            </p>
          </div>
        </section>

        {/* SCULPTED DEPARTMENT CARDS */}
        <section className="px-4 sm:px-7 pb-16">
          <div className="max-w-[1160px] mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {contactCards.map((card, idx) => {
              const Icon = card.icon;
              return (
                <motion.div
                  key={card.title}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: idx * 0.05, ease: EASE }}
                  className="rounded-[24px_12px_24px_12px] bg-[#FAFAFC] border border-slate-200/90 p-6 flex flex-col justify-between gap-4 hover:bg-white hover:border-blue-300/70 hover:-translate-y-0.5 transition-all shadow-[0_12px_30px_-18px_rgba(15,23,42,0.08)]"
                >
                  <div>
                    <div className="flex items-center justify-between mb-4">
                      <div
                        className={`w-10 h-10 rounded-[13px_5px_13px_5px] border flex items-center justify-center ${card.badgeStyle}`}
                      >
                        <Icon size={18} />
                      </div>
                      <span className="text-[10.5px] font-mono font-bold text-slate-400">
                        {card.num}
                      </span>
                    </div>
                    <h3 className="text-[16px] font-bold text-slate-950 mb-1.5">
                      {card.title}
                    </h3>
                    <p className="text-[13px] text-slate-600 leading-relaxed">
                      {card.desc}
                    </p>
                  </div>

                  <div className="pt-3 border-t border-slate-200/70 flex flex-col items-start gap-1">
                    <a
                      href={`mailto:${card.email}`}
                      className="text-[13px] font-semibold text-[#2563EB] hover:text-blue-700 hover:underline transition-colors"
                    >
                      {card.email}
                    </a>
                    <span className="text-[11px] text-slate-400 font-medium">
                      {card.smallText}
                    </span>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </section>

        <GoldSep />

        {/* TWO-COLUMN ARCHITECTURAL INQUIRY STUDIO */}
        <section className="px-4 sm:px-7 py-16">
          <div className="max-w-[1160px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
            {/* Left: Form Studio Card */}
            <div className="lg:col-span-7 rounded-[28px] bg-white border border-slate-200/90 p-6 sm:p-9 shadow-[0_20px_50px_-24px_rgba(15,23,42,0.1)] flex flex-col justify-between">
              <div>
                <div className="flex flex-wrap items-center justify-between gap-3 mb-6 pb-4 border-b border-slate-100">
                  <div>
                    <h2
                      style={{ fontFamily: "'Manrope', 'Plus Jakarta Sans', sans-serif" }}
                      className="text-[24px] font-bold tracking-tight text-slate-950"
                    >
                      Send us a message
                    </h2>
                    <p className="text-[13px] text-slate-500 mt-0.5">
                      Fill in your details and our support team will reply shortly.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-[11px] font-semibold text-emerald-700">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Desk Active
                  </span>
                </div>

                <form onSubmit={handleFormSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500 mb-1.5">
                        Full Name
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="Your full name"
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="w-full rounded-xl bg-[#F8FAFC] border border-slate-200 px-4 py-3 text-[14px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#2563EB] transition-colors"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500 mb-1.5">
                        Email Address
                      </label>
                      <input
                        type="email"
                        required
                        placeholder="you@domain.com"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full rounded-xl bg-[#F8FAFC] border border-slate-200 px-4 py-3 text-[14px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#2563EB] transition-colors"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500 mb-1.5">
                        Subject
                      </label>
                      <input
                        type="text"
                        required
                        placeholder="How can we help?"
                        value={subject}
                        onChange={(e) => setSubject(e.target.value)}
                        className="w-full rounded-xl bg-[#F8FAFC] border border-slate-200 px-4 py-3 text-[14px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#2563EB] transition-colors"
                      />
                    </div>
                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500 mb-1.5">
                        Category
                      </label>
                      <select
                        required
                        value={category}
                        onChange={(e) => setCategory(e.target.value)}
                        className="w-full rounded-xl bg-[#F8FAFC] border border-slate-200 px-4 py-3 text-[14px] text-slate-900 focus:outline-none focus:bg-white focus:border-[#2563EB] cursor-pointer transition-colors"
                      >
                        <option value="" disabled>
                          Select a category
                        </option>
                        <option value="Support">Support</option>
                        <option value="Partnership">Partnership</option>
                        <option value="Billing">Billing</option>
                        <option value="Technical Issue">Technical Issue</option>
                        <option value="General Enquiry">General Enquiry</option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-bold uppercase tracking-[0.14em] text-slate-500 mb-1.5">
                      Message
                    </label>
                    <textarea
                      required
                      rows={5}
                      placeholder="Share your question or workspace details..."
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      className="w-full rounded-xl bg-[#F8FAFC] border border-slate-200 px-4 py-3 text-[14px] text-slate-900 placeholder:text-slate-400 focus:outline-none focus:bg-white focus:border-[#2563EB] transition-colors"
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={isSubmitting}
                    className="tactile-blue-pill w-full h-12 rounded-full text-[14px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-70"
                  >
                    {sent ? (
                      <>
                        <CheckCircle2 size={16} />
                        <span>Message Sent</span>
                      </>
                    ) : (
                      <>
                        <Send size={14} />
                        <span>{isSubmitting ? "Sending..." : "Send Message"}</span>
                      </>
                    )}
                  </button>
                </form>
              </div>
            </div>

            {/* Right: Sculpted Connect & Social Channels Card */}
            <div className="lg:col-span-5 rounded-[28px] bg-[#FAFAFC] border border-slate-200/90 p-6 sm:p-9 shadow-[0_20px_50px_-24px_rgba(15,23,42,0.08)] flex flex-col justify-between gap-6">
              <div>
                <h2
                  style={{ fontFamily: "'Manrope', 'Plus Jakarta Sans', sans-serif" }}
                  className="text-[24px] font-bold tracking-tight text-slate-950 mb-2"
                >
                  Connect with us
                </h2>
                <p className="text-[13.5px] text-slate-600 leading-relaxed mb-6">
                  Follow TradiFive product releases, tutorials, and official announcements across channels.
                </p>

                <div className="space-y-3">
                  {socialLinks.map((soc) => (
                    <a
                      key={soc.name}
                      href={soc.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between px-4 py-3 rounded-2xl bg-white border border-slate-200/90 hover:border-blue-300/80 hover:-translate-y-0.5 text-slate-800 transition-all shadow-2xs group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-[12px_5px_12px_5px] bg-slate-50 border border-slate-200/90 flex items-center justify-center text-slate-600 group-hover:text-[#2563EB] group-hover:bg-blue-50 transition-colors shrink-0">
                          {soc.icon}
                        </div>
                        <div className="min-w-0">
                          <div className="text-[13.5px] font-semibold text-slate-950 leading-tight">
                            {soc.name}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono truncate">
                            {soc.handle}
                          </div>
                        </div>
                      </div>
                      <ArrowRight size={14} className="text-slate-400 group-hover:text-[#2563EB] transition-colors shrink-0" />
                    </a>
                  ))}
                </div>
              </div>

              {/* Clean Zero-Custody Assurance Note */}
              <div className="rounded-2xl bg-white border border-slate-200/80 px-4 py-3.5 text-[12px] text-slate-600 leading-relaxed">
                <strong className="text-slate-900">Never share broker passwords:</strong> Official TradiFive support will never ask for your brokerage password or fund transfers.
              </div>
            </div>
          </div>
        </section>

        <GoldSep />

        <PublicFAQ lightMode />

        <GoldSep />

        {/* CONSISTENT SCULPTED TRUST ROW */}
        <section className="px-4 sm:px-7 py-16 pb-20">
          <div className="max-w-[1160px] mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {trustBadges.map((b) => {
              const Icon = b.icon;
              return (
                <div
                  key={b.title}
                  className="rounded-[24px_12px_24px_12px] bg-[#FAFAFC] border border-slate-200/90 p-5 sm:p-6 shadow-[0_10px_28px_-18px_rgba(15,23,42,0.08)]"
                >
                  <div className="flex items-center justify-between mb-3.5">
                    <div
                      className={`w-10 h-10 rounded-[13px_5px_13px_5px] border flex items-center justify-center ${b.bg} ${b.color}`}
                    >
                      <Icon size={17} />
                    </div>
                    <span className="text-[10.5px] font-mono font-bold text-slate-400">
                      {b.num}
                    </span>
                  </div>
                  <h4 className="text-[14.5px] font-bold text-slate-950 mb-1">
                    {b.title}
                  </h4>
                  <p className="text-[12.5px] text-slate-600 leading-relaxed">{b.desc}</p>
                </div>
              );
            })}
          </div>
        </section>
      </main>

      <PublicFooter lightMode />
    </div>
  );
}
