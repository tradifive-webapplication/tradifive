import { createUIMessageStream, createUIMessageStreamResponse } from "ai";
import { formatDistanceToNowStrict } from "date-fns";
import { getNextISTMidnight } from "@/components/assistant-ui/elements/quota-banner";

export const QUOTA_MARKER_PREFIX = "<!--TRADIFIVE_QUOTA_LIMIT:";

export function parseQuotaLimitText(text: string): {
  isQuotaReply: boolean;
  limit: number;
} {
  const match = text.match(/<!--TRADIFIVE_QUOTA_LIMIT:(\d+)-->/);
  if (!match) {
    return { isQuotaReply: false, limit: 5 };
  }
  const parsed = Number(match[1]);
  return {
    isQuotaReply: true,
    limit: Number.isFinite(parsed) && parsed > 0 ? parsed : 5,
  };
}

export function buildQuotaLimitMarkdown(limit: number): string {
  const safeLimit = limit > 0 ? limit : 5;
  const resetsIn = formatDistanceToNowStrict(getNextISTMidnight());
  return [
    `**Daily AI Coach limit reached (${safeLimit}/${safeLimit} messages used)**`,
    "",
    `You've used all **${safeLimit}** daily AI Coach messages included in your current plan for today. Your credits automatically reset at **00:00 IST** (in **${resetsIn}**).`,
    "",
    `To continue chatting right now, upgrade to **Pro (50 messages/day + live MT5 audit)** or **Elite (150 messages/day + Weekly AI PDF Review)**.`,
    `${QUOTA_MARKER_PREFIX}${safeLimit}-->`,
  ].join("\n");
}

function createQuotaLimitStreamResponse(limit: number): Response {
  const id = `quota-${Date.now()}`;
  const text = buildQuotaLimitMarkdown(limit);
  const stream = createUIMessageStream({
    execute: ({ writer }) => {
      writer.write({ type: "text-start", id });
      writer.write({ type: "text-delta", id, delta: text });
      writer.write({ type: "text-end", id });
    },
  });
  return createUIMessageStreamResponse({ stream });
}

export function createQuotaAwareChatFetch(
  getCreditsState: () => { creditsLeft?: number; maxCredits?: number },
  onQuotaBlocked?: (limit: number) => void
): typeof globalThis.fetch {
  return async (input: RequestInfo | URL, init?: RequestInit): Promise<Response> => {
    const state = getCreditsState();
    const currentLeft = state.creditsLeft;
    const currentMax = state.maxCredits && state.maxCredits > 0 ? state.maxCredits : 5;

    if (typeof currentLeft === "number" && currentLeft <= 0) {
      onQuotaBlocked?.(currentMax);
      return createQuotaLimitStreamResponse(currentMax);
    }

    const res = await fetch(input, init);
    if (res.status === 402) {
      let resolvedMax = currentMax;
      try {
        const clone = res.clone();
        const json = await clone.json();
        if (typeof json?.credits_max === "number" && json.credits_max > 0) {
          resolvedMax = json.credits_max;
        }
      } catch {
        // fallback to currentMax
      }
      onQuotaBlocked?.(resolvedMax);
      return createQuotaLimitStreamResponse(resolvedMax);
    }

    return res;
  };
}
