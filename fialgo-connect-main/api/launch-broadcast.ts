import type { VercelRequest, VercelResponse } from '@vercel/node';
import {
  applyCorsHeaders,
  authenticateBearerUser,
  getSupabaseClients,
  sendJson,
} from './_paymentCatalog.js';
import {
  escapeHtml,
  getResendApiKey,
  sendResendBatch,
  sendResendEmail,
  wrapBrandedEmailHtml,
} from './_emailHelper.js';

const ADMIN_ROLES = new Set(['super_admin', 'ceo', 'admin']);
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
let lastBroadcastSentAt = 0;

function sanitizeHttpUrl(rawUrl: string): string {
  const candidate = String(rawUrl || '').trim();
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
  } catch {
    // fallback
  }
  return 'https://www.tradifive.in/signup';
}

interface RecipientEntry {
  email: string;
  firstName: string;
}

function normalizeEmail(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const cleaned = raw.trim().toLowerCase();
  return EMAIL_REGEX.test(cleaned) && cleaned.length <= 254 ? cleaned : '';
}

function buildLaunchHtml(params: {
  firstName: string;
  headline: string;
  messageBody: string;
  ctaLabel: string;
  ctaUrl: string;
}): string {
  const safeName = escapeHtml(params.firstName || 'Trader');
  const paragraphs = params.messageBody
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map(
      (p) =>
        `<p style="margin:0 0 14px;font-size:14.5px;line-height:1.65;color:#334155;">${escapeHtml(p).replace(/\n/g, '<br/>')}</p>`
    )
    .join('');

  const ctaButton =
    params.ctaUrl && params.ctaLabel
      ? `<table cellpadding="0" cellspacing="0" style="margin:24px 0 8px;">
          <tr>
            <td style="background:#2563eb;border-radius:999px;">
              <a href="${escapeHtml(params.ctaUrl)}" style="display:inline-block;padding:13px 28px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;letter-spacing:0.2px;">
                ${escapeHtml(params.ctaLabel)} →
              </a>
            </td>
          </tr>
        </table>`
      : '';

  return wrapBrandedEmailHtml({
    eyebrow: 'TradiFive Launch Announcement',
    title: params.headline,
    bodyHtml: `
      <p style="margin:0 0 14px;font-size:14.5px;line-height:1.65;color:#0f172a;font-weight:600;">
        Hi ${safeName},
      </p>
      ${paragraphs}
      ${ctaButton}
    `,
    footerText:
      '© 2026 TradiFive · <a href="https://www.tradifive.in" style="color:#64748b;text-decoration:none;">www.tradifive.in</a><br/>You received this email because you joined the TradiFive waitlist, newsletter, or registered an account.',
  });
}

async function gatherRecipients(admin: any, audience: string, customRaw?: string) {
  const byEmail = new Map<string, RecipientEntry>();

  const addRecipient = (emailRaw: unknown, nameRaw?: unknown) => {
    const email = normalizeEmail(emailRaw);
    if (!email || byEmail.has(email)) return;
    const rawName = typeof nameRaw === 'string' ? nameRaw.trim() : '';
    const firstName = rawName.split(/\s+/)[0] || email.split('@')[0] || 'Trader';
    byEmail.set(email, { email, firstName });
  };

  if (audience === 'custom') {
    const list = String(customRaw || '')
      .split(/[\n,;]+/)
      .map((s) => s.trim())
      .filter(Boolean);
    list.forEach((e) => addRecipient(e));
    return Array.from(byEmail.values());
  }

  if (audience === 'waitlist' || audience === 'all') {
    const { data: waitlistRows } = await admin.from('waitlist').select('email, name');
    (waitlistRows || []).forEach((row: any) => addRecipient(row.email, row.name));
  }

  if (audience === 'users' || audience === 'all') {
    const { data: profileRows } = await admin
      .from('profiles')
      .select('email, first_name, full_name');
    (profileRows || []).forEach((row: any) =>
      addRecipient(row.email, row.first_name || row.full_name)
    );
  }

  return Array.from(byEmail.values());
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
    return sendJson(res, 401, { error: auth.error || 'Unauthorized' });
  }

  const { admin, hasServiceRole } = getSupabaseClients();
  if (!admin || !hasServiceRole) {
    return sendJson(res, 500, { error: 'Server missing Supabase service credentials.' });
  }

  const { data: callerProfile } = await admin
    .from('profiles')
    .select('role, email, first_name')
    .eq('id', auth.user.id)
    .maybeSingle();

  if (!callerProfile || !ADMIN_ROLES.has(callerProfile.role)) {
    return sendJson(res, 403, { error: 'Forbidden: Admin privileges required.' });
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const action = String(body.action || 'preview_counts');

  if (action === 'preview_counts') {
    const [waitlistList, usersList, allList] = await Promise.all([
      gatherRecipients(admin, 'waitlist'),
      gatherRecipients(admin, 'users'),
      gatherRecipients(admin, 'all'),
    ]);

    return sendJson(res, 200, {
      success: true,
      resendConfigured: Boolean(getResendApiKey()),
      counts: {
        waitlist: waitlistList.length,
        users: usersList.length,
        all: allList.length,
      },
    });
  }

  const subject = String(body.subject || '').trim().slice(0, 140);
  const headline = String(body.headline || '').trim().slice(0, 140);
  const messageBody = String(body.messageBody || '').trim().slice(0, 5000);
  const ctaLabel = String(body.ctaLabel || 'Open TradiFive').trim().slice(0, 60);
  const ctaUrl = sanitizeHttpUrl(String(body.ctaUrl || 'https://www.tradifive.in/signup').slice(0, 300));

  if (!subject || !headline || !messageBody) {
    return sendJson(res, 400, {
      error: 'Subject, headline, and message body are required.',
    });
  }

  if (action === 'send_test') {
    const testEmail = normalizeEmail(body.testEmail) || normalizeEmail(callerProfile.email) || normalizeEmail(auth.user.email);
    if (!testEmail) {
      return sendJson(res, 400, { error: 'Please enter a valid test email address.' });
    }

    const html = buildLaunchHtml({
      firstName: callerProfile.first_name || 'Founder',
      headline,
      messageBody,
      ctaLabel,
      ctaUrl,
    });

    const sent = await sendResendEmail({
      to: testEmail,
      subject: `[TEST] ${subject}`,
      html,
      text: `${headline}\n\n${messageBody}\n\n${ctaUrl}`,
      fromName: 'TradiFive',
    });

    if (!sent.ok) {
      return sendJson(res, 502, { error: sent.error });
    }

    return sendJson(res, 200, { success: true, testEmail });
  }

  if (action === 'send_broadcast') {
    if (body.confirmSend !== true) {
      return sendJson(res, 400, { error: 'Explicit broadcast confirmation required.' });
    }
    if (Date.now() - lastBroadcastSentAt < 60_000) {
      return sendJson(res, 429, { error: 'Please wait 60 seconds between launch broadcast sends.' });
    }
    lastBroadcastSentAt = Date.now();

    const audience = ['all', 'waitlist', 'users', 'custom'].includes(body.audience)
      ? body.audience
      : 'all';

    const recipients = await gatherRecipients(admin, audience, body.customEmails);
    if (recipients.length === 0) {
      return sendJson(res, 400, { error: 'No valid email recipients found for the selected audience.' });
    }

    const batchMessages = recipients.map((rec) => ({
      to: rec.email,
      subject,
      fromName: 'TradiFive',
      html: buildLaunchHtml({
        firstName: rec.firstName,
        headline,
        messageBody,
        ctaLabel,
        ctaUrl,
      }),
      text: `Hi ${rec.firstName},\n\n${headline}\n\n${messageBody}\n\n${ctaUrl}`,
    }));

    const result = await sendResendBatch(batchMessages);

    if (result.sentCount > 0 && (audience === 'waitlist' || audience === 'all')) {
      const sentWaitlistEmails = recipients.map((r) => r.email);
      try {
        await admin
          .from('waitlist')
          .update({ status: 'invited' })
          .in('email', sentWaitlistEmails);
      } catch {
        // non-critical waitlist status update
      }
    }

    try {
      await admin
        .from('audit_logs')
        .insert([
          {
            actor_id: auth.user.id,
            actor_email: callerProfile.email || auth.user.email,
            action: 'LAUNCH_BROADCAST',
            resource_type: 'email_campaign',
            details: {
              audience,
              subject,
              totalRecipients: recipients.length,
              sentCount: result.sentCount,
              failedCount: result.failedCount,
            },
            severity: 'info',
          },
        ]);
    } catch {
      // non-critical audit log
    }

    return sendJson(res, result.sentCount > 0 ? 200 : 502, {
      success: result.sentCount > 0,
      totalRecipients: recipients.length,
      sentCount: result.sentCount,
      failedCount: result.failedCount,
      error: result.errors[0] || null,
    });
  }

  return sendJson(res, 400, { error: 'Unsupported action.' });
}
