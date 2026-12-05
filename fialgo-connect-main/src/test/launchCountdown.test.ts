import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
import {
  LAUNCH_TARGET_ISO,
  LAUNCH_TARGET_MS,
  computeLaunchRemaining,
} from "../components/LaunchCountdown";

describe("Landing 5:55 PM IST Launch Countdown", () => {
  it("targets today 2026-12-05 at 17:55:00 +05:30 accurately", () => {
    expect(LAUNCH_TARGET_ISO).toBe("2026-12-05T17:55:00+05:30");

    // 2 hours, 15 minutes, 30 seconds before 5:55 PM IST -> 3:39:30 PM IST
    const beforeMs = new Date("2026-12-05T15:39:30+05:30").getTime();
    const res = computeLaunchRemaining(LAUNCH_TARGET_MS, beforeMs);
    expect(res.isLive).toBe(false);
    expect(res.days).toBe(0);
    expect(res.hours).toBe(2);
    expect(res.minutes).toBe(15);
    expect(res.seconds).toBe(30);
  });

  it("marks live when 5:55 PM IST is reached or passed", () => {
    const exactMs = new Date("2026-12-05T17:55:00+05:30").getTime();
    const atLaunch = computeLaunchRemaining(LAUNCH_TARGET_MS, exactMs);
    expect(atLaunch.isLive).toBe(true);
    expect(atLaunch.hours).toBe(0);
    expect(atLaunch.minutes).toBe(0);
    expect(atLaunch.seconds).toBe(0);

    const afterMs = new Date("2026-12-05T18:10:00+05:30").getTime();
    const afterLaunch = computeLaunchRemaining(LAUNCH_TARGET_MS, afterMs);
    expect(afterLaunch.isLive).toBe(true);
  });

  it("wires LaunchCountdown with vertical rolling digit animation in Landing.tsx", () => {
    const landingSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/pages/Landing.tsx"),
      "utf8"
    );
    expect(landingSrc).toContain("LaunchCountdown");
    expect(landingSrc).toContain("<LaunchCountdown onLaunchCta={onStart} />");

    const countdownSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/LaunchCountdown.tsx"),
      "utf8"
    );
    expect(countdownSrc).toContain("AnimatePresence");
    expect(countdownSrc).toContain("5:55 PM IST");
  });
});
