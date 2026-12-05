export type PricingFeatureItem =
  | { type: "header"; text: string }
  | { type: "feature"; text: string; included: boolean; isLimitation?: boolean; tooltip?: string };

export const STARTER_PLAN_FEATURES: PricingFeatureItem[] = [
  { type: "header", text: "Includes" },
  { type: "feature", text: "Manual trade logging & CSV import", included: true },
  { type: "feature", text: "Basic Journal, Calendar & P&L tracking", included: true },
  { type: "feature", text: "Home Feed: Unlimited posts · 3 Watchlist pairs", included: true },
  { type: "feature", text: "Create 1 Public Channel & join all public", included: true },
  { type: "feature", text: "5 AI Coach chats/day", included: true },
  { type: "feature", text: "Basic daily loss limit alert (manual)", included: true },
  { type: "feature", text: "Refer & Earn recurring monthly commission", included: true },
  { type: "header", text: "Limitations" },
  { type: "feature", text: "No live MT5 / broker auto-sync", included: false, isLimitation: true },
  { type: "feature", text: "No Home layout customization or Privacy Hide", included: false, isLimitation: true },
  { type: "feature", text: "No Private channels, Competitions, or Push alerts", included: false, isLimitation: true },
];

export const PRO_PLAN_FEATURES: PricingFeatureItem[] = [
  { type: "header", text: "Broker & Journal" },
  { type: "feature", text: "1 Live MT5 Account (Auto-sync + Verified)", included: true },
  { type: "feature", text: "Full Smart Journal + Chart Screenshots", included: true },
  { type: "feature", text: "Balance Privacy Hide & PDF Statement Exports", included: true },
  { type: "header", text: "Home, Community & AI" },
  { type: "feature", text: "Unlimited posts · Unlimited Watchlist pairs", included: true },
  { type: "feature", text: "Customize Home Page Layout (show/hide widgets)", included: true },
  {
    type: "feature",
    text: "50 AI Coach credits/day + Live trade review",
    included: true,
    tooltip: "1 credit = 1 trade analysis or coaching action",
  },
  { type: "feature", text: "Revenge-Trade Shield & Loss Cooldowns", included: true },
  { type: "header", text: "Alerts & Channels" },
  { type: "feature", text: "Basic Alerts (In-app & Browser Push)", included: true },
  { type: "feature", text: "Create up to 3 Private or Public Channels", included: true },
  { type: "feature", text: "Join 1 Competition/month + Refer & Earn", included: true },
];

export const ELITE_PLAN_FEATURES: PricingFeatureItem[] = [
  { type: "header", text: "Scale & Automation" },
  { type: "feature", text: "Up to 3 Live MT5 Accounts (Multi-sync)", included: true },
  { type: "feature", text: "Full Risk Guard (Strategy Kill-Switch & News Lock)", included: true },
  { type: "feature", text: "AI Auto-Trade (Coming Soon · Early Access)", included: true },
  { type: "header", text: "Mentorship & Reach" },
  { type: "feature", text: "Unlimited VIP & Paid Signal Channels", included: true },
  { type: "feature", text: "Mentor Account Monitoring & Shared Workspace", included: true },
  { type: "feature", text: "Verified Elite Badge + Priority Feed Reach", included: true },
  { type: "header", text: "AI Power & Instant Alerts" },
  { type: "feature", text: "150 AI Coach credits/day + Weekly AI PDF Review", included: true },
  { type: "feature", text: "Instant Telegram & WhatsApp Alerts", included: true },
  { type: "feature", text: "Join 2 Competitions/month (2x XP rewards)", included: true },
  { type: "feature", text: "24/7 VIP Support + Refer & Earn Commission", included: true },
];

export function getPlanIncludedFeatures(plan: string): PricingFeatureItem[] {
  const normalized = String(plan || "starter").toLowerCase();
  if (normalized === "elite") return ELITE_PLAN_FEATURES;
  if (normalized === "pro") return PRO_PLAN_FEATURES;
  return STARTER_PLAN_FEATURES.filter((item) => item.type === "header" || item.included);
}
