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

const INNER_BOX =
  "rounded-xl bg-[#F8FAFC] dark:bg-white/[0.025] border border-slate-200/70 dark:border-white/[0.06]";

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
      icon: <Flame size={14} className="text-orange-500" />,
    },
    {
      label: "Journal Streak",
      current: streaks.journalCurrent,
      best: streaks.journalBest,
      desc: "Daily reflections & post-market reviews recorded",
      icon: <BookOpen size={14} className="text-[#006DFE]" />,
    },
    {
      label: "Risk Protection Streak",
      current: streaks.riskCurrent,
      best: streaks.riskBest,
      desc: "Active trading days respecting Stop-Loss & zero breaches",
      icon: <ShieldCheck size={14} className="text-emerald-500" />,
    },
  ];

  return (
    <section className={`${cardClass} p-4 sm:p-5 space-y-4`}>
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 border-b border-slate-100 dark:border-white/[0.06] pb-3.5">
        <div>
          <div className="flex items-center gap-2">
            <div className="w-6 h-6 rounded-lg bg-blue-50 dark:bg-blue-500/10 text-[#006DFE] flex items-center justify-center shrink-0">
              <Calendar size={14} />
            </div>
            <h2 className="text-[14px] font-bold text-slate-900 dark:text-white tracking-tight">
              Habit Streaks &amp; Recovery Calendar
            </h2>
          </div>
          <p className="text-[11px] text-slate-500 dark:text-neutral-400 mt-0.5">
            Timezone: <strong className="text-slate-700 dark:text-neutral-200">{streaks.timeZone}</strong> · Weekends &amp; planned rest days preserve active streaks.
          </p>
        </div>

        {streaks.recoverableDate && streaks.recoveryTokensRemaining > 0 && (
          <button
            type="button"
            disabled={busyDate === streaks.recoverableDate}
            onClick={() => onRecoverStreak(streaks.recoverableDate!)}
            className="tactile-black-pill h-8 px-3.5 rounded-full inline-flex items-center gap-1.5 text-xs font-semibold cursor-pointer disabled:opacity-50 shrink-0"
          >
            <RotateCcw size={12} />
            <span>Recover {streaks.recoverableDate}</span>
          </button>
        )}
      </div>

      {/* 3 Independent Streaks */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        {streakCards.map((c) => (
          <div
            key={c.label}
            className={`${INNER_BOX} p-3.5 flex flex-col justify-between gap-2`}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-bold text-xs text-slate-900 dark:text-white">
                {c.icon}
                <span>{c.label}</span>
              </div>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono font-bold bg-white dark:bg-white/[0.05] text-slate-600 dark:text-neutral-300 border border-slate-200/80 dark:border-white/10">
                Best {c.best}d
              </span>
            </div>
            <div className="flex items-baseline gap-1.5">
              <span className="text-2xl font-black text-slate-900 dark:text-white tabular-nums">
                {c.current}
              </span>
              <span className="text-xs font-semibold text-slate-500 dark:text-neutral-400">
                day{c.current === 1 ? "" : "s"} active
              </span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-neutral-400 leading-snug">{c.desc}</p>
          </div>
        ))}
      </div>

      {/* 35-Day Calendar Matrix */}
      <div className="space-y-2">
        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-neutral-400">
          <span className="font-semibold text-slate-700 dark:text-neutral-200">
            Last 35 Days (Click any day to toggle Planned Rest Day)
          </span>
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-emerald-500" />Completed</span>
            <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-orange-400" />Recovered</span>
            <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-[#006DFE]" />Rest / Today</span>
            <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-slate-300 dark:bg-neutral-600" />Weekend</span>
            <span className="inline-flex items-center gap-1"><span className="w-2 h-2 rounded-full bg-rose-400" />Missed</span>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5">
          {streaks.calendarDays.map((day) => {
            const dayNum = day.date.slice(8, 10);
            const monthNum = day.date.slice(5, 7);
            let cls =
              "bg-rose-50/80 dark:bg-rose-500/10 border-rose-200/80 dark:border-rose-500/25 text-rose-700 dark:text-rose-300";
            if (day.status === "completed") {
              cls =
                "bg-emerald-50/85 dark:bg-emerald-500/15 border-emerald-200/80 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300";
            } else if (day.status === "recovered") {
              cls =
                "bg-orange-50/85 dark:bg-orange-500/15 border-orange-200/80 dark:border-orange-500/30 text-orange-700 dark:text-orange-300";
            } else if (day.status === "rest" || day.status === "today_pending") {
              cls =
                "bg-blue-50/85 dark:bg-blue-500/10 border-blue-200/80 dark:border-blue-500/30 text-[#006DFE] dark:text-blue-300";
            } else if (day.status === "weekend") {
              cls =
                "bg-[#F8FAFC] dark:bg-white/[0.025] border-slate-200/70 dark:border-white/[0.06] text-slate-400 dark:text-neutral-500";
            }

            return (
              <button
                key={day.date}
                type="button"
                disabled={busyDate === day.date}
                onClick={() => onToggleRestDay(day.date)}
                title={`${day.date} · Status: ${day.status}. Click to toggle Rest Day.`}
                className={`h-[44px] px-1 rounded-xl border text-center flex flex-col items-center justify-center transition-all hover:scale-[1.02] cursor-pointer ${cls}`}
              >
                <span className="text-[10px] font-mono font-bold leading-none">
                  {monthNum}/{dayNum}
                </span>
                <span className="text-[9px] font-semibold mt-1 leading-none">
                  {day.isRestDay ? (
                    <span className="inline-flex items-center gap-0.5"><Coffee size={9} />Rest</span>
                  ) : day.isRecovered ? (
                    "Shield"
                  ) : day.disciplineCompleted ? (
                    "Done"
                  ) : day.isWeekend ? (
                    "Off"
                  ) : day.status === "today_pending" ? (
                    "Today"
                  ) : (
                    "Miss"
                  )}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Milestone Track: 3 -> 100 days */}
      <div className="pt-3 border-t border-slate-100 dark:border-white/[0.06]">
        <div className="flex items-center justify-between text-xs mb-2.5">
          <span className="font-bold text-slate-800 dark:text-neutral-200 inline-flex items-center gap-1.5">
            <Sparkles size={13} className="text-[#006DFE]" />
            Next Milestone: {streaks.nextMilestone.title} ({streaks.nextMilestone.days} Days)
          </span>
          <span className="text-[11px] font-mono text-slate-500 dark:text-neutral-400">
            {streaks.daysToNextMilestone === 0
              ? "Milestone Reached"
              : `${streaks.daysToNextMilestone}d left`}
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
                    ? "bg-blue-50/80 dark:bg-blue-500/10 border-blue-200/80 dark:border-blue-500/30 text-[#006DFE] dark:text-blue-300"
                    : `${INNER_BOX} text-slate-400 dark:text-neutral-500`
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
