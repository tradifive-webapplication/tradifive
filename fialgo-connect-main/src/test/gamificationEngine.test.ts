import { describe, expect, it } from "vitest";
import {
  BANNED_XP_ACTIVITIES,
  computeAchievements,
  computeDisciplineScoreBreakdown,
  computeThreeStreaks,
  DAILY_XP_CAP_DEFAULT,
  DEFAULT_XP_REWARDS,
  formatDateInTimezone,
  GAMIFICATION_LEVELS,
  resolveLevelProgress,
  STREAK_MILESTONES,
} from "@/lib/gamificationEngine";

describe("Gamification 2.0 Engines", () => {
  describe("XP Levels & Reward Guards", () => {
    it("resolves all 8 levels accurately", () => {
      expect(GAMIFICATION_LEVELS).toHaveLength(8);
      expect(resolveLevelProgress(0)).toMatchObject({ level: 1, name: "Beginner", xpNeeded: 500 });
      expect(resolveLevelProgress(500)).toMatchObject({ level: 2, name: "Learner", xpNeeded: 1000 });
      expect(resolveLevelProgress(1500)).toMatchObject({ level: 3, name: "Consistent Trader" });
      expect(resolveLevelProgress(3000)).toMatchObject({ level: 4, name: "Risk Protector" });
      expect(resolveLevelProgress(6000)).toMatchObject({ level: 5, name: "Disciplined Trader" });
      expect(resolveLevelProgress(10000)).toMatchObject({ level: 6, name: "Elite Trader" });
      expect(resolveLevelProgress(20000)).toMatchObject({ level: 7, name: "Master Trader" });
      expect(resolveLevelProgress(40000)).toMatchObject({ level: 8, name: "Legend", xpNeeded: 0, progressPct: 100 });
    });

    it("never rewards deposits, volume, high lots, or profit size", () => {
      expect(BANNED_XP_ACTIVITIES.has("DEPOSIT")).toBe(true);
      expect(BANNED_XP_ACTIVITIES.has("VOLUME")).toBe(true);
      expect(BANNED_XP_ACTIVITIES.has("HIGH_LOT")).toBe(true);
      expect(BANNED_XP_ACTIVITIES.has("PROFIT_AMOUNT")).toBe(true);
      expect(DEFAULT_XP_REWARDS.PRE_MARKET_PLAN).toBe(20);
      expect(DAILY_XP_CAP_DEFAULT).toBe(250);
    });
  });

  describe("Discipline Score Engine", () => {
    it("enforces sample guard for insufficient history instead of awarding fake 100", () => {
      const res = computeDisciplineScoreBreakdown({
        trades: [
          {
            id: "t1",
            symbol: "XAUUSD",
            profit: 120,
            stop_loss: 2600,
            closed_at: "2026-12-01T10:00:00Z",
          },
        ],
        timeZone: "UTC",
        referenceDate: new Date("2026-12-02T12:00:00Z"),
      });

      expect(res.confidenceLevel).toBe("INSUFFICIENT");
      expect(res.overallScore).toBeLessThanOrEqual(82);
      expect(res.pillars.planAdherence.score).toBeNull(); // missing plan is not penalized as 0
    });

    it("penalizes Risk Guard breaches, missing SL, and <15m revenge re-entries across 10+ sessions", () => {
      const trades = Array.from({ length: 12 }, (_, idx) => {
        const day = String(idx + 1).padStart(2, "0");
        return {
          id: `t-${idx}`,
          symbol: "EURUSD",
          lot_size: idx === 5 ? 0.5 : 0.25,
          profit: idx === 4 ? -40 : 35,
          stop_loss: idx >= 10 ? 0 : 1.05,
          opened_at: idx === 5 ? "2026-11-05T10:05:00Z" : `2026-11-${day}T09:00:00Z`,
          closed_at: idx === 4 ? "2026-11-05T10:00:00Z" : `2026-11-${day}T11:00:00Z`,
        };
      });

      const res = computeDisciplineScoreBreakdown({
        trades,
        breaches: [{ breach_type: "MAX_DAILY_LOSS", created_at: "2026-11-05T10:10:00Z" }],
        plans: [
          {
            plan_date: "2026-11-01",
            bias: "bullish",
            focus_pairs: ["EURUSD"],
            max_trades: 3,
            checklist: { news: true, htf: true, risk: true, mindset: true },
          },
        ],
        riskConfig: { maxLotSize: 1.0, maxTradesPerDay: 4 },
        timeZone: "UTC",
        referenceDate: new Date("2026-11-20T12:00:00Z"),
      });

      expect(res.confidenceLevel).toBe("HIGH");
      expect(res.pillars.riskManagement.score).toBe(88);
      expect(res.pillars.stopLoss.score).toBe(83);
      expect(res.pillars.emotionalControl.score).toBeLessThan(100);
      expect(res.recommendations.length).toBeGreaterThan(0);
    });
  });

  describe("Three Independent Streaks & Timezone Engine", () => {
    it("formats calendar dates in configured user timezone", () => {
      // 2026-12-01 20:30 UTC is already 2026-12-02 02:00 in Asia/Kolkata (+05:30)
      const iso = "2026-12-01T20:30:00Z";
      expect(formatDateInTimezone(iso, "UTC")).toBe("2026-12-01");
      expect(formatDateInTimezone(iso, "Asia/Kolkata")).toBe("2026-12-02");
    });

    it("bridges weekends and planned rest days without breaking active streaks", () => {
      // Mon 2026-11-30, Fri 2026-11-27, Thu 2026-11-26 (bridge Sat/Sun 28-29 + Tue 2026-12-01 rest day)
      const res = computeThreeStreaks({
        trades: [
          { id: "1", symbol: "XAUUSD", profit: 20, stop_loss: 2500, closed_at: "2026-11-26T12:00:00Z" },
          { id: "2", symbol: "XAUUSD", profit: 15, stop_loss: 2500, closed_at: "2026-11-27T12:00:00Z" },
          { id: "3", symbol: "XAUUSD", profit: 30, stop_loss: 2500, closed_at: "2026-11-30T12:00:00Z" },
        ],
        journals: [
          { entry_date: "2026-11-26", entry_type: "daily" },
          { entry_date: "2026-11-27", entry_type: "daily" },
          { entry_date: "2026-11-30", entry_type: "daily" },
        ],
        plannedRestDates: ["2026-12-01"],
        timeZone: "UTC",
        referenceDate: new Date("2026-12-02T10:00:00Z"),
      });

      expect(res.disciplineCurrent).toBe(3);
      expect(res.journalCurrent).toBe(3);
      expect(res.riskCurrent).toBe(3);
      expect(STREAK_MILESTONES.map((m) => m.days)).toEqual([3, 7, 14, 21, 30, 60, 100]);
    });
  });

  describe("Achievements Engine", () => {
    it("computes accurate lock/unlock progression across all 9 badges", () => {
      const discipline = computeDisciplineScoreBreakdown({
        trades: [],
        timeZone: "UTC",
        referenceDate: new Date("2026-12-02T10:00:00Z"),
      });
      const streaks = computeThreeStreaks({
        trades: [],
        timeZone: "UTC",
        referenceDate: new Date("2026-12-02T10:00:00Z"),
      });

      const badges = computeAchievements({
        discipline,
        streaks,
        totalPlansCount: 5,
        totalJournalsCount: 12,
        totalVerifiedTradesCount: 100,
        recentBreachesCount: 0,
      });

      expect(badges).toHaveLength(9);
      expect(badges.find((b) => b.id === "first_100_trades")?.unlocked).toBe(true);
      // 100 trades without verified high-sample score must NOT unlock Discipline Champion
      expect(badges.find((b) => b.id === "discipline_champion")?.unlocked).toBe(false);
      expect(badges.find((b) => b.id === "plan_master")).toMatchObject({
        progressCurrent: 5,
        progressTarget: 20,
        unlocked: false,
      });
    });
  });
});
