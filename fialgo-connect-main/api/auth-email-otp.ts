import crypto from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import { applyCorsHeaders, getSupabaseClients, sendJson } from './_paymentCatalog.js';

const OTP_TTL_MS = 15 * 60 * 1000;
const RESEND_COOLDOWN_MS = 30 * 1000;
const MAX_OTP_ATTEMPTS = 5;

function sanitizeText(input: unknown, maxLen = 120): string {
  if (typeof input !== 'string') return '';
  return input.replace(/[<>]/g, '').trim().slice(0, maxLen);
}

function sanitizeEmailInput(input: unknown): string {
  if (typeof input !== 'string') return '';
  const cleaned = input.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleaned) || cleaned.length > 254) {
    return '';
  }
  return cleaned;
}

function validatePasswordStrength(pw: string): string | null {
  if (typeof pw !== 'string' || pw.length < 8) {
    return 'Password must be at least 8 characters long.';
  }
  if (!/[A-Z]/.test(pw) || !/[a-z]/.test(pw) || !/[0-9]/.test(pw)) {
    return 'Password must include uppercase, lowercase, and at least one number.';
  }
  return null;
}

function computeOtpHash(secret: string, userId: string, email: string, otp: string): string {
  return crypto
    .createHmac('sha256', secret)
    .update(`${userId}:${email.toLowerCase()}:${otp}`)
    .digest('hex');
}

function constantTimeHexEqual(a: string, b: string): boolean {
  if (!a || !b || a.length !== b.length) return false;
  try {
    return crypto.timingSafeEqual(Buffer.from(a, 'hex'), Buffer.from(b, 'hex'));
  } catch {
    return false;
  }
}

function resolveSafeRedirectOrigin(req: any, provided?: string): string {
  const candidates = [provided, req?.headers?.origin].filter(Boolean) as string[];
  for (const candidate of candidates) {
    try {
      const parsed = new URL(candidate);
      if (
        parsed.hostname === 'www.tradifive.in' ||
        parsed.hostname === 'tradifive.in' ||
        parsed.hostname.endsWith('.tradifive.in') ||
        parsed.hostname.endsWith('.vercel.app') ||
        parsed.hostname === 'localhost'
      ) {
        return parsed.origin;
      }
    } catch {
      // Ignore malformed candidate origin
    }
  }
  return 'https://www.tradifive.in';
}

async function findAuthUserByEmail(admin: SupabaseClient, cleanEmail: string): Promise<User | null> {
  // Fast lookup via profiles table first
  const { data: profileRow } = await admin
    .from('profiles')
    .select('id')
    .ilike('email', cleanEmail)
    .maybeSingle();

  if (profileRow?.id) {
    const { data: byId } = await admin.auth.admin.getUserById(profileRow.id);
    if (byId?.user) return byId.user;
  }

  // Fallback paginated auth user scan for unverified users without profiles
  let page = 1;
  const perPage = 200;
  while (page <= 10) {
    const { data, error } = await admin.auth.admin.listUsers({ page, perPage });
    const usersList = (data?.users ?? []) as User[];
    if (error || usersList.length === 0) break;
    const match = usersList.find((u) => (u.email || '').toLowerCase() === cleanEmail);
    if (match) return match;
    if (usersList.length < perPage) break;
    page += 1;
  }
  return null;
}

function buildOtpEmailHtml(firstName: string, otp: string): string {
  const safeName = firstName ? sanitizeText(firstName, 40) : 'Trader';
  return `<!DOCTYPE html>
<html>
<head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1.0" /></head>
<body style="margin:0;padding:0;background:#f4f6fa;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:36px 16px;">
    <tr>
      <td align="center">
        <table width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#ffffff;border-radius:16px;border:1px solid #e2e8f0;padding:36px 32px;box-shadow:0 8px 24px rgba(15,23,42,0.06);">
          <tr>
            <td>
              <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:1.4px;text-transform:uppercase;color:#2563eb;">TradiFive Verification</p>
              <h1 style="margin:0 0 12px;font-size:24px;font-weight:800;color:#0f172a;letter-spacing:-0.02em;">Verify your email address</h1>
              <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#475569;">
                Hi ${safeName}, use this 6-digit verification code to activate your TradiFive account. You will sign in with your password right after verifying.
              </p>
              <div style="background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:14px;padding:20px;text-align:center;margin:0 0 24px;">
                <div style="font-size:34px;font-weight:800;letter-spacing:8px;color:#0f172a;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;">${otp}</div>
              </div>
              <p style="margin:0;font-size:12.5px;line-height:1.6;color:#64748b;">
                This code expires in <strong>15 minutes</strong>. If you did not create a TradiFive account, you can safely ignore this email.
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

async function sendViaResend(apiKey: string, email: string, firstName: string, otp: string) {
  const configuredFrom = process.env.RESEND_FROM_EMAIL?.trim();
  const fromCandidates = configuredFrom
    ? [configuredFrom]
    : ['TradiFive Security <security@tradifive.in>', 'TradiFive Security <onboarding@resend.dev>'];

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
        to: [email],
        subject: `${otp} is your TradiFive verification code`,
        html: buildOtpEmailHtml(firstName, otp),
        text: `Your TradiFive verification OTP code is: ${otp}. It expires in 15 minutes.`,
      }),
    });

    if (resp.ok) {
      return { ok: true as const };
    }

    const bodyText = await resp.text().catch(() => '');
    lastError = `Email delivery rejected (${resp.status})${bodyText ? `: ${bodyText.slice(0, 180)}` : ''}`;
    // Only retry next sender if current sender domain isn't verified yet
    if (resp.status !== 403 && !bodyText.toLowerCase().includes('domain')) {
      break;
    }
  }
  return { ok: false as const, error: lastError };
}

async function dispatchOtpEmail(params: {
  admin: SupabaseClient;
  url: string;
  anonKey: string;
  serviceRoleKey: string;
  user: User;
  email: string;
  firstName: string;
  redirectOrigin: string;
  enforceCooldown: boolean;
}) {
  const { admin, url, anonKey, serviceRoleKey, user, email, firstName, redirectOrigin, enforceCooldown } = params;
  const existingMeta = (user.app_metadata || {}) as Record<string, any>;

  if (enforceCooldown && existingMeta.signup_otp_sent_at) {
    const elapsed = Date.now() - Number(existingMeta.signup_otp_sent_at);
    if (elapsed >= 0 && elapsed < RESEND_COOLDOWN_MS) {
      const waitSec = Math.ceil((RESEND_COOLDOWN_MS - elapsed) / 1000);
      return {
        emailSent: false,
        provider: 'rate_limit',
        status: 429,
        deliveryError: `Please wait ${waitSec}s before requesting another verification OTP.`,
      };
    }
  }

  const resendApiKey = (process.env.RESEND_API_KEY || '').trim();
  if (resendApiKey) {
    const otp = crypto.randomInt(100000, 1000000).toString();
    const otpHash = computeOtpHash(serviceRoleKey, user.id, email, otp);

    await admin.auth.admin.updateUserById(user.id, {
      email_confirm: false,
      app_metadata: {
        ...existingMeta,
        provider: 'email',
        providers: ['email'],
        signup_otp_verified: false,
        signup_otp_hash: otpHash,
        signup_otp_expires_at: Date.now() + OTP_TTL_MS,
        signup_otp_attempts: 0,
        signup_otp_sent_at: Date.now(),
      },
    });

    const sent = await sendViaResend(resendApiKey, email, firstName, otp);
    if (sent.ok) {
      return { emailSent: true, provider: 'resend', status: 200 };
    }
    return {
      emailSent: false,
      provider: 'resend',
      status: 502,
      deliveryError: sent.error,
    };
  }

  // Fallback: check Supabase Auth settings before delegating to built-in mailer
  const settingsRes = await fetch(`${url}/auth/v1/settings`, {
    headers: { apikey: anonKey },
  }).catch(() => null);
  const settings = settingsRes && settingsRes.ok ? await settingsRes.json().catch(() => null) : null;

  if (settings?.mailer_autoconfirm === true) {
    return {
      emailSent: false,
      provider: 'unconfigured',
      status: 503,
      deliveryError:
        'Verification email could not be sent: Supabase Confirm Email is turned off (mailer_autoconfirm=true) and RESEND_API_KEY is not configured. Add RESEND_API_KEY in Vercel or enable Confirm Email + Custom SMTP in Supabase.',
    };
  }

  // Clear custom hash so Supabase built-in OTP / confirmation link is verified cleanly
  await admin.auth.admin.updateUserById(user.id, {
    email_confirm: false,
    app_metadata: {
      ...existingMeta,
      provider: 'email',
      providers: ['email'],
      signup_otp_verified: false,
      signup_otp_hash: null,
      signup_otp_expires_at: null,
      signup_otp_sent_at: Date.now(),
    },
  });

  const anonClient = createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { error: resendErr } = await anonClient.auth.resend({
    type: 'signup',
    email,
    options: {
      emailRedirectTo: `${redirectOrigin}/login?verified=true`,
    },
  });

  if (resendErr) {
    return {
      emailSent: false,
      provider: 'supabase_builtin',
      status: 429,
      deliveryError: resendErr.message,
    };
  }

  return { emailSent: true, provider: 'supabase_builtin', status: 200 };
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

  const { admin, url, anonKey, hasServiceRole } = getSupabaseClients();
  const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY || '';
  if (!admin || !hasServiceRole || !serviceRoleKey) {
    return sendJson(res, 500, {
      error: 'Authentication server is missing required Supabase service credentials.',
    });
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const action = sanitizeText(body.action, 24);
  const cleanEmail = sanitizeEmailInput(body.email);

  if (!cleanEmail) {
    return sendJson(res, 400, { error: 'Please enter a valid email address.' });
  }

  const redirectOrigin = resolveSafeRedirectOrigin(req, sanitizeText(body.redirectOrigin, 200));

  try {
    if (action === 'register') {
      const password = typeof body.password === 'string' ? body.password : '';
      const pwError = validatePasswordStrength(password);
      if (pwError) {
        return sendJson(res, 400, { error: pwError });
      }

      const firstName = sanitizeText(body.firstName, 60);
      const lastName = sanitizeText(body.lastName, 60);
      const fullName = `${firstName} ${lastName}`.trim() || cleanEmail.split('@')[0];
      const referralCode = sanitizeText(body.referralCode, 40);

      let user = await findAuthUserByEmail(admin, cleanEmail);

      if (user) {
        const isConfirmed =
          Boolean(user.email_confirmed_at) && user.app_metadata?.signup_otp_verified !== false;
        if (isConfirmed) {
          return sendJson(res, 409, {
            error: 'An account with this email already exists. Please sign in instead.',
          });
        }

        const { data: updated, error: updateErr } = await admin.auth.admin.updateUserById(user.id, {
          password,
          email_confirm: false,
          user_metadata: {
            ...(user.user_metadata || {}),
            first_name: firstName,
            last_name: lastName,
            full_name: fullName,
            referred_by: referralCode,
          },
          app_metadata: {
            ...(user.app_metadata || {}),
            provider: 'email',
            providers: ['email'],
            signup_otp_verified: false,
          },
        });

        if (updateErr || !updated?.user) {
          return sendJson(res, 400, {
            error: updateErr?.message || 'Unable to prepare verification for this account.',
          });
        }
        user = updated.user;
      } else {
        const { data: created, error: createErr } = await admin.auth.admin.createUser({
          email: cleanEmail,
          password,
          email_confirm: false,
          user_metadata: {
            first_name: firstName,
            last_name: lastName,
            full_name: fullName,
            referred_by: referralCode,
          },
          app_metadata: {
            provider: 'email',
            providers: ['email'],
            signup_otp_verified: false,
          },
        });

        if (createErr || !created?.user) {
          return sendJson(res, 400, {
            error: createErr?.message || 'Unable to register account.',
          });
        }
        user = created.user;
      }

      const dispatch = await dispatchOtpEmail({
        admin,
        url,
        anonKey,
        serviceRoleKey,
        user,
        email: cleanEmail,
        firstName,
        redirectOrigin,
        enforceCooldown: false,
      });

      return sendJson(res, 200, {
        success: true,
        accountCreated: true,
        userId: user.id,
        emailSent: dispatch.emailSent,
        provider: dispatch.provider,
        deliveryError: dispatch.deliveryError || null,
      });
    }

    if (action === 'resend') {
      const user = await findAuthUserByEmail(admin, cleanEmail);
      if (!user) {
        return sendJson(res, 404, {
          error: 'No pending registration found for this email. Please register first.',
        });
      }

      if (user.email_confirmed_at && user.app_metadata?.signup_otp_verified !== false) {
        return sendJson(res, 409, {
          error: 'This email is already verified. Please sign in.',
        });
      }

      const firstName =
        sanitizeText(user.user_metadata?.first_name, 60) ||
        sanitizeText(user.user_metadata?.full_name, 60).split(' ')[0] ||
        'Trader';

      const dispatch = await dispatchOtpEmail({
        admin,
        url,
        anonKey,
        serviceRoleKey,
        user,
        email: cleanEmail,
        firstName,
        redirectOrigin,
        enforceCooldown: true,
      });

      return sendJson(res, dispatch.emailSent ? 200 : dispatch.status, {
        success: dispatch.emailSent,
        emailSent: dispatch.emailSent,
        provider: dispatch.provider,
        error: dispatch.deliveryError || null,
      });
    }

    if (action === 'verify') {
      const cleanOtp = sanitizeText(body.otp, 12).replace(/\s+/g, '');
      if (!/^\d{6}$/.test(cleanOtp)) {
        return sendJson(res, 400, { error: 'Please enter the valid 6-digit verification code.' });
      }

      const user = await findAuthUserByEmail(admin, cleanEmail);
      if (!user) {
        return sendJson(res, 404, {
          error: 'Account not found. Please register again.',
        });
      }

      const meta = (user.app_metadata || {}) as Record<string, any>;

      if (meta.signup_otp_hash) {
        const attempts = Number(meta.signup_otp_attempts || 0);
        if (attempts >= MAX_OTP_ATTEMPTS) {
          return sendJson(res, 429, {
            error: 'Too many invalid OTP attempts. Please click Resend 6-Digit OTP for a fresh code.',
          });
        }

        if (!meta.signup_otp_expires_at || Date.now() > Number(meta.signup_otp_expires_at)) {
          return sendJson(res, 400, {
            error: 'Verification OTP expired. Please click Resend 6-Digit OTP.',
          });
        }

        const expectedHash = String(meta.signup_otp_hash);
        const actualHash = computeOtpHash(serviceRoleKey, user.id, cleanEmail, cleanOtp);

        if (!constantTimeHexEqual(expectedHash, actualHash)) {
          const nextAttempts = attempts + 1;
          await admin.auth.admin.updateUserById(user.id, {
            app_metadata: {
              ...meta,
              signup_otp_attempts: nextAttempts,
            },
          });
          const remaining = Math.max(0, MAX_OTP_ATTEMPTS - nextAttempts);
          return sendJson(res, 400, {
            error: `Invalid verification code. ${remaining} attempt${remaining === 1 ? '' : 's'} remaining.`,
          });
        }

        const { error: confirmErr } = await admin.auth.admin.updateUserById(user.id, {
          email_confirm: true,
          app_metadata: {
            ...meta,
            signup_otp_verified: true,
            signup_otp_hash: null,
            signup_otp_expires_at: null,
            signup_otp_attempts: 0,
          },
        });

        if (confirmErr) {
          return sendJson(res, 500, { error: confirmErr.message });
        }
      } else {
        const anonClient = createClient(url, anonKey, {
          auth: { persistSession: false, autoRefreshToken: false },
        });

        let { error: verifyErr } = await anonClient.auth.verifyOtp({
          email: cleanEmail,
          token: cleanOtp,
          type: 'signup',
        });

        if (verifyErr) {
          const fallback = await anonClient.auth.verifyOtp({
            email: cleanEmail,
            token: cleanOtp,
            type: 'email',
          });
          verifyErr = fallback.error;
        }

        if (verifyErr) {
          return sendJson(res, 400, {
            error: 'Invalid or expired OTP code. Please try again or resend a new OTP.',
          });
        }

        await admin.auth.admin.updateUserById(user.id, {
          email_confirm: true,
          app_metadata: {
            ...meta,
            signup_otp_verified: true,
          },
        });
      }

      // Ensure user profile exists without creating a logged-in session yet
      const userMeta = (user.user_metadata || {}) as Record<string, any>;
      const baseHandle = cleanEmail.split('@')[0].replace(/[^a-z0-9]/g, '') || 'trader';
      const firstName = sanitizeText(body.profileData?.first_name ?? userMeta.first_name, 60);
      const lastName = sanitizeText(body.profileData?.last_name ?? userMeta.last_name, 60);
      const fullName =
        sanitizeText(body.profileData?.full_name ?? userMeta.full_name, 120) ||
        `${firstName} ${lastName}`.trim() ||
        baseHandle;

      const { data: existingProfile } = await admin
        .from('profiles')
        .select('id')
        .eq('id', user.id)
        .maybeSingle();

      if (!existingProfile) {
        await admin.from('profiles').upsert(
          {
            id: user.id,
            email: cleanEmail,
            first_name: firstName,
            last_name: lastName,
            full_name: fullName,
            username: `${baseHandle}${Math.floor(100 + Math.random() * 900)}`,
            has_chosen_username: false,
            avatar_url: '/default-avatar.svg',
            referred_by: sanitizeText(body.profileData?.referred_by ?? userMeta.referred_by, 40) || null,
            xp_total: 0,
            xp_level: 1,
            streak_days: 0,
            created_at: new Date().toISOString(),
          },
          { onConflict: 'id' }
        );
      }

      return sendJson(res, 200, {
        success: true,
        verified: true,
      });
    }

    return sendJson(res, 400, { error: 'Unsupported action.' });
  } catch (err: any) {
    console.error('[auth-email-otp] error:', err?.message || err);
    return sendJson(res, 500, {
      error: 'Unable to process email verification request. Please try again.',
    });
  }
}
