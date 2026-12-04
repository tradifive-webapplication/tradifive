import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Download, Copy, Check, Share2, ExternalLink, Sparkles } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { getPublicHandleDisplay } from "@/utils/usernameValidation";

export interface ShareableTrade {
  id: string;
  ticket?: string;
  symbol: string;
  profit: number;
  trade_type: number | string;
  lot_size?: number;
  closed_at?: string;
  opened_at?: string;
  open_price?: number;
  close_price?: number;
  entry_price?: number;
  exit_price?: number;
  commission?: number;
  swap?: number;
  source?: string;
}

interface TradeShareModalProps {
  trade: ShareableTrade | null;
  currencySymbol?: string;
  onClose: () => void;
}

function isSellSide(tradeType: number | string): boolean {
  if (typeof tradeType === "number") return tradeType === 1;
  return String(tradeType || "").toUpperCase().includes("SELL");
}

function formatPrice(val?: number | null): string {
  if (val === undefined || val === null || Number.isNaN(Number(val)) || Number(val) === 0) return "—";
  const num = Number(val);
  return num >= 100 ? num.toFixed(2) : num.toFixed(5);
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

export function TradeShareModal({ trade, currencySymbol = "$", onClose }: TradeShareModalProps) {
  const [traderName, setTraderName] = useState("TradiFive Trader");
  const [traderHandle, setTraderHandle] = useState<string>("");
  const [traderAvatar, setTraderAvatar] = useState<string>("");
  const [referralCode, setReferralCode] = useState("TRADIFIVE");
  const [referralLink, setReferralLink] = useState("https://www.tradifive.in");
  const [cardTheme, setCardTheme] = useState<"dark" | "light">("dark");
  const [copiedLink, setCopiedLink] = useState(false);
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!trade) return;
    let active = true;

    const loadUserAndReferral = async () => {
      try {
        const {
          data: { session },
        } = await supabase.auth.getSession();
        const user = session?.user;
        if (!user || !active) return;

        const { data: prof } = await supabase
          .from("profiles")
          .select("display_name, full_name, username, has_chosen_username, avatar_url, referral_code")
          .eq("id", user.id)
          .maybeSingle();

        if (!active) return;
        const name = prof?.display_name || prof?.full_name || prof?.username || "TradiFive Trader";
        const publicHandle = getPublicHandleDisplay(prof);
        const rawUname = (prof?.username || user.email?.split("@")[0] || "trader").replace(/^@/, "");
        const code =
          prof?.referral_code ||
          `TF-${String(rawUname).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8)}`;

        const origin =
          typeof window !== "undefined" &&
          window.location.origin &&
          !window.location.origin.includes("localhost")
            ? window.location.origin
            : "https://www.tradifive.in";

        setTraderName(name);
        setTraderHandle(publicHandle || "");
        setTraderAvatar(prof?.avatar_url || "");
        setReferralCode(code);
        setReferralLink(`${origin}/login?ref=${code}`);
      } catch {
        try {
          const cachedName = localStorage.getItem("tradifive_cached_display_name");
          const cachedUser = localStorage.getItem("tradifive_cached_username");
          const cachedAvatar = localStorage.getItem("tradifive_cached_avatar_url");
          if (cachedName) setTraderName(cachedName);
          if (cachedAvatar) setTraderAvatar(cachedAvatar);
          if (cachedUser) {
            const clean = cachedUser.replace(/^@/, "");
            const code = `TF-${clean.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8)}`;
            setTraderHandle(`@${clean}`);
            setReferralCode(code);
            setReferralLink(`https://www.tradifive.in/login?ref=${code}`);
          }
        } catch {
          // ignore
        }
      }
    };

    loadUserAndReferral();
    return () => {
      active = false;
    };
  }, [trade]);

  if (!trade) return null;

  const isSell = isSellSide(trade.trade_type);
  const netPnl =
    Number(trade.profit || 0) + Number(trade.commission || 0) + Number(trade.swap || 0);
  const isWin = netPnl >= 0;
  const formattedPnl = `${isWin ? "+" : "-"}${currencySymbol}${Math.abs(netPnl).toFixed(2)}`;
  const entry = formatPrice(trade.entry_price ?? trade.open_price);
  const exit = formatPrice(trade.exit_price ?? trade.close_price);
  const lots = Number(trade.lot_size || 0).toFixed(2);
  const traderInitial = (traderName.trim()[0] || "T").toUpperCase();

  const dateLabel = trade.closed_at
    ? new Date(trade.closed_at).toLocaleDateString("en-US", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "Closed Trade";

  const buildStoryCanvas = async (): Promise<HTMLCanvasElement> => {
    const W = 1080;
    const H = 1920;
    const canvas = document.createElement("canvas");
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d")!;

    const isDarkCard = cardTheme === "dark";

    const drawRoundRect = (x: number, y: number, w: number, h: number, r: number) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    };

    // 1. Luxury Full-Bleed Instagram Story Studio Backdrop (9:16)
    const bg = ctx.createLinearGradient(0, 0, W, H);
    if (isDarkCard) {
      bg.addColorStop(0, "#050608");
      bg.addColorStop(0.5, "#0B0D12");
      bg.addColorStop(1, "#040507");
    } else {
      bg.addColorStop(0, "#F5F7FA");
      bg.addColorStop(0.5, "#FFFFFF");
      bg.addColorStop(1, "#ECEFF5");
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle atmospheric vignette glow
    const topGlow = ctx.createRadialGradient(W * 0.78, H * 0.22, 20, W * 0.78, H * 0.22, 620);
    topGlow.addColorStop(
      0,
      isWin
        ? isDarkCard
          ? "rgba(16, 185, 129, 0.22)"
          : "rgba(16, 185, 129, 0.14)"
        : isDarkCard
        ? "rgba(244, 63, 94, 0.20)"
        : "rgba(244, 63, 94, 0.12)"
    );
    topGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = topGlow;
    ctx.fillRect(0, 0, W, H);

    const goldGlow = ctx.createRadialGradient(W * 0.18, H * 0.75, 20, W * 0.18, H * 0.75, 520);
    goldGlow.addColorStop(
      0,
      isDarkCard ? "rgba(212, 175, 55, 0.10)" : "rgba(37, 99, 235, 0.07)"
    );
    goldGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = goldGlow;
    ctx.fillRect(0, 0, W, H);

    // 2. Sculpted Center Luxury Card
    const cardX = 76;
    const cardY = 235;
    const cardW = W - 152;
    const cardH = 1410;

    // Soft studio drop shadow behind card
    ctx.save();
    ctx.shadowColor = isDarkCard ? "rgba(0, 0, 0, 0.75)" : "rgba(15, 23, 42, 0.12)";
    ctx.shadowBlur = 70;
    ctx.shadowOffsetY = 28;
    drawRoundRect(cardX, cardY, cardW, cardH, 52);
    ctx.fillStyle = isDarkCard ? "#0D1017" : "#FFFFFF";
    ctx.fill();
    ctx.restore();

    // Card inner gradient surface
    ctx.save();
    drawRoundRect(cardX, cardY, cardW, cardH, 52);
    ctx.clip();

    const cardGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
    if (isDarkCard) {
      cardGrad.addColorStop(0, "#121620");
      cardGrad.addColorStop(0.45, "#0B0E14");
      cardGrad.addColorStop(1, "#080A0F");
    } else {
      cardGrad.addColorStop(0, "#FFFFFF");
      cardGrad.addColorStop(0.55, "#FAFBFD");
      cardGrad.addColorStop(1, "#F3F6FA");
    }
    ctx.fillStyle = cardGrad;
    ctx.fillRect(cardX, cardY, cardW, cardH);

    // Corner aura inside card
    const innerAura = ctx.createRadialGradient(
      cardX + cardW * 0.85,
      cardY + 90,
      20,
      cardX + cardW * 0.85,
      cardY + 90,
      540
    );
    innerAura.addColorStop(
      0,
      isWin
        ? isDarkCard
          ? "rgba(16, 185, 129, 0.22)"
          : "rgba(16, 185, 129, 0.14)"
        : isDarkCard
        ? "rgba(244, 63, 94, 0.20)"
        : "rgba(244, 63, 94, 0.12)"
    );
    innerAura.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = innerAura;
    ctx.fillRect(cardX, cardY, cardW, cardH);
    ctx.restore();

    // Metallic hairline card border
    drawRoundRect(cardX, cardY, cardW, cardH, 52);
    ctx.lineWidth = 2.5;
    const borderGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
    if (isDarkCard) {
      borderGrad.addColorStop(0, "rgba(255, 255, 255, 0.22)");
      borderGrad.addColorStop(0.5, "rgba(255, 255, 255, 0.06)");
      borderGrad.addColorStop(1, "rgba(212, 175, 55, 0.22)");
    } else {
      borderGrad.addColorStop(0, "rgba(15, 23, 42, 0.10)");
      borderGrad.addColorStop(0.5, "rgba(15, 23, 42, 0.05)");
      borderGrad.addColorStop(1, "rgba(15, 23, 42, 0.12)");
    }
    ctx.strokeStyle = borderGrad;
    ctx.stroke();

    // 3. Official TradiFive Logo Lockup (/tf-logo.png + /Dark mode logo with white.png or /Tradifive_logo1.png)
    const [iconImg, wordmarkImg, avatarImg] = await Promise.all([
      loadImage("/tf-logo.png"),
      loadImage(isDarkCard ? "/Dark mode logo with white.png" : "/Tradifive_logo1.png"),
      traderAvatar ? loadImage(traderAvatar) : Promise.resolve(null),
    ]);

    const padX = cardX + 68;
    const headY = cardY + 72;
    let logoOffsetX = padX;

    if (iconImg) {
      const iconSize = 56;
      ctx.drawImage(iconImg, logoOffsetX, headY, iconSize, iconSize);
      logoOffsetX += iconSize + 18;
    }

    if (wordmarkImg && wordmarkImg.naturalWidth > 0 && wordmarkImg.naturalHeight > 0) {
      const wmHeight = 42;
      const wmWidth = (wordmarkImg.naturalWidth / wordmarkImg.naturalHeight) * wmHeight;
      ctx.drawImage(wordmarkImg, logoOffsetX, headY + 7, wmWidth, wmHeight);
    } else {
      ctx.fillStyle = isDarkCard ? "#FFFFFF" : "#0F172A";
      ctx.font = "800 40px 'Plus Jakarta Sans', Inter, system-ui, sans-serif";
      ctx.fillText("TradiFive", logoOffsetX, headY + 42);
    }

    // Date Pill Top-Right
    ctx.font = "600 24px 'Plus Jakarta Sans', Inter, system-ui, sans-serif";
    const dateWidth = ctx.measureText(dateLabel).width;
    const pillW = dateWidth + 44;
    const pillX = cardX + cardW - 68 - pillW;
    drawRoundRect(pillX, headY + 4, pillW, 48, 24);
    ctx.fillStyle = isDarkCard ? "rgba(255,255,255,0.06)" : "rgba(15,23,42,0.05)";
    ctx.fill();
    ctx.strokeStyle = isDarkCard ? "rgba(255,255,255,0.10)" : "rgba(15,23,42,0.08)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = isDarkCard ? "#CBD5E1" : "#475569";
    ctx.fillText(dateLabel, pillX + 22, headY + 36);

    // Subtle hairline separator
    const divGrad = ctx.createLinearGradient(padX, 0, cardX + cardW - 68, 0);
    divGrad.addColorStop(0, isDarkCard ? "rgba(255,255,255,0.12)" : "rgba(15,23,42,0.09)");
    divGrad.addColorStop(1, "rgba(255,255,255,0)");
    ctx.fillStyle = divGrad;
    ctx.fillRect(padX, cardY + 174, cardW - 136, 2);

    // 4. Symbol + Direction Pill + Lot Size
    const symY = cardY + 306;
    ctx.fillStyle = isDarkCard ? "#FFFFFF" : "#0B0F19";
    ctx.font = "800 76px 'Plus Jakarta Sans', Inter, system-ui, sans-serif";
    ctx.fillText(trade.symbol || "TRADE", padX, symY);

    const badgeY = symY + 36;
    const sideLabel = isSell ? "SHORT · SELL" : "LONG · BUY";
    ctx.font = "700 22px 'Plus Jakarta Sans', Inter, system-ui, sans-serif";
    const sideTextW = ctx.measureText(sideLabel).width;
    const sideBadgeW = sideTextW + 58;

    drawRoundRect(padX, badgeY, sideBadgeW, 48, 24);
    ctx.fillStyle = isSell
      ? isDarkCard
        ? "rgba(244, 63, 94, 0.16)"
        : "rgba(244, 63, 94, 0.10)"
      : isDarkCard
      ? "rgba(16, 185, 129, 0.16)"
      : "rgba(16, 185, 129, 0.10)";
    ctx.fill();
    ctx.strokeStyle = isSell ? "rgba(244, 63, 94, 0.35)" : "rgba(16, 185, 129, 0.35)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Dot indicator
    ctx.beginPath();
    ctx.arc(padX + 24, badgeY + 24, 6, 0, Math.PI * 2);
    ctx.fillStyle = isSell ? "#FB7185" : "#10B981";
    ctx.fill();

    ctx.fillStyle = isSell ? (isDarkCard ? "#FDA4AF" : "#E11D48") : isDarkCard ? "#6EE7B7" : "#059669";
    ctx.fillText(sideLabel, padX + 40, badgeY + 32);

    // Position Size Pill next to side
    const lotsText = `${lots} LOTS`;
    const lotsW = ctx.measureText(lotsText).width + 44;
    const lotsX = padX + sideBadgeW + 16;
    drawRoundRect(lotsX, badgeY, lotsW, 48, 24);
    ctx.fillStyle = isDarkCard ? "rgba(255,255,255,0.06)" : "rgba(15,23,42,0.05)";
    ctx.fill();
    ctx.fillStyle = isDarkCard ? "#94A3B8" : "#475569";
    ctx.fillText(lotsText, lotsX + 22, badgeY + 32);

    // 5. Hero Net P&L Display
    ctx.fillStyle = isDarkCard ? "rgba(255,255,255,0.45)" : "#64748B";
    ctx.font = "700 22px 'Plus Jakarta Sans', Inter, system-ui, sans-serif";
    ctx.fillText("REALIZED P&L", padX, cardY + 515);

    ctx.save();
    ctx.shadowColor = isWin
      ? isDarkCard
        ? "rgba(16, 185, 129, 0.35)"
        : "rgba(16, 185, 129, 0.16)"
      : isDarkCard
      ? "rgba(244, 63, 94, 0.32)"
      : "rgba(244, 63, 94, 0.14)";
    ctx.shadowBlur = 32;
    ctx.fillStyle = isWin ? (isDarkCard ? "#34D399" : "#059669") : isDarkCard ? "#FB7185" : "#E11D48";
    ctx.font = "900 132px 'Plus Jakarta Sans', Inter, system-ui, sans-serif";
    ctx.fillText(formattedPnl, padX, cardY + 654);
    ctx.restore();

    // 6. Sculpted Precision Ledger Box (Entry | Exit | Volume)
    const boxY = cardY + 748;
    const boxW = cardW - 136;
    const boxH = 216;
    drawRoundRect(padX, boxY, boxW, boxH, 32);
    ctx.fillStyle = isDarkCard ? "rgba(255, 255, 255, 0.035)" : "#FFFFFF";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = isDarkCard ? "rgba(255, 255, 255, 0.09)" : "rgba(15, 23, 42, 0.08)";
    ctx.stroke();

    // Vertical divider inside box
    ctx.fillStyle = isDarkCard ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.07)";
    ctx.fillRect(padX + boxW * 0.5, boxY + 40, 2, boxH - 80);

    ctx.fillStyle = isDarkCard ? "#64748B" : "#94A3B8";
    ctx.font = "700 22px 'Plus Jakarta Sans', Inter, system-ui, sans-serif";
    ctx.fillText("ENTRY PRICE", padX + 46, boxY + 74);
    ctx.fillText("EXIT PRICE", padX + boxW * 0.5 + 46, boxY + 74);

    ctx.fillStyle = isDarkCard ? "#F8FAFC" : "#0F172A";
    ctx.font = "700 48px 'Geist Mono', ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(entry, padX + 46, boxY + 148);
    ctx.fillText(exit, padX + boxW * 0.5 + 46, boxY + 148);

    // 7. Trader Signature + Luxury Referral Invite Crest
    const footY = cardY + 1060;
    ctx.fillStyle = isDarkCard ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.07)";
    ctx.fillRect(padX, footY, boxW, 2);

    const avSize = 84;
    const avY = footY + 46;
    ctx.save();
    ctx.beginPath();
    ctx.arc(padX + avSize / 2, avY + avSize / 2, avSize / 2, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    if (avatarImg) {
      ctx.drawImage(avatarImg, padX, avY, avSize, avSize);
    } else {
      ctx.fillStyle = isDarkCard ? "#1E293B" : "#0F172A";
      ctx.fillRect(padX, avY, avSize, avSize);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = "800 34px 'Plus Jakarta Sans', Inter, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(traderInitial, padX + avSize / 2, avY + 54);
      ctx.textAlign = "left";
    }
    ctx.restore();

    ctx.strokeStyle = isDarkCard ? "rgba(255,255,255,0.20)" : "rgba(15,23,42,0.12)";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(padX + avSize / 2, avY + avSize / 2, avSize / 2, 0, Math.PI * 2);
    ctx.stroke();

    const textStartX = padX + avSize + 24;
    ctx.fillStyle = isDarkCard ? "#FFFFFF" : "#0F172A";
    ctx.font = "800 36px 'Plus Jakarta Sans', Inter, system-ui, sans-serif";
    ctx.fillText(traderName, textStartX, avY + (traderHandle ? 36 : 52));

    if (traderHandle) {
      ctx.fillStyle = isDarkCard ? "#94A3B8" : "#64748B";
      ctx.font = "600 26px 'Plus Jakarta Sans', Inter, system-ui, sans-serif";
      ctx.fillText(traderHandle, textStartX, avY + 74);
    }

    // Luxury Invite Bar
    const refY = footY + 176;
    drawRoundRect(padX, refY, boxW, 122, 28);
    ctx.fillStyle = isDarkCard ? "rgba(255, 255, 255, 0.04)" : "#F8FAFC";
    ctx.fill();
    ctx.strokeStyle = isDarkCard ? "rgba(212, 175, 55, 0.28)" : "rgba(15, 23, 42, 0.10)";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = isDarkCard ? "#E2C275" : "#475569";
    ctx.font = "700 20px 'Plus Jakarta Sans', Inter, system-ui, sans-serif";
    ctx.fillText(`INVITE CODE · ${referralCode}`, padX + 36, refY + 48);

    ctx.fillStyle = isDarkCard ? "#FFFFFF" : "#0F172A";
    ctx.font = "700 26px 'Plus Jakarta Sans', Inter, system-ui, sans-serif";
    ctx.fillText("tradifive.in", padX + 36, refY + 90);

    ctx.textAlign = "right";
    ctx.fillStyle = isDarkCard ? "#94A3B8" : "#64748B";
    ctx.font = "600 22px 'Plus Jakarta Sans', Inter, system-ui, sans-serif";
    ctx.fillText("Track every trade →", padX + boxW - 36, refY + 88);
    ctx.textAlign = "left";

    // Bottom Story Branding Tag
    ctx.textAlign = "center";
    ctx.fillStyle = isDarkCard ? "rgba(255,255,255,0.35)" : "rgba(15,23,42,0.40)";
    ctx.font = "600 24px 'Plus Jakarta Sans', Inter, system-ui, sans-serif";
    ctx.fillText("SHARED VIA TRADIFIVE · WWW.TRADIFIVE.IN", W / 2, cardY + cardH + 100);
    ctx.textAlign = "left";

    return canvas;
  };

  const handleDownloadStory = async () => {
    setDownloading(true);
    try {
      const canvas = await buildStoryCanvas();
      const url = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = url;
      a.download = `TradiFive-${trade.symbol || "Trade"}-${isWin ? "WIN" : "LOSS"}.png`;
      a.click();
      toast.success("Story card downloaded! Ready to share on Instagram Stories.");
    } catch (err) {
      console.error("Failed to generate trade story image:", err);
      toast.error("Could not generate image. Please try again.");
    } finally {
      setDownloading(false);
    }
  };

  const handleNativeShare = async () => {
    const shareText = `${trade.symbol} (${isSell ? "SELL" : "BUY"}) ${formattedPnl} on TradiFive! Track & sync your trades with my link: ${referralLink}`;
    try {
      if (navigator.share) {
        const canvas = await buildStoryCanvas();
        const blob: Blob | null = await new Promise((res) => canvas.toBlob(res, "image/png"));
        if (blob && navigator.canShare) {
          const file = new File([blob], `TradiFive-${trade.symbol}.png`, { type: "image/png" });
          if (navigator.canShare({ files: [file] })) {
            await navigator.share({ title: `TradiFive · ${trade.symbol}`, text: shareText, files: [file] });
            return;
          }
        }
        await navigator.share({ title: `TradiFive · ${trade.symbol}`, text: shareText, url: referralLink });
        return;
      }
      await navigator.clipboard.writeText(shareText);
      toast.success("Trade summary & referral link copied!");
    } catch {
      // User dismissed native share sheet
    }
  };

  const handleCopyReferral = async () => {
    try {
      await navigator.clipboard.writeText(referralLink);
      setCopiedLink(true);
      toast.success("Referral link copied!");
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      toast.error("Failed to copy referral link");
    }
  };

  const isDarkCard = cardTheme === "dark";

  return (
    <AnimatePresence>
      <div className="fixed inset-0 z-[150] flex items-center justify-center p-4">
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={onClose}
          className="fixed inset-0 bg-black/65 backdrop-blur-sm"
        />

        <motion.div
          initial={{ opacity: 0, scale: 0.96, y: 12 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: 12 }}
          transition={{ duration: 0.2, ease: [0.16, 1, 0.3, 1] }}
          className="relative z-10 w-full max-w-[450px] rounded-[28px] bg-white dark:bg-[#141418] border border-slate-200/80 dark:border-white/10 shadow-[0_32px_90px_-20px_rgba(15,23,42,0.45)] overflow-hidden"
        >
          {/* Modal Header */}
          <div className="px-5 py-4 border-b border-slate-100 dark:border-white/[0.06] flex items-center justify-between gap-2">
            <div>
              <h3 className="text-[15px] font-bold text-slate-900 dark:text-white tracking-tight flex items-center gap-1.5">
                <Sparkles size={14} className="text-amber-500" />
                <span>Share Trade Story</span>
              </h3>
              <p className="text-[11.5px] text-slate-500 dark:text-neutral-400">
                9:16 Instagram Stories export with your invite link
              </p>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <div className="flex items-center p-0.5 rounded-full bg-slate-100 dark:bg-white/[0.06] border border-slate-200/70 dark:border-white/10 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setCardTheme("dark")}
                  className={`px-2.5 py-1 rounded-full cursor-pointer transition-all ${
                    isDarkCard
                      ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900 shadow-xs"
                      : "text-slate-500 dark:text-neutral-400"
                  }`}
                >
                  Obsidian
                </button>
                <button
                  type="button"
                  onClick={() => setCardTheme("light")}
                  className={`px-2.5 py-1 rounded-full cursor-pointer transition-all ${
                    !isDarkCard
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-500 dark:text-neutral-400"
                  }`}
                >
                  Porcelain
                </button>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-white/[0.08] flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer transition-colors"
                aria-label="Close share modal"
              >
                <X size={15} />
              </button>
            </div>
          </div>

          {/* Luxury Story Card Preview */}
          <div className="p-5 bg-slate-100/70 dark:bg-[#0B0C10]">
            <div
              className={`relative rounded-[26px] p-6 overflow-hidden transition-all duration-300 ${
                isDarkCard
                  ? "bg-gradient-to-br from-[#121620] via-[#0B0E14] to-[#07090D] border border-white/[0.14] text-white shadow-[0_28px_60px_-15px_rgba(0,0,0,0.85),inset_0_1px_0_rgba(255,255,255,0.14)]"
                  : "bg-gradient-to-br from-[#FFFFFF] via-[#FAFBFD] to-[#F2F5FA] border border-slate-200/90 text-slate-900 shadow-[0_24px_55px_-16px_rgba(15,23,42,0.16),inset_0_1px_0_rgba(255,255,255,0.9)]"
              }`}
            >
              {/* Ambient Luxury Radial Glow */}
              <div
                className={`pointer-events-none -top-16 -right-16 w-52 h-52 rounded-full blur-3xl absolute ${
                  isWin
                    ? isDarkCard
                      ? "bg-emerald-500/20"
                      : "bg-emerald-500/15"
                    : isDarkCard
                    ? "bg-rose-500/20"
                    : "bg-rose-500/14"
                }`}
              />
              <div
                className={`pointer-events-none -bottom-16 -left-16 w-44 h-44 rounded-full blur-3xl absolute ${
                  isDarkCard ? "bg-amber-400/10" : "bg-blue-500/10"
                }`}
              />

              {/* Official Brand Lockup Row (Proper TradiFive icon + wordmark, no Verified Execution label) */}
              <div className="relative z-10 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <img
                    src="/tf-logo.png"
                    alt="TradiFive"
                    className="w-6 h-6 object-contain shrink-0"
                  />
                  <img
                    src={isDarkCard ? "/Dark mode logo with white.png" : "/Tradifive_logo1.png"}
                    alt="TradiFive"
                    className="h-[19px] w-auto object-contain shrink-0"
                  />
                </div>
                <span
                  className={`px-2.5 py-1 rounded-full text-[10.5px] font-semibold tracking-tight border ${
                    isDarkCard
                      ? "bg-white/[0.06] border-white/10 text-slate-300"
                      : "bg-slate-900/[0.04] border-slate-200/80 text-slate-600"
                  }`}
                >
                  {dateLabel}
                </span>
              </div>

              <div
                className={`mt-4 h-px w-full ${
                  isDarkCard
                    ? "bg-gradient-to-r from-white/15 via-white/5 to-transparent"
                    : "bg-gradient-to-r from-slate-200 via-slate-200/50 to-transparent"
                }`}
              />

              {/* Symbol + Direction + Lots */}
              <div className="relative z-10 mt-4">
                <div className="text-[24px] font-extrabold tracking-tight leading-none">
                  {trade.symbol || "TRADE"}
                </div>
                <div className="mt-2.5 flex items-center gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider border ${
                      isSell
                        ? isDarkCard
                          ? "bg-rose-500/15 border-rose-400/30 text-rose-300"
                          : "bg-rose-50 border-rose-200 text-rose-600"
                        : isDarkCard
                        ? "bg-emerald-500/15 border-emerald-400/30 text-emerald-300"
                        : "bg-emerald-50 border-emerald-200 text-emerald-700"
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        isSell ? "bg-rose-500" : "bg-emerald-500"
                      }`}
                    />
                    {isSell ? "Short · Sell" : "Long · Buy"}
                  </span>
                  <span
                    className={`px-2.5 py-1 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                      isDarkCard
                        ? "bg-white/[0.06] text-slate-300"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {lots} Lots
                  </span>
                </div>

                {/* Realized P&L */}
                <div className="mt-5">
                  <div
                    className={`text-[9.5px] font-bold uppercase tracking-[0.2em] ${
                      isDarkCard ? "text-slate-400" : "text-slate-400"
                    }`}
                  >
                    Realized P&amp;L
                  </div>
                  <div
                    className={`text-[42px] font-black tracking-tight tabular-nums leading-none mt-1 ${
                      isWin
                        ? isDarkCard
                          ? "text-emerald-400 drop-shadow-[0_4px_24px_rgba(16,185,129,0.28)]"
                          : "text-emerald-600"
                        : isDarkCard
                        ? "text-rose-400 drop-shadow-[0_4px_24px_rgba(244,63,94,0.25)]"
                        : "text-rose-600"
                    }`}
                  >
                    {formattedPnl}
                  </div>
                </div>
              </div>

              {/* Sculpted Entry / Exit Ledger Tray */}
              <div
                className={`relative z-10 mt-5 grid grid-cols-2 rounded-2xl p-3.5 border ${
                  isDarkCard
                    ? "bg-white/[0.035] border-white/[0.09]"
                    : "bg-white/95 border-slate-200/80 shadow-[0_2px_12px_rgba(15,23,42,0.03)]"
                }`}
              >
                <div className="pr-3">
                  <div
                    className={`text-[9.5px] font-bold uppercase tracking-[0.14em] ${
                      isDarkCard ? "text-slate-500" : "text-slate-400"
                    }`}
                  >
                    Entry Price
                  </div>
                  <div className="text-[14.5px] font-bold font-mono mt-1 tabular-nums">
                    {entry}
                  </div>
                </div>
                <div
                  className={`pl-3.5 border-l ${
                    isDarkCard ? "border-white/[0.08]" : "border-slate-200/80"
                  }`}
                >
                  <div
                    className={`text-[9.5px] font-bold uppercase tracking-[0.14em] ${
                      isDarkCard ? "text-slate-500" : "text-slate-400"
                    }`}
                  >
                    Exit Price
                  </div>
                  <div className="text-[14.5px] font-bold font-mono mt-1 tabular-nums">
                    {exit}
                  </div>
                </div>
              </div>

              {/* Trader Crest + Luxury Referral Strip */}
              <div
                className={`relative z-10 mt-4 pt-4 border-t flex items-center justify-between gap-3 ${
                  isDarkCard ? "border-white/[0.08]" : "border-slate-200/80"
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {traderAvatar ? (
                    <img
                      src={traderAvatar}
                      alt={traderName}
                      className={`w-9 h-9 rounded-full object-cover shrink-0 border ${
                        isDarkCard ? "border-white/20" : "border-slate-200"
                      }`}
                    />
                  ) : (
                    <div
                      className={`w-9 h-9 rounded-full flex items-center justify-center text-xs font-extrabold shrink-0 border ${
                        isDarkCard
                          ? "bg-white/10 border-white/15 text-white"
                          : "bg-slate-900 border-slate-900 text-white"
                      }`}
                    >
                      {traderInitial}
                    </div>
                  )}
                  <div className="min-w-0">
                    <div className="text-[13px] font-bold truncate leading-tight">
                      {traderName}
                    </div>
                    {traderHandle && (
                      <div
                        className={`text-[11px] truncate mt-0.5 ${
                          isDarkCard ? "text-slate-400" : "text-slate-500"
                        }`}
                      >
                        {traderHandle}
                      </div>
                    )}
                  </div>
                </div>

                <div
                  className={`px-3 py-1.5 rounded-xl text-[10px] font-bold shrink-0 border tracking-wide ${
                    isDarkCard
                      ? "bg-[#D4AF37]/10 border-[#D4AF37]/30 text-[#E6C775]"
                      : "bg-slate-900 text-white border-slate-900"
                  }`}
                >
                  {referralCode}
                </div>
              </div>
            </div>

            {/* Copyable Referral Link Row */}
            <div className="mt-3 flex items-center gap-2 rounded-xl bg-white dark:bg-[#18181D] border border-slate-200/80 dark:border-white/10 px-3 py-2">
              <ExternalLink size={13} className="text-slate-400 shrink-0" />
              <span className="text-[11.5px] text-slate-600 dark:text-neutral-300 truncate flex-1 font-mono">
                {referralLink}
              </span>
              <button
                type="button"
                onClick={handleCopyReferral}
                className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/10 text-slate-800 dark:text-white hover:bg-slate-200 dark:hover:bg-white/15 inline-flex items-center gap-1 cursor-pointer shrink-0 transition-colors"
              >
                {copiedLink ? <Check size={12} className="text-emerald-500" /> : <Copy size={12} />}
                {copiedLink ? "Copied" : "Copy Link"}
              </button>
            </div>
          </div>

          {/* Actions Footer */}
          <div className="px-5 py-3.5 border-t border-slate-100 dark:border-white/[0.06] flex items-center gap-2.5">
            <button
              type="button"
              onClick={handleDownloadStory}
              disabled={downloading}
              className="flex-1 tactile-black-pill h-10 rounded-full text-[12.5px] font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
            >
              <Download size={14} />
              {downloading ? "Generating Story..." : "Download Story PNG"}
            </button>
            <button
              type="button"
              onClick={handleNativeShare}
              className="tactile-white-pill h-10 px-4 rounded-full text-[12.5px] font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Share2 size={14} />
              Share
            </button>
          </div>
        </motion.div>
      </div>
    </AnimatePresence>
  );
}

export default TradeShareModal;
