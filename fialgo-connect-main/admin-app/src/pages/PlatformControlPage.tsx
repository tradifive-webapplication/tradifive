import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { supabase } from "../lib/supabase";
import { useAdminAuth } from "../contexts/AdminAuthContext";
import { logAdminAction } from "../lib/audit";
import {
  Tag,
  DollarSign,
  Megaphone,
  Plus,
  Trash2,
  Save,
  RefreshCcw,
  ChevronDown,
  ChevronUp,
  ToggleLeft,
  ToggleRight,
  Sparkles,
  Globe,
  AlertCircle,
  CheckCircle2,
  Users,
  Flag,
  Headphones,
  MessageSquare,
  ArrowUpRight,
  Zap,
  Snowflake,
  Clapperboard,
} from "lucide-react";

interface SeasonalThemeConfig {
  enabled: boolean;
  showSnow: boolean;
  showLights: boolean;
  showSantaHat: boolean;
}

interface CouponCode {
  code: string;
  percentOff: number;
  label: string;
  active: boolean;
  expiresAt?: string;
}

interface AnnouncementItem {
  id: string;
  badge: string;
  title: string;
  description: string;
  date?: string;
}

interface PromoBanner {
  enabled: boolean;
  badge: string;
  headline: string;
  subtext: string;
  discountCode: string;
  ctaLabel: string;
  ctaScrollTo: string;
}

interface PricingConfig {
  pro_monthly_inr: number;
  pro_annual_inr: number;
  elite_monthly_inr: number;
  elite_annual_inr: number;
  pro_credits: number;
  elite_credits: number;
}

function SectionCard({
  title,
  icon: Icon,
  children,
  defaultOpen = true,
}: {
  title: string;
  icon: any;
  children: React.ReactNode;
  defaultOpen?: boolean;
}) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="bg-[#14151a] border border-white/[0.08] rounded-xl overflow-hidden">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        className="w-full flex items-center gap-3 px-5 py-3.5 text-left hover:bg-white/[0.02] transition-colors cursor-pointer"
      >
        <div className="w-8 h-8 rounded-lg bg-white/[0.04] border border-white/[0.08] flex items-center justify-center text-slate-300 shrink-0">
          <Icon size={15} strokeWidth={1.6} />
        </div>
        <span className="flex-1 text-sm font-semibold text-white">{title}</span>
        {open ? (
          <ChevronUp size={15} className="text-slate-500" />
        ) : (
          <ChevronDown size={15} className="text-slate-500" />
        )}
      </button>
      {open && (
        <div className="px-5 pb-5 pt-4 border-t border-white/[0.06]">{children}</div>
      )}
    </div>
  );
}

function SaveBtn({ onClick, loading }: { onClick: () => void; loading: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={loading}
      className="h-9 inline-flex items-center gap-2 bg-blue-600 hover:bg-blue-500 disabled:opacity-60 text-white text-xs font-semibold px-4 rounded-lg transition-colors cursor-pointer"
    >
      {loading ? <RefreshCcw size={13} className="animate-spin" /> : <Save size={13} />}
      <span>{loading ? "Saving..." : "Save changes"}</span>
    </button>
  );
}

const SYSTEM_SETTING_UUIDS = {
  promo_codes: "00000000-0000-4000-8000-000000000001",
  landing_promo_banner: "00000000-0000-4000-8000-000000000002",
  landing_announcements: "00000000-0000-4000-8000-000000000003",
  pricing_config: "00000000-0000-4000-8000-000000000004",
  seasonal_theme: "00000000-0000-4000-8000-000000000005",
} as const;

const ADMIN_SHORTCUTS = [
  { label: "Users, Suspend & Delete Data", to: "/users", icon: Users },
  { label: "Post Moderation & Deletion", to: "/content-admin", icon: Flag },
  { label: "Support Tickets", to: "/support-tickets", icon: Headphones },
  { label: "Live Support Chat", to: "/live-chat", icon: MessageSquare },
  { label: "Feedback Inbox", to: "/feedback", icon: MessageSquare },
  { label: "Maintenance Mode", to: "/settings", icon: Zap },
];

export default function PlatformControlPage() {
  const { adminUser } = useAdminAuth();
  const [toast, setToast] = useState<{ msg: string; ok: boolean } | null>(null);

  const [coupons, setCoupons] = useState<CouponCode[]>([]);
  const [couponsLoading, setCouponsLoading] = useState(false);
  const [newCoupon, setNewCoupon] = useState<CouponCode>({
    code: "",
    percentOff: 15,
    label: "",
    active: true,
  });

  const [banner, setBanner] = useState<PromoBanner>({
    enabled: true,
    badge: "Winter Offer",
    headline: "15% off Pro & Elite plans",
    subtext: "",
    discountCode: "XMAS15",
    ctaLabel: "Apply code",
    ctaScrollTo: "pricing",
  });
  const [bannerLoading, setBannerLoading] = useState(false);

  const [announcements, setAnnouncements] = useState<AnnouncementItem[]>([]);
  const [annLoading, setAnnLoading] = useState(false);
  const [newAnn, setNewAnn] = useState<AnnouncementItem>({
    id: "",
    badge: "NEW",
    title: "",
    description: "",
    date: "",
  });

  const [pricing, setPricing] = useState<PricingConfig>({
    pro_monthly_inr: 1399,
    pro_annual_inr: 1119,
    elite_monthly_inr: 2799,
    elite_annual_inr: 2239,
    pro_credits: 50,
    elite_credits: 150,
  });
  const [pricingLoading, setPricingLoading] = useState(false);

  const [seasonalTheme, setSeasonalTheme] = useState<SeasonalThemeConfig>({
    enabled: true,
    showSnow: true,
    showLights: true,
    showSantaHat: true,
  });
  const [seasonalLoading, setSeasonalLoading] = useState(false);

  const showToast = (msg: string, ok = true) => {
    setToast({ msg, ok });
    setTimeout(() => setToast(null), 3500);
  };

  useEffect(() => {
    const load = async () => {
      const ids = Object.values(SYSTEM_SETTING_UUIDS);
      const { data } = await supabase.from("system_settings").select("id, value").in("id", ids);
      if (!data) return;

      for (const row of data) {
        const val = typeof row.value === "string" ? JSON.parse(row.value) : row.value;
        if (row.id === SYSTEM_SETTING_UUIDS.promo_codes) {
          const list: CouponCode[] = Object.entries(val || {}).map(([code, v]: [string, any]) => ({
            code,
            percentOff: v.percentOff ?? 15,
            label: v.label ?? "",
            active: v.active !== false,
            expiresAt: v.expiresAt ?? "",
          }));
          setCoupons(list);
        }
        if (row.id === SYSTEM_SETTING_UUIDS.landing_promo_banner && val) {
          setBanner((b) => ({ ...b, ...val }));
        }
        if (row.id === SYSTEM_SETTING_UUIDS.landing_announcements) {
          const list = Array.isArray(val) ? val : val?.items ?? [];
          setAnnouncements(list);
        }
        if (row.id === SYSTEM_SETTING_UUIDS.pricing_config && val) {
          setPricing((p) => ({ ...p, ...val }));
        }
        if (row.id === SYSTEM_SETTING_UUIDS.seasonal_theme && val) {
          setSeasonalTheme((s) => ({
            enabled: val.enabled !== false,
            showSnow: val.showSnow !== false,
            showLights: val.showLights !== false,
            showSantaHat: val.showSantaHat !== false,
          }));
        }
      }
    };
    load();
  }, []);

  const recordAudit = async (details: string, targetId: string) => {
    if (!adminUser?.id) return;
    await logAdminAction({
      adminId: adminUser.id,
      action: "SETTINGS_CHANGE",
      targetId,
      targetType: "setting",
      details,
    });
  };

  const saveCoupons = async (list: CouponCode[]) => {
    setCouponsLoading(true);
    const obj: Record<string, any> = {};
    for (const c of list) {
      obj[c.code.toUpperCase().trim()] = {
        percentOff: c.percentOff,
        label: c.label,
        active: c.active,
        ...(c.expiresAt ? { expiresAt: c.expiresAt } : {}),
      };
    }
    const { error } = await supabase
      .from("system_settings")
      .upsert(
        { id: SYSTEM_SETTING_UUIDS.promo_codes, value: obj, updated_at: new Date().toISOString() },
        { onConflict: "id" }
      );
    if (!error) {
      await recordAudit(`Updated promo codes (${list.length} configured)`, "promo_codes");
      showToast("Coupon codes saved and active on checkout");
    } else {
      showToast("Failed to save coupons: " + error.message, false);
    }
    setCouponsLoading(false);
  };

  const addCoupon = () => {
    if (!newCoupon.code.trim()) return;
    const codeUpper = newCoupon.code.toUpperCase().trim();
    const filtered = coupons.filter((c) => c.code !== codeUpper);
    const updated = [...filtered, { ...newCoupon, code: codeUpper }];
    setCoupons(updated);
    setNewCoupon({ code: "", percentOff: 15, label: "", active: true });
    saveCoupons(updated);
  };

  const removeCoupon = (code: string) => {
    const updated = coupons.filter((c) => c.code !== code);
    setCoupons(updated);
    saveCoupons(updated);
  };

  const toggleCoupon = (code: string) => {
    const updated = coupons.map((c) => (c.code === code ? { ...c, active: !c.active } : c));
    setCoupons(updated);
    saveCoupons(updated);
  };

  const saveSeasonalTheme = async (nextConfig: SeasonalThemeConfig, alsoUpdateBanner?: boolean) => {
    setSeasonalLoading(true);
    setSeasonalTheme(nextConfig);

    const { error } = await supabase
      .from("system_settings")
      .upsert(
        { id: SYSTEM_SETTING_UUIDS.seasonal_theme, value: nextConfig, updated_at: new Date().toISOString() },
        { onConflict: "id" }
      );

    if (!error && typeof alsoUpdateBanner === "boolean") {
      const nextBanner = { ...banner, enabled: alsoUpdateBanner };
      setBanner(nextBanner);
      await supabase
        .from("system_settings")
        .upsert(
          { id: SYSTEM_SETTING_UUIDS.landing_promo_banner, value: nextBanner, updated_at: new Date().toISOString() },
          { onConflict: "id" }
        );
    }

    if (!error) {
      await recordAudit(
        `${nextConfig.enabled ? "Enabled" : "Disabled"} Christmas theme & decorations`,
        "seasonal_theme"
      );
      showToast(
        nextConfig.enabled
          ? "Christmas decorations enabled across tradifive.in"
          : "All Christmas decorations disabled in 1 click"
      );
    } else {
      showToast("Failed to update seasonal theme: " + error.message, false);
    }
    setSeasonalLoading(false);
  };

  const saveBanner = async () => {
    setBannerLoading(true);
    const cleanBanner = {
      ...banner,
      discountCode: banner.discountCode.trim().toUpperCase(),
    };
    setBanner(cleanBanner);
    const { error } = await supabase
      .from("system_settings")
      .upsert(
        { id: SYSTEM_SETTING_UUIDS.landing_promo_banner, value: cleanBanner, updated_at: new Date().toISOString() },
        { onConflict: "id" }
      );
    if (!error) {
      await recordAudit(`Updated landing promo banner: ${cleanBanner.headline}`, "landing_promo_banner");
      showToast("Promo banner updated on tradifive.in");
    } else {
      showToast("Failed to update banner: " + error.message, false);
    }
    setBannerLoading(false);
  };

  const saveAnnouncements = async (list: AnnouncementItem[]) => {
    setAnnLoading(true);
    const { error } = await supabase
      .from("system_settings")
      .upsert(
        { id: SYSTEM_SETTING_UUIDS.landing_announcements, value: list, updated_at: new Date().toISOString() },
        { onConflict: "id" }
      );
    if (!error) {
      await recordAudit(`Updated landing announcements (${list.length} items)`, "landing_announcements");
      showToast("Landing announcements updated");
    } else {
      showToast("Failed to update announcements: " + error.message, false);
    }
    setAnnLoading(false);
  };

  const addAnnouncement = () => {
    if (!newAnn.title.trim()) return;
    const item = { ...newAnn, id: newAnn.id || Date.now().toString() };
    const updated = [...announcements, item];
    setAnnouncements(updated);
    setNewAnn({ id: "", badge: "NEW", title: "", description: "", date: "" });
    saveAnnouncements(updated);
  };

  const removeAnnouncement = (id: string) => {
    const updated = announcements.filter((a) => a.id !== id);
    setAnnouncements(updated);
    saveAnnouncements(updated);
  };

  const savePricing = async () => {
    setPricingLoading(true);
    const { error } = await supabase
      .from("system_settings")
      .upsert(
        { id: SYSTEM_SETTING_UUIDS.pricing_config, value: pricing, updated_at: new Date().toISOString() },
        { onConflict: "id" }
      );
    if (!error) {
      await recordAudit(`Updated plan pricing: Pro ₹${pricing.pro_monthly_inr}/mo, Elite ₹${pricing.elite_monthly_inr}/mo`, "pricing_config");
      showToast("Pricing saved — live across landing, upgrade, and Razorpay checkout");
    } else {
      showToast("Failed to save pricing: " + error.message, false);
    }
    setPricingLoading(false);
  };

  return (
    <div className="max-w-5xl mx-auto space-y-5 relative">
      {toast && (
        <div
          className={`fixed top-5 right-5 z-50 rounded-xl px-4 py-3 flex items-center gap-2 text-xs font-medium border shadow-xl ${
            toast.ok
              ? "bg-[#0d1f16] border-emerald-500/30 text-emerald-300"
              : "bg-[#220e0e] border-red-500/30 text-red-300"
          }`}
        >
          {toast.ok ? <CheckCircle2 size={14} /> : <AlertCircle size={14} />}
          <span>{toast.msg}</span>
        </div>
      )}

      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center text-blue-400 shrink-0">
            <Globe size={18} strokeWidth={1.6} />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white tracking-tight">Platform Control Center</h1>
            <p className="text-xs text-slate-400 mt-0.5">
              Manage landing banners, discount codes, live pricing, and jump to moderation or support tools
            </p>
          </div>
        </div>

        <Link
          to="/insta-reels"
          className="h-9 inline-flex items-center gap-1.5 px-3.5 rounded-lg bg-[#1a1c23] hover:bg-[#22252e] border border-white/[0.08] text-xs font-semibold text-slate-200 transition-colors"
        >
          <Clapperboard size={14} className="text-blue-400" />
          <span>Insta Reels Studio</span>
          <ArrowUpRight size={13} className="text-slate-500" />
        </Link>
      </div>

      {/* Quick Admin Shortcuts */}
      <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
        {ADMIN_SHORTCUTS.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.to + item.label}
              to={item.to}
              className="flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl bg-[#14151a] hover:bg-[#1a1c23] border border-white/[0.08] text-xs font-medium text-slate-200 transition-colors"
            >
              <Icon size={14} className="text-slate-400 shrink-0" />
              <span className="truncate flex-1">{item.label}</span>
              <ArrowUpRight size={13} className="text-slate-500 shrink-0" />
            </Link>
          );
        })}
      </div>

      {/* 0. 1-Click Christmas Decorations Control */}
      <SectionCard title="Christmas Decorations & Theme (1-Click Switch)" icon={Snowflake}>
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-4">
          <div>
            <div className="text-xs font-semibold text-white">
              Global festive decorations across tradifive.in
            </div>
            <div className="text-[11px] text-slate-400 mt-0.5">
              Controls the Santa hat on favicon and brand logo, falling snow, and hero string lights.
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              disabled={seasonalLoading}
              onClick={() =>
                saveSeasonalTheme(
                  { enabled: true, showSnow: true, showLights: true, showSantaHat: true },
                  true
                )
              }
              className="h-9 inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold px-3.5 rounded-lg transition-colors cursor-pointer"
            >
              Enable all
            </button>
            <button
              type="button"
              disabled={seasonalLoading}
              onClick={() =>
                saveSeasonalTheme(
                  { enabled: false, showSnow: false, showLights: false, showSantaHat: false },
                  false
                )
              }
              className="h-9 inline-flex items-center gap-1.5 bg-red-600/90 hover:bg-red-500 disabled:opacity-50 text-white text-xs font-semibold px-3.5 rounded-lg transition-colors cursor-pointer"
            >
              Remove all in 1 click
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
          {[
            { label: "Master theme", key: "enabled" as const },
            { label: "Falling snow", key: "showSnow" as const },
            { label: "String lights", key: "showLights" as const },
            { label: "Santa hat logo & favicon", key: "showSantaHat" as const },
          ].map((item) => {
            const on = seasonalTheme[item.key];
            return (
              <button
                key={item.key}
                type="button"
                disabled={seasonalLoading}
                onClick={() => {
                  const next = { ...seasonalTheme, [item.key]: !on };
                  saveSeasonalTheme(next);
                }}
                className={`flex items-center justify-between gap-2 px-3 py-2.5 rounded-xl border text-xs font-medium cursor-pointer transition-colors ${
                  on
                    ? "bg-emerald-500/10 border-emerald-500/25 text-emerald-300"
                    : "bg-[#1a1c23] border-white/[0.08] text-slate-400"
                }`}
              >
                <span className="truncate">{item.label}</span>
                {on ? <ToggleRight size={18} /> : <ToggleLeft size={18} />}
              </button>
            );
          })}
        </div>
      </SectionCard>

      {/* 1. Landing Promo Banner */}
      <SectionCard title="Landing Page Top Promo Banner" icon={Megaphone}>
        <div className="flex items-center gap-3 mb-4">
          <span className="text-xs text-slate-400">Banner visibility:</span>
          <button
            type="button"
            onClick={() => setBanner((b) => ({ ...b, enabled: !b.enabled }))}
            className="inline-flex items-center gap-2 cursor-pointer"
          >
            {banner.enabled ? (
              <ToggleRight size={24} className="text-emerald-400" />
            ) : (
              <ToggleLeft size={24} className="text-slate-500" />
            )}
            <span className={`text-xs font-semibold ${banner.enabled ? "text-emerald-400" : "text-slate-500"}`}>
              {banner.enabled ? "Visible on site" : "Hidden"}
            </span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-3">
          {[
            { label: "Badge label", key: "badge", placeholder: "Winter Offer" },
            { label: "Discount code (optional)", key: "discountCode", placeholder: "XMAS15" },
            { label: "Headline", key: "headline", placeholder: "15% off Pro & Elite plans" },
            { label: "CTA button text", key: "ctaLabel", placeholder: "Apply code" },
            { label: "CTA target section ID", key: "ctaScrollTo", placeholder: "pricing" },
          ].map((f) => (
            <div key={f.key}>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                {f.label}
              </label>
              <input
                value={(banner as any)[f.key] ?? ""}
                onChange={(e) => setBanner((b) => ({ ...b, [f.key]: e.target.value }))}
                placeholder={f.placeholder}
                className="w-full h-9 bg-[#1a1c23] border border-white/10 rounded-lg px-3 text-xs text-white outline-none focus:border-blue-500/50 transition-colors"
              />
            </div>
          ))}
        </div>

        <div className="mb-4">
          <label className="block text-[11px] font-medium text-slate-400 mb-1">
            Subtext (desktop)
          </label>
          <input
            value={banner.subtext}
            onChange={(e) => setBanner((b) => ({ ...b, subtext: e.target.value }))}
            placeholder="Seasonal pricing available for a limited period"
            className="w-full h-9 bg-[#1a1c23] border border-white/10 rounded-lg px-3 text-xs text-white outline-none focus:border-blue-500/50 transition-colors"
          />
        </div>

        {banner.enabled && (
          <div className="mb-4 rounded-xl bg-[#111216] border border-white/[0.08] px-4 py-2.5 flex items-center justify-center flex-wrap gap-2.5 text-xs">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-blue-300 bg-blue-500/15 border border-blue-400/25 rounded-full px-2.5 py-0.5">
              <Tag size={11} />
              {banner.badge}
            </span>
            <span className="text-slate-200">
              <strong className="text-white">{banner.headline}</strong>
              {banner.subtext ? <span className="text-slate-400"> — {banner.subtext}</span> : null}
            </span>
            {banner.discountCode && (
              <span className="font-mono text-[11px] font-semibold text-white bg-white/[0.06] border border-white/15 rounded px-2 py-0.5">
                {banner.discountCode}
              </span>
            )}
            <span className="text-blue-400 font-semibold">{banner.ctaLabel}</span>
          </div>
        )}

        <SaveBtn onClick={saveBanner} loading={bannerLoading} />
      </SectionCard>

      {/* 2. Coupon Codes */}
      <SectionCard title="Coupon & Discount Codes" icon={Tag}>
        <p className="text-xs text-slate-400 mb-4">
          Active codes are validated server-side during Razorpay order creation.
        </p>

        {coupons.length === 0 ? (
          <div className="text-xs text-slate-500 mb-4">No coupon codes configured.</div>
        ) : (
          <div className="space-y-2 mb-5">
            {coupons.map((c) => (
              <div
                key={c.code}
                className="flex items-center gap-3 bg-[#1a1c23] border border-white/[0.08] rounded-xl px-3.5 py-2.5"
              >
                <span
                  className={`font-mono text-xs font-semibold px-2.5 py-1 rounded-md border ${
                    c.active
                      ? "text-emerald-300 bg-emerald-500/10 border-emerald-500/25"
                      : "text-slate-500 bg-white/[0.03] border-white/10"
                  }`}
                >
                  {c.code}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-medium text-white truncate">
                    {c.label || `${c.percentOff}% discount`}
                  </div>
                  <div className="text-[11px] text-slate-400">
                    {c.percentOff}% off
                    {c.expiresAt
                      ? ` · Expires ${new Date(c.expiresAt).toLocaleDateString("en-IN")}`
                      : " · No expiry"}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => toggleCoupon(c.code)}
                  className="p-1 cursor-pointer"
                  title={c.active ? "Disable coupon" : "Enable coupon"}
                >
                  {c.active ? (
                    <ToggleRight size={22} className="text-emerald-400" />
                  ) : (
                    <ToggleLeft size={22} className="text-slate-500" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => removeCoupon(c.code)}
                  className="p-1 text-red-400 hover:text-red-300 cursor-pointer"
                  title="Remove coupon"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="rounded-xl border border-dashed border-white/15 p-4 bg-[#111216]">
          <div className="text-xs font-semibold text-slate-300 mb-3">Add coupon code</div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 mb-2.5">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Code</label>
              <input
                value={newCoupon.code}
                onChange={(e) => setNewCoupon((c) => ({ ...c, code: e.target.value }))}
                placeholder="XMAS15"
                className="w-full h-9 bg-[#1a1c23] border border-white/10 rounded-lg px-3 text-xs text-white outline-none focus:border-blue-500/50"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Percent off</label>
              <input
                type="number"
                value={newCoupon.percentOff}
                onChange={(e) => setNewCoupon((c) => ({ ...c, percentOff: Number(e.target.value) }))}
                placeholder="20"
                className="w-full h-9 bg-[#1a1c23] border border-white/10 rounded-lg px-3 text-xs text-white outline-none focus:border-blue-500/50"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Label</label>
              <input
                value={newCoupon.label}
                onChange={(e) => setNewCoupon((c) => ({ ...c, label: e.target.value }))}
                placeholder="Christmas 20% Off"
                className="w-full h-9 bg-[#1a1c23] border border-white/10 rounded-lg px-3 text-xs text-white outline-none focus:border-blue-500/50"
              />
            </div>
          </div>
          <div className="mb-3">
            <label className="block text-[11px] text-slate-400 mb-1">Expiry date (optional)</label>
            <input
              type="date"
              value={newCoupon.expiresAt ?? ""}
              onChange={(e) => setNewCoupon((c) => ({ ...c, expiresAt: e.target.value }))}
              style={{ colorScheme: "dark" }}
              className="w-full h-9 bg-[#1a1c23] border border-white/10 rounded-lg px-3 text-xs text-white outline-none focus:border-blue-500/50"
            />
          </div>
          <button
            type="button"
            onClick={addCoupon}
            disabled={couponsLoading || !newCoupon.code.trim()}
            className="h-9 inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white text-xs font-semibold px-3.5 rounded-lg transition-colors cursor-pointer"
          >
            <Plus size={13} />
            <span>Add coupon</span>
          </button>
        </div>
      </SectionCard>

      {/* 3. Live Subscription Pricing */}
      <SectionCard title="Subscription Pricing & AI Credits" icon={DollarSign}>
        <p className="text-xs text-slate-400 mb-4">
          Changes apply live to the landing page, upgrade flow, and Razorpay server-side order pricing.
        </p>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-4">
          {[
            { label: "Pro monthly (INR)", key: "pro_monthly_inr" },
            { label: "Pro annual per month (INR)", key: "pro_annual_inr" },
            { label: "Elite monthly (INR)", key: "elite_monthly_inr" },
            { label: "Elite annual per month (INR)", key: "elite_annual_inr" },
            { label: "Pro daily AI credits", key: "pro_credits" },
            { label: "Elite daily AI credits", key: "elite_credits" },
          ].map((f) => (
            <div key={f.key}>
              <label className="block text-[11px] font-medium text-slate-400 mb-1">
                {f.label}
              </label>
              <div className="relative">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-xs text-slate-400">
                  {f.key.includes("credits") ? "#" : "₹"}
                </span>
                <input
                  type="number"
                  value={(pricing as any)[f.key] ?? 0}
                  onChange={(e) => setPricing((p) => ({ ...p, [f.key]: Number(e.target.value) }))}
                  className="w-full h-9 bg-[#1a1c23] border border-white/10 rounded-lg pl-7 pr-3 text-xs text-white tabular-nums outline-none focus:border-blue-500/50 transition-colors"
                />
              </div>
            </div>
          ))}
        </div>
        <SaveBtn onClick={savePricing} loading={pricingLoading} />
      </SectionCard>

      {/* 4. Hero Announcement Pill */}
      <SectionCard title="Hero Release Announcements" icon={Sparkles}>
        <p className="text-xs text-slate-400 mb-4">
          Items shown in the hero announcement pill and modal on tradifive.in.
        </p>

        {announcements.length === 0 ? (
          <div className="text-xs text-slate-500 mb-4">No custom announcements stored yet (site defaults are active).</div>
        ) : (
          <div className="space-y-2 mb-5">
            {announcements.map((a) => (
              <div
                key={a.id}
                className="flex items-start gap-3 bg-[#1a1c23] border border-white/[0.08] rounded-xl px-3.5 py-3"
              >
                <span className="text-[10px] font-semibold text-blue-300 bg-blue-500/10 border border-blue-500/20 rounded px-2 py-0.5 shrink-0 mt-0.5">
                  {a.badge}
                </span>
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-semibold text-white">{a.title}</div>
                  <div className="text-[11px] text-slate-400 mt-0.5">{a.description}</div>
                  {a.date && <div className="text-[10px] text-slate-500 mt-1">{a.date}</div>}
                </div>
                <button
                  type="button"
                  onClick={() => removeAnnouncement(a.id)}
                  className="p-1 text-red-400 hover:text-red-300 cursor-pointer shrink-0"
                >
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        )}

        <div className="rounded-xl border border-dashed border-white/15 p-4 bg-[#111216]">
          <div className="text-xs font-semibold text-slate-300 mb-3">Add announcement</div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 mb-2.5">
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Badge</label>
              <input
                value={newAnn.badge}
                onChange={(e) => setNewAnn((a) => ({ ...a, badge: e.target.value }))}
                placeholder="NEW · v1.3"
                className="w-full h-9 bg-[#1a1c23] border border-white/10 rounded-lg px-3 text-xs text-white outline-none focus:border-blue-500/50"
              />
            </div>
            <div>
              <label className="block text-[11px] text-slate-400 mb-1">Date label</label>
              <input
                value={newAnn.date ?? ""}
                onChange={(e) => setNewAnn((a) => ({ ...a, date: e.target.value }))}
                placeholder="Live Now"
                className="w-full h-9 bg-[#1a1c23] border border-white/10 rounded-lg px-3 text-xs text-white outline-none focus:border-blue-500/50"
              />
            </div>
          </div>
          <div className="mb-2.5">
            <label className="block text-[11px] text-slate-400 mb-1">Title</label>
            <input
              value={newAnn.title}
              onChange={(e) => setNewAnn((a) => ({ ...a, title: e.target.value }))}
              placeholder="Real-time Kill Switch Alerts"
              className="w-full h-9 bg-[#1a1c23] border border-white/10 rounded-lg px-3 text-xs text-white outline-none focus:border-blue-500/50"
            />
          </div>
          <div className="mb-3">
            <label className="block text-[11px] text-slate-400 mb-1">Description</label>
            <textarea
              value={newAnn.description}
              onChange={(e) => setNewAnn((a) => ({ ...a, description: e.target.value }))}
              rows={2}
              placeholder="Short summary shown when users click the announcement pill"
              className="w-full bg-[#1a1c23] border border-white/10 rounded-lg px-3 py-2 text-xs text-white outline-none resize-y focus:border-blue-500/50"
            />
          </div>
          <button
            type="button"
            onClick={addAnnouncement}
            disabled={annLoading || !newAnn.title.trim()}
            className="h-9 inline-flex items-center gap-1.5 bg-blue-600 hover:bg-blue-500 disabled:opacity-50 text-white text-xs font-semibold px-3.5 rounded-lg transition-colors cursor-pointer"
          >
            <Plus size={13} />
            <span>Add announcement</span>
          </button>
        </div>
      </SectionCard>
    </div>
  );
}
