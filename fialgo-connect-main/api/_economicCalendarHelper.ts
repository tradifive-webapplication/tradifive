import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient } from '@supabase/supabase-js';

export interface RawFFEvent {
  title?: string;
  event_title?: string;
  country?: string;
  currency?: string;
  date?: string;
  event_time?: string;
  impact?: string;
  forecast?: string;
  previous?: string;
  actual?: string;
}

const FF_FEED_URLS = [
  'https://nfs.faireconomy.media/ff_calendar_thisweek.json',
  'https://cdn-nfs.faireconomy.media/ff_calendar_thisweek.json',
];

const CACHE_TTL_MS = 15 * 60 * 1000;
let memoryCache: { events: RawFFEvent[]; fetchedAt: number } | null = null;

function writeJson(res: VercelResponse | any, status: number, payload: unknown, cacheHeader?: string) {
  if (cacheHeader) {
    res.setHeader('Cache-Control', cacheHeader);
  }
  if (typeof res.status === 'function' && typeof res.json === 'function') {
    return res.status(status).json(payload);
  }
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json');
  res.end(JSON.stringify(payload));
}

function isEventWithinCurrentWeek(items: RawFFEvent[]): boolean {
  const now = Date.now();
  const sixDaysMs = 6 * 24 * 60 * 60 * 1000;
  return items.some((ev) => {
    const rawDate = ev.date || ev.event_time;
    if (!rawDate) return false;
    const t = new Date(rawDate).getTime();
    return !isNaN(t) && Math.abs(t - now) <= sixDaysMs;
  });
}

function normalizeFFEvents(raw: any[]): RawFFEvent[] {
  return raw
    .filter((e) => e && (e.title || e.event_title) && (e.date || e.event_time))
    .map((e) => ({
      title: String(e.title || e.event_title),
      country: String(e.country || e.currency || 'USD').toUpperCase(),
      date: String(e.date || e.event_time),
      impact: String(e.impact || 'Low'),
      forecast: String(e.forecast || ''),
      previous: String(e.previous || ''),
      actual: String(e.actual || ''),
    }));
}

function getSupabaseAdmin() {
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !serviceKey) return null;
  return createClient(url, serviceKey, { auth: { persistSession: false } });
}

async function syncEventsToSupabase(events: RawFFEvent[]) {
  if (!events.length || !isEventWithinCurrentWeek(events)) return;
  const sb = getSupabaseAdmin();
  if (!sb) return;

  try {
    const rows = events.map((ev) => ({
      event_title: ev.title,
      currency: ev.country,
      event_time: ev.date,
      impact: ev.impact,
      forecast: ev.forecast || '',
      previous: ev.previous || '',
      actual: ev.actual || '',
      source: 'ForexFactory',
    }));

    await sb
      .from('economic_calendar')
      .delete()
      .neq('id', '00000000-0000-0000-0000-000000000000');

    await sb.from('economic_calendar').insert(rows);
  } catch {
    // Non-critical DB mirror
  }
}

async function readEventsFromSupabase(): Promise<RawFFEvent[]> {
  const url = process.env.VITE_SUPABASE_URL || process.env.SUPABASE_URL;
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.VITE_SUPABASE_ANON_KEY ||
    process.env.VITE_SUPABASE_PUBLISHABLE_KEY;
  if (!url || !key) return [];

  try {
    const sb = createClient(url, key, { auth: { persistSession: false } });
    const { data, error } = await sb
      .from('economic_calendar')
      .select('event_title, currency, event_time, impact, forecast, previous, actual')
      .order('event_time', { ascending: true });

    if (error || !Array.isArray(data)) return [];
    return normalizeFFEvents(data);
  } catch {
    return [];
  }
}

export async function handleEconomicCalendar(req: VercelRequest | any, res: VercelResponse | any) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');

  if (req.method === 'OPTIONS') {
    if (typeof res.status === 'function') return res.status(204).end();
    res.statusCode = 204;
    return res.end();
  }

  if (req.method && req.method !== 'GET') {
    return writeJson(res, 405, { error: 'Method not allowed' });
  }

  // 1. Serve fresh in-memory cache immediately (avoids Forex Factory 429 rate-limits)
  if (memoryCache && Date.now() - memoryCache.fetchedAt < CACHE_TTL_MS && memoryCache.events.length > 0) {
    return writeJson(
      res,
      200,
      memoryCache.events,
      'public, max-age=300, s-maxage=900, stale-while-revalidate=3600'
    );
  }

  // 2. Fetch live weekly calendar from Forex Factory
  let liveEvents: RawFFEvent[] = [];
  for (const url of FF_FEED_URLS) {
    try {
      const resp = await fetch(url, {
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          Accept: 'application/json',
        },
      });
      if (!resp.ok) continue;
      const parsed = await resp.json();
      if (Array.isArray(parsed) && parsed.length > 0) {
        liveEvents = normalizeFFEvents(parsed);
        break;
      }
    } catch {
      // Try fallback mirror
    }
  }

  if (liveEvents.length > 0) {
    memoryCache = { events: liveEvents, fetchedAt: Date.now() };
    void syncEventsToSupabase(liveEvents);
    return writeJson(
      res,
      200,
      liveEvents,
      'public, max-age=300, s-maxage=900, stale-while-revalidate=3600'
    );
  }

  // 3. Fallback to stale memory cache or Supabase economic_calendar table when rate-limited
  if (memoryCache && memoryCache.events.length > 0) {
    return writeJson(res, 200, memoryCache.events, 'public, max-age=60, s-maxage=300');
  }

  const dbEvents = await readEventsFromSupabase();
  if (dbEvents.length > 0) {
    memoryCache = { events: dbEvents, fetchedAt: Date.now() - CACHE_TTL_MS + 120_000 };
    return writeJson(res, 200, dbEvents, 'public, max-age=120, s-maxage=300');
  }

  return writeJson(res, 503, { error: 'Economic calendar temporarily unavailable' });
}
