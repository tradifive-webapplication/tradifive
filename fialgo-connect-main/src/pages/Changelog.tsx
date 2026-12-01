import React, { useEffect, useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import {
  Sparkles,
  Wrench,
  Zap,
  ArrowRight,
  ArrowLeft,
  Calendar,
  CheckCircle2,
} from "lucide-react";
import PublicNavbar from "@/components/PublicNavbar";
import PublicFooter from "@/components/PublicFooter";
import {
  ChangelogCategory,
  ChangelogEntry,
  DEFAULT_CHANGELOG_RELEASES,
  fetchChangelogReleases,
  markChangelogSeen,
} from "@/lib/changelog";
import { supabase } from "@/lib/supabase";

const CATEGORY_META: Record<
  ChangelogCategory,
  { label: string; badgeClass: string; icon: React.ComponentType<{ size?: number; className?: string }> }
> = {
  feature: {
    label: "New",
    badgeClass: "bg-blue-50 text-blue-700 border-blue-200/80",
    icon: Sparkles,
  },
  improved: {
    label: "Improved",
    badgeClass: "bg-emerald-50 text-emerald-700 border-emerald-200/80",
    icon: Zap,
  },
  fix: {
    label: "Fix",
    badgeClass: "bg-amber-50 text-amber-700 border-amber-200/80",
    icon: Wrench,
  },
};

function formatReleaseDate(dateStr: string): string {
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

export default function Changelog() {
  const navigate = useNavigate();
  const [entries, setEntries] = useState<ChangelogEntry[]>(DEFAULT_CHANGELOG_RELEASES);
  const [filter, setFilter] = useState<"all" | ChangelogCategory>("all");
  const [isSignedIn, setIsSignedIn] = useState(false);

  useEffect(() => {
    document.documentElement.classList.remove("dark");
    document.body.style.backgroundColor = "#ffffff";
    document.body.style.color = "#0F172A";
    window.scrollTo({ top: 0 });
  }, []);

  useEffect(() => {
    let active = true;
    fetchChangelogReleases().then((list) => {
      if (!active) return;
      setEntries(list);
      markChangelogSeen(list);
    });
    supabase.auth.getSession().then(({ data }) => {
      if (active) setIsSignedIn(Boolean(data.session?.user));
    });
    return () => {
      active = false;
    };
  }, []);

  const filteredEntries = useMemo(() => {
    if (filter === "all") return entries;
    return entries.filter((e) => e.category === filter);
  }, [entries, filter]);

  const counts = useMemo(
    () => ({
      all: entries.length,
      feature: entries.filter((e) => e.category === "feature").length,
      improved: entries.filter((e) => e.category === "improved").length,
      fix: entries.filter((e) => e.category === "fix").length,
    }),
    [entries]
  );

  return (
    <div className="min-h-screen bg-white text-slate-900 overflow-x-hidden">
      <PublicNavbar
        alwaysLight
        onSignIn={() => navigate("/login", { state: { mode: "login" } })}
        onSignUp={() => navigate("/login", { state: { mode: "signup" } })}
        onDownloadClick={() => navigate("/download")}
      />

      <main>
        {/* HERO */}
        <section className="pt-28 sm:pt-36 pb-10 px-4 sm:px-7 relative overflow-hidden">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-10 left-1/2 -translate-x-1/2 w-[680px] h-[280px] rounded-full opacity-60"
            style={{
              background:
                "radial-gradient(60% 70% at 50% 45%, rgba(219, 234, 254, 0.78) 0%, rgba(255, 255, 255, 0) 100%)",
            }}
          />

          <div className="max-w-[780px] mx-auto relative z-10 text-center">
            <span className="tactile-black-pill inline-flex items-center justify-center gap-1.5 rounded-full px-4 py-1.5 text-[12px] font-semibold tracking-[-0.01em] text-white mb-5">
              <Sparkles size={13} />
              <span>Product Updates</span>
            </span>

            <h1
              style={{ fontFamily: "'Manrope', 'Plus Jakarta Sans', sans-serif" }}
              className="text-[36px] sm:text-[54px] tracking-[-0.036em] leading-[1.06] text-slate-950 mb-4"
            >
              <span className="font-bold">What's new in </span>
              <span className="font-normal text-slate-400">TradiFive.</span>
            </h1>

            <p className="text-[15.5px] sm:text-[17px] font-normal text-slate-600 leading-relaxed max-w-[560px] mx-auto">
              Every feature shipped, workflow refined, and edge case fixed — curated so you can get more out of your trading discipline workspace.
            </p>

            {/* Quick Navigation Pills */}
            <div className="mt-6 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => navigate(isSignedIn ? "/home" : "/login", !isSignedIn ? { state: { mode: "signup" } } : undefined)}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-slate-900 hover:bg-slate-800 text-white text-[12.5px] font-semibold transition-colors cursor-pointer"
              >
                <span>{isSignedIn ? "Open Workspace" : "Get Started Free"}</span>
                <ArrowRight size={13} />
              </button>
              <button
                type="button"
                onClick={() => navigate("/")}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200/80 text-slate-700 text-[12.5px] font-semibold transition-colors cursor-pointer"
              >
                <ArrowLeft size={13} />
                <span>Back to Home</span>
              </button>
            </div>
          </div>
        </section>

        {/* FILTER BAR */}
        <section className="px-4 sm:px-7 pb-6">
          <div className="max-w-[780px] mx-auto flex flex-wrap items-center justify-center gap-2">
            {(
              [
                { id: "all", label: "All Releases", count: counts.all },
                { id: "feature", label: "New Features", count: counts.feature },
                { id: "improved", label: "Improvements", count: counts.improved },
                { id: "fix", label: "Fixes", count: counts.fix },
              ] as const
            ).map((tab) => {
              const active = filter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setFilter(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-[12.5px] font-semibold border transition-all cursor-pointer ${
                    active
                      ? "bg-slate-900 text-white border-slate-900 shadow-xs"
                      : "bg-white text-slate-600 border-slate-200 hover:border-slate-300 hover:text-slate-900"
                  }`}
                >
                  <span>{tab.label}</span>
                  <span
                    className={`text-[11px] tabular-nums ${
                      active ? "text-slate-300" : "text-slate-400"
                    }`}
                  >
                    {tab.count}
                  </span>
                </button>
              );
            })}
          </div>
        </section>

        {/* TIMELINE */}
        <section className="px-4 sm:px-7 pb-20">
          <div className="max-w-[780px] mx-auto space-y-5">
            {filteredEntries.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-slate-200 bg-slate-50/50 py-14 px-6 text-center">
                <p className="text-sm font-semibold text-slate-800">No entries in this category yet</p>
                <p className="text-xs text-slate-500 mt-1">Switch filters above to view all product releases.</p>
              </div>
            ) : (
              filteredEntries.map((entry, idx) => {
                const meta = CATEGORY_META[entry.category];
                const Icon = meta.icon;
                return (
                  <motion.article
                    key={entry.id}
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.25, delay: Math.min(idx * 0.04, 0.2) }}
                    className="rounded-3xl border border-slate-200/85 bg-white p-6 sm:p-7 shadow-[0_8px_30px_-18px_rgba(15,23,42,0.12)] hover:border-slate-300/90 transition-colors"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 mb-3">
                      <div className="flex items-center gap-2">
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full bg-slate-900 text-white text-[11px] font-bold tracking-tight">
                          {entry.version}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[11px] font-semibold ${meta.badgeClass}`}
                        >
                          <Icon size={11} />
                          <span>{meta.label}</span>
                        </span>
                      </div>

                      <div className="inline-flex items-center gap-1.5 text-[12px] font-medium text-slate-400">
                        <Calendar size={12} />
                        <time dateTime={entry.date}>{formatReleaseDate(entry.date)}</time>
                      </div>
                    </div>

                    <h2
                      style={{ fontFamily: "'Manrope', 'Plus Jakarta Sans', sans-serif" }}
                      className="text-[20px] sm:text-[22px] font-bold tracking-[-0.02em] text-slate-950 leading-snug"
                    >
                      {entry.title}
                    </h2>

                    <p className="text-[14px] sm:text-[14.5px] text-slate-600 leading-relaxed mt-2">
                      {entry.summary}
                    </p>

                    {entry.highlights.length > 0 && (
                      <ul className="mt-4 pt-4 border-t border-slate-100 space-y-2">
                        {entry.highlights.map((item, hIdx) => (
                          <li
                            key={hIdx}
                            className="flex items-start gap-2.5 text-[13px] sm:text-[13.5px] text-slate-700 leading-relaxed"
                          >
                            <CheckCircle2 size={15} className="text-emerald-600 shrink-0 mt-0.5" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    )}

                    {entry.linkTo && (
                      <div className="mt-5 pt-3 border-t border-slate-100 flex items-center justify-end">
                        <button
                          type="button"
                          onClick={() => navigate(isSignedIn ? entry.linkTo! : "/login")}
                          className="inline-flex items-center gap-1.5 text-[12.5px] font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                        >
                          <span>{isSignedIn ? (entry.linkLabel || "Try it in app") : "Sign in to explore"}</span>
                          <ArrowRight size={13} />
                        </button>
                      </div>
                    )}
                  </motion.article>
                );
              })
            )}
          </div>
        </section>
      </main>

      <PublicFooter />
    </div>
  );
}
