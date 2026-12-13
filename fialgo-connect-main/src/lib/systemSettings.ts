import { supabase } from "@/lib/supabase";

export const SYSTEM_SETTING_IDS: Record<string, string> = {
  ib_transfer_requests: "11111111-1111-4111-8111-111111111111",
  license_payment_requests: "22222222-2222-4222-8222-222222222222",
  auto_trade_admin_records: "33333333-3333-4333-8333-333333333333",
  mt5_telemetry_live: "44444444-4444-4444-8444-444444444444",
  auto_trade_admin_broadcast: "55555555-5555-4555-8555-555555555555",
  auto_trade_withdrawal_requests: "66666666-6666-4666-8666-666666666666",
  maintenance_mode: "77777777-7777-4777-8777-777777777777",
  kill_switch: "88888888-8888-4888-8888-888888888888",
  global_settings: "99999999-9999-4999-8999-999999999999",
  promo_codes: "00000000-0000-4000-8000-000000000001",
  landing_promo_banner: "00000000-0000-4000-8000-000000000002",
  landing_announcements: "00000000-0000-4000-8000-000000000003",
  pricing_config: "00000000-0000-4000-8000-000000000004",
  seasonal_theme: "00000000-0000-4000-8000-000000000005",
  changelog_releases: "00000000-0000-4000-8000-000000000006",
  reel_cutoff: "00000000-0000-4000-8000-000000000008",
};

/**
 * Returns a stable UUID for any system setting key so Postgres UUID column doesn't error.
 */
export function getSystemSettingId(key: string): string {
  if (SYSTEM_SETTING_IDS[key]) return SYSTEM_SETTING_IDS[key];
  if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(key)) {
    return key;
  }
  let hash = 0;
  for (let i = 0; i < key.length; i++) {
    hash = (hash << 5) - hash + key.charCodeAt(i);
    hash |= 0;
  }
  const hex = Math.abs(hash).toString(16).padStart(8, "0");
  return `00000000-0000-4000-8000-${hex.repeat(2).slice(0, 12)}`;
}

/**
 * Fetch a setting from public.system_settings using its deterministic UUID.
 */
export async function getSystemSetting<T = any>(key: string): Promise<T | null> {
  try {
    const id = getSystemSettingId(key);
    const { data, error } = await supabase
      .from("system_settings")
      .select("value")
      .eq("id", id)
      .maybeSingle();

    if (error) {
      console.warn(`[getSystemSetting] Failed to fetch "${key}":`, error.message);
      return null;
    }
    const raw = data?.value;
    if (typeof raw === "string") {
      try {
        return JSON.parse(raw) as T;
      } catch {
        return raw as unknown as T;
      }
    }
    return (raw as T) ?? null;
  } catch (e) {
    console.warn(`[getSystemSetting] Exception for "${key}":`, e);
    return null;
  }
}

export const readSystemSetting = getSystemSetting;

/**
 * Persist a setting into public.system_settings using its deterministic UUID.
 */
export async function setSystemSetting(key: string, value: any): Promise<boolean> {
  try {
    const id = getSystemSettingId(key);
    const { error } = await supabase.from("system_settings").upsert({
      id,
      value,
      updated_at: new Date().toISOString(),
    });

    if (error) {
      console.error(`[setSystemSetting] Failed to save "${key}":`, error.message);
      return false;
    }
    return true;
  } catch (e) {
    console.error(`[setSystemSetting] Exception saving "${key}":`, e);
    return false;
  }
}

export interface AppliedCoupon {
  code: string;
  percentOff: number;
  label: string;
}

export const DEFAULT_COUPONS: Record<string, AppliedCoupon & { active?: boolean; expiresAt?: string }> = {};

export const APPLIED_COUPON_STORAGE_KEY = "tradifive_applied_coupon";
export const COUPON_CHANGE_EVENT = "tradifive_coupon_change";

export async function resolvePromoCode(rawCode?: string): Promise<AppliedCoupon | null> {
  const normalized = (rawCode || "").trim().toUpperCase();
  if (!normalized) return null;

  const dbMap = await getSystemSetting<Record<string, any>>("promo_codes");
  const entry = dbMap?.[normalized];
  if (entry) {
    if (entry.active === false) return null;
    if (entry.expiresAt) {
      const exp = new Date(entry.expiresAt).getTime();
      if (!Number.isNaN(exp) && Date.now() > exp + 24 * 60 * 60 * 1000) {
        return null;
      }
    }
    const pct = Math.min(99, Math.max(1, Number(entry.percentOff ?? entry.discount ?? 0)));
    if (pct > 0) {
      return {
        code: normalized,
        percentOff: pct,
        label: entry.label || `${pct}% off Pro & Elite`,
      };
    }
  }

  const fallback = DEFAULT_COUPONS[normalized];
  if (!fallback || fallback.active === false) return null;
  return {
    code: fallback.code,
    percentOff: fallback.percentOff,
    label: fallback.label,
  };
}

export async function getFeaturedPromoCode(preferredCode?: string): Promise<AppliedCoupon | null> {
  const target = (preferredCode || "").trim().toUpperCase();
  const dbMap = await getSystemSetting<Record<string, any>>("promo_codes");
  if (dbMap && typeof dbMap === "object") {
    if (target) {
      const preferred = dbMap[target];
      if (preferred && preferred.active !== false && Number(preferred.percentOff) > 0) {
        return {
          code: target,
          percentOff: Number(preferred.percentOff),
          label: preferred.label || `${preferred.percentOff}% off Pro & Elite`,
        };
      }
    }
    const firstActive = Object.entries(dbMap).find(
      ([, v]) => v && v.active !== false && Number(v.percentOff ?? v.discount ?? 0) > 0
    );
    if (firstActive) {
      const [code, v] = firstActive;
      const pct = Number(v.percentOff ?? v.discount);
      return { code, percentOff: pct, label: v.label || `${pct}% off Pro & Elite` };
    }
  }
  return null;
}

export function readStoredCoupon(): AppliedCoupon | null {
  try {
    const raw = localStorage.getItem(APPLIED_COUPON_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed?.code && Number(parsed.percentOff) > 0) {
      return {
        code: String(parsed.code).toUpperCase(),
        percentOff: Math.min(99, Math.max(1, Number(parsed.percentOff))),
        label: String(parsed.label || `${parsed.percentOff}% off`),
      };
    }
  } catch {
    // Ignore storage errors
  }
  return null;
}

export function writeStoredCoupon(coupon: AppliedCoupon | null) {
  try {
    if (coupon) {
      localStorage.setItem(APPLIED_COUPON_STORAGE_KEY, JSON.stringify(coupon));
    } else {
      localStorage.removeItem(APPLIED_COUPON_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
  window.dispatchEvent(new Event(COUPON_CHANGE_EVENT));
}

export interface ReelCutoffConfig {
  enabled: boolean;
  userId?: string;
  maxDateIst: string; // YYYY-MM-DD in Asia/Kolkata (+05:30)
}

const IST_OFFSET_MS = 5.5 * 60 * 60 * 1000;

/**
 * Converts a timestamp string into its YYYY-MM-DD calendar date in Asia/Kolkata (+05:30).
 */
export function getIstDateKey(ts?: string | null): string | null {
  if (!ts) return null;
  const ms = Date.parse(ts);
  if (Number.isNaN(ms)) return null;
  return new Date(ms + IST_OFFSET_MS).toISOString().slice(0, 10);
}

export async function readReelCutoff(): Promise<ReelCutoffConfig | null> {
  const cfg = await getSystemSetting<ReelCutoffConfig>("reel_cutoff");
  if (!cfg || !cfg.enabled || !cfg.maxDateIst) return null;
  return cfg;
}

/**
 * Temporarily excludes trades occurring after `config.maxDateIst` (IST) when active
 * for recording/reel capture without modifying or deleting persisted database trades.
 */
export function filterTradesByCutoff<
  T extends { closed_at?: string | null; opened_at?: string | null; created_at?: string | null; profit?: number | string | null }
>(trades: T[], userId: string, config: ReelCutoffConfig | null): { kept: T[]; excludedNetProfit: number } {
  if (!config || !config.enabled || !config.maxDateIst) {
    return { kept: trades, excludedNetProfit: 0 };
  }
  if (config.userId && config.userId !== userId) {
    return { kept: trades, excludedNetProfit: 0 };
  }

  let excludedNetProfit = 0;
  const kept = trades.filter((t) => {
    const key = getIstDateKey(t.closed_at || t.opened_at || t.created_at);
    if (key && key > config.maxDateIst) {
      excludedNetProfit += Number(t.profit || 0);
      return false;
    }
    return true;
  });

  return { kept, excludedNetProfit };
}
