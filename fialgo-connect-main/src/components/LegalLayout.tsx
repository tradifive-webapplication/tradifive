import React, { useEffect } from "react";
import { Link, useNavigate } from "react-router-dom";
import {
  Shield,
  FileText,
  RotateCcw,
  AlertTriangle,
  Cookie,
  Fingerprint,
  Trash2,
  ChevronRight,
  Mail,
  HelpCircle,
} from "lucide-react";
import { motion } from "framer-motion";
import PublicNavbar from "./PublicNavbar";
import PublicFooter from "./PublicFooter";
import { GoldSep } from "./PublicChrome";

export type LegalTabId =
  | "privacy"
  | "terms"
  | "refund"
  | "risk"
  | "cookie"
  | "aml-kyc"
  | "delete";

interface LegalLayoutProps {
  activeTab: LegalTabId;
  title: string;
  lastUpdated: string;
  children: React.ReactNode;
}

const LEGAL_PAGES = [
  { id: "privacy", label: "Privacy Policy", path: "/privacy-policy", icon: Shield, index: "01" },
  { id: "terms", label: "Terms of Service", path: "/terms-of-service", icon: FileText, index: "02" },
  { id: "risk", label: "Risk Disclosure", path: "/risk-disclosure", icon: AlertTriangle, index: "03" },
  { id: "refund", label: "Refund Policy", path: "/refund-policy", icon: RotateCcw, index: "04" },
  { id: "delete", label: "Account Deletion", path: "/delete-account", icon: Trash2, index: "05" },
  { id: "cookie", label: "Cookie Policy", path: "/cookie-policy", icon: Cookie, index: "06" },
  { id: "aml-kyc", label: "AML & KYC Policy", path: "/aml-kyc-policy", icon: Fingerprint, index: "07" },
] as const;

export default function LegalLayout({
  activeTab,
  title,
  lastUpdated,
  children,
}: LegalLayoutProps) {
  const navigate = useNavigate();
  const activePage = LEGAL_PAGES.find((p) => p.id === activeTab) || LEGAL_PAGES[0];

  useEffect(() => {
    document.documentElement.classList.remove("dark");
    document.body.style.backgroundColor = "#ffffff";
    document.body.style.color = "#0F172A";
  }, []);

  return (
    <div className="min-h-screen bg-white text-slate-900 overflow-x-hidden font-inter selection:bg-blue-100 selection:text-blue-900">
      <PublicNavbar
        alwaysLight
        onSignIn={() => navigate("/login", { state: { mode: "login" } })}
        onSignUp={() => navigate("/login", { state: { mode: "signup" } })}
        onDownloadClick={() => navigate("/download")}
      />

      <main className="pt-28 sm:pt-36 pb-20 relative">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 w-[720px] h-[280px] rounded-full opacity-55"
          style={{
            background:
              "radial-gradient(60% 70% at 50% 45%, rgba(219, 234, 254, 0.78) 0%, rgba(255, 255, 255, 0) 100%)",
          }}
        />

        <div className="max-w-[1160px] mx-auto px-4 sm:px-7 relative z-10">
          {/* Header Block */}
          <div className="pb-10 flex flex-col md:flex-row md:items-end justify-between gap-6">
            <div>
              <div className="flex items-center gap-2 mb-4">
                <span className="tactile-black-pill inline-flex items-center justify-center rounded-full px-3.5 py-1 text-[11px] font-semibold text-white">
                  Legal &amp; Compliance · {activePage.index}
                </span>
                <span className="text-[11.5px] font-mono text-slate-400">{lastUpdated}</span>
              </div>
              <h1
                style={{ fontFamily: "'Manrope', 'Plus Jakarta Sans', sans-serif" }}
                className="text-[34px] sm:text-[48px] font-bold tracking-[-0.035em] leading-[1.08] text-slate-950"
              >
                {title}
              </h1>
            </div>

            <Link
              to="/"
              className="tactile-black-pill h-10 px-5 rounded-full text-[12.5px] font-semibold inline-flex items-center gap-1.5 self-start md:self-auto"
            >
              <span>Back to Home</span>
              <ChevronRight size={14} />
            </Link>
          </div>
        </div>

        <GoldSep />

        {/* Content Grid */}
        <div className="max-w-[1160px] mx-auto px-4 sm:px-7 pt-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* LEFT SIDEBAR NAVIGATION */}
            <div className="lg:col-span-4 lg:sticky lg:top-24 z-30 space-y-5">
              {/* Mobile horizontal pills */}
              <div className="flex lg:hidden overflow-x-auto pb-3 gap-2 scrollbar-none">
                {LEGAL_PAGES.map((page) => {
                  const isCurrent = page.id === activeTab;
                  return (
                    <Link
                      key={page.id}
                      to={page.path}
                      className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-full text-[12px] font-semibold whitespace-nowrap transition-all ${
                        isCurrent
                          ? "tactile-black-pill text-white"
                          : "bg-[#F8FAFC] border border-slate-200 text-slate-600 hover:text-slate-950"
                      }`}
                    >
                      <span className="font-mono text-[10px] opacity-75">{page.index}</span>
                      <span>{page.label}</span>
                    </Link>
                  );
                })}
              </div>

              {/* Desktop Flagship Obsidian Index Card */}
              <div className="hidden lg:block relative overflow-hidden rounded-[24px_12px_24px_12px] bg-[#0B0F19] border border-slate-800 p-5 text-white shadow-[0_24px_54px_-18px_rgba(11,15,25,0.45)]">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute -top-16 right-0 w-44 h-36 rounded-full bg-blue-600/20 blur-2xl"
                />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-x-8 top-0 h-px bg-gradient-to-r from-transparent via-blue-400/50 to-transparent"
                />

                <div className="relative z-10">
                  <div className="flex items-center justify-between px-2 mb-4">
                    <span className="text-[10.5px] font-mono uppercase tracking-[0.18em] text-blue-300">
                      Legal Directory
                    </span>
                    <span className="inline-flex items-center gap-1.5 text-[10px] font-semibold text-emerald-400">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      Active
                    </span>
                  </div>

                  <div className="space-y-1.5">
                    {LEGAL_PAGES.map((page) => {
                      const PageIcon = page.icon;
                      const isCurrent = page.id === activeTab;

                      return (
                        <Link
                          key={page.id}
                          to={page.path}
                          className={`flex items-center justify-between px-3.5 py-2.5 rounded-[14px_6px_14px_6px] text-[12.5px] font-semibold transition-all ${
                            isCurrent
                              ? "bg-blue-600/20 border border-blue-400/40 text-white shadow-2xs"
                              : "bg-white/[0.03] border border-transparent text-slate-400 hover:text-white hover:bg-white/[0.07]"
                          }`}
                        >
                          <div className="flex items-center gap-2.5">
                            <PageIcon
                              size={14}
                              className={isCurrent ? "text-blue-300" : "text-slate-500"}
                            />
                            <span>{page.label}</span>
                          </div>
                          <span
                            className={`font-mono text-[10px] ${
                              isCurrent ? "text-blue-300 font-bold" : "text-slate-600"
                            }`}
                          >
                            {page.index}
                          </span>
                        </Link>
                      );
                    })}
                  </div>
                </div>
              </div>

              {/* Compliance Sidecard */}
              <div className="hidden lg:block rounded-[24px_12px_24px_12px] bg-gradient-to-br from-[#EFF6FF] via-[#F7FAFF] to-white border border-blue-200/80 p-5 shadow-[0_14px_34px_-18px_rgba(37,99,235,0.14)]">
                <div className="flex items-start gap-3 mb-4">
                  <div className="w-9 h-9 rounded-[12px_5px_12px_5px] bg-white border border-blue-200 flex items-center justify-center text-[#2563EB] shrink-0 shadow-2xs">
                    <HelpCircle size={16} />
                  </div>
                  <div>
                    <h4 className="text-[12px] font-bold uppercase tracking-[0.14em] text-slate-900">
                      Compliance Desk
                    </h4>
                    <p className="text-[12px] leading-relaxed text-slate-600 mt-1">
                      Direct inquiries regarding privacy, data requests, or platform terms.
                    </p>
                  </div>
                </div>

                <a
                  href="mailto:support@tradifive.in"
                  className="tactile-blue-pill w-full h-10 rounded-full text-[12.5px] font-semibold flex items-center justify-center gap-2"
                >
                  <Mail size={13} />
                  <span>support@tradifive.in</span>
                </a>
              </div>
            </div>

            {/* RIGHT DOCUMENT CARD */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-8"
            >
              <div className="rounded-[28px] bg-[#FAFBFD] border border-slate-200/90 p-6 sm:p-10 md:p-12 shadow-[0_22px_54px_-22px_rgba(15,23,42,0.1)] relative overflow-hidden">
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute top-0 inset-x-10 h-[1.5px] bg-gradient-to-r from-transparent via-[#D4AF37]/60 to-transparent"
                />
                <div className="legal-doc-light max-w-none text-[14.5px] leading-relaxed text-slate-600 space-y-8">
                  {children}
                </div>
              </div>
            </motion.div>
          </div>
        </div>
      </main>

      <PublicFooter lightMode />
    </div>
  );
}
