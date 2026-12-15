import React, { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { motion, AnimatePresence, useMotionValue, animate } from "framer-motion";
import {
  MessageSquare,
  X,
  ArrowUp,
  Plus,
  Copy,
  Check,
  ChevronDown,
  Loader2,
  Image as ImageIcon,
  Video,
  FileText,
  Download,
  CheckCircle2,
  Minimize2,
  Maximize2,
  AlertCircle,
  Lightbulb,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { paper, ghostButton } from "@/components/assistant-ui/elements/surfaces";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import {
  parseChatMessage,
  serializeChatMessage,
  uploadSupportAttachment,
  ChatAttachment
} from "@/utils/supportChat";
import { useLocation, useNavigate } from "react-router-dom";
import ReportProblemModal from "./ReportProblemModal";
import SuggestFeatureModal from "./SuggestFeatureModal";
import { DiscordLogoIcon } from "@/components/icons/DiscordLogoIcon";
import { useTradifiveDiscordUrl } from "@/lib/communityLinks";

export default function FloatingHelpButton() {
  const location = useLocation();
  const navigate = useNavigate();
  const discordUrl = useTradifiveDiscordUrl();
  const [isOpen, setIsOpen] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [showSuggestModal, setShowSuggestModal] = useState(false);
  const [inboxUnread, setInboxUnread] = useState(0);
  const [isMinimized, setIsMinimized] = useState(false);
  const [isBig, setIsBig] = useState<boolean>(() => {
    try {
      return localStorage.getItem("tf_support_window_size") === "big";
    } catch {
      return false;
    }
  });
  const [unreadCount, setUnreadCount] = useState<number>(0);
  const [user, setUser] = useState<any>(null);
  const [activeTicket, setActiveTicket] = useState<any | null>(null);
  const [messages, setMessages] = useState<any[]>([]);
  const [inputText, setInputText] = useState("");
  const [stagedAttachments, setStagedAttachments] = useState<ChatAttachment[]>([]);
  const [isUploading, setIsUploading] = useState(false);
  const [isSending, setIsSending] = useState(false);
  const [sendError, setSendError] = useState<string | null>(null);
  const [showAttachMenu, setShowAttachMenu] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const [lightboxMedia, setLightboxMedia] = useState<ChatAttachment | null>(null);
  const [resolvedNotice, setResolvedNotice] = useState(false);

  // ── Reactive Dark / Light Theme Detection ──
  const [isDark, setIsDark] = useState<boolean>(() => {
    if (typeof document !== "undefined") {
      return document.documentElement.classList.contains("dark");
    }
    return true;
  });

  useEffect(() => {
    const updateTheme = () => {
      const dark = document.documentElement.classList.contains("dark");
      setIsDark(dark);
    };
    updateTheme();

    const observer = new MutationObserver(updateTheme);
    observer.observe(document.documentElement, {
      attributes: true,
      attributeFilter: ["class"]
    });

    window.addEventListener("storage", updateTheme);
    return () => {
      observer.disconnect();
      window.removeEventListener("storage", updateTheme);
    };
  }, []);

  // ── Drag & Drop Persistence (Zero-Reset, Drops Wherever Released) ──
  const [btnPos, setBtnPos] = useState<{ x: number; y: number }>(() => {
    try {
      const saved = localStorage.getItem("tf_support_btn_pos");
      if (saved) {
        const parsed = JSON.parse(saved);
        if (typeof parsed.x === "number" && typeof parsed.y === "number") {
          return { x: parsed.x, y: parsed.y };
        }
      }
    } catch {}
    return { x: 0, y: 0 };
  });

  const [activeCorner, setActiveCorner] = useState<"bottom-right" | "bottom-left" | "top-left" | "top-right">(() => {
    try {
      const savedCorner = localStorage.getItem("tf_support_corner");
      if (savedCorner === "bottom-left" || savedCorner === "top-left" || savedCorner === "top-right" || savedCorner === "bottom-right") {
        return savedCorner;
      }
    } catch {}
    return "bottom-right";
  });

  const x = useMotionValue(btnPos.x);
  const y = useMotionValue(btnPos.y);

  // Keep motion values synced with state
  useEffect(() => {
    x.set(btnPos.x);
    y.set(btnPos.y);
  }, [btnPos.x, btnPos.y]);

  const [hasMoved, setHasMoved] = useState(() => btnPos.x !== 0 || btnPos.y !== 0);
  const [isCurrentlyDragging, setIsCurrentlyDragging] = useState(false);
  const isDraggingRef = useRef(false);
  const dragJustEndedRef = useRef(false);

  // ── High-Performance Global Window Pointer Drag ──
  const handlePointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0 && e.pointerType === "mouse") return;
    e.preventDefault();

    const startClientX = e.clientX;
    const startClientY = e.clientY;
    const startX = x.get();
    const startY = y.get();

    let hasDragged = false;

    const onPointerMove = (moveEv: PointerEvent) => {
      const deltaX = moveEv.clientX - startClientX;
      const deltaY = moveEv.clientY - startClientY;

      if (!hasDragged && Math.hypot(deltaX, deltaY) > 4) {
        hasDragged = true;
        isDraggingRef.current = true;
        setIsCurrentlyDragging(true);
      }

      if (hasDragged) {
        let newX = startX + deltaX;
        let newY = startY + deltaY;

        if (typeof window !== "undefined") {
          const maxLeft = -(window.innerWidth - 74);
          const maxTop = -(window.innerHeight - 74);
          newX = Math.min(8, Math.max(maxLeft, newX));
          newY = Math.min(8, Math.max(maxTop, newY));
        }

        x.set(newX);
        y.set(newY);
      }
    };

    const onPointerUp = () => {
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("pointerup", onPointerUp);
      window.removeEventListener("pointercancel", onPointerUp);

      setIsCurrentlyDragging(false);

      if (hasDragged) {
        // Drag finished: store position permanently without resetting
        dragJustEndedRef.current = true;
        setTimeout(() => {
          dragJustEndedRef.current = false;
          isDraggingRef.current = false;
        }, 120);

        const curX = x.get();
        const curY = y.get();

        setBtnPos({ x: curX, y: curY });
        setHasMoved(curX !== 0 || curY !== 0);

        const isLeft = typeof window !== "undefined" && curX < -(window.innerWidth - 106) / 2;
        const isTop = typeof window !== "undefined" && curY < -(window.innerHeight - 106) / 2;
        const quadrant = isTop ? (isLeft ? "top-left" : "top-right") : (isLeft ? "bottom-left" : "bottom-right");
        setActiveCorner(quadrant);

        try {
          localStorage.setItem("tf_support_btn_pos", JSON.stringify({ x: curX, y: curY }));
          localStorage.setItem("tf_support_corner", quadrant);
        } catch {}
      } else {
        isDraggingRef.current = false;
        // Clean single click -> toggle support chat window
        if (!dragJustEndedRef.current) {
          if (isOpen) {
            setIsOpen(false);
          } else {
            handleOpen();
          }
        }
      }
    };

    window.addEventListener("pointermove", onPointerMove);
    window.addEventListener("pointerup", onPointerUp);
    window.addEventListener("pointercancel", onPointerUp);
  };

  const handleResetPos = () => {
    animate(x, 0, { type: "spring", stiffness: 400, damping: 28 });
    animate(y, 0, { type: "spring", stiffness: 400, damping: 28 });
    setBtnPos({ x: 0, y: 0 });
    setHasMoved(false);
    setActiveCorner("bottom-right");
    try {
      localStorage.removeItem("tf_support_btn_pos");
      localStorage.removeItem("tf_support_corner");
    } catch {}
    toast.success("Support button reset to bottom-right corner");
  };

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [fileAccept, setFileAccept] = useState("*/*");
  const messagesEndRef = useRef<HTMLDivElement>(null);

  const toggleWindowSize = () => {
    const next = !isBig;
    setIsBig(next);
    try {
      localStorage.setItem("tf_support_window_size", next ? "big" : "normal");
    } catch {}
  };

  const handleOpen = () => {
    setIsOpen(true);
    setIsMinimized(false);
    setUnreadCount(0);
  };

  // 1. Check user auth
  useEffect(() => {
    supabase.auth.getUser().then(({ data }) => {
      setUser(data?.user || null);
    });

    const { data: authListener } = supabase.auth.onAuthStateChange((_, session) => {
      setUser(session?.user || null);
    });

    return () => {
      authListener.subscription.unsubscribe();
    };
  }, []);

  // Fetch unread inbox messages for Mailbox badge in footer
  useEffect(() => {
    if (!user?.id) return;
    supabase
      .from("direct_messages")
      .select("id", { count: "exact", head: true })
      .eq("receiver_id", user.id)
      .eq("is_read", false)
      .then(({ count }) => {
        if (typeof count === "number") setInboxUnread(count);
      });
  }, [user?.id]);

  // Close Support Desk cleanly on Escape
  useEffect(() => {
    if (!isOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setShowAttachMenu(false);
        setIsOpen(false);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isOpen]);

  // 2. Fetch existing open ticket when opened or user identified (create lazily on first message)
  useEffect(() => {
    if (!user?.id) return;

    const fetchTicket = async () => {
      const { data } = await supabase
        .from("support_tickets")
        .select("*")
        .eq("user_id", user.id)
        .in("status", ["open", "in_progress", "in-progress"])
        .order("created_at", { ascending: false })
        .limit(1);

      if (data && data.length > 0) {
        setActiveTicket(data[0]);
      }
    };

    fetchTicket();
  }, [isOpen, user?.id]);

  // 3. Fetch replies, subscribe to Realtime, and maintain 3s polling backup
  useEffect(() => {
    if (!activeTicket?.id) {
      setMessages([]);
      return;
    }

    const fetchReplies = async () => {
      const { data } = await supabase
        .from("ticket_replies")
        .select("*")
        .eq("ticket_id", activeTicket.id)
        .order("created_at", { ascending: true });

      if (data) {
        setMessages(data);
        setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
      }
    };

    fetchReplies();

    // Realtime channel
    const channel = supabase
      .channel(`floating_ticket_${activeTicket.id}`)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "ticket_replies",
          filter: `ticket_id=eq.${activeTicket.id}`
        },
        (payload) => {
          setMessages((prev) => {
            if (prev.some((m) => m.id === payload.new.id)) return prev;
            return [...prev, payload.new];
          });
          if (payload.new.admin_id && (!isOpen || isMinimized)) {
            setUnreadCount((c) => c + 1);
          }
          setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
        }
      )
      .on(
        "postgres_changes",
        {
          event: "UPDATE",
          schema: "public",
          table: "support_tickets",
          filter: `id=eq.${activeTicket.id}`
        },
        (payload) => {
          if (payload.new.status === "resolved") {
            setResolvedNotice(true);
            setActiveTicket((prev: any) => ({ ...prev, status: "resolved" }));
          }
        }
      )
      .subscribe();

    // 3-second polling sync fallback
    const interval = setInterval(async () => {
      const { data } = await supabase
        .from("ticket_replies")
        .select("*")
        .eq("ticket_id", activeTicket.id)
        .order("created_at", { ascending: true });

      if (data && data.length > 0) {
        setMessages((prev) => {
          if (data.length > prev.length) {
            const newCount = data.length - prev.length;
            const newItems = data.slice(prev.length);
            if (newItems.some((m) => m.admin_id) && (!isOpen || isMinimized)) {
              setUnreadCount((c) => c + newCount);
            }
            setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
            return data;
          }
          return prev;
        });
      }
    }, 3000);

    return () => {
      supabase.removeChannel(channel);
      clearInterval(interval);
    };
  }, [activeTicket?.id, isOpen, isMinimized]);

  // 4. File picker trigger
  const triggerFilePicker = (acceptType: "all" | "image" | "video" | "document") => {
    setShowAttachMenu(false);
    let accept = "*/*";
    if (acceptType === "image") accept = "image/*";
    else if (acceptType === "video") accept = "video/*";
    else if (acceptType === "document") accept = ".pdf,.doc,.docx,.txt,.csv,.log,.zip";
    setFileAccept(accept);

    setTimeout(() => {
      fileInputRef.current?.click();
    }, 50);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = e.target.files;
    if (!files || files.length === 0) return;

    setSendError(null);
    setIsUploading(true);
    toast.loading("Uploading attachment...", { id: "attach-float" });

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      try {
        const att = await uploadSupportAttachment(file, user?.id);
        if (att) {
          setStagedAttachments((prev) => [...prev, att]);
          toast.success(`Attached ${file.name}`, { id: "attach-float" });
        } else {
          setSendError(`Could not upload ${file.name}. Please try again.`);
          toast.error(`Could not upload ${file.name}`, { id: "attach-float" });
        }
      } catch (err) {
        console.error(err);
        setSendError(`Upload failed for ${file.name}. Please try again.`);
        toast.error(`Upload failed for ${file.name}`, { id: "attach-float" });
      }
    }

    setIsUploading(false);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeStagedAttachment = (idx: number) => {
    setStagedAttachments((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleCopyMessage = (msgId: string, text: string) => {
    if (!text) return;
    navigator.clipboard?.writeText(text);
    setCopiedId(msgId);
    setTimeout(() => {
      setCopiedId((prev) => (prev === msgId ? null : prev));
    }, 1800);
  };

  // 5. Send message (ensures a ticket exists lazily before inserting reply)
  const handleSendMessage = async (overrideText?: string) => {
    const textToSend = typeof overrideText === "string" ? overrideText : inputText;
    const attachmentsToSend = typeof overrideText === "string" ? [] : stagedAttachments;
    if (!textToSend.trim() && attachmentsToSend.length === 0) return;

    setSendError(null);
    setIsSending(true);

    let targetTicket = activeTicket;
    if (!targetTicket || targetTicket.status === "resolved") {
      if (!user?.id) {
        setSendError("Please sign in to message Support Desk.");
        setIsSending(false);
        return;
      }
      const { data: newTicket, error: ticketErr } = await supabase
        .from("support_tickets")
        .insert([
          {
            user_id: user.id,
            subject: `Live Support (${new Date().toLocaleDateString([], { month: "short", day: "numeric" })})`,
            description: `Live chat session initiated by user via Support Desk.`,
            status: "open",
            priority: "high"
          }
        ])
        .select()
        .single();

      if (ticketErr || !newTicket) {
        console.warn("Support ticket error:", ticketErr);
        setSendError(ticketErr?.message ? `Could not start support ticket: ${ticketErr.message}` : "Could not start a support ticket. Please try again.");
        setIsSending(false);
        return;
      }
      targetTicket = newTicket;
      setActiveTicket(newTicket);
      setResolvedNotice(false);
    }

    const serialized = serializeChatMessage(textToSend, attachmentsToSend);
    if (typeof overrideText !== "string") {
      setInputText("");
      setStagedAttachments([]);
      if (composerRef.current) composerRef.current.style.height = "auto";
    }

    const { data, error } = await supabase
      .from("ticket_replies")
      .insert([
        {
          ticket_id: targetTicket.id,
          admin_id: null,
          message: serialized
        }
      ])
      .select()
      .single();

    if (error) {
      console.warn("Realtime insert error:", error);
      if (typeof overrideText !== "string") {
        setInputText(textToSend);
        setStagedAttachments(attachmentsToSend);
      }
      setSendError("Could not send your message. Please try again.");
    } else if (data) {
      setMessages((prev) => {
        if (prev.some((m) => m.id === data.id)) return prev;
        return [...prev, data];
      });
    }

    setIsSending(false);
    setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 100);
  };

  // 6. Resolve ticket
  const handleMarkResolved = async () => {
    if (!activeTicket) return;
    await supabase.from("support_tickets").update({ status: "resolved" }).eq("id", activeTicket.id);
    setActiveTicket((prev: any) => ({ ...prev, status: "resolved" }));
    setResolvedNotice(true);
    toast.success("Ticket marked as solved");
  };

  // Only show after user is logged in, and never show on landing/login/auth or admin pages
  const isHiddenRoute =
    !user ||
    location.pathname === "/" ||
    location.pathname === "/landing" ||
    location.pathname === "/landing_clean" ||
    location.pathname === "/login" ||
    location.pathname === "/register" ||
    location.pathname === "/signup" ||
    location.pathname === "/auth" ||
    location.pathname === "/forgot-password" ||
    location.pathname === "/reset-password" ||
    location.pathname.startsWith("/settings") ||
    location.pathname.startsWith("/admin");

  if (isHiddenRoute) {
    return null;
  }

  return (
    <>
      {/* Centered Bottom Discord Community Link */}
      <a
        href={discordUrl}
        target="_blank"
        rel="noopener noreferrer"
        title="Join Official TradiFive Discord Community"
        className="hidden md:inline-flex items-center gap-1.5 transition-colors"
        style={{
          position: "fixed",
          bottom: 4,
          left: "50%",
          transform: "translateX(-50%)",
          zIndex: 9988,
          fontSize: 11,
          fontWeight: 600,
          letterSpacing: "-0.01em",
          color: isDark ? "rgba(255, 255, 255, 0.55)" : "#64748b",
          userSelect: "none",
        }}
        onMouseEnter={(e) => (e.currentTarget.style.color = isDark ? "#ffffff" : "#4338CA")}
        onMouseLeave={(e) =>
          (e.currentTarget.style.color = isDark ? "rgba(255, 255, 255, 0.55)" : "#64748b")
        }
      >
        <DiscordLogoIcon size={12.5} className="text-[#5865F2]" />
        <span>Join Discord</span>
      </a>

      {/* Bottom Floating Action Dock (Report, Suggest, Help - matches requested layout & Picture 3) */}
      {/* ── 1. Bottom Footer Action Strip (Down below the white page, refined compact size & uniform monochrome aesthetic) ── */}
      <div
        className="hidden md:flex"
        style={{
          position: "fixed",
          bottom: 4,
          right: 24,
          zIndex: 9988,
          alignItems: "center",
          gap: 14,
          fontSize: 11,
          fontWeight: 500,
          letterSpacing: "-0.01em",
          color: isDark ? "rgba(255, 255, 255, 0.45)" : "#64748b",
          userSelect: "none",
        }}
      >
        {/* Support Link (Opens live chat support desk) */}
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          title="Support Desk"
          style={{
            background: "transparent",
            border: "none",
            display: "flex",
            alignItems: "center",
            gap: 4.5,
            cursor: "pointer",
            color: isOpen ? (isDark ? "#ffffff" : "#0f172a") : "inherit",
            fontSize: "inherit",
            fontWeight: isOpen ? 600 : "inherit",
            padding: 0,
            transition: "all 0.15s ease",
          }}
          className="active:scale-95 hover:opacity-100"
          onMouseEnter={(e) => (e.currentTarget.style.color = isDark ? "#ffffff" : "#0f172a")}
          onMouseLeave={(e) =>
            (e.currentTarget.style.color = isOpen
              ? isDark
                ? "#ffffff"
                : "#0f172a"
              : isDark
              ? "rgba(255, 255, 255, 0.45)"
              : "#64748b")
          }
        >
          <MessageSquare size={12} strokeWidth={1.8} />
          <span>Support</span>
          {unreadCount > 0 && (
            <span
              style={{
                padding: "0.5px 4.5px",
                borderRadius: 9999,
                background: "#ef4444",
                color: "#ffffff",
                fontSize: 9,
                fontWeight: 800,
                lineHeight: 1.1,
              }}
            >
              {unreadCount}
            </span>
          )}
        </button>

        {/* Suggest Link (Opens bottom sheet with backside page scale & blur) */}
        <button
          type="button"
          onClick={() => setShowSuggestModal(true)}
          title="Suggest a Feature"
          style={{
            background: "transparent",
            border: "none",
            display: "flex",
            alignItems: "center",
            gap: 4.5,
            cursor: "pointer",
            color: "inherit",
            fontSize: "inherit",
            fontWeight: "inherit",
            padding: 0,
            transition: "color 0.15s ease",
          }}
          onMouseEnter={(e) => (e.currentTarget.style.color = isDark ? "#ffffff" : "#0f172a")}
          onMouseLeave={(e) => (e.currentTarget.style.color = isDark ? "rgba(255, 255, 255, 0.45)" : "#64748b")}
        >
          <Lightbulb size={12} strokeWidth={1.8} />
          <span>Suggest</span>
        </button>

        {/* Report Link (Opens bottom sheet with backside page scale & blur) */}
        <button
          type="button"
          onClick={() => setShowReportModal(true)}
          title="Report a Problem"
          style={{
            background: "transparent",
            border: "none",
            display: "flex",
            alignItems: "center",
            gap: 4.5,
            cursor: "pointer",
            color: "inherit",
            fontSize: "inherit",
            fontWeight: "inherit",
            padding: 0,
            transition: "color 0.15s ease",
          }}
          onMouseEnter={(e) => (e.currentTarget.style.color = isDark ? "#ffffff" : "#0f172a")}
          onMouseLeave={(e) => (e.currentTarget.style.color = isDark ? "rgba(255, 255, 255, 0.45)" : "#64748b")}
        >
          <AlertCircle size={12} strokeWidth={1.8} />
          <span>Report</span>
        </button>
      </div>

      {/* Modals for Report a Problem & Suggest a Feature */}
      <ReportProblemModal
        isOpen={showReportModal}
        onClose={() => setShowReportModal(false)}
        userId={user?.id}
        username={user?.user_metadata?.username || user?.email?.split('@')[0]}
      />

      <SuggestFeatureModal
        isOpen={showSuggestModal}
        onClose={() => setShowSuggestModal(false)}
        userId={user?.id}
        username={user?.user_metadata?.username || user?.email?.split('@')[0]}
      />

      {/* Hidden file input (shared across centered & docked composer) */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        accept={fileAccept}
        multiple
        style={{ display: "none" }}
      />

      {/* Support Desk Modal anchored strictly to bottom-right via Portal (zero Popper offset) */}
      {typeof document !== "undefined" &&
        isOpen &&
        createPortal(
          <>
            <div className="aui-root fixed right-4 bottom-20 sm:bottom-4 size-11 z-[9998]">
              <button
                type="button"
                onClick={() => {
                  setShowAttachMenu(false);
                  setIsOpen(false);
                }}
                aria-label="Close Support Desk"
                className="flex size-full cursor-pointer items-center justify-center rounded-full border border-border/60 bg-background text-foreground shadow-lg transition-[border-color,transform] duration-150 ease-out hover:border-border active:scale-95"
              >
                <ChevronDown className="size-5" />
              </button>
            </div>

            <div
              role="dialog"
              aria-modal="false"
              aria-label="Support Desk"
              className={cn(
                "group/modal aui-root aui-mini-coach aui-support-modal-content bg-popover text-popover-foreground ring-foreground/10",
                "fixed right-4 bottom-[8.75rem] sm:bottom-[4.75rem] z-[9999]",
                "animate-in fade-in-0 zoom-in-95 slide-in-from-bottom-2 duration-200",
                "flex flex-col overflow-clip overscroll-contain rounded-xl p-0 antialiased ring-1 shadow-[0_16px_48px_-24px_rgb(0_0_0/0.25)] dark:shadow-[0_16px_48px_-24px_rgb(0_0_0/0.6)] outline-none",
                isBig
                  ? "h-[min(740px,calc(100vh-7rem))] w-[min(640px,calc(100vw-2rem))]"
                  : "h-[500px] max-h-[calc(100vh-7rem)] w-[400px] max-w-[calc(100vw-2rem)]"
              )}
            >
          {/* Header (matching AssistantModalHeader) */}
          <div className="border-foreground/10 flex h-11 shrink-0 items-center gap-2 border-b ps-3.5 pe-2">
            <div className="min-w-0 flex-1">
              <h4 className="truncate text-[13px] font-medium leading-tight text-foreground">
                Support Desk
              </h4>
              <p className="truncate text-[10.5px] leading-tight text-muted-foreground tabular-nums">
                {activeTicket
                  ? `Ticket #${activeTicket.id.slice(0, 8)} · TradiFive Support Team`
                  : "TradiFive Help Centre"}
              </p>
            </div>

            <div className="flex shrink-0 items-center gap-1">
              {activeTicket && activeTicket.status !== "resolved" && (
                <button
                  type="button"
                  onClick={handleMarkResolved}
                  className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[11px] font-medium text-emerald-600 transition-colors hover:bg-emerald-500/10 dark:text-emerald-400"
                  title="Mark ticket as solved"
                >
                  <CheckCircle2 className="size-3.5" />
                  <span>Solved</span>
                </button>
              )}

              <button
                type="button"
                onClick={toggleWindowSize}
                className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
                title={isBig ? "Compact View" : "Expand View"}
              >
                {isBig ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
              </button>

              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="flex size-7 items-center justify-center rounded-md text-muted-foreground transition-colors hover:bg-muted/60 hover:text-foreground"
                title="Close Support Desk"
              >
                <X className="size-3.5" />
              </button>
            </div>
          </div>

          {(() => {
            const composerShell = (
              <div
                data-slot="aui_composer-shell"
                className="relative flex w-full cursor-text flex-col gap-2 rounded-2xl border border-foreground/10 bg-card p-2 transition-[border-color] focus-within:border-foreground/25"
              >
                {stagedAttachments.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 px-1 pt-0.5">
                    {stagedAttachments.map((att, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-1.5 rounded-lg border border-border/60 bg-muted/40 px-2 py-1 text-[11px] text-foreground"
                      >
                        {att.type === "image" && <ImageIcon className="size-3 text-blue-500" />}
                        {att.type === "video" && <Video className="size-3 text-violet-500" />}
                        {att.type === "document" && <FileText className="size-3 text-emerald-500" />}
                        <span className="max-w-[120px] truncate">{att.name}</span>
                        <button
                          type="button"
                          onClick={() => removeStagedAttachment(idx)}
                          className="text-muted-foreground hover:text-foreground"
                          aria-label={`Remove ${att.name}`}
                        >
                          <X className="size-3" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <textarea
                  ref={composerRef}
                  value={inputText}
                  rows={1}
                  placeholder="Send a message..."
                  aria-label="Message support team"
                  onChange={(e) => {
                    setInputText(e.target.value);
                    e.target.style.height = "auto";
                    e.target.style.height = `${Math.min(e.target.scrollHeight, 144)}px`;
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" && !e.shiftKey) {
                      e.preventDefault();
                      handleSendMessage();
                    }
                  }}
                  className="max-h-36 min-h-10 w-full resize-none bg-transparent px-2.5 py-1 text-sm leading-6 text-foreground placeholder:text-muted-foreground/60 outline-none"
                />

                <div className="relative flex items-center justify-between">
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowAttachMenu((v) => !v)}
                      title="Add attachment"
                      aria-label="Add attachment"
                      className="flex size-7 items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-foreground/[0.06] hover:text-foreground dark:hover:bg-foreground/[0.09]"
                    >
                      <Plus className="size-4" />
                    </button>

                    {showAttachMenu && (
                      <div className="absolute bottom-9 left-0 z-20 flex w-36 flex-col rounded-xl border border-border/70 bg-popover p-1 text-xs text-popover-foreground shadow-lg">
                        <button
                          type="button"
                          onClick={() => triggerFilePicker("image")}
                          className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-accent"
                        >
                          <ImageIcon className="size-3.5 text-blue-500" />
                          <span>Photo</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => triggerFilePicker("video")}
                          className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-accent"
                        >
                          <Video className="size-3.5 text-violet-500" />
                          <span>Video</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => triggerFilePicker("document")}
                          className="flex items-center gap-2 rounded-lg px-2.5 py-1.5 text-left hover:bg-accent"
                        >
                          <FileText className="size-3.5 text-emerald-500" />
                          <span>Document</span>
                        </button>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleSendMessage()}
                    disabled={isSending || isUploading || (!inputText.trim() && stagedAttachments.length === 0)}
                    aria-label="Send message"
                    className={cn(
                      "flex size-7 items-center justify-center rounded-full transition-all",
                      isSending || isUploading || (!inputText.trim() && stagedAttachments.length === 0)
                        ? "bg-muted text-muted-foreground opacity-50 cursor-not-allowed"
                        : "bg-foreground text-background hover:opacity-90 active:scale-95 cursor-pointer"
                    )}
                  >
                    {isSending || isUploading ? (
                      <Loader2 className="size-3.5 animate-spin" />
                    ) : (
                      <ArrowUp className="size-4" />
                    )}
                  </button>
                </div>
              </div>
            );

            if (messages.length === 0 && !isSending && !isUploading && !sendError) {
              return (
                <div className="flex min-h-0 flex-1 flex-col justify-center overflow-y-auto px-4 py-6">
                  <div className="mx-auto flex w-full max-w-[44rem] flex-col gap-5">
                    <div className="px-1">
                      <h3 className="text-2xl font-medium tracking-tight text-foreground">
                        How can we help you today?
                      </h3>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Send a message below and a member of TradiFive&apos;s support team will reply here.
                      </p>
                    </div>

                    {resolvedNotice && (
                      <div className="rounded-md bg-emerald-500/10 px-3 py-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                        This inquiry was marked resolved. Send a message anytime if you need help again.
                      </div>
                    )}

                    {composerShell}

                    <div className="flex flex-col gap-0.5">
                      {[
                        {
                          title: "MT5 & broker setup",
                          desc: "help connecting my trading account",
                          prompt: "Hi Support Team, I need help connecting my MT5 / broker account."
                        },
                        {
                          title: "Billing & settlements",
                          desc: "plan, invoice or payout question",
                          prompt: "Hi Support Team, I have a question about my billing or plan."
                        },
                        {
                          title: "Account & Risk Guard",
                          desc: "settings, rules or technical issue",
                          prompt: "Hi Support Team, I need assistance with my account or Risk Guard settings."
                        }
                      ].map((item) => (
                        <button
                          key={item.title}
                          type="button"
                          onClick={() => handleSendMessage(item.prompt)}
                          className="group flex w-full items-baseline gap-2.5 rounded-md px-2 py-2 text-start text-sm transition-colors hover:bg-foreground/[0.03]"
                        >
                          <span
                            aria-hidden
                            className="font-mono text-xs text-muted-foreground/60 transition-colors group-hover:text-foreground"
                          >
                            {">"}
                          </span>
                          <span className="min-w-0 flex-1 truncate">
                            <span className="text-foreground">{item.title}</span>{" "}
                            <span className="text-muted-foreground">{item.desc}</span>
                          </span>
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              );
            }

            return (
              <>
                <div className="min-h-0 flex-1 overflow-y-auto px-3.5 py-4 space-y-5">
                  {resolvedNotice && (
                    <div className="rounded-md bg-emerald-500/10 px-3 py-2 text-center text-xs font-medium text-emerald-700 dark:text-emerald-300">
                      This inquiry was marked resolved. Send another message anytime if you still need help.
                    </div>
                  )}

                  {messages.map((m, idx) => {
                    const isUser = !m.admin_id;
                    const parsed = parseChatMessage(m.message);
                    const msgKey = String(m.id || idx);
                    const timeStr = new Date(m.created_at || Date.now()).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit"
                    });

                    const renderAttachments = (atts?: ChatAttachment[]) => {
                      if (!atts || atts.length === 0) return null;
                      return (
                        <div className={cn("flex flex-col gap-2", parsed.text && "mt-2")}>
                          {atts.map((att, aIdx) => {
                            if (att.type === "image") {
                              return (
                                <div
                                  key={aIdx}
                                  onClick={() => setLightboxMedia(att)}
                                  className="cursor-pointer overflow-hidden rounded-xl border border-border/60 bg-muted/30"
                                >
                                  <img
                                    src={att.url}
                                    alt={att.name}
                                    className={cn(
                                      "block w-full object-contain bg-muted/20",
                                      isBig ? "max-h-72" : "max-h-44"
                                    )}
                                  />
                                  <span className="block truncate px-2.5 py-1 text-[10.5px] text-muted-foreground">
                                    {att.name}
                                  </span>
                                </div>
                              );
                            }
                            if (att.type === "video") {
                              return (
                                <div
                                  key={aIdx}
                                  className="overflow-hidden rounded-xl border border-border/60 bg-muted/30"
                                >
                                  <video
                                    src={att.url}
                                    controls
                                    className={cn("block w-full", isBig ? "max-h-72" : "max-h-44")}
                                  />
                                  <span className="block truncate px-2.5 py-1 text-[10.5px] text-muted-foreground">
                                    {att.name}
                                  </span>
                                </div>
                              );
                            }
                            return (
                              <a
                                key={aIdx}
                                href={att.url}
                                target="_blank"
                                rel="noreferrer"
                                download={att.name}
                                className="flex items-center gap-2 rounded-xl border border-border/60 bg-muted/30 px-2.5 py-2 text-foreground transition-colors hover:bg-muted/60"
                              >
                                <FileText className="size-4 shrink-0 text-muted-foreground" />
                                <div className="min-w-0 flex-1">
                                  <span className="block truncate text-xs font-medium">{att.name}</span>
                                  {att.size && (
                                    <span className="block text-[10px] text-muted-foreground">
                                      {(att.size / 1024).toFixed(1)} KB
                                    </span>
                                  )}
                                </div>
                                <Download className="size-3.5 shrink-0 text-muted-foreground" />
                              </a>
                            );
                          })}
                        </div>
                      );
                    };

                    if (isUser) {
                      return (
                        <div
                          key={msgKey}
                          className="group/message fade-in slide-in-from-bottom-1 animate-in flex flex-col items-end duration-150"
                        >
                          <div className="relative flex max-w-[85%] items-center justify-end gap-1.5">
                            {parsed.text && (
                              <button
                                type="button"
                                onClick={() => handleCopyMessage(msgKey, parsed.text)}
                                aria-label="Copy message"
                                className={cn(
                                  ghostButton,
                                  "size-7 shrink-0 opacity-0 transition-opacity group-hover/message:opacity-100 focus-visible:opacity-100"
                                )}
                              >
                                {copiedId === msgKey ? (
                                  <Check className="size-3.5" />
                                ) : (
                                  <Copy className="size-3.5" />
                                )}
                              </button>
                            )}
                            <div
                              className={cn(
                                paper,
                                "aui-user-message-content rounded-2xl px-3.5 py-2 text-sm leading-relaxed text-foreground break-words"
                              )}
                            >
                              {parsed.text && <p className="m-0 whitespace-pre-wrap">{parsed.text}</p>}
                              {renderAttachments(parsed.attachments)}
                            </div>
                          </div>
                          <span className="mt-1 px-1 text-[10px] text-muted-foreground tabular-nums opacity-70">
                            {timeStr}
                          </span>
                        </div>
                      );
                    }

                    return (
                      <div
                        key={msgKey}
                        className="group/message fade-in slide-in-from-bottom-1 animate-in flex flex-col items-start px-1 duration-150"
                      >
                        <div className="mb-1 flex items-center gap-1.5 text-[11px] font-medium text-muted-foreground">
                          <span>Support Team</span>
                          <span>·</span>
                          <span className="tabular-nums">{timeStr}</span>
                        </div>
                        <div className="max-w-[92%] text-sm leading-relaxed text-foreground break-words">
                          {parsed.text && <p className="m-0 whitespace-pre-wrap">{parsed.text}</p>}
                          {renderAttachments(parsed.attachments)}
                        </div>
                        {parsed.text && (
                          <div className="flex items-center gap-1 pt-1 opacity-0 transition-opacity group-hover/message:opacity-100 focus-within:opacity-100">
                            <button
                              type="button"
                              onClick={() => handleCopyMessage(msgKey, parsed.text)}
                              aria-label="Copy reply"
                              className={cn(ghostButton, "size-7")}
                            >
                              {copiedId === msgKey ? (
                                <Check className="size-3.5" />
                              ) : (
                                <Copy className="size-3.5" />
                              )}
                            </button>
                          </div>
                        )}
                      </div>
                    );
                  })}

                  {isUploading && (
                    <p className="shimmer px-1 text-sm text-muted-foreground">
                      Uploading attachment&hellip;
                    </p>
                  )}

                  {isSending && !isUploading && (
                    <p className="shimmer px-1 text-sm text-muted-foreground">
                      Sending message&hellip;
                    </p>
                  )}

                  {!isSending &&
                    !isUploading &&
                    activeTicket &&
                    activeTicket.status !== "resolved" &&
                    messages.length > 0 &&
                    !messages[messages.length - 1]?.admin_id && (
                      <p className="shimmer px-1 text-xs text-muted-foreground">
                        Waiting for support team reply&hellip;
                      </p>
                    )}

                  {sendError && (
                    <div className="flex items-center justify-between gap-2 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive dark:text-red-300">
                      <span className="min-w-0 flex-1">{sendError}</span>
                      <button
                        type="button"
                        onClick={() => setSendError(null)}
                        className="text-xs font-medium underline-offset-2 hover:underline"
                      >
                        Dismiss
                      </button>
                    </div>
                  )}

                  <div ref={messagesEndRef} />
                </div>

                <div className="shrink-0 bg-popover px-3 pb-3 pt-1">
                  {composerShell}
                </div>
              </>
            );
          })()}
            </div>
          </>,
          document.body
        )}

      {/* Lightbox Preview Modal */}
      <AnimatePresence>
        {lightboxMedia && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setLightboxMedia(null)}
            style={{
              position: "fixed",
              inset: 0,
              zIndex: 99999,
              background: "rgba(0,0,0,0.85)",
              backdropFilter: "blur(8px)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              padding: 24
            }}
          >
            <div
              onClick={(e) => e.stopPropagation()}
              style={{
                position: "relative",
                maxWidth: "90vw",
                maxHeight: "90vh",
                borderRadius: 16,
                overflow: "hidden",
                border: "1px solid rgba(255,255,255,0.15)",
                background: "#111"
              }}
            >
              <button
                type="button"
                onClick={() => setLightboxMedia(null)}
                style={{
                  position: "absolute",
                  top: 12,
                  right: 12,
                  width: 32,
                  height: 32,
                  borderRadius: "50%",
                  background: "rgba(0,0,0,0.7)",
                  border: "none",
                  color: "#fff",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "center",
                  cursor: "pointer",
                  zIndex: 10
                }}
              >
                <X size={18} />
              </button>
              <img
                src={lightboxMedia.url}
                alt={lightboxMedia.name}
                style={{
                  maxWidth: "100%",
                  maxHeight: "85vh",
                  display: "block",
                  objectFit: "contain"
                }}
              />
              <div
                style={{
                  padding: "10px 16px",
                  background: "#18181c",
                  display: "flex",
                  alignItems: "center",
                  justifyContent: "space-between"
                }}
              >
                <span style={{ fontSize: 13, color: "#fff", fontWeight: 600 }}>
                  {lightboxMedia.name}
                </span>
                <a
                  href={lightboxMedia.url}
                  download={lightboxMedia.name}
                  target="_blank"
                  rel="noreferrer"
                  style={{
                    padding: "6px 14px",
                    borderRadius: 8,
                    background: "#2563eb",
                    color: "#fff",
                    fontSize: 12,
                    fontWeight: 700,
                    textDecoration: "none",
                    display: "flex",
                    alignItems: "center",
                    gap: 6
                  }}
                >
                  <Download size={13} />
                  Download
                </a>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
