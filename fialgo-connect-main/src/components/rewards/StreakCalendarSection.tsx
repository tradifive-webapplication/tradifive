import React from "react";
import { Flame, BookOpen, ShieldCheck, Calendar, RotateCcw, Coffee, Sparkles } from "lucide-react";
import { STREAK_MILESTONES, type ThreeStreaksResult } from "@/lib/gamificationEngine";

interface StreakCalendarSectionProps {
  streaks: ThreeStreaksResult;
  onToggleRestDay: (dateStr: string) => void;
  onRecoverStreak: (dateStr: string) => void;
  busyDate?: string | null;
  cardClass: string;
}

export const StreakCalendarSection: React.FC<StreakCalendarSectionProps> = ({
  streaks,
  onToggleRestDay,
  onRecoverStreak,
  busyDate,
  cardClass,
}) => {
  const streakCards = [
    {
      label: "Discipline Streak",
      current: streaks.disciplineCurrent,
      best: streaks.disciplineBest,
      desc: "Pre-market plan, daily journal, or verified SL compliance",
      icon: <Flame size={15} className="text-orange-500" />,
      pillBg: "bg-orange-50 dark:bg-orange-500/10 text-orange-600 dark:text-orange-400 border-orange-200/70 dark:border-orange-500/20",
    },
    {
      label: "Journal Streak",
      current: streaks.journalCurrent,
      best: streaks.journalBest,
      desc: "Daily reflections & post-market reviews recorded",
      icon: <BookOpen size={15} className="text-[#006DFE]" />,
      pillBg: "bg-blue-50 dark:bg-blue-500/10 text-[#006DFE] dark:text-blue-400 border-blue-200/70 dark:border-blue-500/20",
    },
    {
      label: "Risk Protection Streak",
      current: streaks.riskCurrent,
      best: streaks.riskBest,
      desc: "Active trading days respecting Stop-Loss & zero breaches",
      icon: <ShieldCheck size={15} className="text-emerald-500" />,
      pillBg: "bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border-emerald-200/70 dark:border-emerald-500/20",
    },
  ];

  return (
    <section className={`${cardClass} p-4 sm:p-5 space-y-4`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-slate-100 dark:border-white/[0.06] pb-3.5">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-orange-50 dark:bg-orange-500/10 text-orange-500 flex items-center justify-center">
              <Calendar size={14} />
            </div>
            <h2 className="text-[15px] font-bold text-slate-900 dark:text-white tracking-tight">
              Three Habit Streaks &amp; Recovery Calendar
            </h2>
          </div>
          <p className="text-[11.5px] text-slate-500 dark:text-neutral-400 mt-0.5">
            Evaluated in <strong>{streaks.timeZone}</strong> · Weekends &amp; planned rest days never break streaks. You never need to force daily trades.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {streaks.recoverableDate && streaks.recoveryTokensRemaining > 0 && (
            <button
              type="button"
              disabled={busyDate === streaks.recoverableDate}
              onClick={() => onRecoverStreak(streaks.recoverableDate!)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-orange-500 hover:bg-orange-600 text-white text-xs font-bold shadow-xs cursor-pointer disabled:opacity-50"
            >
              <RotateCcw size={12} />
              <span>Recover {streaks.recoverableDate} (1 Shield Left)</span>
            </button>
          )}
        </div>
      </div>

      {/* 3 Independent Streaks */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {streakCards.map((c) => (
          <div
            key={c.label}
            className="p-3.5 rounded-2xl bg-slate-50/80 dark:bg-white/[0.025] border border-slate-200/70 dark:border-white/[0.06] flex flex-col justify-between gap-2"
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 font-bold text-xs text-slate-900 dark:text-white">
                {c.icon}
                <span>{c.label}</span>
              </div>
              <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold border ${c.pillBg}`}>
                Best: {c.best}d
              </span>
            </div>
            <div className="flex items-baseline gap-2">
              <span className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                {c.current}
              </span>
              <span className="text-xs font-semibold text-slate-500 dark:text-neutral-400">
                day{c.current === 1 ? "" : "s"} active
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-neutral-400">{c.desc}</p>
          </div>
        ))}
      </div>

      {/* 35-Day Calendar Matrix */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-neutral-400">
          <span className="font-semibold text-slate-700 dark:text-neutral-200">
            Last 35 Days (Click any day to mark/unmark Planned Rest Day)
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-emerald-500" />Completed</span>
            <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-orange-400" />Recovered</span>
            <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-sky-400" />Rest / Protected</span>
            <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-slate-300 dark:bg-neutral-600" />Weekend</span>
            <span className="inline-flex items-center gap-1"><span className="w-2.5 h-2.5 rounded bg-rose-400" />Missed</span>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {streaks.calendarDays.map((day) => {
            const dayNum = day.date.slice(8, 10);
            const monthNum = day.date.slice(5, 7);
            let cls =
              "bg-rose-50 dark:bg-rose-500/10 border-rose-200 dark:border-rose-500/30 text-rose-700 dark:text-rose-300";
            if (day.status === "completed") {
              cls =
                "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/35 text-emerald-700 dark:text-emerald-300";
            } else if (day.status === "recovered") {
              cls =
                "bg-orange-50 dark:bg-orange-500/15 border-orange-200 dark:border-orange-500/35 text-orange-700 dark:text-orange-300";
            } else if (day.status === "rest") {
              cls =
                "bg-sky-50 dark:bg-sky-500/15 border-sky-200 dark:border-sky-500/35 text-sky-700 dark:text-sky-300";
            } else if (day.status === "weekend") {
              cls =
                "bg-slate-100 dark:bg-white/[0.04] border-slate-200/70 dark:border-white/[0.06] text-slate-400 dark:text-neutral-500";
            } else if (day.status === "today_pending") {
              cls =
                "bg-blue-50 dark:bg-blue-500/10 border-[#006DFE]/50 text-[#006DFE] dark:text-blue-300";
            }

            return (
              <button
                key={day.date}
                type="button"
                disabled={busyDate === day.date}
                onClick={() => onToggleRestDay(day.date)}
                title={`${day.date} · Status: ${day.status}. Click to toggle Rest Day.`}
                className={`p-1.5 rounded-xl border text-center transition-all hover:scale-[1.03] cursor-pointer ${cls}`}
              >
                <div className="text-[10px] font-mono font-bold leading-tight">
                  {monthNum}/{dayNum}
                </div>
                <div className="text-[9px] font-semibold mt-0.5 truncate">
                  {day.isRestDay ? (
                    <span className="inline-flex items-center gap-0.5"><Coffee size={9} />Rest</span>
                  ) : day.isRecovered ? (
                    "Shield"
                  ) : day.disciplineCompleted ? (
                    "Done"
                  ) : day.isWeekend ? (
                    "Wknd"
                  ) : day.status === "today_pending" ? (
                    "Today"
                  ) : (
                    "Miss"
                  )}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Milestone Track: 3 -> 100 days */}
      <div className="pt-2 border-t border-slate-100 dark:border-white/[0.06]">
        <div className="flex items-center justify-between text-xs mb-2">
          <span className="font-bold text-slate-800 dark:text-neutral-200 inline-flex items-center gap-1.5">
            <Sparkles size={13} className="text-orange-500" />
            Next Milestone: {streaks.nextMilestone.title} ({streaks.nextMilestone.days} Days)
          </span>
          <span className="text-slate-500 dark:text-neutral-400">
            {streaks.daysToNextMilestone === 0
              ? "Milestone Reached!"
              : `${streaks.daysToNextMilestone} day${streaks.daysToNextMilestone === 1 ? "" : "s"} left`}
          </span>
        </div>

        <div className="grid grid-cols-4 sm:grid-cols-7 gap-2">
          {STREAK_MILESTONES.map((m) => {
            const reached = streaks.disciplineCurrent >= m.days || streaks.disciplineBest >= m.days;
            return (
              <div
                key={m.days}
                className={`p-2 rounded-xl border text-center ${
                  reached
                    ? "bg-orange-50 dark:bg-orange-500/15 border-orange-200 dark:border-orange-500/30 text-orange-700 dark:text-orange-300"
                    : "bg-slate-50 dark:bg-white/[0.02] border-slate-200/70 dark:border-white/[0.06] text-slate-400 dark:text-neutral-500"
                }`}
              >
                <div className="text-xs font-black font-mono">{m.days}d</div>
                <div className="text-[10px] font-semibold truncate mt-0.5">{m.title}</div>
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
};
