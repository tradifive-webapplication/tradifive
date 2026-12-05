export interface CardPrivacySettings {
  show_location: boolean;
  show_trades: boolean;
  show_winrate: boolean;
  show_roi: boolean;
  show_avg_rr: boolean;
  show_streak: boolean;
  show_performance: boolean;
  show_ai_analysis: boolean;
  show_followers: boolean;
  show_calendar: boolean;
  is_private: boolean;
  account_type: string;
  [key: string]: unknown;
}

export interface CardTogglesState {
  trades: boolean;
  winRate: boolean;
  roi: boolean;
  avgRR: boolean;
  streak: boolean;
  tradingPerformance: boolean;
  aiAnalysis: boolean;
  followers: boolean;
  calendar: boolean;
  [key: string]: boolean;
}

/**
 * Default-off privacy contract:
 * "All off until you turn them on. Only what you switch on is shown or shared."
 */
export const DEFAULT_CARD_PRIVACY: CardPrivacySettings = {
  show_location: true,
  show_trades: false,
  show_winrate: false,
  show_roi: false,
  show_avg_rr: false,
  show_streak: false,
  show_performance: false,
  show_ai_analysis: false,
  show_followers: false,
  show_calendar: false,
  is_private: false,
  account_type: "personal",
};

export const PRIVACY_TO_TOGGLE_KEY: Record<string, keyof CardTogglesState> = {
  show_trades: "trades",
  show_winrate: "winRate",
  show_roi: "roi",
  show_avg_rr: "avgRR",
  show_streak: "streak",
  show_performance: "tradingPerformance",
  show_ai_analysis: "aiAnalysis",
  show_followers: "followers",
  show_calendar: "calendar",
};

export const TOGGLE_TO_PRIVACY_KEY: Record<string, keyof CardPrivacySettings> = {
  trades: "show_trades",
  winRate: "show_winrate",
  roi: "show_roi",
  avgRR: "show_avg_rr",
  streak: "show_streak",
  tradingPerformance: "show_performance",
  aiAnalysis: "show_ai_analysis",
  followers: "show_followers",
  calendar: "show_calendar",
};

export function cardTogglesFromPrivacy(
  privacy?: Partial<CardPrivacySettings> | Record<string, any> | null
): CardTogglesState {
  return {
    trades: privacy?.show_trades === true,
    winRate: privacy?.show_winrate === true,
    roi: privacy?.show_roi === true,
    avgRR: privacy?.show_avg_rr === true,
    streak: privacy?.show_streak === true,
    tradingPerformance: privacy?.show_performance === true,
    aiAnalysis: privacy?.show_ai_analysis === true,
    followers: privacy?.show_followers === true,
    calendar: privacy?.show_calendar === true,
  };
}

/**
 * Resolves authoritative card privacy by merging defaults (all off) ->
 * optional local fallback -> Supabase auth user_metadata.card_privacy ->
 * explicit boolean columns on `profiles` row.
 */
export function mergeCardPrivacy(options: {
  localPrivacy?: Record<string, any> | null;
  authMetadataPrivacy?: Record<string, any> | null;
  profileRow?: Record<string, any> | null;
}): CardPrivacySettings {
  const { localPrivacy, authMetadataPrivacy, profileRow } = options;

  const merged: CardPrivacySettings = {
    ...DEFAULT_CARD_PRIVACY,
    ...(localPrivacy || {}),
    ...(authMetadataPrivacy || {}),
  };

  if (profileRow) {
    if (typeof profileRow.account_type === "string" && profileRow.account_type) {
      merged.account_type = profileRow.account_type;
    }
    if (typeof profileRow.show_trades === "boolean") merged.show_trades = profileRow.show_trades;
    if (typeof profileRow.show_winrate === "boolean") merged.show_winrate = profileRow.show_winrate;
    if (typeof profileRow.show_roi === "boolean") merged.show_roi = profileRow.show_roi;
    if (typeof profileRow.show_streak === "boolean") merged.show_streak = profileRow.show_streak;
    if (typeof profileRow.show_portfolio === "boolean") {
      merged.show_performance = profileRow.show_portfolio;
    }
    if (typeof profileRow.is_private === "boolean") merged.is_private = profileRow.is_private;
  }

  return merged;
}
