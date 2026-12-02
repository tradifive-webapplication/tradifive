import React from "react";
import { motion } from "framer-motion";
import { Crown, Medal, ShieldCheck, Eye, EyeOff, ArrowUpRight, ArrowDownRight, Users, Award } from "lucide-react";
import { type LeaderboardResponse, type LeaderboardEntryItem } from "@/services/gamificationService";
import { GAMIFICATION_LEVELS } from "@/lib/gamificationEngine";

export type LeagueCategory = "global" | "weekly" | "monthly" | "risk" | "rising";

const CATEGORY_TABS: Array<{ id: LeagueCategory; label: string }> = [
  { id: "global", label: "Global" },
  { id: "weekly", label: "Weekly" },
  { id: "monthly", label: "Monthly" },
  { id: "risk", label: "Risk Masters" },
  { id: "rising", label: "Rising" },
];

interface DisciplineLeagueSectionProps {
  data: LeaderboardResponse | null;
  loading: boolean;
  category: LeagueCategory;
  onChangeCategory: (cat: LeagueCategory) => void;
  optIn: boolean;
  onToggleOptIn: () => void;
  userEligibleSessions: number;
  cardClass: string;
}

const INNER_BOX =
  "rounded-xl bg-[#F8FAFC] dark:bg-white/[0.025] border border-slate-200/70 dark:border-white/[0.06]";

function getLevelName(lvl: number): string {
  return GAMIFICATION_LEVELS.find((l) => l.level === lvl)?.name || `Level ${lvl}`;
}

function PodiumCard({
  entry,
  place,
}: {
  entry: LeaderboardEntryItem;
  place: 1 | 2 | 3;
}) {
  const accent =
    place === 1
      ? {
          border: "border-amber-300/90 dark:border-amber-500/35",
          badge: "bg-amber-500/12 text-amber-600 dark:text-amber-400 border-amber-300/60 dark:border-amber-500/30",
          icon: <Crown size={13} className="text-amber-500" />,
          order: "sm:order-2 sm:-translate-y-1.5",
        }
      : place === 2
      ? {
          border: "border-slate-300/80 dark:border-white/15",
          badge: "bg-slate-200/70 dark:bg-white/10 text-slate-700 dark:text-neutral-200 border-slate-300/60 dark:border-white/10",
          icon: <Medal size={13} className="text-slate-500 dark:text-slate-300" />,
          order: "sm:order-1",
        }
      : {
          border: "border-orange-200/80 dark:border-orange-500/30",
          badge: "bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-200/70 dark:border-orange-500/25",
          icon: <Medal size={13} className="text-orange-500" />,
          order: "sm:order-3",
        };

  const initials = (entry.username || "TR").slice(0, 2).toUpperCase();

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className={`${INNER_BOX} ${accent.border} p-4 flex flex-col items-center text-center ${accent.order}`}
    >
      <div className={`inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full border text-[10px] font-bold mb-2.5 ${accent.badge}`}>
        {accent.icon}
        <span>#{place}</span>
      </div>

      {entry.avatar_url ? (
        <img
          src={entry.avatar_url}
          alt={entry.username}
          className="w-11 h-11 rounded-xl object-cover border border-slate-200 dark:border-white/10"
        />
      ) : (
        <div className="w-11 h-11 rounded-xl bg-slate-900 dark:bg-white/10 text-white font-black text-xs flex items-center justify-center">
          {initials}
        </div>
      )}

      <div className="mt-2 font-bold text-xs text-slate-900 dark:text-white truncate max-w-full">
        @{entry.username}
      </div>
      <div className="text-[10.5px] text-slate-500 dark:text-neutral-400">
        Lv {entry.xp_level} · {getLevelName(entry.xp_level)}
      </div>

      <div className="mt-3 pt-2.5 border-t border-slate-200/60 dark:border-white/[0.06] w-full flex items-center justify-between text-xs">
        <span className="text-[11px] text-slate-500 dark:text-neutral-400">Score</span>
        <span className="font-mono font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
          {entry.discipline_score}/100
        </span>
      </div>
      <div className="mt-1 w-full flex items-center justify-between text-[10.5px] text-slate-400">
        <span>{entry.eligible_sessions} sessions</span>
        <span className="inline-flex items-center gap-0.5 text-amber-600 dark:text-amber-400 font-semibold">
          <Award size={11} />
          {entry.badges_count}
        </span>
      </div>
    </motion.div>
  );
}

export const DisciplineLeagueSection: React.FC<DisciplineLeagueSectionProps> = ({
  data,
  loading,
  category,
  onChangeCategory,
  optIn,
  onToggleOptIn,
  userEligibleSessions,
  cardClass,
}) => {
  const entries = data?.leaderboard || [];
  const minSessions = data?.min_sessions_required ?? 5;
  const top3 = entries.slice(0, 3);
  const rest = entries.slice(3);
  const myRank = data?.my_rank;

  return (
    <section className={`${cardClass} p-4 sm:p-5 space-y-4`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 dark:border-white/[0.06] pb-3.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-blue-50 dark:bg-blue-500/10 text-[#006DFE] flex items-center justify-center shrink-0">
              <Crown size={14} />
            </div>
            <h2 className="text-[14px] font-bold text-slate-900 dark:text-white tracking-tight">
              Discipline League
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200/70 dark:border-emerald-500/20">
              Min {minSessions} Sessions
            </span>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-neutral-400 mt-0.5">
            Ranked strictly by verified Discipline Score — never profit, balance, or volume.
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleOptIn}
          className={`h-8 px-3.5 rounded-full text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer shrink-0 transition-all ${
            optIn
              ? "tactile-white-pill text-[#006DFE] dark:text-blue-400"
              : "tactile-white-pill text-slate-600 dark:text-neutral-300"
          }`}
        >
          {optIn ? <Eye size={13} /> : <EyeOff size={13} />}
          <span>{optIn ? "Public League On" : "Private Profile"}</span>
        </button>
      </div>

      {/* Category Switcher + User Status Row */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
        <div className="inline-flex flex-wrap items-center p-0.5 rounded-[10px] bg-slate-200/70 dark:bg-white/[0.07] self-start">
          {CATEGORY_TABS.map((tab) => {
            const active = category === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => onChangeCategory(tab.id)}
                className={`px-3 py-1 text-[11px] font-bold rounded-[8px] transition-all cursor-pointer ${
                  active
                    ? "bg-white dark:bg-[#26262B] text-slate-900 dark:text-white shadow-[0_1px_4px_rgba(15,23,42,0.09)]"
                    : "text-slate-500 dark:text-neutral-400 hover:text-slate-900 dark:hover:text-white"
                }`}
              >
                {tab.label}
              </button>
            );
          })}
        </div>

        <div className={`${INNER_BOX} px-3 py-1.5 flex items-center gap-2 text-[11px]`}>
          <ShieldCheck size={13} className="text-[#006DFE] shrink-0" />
          {!optIn ? (
            <span className="text-slate-600 dark:text-neutral-300">Private mode enabled</span>
          ) : myRank ? (
            <span className="text-slate-800 dark:text-neutral-100">
              Your Rank <strong className="text-[#006DFE]">#{myRank.rank}</strong> ·{" "}
              <span className="font-mono font-bold">{myRank.discipline_score}/100</span>
            </span>
          ) : (
            <span className="text-slate-600 dark:text-neutral-300">
              Eligibility: <strong className="font-mono">{userEligibleSessions}/{minSessions}</strong> sessions
            </span>
          )}
        </div>
      </div>

      {loading ? (
        <div className="py-10 text-center text-xs text-slate-400">Loading verified rankings...</div>
      ) : entries.length === 0 ? (
        <div className={`${INNER_BOX} py-9 px-4 border-dashed text-center space-y-1.5`}>
          <Users size={20} className="mx-auto text-slate-400" />
          <div className="text-xs font-bold text-slate-800 dark:text-white">
            No Eligible Public Rankings Yet
          </div>
          <p className="text-[11px] text-slate-500 dark:text-neutral-400 max-w-md mx-auto">
            Rankings populate automatically as opted-in traders cross {minSessions} verified discipline sessions.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {top3.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end pt-1">
              {top3.map((entry, idx) => (
                <PodiumCard
                  key={entry.user_id}
                  entry={entry}
                  place={(idx + 1) as 1 | 2 | 3}
                />
              ))}
            </div>
          )}

          {rest.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-100 dark:border-white/[0.06] text-[10.5px] uppercase text-slate-400">
                    <th className="py-2 px-2">Rank</th>
                    <th className="py-2 px-2">Trader</th>
                    <th className="py-2 px-2">Level</th>
                    <th className="py-2 px-2">Score</th>
                    <th className="py-2 px-2">Move</th>
                    <th className="py-2 px-2">Badges</th>
                    <th className="py-2 px-2 text-right">Sessions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-white/[0.05]">
                  {rest.map((row) => (
                    <tr
                      key={row.user_id}
                      className={
                        row.is_current_user
                          ? "bg-blue-50/60 dark:bg-blue-500/10 font-semibold"
                          : "hover:bg-slate-50/70 dark:hover:bg-white/[0.02]"
                      }
                    >
                      <td className="py-2.5 px-2 font-mono font-bold text-slate-700 dark:text-neutral-200">
                        #{row.rank}
                      </td>
                      <td className="py-2.5 px-2 text-slate-900 dark:text-white font-semibold">
                        @{row.username}
                        {row.is_current_user && (
                          <span className="ml-1.5 px-1.5 py-0.5 rounded text-[9.5px] bg-[#006DFE] text-white">
                            You
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-slate-500 dark:text-neutral-400">
                        Lv {row.xp_level} · {getLevelName(row.xp_level)}
                      </td>
                      <td className="py-2.5 px-2 font-mono font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                        {row.discipline_score}/100
                      </td>
                      <td className="py-2.5 px-2 tabular-nums">
                        {row.rank_delta > 0 ? (
                          <span className="inline-flex items-center text-emerald-600 font-semibold">
                            <ArrowUpRight size={12} />+{row.rank_delta}
                          </span>
                        ) : row.rank_delta < 0 ? (
                          <span className="inline-flex items-center text-rose-500 font-semibold">
                            <ArrowDownRight size={12} />{row.rank_delta}
                          </span>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="py-2.5 px-2 text-amber-600 dark:text-amber-400 font-semibold">
                        {row.badges_count}
                      </td>
                      <td className="py-2.5 px-2 text-right font-mono text-slate-500">
                        {row.eligible_sessions}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </section>
  );
};
