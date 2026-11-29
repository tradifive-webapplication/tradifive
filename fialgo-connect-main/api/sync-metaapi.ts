import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  applyCorsHeaders,
  authenticateBearerUser,
  sendJson,
} from './_paymentCatalog';

export default async function handler(req: VercelRequest | any, res: VercelResponse | any) {
  applyCorsHeaders(req, res);

  if (req.method === 'OPTIONS') {
    if (typeof res.status === 'function') return res.status(200).end();
    res.statusCode = 200;
    return res.end();
  }

  if (req.method !== 'POST') {
    return sendJson(res, 405, { error: 'Method not allowed. Only POST is supported.' });
  }

  const metaApiToken = process.env.META_API_TOKEN;
  if (!metaApiToken) {
    return sendJson(res, 500, { error: 'META_API_TOKEN not configured on server.' });
  }

  const auth = await authenticateBearerUser(req);
  if (!auth.user || !auth.token) {
    return sendJson(res, 401, { error: auth.error || 'Authentication required.' });
  }

  try {
    const supabaseUrl = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
    const anonKey =
      process.env.SUPABASE_ANON_KEY || process.env.VITE_SUPABASE_PUBLISHABLE_KEY;

    if (!supabaseUrl || !anonKey) {
      return sendJson(res, 500, { error: 'Supabase environment missing on server.' });
    }

    const fnRes = await fetch(`${supabaseUrl}/functions/v1/sync-metaapi-trades`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        apikey: anonKey,
        Authorization: `Bearer ${auth.token}`,
      },
      body: JSON.stringify({ user_id: auth.user.id }),
    });

    const data = await fnRes.json().catch(() => ({}));
    return sendJson(res, fnRes.ok ? 200 : fnRes.status, {
      success: fnRes.ok,
      ...data,
    });
  } catch (err: any) {
    console.error('MetaAPI sync forward error:', err);
    return sendJson(res, 500, { error: err?.message || 'Failed to sync MetaAPI trades.' });
  }
}
