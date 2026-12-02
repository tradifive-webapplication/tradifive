import React from "react";
import { motion } from "framer-motion";
import { Crown, Medal, ShieldCheck, Eye, EyeOff, ArrowUpRight, ArrowDownRight, Users, Award } from "lucide-react";
import { type LeaderboardResponse, type LeaderboardEntryItem } from "@/services/gamificationService";
import { GAMIFICATION_LEVELS } from "@/lib/gamificationEngine";

export type LeagueCategory = "global" | "weekly" | "monthly" | "risk" | "rising";

const CATEGORY_TABS: Array<{ id: LeagueCategory; label: string }> = [
  { id: "global", label: "Global Discipline League" },
  { id: "weekly", label: "Weekly Champions" },
  { id: "monthly", label: "Monthly Champions" },
  { id: "risk", label: "Risk Management Masters" },
  { id: "rising", label: "Rising Traders" },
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
  const styles =
    place === 1
      ? {
          ring: "border-amber-300 dark:border-amber-500/40 bg-gradient-to-b from-amber-50/90 to-white dark:from-amber-500/10 dark:to-[#1B1B20]",
          badge: "bg-amber-500 text-white",
          icon: <Crown size={15} className="text-amber-500" />,
          order: "sm:order-2 sm:-translate-y-2",
        }
      : place === 2
      ? {
          ring: "border-slate-300 dark:border-white/15 bg-gradient-to-b from-slate-50 to-white dark:from-white/[0.04] dark:to-[#1B1B20]",
          badge: "bg-slate-500 text-white",
          icon: <Medal size={14} className="text-slate-500 dark:text-slate-300" />,
          order: "sm:order-1",
        }
      : {
          ring: "border-orange-200 dark:border-orange-500/30 bg-gradient-to-b from-orange-50/70 to-white dark:from-orange-500/10 dark:to-[#1B1B20]",
          badge: "bg-orange-500 text-white",
          icon: <Medal size={14} className="text-orange-500" />,
          order: "sm:order-3",
        };

  const initials = (entry.username || "TR").slice(0, 2).toUpperCase();

  return (
    <motion.div
      initial={{ opacity: 0, y: 12 }}
      animate={{ opacity: 1, y: 0 }}
      className={`rounded-2xl border p-4 flex flex-col items-center text-center shadow-xs ${styles.ring} ${styles.order}`}
    >
      <div className="flex items-center gap-1.5 mb-2">
        {styles.icon}
        <span className={`px-2 py-0.5 rounded-full text-[10px] font-black ${styles.badge}`}>
          #{place}
        </span>
      </div>

      {entry.avatar_url ? (
        <img
          src={entry.avatar_url}
          alt={entry.username}
          className="w-12 h-12 rounded-2xl object-cover border border-white dark:border-white/10 shadow-xs"
        />
      ) : (
        <div className="w-12 h-12 rounded-2xl bg-slate-900 dark:bg-white/10 text-white font-black text-sm flex items-center justify-center">
          {initials}
        </div>
      )}

      <div className="mt-2 font-bold text-sm text-slate-900 dark:text-white truncate max-w-full">
        @{entry.username}
      </div>
      <div className="text-[11px] text-slate-500 dark:text-neutral-400">
        Lv {entry.xp_level} · {getLevelName(entry.xp_level)}
      </div>

      <div className="mt-3 pt-2.5 border-t border-slate-200/70 dark:border-white/[0.06] w-full flex items-center justify-between text-xs">
        <span className="text-slate-500 dark:text-neutral-400">Score</span>
        <span className="font-black text-emerald-600 dark:text-emerald-400 tabular-nums">
          {entry.discipline_score}/100
        </span>
      </div>
      <div className="mt-1 w-full flex items-center justify-between text-[11px] text-slate-400">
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
        <div>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-amber-50 dark:bg-amber-500/10 text-amber-600 dark:text-amber-400 flex items-center justify-center">
              <Crown size={14} />
            </div>
            <h2 className="text-[15px] font-bold text-slate-900 dark:text-white tracking-tight">
              Discipline League
            </h2>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 dark:bg-emerald-500/10 text-emerald-700 dark:text-emerald-400 border border-emerald-200/70 dark:border-emerald-500/20">
              Ranked by Verified Discipline
            </span>
          </div>
          <p className="text-[11.5px] text-slate-500 dark:text-neutral-400 mt-0.5">
            Ranks traders by Discipline Score (not profit, balance, XP, or volume). Minimum {minSessions} verified sessions required.
          </p>
        </div>

        <button
          type="button"
          onClick={onToggleOptIn}
          className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold border transition-all cursor-pointer shrink-0 ${
            optIn
              ? "bg-blue-50 dark:bg-blue-500/10 text-[#006DFE] dark:text-blue-400 border-blue-200 dark:border-blue-500/30"
              : "bg-slate-100 dark:bg-white/[0.05] text-slate-600 dark:text-neutral-300 border-slate-200 dark:border-white/10"
          }`}
        >
          {optIn ? <Eye size={13} /> : <EyeOff size={13} />}
          <span>{optIn ? "Public League: Opted In" : "Private Profile"}</span>
        </button>
      </div>

      {/* Category Switcher */}
      <div className="flex flex-wrap items-center gap-1.5">
        {CATEGORY_TABS.map((tab) => {
          const active = category === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => onChangeCategory(tab.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                active
                  ? "bg-slate-900 dark:bg-white text-white dark:text-slate-900 shadow-xs"
                  : "bg-slate-100 dark:bg-white/[0.05] text-slate-600 dark:text-neutral-300 hover:bg-slate-200/70 dark:hover:bg-white/10"
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Current User Rank Banner */}
      <div className="px-3.5 py-2.5 rounded-xl bg-slate-50 dark:bg-white/[0.03] border border-slate-200/70 dark:border-white/[0.06] flex flex-wrap items-center justify-between gap-2 text-xs">
        <div className="flex items-center gap-2">
          <ShieldCheck size={14} className="text-[#006DFE]" />
          {!optIn ? (
            <span className="text-slate-600 dark:text-neutral-300">
              Your profile is <strong>Private</strong>. Opt in above to appear in public league rankings.
            </span>
          ) : myRank ? (
            <span className="text-slate-800 dark:text-neutral-100">
              Your Position: <strong className="text-[#006DFE]">#{myRank.rank}</strong> · Score{" "}
              <strong>{myRank.discipline_score}/100</strong> ({myRank.eligible_sessions} verified sessions)
            </span>
          ) : (
            <span className="text-slate-600 dark:text-neutral-300">
              Eligibility progress: <strong>{userEligibleSessions}/{minSessions}</strong> verified sessions needed before entering public league.
            </span>
          )}
        </div>
      </div>

      {loading ? (
        <div className="py-10 text-center text-xs text-slate-400">Loading verified rankings...</div>
      ) : entries.length === 0 ? (
        <div className="py-10 px-4 rounded-2xl border border-dashed border-slate-200 dark:border-white/10 text-center space-y-1.5">
          <Users size={22} className="mx-auto text-slate-400" />
          <div className="text-sm font-bold text-slate-800 dark:text-white">
            No Eligible Public Rankings Yet
          </div>
          <p className="text-xs text-slate-500 dark:text-neutral-400 max-w-md mx-auto">
            Tradifive never uses fake leaderboard accounts. Rankings populate automatically as opted-in traders cross {minSessions} verified discipline sessions.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {top3.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-end pt-2">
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
                          ? "bg-blue-50/70 dark:bg-blue-500/10 font-semibold"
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
                      <td className="py-2.5 px-2 font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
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
