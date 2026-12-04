import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  applyCorsHeaders,
  authenticateBearerUser,
  getSupabaseClients,
  sendJson,
  timingSafeEqualStrings,
} from './_paymentCatalog.js';

const ALLOWED_PUSH_HOSTS = [
  'fcm.googleapis.com',
  'android.googleapis.com',
  'updates.push.services.mozilla.com',
  'updates-autopush.stage.mozaws.net',
];

function isAllowedPushEndpoint(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== 'https:') return false;
    if (parsed.port && parsed.port !== '443') return false;
    const host = parsed.hostname.toLowerCase();
    if (ALLOWED_PUSH_HOSTS.includes(host)) return true;
    if (host.endsWith('.notify.windows.com')) return true;
    if (host.endsWith('.push.apple.com')) return true;
    if (host.endsWith('.push.opera.com')) return true;
    return false;
  } catch {
    return false;
  }
}
import {
  AlertCategory,
  broadcastAlertToSubscribers,
  DEFAULT_ALERT_PREFERENCES,
  dispatchUserAlert,
  escapeTelegramHtml,
  generateLinkToken,
  getTelegramBotToken,
  getTelegramBotUsername,
  getTelegramWebhookSecret,
  getVapidConfig,
  sendTelegramMessage,
} from './_alertsHelper.js';
import { handleEconomicCalendar } from './_economicCalendarHelper.js';
import { handlePollVoteRequest } from './_pollVoteHelper.js';
import { collectSystemStorageSnapshot } from './_systemStorageHelper.js';

const ADMIN_ROLES = new Set(['super_admin', 'support_agent', 'finance_admin']);

function getQueryParam(req: any, key: string): string {
  if (req?.query && typeof req.query[key] === 'string') return req.query[key];
  try {
    const u = new URL(req?.url || '/', 'https://www.tradifive.in');
    return u.searchParams.get(key) || '';
  } catch {
    return '';
  }
}

async function handleTelegramWebhook(req: any, res: any, admin: any) {
  const configuredSecret = getTelegramWebhookSecret();
  if (!configuredSecret) {
    return sendJson(res, 500, { ok: false, error: 'Telegram webhook secret is not configured.' });
  }
  const incomingSecret = String(req.headers?.['x-telegram-bot-api-secret-token'] || '');
  if (!timingSafeEqualStrings(incomingSecret, configuredSecret)) {
    return sendJson(res, 403, { ok: false, error: 'Invalid Telegram secret token' });
  }

  const update = req.body && typeof req.body === 'object' ? req.body : {};
  const msg = update.message || update.edited_message;
  const chatId = msg?.chat?.id;
  const text = typeof msg?.text === 'string' ? msg.text.trim() : '';

  if (!chatId || !text) {
    return sendJson(res, 200, { ok: true, ignored: true });
  }

  const username = msg?.from?.username ? String(msg.from.username) : null;
  const firstName = msg?.from?.first_name ? String(msg.from.first_name) : 'Trader';

  if (text.startsWith('/start')) {
    const parts = text.split(/\s+/);
    const linkToken = (parts[1] || '').trim();

    if (!linkToken) {
      await sendTelegramMessage(
        chatId,
        [
          `Hi <b>${escapeTelegramHtml(firstName)}</b> — welcome to the official <b>TradiFive Alerts Bot</b>.`,
          '',
          'To link your account, open <b>Settings → Notifications</b> in TradiFive and tap <b>Connect Telegram</b>.',
          '',
          '<a href="https://www.tradifive.in/settings?tab=notifications">Open Notification Settings →</a>',
        ].join('\n')
      );
      return sendJson(res, 200, { ok: true });
    }

    const { data: match, error: findErr } = await admin
      .from('user_alert_channels')
      .select('user_id')
      .eq('telegram_link_token', linkToken)
      .maybeSingle();

    if (findErr || !match) {
      await sendTelegramMessage(
        chatId,
        'This link token has expired or is invalid. Please generate a fresh link inside <b>Settings → Notifications</b> in TradiFive.'
      );
      return sendJson(res, 200, { ok: true });
    }

    await admin
      .from('user_alert_channels')
      .update({
        telegram_chat_id: null,
        telegram_verified: false,
      })
      .eq('telegram_chat_id', chatId)
      .neq('user_id', match.user_id);

    await admin
      .from('user_alert_channels')
      .update({
        telegram_chat_id: chatId,
        telegram_username: username,
        telegram_first_name: firstName,
        telegram_link_token: null,
        telegram_verified: true,
        telegram_enabled: true,
        linked_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
      .eq('user_id', match.user_id);

    await sendTelegramMessage(
      chatId,
      [
        '<b>Connected to TradiFive!</b>',
        '',
        'You will now receive instant alerts here for:',
        '• Trade fills & closed P&amp;L summaries',
        '• Risk Guard &amp; drawdown alarms',
        '• Product updates &amp; announcements',
        '',
        'Commands: /status · /stop · /help',
      ].join('\n')
    );

    return sendJson(res, 200, { ok: true, linked: true });
  }

  if (text.startsWith('/stop') || text.startsWith('/disconnect')) {
    const { data: existing } = await admin
      .from('user_alert_channels')
      .select('user_id')
      .eq('telegram_chat_id', chatId)
      .maybeSingle();

    if (existing) {
      await admin
        .from('user_alert_channels')
        .update({
          telegram_enabled: false,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', existing.user_id);
    }

    await sendTelegramMessage(
      chatId,
      'Telegram alerts are now <b>paused</b>. Re-enable anytime in <b>Settings → Notifications</b>.'
    );
    return sendJson(res, 200, { ok: true });
  }

  if (text.startsWith('/status')) {
    const { data: existing } = await admin
      .from('user_alert_channels')
      .select('telegram_verified, telegram_enabled, alert_preferences')
      .eq('telegram_chat_id', chatId)
      .maybeSingle();

    if (!existing || !existing.telegram_verified) {
      await sendTelegramMessage(
        chatId,
        'This chat is not linked to a TradiFive account yet. Connect via <b>Settings → Notifications</b>.'
      );
    } else {
      const prefs = existing.alert_preferences || DEFAULT_ALERT_PREFERENCES;
      await sendTelegramMessage(
        chatId,
        [
          `<b>TradiFive Alert Status:</b> ${existing.telegram_enabled ? 'Active' : 'Paused'}`,
          `• Trade Fills: ${prefs.trade !== false ? 'ON' : 'OFF'}`,
          `• Risk Guard: ${prefs.risk !== false ? 'ON' : 'OFF'}`,
          `• AI Coach: ${prefs.ai_coach !== false ? 'ON' : 'OFF'}`,
          `• Announcements: ${prefs.announcements !== false ? 'ON' : 'OFF'}`,
        ].join('\n')
      );
    }
    return sendJson(res, 200, { ok: true });
  }

  await sendTelegramMessage(
    chatId,
    [
      '<b>TradiFive Alerts Bot</b>',
      '/status — Check active alert categories',
      '/stop — Pause Telegram notifications',
      '',
      '<a href="https://www.tradifive.in/settings?tab=notifications">Manage in TradiFive Settings →</a>',
    ].join('\n')
  );
  return sendJson(res, 200, { ok: true });
}

export default async function handler(req: VercelRequest | any, res: VercelResponse | any) {
  applyCorsHeaders(req, res);
  res.setHeader('Access-Control-Allow-Methods', 'GET,POST,OPTIONS');

  if (req.method === 'OPTIONS') {
    if (typeof res.status === 'function') return res.status(200).end();
    res.statusCode = 200;
    return res.end();
  }

  if (getQueryParam(req, 'action') === 'economic-calendar') {
    return handleEconomicCalendar(req, res);
  }

  const { admin, hasServiceRole } = getSupabaseClients();
  if (!admin || !hasServiceRole) {
    return sendJson(res, 500, { error: 'Server missing Supabase service credentials.' });
  }

  // Handle Telegram Bot webhook directly before user Bearer auth
  const provider = getQueryParam(req, 'provider');
  const looksLikeTelegramUpdate =
    req.method === 'POST' &&
    req.body &&
    typeof req.body === 'object' &&
    typeof req.body.update_id === 'number' &&
    Boolean(req.body.message || req.body.edited_message);

  if (provider === 'telegram' || looksLikeTelegramUpdate) {
    try {
      return await handleTelegramWebhook(req, res, admin);
    } catch (err: any) {
      console.error('Telegram webhook error:', err);
      return sendJson(res, 200, { ok: false, error: err?.message || 'Webhook error' });
    }
  }

  // Authenticated User & Admin endpoints
  const auth = await authenticateBearerUser(req);
  if (!auth.user) {
    return sendJson(res, 401, { error: auth.error || 'Authentication required.' });
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const action =
    getQueryParam(req, 'action') ||
    (typeof body.action === 'string' ? body.action : '') ||
    (req.method === 'GET' ? 'status' : '');

  try {
    if (req.method === 'POST' && action === 'vote-poll') {
      const result = await handlePollVoteRequest(admin, auth.user.id, body);
      return sendJson(res, result.status, result.payload);
    }

    // 1. User status
    if (req.method === 'GET' && action === 'status') {
      const [{ data: channel, error: chErr }, { count: pushCount, error: pushErr }, botUsername] =
        await Promise.all([
          admin
            .from('user_alert_channels')
            .select(
              'telegram_verified, telegram_username, telegram_enabled, browser_push_enabled, alert_preferences, linked_at, telegram_link_token'
            )
            .eq('user_id', auth.user.id)
            .maybeSingle(),
          admin
            .from('web_push_subscriptions')
            .select('id', { count: 'exact', head: true })
            .eq('user_id', auth.user.id)
            .eq('is_active', true),
          getTelegramBotUsername(),
        ]);

      if (chErr && chErr.code === '42P01') {
        return sendJson(res, 200, {
          success: true,
          migrationPending: true,
          telegramConfigured: Boolean(getTelegramBotToken()),
          botUsername,
          pushConfigured: getVapidConfig().configured,
          vapidPublicKey: getVapidConfig().publicKey || null,
          channel: null,
          pushSubscriptionsCount: 0,
        });
      }

      if (chErr && chErr.code !== 'PGRST116') throw chErr;
      if (pushErr && pushErr.code !== '42P01' && pushErr.code !== 'PGRST116') throw pushErr;

      const vapid = getVapidConfig();
      const linkToken = channel?.telegram_link_token || null;

      return sendJson(res, 200, {
        success: true,
        migrationPending: false,
        telegramConfigured: Boolean(getTelegramBotToken()),
        botUsername,
        connectUrl:
          botUsername && linkToken ? `https://t.me/${botUsername}?start=${linkToken}` : null,
        pushConfigured: vapid.configured,
        vapidPublicKey: vapid.publicKey || null,
        channel: channel
          ? {
              telegramVerified: Boolean(channel.telegram_verified),
              telegramUsername: channel.telegram_username || null,
              telegramEnabled: channel.telegram_enabled !== false,
              browserPushEnabled: channel.browser_push_enabled !== false,
              alertPreferences: {
                ...DEFAULT_ALERT_PREFERENCES,
                ...(channel.alert_preferences || {}),
              },
              linkedAt: channel.linked_at || null,
              linkToken,
            }
          : {
              telegramVerified: false,
              telegramUsername: null,
              telegramEnabled: true,
              browserPushEnabled: true,
              alertPreferences: DEFAULT_ALERT_PREFERENCES,
              linkedAt: null,
              linkToken: null,
            },
        pushSubscriptionsCount: pushCount || 0,
      });
    }

    if (req.method !== 'POST') {
      return sendJson(res, 405, { error: 'Method not allowed' });
    }

    // 2. Generate Telegram deep-link token
    if (action === 'telegram-token') {
      const linkToken = generateLinkToken();
      const botUsername = await getTelegramBotUsername();

      const { error } = await admin.from('user_alert_channels').upsert(
        {
          user_id: auth.user.id,
          telegram_link_token: linkToken,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );
      if (error) throw error;

      return sendJson(res, 200, {
        success: true,
        linkToken,
        botUsername,
        telegramConfigured: Boolean(getTelegramBotToken()),
        connectUrl: botUsername ? `https://t.me/${botUsername}?start=${linkToken}` : null,
      });
    }

    // 3. Disconnect Telegram
    if (action === 'telegram-disconnect') {
      const { error } = await admin
        .from('user_alert_channels')
        .update({
          telegram_chat_id: null,
          telegram_username: null,
          telegram_first_name: null,
          telegram_link_token: null,
          telegram_verified: false,
          updated_at: new Date().toISOString(),
        })
        .eq('user_id', auth.user.id);
      if (error) throw error;

      return sendJson(res, 200, { success: true });
    }

    // 4. Update channel & category preferences
    if (action === 'preferences') {
      const { data: existing } = await admin
        .from('user_alert_channels')
        .select('alert_preferences')
        .eq('user_id', auth.user.id)
        .maybeSingle();

      const allowedKeys = Object.keys(DEFAULT_ALERT_PREFERENCES) as Array<keyof typeof DEFAULT_ALERT_PREFERENCES>;
      const incomingPrefs: Record<string, boolean> = {};
      if (body.alertPreferences && typeof body.alertPreferences === 'object') {
        for (const k of allowedKeys) {
          if (typeof body.alertPreferences[k] === 'boolean') {
            incomingPrefs[k] = body.alertPreferences[k];
          }
        }
      }

      const nextPrefs = {
        ...DEFAULT_ALERT_PREFERENCES,
        ...(existing?.alert_preferences || {}),
        ...incomingPrefs,
      };

      const payload: Record<string, any> = {
        user_id: auth.user.id,
        alert_preferences: nextPrefs,
        updated_at: new Date().toISOString(),
      };
      if (typeof body.telegramEnabled === 'boolean') {
        payload.telegram_enabled = body.telegramEnabled;
      }
      if (typeof body.browserPushEnabled === 'boolean') {
        payload.browser_push_enabled = body.browserPushEnabled;
      }

      const { error } = await admin
        .from('user_alert_channels')
        .upsert(payload, { onConflict: 'user_id' });
      if (error) throw error;

      return sendJson(res, 200, { success: true, alertPreferences: nextPrefs });
    }

    // 5. Subscribe Browser Push device
    if (action === 'push-subscribe') {
      const sub = body.subscription || body;
      const endpoint = typeof sub?.endpoint === 'string' ? sub.endpoint.trim() : '';
      const p256dh = typeof sub?.keys?.p256dh === 'string' ? sub.keys.p256dh.trim() : '';
      const authSecret = typeof sub?.keys?.auth === 'string' ? sub.keys.auth.trim() : '';

      if (!isAllowedPushEndpoint(endpoint) || !p256dh || !authSecret || endpoint.length > 1000) {
        return sendJson(res, 400, { error: 'Valid official Web Push subscription endpoint and keys required.' });
      }

      const { data: existingSubOwner } = await admin
        .from('web_push_subscriptions')
        .select('user_id')
        .eq('endpoint', endpoint)
        .maybeSingle();

      if (existingSubOwner && existingSubOwner.user_id !== auth.user.id) {
        return sendJson(res, 409, { error: 'This push subscription endpoint is already bound to another user.' });
      }

      const ua = String(req.headers?.['user-agent'] || '').slice(0, 250);
      const { error: subErr } = await admin.from('web_push_subscriptions').upsert(
        {
          user_id: auth.user.id,
          endpoint,
          p256dh,
          auth: authSecret,
          user_agent: ua,
          is_active: true,
        },
        { onConflict: 'endpoint' }
      );
      if (subErr) throw subErr;

      await admin.from('user_alert_channels').upsert(
        {
          user_id: auth.user.id,
          browser_push_enabled: true,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'user_id' }
      );

      return sendJson(res, 200, { success: true });
    }

    // 6. Unsubscribe Browser Push device
    if (action === 'push-unsubscribe') {
      const endpoint = typeof body.endpoint === 'string' ? body.endpoint.trim() : '';
      if (endpoint) {
        await admin
          .from('web_push_subscriptions')
          .delete()
          .eq('user_id', auth.user.id)
          .eq('endpoint', endpoint);
      } else {
        await admin.from('web_push_subscriptions').delete().eq('user_id', auth.user.id);
      }
      return sendJson(res, 200, { success: true });
    }

    // 7. Send test alert to current user's channels
    if (action === 'test') {
      const result = await dispatchUserAlert(admin, {
        userId: auth.user.id,
        category: 'system',
        title: 'TradiFive Alerts Active',
        message:
          'Test delivery confirmed. Trade fills, Risk Guard alarms, and announcements will arrive here in real time.',
        url: '/settings?tab=notifications',
        tag: 'tradifive-test',
      });
      return sendJson(res, 200, { success: true, ...result });
    }

    // 8. Trigger user-scoped alert from client event (e.g. Risk Guard threshold)
    if (action === 'notify-event') {
      const category = (String(body.category || 'system') as AlertCategory) || 'system';
      const title = String(body.title || '').trim().slice(0, 140);
      const message = String(body.message || '').trim().slice(0, 800);
      const rawUrl = String(body.url || '/notifications').trim().slice(0, 200);
      const isSafeUrl =
        (rawUrl.startsWith('/') && !rawUrl.startsWith('//')) ||
        rawUrl.startsWith('https://www.tradifive.in/');
      const url = isSafeUrl ? rawUrl : '/notifications';
      if (!title || !message) {
        return sendJson(res, 400, { error: 'Title and message are required.' });
      }
      const result = await dispatchUserAlert(admin, {
        userId: auth.user.id,
        category,
        title,
        message,
        url,
      });
      return sendJson(res, 200, { success: true, ...result });
    }

    // Admin actions below (accepts web admin role OR active admin-app employee/exec profile)
    const [{ data: callerProfile }, { data: adminProfile }] = await Promise.all([
      admin.from('profiles').select('role').eq('id', auth.user.id).maybeSingle(),
      admin.from('admin_profiles').select('role, is_active').eq('id', auth.user.id).maybeSingle(),
    ]);

    const isAllowedWebAdmin = Boolean(callerProfile?.role && ADMIN_ROLES.has(callerProfile.role));
    const isAllowedAdminApp = Boolean(adminProfile && adminProfile.is_active !== false);

    if (!isAllowedWebAdmin && !isAllowedAdminApp) {
      return sendJson(res, 403, { error: 'Forbidden: Admin privileges required.' });
    }

    if (action === 'system-storage') {
      const snapshot = await collectSystemStorageSnapshot(admin);
      return sendJson(res, 200, { success: true, snapshot });
    }

    if (action === 'admin-stats') {
      const [{ count: tgCount }, { count: pushCount }, botUsername] = await Promise.all([
        admin
          .from('user_alert_channels')
          .select('user_id', { count: 'exact', head: true })
          .eq('telegram_verified', true)
          .eq('telegram_enabled', true),
        admin
          .from('web_push_subscriptions')
          .select('id', { count: 'exact', head: true })
          .eq('is_active', true),
        getTelegramBotUsername(),
      ]);

      return sendJson(res, 200, {
        success: true,
        telegramConfigured: Boolean(getTelegramBotToken()),
        botUsername,
        pushConfigured: getVapidConfig().configured,
        telegramLinkedUsers: tgCount || 0,
        activePushDevices: pushCount || 0,
      });
    }

    if (action === 'setup-telegram-webhook') {
      const token = getTelegramBotToken();
      if (!token) {
        return sendJson(res, 400, {
          error: 'TELEGRAM_BOT_TOKEN is missing from Vercel environment variables.',
        });
      }

      const webhookUrl = 'https://www.tradifive.in/api/alerts?provider=telegram';
      const secret = getTelegramWebhookSecret();

      const webhookPayload: Record<string, any> = {
        url: webhookUrl,
        allowed_updates: ['message', 'edited_message'],
        drop_pending_updates: false,
      };
      if (secret) webhookPayload.secret_token = secret;

      const [hookRes, cmdRes, botUsername] = await Promise.all([
        fetch(`https://api.telegram.org/bot${token}/setWebhook`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(webhookPayload),
        }).then((r) => r.json()),
        fetch(`https://api.telegram.org/bot${token}/setMyCommands`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            commands: [
              { command: 'start', description: 'Link your TradiFive account' },
              { command: 'status', description: 'Check active alert categories' },
              { command: 'stop', description: 'Pause Telegram notifications' },
              { command: 'help', description: 'Show bot help' },
            ],
          }),
        }).then((r) => r.json()),
        getTelegramBotUsername(),
      ]);

      return sendJson(res, 200, {
        success: Boolean(hookRes?.ok),
        webhookUrl,
        botUsername,
        webhookResult: hookRes,
        commandsResult: cmdRes,
      });
    }

    if (action === 'broadcast') {
      const title = String(body.title || '').trim().slice(0, 140);
      const message = String(body.message || '').trim().slice(0, 1500);
      const category = (String(body.category || 'announcements') as AlertCategory) || 'announcements';
      const url = String(body.url || '/notifications').trim().slice(0, 200);
      const audience = body.audience === 'active' ? 'active' : 'all';

      if (!title || !message) {
        return sendJson(res, 400, { error: 'Title and message are required.' });
      }

      const stats = await broadcastAlertToSubscribers(admin, {
        title,
        message,
        category,
        url,
        audience,
      });

      return sendJson(res, 200, { success: true, ...stats });
    }

    return sendJson(res, 400, { error: `Unknown action: ${action}` });
  } catch (err: any) {
    console.error('Alerts API error:', err);
    return sendJson(res, 500, { error: err?.message || 'Internal server error' });
  }
}
