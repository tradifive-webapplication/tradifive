import { useEffect, useState } from "react";
import { readSystemSetting } from "@/lib/systemSettings";

export const DEFAULT_TRADIFIVE_DISCORD_URL = "https://discord.gg/tradifive";

let cachedDiscordUrl: string | null = null;
let inflightLookup: Promise<string> | null = null;

export function normalizeDiscordInviteUrl(raw?: string | null): string {
  const clean = String(raw || "").trim();
  if (!clean) return DEFAULT_TRADIFIVE_DISCORD_URL;

  const lower = clean.toLowerCase();
  if (
    lower.startsWith("javascript:") ||
    lower.startsWith("data:") ||
    lower.startsWith("vbscript:")
  ) {
    return DEFAULT_TRADIFIVE_DISCORD_URL;
  }

  if (/^https?:\/\//i.test(clean)) {
    return clean;
  }

  if (lower.startsWith("discord.gg/") || lower.startsWith("discord.com/")) {
    return `https://${clean}`;
  }

  const sanitizedCode = clean.replace(/^\/+/, "").replace(/\s+/g, "");
  return sanitizedCode
    ? `https://discord.gg/${sanitizedCode}`
    : DEFAULT_TRADIFIVE_DISCORD_URL;
}

async function resolveDiscordUrl(): Promise<string> {
  if (cachedDiscordUrl) return cachedDiscordUrl;
  if (inflightLookup) return inflightLookup;

  inflightLookup = (async () => {
    try {
      const [communityCfg, globalCfg] = await Promise.all([
        readSystemSetting<Record<string, any>>("community_links"),
        readSystemSetting<Record<string, any>>("global_settings"),
      ]);
      const raw =
        communityCfg?.discord_url ||
        communityCfg?.discordUrl ||
        globalCfg?.discord_url ||
        globalCfg?.discordUrl ||
        "";
      const resolved = normalizeDiscordInviteUrl(raw);
      cachedDiscordUrl = resolved;
      return resolved;
    } catch {
      return DEFAULT_TRADIFIVE_DISCORD_URL;
    } finally {
      inflightLookup = null;
    }
  })();

  return inflightLookup;
}

export function useTradifiveDiscordUrl(): string {
  const [url, setUrl] = useState<string>(
    () => cachedDiscordUrl || DEFAULT_TRADIFIVE_DISCORD_URL
  );

  useEffect(() => {
    let cancelled = false;
    resolveDiscordUrl().then((nextUrl) => {
      if (!cancelled && nextUrl && nextUrl !== url) {
        setUrl(nextUrl);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [url]);

  return url;
}
