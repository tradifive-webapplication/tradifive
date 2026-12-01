// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { sanitizeAuthReturnUrl, validatePassword } from '@/lib/sanitize';
import {
  authenticateBearerUser,
  computeServerOrderQuote,
  extractJwtProjectRef,
  extractUrlProjectRef,
  fulfillVerifiedPayment,
  getSupabaseClients,
  isOriginAllowed,
} from '../../api/_paymentCatalog';

describe('Security, Redirect & Payment Catalog Audits', () => {
  describe('sanitizeAuthReturnUrl', () => {
    it('allows relative routes, trusted domains, and approved native mobile schemes', () => {
      expect(sanitizeAuthReturnUrl('/dashboard')).toBe('/dashboard');
      expect(sanitizeAuthReturnUrl('https://www.tradifive.in/home')).toBe('https://www.tradifive.in/home');
      expect(sanitizeAuthReturnUrl('mobileapp://auth-callback')).toBe('mobileapp://auth-callback');
      expect(sanitizeAuthReturnUrl('tradifive://callback')).toBe('tradifive://callback');
      expect(sanitizeAuthReturnUrl('exp://127.0.0.1:19000/--/auth')).toBe('exp://127.0.0.1:19000/--/auth');
      expect(sanitizeAuthReturnUrl('http://localhost:5173/auth-callback')).toBe('http://localhost:5173/auth-callback');
    });

    it('blocks open redirects, protocol-relative URLs, and javascript/data payloads', () => {
      expect(sanitizeAuthReturnUrl('https://evil.com/steal')).toBeNull();
      expect(sanitizeAuthReturnUrl('//evil.com/steal')).toBeNull();
      expect(sanitizeAuthReturnUrl('/\\evil.com')).toBeNull();
      expect(sanitizeAuthReturnUrl('javascript:alert(1)')).toBeNull();
      expect(sanitizeAuthReturnUrl('data:text/html,<script>alert(1)</script>')).toBeNull();
      expect(sanitizeAuthReturnUrl('https://tradifive.in.evil.com/phish')).toBeNull();
      expect(sanitizeAuthReturnUrl('mobileapp://user:pass@evil.com')).toBeNull();
    });
  });

  describe('validatePassword', () => {
    it('enforces minimum 8 chars + uppercase + lowercase + number', () => {
      expect(validatePassword('123456')).not.toBeNull();
      expect(validatePassword('password1')).not.toBeNull();
      expect(validatePassword('PASSWORD1')).not.toBeNull();
      expect(validatePassword('StrongPass9')).toBeNull();
    });
  });

  describe('isOriginAllowed CORS hardening', () => {
    it('allows TradiFive domains, localhost, and scoped Vercel previews only', () => {
      expect(isOriginAllowed('https://www.tradifive.in')).toBe(true);
      expect(isOriginAllowed('https://tradifive.in')).toBe(true);
      expect(isOriginAllowed('https://fialgo-connect-main.vercel.app')).toBe(true);
      expect(isOriginAllowed('https://fialgo-connect-abc123-nikils-projects-7549c9fc.vercel.app')).toBe(true);
      expect(isOriginAllowed('http://localhost:5173')).toBe(true);

      // Must reject arbitrary third-party Vercel apps or suffix spoofing
      expect(isOriginAllowed('https://attacker-app.vercel.app')).toBe(false);
      expect(isOriginAllowed('https://tradifive.in.attacker.com')).toBe(false);
      expect(isOriginAllowed('')).toBe(false);
    });
  });

  describe('authenticateBearerUser JWT signature enforcement', () => {
    it('rejects missing, malformed, or forged unsigned JWTs', async () => {
      const missingRes = await authenticateBearerUser({ headers: {} });
      expect(missingRes.user).toBeNull();

      const fakeHeader = Buffer.from(JSON.stringify({ alg: 'none', typ: 'JWT' })).toString('base64url');
      const fakePayload = Buffer.from(
        JSON.stringify({ sub: '00000000-0000-0000-0000-000000000001', exp: 9999999999 })
      ).toString('base64url');
      const forgedToken = `${fakeHeader}.${fakePayload}.forgedsig`;

      const forgedRes = await authenticateBearerUser({
        headers: { authorization: `Bearer ${forgedToken}` },
      });
      expect(forgedRes.user).toBeNull();
    });
  });

  describe('computeServerOrderQuote pricing integrity', () => {
    it('computes authoritative INR amounts from server catalog', async () => {
      const proMonthly = await computeServerOrderQuote(null, {
        kind: 'subscription',
        plan: 'pro',
        billingInterval: 'monthly',
      });
      expect(proMonthly.amountInr).toBe(1399);
      expect(proMonthly.plan).toBe('pro');

      const eliteAnnual = await computeServerOrderQuote(null, {
        kind: 'subscription',
        plan: 'elite',
        billingInterval: 'annually',
      });
      expect(eliteAnnual.amountInr).toBe(2239 * 12);

      const creditPack = await computeServerOrderQuote(null, {
        kind: 'credits',
        packId: 'pack_200',
      });
      expect(creditPack.amountInr).toBe(249);
      expect(creditPack.credits).toBe(200);
    });

    it('detects Supabase project refs cleanly and rejects silent 0-row profile fulfillment', async () => {
      expect(extractUrlProjectRef('https://hcgylvdvlandtiuudefu.supabase.co')).toBe('hcgylvdvlandtiuudefu');
      const fakeSvcJwt =
        Buffer.from(JSON.stringify({ alg: 'HS256' })).toString('base64url') +
        '.' +
        Buffer.from(JSON.stringify({ ref: 'rylwyxhupwpwsdbvuoej', role: 'service_role' })).toString('base64url') +
        '.sig';
      expect(extractJwtProjectRef(fakeSvcJwt)).toBe('rylwyxhupwpwsdbvuoej');

      // Simulate silent 0-row / blocked RLS update (data: null, error: null)
      const silentFailClient: any = {
        from: (table: string) => ({
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: null, error: null }),
            }),
          }),
          update: () => ({
            eq: () => ({
              select: () => ({
                maybeSingle: async () => ({ data: null, error: null }),
              }),
            }),
          }),
          insert: async () => ({ data: null, error: null }),
        }),
      };

      await expect(
        fulfillVerifiedPayment({
          client: silentFailClient,
          userId: '475bf8b5-8aa4-4d43-a5d9-7d37f46ac35f',
          paymentId: 'pay_test123',
          orderId: 'order_test123',
          amountInr: 1189,
          notes: { kind: 'subscription', plan: 'pro', billingInterval: 'monthly' },
        })
      ).rejects.toThrow(/Subscription update did not persist/);
    });

    it('rejects opaque SUPABASE_SECRET_KEY belonging to a mismatched legacy SUPABASE_URL', () => {
      const prevEnv = {
        VITE_SUPABASE_URL: process.env.VITE_SUPABASE_URL,
        VITE_SUPABASE_PUBLISHABLE_KEY: process.env.VITE_SUPABASE_PUBLISHABLE_KEY,
        SUPABASE_URL: process.env.SUPABASE_URL,
        SUPABASE_SERVICE_ROLE_KEY: process.env.SUPABASE_SERVICE_ROLE_KEY,
        SUPABASE_SECRET_KEY: process.env.SUPABASE_SECRET_KEY,
        SUPABASE_LIVE_SERVICE_ROLE_KEY: process.env.SUPABASE_LIVE_SERVICE_ROLE_KEY,
        VITE_SUPABASE_SERVICE_ROLE_KEY: process.env.VITE_SUPABASE_SERVICE_ROLE_KEY,
      };
      try {
        process.env.VITE_SUPABASE_URL = 'https://hcgylvdvlandtiuudefu.supabase.co';
        process.env.VITE_SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_live_key';
        process.env.SUPABASE_URL = 'https://rylwyxhupwpwsdbvuoej.supabase.co';
        delete process.env.SUPABASE_SERVICE_ROLE_KEY;
        delete process.env.SUPABASE_LIVE_SERVICE_ROLE_KEY;
        delete process.env.VITE_SUPABASE_SERVICE_ROLE_KEY;
        process.env.SUPABASE_SECRET_KEY = 'sb_secret_stale_legacy_project';

        const clients = getSupabaseClients();
        expect(clients.url).toBe('https://hcgylvdvlandtiuudefu.supabase.co');
        expect(clients.anonKey).toBe('sb_publishable_live_key');
        expect(clients.hasServiceRole).toBe(false);
      } finally {
        Object.assign(process.env, prevEnv);
      }
    });
  });
});
