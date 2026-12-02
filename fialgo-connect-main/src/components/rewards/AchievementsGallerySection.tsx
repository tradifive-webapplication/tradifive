import React, { useState } from "react";
import { motion } from "framer-motion";
import { Trophy, Shield, Flame, ClipboardCheck, Scale, BookOpen, Brain, Target, Activity, Lock, CheckCircle2 } from "lucide-react";
import { type AchievementStatus } from "@/lib/gamificationEngine";

interface AchievementsGallerySectionProps {
  achievements: AchievementStatus[];
  cardClass: string;
}

const ICON_MAP: Record<AchievementStatus["id"], React.ReactNode> = {
  capital_protector: <Shield size={18} />,
  unbreakable: <Flame size={18} />,
  plan_master: <ClipboardCheck size={18} />,
  risk_legend: <Scale size={18} />,
  journal_master: <BookOpen size={18} />,
  emotional_controller: <Brain size={18} />,
  consistency_king: <Target size={18} />,
  first_100_trades: <Activity size={18} />,
  discipline_champion: <Trophy size={18} />,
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
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-white/[0.06] pb-3.5">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-amber-50 dark:bg-amber-500/10 text-amber-500 flex items-center justify-center">
              <Trophy size={14} />
            </div>
            <h2 className="text-[15px] font-bold text-slate-900 dark:text-white tracking-tight">
              Achievements Gallery
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-50 dark:bg-amber-500/10 text-amber-700 dark:text-amber-300 border border-amber-200/70 dark:border-amber-500/20">
              {unlockedCount} / {achievements.length} Earned
            </span>
          </div>
          <p className="text-[11.5px] text-slate-500 dark:text-neutral-400 mt-0.5">
            Badges verify genuine capital protection, discipline streaks, planning, and journaling milestones.
          </p>
        </div>

        <div className="inline-flex p-0.5 rounded-full bg-slate-100 dark:bg-white/[0.05] border border-slate-200/70 dark:border-white/[0.08] self-start">
          {(["all", "unlocked", "locked"] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => setFilter(f)}
              className={`px-3 py-1 rounded-full text-xs font-semibold capitalize cursor-pointer transition-all ${
                filter === f
                  ? "bg-white dark:bg-[#26262B] text-slate-900 dark:text-white shadow-xs"
                  : "text-slate-500 dark:text-neutral-400"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
        {visible.map((badge) => {
          const tierStyle = badge.unlocked
            ? badge.tier === "gold"
              ? "bg-amber-50 dark:bg-amber-500/10 border-amber-200 dark:border-amber-500/30 text-amber-600 dark:text-amber-400"
              : badge.tier === "silver"
              ? "bg-blue-50 dark:bg-blue-500/10 border-blue-200 dark:border-blue-500/30 text-[#006DFE] dark:text-blue-400"
              : "bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-600 dark:text-emerald-400"
            : "bg-slate-100 dark:bg-white/[0.04] border-slate-200 dark:border-white/10 text-slate-400";

          return (
            <motion.div
              key={badge.id}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className={`p-3.5 rounded-2xl border flex flex-col justify-between gap-3 transition-all ${
                badge.unlocked
                  ? "bg-white dark:bg-[#1B1B20] border-amber-200/80 dark:border-amber-500/25 shadow-xs"
                  : "bg-slate-50/60 dark:bg-white/[0.02] border-slate-200/70 dark:border-white/[0.06]"
              }`}
            >
              <div className="flex items-start justify-between gap-2.5">
                <div className="flex items-start gap-2.5 min-w-0">
                  <div className={`w-10 h-10 rounded-xl border flex items-center justify-center shrink-0 ${tierStyle}`}>
                    {ICON_MAP[badge.id]}
                  </div>
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <h3 className="text-xs sm:text-[13px] font-bold text-slate-900 dark:text-white truncate">
                        {badge.name}
                      </h3>
                    </div>
                    <p className="text-[11px] text-slate-500 dark:text-neutral-400 mt-0.5 line-clamp-2">
                      {badge.description}
                    </p>
                  </div>
                </div>

                {badge.unlocked ? (
                  <CheckCircle2 size={16} className="text-emerald-500 shrink-0" />
                ) : (
                  <Lock size={14} className="text-slate-400 shrink-0" />
                )}
              </div>

              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[10.5px] font-medium">
                  <span className="text-slate-500 dark:text-neutral-400 truncate pr-2">
                    {badge.unlockConditions}
                  </span>
                  <span className="font-mono font-bold text-slate-700 dark:text-neutral-200 shrink-0">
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
                {badge.unlocked && badge.unlockedAt && (
                  <div className="text-[10px] font-semibold text-amber-600 dark:text-amber-400">
                    Unlocked {new Date(badge.unlockedAt).toLocaleDateString()}
                  </div>
                )}
              </div>
            </motion.div>
          );
        })}
      </div>
    </section>
  );
};
