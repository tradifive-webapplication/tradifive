// @vitest-environment node
import { describe, it, expect, vi, beforeEach } from "vitest";
import fs from "node:fs";
import path from "node:path";

const mockState = vi.hoisted(() => ({
  calls: [] as Array<{ method: string; args: unknown[] }>,
  result: { count: 0 as number | null, error: null as unknown },
}));

vi.mock("@/lib/supabase", () => {
  const builder = {
    select: (...args: unknown[]) => {
      mockState.calls.push({ method: "select", args });
      return builder;
    },
    eq: (...args: unknown[]) => {
      mockState.calls.push({ method: "eq", args });
      return builder;
    },
    or: (...args: unknown[]) => {
      mockState.calls.push({ method: "or", args });
      return builder;
    },
    gte: (...args: unknown[]) => {
      mockState.calls.push({ method: "gte", args });
      return builder;
    },
    lt: (...args: unknown[]) => {
      mockState.calls.push({ method: "lt", args });
      return Promise.resolve(mockState.result);
    },
  };

  return {
    supabase: {
      from: (table: string) => {
        mockState.calls.push({ method: "from", args: [table] });
        return builder;
      },
    },
  };
});

import {
  checkDailyFeedPostLimit,
  getDailyPostLimitToastMessage,
  getLocalDayWindowIso,
} from "../lib/postLimits";

describe("Daily post limits and PurchaseCreditsModal contract", () => {
  beforeEach(() => {
    mockState.calls = [];
    mockState.result = { count: 0, error: null };
  });

  it("computes a strict 24h local calendar window [dayStart, dayEnd)", () => {
    const ref = new Date(2026, 11, 1, 14, 30, 0);
    const { dayStartIso, dayEndIso } = getLocalDayWindowIso(ref);
    const startMs = Date.parse(dayStartIso);
    const endMs = Date.parse(dayEndIso);

    expect(endMs - startMs).toBe(24 * 60 * 60 * 1000);
    expect(ref.getTime()).toBeGreaterThanOrEqual(startMs);
    expect(ref.getTime()).toBeLessThan(endMs);

    const yesterday = new Date(2026, 10, 30, 23, 59, 59).getTime();
    const tomorrow = new Date(2026, 11, 2, 0, 0, 0).getTime();
    expect(yesterday).toBeLessThan(startMs);
    expect(tomorrow).toBe(endMs);
  });

  it("excludes stories and bounds both ends of the target day in Supabase query", async () => {
    mockState.result = { count: 1, error: null };
    const ref = new Date(2026, 11, 1, 19, 0, 0);

    const res = await checkDailyFeedPostLimit({
      userId: "user-123",
      dailyPostLimit: 1,
      isStarter: true,
      targetDate: ref,
    });

    expect(res.reached).toBe(true);
    expect(res.count).toBe(1);
    expect(mockState.calls).toContainEqual({ method: "from", args: ["social_posts"] });
    expect(mockState.calls).toContainEqual({
      method: "or",
      args: ["post_type.is.null,post_type.neq.story"],
    });
    expect(mockState.calls.some((c) => c.method === "gte" && c.args[0] === "created_at")).toBe(true);
    expect(mockState.calls.some((c) => c.method === "lt" && c.args[0] === "created_at")).toBe(true);
  });

  it("allows unlimited plans without querying Supabase and fails open on DB errors", async () => {
    const proRes = await checkDailyFeedPostLimit({
      userId: "user-123",
      dailyPostLimit: Infinity,
      isStarter: false,
    });
    expect(proRes.reached).toBe(false);
    expect(mockState.calls).toHaveLength(0);

    mockState.result = { count: null, error: { message: "network timeout" } };
    const errRes = await checkDailyFeedPostLimit({
      userId: "user-123",
      dailyPostLimit: 1,
      isStarter: true,
    });
    expect(errRes.reached).toBe(false);
  });

  it("formats clear reset copy for today vs scheduled future dates", () => {
    expect(getDailyPostLimitToastMessage().description).toContain("resets at 12:00 AM");
    const nextWeek = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000);
    expect(getDailyPostLimitToastMessage(nextWeek).description).toContain("scheduled feed post");
  });

  it("allows unlimited daily feed posts for Standard (starter), Pro, and Elite plans", async () => {
    const { DAILY_POST_LIMITS } = await import("../hooks/usePlan");
    expect(DAILY_POST_LIMITS.starter).toBe(Infinity);
    expect(DAILY_POST_LIMITS.pro).toBe(Infinity);
    expect(DAILY_POST_LIMITS.elite).toBe(Infinity);

    const starterUnlimited = await checkDailyFeedPostLimit({
      userId: "user-123",
      dailyPostLimit: DAILY_POST_LIMITS.starter,
      isStarter: true,
    });
    expect(starterUnlimited.reached).toBe(false);

    const createModalSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/CreatePostModal.tsx"),
      "utf8"
    );
    expect(createModalSrc).not.toContain("checkDailyFeedPostLimit");

    const homeSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/pages/Home.tsx"),
      "utf8"
    );
    expect(homeSrc).not.toContain("checkDailyFeedPostLimit");
  });

  it("PurchaseCreditsModal uses valid usePlan() properties instead of undefined limits", () => {
    const modalSource = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/PurchaseCreditsModal.tsx"),
      "utf8"
    );
    expect(modalSource).not.toMatch(/limits\.aiCreditsPerDay/);
    expect(modalSource).not.toMatch(/const\s*\{[^}]*\blimits\b[^}]*\}\s*=\s*usePlan\(\)/);
    expect(modalSource).toMatch(/const\s*\{[^}]*\baiCredits\b[^}]*\}\s*=\s*usePlan\(\)/);
  });
});
