import { useEffect, useMemo, useRef, type ComponentType, type FC } from "react";
import { AssistantRuntimeProvider, useAui, useAuiState } from "@assistant-ui/react";
import { AssistantChatTransport, useChatRuntime } from "@assistant-ui/ai-sdk";
import { lastAssistantMessageIsCompleteWithToolCalls, type UIMessage } from "ai";
import { Thread } from "@/components/assistant-ui/elements/thread.aui";
import { supabase } from "@/lib/supabase";
import { createQuotaAwareChatFetch, parseQuotaLimitText } from "@/lib/aiCoachQuotaStream";

export interface AssistantSeedMessage {
  id?: string;
  role: "user" | "ai" | "assistant";
  content: string;
}

export interface AssistantProps {
  /** Dynamic system instructions sent to `/api/chat` on each turn */
  systemInstruction?: string;
  /** Existing messages when opening a saved chat session */
  initialMessages?: AssistantSeedMessage[];
  /** Optional unique ID for the active thread */
  threadId?: string;
  /** Optional custom Welcome view rendered when thread has zero messages */
  welcomeComponent?: ComponentType;
  /** Called after an assistant reply finishes streaming with extracted plain text */
  onTurnComplete?: (turn: { userText: string; assistantText: string }) => void;
  /** Called when the server rejects a turn (e.g. 402 out of credits, 429 rate limit) */
  onError?: (error: Error) => void;
  /** Optional prompt to submit automatically when mounted */
  autoSendPrompt?: string | null;
  /** Called right after `autoSendPrompt` has been dispatched */
  onAutoSendConsumed?: () => void;
  /** Live credit balance so exhausted state shows calm in-chat explanation without network/error flicker */
  creditsRemaining?: number;
  /** Maximum daily credit quota */
  creditsMax?: number;
  /** Called if a turn was answered with an out-of-credits explanation */
  onQuotaReached?: (limit: number) => void;
  /** Optional container class overrides */
  className?: string;
}

function extractMessageText(message?: UIMessage): string {
  if (!message?.parts) return "";
  return message.parts
    .filter((part): part is { type: "text"; text: string } => part.type === "text" && typeof part.text === "string")
    .map((part) => part.text)
    .join("");
}

function toInitialUiMessages(seed?: AssistantSeedMessage[]): UIMessage[] | undefined {
  if (!seed || seed.length === 0) return undefined;
  return seed
    .filter((msg) => Boolean(msg?.content?.trim()))
    .map((msg, index) => ({
      id: msg.id || `seed-${index}`,
      role: msg.role === "user" ? "user" : "assistant",
      parts: [{ type: "text" as const, text: msg.content }],
    }));
}

const AssistantAutoSender: FC<{
  prompt?: string | null;
  onConsumed?: () => void;
}> = ({ prompt, onConsumed }) => {
  const aui = useAui();
  const isRunning = useAuiState((s) => s.thread.isRunning);
  const sentRef = useRef<string | null>(null);

  useEffect(() => {
    const trimmed = prompt?.trim();
    if (!trimmed || isRunning || sentRef.current === trimmed) return;
    sentRef.current = trimmed;
    aui.thread().append(trimmed);
    onConsumed?.();
  }, [aui, isRunning, onConsumed, prompt]);

  return null;
};

/**
 * Primary assistant-ui runtime wrapper backed by `/api/chat` (Vercel AI SDK v7 + Gemini).
 * Mount inside any bounded `h-full` panel or full-page workspace.
 */
export function Assistant({
  systemInstruction,
  initialMessages,
  threadId,
  welcomeComponent,
  onTurnComplete,
  onError,
  autoSendPrompt,
  onAutoSendConsumed,
  creditsRemaining,
  creditsMax,
  onQuotaReached,
  className = "h-full w-full",
}: AssistantProps) {
  const systemRef = useRef(systemInstruction);
  systemRef.current = systemInstruction;

  const creditsRef = useRef({ creditsLeft: creditsRemaining, maxCredits: creditsMax });
  creditsRef.current = { creditsLeft: creditsRemaining, maxCredits: creditsMax };

  const onQuotaReachedRef = useRef(onQuotaReached);
  onQuotaReachedRef.current = onQuotaReached;

  const onTurnCompleteRef = useRef(onTurnComplete);
  onTurnCompleteRef.current = onTurnComplete;

  const onErrorRef = useRef(onError);
  onErrorRef.current = onError;

  const seededMessages = useMemo(() => toInitialUiMessages(initialMessages), [initialMessages]);

  const transport = useMemo(
    () =>
      new AssistantChatTransport({
        api: "/api/chat",
        fetch: createQuotaAwareChatFetch(
          () => creditsRef.current,
          (limit) => onQuotaReachedRef.current?.(limit),
        ),
        headers: async () => {
          const { data } = await supabase.auth.getSession();
          const token = data?.session?.access_token;
          return token ? { Authorization: `Bearer ${token}` } : {};
        },
        body: () =>
          systemRef.current ? { systemInstruction: systemRef.current } : {},
      }),
    [],
  );

  const runtime = useChatRuntime({
    ...(threadId ? { id: threadId } : {}),
    ...(seededMessages ? { messages: seededMessages } : {}),
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
    transport,
    onFinish: ({ message, messages, isAbort, isError }) => {
      if (isAbort || isError) return;
      const assistantText = extractMessageText(message);
      if (!assistantText.trim()) return;
      if (parseQuotaLimitText(assistantText).isQuotaReply) return;
      const lastUser = [...messages].reverse().find((m) => m.role === "user");
      const userText = extractMessageText(lastUser);
      onTurnCompleteRef.current?.({ userText, assistantText });
    },
    onError: (err) => {
      onErrorRef.current?.(err);
    },
  });

  const threadComponents = useMemo(
    () => (welcomeComponent ? { Welcome: welcomeComponent } : undefined),
    [welcomeComponent],
  );

  return (
    <AssistantRuntimeProvider runtime={runtime}>
      <AssistantAutoSender prompt={autoSendPrompt} onConsumed={onAutoSendConsumed} />
      <div className={className}>
        <Thread components={threadComponents} />
      </div>
    </AssistantRuntimeProvider>
  );
}

export default Assistant;
