import React, { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { X, Download, Copy, Check, Share2, ShieldCheck, ExternalLink } from "lucide-react";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";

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

export function TradeShareModal({ trade, currencySymbol = "$", onClose }: TradeShareModalProps) {
  const [traderName, setTraderName] = useState("TradiFive Trader");
  const [traderHandle, setTraderHandle] = useState("@trader");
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
        const { data: { session } } = await supabase.auth.getSession();
        const user = session?.user;
        if (!user || !active) return;

        const { data: prof } = await supabase
          .from("profiles")
          .select("display_name, full_name, username, referral_code")
          .eq("id", user.id)
          .maybeSingle();

        if (!active) return;
        const name = prof?.display_name || prof?.full_name || prof?.username || "TradiFive Trader";
        const uname = prof?.username || user.email?.split("@")[0] || "trader";
        const code =
          prof?.referral_code ||
          `TF-${String(uname).toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 8)}`;

        const origin =
          typeof window !== "undefined" &&
          window.location.origin &&
          !window.location.origin.includes("localhost")
            ? window.location.origin
            : "https://www.tradifive.in";

        setTraderName(name);
        setTraderHandle(`@${String(uname).replace(/^@/, "")}`);
        setReferralCode(code);
        setReferralLink(`${origin}/login?ref=${code}`);
      } catch {
        // Fallback to cached local profile
        try {
          const cachedName = localStorage.getItem("tradifive_cached_display_name");
          const cachedUser = localStorage.getItem("tradifive_cached_username");
          if (cachedName) setTraderName(cachedName);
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
  const isBrokerVerified =
    trade.source === "metaapi" || trade.source === "indian_broker" || trade.source === "mt5";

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

    // Background gradient
    const bg = ctx.createLinearGradient(0, 0, W, H);
    if (isDarkCard) {
      bg.addColorStop(0, "#090B10");
      bg.addColorStop(0.5, "#0F141E");
      bg.addColorStop(1, "#07090D");
    } else {
      bg.addColorStop(0, "#F8FAFC");
      bg.addColorStop(0.5, "#FFFFFF");
      bg.addColorStop(1, "#EEF2F7");
    }
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle accent glow
    const glow = ctx.createRadialGradient(W * 0.5, H * 0.38, 40, W * 0.5, H * 0.38, 520);
    glow.addColorStop(
      0,
      isWin ? "rgba(16, 185, 129, 0.20)" : "rgba(244, 63, 94, 0.18)"
    );
    glow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);

    const drawRoundRect = (x: number, y: number, w: number, h: number, r: number) => {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.arcTo(x + w, y, x + w, y + h, r);
      ctx.arcTo(x + w, y + h, x, y + h, r);
      ctx.arcTo(x, y + h, x, y, r);
      ctx.arcTo(x, y, x + w, y, r);
      ctx.closePath();
    };

    // Main Story Card container
    const cardX = 84;
    const cardY = 230;
    const cardW = W - 168;
    const cardH = 1440;
    drawRoundRect(cardX, cardY, cardW, cardH, 48);
    ctx.fillStyle = isDarkCard ? "rgba(22, 26, 36, 0.92)" : "#FFFFFF";
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = isDarkCard ? "rgba(255,255,255,0.10)" : "rgba(15,23,42,0.08)";
    ctx.stroke();

    // Load TradiFive logo image safely
    await new Promise<void>((resolve) => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        ctx.save();
        drawRoundRect(cardX + 56, cardY + 56, 76, 76, 18);
        ctx.clip();
        ctx.drawImage(img, cardX + 56, cardY + 56, 76, 76);
        ctx.restore();
        resolve();
      };
      img.onerror = () => resolve();
      img.src = "/favicon.png";
    });

    // Brand Wordmark
    ctx.fillStyle = isDarkCard ? "#FFFFFF" : "#0F172A";
    ctx.font = "800 42px Inter, system-ui, -apple-system, sans-serif";
    ctx.fillText("TradiFive", cardX + 154, cardY + 98);

    ctx.fillStyle = isDarkCard ? "#94A3B8" : "#64748B";
    ctx.font = "600 22px Inter, system-ui, -apple-system, sans-serif";
    ctx.fillText(
      isBrokerVerified ? "VERIFIED MT5 EXECUTION" : "TRADE EXECUTION",
      cardX + 154,
      cardY + 132
    );

    // Date pill top-right
    ctx.textAlign = "right";
    ctx.fillStyle = isDarkCard ? "#94A3B8" : "#64748B";
    ctx.font = "600 24px Inter, system-ui, -apple-system, sans-serif";
    ctx.fillText(dateLabel, cardX + cardW - 56, cardY + 106);
    ctx.textAlign = "left";

    // Divider
    ctx.fillStyle = isDarkCard ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.07)";
    ctx.fillRect(cardX + 56, cardY + 180, cardW - 112, 2);

    // Symbol + Side badge
    ctx.fillStyle = isDarkCard ? "#FFFFFF" : "#0F172A";
    ctx.font = "800 72px Inter, system-ui, -apple-system, sans-serif";
    ctx.fillText(trade.symbol || "TRADE", cardX + 56, cardY + 310);

    const sideText = isSell ? "SELL" : "BUY";
    const badgeX = cardX + 56;
    const badgeY = cardY + 345;
    drawRoundRect(badgeX, badgeY, 128, 52, 26);
    ctx.fillStyle = isSell ? "rgba(244, 63, 94, 0.16)" : "rgba(16, 185, 129, 0.16)";
    ctx.fill();
    ctx.fillStyle = isSell ? "#FB7185" : "#10B981";
    ctx.font = "800 24px Inter, system-ui, -apple-system, sans-serif";
    ctx.fillText(sideText, badgeX + 32, badgeY + 34);

    ctx.fillStyle = isDarkCard ? "#94A3B8" : "#64748B";
    ctx.font = "700 28px Inter, system-ui, -apple-system, sans-serif";
    ctx.fillText(`${lots} Lots`, badgeX + 152, badgeY + 36);

    // Hero Net P&L
    ctx.fillStyle = isDarkCard ? "#94A3B8" : "#64748B";
    ctx.font = "700 26px Inter, system-ui, -apple-system, sans-serif";
    ctx.fillText("NET P&L", cardX + 56, cardY + 505);

    ctx.fillStyle = isWin ? "#10B981" : "#F43F5E";
    ctx.font = "900 118px Inter, system-ui, -apple-system, sans-serif";
    ctx.fillText(formattedPnl, cardX + 56, cardY + 630);

    // Stats Box (Entry & Exit)
    const boxY = cardY + 720;
    drawRoundRect(cardX + 56, boxY, cardW - 112, 210, 28);
    ctx.fillStyle = isDarkCard ? "rgba(255,255,255,0.04)" : "#F8FAFC";
    ctx.fill();
    ctx.strokeStyle = isDarkCard ? "rgba(255,255,255,0.08)" : "#E2E8F0";
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.fillStyle = isDarkCard ? "#94A3B8" : "#64748B";
    ctx.font = "700 24px Inter, system-ui, -apple-system, sans-serif";
    ctx.fillText("ENTRY PRICE", cardX + 98, boxY + 68);
    ctx.fillText("EXIT PRICE", cardX + cardW / 2 + 24, boxY + 68);

    ctx.fillStyle = isDarkCard ? "#F8FAFC" : "#0F172A";
    ctx.font = "800 44px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.fillText(entry, cardX + 98, boxY + 136);
    ctx.fillText(exit, cardX + cardW / 2 + 24, boxY + 136);

    // Trader + Referral Invite Footer inside card
    const footY = cardY + 1040;
    ctx.fillStyle = isDarkCard ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.07)";
    ctx.fillRect(cardX + 56, footY, cardW - 112, 2);

    ctx.fillStyle = isDarkCard ? "#FFFFFF" : "#0F172A";
    ctx.font = "800 36px Inter, system-ui, -apple-system, sans-serif";
    ctx.fillText(traderName, cardX + 56, footY + 80);

    ctx.fillStyle = isDarkCard ? "#94A3B8" : "#64748B";
    ctx.font = "600 28px Inter, system-ui, -apple-system, sans-serif";
    ctx.fillText(traderHandle, cardX + 56, footY + 124);

    // Referral pill
    const refY = footY + 185;
    drawRoundRect(cardX + 56, refY, cardW - 112, 130, 26);
    ctx.fillStyle = isDarkCard ? "rgba(37, 99, 235, 0.14)" : "#EFF6FF";
    ctx.fill();
    ctx.strokeStyle = isDarkCard ? "rgba(59, 130, 246, 0.35)" : "#BFDBFE";
    ctx.stroke();

    ctx.fillStyle = isDarkCard ? "#93C5FD" : "#1D4ED8";
    ctx.font = "700 23px Inter, system-ui, -apple-system, sans-serif";
    ctx.fillText(`JOIN TRADIFIVE WITH MY REFERRAL CODE: ${referralCode}`, cardX + 90, refY + 52);

    ctx.fillStyle = isDarkCard ? "#FFFFFF" : "#0F172A";
    ctx.font = "700 26px Inter, system-ui, -apple-system, sans-serif";
    ctx.fillText(referralLink, cardX + 90, refY + 96);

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
          transition={{ duration: 0.18, ease: "easeOut" }}
          className="relative z-10 w-full max-w-[440px] rounded-[26px] bg-white dark:bg-[#141418] border border-slate-200/80 dark:border-white/10 shadow-2xl overflow-hidden"
        >
          {/* Header */}
          <div className="px-5 py-4 border-b border-slate-100 dark:border-white/[0.06] flex items-center justify-between">
            <div>
              <h3 className="text-[15px] font-bold text-slate-900 dark:text-white">
                Share Trade Card
              </h3>
              <p className="text-[11.5px] text-slate-500 dark:text-neutral-400">
                Download for Instagram Stories or share with your referral link
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="flex items-center p-0.5 rounded-full bg-slate-100 dark:bg-white/[0.06] border border-slate-200/70 dark:border-white/10 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => setCardTheme("dark")}
                  className={`px-2.5 py-1 rounded-full cursor-pointer transition-all ${
                    cardTheme === "dark"
                      ? "bg-slate-900 text-white dark:bg-white dark:text-slate-900"
                      : "text-slate-500 dark:text-neutral-400"
                  }`}
                >
                  Dark
                </button>
                <button
                  type="button"
                  onClick={() => setCardTheme("light")}
                  className={`px-2.5 py-1 rounded-full cursor-pointer transition-all ${
                    cardTheme === "light"
                      ? "bg-white text-slate-900 shadow-xs"
                      : "text-slate-500 dark:text-neutral-400"
                  }`}
                >
                  Light
                </button>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 rounded-full bg-slate-100 dark:bg-white/[0.08] flex items-center justify-center text-slate-500 hover:text-slate-900 dark:hover:text-white cursor-pointer"
                aria-label="Close share modal"
              >
                <X size={15} />
              </button>
            </div>
          </div>

          {/* Story Card Preview */}
          <div className="p-5 bg-slate-50 dark:bg-[#0D0D11]">
            <div
              className={`relative rounded-[22px] p-5 border overflow-hidden transition-colors ${
                cardTheme === "dark"
                  ? "bg-gradient-to-br from-[#0B0E14] via-[#111724] to-[#080A0F] border-white/10 text-white shadow-xl"
                  : "bg-gradient-to-br from-white via-slate-50 to-slate-100 border-slate-200 text-slate-900 shadow-md"
              }`}
            >
              {/* Glow */}
              <div
                className={`pointer-events-none absolute -top-14 -right-14 w-44 h-44 rounded-full blur-3xl opacity-25 ${
                  isWin ? "bg-emerald-500" : "bg-rose-500"
                }`}
              />

              {/* Brand Row */}
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <img
                    src="/favicon.png"
                    alt="TradiFive"
                    className="w-8 h-8 rounded-lg object-cover border border-white/15"
                  />
                  <div>
                    <div className="text-[15px] font-extrabold tracking-tight leading-none">
                      TradiFive
                    </div>
                    <div
                      className={`text-[10px] font-bold uppercase tracking-wider mt-1 inline-flex items-center gap-1 ${
                        cardTheme === "dark" ? "text-slate-400" : "text-slate-500"
                      }`}
                    >
                      {isBrokerVerified && <ShieldCheck size={11} className="text-emerald-500" />}
                      {isBrokerVerified ? "Verified Execution" : "Trade Execution"}
                    </div>
                  </div>
                </div>
                <span
                  className={`text-[11px] font-semibold ${
                    cardTheme === "dark" ? "text-slate-400" : "text-slate-500"
                  }`}
                >
                  {dateLabel}
                </span>
              </div>

              {/* Symbol + P&L */}
              <div className="mt-5">
                <div className="flex items-center gap-2">
                  <span className="text-[22px] font-extrabold tracking-tight">
                    {trade.symbol || "TRADE"}
                  </span>
                  <span
                    className={`px-2 py-0.5 rounded-full text-[10.5px] font-bold uppercase ${
                      isSell
                        ? "bg-rose-500/15 text-rose-400"
                        : "bg-emerald-500/15 text-emerald-400"
                    }`}
                  >
                    {isSell ? "SELL" : "BUY"}
                  </span>
                  <span
                    className={`text-[11.5px] font-semibold ${
                      cardTheme === "dark" ? "text-slate-400" : "text-slate-500"
                    }`}
                  >
                    {lots} Lots
                  </span>
                </div>

                <div
                  className={`text-[38px] font-black tracking-tight tabular-nums leading-none mt-2 ${
                    isWin ? "text-emerald-500" : "text-rose-500"
                  }`}
                >
                  {formattedPnl}
                </div>
              </div>

              {/* Entry / Exit */}
              <div
                className={`mt-4 grid grid-cols-2 gap-3 rounded-xl p-3 border ${
                  cardTheme === "dark"
                    ? "bg-white/[0.04] border-white/10"
                    : "bg-white/90 border-slate-200/80"
                }`}
              >
                <div>
                  <div
                    className={`text-[10px] font-bold uppercase tracking-wider ${
                      cardTheme === "dark" ? "text-slate-400" : "text-slate-500"
                    }`}
                  >
                    Entry Price
                  </div>
                  <div className="text-[13.5px] font-bold font-mono mt-0.5 tabular-nums">
                    {entry}
                  </div>
                </div>
                <div>
                  <div
                    className={`text-[10px] font-bold uppercase tracking-wider ${
                      cardTheme === "dark" ? "text-slate-400" : "text-slate-500"
                    }`}
                  >
                    Exit Price
                  </div>
                  <div className="text-[13.5px] font-bold font-mono mt-0.5 tabular-nums">
                    {exit}
                  </div>
                </div>
              </div>

              {/* Trader + Referral Strip */}
              <div
                className={`mt-4 pt-3.5 border-t flex items-center justify-between gap-2 ${
                  cardTheme === "dark" ? "border-white/10" : "border-slate-200"
                }`}
              >
                <div className="min-w-0">
                  <div className="text-[13px] font-bold truncate">{traderName}</div>
                  <div
                    className={`text-[11px] truncate ${
                      cardTheme === "dark" ? "text-slate-400" : "text-slate-500"
                    }`}
                  >
                    {traderHandle}
                  </div>
                </div>
                <div
                  className={`px-2.5 py-1 rounded-lg text-[10.5px] font-bold shrink-0 border ${
                    cardTheme === "dark"
                      ? "bg-blue-500/15 border-blue-400/30 text-blue-300"
                      : "bg-blue-50 border-blue-200 text-blue-700"
                  }`}
                >
                  Code: {referralCode}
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
                className="text-[11px] font-bold px-2.5 py-1 rounded-lg bg-slate-100 dark:bg-white/10 text-slate-800 dark:text-white hover:bg-slate-200 dark:hover:bg-white/15 inline-flex items-center gap-1 cursor-pointer shrink-0"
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
              {downloading ? "Generating PNG..." : "Download Story PNG"}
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
