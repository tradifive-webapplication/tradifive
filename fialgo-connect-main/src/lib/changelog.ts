import { getSystemSetting } from "./systemSettings";

export type ChangelogCategory = "feature" | "improved" | "fix";

export interface ChangelogEntry {
  id: string;
  version: string;
  title: string;
  summary: string;
  date: string; // ISO YYYY-MM-DD
  category: ChangelogCategory;
  highlights: string[];
  linkLabel?: string;
  linkTo?: string;
}

export const SEEN_CHANGELOG_KEY = "tradifive_seen_changelog_id";

export const DEFAULT_CHANGELOG_RELEASES: ChangelogEntry[] = [
  {
    id: "v2.5.0-mt5-sync-tour-2fa",
    version: "v2.5",
    title: "Live MT5 Sync, Multi-Account Switcher, 7 Languages & App Tour",
    summary:
      "Major upgrade across live broker syncing, Dashboard analytics, multi-language support, interactive onboarding, and account security for all traders.",
    date: "2026-12-03",
    category: "feature",
    highlights: [
      "Fixed automatic MT5 trade & cashflow sync plus a one-click Sync button directly on the Dashboard",
      "Corner MT5 Account Switcher for Elite traders managing up to 3 live MT5 accounts",
      "Tighter Cumulative P&L Y-axis scaling, smooth cursor tracking, and Deposits/Withdrawals focus",
      "Instagram Story Trade Share Card with TradiFive logo, verified badge & your referral link (manual trades only deletable in Journal)",
      "First-time Interactive App Tour on desktop (replay anytime in Settings → App Tour)",
      "Full 7-language UI & AI Coach support (Hindi, Kannada, Marathi, Telugu, Spanish, Chinese, French)",
      "Authenticator 2FA verification enforced on sign-in, green Verified Badge for Elite accounts, and working Support Desk & feed media uploads",
    ],
    linkLabel: "Open Dashboard",
    linkTo: "/dashboard",
  },
  {
    id: "v2.4.0-changelog-whats-new",
    version: "v2.4",
    title: "Public Changelog & In-App What's New Feed",
    summary:
      "Never miss a product drop. Every new feature, improvement, and fix is now tracked in a dedicated public Changelog and synced directly into your in-app What's New feed.",
    date: "2026-12-01",
    category: "feature",
    highlights: [
      "Public /changelog timeline with category filters (New, Improved, Fixes)",
      "In-app What's New feed inside Notifications + top bar indicator for active traders",
      "Real-time release publishing directly from the TradiFive admin console",
    ],
    linkLabel: "Open Notifications",
    linkTo: "/notifications",
  },
  {
    id: "v2.3.5-dark-mode-profile-polish",
    version: "v2.3.5",
    title: "Dark Mode Contrast, X-Style Profile & Mobile Polish",
    summary:
      "Refined mobile dark-theme button contrast across Settings and navigation, upgraded public/personal Profiles with an X-style layout, and cleaned up mobile header breadcrumbs.",
    date: "2026-12-01",
    category: "improved",
    highlights: [
      "Fixed white-on-white tactile buttons in Dark Mode Settings tabs",
      "Clean X-style Profile header with working 3-dot Share, Copy Link, and Edit menu",
      "Readable mobile header breadcrumbs (Post instead of raw IDs)",
      "Cleaner social feed timestamps ('now' instead of raw date fragments) and action menus",
    ],
    linkLabel: "View Profile",
    linkTo: "/profile",
  },
  {
    id: "v2.3.0-ai-coach-quota-support",
    version: "v2.3",
    title: "Sharper AI Coach, Credit Reset Banner & Floating Support Desk",
    summary:
      "Upgraded TradiFive AI Coach to respond more concisely with structured trading insights, added a live IST midnight reset countdown when credits finish, and launched a unified Support Desk.",
    date: "2026-11-30",
    category: "feature",
    highlights: [
      "Rebuilt floating Mini AI Coach and Support Desk drawer with crisp bottom-right docking",
      "Out-of-credits card now displays your exact credit quota and midnight IST reset time",
      "Structured, human-readable AI Coach responses tuned for fast execution review",
    ],
    linkLabel: "Open AI Coach",
    linkTo: "/ai-coach",
  },
  {
    id: "v2.2.0-prop-firm-risk-guard",
    version: "v2.2",
    title: "Prop-Firm Risk Guard & Discipline Journal",
    summary:
      "Real-time daily drawdown tracking, session lockouts, and psychology-tagged trade journaling built to protect funded accounts before emotions take over.",
    date: "2026-11-24",
    category: "feature",
    highlights: [
      "Pre-trade Risk Guard limits for daily max loss and max consecutive losses",
      "Live Risk Guard telemetry synced cleanly across dashboard cards and mobile nav",
      "Full trade log filters, CSV backup export, and weekly reflection templates",
    ],
    linkLabel: "Open Risk Guard",
    linkTo: "/risk-guard",
  },
];

function normalizeCategory(raw: unknown): ChangelogCategory {
  if (raw === "feature" || raw === "improved" || raw === "fix") return raw;
  return "feature";
}

function normalizeEntry(item: unknown, idx: number): ChangelogEntry | null {
  if (!item || typeof item !== "object") return null;
  const obj = item as Record<string, unknown>;
  const title = typeof obj.title === "string" ? obj.title.trim() : "";
  const summary = typeof obj.summary === "string" ? obj.summary.trim() : "";
  if (!title || !summary) return null;

  const id =
    typeof obj.id === "string" && obj.id.trim()
      ? obj.id.trim()
      : `release-${idx}-${title.toLowerCase().replace(/[^a-z0-9]+/g, "-").slice(0, 24)}`;

  const highlights = Array.isArray(obj.highlights)
    ? obj.highlights.filter((h): h is string => typeof h === "string" && h.trim().length > 0)
    : [];

  return {
    id,
    version: typeof obj.version === "string" && obj.version.trim() ? obj.version.trim() : "Update",
    title,
    summary,
    date: typeof obj.date === "string" && obj.date.trim() ? obj.date.trim() : new Date().toISOString().slice(0, 10),
    category: normalizeCategory(obj.category),
    highlights,
    linkLabel: typeof obj.linkLabel === "string" && obj.linkLabel.trim() ? obj.linkLabel.trim() : undefined,
    linkTo: typeof obj.linkTo === "string" && obj.linkTo.trim() ? obj.linkTo.trim() : undefined,
  };
}

export async function fetchChangelogReleases(): Promise<ChangelogEntry[]> {
  try {
    const raw = await getSystemSetting<unknown>("changelog_releases");
    const list = Array.isArray(raw)
      ? raw
      : raw && typeof raw === "object" && Array.isArray((raw as { entries?: unknown[] }).entries)
        ? (raw as { entries: unknown[] }).entries
        : null;

    if (!list || list.length === 0) {
      return DEFAULT_CHANGELOG_RELEASES;
    }

    const customEntries = list
      .map((item, idx) => normalizeEntry(item, idx))
      .filter((entry): entry is ChangelogEntry => entry !== null);

    if (customEntries.length === 0) {
      return DEFAULT_CHANGELOG_RELEASES;
    }

    // Merge custom entries with defaults, deduplicating by id and keeping newest date first
    const seenIds = new Set(customEntries.map((e) => e.id));
    const merged = [
      ...customEntries,
      ...DEFAULT_CHANGELOG_RELEASES.filter((d) => !seenIds.has(d.id)),
    ];

    return merged.sort((a, b) => (b.date > a.date ? 1 : b.date < a.date ? -1 : 0));
  } catch {
    return DEFAULT_CHANGELOG_RELEASES;
  }
}

export function formatMajorAppVersion(rawVersion?: string): string {
  const clean = String(rawVersion || DEFAULT_CHANGELOG_RELEASES[0]?.version || "v2.5").trim();
  const match = clean.match(/^v?(\d+\.\d+)/i);
  return match ? `v${match[1]}` : clean.startsWith("v") || clean.startsWith("V") ? clean : `v${clean}`;
}

export const CURRENT_APP_VERSION = formatMajorAppVersion(DEFAULT_CHANGELOG_RELEASES[0]?.version);

export function getLatestMajorVersion(entries: ChangelogEntry[] = DEFAULT_CHANGELOG_RELEASES): string {
  const majorEntry = entries.find((e) => e.category === "feature") || entries[0];
  return formatMajorAppVersion(majorEntry?.version);
}

export function getLatestChangelogId(entries: ChangelogEntry[] = DEFAULT_CHANGELOG_RELEASES): string {
  return entries[0]?.id ?? DEFAULT_CHANGELOG_RELEASES[0].id;
}

export function hasUnseenChangelog(entries: ChangelogEntry[] = DEFAULT_CHANGELOG_RELEASES): boolean {
  if (typeof window === "undefined") return false;
  try {
    const seenId = window.localStorage.getItem(SEEN_CHANGELOG_KEY);
    return seenId !== getLatestChangelogId(entries);
  } catch {
    return false;
  }
}

export function markChangelogSeen(entries: ChangelogEntry[] = DEFAULT_CHANGELOG_RELEASES): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SEEN_CHANGELOG_KEY, getLatestChangelogId(entries));
    window.dispatchEvent(new CustomEvent("tradifive:changelog-seen"));
  } catch {
    // ignore storage errors
  }
}
