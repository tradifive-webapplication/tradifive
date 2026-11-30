import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { frontendTools } from '@assistant-ui/ai-sdk';
import {
  convertToModelMessages,
  createUIMessageStream,
  pipeUIMessageStreamToResponse,
  streamText,
  toUIMessageStream,
  type UIMessage,
} from 'ai';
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

export const maxDuration = 30;

/**
 * Streaming Vercel AI SDK v7 chat handler for assistant-ui (`AssistantChatTransport`).
 * Uses existing `GEMINI_API_KEY` (or `GOOGLE_GENERATIVE_AI_API_KEY`) with automatic
 * multi-model failover across Gemini Flash models and Supabase daily credit protection.
 */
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

  const geminiApiKey = (
    process.env.GEMINI_API_KEY ||
    process.env.GOOGLE_GENERATIVE_AI_API_KEY ||
    ''
  ).trim();
  if (!geminiApiKey) {
    return sendJson(res, 503, {
      error: 'missing_gemini_key',
      message: 'AI Coach needs GEMINI_API_KEY configured in environment variables.',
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

  const {
    messages,
    system,
    systemInstruction,
    tools,
  }: {
    messages?: UIMessage[];
    system?: string;
    systemInstruction?: string;
    tools?: Record<string, any>;
  } = body || {};

  if (!Array.isArray(messages) || messages.length === 0) {
    return sendJson(res, 400, { error: 'Empty messages payload' });
  }

  const creditCheck = await checkAndSyncDailyCredits(
    userId,
    adminClient,
    Boolean(hasServiceRole),
    auth.token
  );
  if (!creditCheck.allowed) {
    return sendJson(res, 402, {
      error: 'out_of_credits',
      message: creditCheck.outOfCreditsMessage,
      credits_remaining: 0,
      credits_max: creditCheck.effectiveMax,
    });
  }

  const google = createGoogleGenerativeAI({ apiKey: geminiApiKey });
  const instructions = String(systemInstruction || system || '').trim() || undefined;
  const maxOutputTokens =
    creditCheck.planTier === 'elite' ? 2048 : creditCheck.planTier === 'pro' ? 1200 : 900;
  const safeFrontendTools = tools && typeof tools === 'object' ? frontendTools(tools) : undefined;
  const modelMessages = await convertToModelMessages(messages, {
    ...(safeFrontendTools ? { tools: safeFrontendTools } : {}),
  });

  const controller = new AbortController();
  req.on?.('close', () => controller.abort());

  let streamedWithText = false;
  let creditDeducted = false;

  const uiStream = createUIMessageStream({
    execute: async ({ writer }) => {
      let lastErrorText = 'AI provider temporarily unavailable. No credit was deducted.';

      for (const modelName of GEMINI_FALLBACK_MODELS) {
        let producedOutputForModel = false;
        try {
          const result = streamText({
            abortSignal: controller.signal,
            model: google(modelName),
            ...(instructions ? { instructions } : {}),
            messages: modelMessages,
            ...(safeFrontendTools ? { tools: safeFrontendTools } : {}),
            temperature: 0.7,
            maxOutputTokens,
          });

          const candidateStream = toUIMessageStream({ stream: result.stream });
          const reader = candidateStream.getReader();
          const preBuffer: any[] = [];
          let modelFailedBeforeText = false;

          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            if (value?.type === 'error' && !producedOutputForModel) {
              lastErrorText = String(value.errorText || lastErrorText);
              modelFailedBeforeText = true;
              await reader.cancel().catch(() => {});
              break;
            }

            if (!producedOutputForModel) {
              if (value?.type === 'text-delta' && typeof value?.delta === 'string' && value.delta.length > 0) {
                producedOutputForModel = true;
                streamedWithText = true;
                for (const buffered of preBuffer) {
                  writer.write(buffered);
                }
                preBuffer.length = 0;
                writer.write(value);
              } else {
                preBuffer.push(value);
              }
            } else {
              writer.write(value);
            }
          }

          if (modelFailedBeforeText) {
            continue;
          }

          if (!producedOutputForModel && preBuffer.length > 0) {
            const hasToolOrContent = preBuffer.some(
              (chunk) => chunk?.type === 'tool-input-start' || chunk?.type === 'tool-output-available'
            );
            if (hasToolOrContent) {
              for (const buffered of preBuffer) {
                writer.write(buffered);
              }
              streamedWithText = true;
              if (!creditDeducted) {
                creditDeducted = true;
                await deductDailyAiCredit(
                  userId,
                  creditCheck.currentRemaining,
                  adminClient,
                  Boolean(hasServiceRole),
                  auth.token
                );
              }
              return;
            }
            continue;
          }

          if (streamedWithText && !creditDeducted) {
            creditDeducted = true;
            await deductDailyAiCredit(
              userId,
              creditCheck.currentRemaining,
              adminClient,
              Boolean(hasServiceRole),
              auth.token
            );
          }

          return;
        } catch (err: any) {
          if (controller.signal.aborted) {
            return;
          }
          lastErrorText = err?.message || lastErrorText;
          if (producedOutputForModel) {
            throw err;
          }
        }
      }

      const isQuota =
        lastErrorText.toLowerCase().includes('quota') || lastErrorText.includes('429');
      writer.write({
        type: 'error',
        errorText: isQuota
          ? 'Google Gemini API rate limit reached temporarily across fallback models. No credit was deducted — please retry shortly.'
          : lastErrorText,
      });
    },
    onFinish: async ({ isAborted }) => {
      if (!isAborted && streamedWithText && !creditDeducted) {
        creditDeducted = true;
        await deductDailyAiCredit(
          userId,
          creditCheck.currentRemaining,
          adminClient,
          Boolean(hasServiceRole),
          auth.token
        );
      }
    },
    onError: (error: unknown) => {
      const msg = error instanceof Error ? error.message : String(error || 'Streaming failed');
      return msg;
    },
  });

  await pipeUIMessageStreamToResponse({
    response: res,
    status: 200,
    headers: {
      'Cache-Control': 'no-cache, no-transform',
    },
    stream: uiStream,
  });
}
