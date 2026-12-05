import crypto from 'node:crypto';
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { createClient, type SupabaseClient, type User } from '@supabase/supabase-js';
import {
  applyCorsHeaders,
  authenticateBearerUser,
  getSupabaseClients,
  isOriginAllowed,
  sendJson,
} from './_paymentCatalog.js';
import {
  escapeHtml,
  getResendApiKey,
  parseUserAgent,
  sendResendEmail,
  wrapBrandedEmailHtml,
} from './_emailHelper.js';
import {
  buildDeterministicReferralCode,
  recordPendingReferral,
} from './_referralHelper.js';

const OTP_TTL_MS = 15 * 60 * 1000;
const RESEND_COOLDOWN_MS = 30 * 1000;
const FORGOT_COOLDOWN_MS = 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const otpRateLimits = new Map<string, { count: number; resetAt: number }>();
const forgotCooldowns = new Map<string, number>();

function checkRateLimit(bucket: string, limit: number, windowMs: number): boolean {
  const now = Date.now();
  const entry = otpRateLimits.get(bucket);
  if (!entry || entry.resetAt <= now) {
    otpRateLimits.set(bucket, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (entry.count >= limit) return false;
  entry.count += 1;
  return true;
}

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
  if (process.env.VERCEL_ENV === 'production') {
    const prodCandidate = provided || req?.headers?.origin || '';
    try {
      const origin = new URL(prodCandidate).origin;
      if (origin === 'https://www.tradifive.in' || origin === 'https://tradifive.in') {
        return origin;
      }
    } catch {
      // ignore
    }
    return 'https://www.tradifive.in';
  }
  const candidates = [provided, req?.headers?.origin].filter(Boolean) as string[];
  for (const candidate of candidates) {
    try {
      const parsed = new URL(candidate);
      if (isOriginAllowed(parsed.origin)) {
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
  const safeName = firstName ? escapeHtml(sanitizeText(firstName, 40)) : 'Trader';
  return wrapBrandedEmailHtml({
    eyebrow: 'TradiFive Verification',
    title: 'Verify your email address',
    bodyHtml: `
      <p style="margin:0 0 24px;font-size:14px;line-height:1.6;color:#475569;">
        Hi ${safeName}, use this 6-digit verification code to activate your TradiFive account. You will sign in with your password right after verifying.
      </p>
      <div style="background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:14px;padding:20px;text-align:center;margin:0 0 20px;">
        <div style="font-size:34px;font-weight:800;letter-spacing:8px;color:#0f172a;font-family:ui-monospace,SFMono-Regular,Menlo,Monaco,Consolas,monospace;">${otp}</div>
      </div>
    `,
    footerText:
      'This code expires in <strong>15 minutes</strong>. If you did not create a TradiFive account, you can safely ignore this email.',
  });
}

function buildResetPasswordHtml(firstName: string, resetUrl: string): string {
  const safeName = firstName ? escapeHtml(sanitizeText(firstName, 40)) : 'Trader';
  const safeUrl = escapeHtml(resetUrl);
  return wrapBrandedEmailHtml({
    eyebrow: 'Account Recovery',
    title: 'Reset your password',
    bodyHtml: `
      <p style="margin:0 0 20px;font-size:14px;line-height:1.65;color:#475569;">
        Hi ${safeName}, we received a request to reset your TradiFive password. Click the button below to choose a new password.
      </p>
      <table cellpadding="0" cellspacing="0" style="margin:0 0 22px;">
        <tr>
          <td style="background:#2563eb;border-radius:999px;">
            <a href="${safeUrl}" style="display:inline-block;padding:13px 28px;font-size:14px;font-weight:700;color:#ffffff;text-decoration:none;">
              Reset Password →
            </a>
          </td>
        </tr>
      </table>
      <p style="margin:0;font-size:12px;line-height:1.55;color:#64748b;word-break:break-all;">
        If the button does not work, copy and paste this link:<br/>
        <a href="${safeUrl}" style="color:#2563eb;">${safeUrl}</a>
      </p>
    `,
    footerText:
      'This link is single-use and expires shortly. If you did not request a password reset, no action is needed.',
  });
}

function buildLoginAlertHtml(params: {
  name: string;
  email: string;
  time: string;
  device: string;
  browser: string;
  ip: string;
  method: string;
  securityUrl: string;
}): string {
  return wrapBrandedEmailHtml({
    eyebrow: 'Security Alert',
    title: 'New sign-in to your account',
    bodyHtml: `
      <p style="margin:0 0 18px;font-size:14px;line-height:1.6;color:#475569;">
        Hi ${escapeHtml(params.name)}, a new sign-in was detected on your TradiFive account (<strong>${escapeHtml(params.email)}</strong>).
      </p>
      <table width="100%" cellpadding="0" cellspacing="0" style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:16px 20px;margin:0 0 20px;font-size:13px;color:#334155;">
        <tr><td style="padding:4px 0;"><strong>Time:</strong> ${escapeHtml(params.time)}</td></tr>
        <tr><td style="padding:4px 0;"><strong>Method:</strong> ${escapeHtml(params.method)}</td></tr>
        <tr><td style="padding:4px 0;"><strong>Device:</strong> ${escapeHtml(params.device)} · ${escapeHtml(params.browser)}</td></tr>
        <tr><td style="padding:4px 0;"><strong>IP:</strong> ${escapeHtml(params.ip)}</td></tr>
      </table>
      <table cellpadding="0" cellspacing="0">
        <tr>
          <td style="background:#0f172a;border-radius:999px;">
            <a href="${escapeHtml(params.securityUrl)}" style="display:inline-block;padding:11px 22px;font-size:13px;font-weight:700;color:#ffffff;text-decoration:none;">
              Review Security Settings →
            </a>
          </td>
        </tr>
      </table>
    `,
    footerText:
      'If this was you, no action is required. If not, reset your password immediately from Security Settings.',
  });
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
    const prevAttempts = Number(existingMeta.signup_otp_attempts || 0);
    const requiredCooldown = prevAttempts >= MAX_OTP_ATTEMPTS ? 10 * 60 * 1000 : RESEND_COOLDOWN_MS;
    const elapsed = Date.now() - Number(existingMeta.signup_otp_sent_at);
    if (elapsed >= 0 && elapsed < requiredCooldown) {
      const waitSec = Math.ceil((requiredCooldown - elapsed) / 1000);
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

    const sent = await sendResendEmail({
      to: email,
      subject: `${otp} is your TradiFive verification code`,
      html: buildOtpEmailHtml(firstName, otp),
      text: `Your TradiFive verification OTP code is: ${otp}. It expires in 15 minutes.`,
    });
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

  const { admin, url, anonKey, hasServiceRole, serviceRoleKey } = getSupabaseClients();
  if (!admin || !hasServiceRole || !serviceRoleKey) {
    return sendJson(res, 500, {
      error: 'Authentication server is missing required Supabase service credentials.',
    });
  }

  const body = req.body && typeof req.body === 'object' ? req.body : {};
  const action = sanitizeText(body.action, 24);
  const redirectOrigin = resolveSafeRedirectOrigin(req, sanitizeText(body.redirectOrigin, 200));

  // Authenticated referral attribution sync (e.g. post-OAuth or post-login)
  if (action === 'record_referral') {
    const auth = await authenticateBearerUser(req);
    if (!auth.user) {
      return sendJson(res, 401, { error: auth.error || 'Authentication required.' });
    }
    const { admin, hasServiceRole } = getSupabaseClients();
    if (!hasServiceRole || !admin) {
      return sendJson(res, 503, { error: 'Referral service unavailable.' });
    }
    const rawCode =
      body.referralCode ??
      body.code ??
      auth.user.user_metadata?.referred_by ??
      '';
    const refResult = await recordPendingReferral(admin, {
      referredUserId: auth.user.id,
      rawCode,
    });
    return sendJson(res, 200, { success: true, ...refResult });
  }

  // Authenticated security login alert email (no body email needed)
  if (action === 'login_alert') {
    try {
      const auth = await authenticateBearerUser(req);
      if (!auth.user) {
        return sendJson(res, 401, { error: auth.error || 'Unauthorized' });
      }
      const { data: prof } = await admin
        .from('profiles')
        .select('first_name, full_name, email')
        .eq('id', auth.user.id)
        .maybeSingle();

      const targetEmail = sanitizeEmailInput(prof?.email || auth.user.email);
      if (!targetEmail) {
        return sendJson(res, 400, { error: 'No email on account.' });
      }

      const displayName =
        sanitizeText(prof?.first_name, 40) ||
        sanitizeText(prof?.full_name, 60).split(' ')[0] ||
        'Trader';
      const ua = String(req.headers['user-agent'] || '');
      const { device, browser } = parseUserAgent(ua);
      const ipHeader = req.headers['x-forwarded-for'] || req.headers['x-real-ip'] || '';
      const ip = String(ipHeader).split(',')[0].trim() || 'Unknown';
      const method = sanitizeText(body.method, 40) || 'Email & Password';
      const timeStr = new Date().toLocaleString('en-US', {
        weekday: 'short',
        year: 'numeric',
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
        timeZone: 'UTC',
        timeZoneName: 'short',
      });

      const sent = await sendResendEmail({
        to: targetEmail,
        subject: 'New sign-in to your TradiFive account',
        html: buildLoginAlertHtml({
          name: displayName,
          email: targetEmail,
          time: timeStr,
          device,
          browser,
          ip,
          method,
          securityUrl: `${redirectOrigin}/settings?tab=security`,
        }),
        text: `New sign-in to your TradiFive account (${targetEmail}) via ${method} on ${device} (${browser}) at ${timeStr}.`,
      });

      try {
        await admin
          .from('audit_logs')
          .insert([
            {
              actor_id: auth.user.id,
              actor_email: targetEmail,
              action: 'LOGIN',
              resource_type: 'session',
              details: { method, device, browser, ip },
              ip_address: ip,
              severity: 'info',
            },
          ]);
      } catch {
        // non-critical audit log
      }

      return sendJson(res, 200, { success: true, emailSent: sent.ok });
    } catch (err: any) {
      return sendJson(res, 500, { error: err?.message || 'Login alert failed.' });
    }
  }

  const cleanEmail = sanitizeEmailInput(body.email);

  if (!cleanEmail) {
    return sendJson(res, 400, { error: 'Please enter a valid email address.' });
  }

  const reqIp =
    String(req.headers?.['x-forwarded-for'] || '').split(',')[0].trim() ||
    String(req.headers?.['x-real-ip'] || '') ||
    'unknown';
  if (
    !checkRateLimit(`ip:${reqIp}:${action}`, 25, 15 * 60 * 1000) ||
    !checkRateLimit(`email:${cleanEmail}:${action}`, 8, 15 * 60 * 1000)
  ) {
    return sendJson(res, 429, {
      error: 'Too many verification attempts. Please wait a few minutes and try again.',
    });
  }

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
        // Do NOT overwrite password/metadata of an existing unconfirmed registration (prevents pre-hijacking)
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
            error: 'Unable to register account.',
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
        enforceCooldown: true,
      });

      return sendJson(res, dispatch.status === 429 ? 429 : 200, {
        success: true,
        accountCreated: true,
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

      const generatedUsername = `${baseHandle}${Math.floor(100 + Math.random() * 900)}`;
      const ownReferralCode = buildDeterministicReferralCode(generatedUsername, user.id);
      const rawReferralCode = sanitizeText(body.profileData?.referred_by ?? userMeta.referred_by, 40);

      if (!existingProfile) {
        await admin.from('profiles').upsert(
          {
            id: user.id,
            email: cleanEmail,
            first_name: firstName,
            last_name: lastName,
            full_name: fullName,
            username: generatedUsername,
            has_chosen_username: false,
            avatar_url: '/default-avatar.svg',
            referral_code: ownReferralCode,
            referred_by: null,
            xp_total: 0,
            xp_level: 1,
            streak_days: 0,
            created_at: new Date().toISOString(),
          },
          { onConflict: 'id' }
        );
      }

      if (rawReferralCode) {
        await recordPendingReferral(admin, {
          referredUserId: user.id,
          rawCode: rawReferralCode,
        });
      }

      return sendJson(res, 200, {
        success: true,
        verified: true,
      });
    }

    if (action === 'forgot_password') {
      const prevForgot = forgotCooldowns.get(cleanEmail) || 0;
      if (Date.now() - prevForgot < FORGOT_COOLDOWN_MS) {
        return sendJson(res, 429, {
          error: 'Please wait a minute before requesting another password reset email.',
        });
      }
      forgotCooldowns.set(cleanEmail, Date.now());

      const targetRedirect = `${redirectOrigin}/reset-password`;
      if (getResendApiKey()) {
        const { data: linkData, error: linkErr } = await admin.auth.admin.generateLink({
          type: 'recovery',
          email: cleanEmail,
          options: { redirectTo: targetRedirect },
        });

        // Do not reveal account existence to unauthenticated reset requests
        if (linkErr || !linkData?.properties?.action_link) {
          return sendJson(res, 200, { success: true, emailSent: true });
        }

        const firstName =
          sanitizeText(linkData.user?.user_metadata?.first_name, 40) ||
          cleanEmail.split('@')[0];

        const sent = await sendResendEmail({
          to: cleanEmail,
          subject: 'Reset your TradiFive password',
          html: buildResetPasswordHtml(firstName, linkData.properties.action_link),
          text: `Reset your TradiFive password using this link: ${linkData.properties.action_link}`,
        });

        if (!sent.ok) {
          return sendJson(res, 502, { error: 'Unable to deliver reset email right now.' });
        }

        return sendJson(res, 200, { success: true, emailSent: true, provider: 'resend' });
      }

      const anonClient = createClient(url, anonKey, {
        auth: { persistSession: false, autoRefreshToken: false },
      });
      await anonClient.auth.resetPasswordForEmail(cleanEmail, {
        redirectTo: targetRedirect,
      });
      // Uniform response prevents email enumeration
      return sendJson(res, 200, { success: true, emailSent: true, provider: 'supabase_builtin' });
    }

    return sendJson(res, 400, { error: 'Unsupported action.' });
  } catch (err: any) {
    console.error('[auth-email-otp] error:', err?.message || err);
    return sendJson(res, 500, {
      error: 'Unable to process email verification request. Please try again.',
    });
  }
}
