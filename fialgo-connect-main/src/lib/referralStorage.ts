import { sanitizeReferralCode } from "./sanitize";

const PENDING_REF_STORAGE_KEY = "tradifive_pending_referral_code";

export function buildCanonicalReferralCode(
  usernameOrHandle: string | null | undefined,
  userId: string
): string {
  const clean = String(usernameOrHandle || userId.slice(0, 6))
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 8);
  return `TF-${clean || userId.slice(0, 6).toUpperCase()}`;
}

/**
 * Extracts `?ref=` from query string (if present), sanitizes it, and persists it across
 * page refreshes and OAuth redirects via both localStorage and sessionStorage.
 */
export function capturePendingReferralCode(search: string): string {
  try {
    const params = new URLSearchParams(search || "");
    const fromUrl = sanitizeReferralCode(params.get("ref") || "").toUpperCase();
    if (fromUrl && fromUrl.length >= 3) {
      localStorage.setItem(PENDING_REF_STORAGE_KEY, fromUrl);
      sessionStorage.setItem(PENDING_REF_STORAGE_KEY, fromUrl);
      return fromUrl;
    }
  } catch {
    // Ignore storage restrictions
  }
  return getPendingReferralCode();
}

export function getPendingReferralCode(): string {
  try {
    const ls = sanitizeReferralCode(localStorage.getItem(PENDING_REF_STORAGE_KEY) || "").toUpperCase();
    if (ls && ls.length >= 3) return ls;
    const ss = sanitizeReferralCode(sessionStorage.getItem(PENDING_REF_STORAGE_KEY) || "").toUpperCase();
    if (ss && ss.length >= 3) return ss;
  } catch {
    // Ignore storage restrictions
  }
  return "";
}

export function clearPendingReferralCode(): void {
  try {
    localStorage.removeItem(PENDING_REF_STORAGE_KEY);
    sessionStorage.removeItem(PENDING_REF_STORAGE_KEY);
  } catch {
    // Ignore storage restrictions
  }
}

export async function syncPendingReferralToServer(
  accessToken: string | null | undefined,
  explicitCode?: string | null
): Promise<boolean> {
  const code = sanitizeReferralCode(explicitCode || getPendingReferralCode()).toUpperCase();
  if (!code || !accessToken) return false;

  try {
    const resp = await fetch("/api/auth-email-otp", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${accessToken}`,
      },
      body: JSON.stringify({ action: "record_referral", referralCode: code }),
    });
    if (!resp.ok) return false;
    const data = await resp.json().catch(() => ({}));
    if (data?.recorded || data?.alreadyRecorded || data?.reason === "invalid_code" || data?.reason === "self_referral") {
      clearPendingReferralCode();
    }
    return Boolean(data?.recorded || data?.alreadyRecorded);
  } catch {
    return false;
  }
}
