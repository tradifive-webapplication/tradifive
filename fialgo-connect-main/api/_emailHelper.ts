export function escapeHtml(str: string): string {
  return String(str || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getResendFromAddress(): string[] {
  const configured = process.env.RESEND_FROM_EMAIL?.trim();
  if (configured) return [configured];
  return [
    'TradiFive Security <security@tradifive.in>',
    'TradiFive Security <onboarding@resend.dev>',
  ];
}

export function getResendApiKey(): string {
  return (process.env.RESEND_API_KEY || '').trim();
}

export async function sendResendEmail(params: {
  to: string | string[];
  subject: string;
  html: string;
  text?: string;
  fromName?: string;
}): Promise<{ ok: boolean; error?: string }> {
  const apiKey = getResendApiKey();
  if (!apiKey) {
    return { ok: false, error: 'RESEND_API_KEY is not configured.' };
  }

  const fromCandidates = params.fromName && !process.env.RESEND_FROM_EMAIL
    ? [`${params.fromName} <security@tradifive.in>`, `${params.fromName} <onboarding@resend.dev>`]
    : getResendFromAddress();

  const recipients = Array.isArray(params.to) ? params.to : [params.to];
  let lastError = 'Resend API request failed.';

  for (const from of fromCandidates) {
    const resp = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from,
        to: recipients,
        subject: params.subject,
        html: params.html,
        ...(params.text ? { text: params.text } : {}),
      }),
    });

    if (resp.ok) {
      return { ok: true };
    }

    const bodyText = await resp.text().catch(() => '');
    lastError = `Email delivery rejected (${resp.status})${bodyText ? `: ${bodyText.slice(0, 180)}` : ''}`;
    if (resp.status !== 403 && !bodyText.toLowerCase().includes('domain')) {
      break;
    }
  }

  return { ok: false, error: lastError };
}

export async function sendResendBatch(
  messages: Array<{ to: string; subject: string; html: string; text?: string; fromName?: string }>
): Promise<{ sentCount: number; failedCount: number; errors: string[] }> {
  const apiKey = getResendApiKey();
  if (!apiKey) {
    return {
      sentCount: 0,
      failedCount: messages.length,
      errors: ['RESEND_API_KEY is not configured on the server.'],
    };
  }

  const from =
    process.env.RESEND_FROM_EMAIL?.trim() || 'TradiFive <security@tradifive.in>';

  let sentCount = 0;
  let failedCount = 0;
  const errors: string[] = [];

  for (let i = 0; i < messages.length; i += 100) {
    const chunk = messages.slice(i, i + 100);
    const payload = chunk.map((m) => ({
      from: m.fromName && !process.env.RESEND_FROM_EMAIL ? `${m.fromName} <security@tradifive.in>` : from,
      to: [m.to],
      subject: m.subject,
      html: m.html,
      ...(m.text ? { text: m.text } : {}),
    }));

    const resp = await fetch('https://api.resend.com/emails/batch', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${apiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (resp.ok) {
      sentCount += chunk.length;
    } else {
      failedCount += chunk.length;
      const errText = await resp.text().catch(() => '');
      errors.push(`Batch ${Math.floor(i / 100) + 1} failed (${resp.status}): ${errText.slice(0, 160)}`);
    }
  }

  return { sentCount, failedCount, errors };
}

export function parseUserAgent(ua: string): { device: string; browser: string } {
  let browser = 'Unknown Browser';
  let device = 'Unknown Device';

  if (ua.includes('Chrome') && !ua.includes('Chromium') && !ua.includes('Edg')) {
    browser = 'Google Chrome';
  } else if (ua.includes('Safari') && !ua.includes('Chrome')) {
    browser = 'Safari';
  } else if (ua.includes('Firefox')) {
    browser = 'Mozilla Firefox';
  } else if (ua.includes('Edg')) {
    browser = 'Microsoft Edge';
  } else if (ua.includes('Opera') || ua.includes('OPR')) {
    browser = 'Opera';
  }

  if (ua.includes('iPhone')) device = 'iPhone';
  else if (ua.includes('iPad')) device = 'iPad';
  else if (ua.includes('Android')) device = ua.includes('Mobile') ? 'Android Phone' : 'Android Tablet';
  else if (ua.includes('Macintosh')) device = 'Mac';
  else if (ua.includes('Windows')) device = 'Windows PC';
  else if (ua.includes('Linux')) device = 'Linux PC';

  return { device, browser };
}

export function wrapBrandedEmailHtml(params: {
  eyebrow: string;
  title: string;
  bodyHtml: string;
  footerText: string;
}): string {
  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /></head>
<body style="margin:0;padding:0;background:#f4f6fa;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:36px 16px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width:540px;background:#ffffff;border-radius:18px;border:1px solid #e2e8f0;padding:36px 32px;box-shadow:0 8px 24px rgba(15,23,42,0.06);">
          <tr>
            <td>
              <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:#2563eb;">${escapeHtml(params.eyebrow)}</p>
              <h1 style="margin:0 0 14px;font-size:24px;font-weight:800;color:#0f172a;letter-spacing:-0.02em;">${escapeHtml(params.title)}</h1>
              ${params.bodyHtml}
              <p style="margin:24px 0 0;font-size:12px;line-height:1.6;color:#94a3b8;border-top:1px solid #f1f5f9;padding-top:18px;">
                ${params.footerText}
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
