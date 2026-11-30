import { useMemo, useRef } from "react";
import {
  AssistantModalPrimitive,
  AssistantRuntimeProvider,
  useAui,
} from "@assistant-ui/react";
import { AssistantChatTransport, useChatRuntime } from "@assistant-ui/ai-sdk";
import { lastAssistantMessageIsCompleteWithToolCalls } from "ai";
import { BotIcon, Headset, Sparkles, X } from "lucide-react";
import { Thread } from "@/components/assistant-ui/elements/thread.aui";
import { supabase } from "@/lib/supabase";
import { APP_WALKTHROUGH_CONTENT } from "@/utils/WalkthroughData";
import { toast } from "sonner";

interface SupportAssistantModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  userName?: string;
  onEscalateToHuman: () => void;
}

const SUPPORT_SYSTEM_INSTRUCTION = `You are the TradiFive Customer Support Assistant.
Help users quickly with TradiFive onboarding, email verification, password reset, MT5 / Indian broker connection, Risk Guard rules, subscription plans (Standard / Pro / Elite), payments, referrals, and bug triage.
Be polite, concise, step-by-step, and practical. If an issue requires human billing intervention, KYC review, or account inspection, advise them to click "Talk to Human" in the header to open or resume a live support ticket.

PLATFORM REFERENCE:
${APP_WALKTHROUGH_CONTENT}`;

function SupportModalWelcome() {
  const aui = useAui();
  const quickQuestions = [
    "How do I connect my MT5 account?",
    "How do daily AI Coach credits work?",
    "I have a billing or plan upgrade question",
  ];

  return (
    <div className="flex flex-col gap-3 py-2 text-left">
      <div className="flex items-start gap-2.5">
        <div className="mt-0.5 flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
          <Sparkles className="size-3.5" />
        </div>
        <div className="rounded-2xl rounded-tl-sm border border-border/70 bg-card px-3 py-2 text-xs leading-relaxed text-foreground shadow-2xs">
          Hi! I&apos;m TradiFive&apos;s Support Assistant. Ask any question below, or switch to a human agent anytime.
        </div>
      </div>

      <div className="space-y-1.5 pt-1">
        <p className="px-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
          Common questions
        </p>
        <div className="flex flex-col gap-1.5">
          {quickQuestions.map((q) => (
            <button
              key={q}
              type="button"
              onClick={() => aui.thread().append(q)}
              className="w-full cursor-pointer rounded-xl border border-border/70 bg-card px-3 py-2 text-left text-xs font-medium text-foreground transition-colors hover:border-primary/40 hover:bg-primary/5"
            >
              {q}
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}

/**
 * Floating support assistant built with `AssistantModalPrimitive` and `Thread`.
 */
export function SupportAssistantModal({
  open,
  onOpenChange,
  userName,
  onEscalateToHuman,
}: SupportAssistantModalProps) {
  const instructionRef = useRef(
    userName
      ? `${SUPPORT_SYSTEM_INSTRUCTION}\n\nCurrent user name: ${userName}`
      : SUPPORT_SYSTEM_INSTRUCTION,
  );
  instructionRef.current = userName
    ? `${SUPPORT_SYSTEM_INSTRUCTION}\n\nCurrent user name: ${userName}`
    : SUPPORT_SYSTEM_INSTRUCTION;

  const transport = useMemo(
    () =>
      new AssistantChatTransport({
        api: "/api/chat",
        headers: async () => {
          const { data } = await supabase.auth.getSession();
          const token = data?.session?.access_token;
          return token ? { Authorization: `Bearer ${token}` } : {};
        },
        body: () => ({ systemInstruction: instructionRef.current }),
      }),
    [],
  );

  const runtime = useChatRuntime({
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
    transport,
    onError: (err) => {
      toast.error(err?.message || "Support assistant is temporarily unavailable.");
    },
  });

  const welcomeComponents = useMemo(() => ({ Welcome: SupportModalWelcome }), []);

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <AssistantModalPrimitive.Root open={open} onOpenChange={onOpenChange}>
        <AssistantModalPrimitive.Anchor className="fixed right-4 bottom-24 sm:bottom-4 size-11 z-[60]">
          <AssistantModalPrimitive.Trigger
            aria-label="Open Support Assistant"
            className="flex size-full cursor-pointer items-center justify-center rounded-full bg-primary text-primary-foreground shadow-lg transition-transform hover:scale-105 active:scale-95"
          >
            <BotIcon className="size-6" />
          </AssistantModalPrimitive.Trigger>
        </AssistantModalPrimitive.Anchor>

        <AssistantModalPrimitive.Content
          sideOffset={16}
          align="end"
          className="z-[70] flex h-[600px] max-h-[calc(100vh-9rem)] w-[400px] max-w-[calc(100vw-2rem)] flex-col overflow-hidden rounded-xl border bg-background shadow-lg"
        >
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border/70 bg-card px-3.5 py-2.5">
            <div className="flex min-w-0 items-center gap-2">
              <div className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <BotIcon className="size-4" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-xs font-bold text-foreground">
                  TradiFive Support Desk
                </p>
                <p className="truncate text-[10.5px] text-muted-foreground">
                  Instant AI + Live Human Escalation
                </p>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  onEscalateToHuman();
                }}
                className="inline-flex h-7 cursor-pointer items-center gap-1 rounded-full border border-border px-2.5 text-[11px] font-semibold text-foreground transition-colors hover:bg-muted"
                title="Open Human Support Ticket"
              >
                <Headset className="size-3" />
                <span>Human</span>
              </button>
              <button
                type="button"
                onClick={() => onOpenChange(false)}
                aria-label="Close Support Assistant"
                className="flex size-7 cursor-pointer items-center justify-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="size-3.5" />
              </button>
            </div>
          </div>

          <div className="aui-mini-coach flex-1 min-h-0 overflow-hidden">
            <Thread components={welcomeComponents} />
          </div>
        </AssistantModalPrimitive.Content>
      </AssistantModalPrimitive.Root>
    </AssistantRuntimeProvider>
  );
}
