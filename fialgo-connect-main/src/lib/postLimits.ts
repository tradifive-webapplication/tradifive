import { supabase } from "@/lib/supabase";

export interface DailyPostLimitResult {
  reached: boolean;
  count: number;
  dayStartIso: string;
  dayEndIso: string;
}

/**
 * Computes the half-open local calendar day window `[dayStartIso, dayEndIso)`
 * for `referenceDate` (defaults to now). Using an upper bound prevents future
 * scheduled posts from counting against today's allowance.
 */
export function getLocalDayWindowIso(referenceDate: Date = new Date()): {
  dayStartIso: string;
  dayEndIso: string;
} {
  const validDate = Number.isNaN(referenceDate.getTime()) ? new Date() : referenceDate;
  const dayStart = new Date(validDate);
  dayStart.setHours(0, 0, 0, 0);

  const dayEnd = new Date(dayStart);
  dayEnd.setDate(dayEnd.getDate() + 1);

  return {
    dayStartIso: dayStart.toISOString(),
    dayEndIso: dayEnd.toISOString(),
  };
}

/**
 * Checks whether a user on a capped plan has already used their feed-post
 * allowance for the target local calendar day. Excludes stories so sharing a
 * story does not block publishing a feed post.
 */
export async function checkDailyFeedPostLimit(params: {
  userId: string;
  dailyPostLimit: number;
  isStarter: boolean;
  targetDate?: Date;
}): Promise<DailyPostLimitResult> {
  const { userId, dailyPostLimit, isStarter, targetDate = new Date() } = params;
  const { dayStartIso, dayEndIso } = getLocalDayWindowIso(targetDate);

  if (!isStarter || !Number.isFinite(dailyPostLimit) || !userId) {
    return { reached: false, count: 0, dayStartIso, dayEndIso };
  }

  try {
    const { count, error } = await supabase
      .from("social_posts")
      .select("id", { count: "exact", head: true })
      .eq("user_id", userId)
      .or("post_type.is.null,post_type.neq.story")
      .gte("created_at", dayStartIso)
      .lt("created_at", dayEndIso);

    if (error) {
      console.warn("Daily post limit check returned an error:", error);
      return { reached: false, count: 0, dayStartIso, dayEndIso };
    }

    const used = count ?? 0;
    return {
      reached: used >= dailyPostLimit,
      count: used,
      dayStartIso,
      dayEndIso,
    };
  } catch (err) {
    console.warn("Daily post limit check failed:", err);
    return { reached: false, count: 0, dayStartIso, dayEndIso };
  }
}

export function getDailyPostLimitToastMessage(targetDate?: Date): {
  title: string;
  description: string;
} {
  const isToday =
    !targetDate ||
    getLocalDayWindowIso(targetDate).dayStartIso === getLocalDayWindowIso(new Date()).dayStartIso;

  return {
    title: "Daily post limit reached (1/day)",
    description: isToday
      ? "Standard allows 1 feed post per day (resets at 12:00 AM). Upgrade to Pro for unlimited posts."
      : "Standard allows 1 scheduled feed post for that date. Upgrade to Pro for unlimited posts.",
  };
}
