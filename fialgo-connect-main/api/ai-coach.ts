import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  applyCorsHeaders,
  authenticateBearerUser,
  getSupabaseClients,
  sendJson,
} from './_paymentCatalog.js';

type CoachPlanTier = 'starter' | 'pro' | 'elite';

function resolvePlanCap(rawPlan?: string | null): { plan: CoachPlanTier; cap: number } {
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
  const istMs = Date.now() + 5.5 * 60 * 60 * 1000;
  return new Date(istMs).toISOString().slice(0, 10);
}

export default async function handler(req: VercelRequest | any, res: VercelResponse | any) {
  applyCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    if (typeof res.status === 'function') return res.status(200).end();
    res.statusCode = 200;
    return res.end();
  }

  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method not allowed' });
  }

  const auth = await authenticateBearerUser(req);
  if (!auth.user) {
    return sendJson(res, 401, {
      error: auth.error || 'Unauthorized: Valid user session required for AI Coach.',
    });
  }

  const userId = auth.user.id;
  const { admin: adminClient, hasServiceRole } = getSupabaseClients();

  const geminiApiKey = (process.env.GEMINI_API_KEY || '').trim();
  if (!geminiApiKey) {
    return sendJson(res, 503, {
      error: 'missing_gemini_key',
      message:
        'AI Coach needs GEMINI_API_KEY configured in Vercel Environment Variables (or ai-proxy deployed on your live Supabase project).',
    });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      return sendJson(res, 400, { error: 'Invalid JSON payload' });
    }
  }

  const { messages, systemInstruction } = body || {};

  // Normalize alternating user/model turns defensively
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
    return sendJson(res, 400, { error: 'Empty prompt' });
  }

  // Enforce & synchronize shared 5 / 50 / 150 credits in profiles
  let currentRemaining = 5;
  let effectiveMax = 5;
  let planTier: CoachPlanTier = 'starter';

  if (adminClient && hasServiceRole) {
    const { data: profile } = await adminClient
      .from('profiles')
      .select('subscription_status, plan_type, ai_credits_remaining, ai_credits_max, ai_credits_last_reset')
      .eq('id', userId)
      .maybeSingle();

    const resolved = resolvePlanCap(profile?.plan_type || profile?.subscription_status);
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
      const rawRemaining =
        typeof profile?.ai_credits_remaining === 'number' ? profile.ai_credits_remaining : planCap;
      const rawMax =
        typeof profile?.ai_credits_max === 'number' ? profile.ai_credits_max : planCap;

      if (planTier === 'starter') {
        if (rawMax === 10) {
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
          currentRemaining =
            rawMax > 10 ? Math.max(0, rawRemaining) : Math.min(Math.max(0, rawRemaining), 5);
        }
      } else {
        effectiveMax = Math.max(rawMax, planCap);
        currentRemaining = Math.max(0, rawRemaining);
      }
    }

    if (currentRemaining <= 0) {
      return sendJson(res, 402, {
        error: 'out_of_credits',
        message:
          planTier === 'starter'
            ? 'You have used all 5 daily Standard AI Coach credits. Credits reset at 00:00 IST — upgrade to Pro (50/day) or Elite (150/day), or add a top-up pack.'
            : 'You have used all your AI Coach credits for today. Credits reset at 00:00 IST, or you can upgrade/top up anytime.',
        credits_remaining: 0,
        credits_max: effectiveMax,
      });
    }
  }

  try {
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

    // Order verified live Gemini models first (free-tier preview models hit 20 RPD quickly)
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
    let sawQuotaError = false;
    let lastQuotaMsg = '';

    for (const modelName of models) {
      const geminiRes = await fetch(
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

      lastStatus = geminiRes.status;
      responseData = await geminiRes.json().catch(() => ({}));

      if (!responseData?.error && responseData?.candidates?.[0]?.content?.parts) {
        break;
      }

      const errMsg = String(responseData?.error?.message || '');
      if (lastStatus === 429 || errMsg.toLowerCase().includes('quota')) {
        sawQuotaError = true;
        lastQuotaMsg = errMsg;
      }

      // Retry next model on rate limits (429), transient demand spikes (500/502/503/504), or deprecated IDs (404)
      if (![404, 429, 500, 502, 503, 504].includes(lastStatus)) {
        break;
      }
    }

    if (responseData?.error) {
      const msg = responseData.error.message || lastQuotaMsg || 'AI provider error';
      const isQuota = sawQuotaError || msg.toLowerCase().includes('quota') || lastStatus === 429;
      return sendJson(res, isQuota ? 429 : 502, {
        error: msg,
        message: isQuota
          ? 'Google Gemini API rate limit reached temporarily across fallback models. No credit was deducted — please retry shortly.'
          : msg,
      });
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

    return sendJson(res, 200, {
      ...responseData,
      credits_remaining: updatedRemaining,
      credits_max: effectiveMax,
    });
  } catch (err: any) {
    console.error('Vercel /api/ai-coach error:', err?.message);
    return sendJson(res, 500, {
      error: err?.message || 'AI Coach request failed',
    });
  }
}
