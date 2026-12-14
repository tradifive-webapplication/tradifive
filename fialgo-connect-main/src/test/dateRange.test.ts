// @vitest-environment node
import { describe, it, expect } from "vitest";
import {
  computeRangeEndBalance,
  filterTradesByDateRange,
  formatDateRangeLabel,
  resolveDateRangeBounds,
} from "@/lib/dateRange";

describe("journal dateRange utilities", () => {
  const refNow = new Date(2026, 11, 14, 12, 30, 0); // Dec 14, 2026

  it("resolves preset bounds cleanly", () => {
    expect(resolveDateRangeBounds("today", null, null, refNow)).toEqual({
      preset: "today",
      from: "2026-12-14",
      to: "2026-12-14",
    });
    expect(resolveDateRangeBounds("yesterday", null, null, refNow)).toEqual({
      preset: "yesterday",
      from: "2026-12-13",
      to: "2026-12-13",
    });
    expect(resolveDateRangeBounds("7d", null, null, refNow)).toEqual({
      preset: "7d",
      from: "2026-12-08",
      to: "2026-12-14",
    });
    expect(resolveDateRangeBounds("this_month", null, null, refNow)).toEqual({
      preset: "this_month",
      from: "2026-12-01",
      to: "2026-12-14",
    });
    expect(resolveDateRangeBounds("last_month", null, null, refNow)).toEqual({
      preset: "last_month",
      from: "2026-11-01",
      to: "2026-11-30",
    });
  });

  it("normalizes inverted custom bounds and filters trades inclusively", () => {
    const custom = resolveDateRangeBounds("custom", "2026-12-12", "2026-12-07");
    expect(custom).toEqual({
      preset: "custom",
      from: "2026-12-07",
      to: "2026-12-12",
    });
    expect(formatDateRangeLabel(custom)).toBe("Dec 7 – Dec 12");

    const trades = [
      { id: "d6", profit: 50, closed_at: "2026-12-06T12:00:00" },
      { id: "d7", profit: 100, closed_at: "2026-12-07T09:00:00" },
      { id: "d12", profit: 200, closed_at: "2026-12-12T22:00:00" },
      { id: "d13", profit: -900, closed_at: "2026-12-13T15:00:00" },
    ];

    const filtered = filterTradesByDateRange(trades, custom);
    expect(filtered.map((t) => t.id)).toEqual(["d7", "d12"]);
  });

  it("computes historical ending balance as of range.to", () => {
    const trades = [
      { id: "d12", profit: 300, closed_at: "2026-12-12T10:00:00" },
      { id: "d13", profit: -500, closed_at: "2026-12-13T10:00:00" },
    ];
    const cashflows = [
      { id: "cf14", profit: -100, closed_at: "2026-12-14T10:00:00" },
    ];
    const range = resolveDateRangeBounds("custom", "2026-12-07", "2026-12-12");
    // Current live balance is $4,000; after Dec 12 there was -500 trade + -100 withdrawal = -600 delta
    // So Dec 12 ending balance was 4000 - (-600) = 4600
    expect(computeRangeEndBalance(4000, trades, cashflows, range)).toBe(4600);
  });
});
