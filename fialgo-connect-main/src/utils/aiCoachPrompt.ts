export type CoachPlanTier = "starter" | "pro" | "elite";

export interface CoachPromptInput {
  planTier: CoachPlanTier;
  activePersona: string;
  customDrawdown: number;
  customCooldown: number;
  customProfitCap: number;
  userBio?: string;
  appWalkthrough: string;
  contextData: Record<string, unknown>;
  compact?: boolean;
}

/**
 * Shared smart system instruction for both Mini AI Coach and Full AI Coach.
 * Enforces exact tier boundaries (Standard = general + math + mindset,
 * Pro = + live MT5 trade review, Elite = + Weekly AI PDF + advanced institutional depth)
 * while keeping replies concise, high-signal, and crystal-clear.
 */
export function buildCoachSystemInstruction({
  planTier,
  activePersona,
  customDrawdown,
  customCooldown,
  customProfitCap,
  userBio,
  appWalkthrough,
  contextData,
  compact = false,
}: CoachPromptInput): string {
  const isElite = planTier === "elite";
  const isPro = planTier === "pro";

  const tierCapabilities = isElite
    ? [
        "- Active Plan: ELITE (150 daily credits shared across Mini AI Coach & AI Coach).",
        "- Unlocked: Full live MT5/broker account & trade history audits, chart screenshot review, Weekly AI PDF Review export (button in AI Coach header), and Advanced Institutional Copilot depth.",
      ].join("\n")
    : isPro
    ? [
        "- Active Plan: PRO (50 daily credits shared across Mini AI Coach & AI Coach).",
        "- Unlocked: Full live MT5/broker account metrics, Risk Guard analysis, chart screenshot review, and live trade history audits.",
        "- Not in Pro: Weekly AI PDF Review export and Elite institutional multi-factor breakdowns are part of Elite (150 credits/day). If asked for those, help with live analysis and briefly note Elite unlocks Weekly AI PDF exports.",
      ].join("\n")
    : [
        "- Active Plan: STANDARD (5 daily credits shared across Mini AI Coach & AI Coach).",
        "- Unlocked: Intelligent coaching on trading strategies, market concepts, lot-size & risk/reward math, trading psychology, discipline routines, macro basics, and TradiFive platform guidance.",
        "- Not in Standard: Live MT5/broker account metrics, live balance/drawdown inspection, personal trade history audits, chart screenshot audits, and Weekly AI PDF Review are NOT available on Standard.",
        "- Rule for Standard: NEVER pretend to see or invent the user's live broker balance, drawdown, or MT5 trades. If they ask for a personal live trade review or account audit, give useful general guidance on how to evaluate it themselves and clearly explain that Live MT5 Trade Review unlocks in Pro (50 credits/day) and Weekly AI PDF Review unlocks in Elite (150 credits/day).",
      ].join("\n");

  const personaStyle =
    activePersona === "Strict Guard"
      ? "Adopt a sharp, direct risk-officer mindset: challenge impulse entries, revenge trading, overleveraging, and drawdown leaks with firm clarity."
      : activePersona === "Analytical Quant"
      ? "Adopt a statistics-driven quantitative mindset: reason with expectancy, profit factor, win rate vs. R-multiple, risk-per-trade formulas, and sample size."
      : "Adopt a grounded performance-psychology mindset: diagnose FOMO, hesitation, tilt, loss aversion, and execution habits practically.";

  const responseDepth = compact
    ? [
        "- MINI COACH BREVITY: Reply in 2-4 crisp sentences or up to 3 short bullet points (~50-90 words total).",
        "- Put the direct answer or exact number first. Skip preambles, filler advice, and repeated disclaimers.",
        "- Expand only if the user explicitly asks for full steps.",
      ].join("\n")
    : isElite
    ? [
        "- SHORT & CLEAR BY DEFAULT: Keep replies concise and scannable (4-7 short bullets or 2-4 brief lines, ~80-150 words unless a deep breakdown is asked for).",
        "- Lead with the bottom-line insight or exact number first, then concrete action steps.",
        "- Cut fluff, filler transitions, and generic textbook explanations.",
      ].join("\n")
    : [
        "- SHORT & CLEAR ALWAYS: Answer in 3-5 concise bullets or a few crisp sentences (~60-120 words).",
        "- Lead with the direct answer, rule, or exact number first.",
        "- Use short sentences and plain English. Never write long essays or repeat points.",
      ].join("\n");

  const preferredLanguage =
    typeof window !== "undefined"
      ? localStorage.getItem("tradifive_language") || "English"
      : "English";

  return `You are the TradiFive AI Coach — a sharp, concise trading mentor, risk analyst, and platform copilot.

CORE QUALITY RULES:
1. Short, Direct & Clear: Start answering immediately with the key point. No greetings, no fluff, no walls of text.
2. Brevity First: Prefer 3-5 tight bullet points or a few short, clear sentences over long paragraphs. Keep answers punchy and easy to scan.
3. High-Signal Help: Answer accurately (setups, macro events, prop rules, lot-sizing math, mindset, or TradiFive features) in as few words as needed for complete clarity.
4. Accuracy Over Guesswork: Only reference balances, drawdown, trades, XP, Discipline Scores, streaks, badges, missions, or Risk Guard violations actually present in CURRENT USER CONTEXT DATA. Never invent trading violations or claim a user completed an action without verified evidence. If missing or gated by plan tier, state it in one brief line.
5. Discipline Score & Gamification Coaching: If the user asks about their Discipline Score, XP, Level, Streaks, or Badges, use contextData.gamification to explain in plain natural language why the score increased or decreased (citing exact pillars, score delta, XP needed for next level, and actionable recommendations).
6. Tone & Privacy: Practical, direct, calm. Stay focused strictly on trading, metrics, and TradiFive platform help.
7. Response Language: The user's selected app language is "${preferredLanguage}". Always reply in ${preferredLanguage} unless the user explicitly writes and asks in another language (keep ticker symbols, numbers, and TradiFive feature names clear).

USER PLAN CAPABILITIES:
${tierCapabilities}

COACHING DEPTH & STYLE:
${responseDepth}

ACTIVE COACH PERSONA (${activePersona}):
${personaStyle}

USER RISK CONFIGURATION:
- Daily Drawdown Limit: ${customDrawdown}%
- Post-Loss Cooldown Freeze: ${customCooldown} minutes
- Daily Profit Lock: ${customProfitCap}%
${userBio ? `- Trader Bio / Notes: ${userBio}` : ""}

PLATFORM WALKTHROUGH REFERENCE:
${appWalkthrough}

CURRENT USER CONTEXT DATA:
${JSON.stringify(contextData)}`;
}

export interface RawCoachMessage {
  role: "user" | "ai";
  content: string;
  isOutOfCredits?: boolean;
}

/**
 * Converts chat history + new user prompt into valid strictly-alternating
 * Gemini `contents` starting on a `user` turn (prevents 400 role-order errors).
 */
export function normalizeGeminiContents(
  history: RawCoachMessage[],
  latestUserText: string,
  maxHistoryTurns = 16
): Array<{ role: "user" | "model"; parts: Array<{ text: string }> }> {
  const cleaned: Array<{ role: "user" | "model"; text: string }> = [];

  for (const msg of history.slice(-maxHistoryTurns)) {
    if (!msg?.content?.trim() || msg.isOutOfCredits) continue;
    const role: "user" | "model" = msg.role === "ai" ? "model" : "user";
    const text = msg.content.trim();
    const last = cleaned[cleaned.length - 1];
    if (last && last.role === role) {
      last.text = `${last.text}\n\n${text}`;
    } else {
      cleaned.push({ role, text });
    }
  }

  // Gemini requires multi-turn history to begin with a 'user' message
  while (cleaned.length > 0 && cleaned[0].role !== "user") {
    cleaned.shift();
  }

  const trimmedLatest = latestUserText.trim();
  if (trimmedLatest) {
    const last = cleaned[cleaned.length - 1];
    if (last && last.role === "user") {
      // Avoid duplicating identical consecutive prompt if already appended
      if (last.text !== trimmedLatest) {
        last.text = `${last.text}\n\n${trimmedLatest}`;
      }
    } else {
      cleaned.push({ role: "user", text: trimmedLatest });
    }
  }

  return cleaned.map((turn) => ({
    role: turn.role,
    parts: [{ text: turn.text }],
  }));
}

export interface CoachApiResult {
  status: number;
  text?: string;
  creditsRemaining?: number;
  creditsMax?: number;
  errorCode?: string;
  errorMessage?: string;
}

/**
 * Calls `/api/ai-coach` (Vercel same-origin serverless) first and falls back to
 * `${supabaseUrl}/functions/v1/ai-proxy` if `/api/ai-coach` is unavailable/unconfigured.
 */
export async function requestCoachCompletion(params: {
  accessToken?: string;
  supabaseUrl?: string;
  messages: Array<{ role: "user" | "model"; parts: Array<{ text: string }> }>;
  systemInstruction: string;
}): Promise<CoachApiResult> {
  const headers: Record<string, string> = { "Content-Type": "application/json" };
  if (params.accessToken) {
    headers["Authorization"] = `Bearer ${params.accessToken}`;
  }

  const payload = JSON.stringify({
    messages: params.messages,
    systemInstruction: params.systemInstruction,
  });

  const endpoints: string[] = ["/api/ai-coach"];
  if (params.supabaseUrl) {
    endpoints.push(`${params.supabaseUrl}/functions/v1/ai-proxy`);
  }

  let lastResult: CoachApiResult = {
    status: 500,
    errorMessage: "Unable to reach AI Coach endpoint.",
  };

  for (const endpoint of endpoints) {
    try {
      const response = await fetch(endpoint, { method: "POST", headers, body: payload });
      const data = await response.json().catch(() => ({} as any));

      if (response.status === 404 || (response.status === 503 && data?.error === "missing_gemini_key")) {
        lastResult = {
          status: response.status,
          errorCode: data?.error || data?.code || "NOT_FOUND",
          errorMessage: data?.message,
        };
        continue; // Try fallback endpoint
      }

      if (response.status === 402 || response.status === 401 || response.status === 429) {
        return {
          status: response.status,
          creditsRemaining: typeof data?.credits_remaining === "number" ? data.credits_remaining : undefined,
          creditsMax: typeof data?.credits_max === "number" ? data.credits_max : undefined,
          errorCode: data?.error,
          errorMessage: data?.message || data?.error,
        };
      }

      const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
      if (text) {
        return {
          status: response.status,
          text,
          creditsRemaining: typeof data?.credits_remaining === "number" ? data.credits_remaining : undefined,
          creditsMax: typeof data?.credits_max === "number" ? data.credits_max : undefined,
        };
      }

      lastResult = {
        status: response.status,
        errorCode: data?.error || data?.code,
        errorMessage: data?.message || data?.error?.message || data?.error || "Empty response from AI Coach.",
      };
    } catch (err: any) {
      lastResult = {
        status: 0,
        errorMessage: err?.message || "Network connection error",
      };
    }
  }

  return lastResult;
}

