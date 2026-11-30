import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  applyCorsHeaders,
  authenticateBearerUser,
  getSupabaseClients,
  sendJson,
} from './_paymentCatalog.js';
import {
  GEMINI_FALLBACK_MODELS,
  checkAndSyncDailyCredits,
  deductDailyAiCredit,
} from './_aiCredits.js';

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

  const creditCheck = await checkAndSyncDailyCredits(
    userId,
    adminClient,
    Boolean(hasServiceRole),
    auth.token
  );
  const { planTier, currentRemaining, effectiveMax } = creditCheck;
  if (!creditCheck.allowed) {
    return sendJson(res, 402, {
      error: 'out_of_credits',
      message: creditCheck.outOfCreditsMessage,
      credits_remaining: 0,
      credits_max: effectiveMax,
    });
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
    const models = GEMINI_FALLBACK_MODELS;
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

    if (answerText) {
      updatedRemaining = await deductDailyAiCredit(
        userId,
        currentRemaining,
        adminClient,
        Boolean(hasServiceRole),
        auth.token
      );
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
