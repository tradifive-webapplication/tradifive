import React, { useState, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence } from "framer-motion";
import { X, Calendar, CheckCircle2, Trophy, AlertTriangle, Sparkles } from "lucide-react";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import { awardGamificationXP } from "@/services/gamificationService";
import { formatDateInTimezone, getIsoWeekKey, sanitizeTimezone } from "@/lib/gamificationEngine";

interface WeeklyReviewModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSaved?: () => void;
  weeklyStats?: {
    tradesCount: number;
    winRate: number;
    slRate: number;
    plansCount: number;
    journalsCount: number;
  };
}

export const WeeklyReviewModal: React.FC<WeeklyReviewModalProps> = ({
  isOpen,
  onClose,
  onSaved,
  weeklyStats,
}) => {
  const tz = sanitizeTimezone(localStorage.getItem("tradifive_user_timezone"));
  const todayStr = formatDateInTimezone(new Date(), tz);
  const weekKey = getIsoWeekKey(todayStr);

  const [biggestWin, setBiggestWin] = useState("");
  const [biggestLeak, setBiggestLeak] = useState("");
  const [nextWeekRule, setNextWeekRule] = useState("");
  const [confidenceRating, setConfidenceRating] = useState<number>(4);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    (async () => {
      try {
        const { data: { session } } = await supabase.auth.getSession();
        if (!session?.user || cancelled) return;
        const { data } = await supabase
          .from("journal_entries")
          .select("what_went_well, mistakes, summary, emotion")
          .eq("user_id", session.user.id)
          .eq("entry_type", "weekly")
          .eq("title", `Weekly Review — ${weekKey}`)
          .maybeSingle();

        if (data && !cancelled) {
          const d = data as any;
          if (d.what_went_well) setBiggestWin(d.what_went_well);
          if (d.mistakes) setBiggestLeak(d.mistakes);
          if (d.summary) setNextWeekRule(d.summary);
        }
      } catch {
        /* ignore */
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [isOpen, weekKey]);

  const charTotal = useMemo(
    () => biggestWin.trim().length + biggestLeak.trim().length + nextWeekRule.trim().length,
    [biggestWin, biggestLeak, nextWeekRule]
  );

  if (!isOpen) return null;

  const handleSave = async () => {
    if (charTotal < 30) {
      toast.error("Please write at least 30 characters across your weekly review reflections.");
      return;
    }
    setSaving(true);
    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (!session?.user) {
        toast.error("Sign in to save your weekly review.");
        return;
      }

      const { error } = await supabase.from("journal_entries").upsert(
        {
          user_id: session.user.id,
          entry_date: todayStr,
          entry_type: "weekly",
          title: `Weekly Review — ${weekKey}`,
          what_went_well: biggestWin.trim(),
          mistakes: biggestLeak.trim(),
          summary: nextWeekRule.trim(),
          emotion: confidenceRating >= 4 ? "Disciplined" : confidenceRating === 3 ? "Neutral" : "Stressed",
          notes: `Key Win: ${biggestWin.trim()}\nRule Leak: ${biggestLeak.trim()}\nNext Week Rule: ${nextWeekRule.trim()}`,
          verified_char_count: charTotal,
          updated_at: new Date().toISOString(),
        } as any,
        { onConflict: "user_id,entry_date,entry_type" }
      );

      if (error) throw error;

      await awardGamificationXP({
        activityType: "WEEKLY_REVIEW",
        sourceEventKey: `weekly_review_${weekKey}`,
        description: `completing Weekly Review (${weekKey})`,
        metadata: { week_key: weekKey, confidence: confidenceRating },
      });

      window.dispatchEvent(new CustomEvent("tradifive:gamification-action"));
      onSaved?.();
      onClose();
    } catch (err: any) {
      toast.error(err?.message || "Could not save weekly review");
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <AnimatePresence>
      <div className="fixed inset-0 z-[99999] flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm">
        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          className="w-full max-w-xl rounded-[22px] bg-white dark:bg-[#18181B] border border-slate-200 dark:border-white/[0.08] shadow-2xl overflow-hidden"
        >
          <div className="px-5 py-4 border-b border-slate-100 dark:border-white/[0.06] flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              <div className="w-8 h-8 rounded-xl bg-blue-50 dark:bg-blue-500/10 text-[#006DFE] flex items-center justify-center">
                <Calendar size={16} />
              </div>
              <div>
                <h3 className="text-[15px] font-bold text-slate-900 dark:text-white leading-tight">
                  Weekly Discipline Review · {weekKey}
                </h3>
                <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                  Earn +50 XP once per week for structured reflection
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="w-8 h-8 rounded-full bg-slate-100 dark:bg-white/[0.06] flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
            >
              <X size={15} />
            </button>
          </div>

          <div className="p-5 space-y-4 max-h-[75vh] overflow-y-auto">
            {weeklyStats && (
              <div className="grid grid-cols-4 gap-2">
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06]">
                  <div className="text-[10px] font-semibold text-slate-400 uppercase">Trades</div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">{weeklyStats.tradesCount}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06]">
                  <div className="text-[10px] font-semibold text-slate-400 uppercase">SL Rate</div>
                  <div className="text-sm font-bold text-emerald-600 dark:text-emerald-400 mt-0.5">{weeklyStats.slRate}%</div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06]">
                  <div className="text-[10px] font-semibold text-slate-400 uppercase">Plans</div>
                  <div className="text-sm font-bold text-[#006DFE] mt-0.5">{weeklyStats.plansCount}</div>
                </div>
                <div className="p-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06]">
                  <div className="text-[10px] font-semibold text-slate-400 uppercase">Journals</div>
                  <div className="text-sm font-bold text-slate-900 dark:text-white mt-0.5">{weeklyStats.journalsCount}</div>
                </div>
              </div>
            )}

            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-neutral-200 flex items-center gap-1.5 mb-1.5">
                <Trophy size={13} className="text-emerald-500" />
                Best Disciplined Execution This Week
              </label>
              <textarea
                rows={2}
                value={biggestWin}
                onChange={(e) => setBiggestWin(e.target.value)}
                placeholder="e.g., Waited cleanly for NY open liquidity sweep and followed 0.5% risk cap."
                className="w-full rounded-xl bg-slate-50 dark:bg-[#222226] border border-slate-200 dark:border-white/10 px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:border-[#006DFE]"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-neutral-200 flex items-center gap-1.5 mb-1.5">
                <AlertTriangle size={13} className="text-amber-500" />
                Biggest Rule Leak or Emotional Slip
              </label>
              <textarea
                rows={2}
                value={biggestLeak}
                onChange={(e) => setBiggestLeak(e.target.value)}
                placeholder="e.g., Took a 4th trade outside pre-market focus pairs after a small loss."
                className="w-full rounded-xl bg-slate-50 dark:bg-[#222226] border border-slate-200 dark:border-white/10 px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:border-[#006DFE]"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-neutral-200 flex items-center gap-1.5 mb-1.5">
                <CheckCircle2 size={13} className="text-[#006DFE]" />
                #1 Non-Negotiable Rule For Next Week
              </label>
              <textarea
                rows={2}
                value={nextWeekRule}
                onChange={(e) => setNextWeekRule(e.target.value)}
                placeholder="e.g., Hard stop after 2 losses in a session and complete Pre-Market Plan before 08:30."
                className="w-full rounded-xl bg-slate-50 dark:bg-[#222226] border border-slate-200 dark:border-white/10 px-3 py-2 text-xs text-slate-900 dark:text-white outline-none focus:border-[#006DFE]"
              />
            </div>

            <div>
              <label className="text-xs font-semibold text-slate-700 dark:text-neutral-200 block mb-1.5">
                Execution Discipline Rating
              </label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5].map((n) => (
                  <button
                    key={n}
                    type="button"
                    onClick={() => setConfidenceRating(n)}
                    className={`flex-1 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      confidenceRating === n
                        ? "bg-[#006DFE] text-white border-[#006DFE]"
                        : "bg-slate-50 dark:bg-white/[0.04] text-slate-600 dark:text-neutral-300 border-slate-200 dark:border-white/10"
                    }`}
                  >
                    {n}/5
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="px-5 py-3.5 bg-slate-50 dark:bg-white/[0.02] border-t border-slate-100 dark:border-white/[0.06] flex items-center justify-between gap-3">
            <span className="text-[11px] text-slate-400">
              {charTotal}/30 min chars
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-full text-xs font-semibold text-slate-600 dark:text-neutral-300 hover:bg-slate-200/60 dark:hover:bg-white/10 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={saving}
                onClick={handleSave}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-[#006DFE] hover:bg-blue-600 text-white text-xs font-bold shadow-sm disabled:opacity-50 cursor-pointer"
              >
                <Sparkles size={13} />
                <span>{saving ? "Saving..." : "Submit Weekly Review (+50 XP)"}</span>
              </button>
            </div>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>,
    document.body
  );
};

export default WeeklyReviewModal;
