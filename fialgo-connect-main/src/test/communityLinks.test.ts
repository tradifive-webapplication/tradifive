// @vitest-environment node
import { describe, it, expect } from "vitest";
import fs from "node:fs";
import path from "node:path";
import {
  DEFAULT_TRADIFIVE_DISCORD_URL,
  normalizeDiscordInviteUrl,
} from "@/lib/communityLinks";

describe("TradiFive Discord community showcase", () => {
  it("normalizes invite codes, URLs, and rejects unsafe protocols", () => {
    expect(normalizeDiscordInviteUrl("")).toBe(DEFAULT_TRADIFIVE_DISCORD_URL);
    expect(normalizeDiscordInviteUrl(null)).toBe(DEFAULT_TRADIFIVE_DISCORD_URL);
    expect(normalizeDiscordInviteUrl("tradifive-pro")).toBe("https://discord.gg/tradifive-pro");
    expect(normalizeDiscordInviteUrl("discord.gg/abc123")).toBe("https://discord.gg/abc123");
    expect(normalizeDiscordInviteUrl("https://discord.gg/custom")).toBe("https://discord.gg/custom");
    expect(normalizeDiscordInviteUrl("javascript:alert(1)")).toBe(DEFAULT_TRADIFIVE_DISCORD_URL);
  });

  it("wires official Discord CTAs across Landing, Footer, Contact, Bottom Bar, and Home (not Sidebar nav)", () => {
    const root = process.cwd();
    const filesToCheck = [
      "src/pages/Landing.tsx",
      "src/components/PublicFooter.tsx",
      "src/pages/ContactPublic.tsx",
      "src/components/FloatingHelpButton.tsx",
      "src/pages/Home.tsx",
    ];
    for (const rel of filesToCheck) {
      const content = fs.readFileSync(path.resolve(root, rel), "utf8");
      expect(content).toContain("useTradifiveDiscordUrl");
      expect(content).toContain("DiscordLogoIcon");
    }
    const sidebarContent = fs.readFileSync(path.resolve(root, "src/components/AppSidebar.tsx"), "utf8");
    expect(sidebarContent).not.toContain("useTradifiveDiscordUrl");
    expect(sidebarContent).not.toContain("DiscordLogoIcon");
  });
});
