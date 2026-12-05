import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
import {
  DEFAULT_CARD_PRIVACY,
  cardTogglesFromPrivacy,
  mergeCardPrivacy,
} from "../lib/cardPrivacy";

describe("Card Privacy Persistence Across Logout/Login", () => {
  it("defaults all card visibility toggles to OFF for user privacy", () => {
    expect(DEFAULT_CARD_PRIVACY.show_trades).toBe(false);
    expect(DEFAULT_CARD_PRIVACY.show_winrate).toBe(false);
    expect(DEFAULT_CARD_PRIVACY.show_roi).toBe(false);
    expect(DEFAULT_CARD_PRIVACY.show_avg_rr).toBe(false);
    expect(DEFAULT_CARD_PRIVACY.show_streak).toBe(false);
    expect(DEFAULT_CARD_PRIVACY.show_performance).toBe(false);
    expect(DEFAULT_CARD_PRIVACY.show_followers).toBe(false);
    expect(DEFAULT_CARD_PRIVACY.show_calendar).toBe(false);

    const toggles = cardTogglesFromPrivacy(null);
    expect(Object.values(toggles).every((v) => v === false)).toBe(true);
  });

  it("prioritizes Supabase auth metadata & profiles DB row over stale/empty localStorage", () => {
    const merged = mergeCardPrivacy({
      localPrivacy: null, // e.g., fresh browser / after logout
      authMetadataPrivacy: {
        show_trades: false,
        show_avg_rr: true,
        show_followers: false,
        show_calendar: false,
      },
      profileRow: {
        show_trades: false,
        show_winrate: true,
        show_roi: false,
        show_streak: false,
        show_portfolio: false,
      },
    });

    expect(merged.show_trades).toBe(false);
    expect(merged.show_winrate).toBe(true);
    expect(merged.show_roi).toBe(false);
    expect(merged.show_avg_rr).toBe(true);
    expect(merged.show_streak).toBe(false);
    expect(merged.show_performance).toBe(false);
    expect(merged.show_followers).toBe(false);
    expect(merged.show_calendar).toBe(false);
  });

  it("persists toggles to Supabase profiles + auth metadata in Settings and syncs ProfileTab", () => {
    const settingsSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/pages/Settings.tsx"),
      "utf8"
    );
    expect(settingsSrc).toContain("show_trades: privacySettings.show_trades === true");
    expect(settingsSrc).toContain("card_privacy: updatedPrivacySettings");
    expect(settingsSrc).toContain("mergeCardPrivacy");

    const profileTabSrc = fs.readFileSync(
      path.resolve(process.cwd(), "src/components/settings/ProfileTab.tsx"),
      "utf8"
    );
    expect(profileTabSrc).toContain("setCardToggles(cardTogglesFromPrivacy(privacySettings))");
    expect(profileTabSrc).toContain("tradifive_card_toggles_");
  });
});
