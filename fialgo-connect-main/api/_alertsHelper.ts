import crypto from 'node:crypto';

let webPushModPromise: Promise<typeof import('web-push')> | null = null;
async function getWebPush() {
  if (!webPushModPromise) {
    webPushModPromise = import('web-push').then((m: any) => m.default ?? m);
  }
  return webPushModPromise;
}

export type AlertCategory = 'trade' | 'risk' | 'ai_coach' | 'announcements' | 'community' | 'system';

export interface AlertPreferences {
  trade: boolean;
  risk: boolean;
  ai_coach: boolean;
  announcements: boolean;
  community: boolean;
}

export const DEFAULT_ALERT_PREFERENCES: AlertPreferences = {
  trade: true,
  risk: true,
  ai_coach: true,
  announcements: true,
  community: false,
};

let cachedBotUsername: string | null = null;
let vapidConfiguredForKey: string | null = null;

export function escapeTelegramHtml(raw: string): string {
  return String(raw || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function getTelegramBotToken(): string {
  return (process.env.TELEGRAM_BOT_TOKEN || '').trim();
}

export function getTelegramWebhookSecret(): string {
  return (process.env.TELEGRAM_WEBHOOK_SECRET || '').trim();
}

export function getVapidConfig() {
  const publicKey = (process.env.VAPID_PUBLIC_KEY || process.env.VITE_VAPID_PUBLIC_KEY || '').trim();
  const privateKey = (process.env.VAPID_PRIVATE_KEY || '').trim();
  const subject = (process.env.VAPID_SUBJECT || 'mailto:support@tradifive.in').trim();
  return {
    configured: Boolean(publicKey && privateKey),
    publicKey,
    privateKey,
    subject,
  };
}

async function ensureWebPushConfigured(): Promise<{ ok: boolean; error?: string }> {
  const { configured, publicKey, privateKey, subject } = getVapidConfig();
  if (!configured) {
    return { ok: false, error: 'VAPID keys not configured on server.' };
  }
  const webpush = await getWebPush();
  const cacheKey = `${subject}:${publicKey}`;
  if (vapidConfiguredForKey !== cacheKey) {
    webpush.setVapidDetails(subject, publicKey, privateKey);
    vapidConfiguredForKey = cacheKey;
  }
  return { ok: true };
}

export async function getTelegramBotUsername(): Promise<string | null> {
  const fromEnv = (process.env.TELEGRAM_BOT_USERNAME || process.env.VITE_TELEGRAM_BOT_USERNAME || '')
    .trim()
    .replace(/^@/, '');
  if (fromEnv) return fromEnv;
  if (cachedBotUsername) return cachedBotUsername;

  const token = getTelegramBotToken();
  if (!token) return null;

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/getMe`);
    const json: any = await res.json().catch(() => null);
    if (json?.ok && json?.result?.username) {
      cachedBotUsername = String(json.result.username).replace(/^@/, '');
      return cachedBotUsername;
    }
  } catch {
    // ignore transient lookup failures
  }
  return null;
}

export async function sendTelegramMessage(
  chatId: string | number,
  htmlText: string
): Promise<{ ok: boolean; error?: string }> {
  const token = getTelegramBotToken();
  if (!token) {
    return { ok: false, error: 'TELEGRAM_BOT_TOKEN not configured' };
  }

  try {
    const res = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: chatId,
        text: htmlText,
        parse_mode: 'HTML',
        disable_web_page_preview: true,
      }),
    });
    const json: any = await res.json().catch(() => null);
    if (!res.ok || !json?.ok) {
      return {
        ok: false,
        error: json?.description || `Telegram HTTP ${res.status}`,
      };
    }
    return { ok: true };
  } catch (err: any) {
    return { ok: false, error: err?.message || 'Telegram request failed' };
  }
}

export interface PushPayload {
  title: string;
  body: string;
  url?: string;
  tag?: string;
}

export async function sendWebPushToSubscriptions(
  admin: any,
  subscriptions: Array<{ id?: string; endpoint: string; p256dh: string; auth: string }>,
  payload: PushPayload
): Promise<{ sent: number; failed: number }> {
  const cfg = await ensureWebPushConfigured();
  if (!cfg.ok || subscriptions.length === 0) {
    return { sent: 0, failed: 0 };
  }
  const webpush = await getWebPush();

  const bodyJson = JSON.stringify({
    title: payload.title,
    body: payload.body,
    url: payload.url || '/notifications',
    tag: payload.tag || `tradifive-${Date.now()}`,
    icon: '/favicon-cropped.png',
    badge: '/favicon-cropped.png',
  });

  let sent = 0;
  let failed = 0;
  const expiredEndpoints: string[] = [];
  const usedIds: string[] = [];

  await Promise.allSettled(
    subscriptions.map(async (sub) => {
      try {
        await webpush.sendNotification(
          {
            endpoint: sub.endpoint,
            keys: { p256dh: sub.p256dh, auth: sub.auth },
          },
          bodyJson,
          { TTL: 86400 }
        );
        sent += 1;
        if (sub.id) usedIds.push(sub.id);
      } catch (err: any) {
        failed += 1;
        if (err?.statusCode === 404 || err?.statusCode === 410) {
          expiredEndpoints.push(sub.endpoint);
        }
      }
    })
  );

  if (expiredEndpoints.length > 0 && admin) {
    await admin
      .from('web_push_subscriptions')
      .delete()
      .in('endpoint', expiredEndpoints)
      .then(() => {}, () => {});
  }

  if (usedIds.length > 0 && admin) {
    await admin
      .from('web_push_subscriptions')
      .update({ last_used_at: new Date().toISOString() })
      .in('id', usedIds)
      .then(() => {}, () => {});
  }

  return { sent, failed };
}

function isCategoryEnabled(prefsRaw: unknown, category: AlertCategory): boolean {
  if (category === 'system') return true;
  if (!prefsRaw || typeof prefsRaw !== 'object') {
    return DEFAULT_ALERT_PREFERENCES[category] ?? true;
  }
  const prefs = prefsRaw as Record<string, unknown>;
  if (typeof prefs[category] === 'boolean') return prefs[category] as boolean;
  return DEFAULT_ALERT_PREFERENCES[category] ?? true;
}

export function formatTelegramAlertHtml(params: {
  title: string;
  message: string;
  category: AlertCategory;
  url?: string;
}): string {
  const categoryBadge: Record<AlertCategory, string> = {
    trade: 'TRADE',
    risk: 'RISK GUARD',
    ai_coach: 'AI COACH',
    announcements: 'ANNOUNCEMENT',
    community: 'COMMUNITY',
    system: 'TRADIFIVE',
  };
  const label = categoryBadge[params.category] || 'ALERT';
  const fullUrl =
    params.url && params.url.startsWith('http')
      ? params.url
      : `https://www.tradifive.in${params.url?.startsWith('/') ? params.url : '/notifications'}`;

  return [
    `<b>[${label}] ${escapeTelegramHtml(params.title)}</b>`,
    '',
    escapeTelegramHtml(params.message),
    '',
    `<a href="${escapeTelegramHtml(fullUrl)}">Open in TradiFive →</a>`,
  ].join('\n');
}

export async function dispatchUserAlert(
  admin: any,
  params: {
    userId: string;
    category: AlertCategory;
    title: string;
    message: string;
    url?: string;
    tag?: string;
  }
): Promise<{ telegramSent: boolean; pushSent: number; pushFailed: number }> {
  if (!admin || !params.userId) {
    return { telegramSent: false, pushSent: 0, pushFailed: 0 };
  }

  const [{ data: channel }, { data: pushSubs }] = await Promise.all([
    admin
      .from('user_alert_channels')
      .select('telegram_chat_id, telegram_verified, telegram_enabled, browser_push_enabled, alert_preferences')
      .eq('user_id', params.userId)
      .maybeSingle(),
    admin
      .from('web_push_subscriptions')
      .select('id, endpoint, p256dh, auth')
      .eq('user_id', params.userId)
      .eq('is_active', true),
  ]);

  const categoryAllowed = isCategoryEnabled(channel?.alert_preferences, params.category);
  const canTelegram =
    Boolean(getTelegramBotToken()) &&
    Boolean(channel?.telegram_verified && channel?.telegram_chat_id) &&
    channel?.telegram_enabled !== false &&
    categoryAllowed;

  const canPush =
    Boolean(getVapidConfig().configured) &&
    Array.isArray(pushSubs) &&
    pushSubs.length > 0 &&
    channel?.browser_push_enabled !== false &&
    categoryAllowed;

  let telegramSent = false;
  let pushSent = 0;
  let pushFailed = 0;

  await Promise.all([
    canTelegram
      ? sendTelegramMessage(
          channel.telegram_chat_id,
          formatTelegramAlertHtml({
            title: params.title,
            message: params.message,
            category: params.category,
            url: params.url,
          })
        ).then((r) => {
          telegramSent = r.ok;
        })
      : Promise.resolve(),
    canPush
      ? sendWebPushToSubscriptions(admin, pushSubs, {
          title: params.title,
          body: params.message,
          url: params.url || '/notifications',
          tag: params.tag || `tradifive-${params.category}`,
        }).then((r) => {
          pushSent = r.sent;
          pushFailed = r.failed;
        })
      : Promise.resolve(),
  ]);

  return { telegramSent, pushSent, pushFailed };
}

export async function broadcastAlertToSubscribers(
  admin: any,
  params: {
    title: string;
    message: string;
    category: AlertCategory;
    url?: string;
    audience?: 'all' | 'active';
  }
) {
  const [{ data: channels }, { data: allPushSubs }] = await Promise.all([
    admin
      .from('user_alert_channels')
      .select('user_id, telegram_chat_id, telegram_verified, telegram_enabled, browser_push_enabled, alert_preferences'),
    admin
      .from('web_push_subscriptions')
      .select('id, user_id, endpoint, p256dh, auth')
      .eq('is_active', true),
  ]);

  let allowedUserIds: Set<string> | null = null;
  if (params.audience === 'active') {
    const { data: activeProfiles } = await admin
      .from('profiles')
      .select('id, subscription_status, plan_type')
      .in('subscription_status', ['pro', 'elite', 'active']);
    allowedUserIds = new Set((activeProfiles || []).map((p: any) => p.id));
  }

  const channelByUser = new Map<string, any>();
  (channels || []).forEach((ch: any) => {
    channelByUser.set(ch.user_id, ch);
  });

  const telegramTargets = (channels || []).filter((ch: any) => {
    if (!ch.telegram_verified || !ch.telegram_chat_id || ch.telegram_enabled === false) return false;
    if (allowedUserIds && !allowedUserIds.has(ch.user_id)) return false;
    return isCategoryEnabled(ch.alert_preferences, params.category);
  });

  const pushTargets = (allPushSubs || []).filter((sub: any) => {
    if (allowedUserIds && !allowedUserIds.has(sub.user_id)) return false;
    const ch = channelByUser.get(sub.user_id);
    if (ch && ch.browser_push_enabled === false) return false;
    return isCategoryEnabled(ch?.alert_preferences, params.category);
  });

  let telegramSent = 0;
  let telegramFailed = 0;
  const html = formatTelegramAlertHtml({
    title: params.title,
    message: params.message,
    category: params.category,
    url: params.url,
  });

  if (getTelegramBotToken() && telegramTargets.length > 0) {
    const BATCH = 20;
    for (let i = 0; i < telegramTargets.length; i += BATCH) {
      const slice = telegramTargets.slice(i, i + BATCH);
      const results = await Promise.all(
        slice.map((t: any) => sendTelegramMessage(t.telegram_chat_id, html))
      );
      results.forEach((r) => {
        if (r.ok) telegramSent += 1;
        else telegramFailed += 1;
      });
    }
  }

  const pushRes = await sendWebPushToSubscriptions(admin, pushTargets, {
    title: params.title,
    body: params.message,
    url: params.url || '/notifications',
    tag: `tradifive-broadcast-${Date.now()}`,
  });

  return {
    telegramSent,
    telegramFailed,
    pushSent: pushRes.sent,
    pushFailed: pushRes.failed,
    telegramTargets: telegramTargets.length,
    pushTargets: pushTargets.length,
  };
}

export function generateLinkToken(): string {
  return crypto.randomBytes(14).toString('hex');
}
