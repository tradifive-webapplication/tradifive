import React, { useState } from "react";
import { motion } from "framer-motion";
import { Trophy, Shield, Flame, ClipboardCheck, Scale, BookOpen, Brain, Target, Activity, Lock, CheckCircle2 } from "lucide-react";
import { type AchievementStatus } from "@/lib/gamificationEngine";

interface AchievementsGallerySectionProps {
  achievements: AchievementStatus[];
  cardClass: string;
}

const INNER_BOX =
  "rounded-xl bg-[#F8FAFC] dark:bg-white/[0.025] border border-slate-200/70 dark:border-white/[0.06]";

const ICON_MAP: Record<AchievementStatus["id"], React.ReactNode> = {
  capital_protector: <Shield size={17} />,
  unbreakable: <Flame size={17} />,
  plan_master: <ClipboardCheck size={17} />,
  risk_legend: <Scale size={17} />,
  journal_master: <BookOpen size={17} />,
  emotional_controller: <Brain size={17} />,
  consistency_king: <Target size={17} />,
  first_100_trades: <Activity size={17} />,
  discipline_champion: <Trophy size={17} />,
};

export const AchievementsGallerySection: React.FC<AchievementsGallerySectionProps> = ({
  achievements,
  cardClass,
}) => {
  const [filter, setFilter] = useState<"all" | "unlocked" | "locked">("all");

  const unlockedCount = achievements.filter((a) => a.unlocked).length;
  const visible = achievements.filter((a) => {
    if (filter === "unlocked") return a.unlocked;
    if (filter === "locked") return !a.unlocked;
    return true;
  });

  return (
    <section className={`${cardClass} p-4 sm:p-5 space-y-4`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-slate-100 dark:border-white/[0.06] pb-3.5">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-amber-50 dark:bg-amber-500/10 text-amber-500 flex items-center justify-center shrink-0">
              <Trophy size={14} />
            </div>
            <h2 className="text-[14px] font-bold text-slate-900 dark:text-white tracking-tight">
              Achievements
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-neutral-200 border border-slate-200/70 dark:border-white/10">
              {unlockedCount} / {achievements.length}
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-neutral-400 mt-0.5">
            Unlocked strictly through verified capital protection, streaks, planning, and journaling.
          </p>
        </div>

        <div className="inline-flex p-0.5 rounded-[10px] bg-slate-200/70 dark:bg-white/[0.07] self-start">
          {(["all", "unlocked", "locked"] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`px-3 py-1 rounded-[8px] text-[11px] font-bold capitalize cursor-pointer transition-all ${
                filter === f
                  ? "bg-white dark:bg-[#26262B] text-slate-900 dark:text-white shadow-[0_1px_4px_rgba(15,23,42,0.09)]"
                  : "text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {visible.map((badge) => {
          const iconBox = badge.unlocked
            ? "bg-amber-50 dark:bg-amber-500/10 border-amber-200/80 dark:border-amber-500/30 text-amber-600 dark:text-amber-400"
            : "bg-white dark:bg-white/[0.04] border-slate-200/80 dark:border-white/10 text-slate-400";

          return (
            <motion.div
              key={badge.id}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              className={`${INNER_BOX} p-3.5 flex flex-col justify-between gap-3 ${
                badge.unlocked ? "border-amber-200/80 dark:border-amber-500/25" : ""
              }`}
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className={`w-9 h-9 rounded-xl border flex items-center justify-center shrink-0 ${iconBox}`}>
                    {ICON_MAP[badge.id]}
                  </div>
                  <div className="min-w-0">
                    <h3 className="text-xs font-bold text-slate-900 dark:text-white truncate">
                      {badge.name}
                    </h3>
                    <p className="text-[11px] text-slate-500 dark:text-neutral-400 mt-0.5 line-clamp-2 leading-snug">
                      {badge.description}
                    </p>
                  </div>
                </div>

                {badge.unlocked ? (
                  <CheckCircle2 size={15} className="text-emerald-500 shrink-0" />
                ) : (
                  <Lock size={14} className="text-slate-400 shrink-0" />
                )}
              </div>

              <div className="space-y-1.5 pt-1 border-t border-slate-200/60 dark:border-white/[0.05]">
                <div className="flex items-center justify-between text-[10.5px]">
                  <span className="text-slate-500 dark:text-neutral-400 truncate pr-2">
                    {badge.unlockConditions}
                  </span>
                  <span className="font-mono font-bold text-slate-800 dark:text-neutral-200 shrink-0 tabular-nums">
                    {badge.progressCurrent}/{badge.progressTarget}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-slate-200/80 dark:bg-white/[0.07] overflow-hidden">
                  <div
                    style={{ width: `${badge.progressPct}%` }}
                    className={`h-full rounded-full transition-all duration-500 ${
                      badge.unlocked ? "bg-amber-500" : "bg-[#006DFE]"
                    }`}
                  />
                </div>
              </div>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
};
