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
  Copy,
  Check,
  ShieldCheck,
} from "lucide-react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { toast } from "sonner";
import { PublicFAQ } from "@/components/PublicFAQ";
import { supabase } from "@/lib/supabase";
import { DiscordLogoIcon } from "@/components/icons/DiscordLogoIcon";
import { useTradifiveDiscordUrl } from "@/lib/communityLinks";

const EASE: [number, number, number, number] = [0.22, 1, 0.36, 1];

const CATEGORIES = [
  "Support",
  "Partnership",
  "Business & Media",
  "Billing",
  "Technical Issue",
  "General Enquiry",
] as const;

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
  const [category, setCategory] = useState<string>("Support");
  const [message, setMessage] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null);

  useEffect(() => {
    document.documentElement.classList.remove("dark");
    document.body.style.backgroundColor = "#ffffff";
    document.body.style.color = "#0F172A";
  }, []);

  const handleCopyEmail = (addr: string) => {
    navigator.clipboard?.writeText(addr).catch(() => {});
    setCopiedEmail(addr);
    toast.success(`Copied ${addr}`);
    setTimeout(() => setCopiedEmail(null), 2000);
  };

  const routeToForm = (cat: string) => {
    setCategory(cat);
    const el = document.getElementById("contact-form");
    el?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handleFormSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = name.trim();
    const cleanEmail = email.trim().toLowerCase();
    const cleanSubject = subject.trim();
    const cleanMessage = message.trim();

    if (!cleanName || !cleanEmail || !cleanSubject || !category || !cleanMessage) {
      toast.error("Please fill out all required fields.");
      return;
    }

    setIsSubmitting(true);
    try {
      const formattedFeedback = `[Category: ${category}] ${cleanSubject}\n\n${cleanMessage}`;
      const { error: waitlistErr } = await supabase.from("waitlist").insert({
        name: cleanName,
        email: cleanEmail,
        feedback: formattedFeedback,
        status: "contact_enquiry",
      });
      if (waitlistErr) throw waitlistErr;

      // Also create a support ticket if user is signed in
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (session?.user?.id) {
          await supabase.from("support_tickets").insert({
            user_id: session.user.id,
            subject: `[${category}] ${cleanSubject}`,
            description: cleanMessage,
            priority: category === "Billing" || category === "Technical Issue" ? "high" : "normal",
            status: "open",
          });
        }
      } catch {
        // Optional authenticated support ticket mirror
      }

      setSent(true);
      toast.success("Message sent successfully! We will get back to you within 24 hours.");
      setName("");
      setEmail("");
      setSubject("");
      setMessage("");
      setTimeout(() => setSent(false), 5000);
    } catch (err: any) {
      console.error("Contact submission error:", err);
      toast.error(err?.message || "Could not send message. Please email support@tradifive.in.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const contactCards = [
    {
      num: "01",
      tag: "Priority Desk",
      title: "Support",
      categoryTarget: "Support",
      icon: Headset,
      desc: "Need help with broker sync, Risk Guard rules, or workspace access?",
      email: "support@tradifive.in",
      smallText: "Reply within 24 hours",
      dark: true,
      cardClass:
        "bg-[#0B0F19] text-white border-slate-800 shadow-[0_24px_54px_-18px_rgba(11,15,25,0.45)]",
      topLineClass: "via-blue-400/60",
      iconBoxClass: "bg-blue-500/15 border-blue-400/30 text-blue-300",
      tagClass: "text-blue-300/90",
      emailClass: "text-blue-300 hover:text-white",
      dividerClass: "border-white/10",
      mutedClass: "text-slate-300",
      metaClass: "text-slate-400",
    },
    {
      num: "02",
      tag: "Desk & Prop",
      title: "Partnerships",
      categoryTarget: "Partnership",
      icon: Handshake,
      desc: "Interested in trading desk, prop firm, or creator collaborations?",
      email: "partnerships@tradifive.in",
      smallText: "Desk & Creator inquiries",
      dark: false,
      cardClass:
        "bg-gradient-to-br from-[#ECFDF5] via-[#F7FCFA] to-[#FFFFFF] border-emerald-200/85 text-slate-900 shadow-[0_14px_34px_-18px_rgba(5,150,105,0.14)] hover:border-emerald-300",
      topLineClass: "via-emerald-400/55",
      iconBoxClass: "bg-white border-emerald-200 text-emerald-600 shadow-2xs",
      tagClass: "text-emerald-700",
      emailClass: "text-emerald-700 hover:text-emerald-900",
      dividerClass: "border-emerald-200/60",
      mutedClass: "text-slate-600",
      metaClass: "text-slate-500",
    },
    {
      num: "03",
      tag: "Brand & Press",
      title: "Business & Media",
      categoryTarget: "Business & Media",
      icon: Briefcase,
      desc: "Press kits, institutional desk queries, and ecosystem inquiries.",
      email: "business@tradifive.in",
      smallText: "Press & Brand desk",
      dark: false,
      cardClass:
        "bg-gradient-to-br from-[#FEF9E7] via-[#FFFCF5] to-[#FFFFFF] border-[#D4AF37]/35 text-slate-900 shadow-[0_14px_34px_-18px_rgba(180,130,20,0.14)] hover:border-[#D4AF37]/60",
      topLineClass: "via-[#D4AF37]/65",
      iconBoxClass: "bg-white border-[#D4AF37]/35 text-[#9A710B] shadow-2xs",
      tagClass: "text-[#8A6408]",
      emailClass: "text-[#8A6408] hover:text-slate-950",
      dividerClass: "border-[#D4AF37]/25",
      mutedClass: "text-slate-600",
      metaClass: "text-slate-500",
    },
    {
      num: "04",
      tag: "Direct Inbox",
      title: "General Enquiries",
      categoryTarget: "General Enquiry",
      icon: MessageSquare,
      desc: "Questions about accounts, privacy, or features? Reach out anytime.",
      email: "hello@tradifive.in",
      smallText: "Direct inbox",
      dark: false,
      cardClass:
        "bg-gradient-to-br from-[#EFF6FF] via-[#F7FAFF] to-[#FFFFFF] border-blue-200/85 text-slate-900 shadow-[0_14px_34px_-18px_rgba(37,99,235,0.14)] hover:border-blue-300",
      topLineClass: "via-blue-400/55",
      iconBoxClass: "bg-white border-blue-200 text-[#2563EB] shadow-2xs",
      tagClass: "text-[#2563EB]",
      emailClass: "text-[#2563EB] hover:text-blue-800",
      dividerClass: "border-blue-200/60",
      mutedClass: "text-slate-600",
      metaClass: "text-slate-500",
    },
  ];

  const discordUrl = useTradifiveDiscordUrl();

  const socialLinks = [
    { name: "Discord", handle: "Trader Community", url: discordUrl, icon: <DiscordLogoIcon size={17} /> },
    { name: "Instagram", handle: "@tradifive", url: "https://instagram.com/tradifive", icon: SOCIAL_ICONS.instagram },
    { name: "Telegram", handle: "Announcements", url: "https://t.me/tradifive", icon: SOCIAL_ICONS.telegram },
    { name: "X (Twitter)", handle: "@tradifive", url: "https://twitter.com/tradifive", icon: SOCIAL_ICONS.x },
    { name: "LinkedIn", handle: "TradiFive", url: "https://linkedin.com/company/tradifive", icon: SOCIAL_ICONS.linkedin },
    { name: "YouTube", handle: "Walkthroughs", url: "https://youtube.com/@tradifive", icon: SOCIAL_ICONS.youtube },
  ];

  const trustBadges = [
    {
      num: "01",
      icon: Lock,
      cardBg: "bg-gradient-to-br from-[#EFF6FF] via-[#F8FBFF] to-white border-blue-200/75",
      iconBg: "bg-white border-blue-200 text-[#2563EB]",
      title: "Secure Platform",
      desc: "Encrypted communication & workspace tokens.",
    },
    {
      num: "02",
      icon: Zap,
      cardBg: "bg-gradient-to-br from-[#ECFDF5] via-[#F7FCFA] to-white border-emerald-200/75",
      iconBg: "bg-white border-emerald-200 text-emerald-600",
      title: "Direct Replies",
      desc: "Real support answers from our team.",
    },
    {
      num: "03",
      icon: Globe,
      cardBg: "bg-gradient-to-br from-[#FEF9E7] via-[#FFFCF5] to-white border-[#D4AF37]/30",
      iconBg: "bg-white border-[#D4AF37]/35 text-[#9A710B]",
      title: "Global Access",
      desc: "Serving active traders across regions.",
    },
    {
      num: "04",
      icon: Shield,
      cardBg: "bg-[#0B0F19] border-slate-800 text-white shadow-[0_18px_40px_-16px_rgba(11,15,25,0.45)]",
      iconBg: "bg-white/10 border-white/15 text-blue-300",
      title: "Privacy First",
      desc: "Zero fund custody. Your data stays private.",
      dark: true,
    },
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
            className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 w-[680px] h-[280px] rounded-full opacity-60"
            style={{
              background:
                "radial-gradient(60% 70% at 50% 45%, rgba(219, 234, 254, 0.78) 0%, rgba(255, 255, 255, 0) 100%)",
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

        {/* SCULPTED CONTRAST DEPARTMENT CARDS */}
        <section className="px-4 sm:px-7 pb-16">
          <div className="max-w-[1160px] mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {contactCards.map((card, idx) => {
              const Icon = card.icon;
              const isCopied = copiedEmail === card.email;
              return (
                <motion.div
                  key={card.title}
                  initial={{ opacity: 0, y: 14 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.4, delay: idx * 0.05, ease: EASE }}
                  className={`relative overflow-hidden rounded-[24px_12px_24px_12px] border p-6 flex flex-col justify-between gap-5 hover:-translate-y-1 transition-all duration-300 ${card.cardClass}`}
                >
                  {card.dark && (
                    <div
                      aria-hidden="true"
                      className="pointer-events-none absolute -top-14 right-0 w-44 h-36 rounded-full bg-blue-600/20 blur-2xl"
                    />
                  )}
                  <div
                    aria-hidden="true"
                    className={`pointer-events-none absolute inset-x-6 top-0 h-px bg-gradient-to-r from-transparent ${card.topLineClass} to-transparent`}
                  />

                  <div className="relative z-10">
                    <div className="flex items-center justify-between mb-4">
                      <div
                        className={`w-10 h-10 rounded-[13px_5px_13px_5px] border flex items-center justify-center ${card.iconBoxClass}`}
                      >
                        <Icon size={18} />
                      </div>
                      <span className={`text-[10.5px] font-mono font-bold uppercase tracking-[0.12em] ${card.tagClass}`}>
                        {card.num} · {card.tag}
                      </span>
                    </div>

                    <h3
                      className={`text-[17px] font-bold mb-1.5 ${
                        card.dark ? "text-white" : "text-slate-950"
                      }`}
                    >
                      {card.title}
                    </h3>
                    <p className={`text-[13px] leading-relaxed ${card.mutedClass}`}>
                      {card.desc}
                    </p>
                  </div>

                  <div className={`relative z-10 pt-3.5 border-t flex flex-col gap-2.5 ${card.dividerClass}`}>
                    <div className="flex items-center justify-between gap-2">
                      <a
                        href={`mailto:${card.email}`}
                        className={`text-[12.5px] font-semibold truncate transition-colors ${card.emailClass}`}
                      >
                        {card.email}
                      </a>
                      <button
                        type="button"
                        onClick={() => handleCopyEmail(card.email)}
                        title={`Copy ${card.email}`}
                        className={`w-7 h-7 rounded-lg flex items-center justify-center border shrink-0 transition-colors cursor-pointer ${
                          card.dark
                            ? "bg-white/10 border-white/15 text-slate-200 hover:bg-white/20"
                            : "bg-white border-slate-200/80 text-slate-600 hover:text-slate-950 hover:border-slate-300"
                        }`}
                      >
                        {isCopied ? <Check size={12} /> : <Copy size={12} />}
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <span className={`text-[11px] font-medium ${card.metaClass}`}>
                        {card.smallText}
                      </span>
                      <button
                        type="button"
                        onClick={() => routeToForm(card.categoryTarget)}
                        className={`inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[11px] font-semibold transition-all cursor-pointer ${
                          card.dark
                            ? "bg-white text-slate-950 hover:bg-blue-50"
                            : "tactile-black-pill text-white"
                        }`}
                      >
                        <span>Route</span>
                        <ArrowRight size={10.5} />
                      </button>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        </section>

        <GoldSep />

        {/* TWO-COLUMN ARCHITECTURAL INQUIRY STUDIO */}
        <section id="contact-form" className="px-4 sm:px-7 py-16 scroll-mt-24">
          <div className="max-w-[1160px] mx-auto grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
            {/* Left: Precision Inquiry Studio */}
            <div className="lg:col-span-7 relative overflow-hidden rounded-[28px] bg-gradient-to-b from-[#F5F8FD] via-[#FAFBFD] to-white border border-slate-200/90 p-6 sm:p-9 shadow-[0_22px_50px_-24px_rgba(15,23,42,0.12)] flex flex-col justify-between">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-10 top-0 h-[1.5px] bg-gradient-to-r from-transparent via-blue-400/45 to-transparent"
              />

              <div>
                <div className="flex flex-wrap items-center justify-between gap-3 mb-5 pb-4 border-b border-slate-200/80">
                  <div>
                    <h2
                      style={{ fontFamily: "'Manrope', 'Plus Jakarta Sans', sans-serif" }}
                      className="text-[24px] font-bold tracking-tight text-slate-950"
                    >
                      Send us a message
                    </h2>
                    <p className="text-[13px] text-slate-500 mt-0.5">
                      Pick a topic below and our support desk will reply cleanly.
                    </p>
                  </div>
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-50 border border-emerald-200/80 text-[11px] font-semibold text-emerald-700">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
                    Desk Active
                  </span>
                </div>

                {/* Quick Topic Selector Chips */}
                <div className="mb-5">
                  <div className="text-[10.5px] font-bold uppercase tracking-[0.14em] text-slate-400 mb-2">
                    Quick Route Topic
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {CATEGORIES.map((item) => {
                      const active = category === item;
                      return (
                        <button
                          key={item}
                          type="button"
                          onClick={() => setCategory(item)}
                          className={`px-3 py-1.5 rounded-full text-[11.5px] font-semibold transition-all cursor-pointer ${
                            active
                              ? "tactile-black-pill text-white"
                              : "bg-white border border-slate-200 text-slate-600 hover:border-slate-300 hover:text-slate-950"
                          }`}
                        >
                          {item}
                        </button>
                      );
                    })}
                  </div>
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
                        className="w-full rounded-xl bg-white border border-slate-200/90 px-4 py-3 text-[14px] text-slate-900 placeholder:text-slate-400 shadow-2xs focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-500/10 transition-all"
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
                        className="w-full rounded-xl bg-white border border-slate-200/90 px-4 py-3 text-[14px] text-slate-900 placeholder:text-slate-400 shadow-2xs focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-500/10 transition-all"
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
                        className="w-full rounded-xl bg-white border border-slate-200/90 px-4 py-3 text-[14px] text-slate-900 placeholder:text-slate-400 shadow-2xs focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-500/10 transition-all"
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
                        className="w-full rounded-xl bg-white border border-slate-200/90 px-4 py-3 text-[14px] text-slate-900 shadow-2xs focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-500/10 cursor-pointer transition-all"
                      >
                        {CATEGORIES.map((item) => (
                          <option key={item} value={item}>
                            {item}
                          </option>
                        ))}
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
                      className="w-full rounded-xl bg-white border border-slate-200/90 px-4 py-3 text-[14px] text-slate-900 placeholder:text-slate-400 shadow-2xs focus:outline-none focus:border-[#2563EB] focus:ring-2 focus:ring-blue-500/10 transition-all"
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

            {/* Right: Flagship Obsidian Connect & Social Channels Card */}
            <div className="lg:col-span-5 relative overflow-hidden rounded-[28px] bg-[#0B0F19] border border-slate-800 text-white p-6 sm:p-9 shadow-[0_28px_64px_-20px_rgba(11,15,25,0.55)] flex flex-col justify-between gap-6">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-64 h-44 rounded-full bg-blue-600/20 blur-3xl"
              />
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-x-10 top-0 h-px bg-gradient-to-r from-transparent via-blue-400/55 to-transparent"
              />

              <div className="relative z-10">
                <span className="inline-flex items-center px-3 py-1 rounded-full bg-blue-500/15 border border-blue-400/30 text-[10.5px] font-mono font-bold uppercase tracking-[0.14em] text-blue-300 mb-3">
                  Official Network
                </span>
                <h2
                  style={{ fontFamily: "'Manrope', 'Plus Jakarta Sans', sans-serif" }}
                  className="text-[24px] font-bold tracking-tight text-white mb-2"
                >
                  Connect with us
                </h2>
                <p className="text-[13.5px] text-slate-300 leading-relaxed mb-6">
                  Follow TradiFive product releases, walkthroughs, and announcements across verified channels.
                </p>

                <div className="space-y-2.5">
                  {socialLinks.map((soc) => (
                    <a
                      key={soc.name}
                      href={soc.url}
                      target="_blank"
                      rel="noreferrer"
                      className="flex items-center justify-between px-4 py-3 rounded-[18px_8px_18px_8px] bg-white/[0.06] border border-white/10 hover:bg-white/[0.11] hover:border-blue-400/45 hover:-translate-y-0.5 text-white transition-all group"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-9 h-9 rounded-[12px_5px_12px_5px] bg-white/10 border border-white/15 flex items-center justify-center text-slate-200 group-hover:text-blue-300 group-hover:border-blue-400/40 transition-colors shrink-0">
                          {soc.icon}
                        </div>
                        <div className="min-w-0">
                          <div className="text-[13.5px] font-semibold text-white leading-tight">
                            {soc.name}
                          </div>
                          <div className="text-[11px] text-slate-400 font-mono truncate">
                            {soc.handle}
                          </div>
                        </div>
                      </div>
                      <ArrowRight
                        size={14}
                        className="text-slate-400 group-hover:text-blue-300 group-hover:translate-x-0.5 transition-all shrink-0"
                      />
                    </a>
                  ))}
                </div>
              </div>

              {/* Zero-Custody Assurance Strip */}
              <div className="relative z-10 rounded-2xl bg-emerald-500/[0.08] border border-emerald-400/25 px-4 py-3.5 flex items-start gap-2.5 text-[12px] text-slate-300 leading-relaxed">
                <ShieldCheck size={16} className="text-emerald-400 shrink-0 mt-0.5" />
                <div>
                  <strong className="text-white">Never share broker passwords:</strong> Official TradiFive support will never ask for brokerage credentials or fund transfers.
                </div>
              </div>
            </div>
          </div>
        </section>

        <GoldSep />

        <PublicFAQ lightMode />

        <GoldSep />

        {/* CONSISTENT SCULPTED CONTRAST TRUST ROW */}
        <section className="px-4 sm:px-7 py-16 pb-20">
          <div className="max-w-[1160px] mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {trustBadges.map((b) => {
              const Icon = b.icon;
              return (
                <div
                  key={b.title}
                  className={`rounded-[24px_12px_24px_12px] border p-5 sm:p-6 transition-all hover:-translate-y-0.5 ${b.cardBg}`}
                >
                  <div className="flex items-center justify-between mb-3.5">
                    <div
                      className={`w-10 h-10 rounded-[13px_5px_13px_5px] border flex items-center justify-center ${b.iconBg}`}
                    >
                      <Icon size={17} />
                    </div>
                    <span
                      className={`text-[10.5px] font-mono font-bold ${
                        b.dark ? "text-blue-300" : "text-slate-400"
                      }`}
                    >
                      {b.num}
                    </span>
                  </div>
                  <h4
                    className={`text-[15px] font-bold mb-1 ${
                      b.dark ? "text-white" : "text-slate-950"
                    }`}
                  >
                    {b.title}
                  </h4>
                  <p
                    className={`text-[12.5px] leading-relaxed ${
                      b.dark ? "text-slate-300" : "text-slate-600"
                    }`}
                  >
                    {b.desc}
                  </p>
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
