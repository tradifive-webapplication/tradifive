import { serve } from 'https://deno.land/std@0.168.0/http/server.ts'
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// ── SERVER-SIDE RATE LIMITER ───────────────────────────────────────────────────
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const MAX_REQUESTS_PER_WINDOW = 20;

interface RateLimitRecord {
  count: number;
  resetAt: number;
  violations: number;
  blockedUntil: number;
}

const rateLimitMap = new Map<string, RateLimitRecord>();

function isRateLimited(identifier: string): { limited: boolean; retryAfter?: number } {
  const now = Date.now();
  let record = rateLimitMap.get(identifier);

  if (!record || record.resetAt < now) {
    record = {
      count: 0,
      resetAt: now + RATE_LIMIT_WINDOW_MS,
      violations: record?.violations ?? 0,
      blockedUntil: record?.blockedUntil ?? 0,
    };
  }

  if (record.blockedUntil > now) {
    return { limited: true, retryAfter: Math.ceil((record.blockedUntil - now) / 1000) };
  }

  record.count++;

  if (record.count > MAX_REQUESTS_PER_WINDOW) {
    record.violations++;
    const backoffMs =
      record.violations >= 3 ? 15 * 60 * 1000 : record.violations === 2 ? 5 * 60 * 1000 : 60 * 1000;
    record.blockedUntil = now + backoffMs;
    rateLimitMap.set(identifier, record);
    return { limited: true, retryAfter: Math.ceil(backoffMs / 1000) };
  }

  rateLimitMap.set(identifier, record);
  return { limited: false };
}

function getCorsHeaders(req: Request) {
  const origin = req.headers.get('origin') || '';
  const allowed =
    origin === 'https://www.tradifive.in' ||
    origin === 'https://tradifive.in' ||
    origin.endsWith('.vercel.app') ||
    origin.startsWith('http://localhost:');
  return {
    'Access-Control-Allow-Origin': allowed ? origin : 'https://www.tradifive.in',
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };
}

function resolvePlanCap(rawPlan?: string | null): { plan: 'starter' | 'pro' | 'elite'; cap: number } {
  const normalized = (rawPlan || 'starter').toLowerCase().trim();
  if (normalized === 'elite' || normalized === 'advanced' || normalized === 'institutional') {
    return { plan: 'elite', cap: 150 };
  }
  if (normalized === 'pro' || normalized === 'intermediate') {
    return { plan: 'pro', cap: 50 };
  }
  return { plan: 'starter', cap: 5 };
}

function getTodayISTDate(): string {
  // Asia/Kolkata is UTC+5:30 fixed offset
  const istMs = Date.now() + 5.5 * 60 * 60 * 1000;
  return new Date(istMs).toISOString().slice(0, 10);
}

serve(async (req) => {
  const corsHeaders = getCorsHeaders(req);

  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(JSON.stringify({ error: 'Method not allowed' }), {
      headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      status: 405,
    });
  }

  try {
    // ── Auth verification ──────────────────────────────────────────────────────
    let user = null;
    const authHeader = req.headers.get('Authorization');
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseKey = Deno.env.get('SUPABASE_ANON_KEY')!;

    if (authHeader) {
      const supabase = createClient(supabaseUrl, supabaseKey, {
        global: { headers: { Authorization: authHeader } },
      });
      const { data } = await supabase.auth.getUser();
      user = data.user;
    }

    if (!user) {
      return new Response(
        JSON.stringify({ error: 'Unauthorized: Valid user session required for AI Coach.' }),
        { status: 401, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const userId = user.id;

    // ── Rate limiting (per user) ───────────────────────────────────────────────
    const rlResult = isRateLimited(userId);
    if (rlResult.limited) {
      return new Response(
        JSON.stringify({
          error: 'Too Many Requests',
          message: "You're sending prompts very fast. Wait a few seconds and try again.",
          retryAfter: rlResult.retryAfter,
        }),
        {
          headers: {
            ...corsHeaders,
            'Content-Type': 'application/json',
            'Retry-After': String(rlResult.retryAfter ?? 60),
          },
          status: 429,
        }
      );
    }

    // ── Server-side shared credit check (Standard: 5, Pro: 50, Elite: 150) ────
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    const adminClient = serviceRoleKey ? createClient(supabaseUrl, serviceRoleKey) : null;

    let currentRemaining = 5;
    let effectiveMax = 5;
    let planTier: 'starter' | 'pro' | 'elite' = 'starter';

    if (adminClient) {
      const { data: profile } = await adminClient
        .from('profiles')
        .select('subscription_status, plan_type, ai_credits_remaining, ai_credits_max, ai_credits_last_reset')
        .eq('id', userId)
        .maybeSingle();

      const resolved = resolvePlanCap(profile?.subscription_status || profile?.plan_type);
      planTier = resolved.plan;
      const planCap = resolved.cap;
      const todayIST = getTodayISTDate();
      const lastReset = profile?.ai_credits_last_reset;

      if (!lastReset || String(lastReset) < todayIST) {
        currentRemaining = planCap;
        effectiveMax = planCap;
        await adminClient
          .from('profiles')
          .update({
            ai_credits_remaining: planCap,
            ai_credits_max: planCap,
            ai_credits_last_reset: todayIST,
          })
          .eq('id', userId);
      } else {
        const rawRemaining = typeof profile?.ai_credits_remaining === 'number' ? profile.ai_credits_remaining : planCap;
        const rawMax = typeof profile?.ai_credits_max === 'number' ? profile.ai_credits_max : planCap;

        if (planTier === 'starter') {
          if (rawMax === 10) {
            // Reconcile legacy 10-credit Standard cap -> 5 cleanly while honoring today's usage
            const usedToday = Math.max(0, 10 - rawRemaining);
            currentRemaining = Math.max(0, 5 - usedToday);
            effectiveMax = 5;
            await adminClient
              .from('profiles')
              .update({
                ai_credits_remaining: currentRemaining,
                ai_credits_max: 5,
              })
              .eq('id', userId);
          } else {
            effectiveMax = rawMax > 10 ? rawMax : 5;
            currentRemaining = rawMax > 10 ? Math.max(0, rawRemaining) : Math.min(Math.max(0, rawRemaining), 5);
          }
        } else {
          effectiveMax = Math.max(rawMax, planCap);
          currentRemaining = Math.max(0, rawRemaining);
        }
      }

      if (currentRemaining <= 0) {
        return new Response(
          JSON.stringify({
            error: 'out_of_credits',
            message:
              planTier === 'starter'
                ? 'You have used all 5 daily Standard AI Coach credits. Credits reset at 00:00 IST — upgrade to Pro (50/day) or Elite (150/day), or add a top-up pack.'
                : 'You have used all your AI Coach credits for today. Credits reset at 00:00 IST, or you can upgrade/top up anytime.',
            credits_remaining: 0,
            credits_max: effectiveMax,
          }),
          {
            headers: { ...corsHeaders, 'Content-Type': 'application/json' },
            status: 402,
          }
        );
      }
    }

    // ── Parse request body ─────────────────────────────────────────────────────
    const { messages, systemInstruction } = await req.json();

    const geminiApiKey = Deno.env.get('GEMINI_API_KEY');
    if (!geminiApiKey) {
      throw new Error('Server configuration error: GEMINI_API_KEY is not configured in Supabase Edge Function secrets.');
    }

    // Normalize roles defensively server-side too (must begin with 'user' and alternate)
    const rawContents = Array.isArray(messages) ? messages : [];
    const safeContents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
    for (const item of rawContents) {
      const text = item?.parts?.[0]?.text ?? '';
      if (typeof text !== 'string' || !text.trim()) continue;
      const role: 'user' | 'model' = item?.role === 'model' ? 'model' : 'user';
      const last = safeContents[safeContents.length - 1];
      if (last && last.role === role) {
        last.parts[0].text = `${last.parts[0].text}\n\n${text.trim()}`;
      } else {
        safeContents.push({ role, parts: [{ text: text.trim() }] });
      }
    }
    while (safeContents.length > 0 && safeContents[0].role !== 'user') {
      safeContents.shift();
    }

    if (safeContents.length === 0) {
      return new Response(JSON.stringify({ error: 'Empty prompt' }), {
        status: 400,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }

    const geminiPayload: Record<string, unknown> = {
      contents: safeContents,
      generationConfig: {
        temperature: 0.7,
        maxOutputTokens: planTier === 'elite' ? 2048 : planTier === 'pro' ? 1200 : 900,
      },
    };

    if (systemInstruction) {
      geminiPayload.systemInstruction = {
        parts: [{ text: String(systemInstruction) }],
      };
    }

    // ── Gemini API Call (credits only deducted on valid AI answer) ─────────────
    const models = [
      'gemini-3.5-flash-lite',
      'gemini-3.1-flash-lite',
      'gemini-flash-lite-latest',
      'gemini-3.1-flash-lite-preview',
      'gemini-3.8-flash',
      'gemini-3-flash-preview',
      'gemini-flash-latest',
    ];
    let responseData: any = null;
    let lastStatus = 502;

    for (const modelName of models) {
      const geminiResponse = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-goog-api-key': geminiApiKey,
          },
          body: JSON.stringify(geminiPayload),
        }
      );

      lastStatus = geminiResponse.status;
      responseData = await geminiResponse.json().catch(() => ({}));

      if (!responseData?.error && responseData?.candidates?.[0]?.content?.parts) {
        break;
      }
      if (![404, 429, 500, 502, 503, 504].includes(lastStatus)) {
        break;
      }
    }

    if (responseData?.error) {
      throw new Error(`Gemini error: ${responseData.error.message || 'Unknown error'}`);
    }

    const rawParts: any[] = responseData?.candidates?.[0]?.content?.parts || [];
    const answerText =
      rawParts.find((p) => !p?.thought && typeof p?.text === 'string' && p.text.trim())?.text ??
      rawParts.find((p) => typeof p?.text === 'string' && p.text.trim())?.text ??
      '';

    if (answerText && responseData?.candidates?.[0]?.content) {
      responseData.candidates[0].content.parts = [{ text: answerText }];
    }

    let updatedRemaining = currentRemaining;

    if (answerText && adminClient) {
      updatedRemaining = Math.max(0, currentRemaining - 1);
      await adminClient
        .from('profiles')
        .update({ ai_credits_remaining: updatedRemaining })
        .eq('id', userId);
    }

    return new Response(
      JSON.stringify({
        ...responseData,
        credits_remaining: updatedRemaining,
        credits_max: effectiveMax,
      }),
      {
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  } catch (error: any) {
    console.error('AI proxy error:', error);

    if (error.message && error.message.toLowerCase().includes('quota')) {
      return new Response(
        JSON.stringify({
          message:
            "Google Gemini API Quota Reached: The AI provider rate limit was hit temporarily. No credit was deducted — please retry shortly.",
        }),
        {
          status: 429,
          headers: { ...corsHeaders, 'Content-Type': 'application/json' },
        }
      );
    }

    return new Response(
      JSON.stringify({
        error: error.message,
      }),
      {
        status: error.message?.includes('Unauthorized') ? 401 : 500,
        headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      }
    );
  }
});
