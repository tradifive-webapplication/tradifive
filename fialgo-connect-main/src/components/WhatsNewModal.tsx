import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Sparkles, Zap, Wrench, CheckCircle2, ArrowRight, ExternalLink, X } from "lucide-react";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import {
  ChangelogCategory,
  ChangelogEntry,
  DEFAULT_CHANGELOG_RELEASES,
  fetchChangelogReleases,
  markChangelogSeen,
} from "@/lib/changelog";

const CATEGORY_STYLE: Record<
  ChangelogCategory,
  { label: string; badgeClass: string; icon: React.ComponentType<{ size?: number; className?: string }> }
> = {
  feature: {
    label: "New",
    badgeClass:
      "bg-blue-50 text-blue-700 border-blue-200/80 dark:bg-blue-500/15 dark:text-blue-300 dark:border-blue-500/30",
    icon: Sparkles,
  },
  improved: {
    label: "Improved",
    badgeClass:
      "bg-emerald-50 text-emerald-700 border-emerald-200/80 dark:bg-emerald-500/15 dark:text-emerald-300 dark:border-emerald-500/30",
    icon: Zap,
  },
  fix: {
    label: "Fix",
    badgeClass:
      "bg-amber-50 text-amber-700 border-amber-200/80 dark:bg-amber-500/15 dark:text-amber-300 dark:border-amber-500/30",
    icon: Wrench,
  },
};

function formatDate(dateStr: string): string {
  const parsed = new Date(`${dateStr}T00:00:00`);
  if (Number.isNaN(parsed.getTime())) return dateStr;
  return parsed.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

interface WhatsNewFeedProps {
  entries?: ChangelogEntry[];
  compact?: boolean;
  onNavigate?: () => void;
}

export function WhatsNewFeed({
  entries: propEntries,
  compact = false,
  onNavigate,
}: WhatsNewFeedProps) {
  const navigate = useNavigate();
  const [entries, setEntries] = useState<ChangelogEntry[]>(propEntries ?? DEFAULT_CHANGELOG_RELEASES);

  useEffect(() => {
    if (propEntries) {
      setEntries(propEntries);
      markChangelogSeen(propEntries);
      return;
    }
    let active = true;
    fetchChangelogReleases().then((list) => {
      if (!active) return;
      setEntries(list);
      markChangelogSeen(list);
    });
    return () => {
      active = false;
    };
  }, [propEntries]);

  const handleActionClick = (path: string) => {
    onNavigate?.();
    navigate(path);
  };

  return (
    <div className="space-y-3">
      {entries.map((entry, idx) => {
        const meta = CATEGORY_STYLE[entry.category];
        const Icon = meta.icon;
        return (
          <div
            key={entry.id}
            className={`rounded-2xl border border-slate-200/85 dark:border-white/[0.08] bg-white dark:bg-[#151518] ${
              compact ? "p-4" : "p-5"
            } transition-colors`}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div className="flex items-center gap-1.5">
                <span className="inline-flex items-center px-2 py-0.5 rounded-full bg-slate-900 text-white dark:bg-white dark:text-slate-900 text-[10.5px] font-bold tracking-tight">
                  {entry.version}
                </span>
                <span
                  className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-[10.5px] font-semibold ${meta.badgeClass}`}
                >
                  <Icon size={10} />
                  <span>{meta.label}</span>
                </span>
                {idx === 0 && (
                  <span className="px-2 py-0.5 rounded-full bg-blue-600 text-white text-[10px] font-bold uppercase tracking-wider">
                    Latest
                  </span>
                )}
              </div>

              <span className="text-[11px] font-medium text-slate-400 dark:text-neutral-500">
                {formatDate(entry.date)}
              </span>
            </div>

            <h3 className="text-[14.5px] sm:text-[15.5px] font-bold text-slate-900 dark:text-white leading-snug">
              {entry.title}
            </h3>

            <p className="text-[12.5px] sm:text-[13px] text-slate-600 dark:text-neutral-300 leading-relaxed mt-1.5">
              {entry.summary}
            </p>

            {entry.highlights.length > 0 && (
              <ul className="mt-3 pt-3 border-t border-slate-100 dark:border-white/[0.06] space-y-1.5">
                {entry.highlights.map((h, hIdx) => (
                  <li
                    key={hIdx}
                    className="flex items-start gap-2 text-[12px] text-slate-600 dark:text-neutral-300 leading-snug"
                  >
                    <CheckCircle2
                      size={13}
                      className="text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5"
                    />
                    <span>{h}</span>
                  </li>
                ))}
              </ul>
            )}

            {entry.linkTo && (
              <div className="mt-3 pt-2.5 border-t border-slate-100 dark:border-white/[0.06] flex items-center justify-end">
                <button
                  type="button"
                  onClick={() => handleActionClick(entry.linkTo!)}
                  className="inline-flex items-center gap-1 text-[12px] font-semibold text-blue-600 dark:text-blue-400 hover:underline cursor-pointer"
                >
                  <span>{entry.linkLabel || "Try it now"}</span>
                  <ArrowRight size={12} />
                </button>
              </div>
            )}
          </div>
        );
      })}

      <div className="pt-1 flex justify-center">
        <button
          type="button"
          onClick={() => handleActionClick("/changelog")}
          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-slate-100 hover:bg-slate-200/80 dark:bg-white/[0.08] dark:hover:bg-white/[0.12] text-slate-700 dark:text-slate-200 text-[12px] font-semibold transition-colors cursor-pointer"
        >
          <span>View Full Public Changelog</span>
          <ExternalLink size={12} />
        </button>
      </div>
    </div>
  );
}

interface WhatsNewModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function WhatsNewModal({ open, onOpenChange }: WhatsNewModalProps) {
  const [entries, setEntries] = useState<ChangelogEntry[]>(DEFAULT_CHANGELOG_RELEASES);

  useEffect(() => {
    if (!open) return;
    let active = true;
    fetchChangelogReleases().then((list) => {
      if (!active) return;
      setEntries(list);
      markChangelogSeen(list);
    });
    return () => {
      active = false;
    };
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-[540px] p-0 rounded-2xl overflow-hidden border border-slate-200/80 dark:border-white/10 bg-[#F8FAFC] dark:bg-[#121215] [&>button]:hidden shadow-2xl">
        <div className="flex items-center justify-between px-5 py-4 bg-white dark:bg-[#17171A] border-b border-slate-200/70 dark:border-white/[0.08]">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-500/15 border border-blue-200/80 dark:border-blue-500/25 flex items-center justify-center text-blue-600 dark:text-blue-400">
              <Sparkles size={15} />
            </div>
            <div>
              <DialogTitle className="text-[15px] font-bold text-slate-900 dark:text-white leading-tight">
                What's New in TradiFive
              </DialogTitle>
              <p className="text-[11.5px] text-slate-500 dark:text-neutral-400 mt-0.5">
                Recent features, UI upgrades, and improvements
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            aria-label="Close What's New"
            className="w-8 h-8 rounded-full bg-slate-100 hover:bg-slate-200 dark:bg-white/[0.07] dark:hover:bg-white/[0.12] text-slate-500 dark:text-neutral-300 flex items-center justify-center transition-colors cursor-pointer"
          >
            <X size={15} />
          </button>
        </div>

        <div className="p-4 sm:p-5 max-h-[70vh] overflow-y-auto amazing-scrollbar">
          <WhatsNewFeed
            entries={entries}
            compact
            onNavigate={() => onOpenChange(false)}
          />
        </div>
      </DialogContent>
    </Dialog>
  );
}
