// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { sanitizeAuthReturnUrl, validatePassword } from '@/lib/sanitize';
import { generateSettlementInvoiceHtml } from '@/utils/settlementPdf';
import {
  authenticateBearerUser,
  computeServerOrderQuote,
  extractJwtProjectRef,
  extractUrlProjectRef,
  fulfillVerifiedPayment,
  getSupabaseClients,
  isOriginAllowed,
  timingSafeEqualStrings,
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
      expect(isOriginAllowed('https://fialgo-connect-evil.vercel.app')).toBe(false);
      expect(isOriginAllowed('https://tradifive.in.attacker.com')).toBe(false);
      expect(isOriginAllowed('')).toBe(false);

      // Must reject localhost origins in production mode
      const prevVercelEnv = process.env.VERCEL_ENV;
      try {
        process.env.VERCEL_ENV = 'production';
        expect(isOriginAllowed('http://localhost:5173')).toBe(false);
        expect(isOriginAllowed('https://www.tradifive.in')).toBe(true);
      } finally {
        process.env.VERCEL_ENV = prevVercelEnv;
      }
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
          amountInr: 1399,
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

    it('rejects underpaid note tampering, unknown credit packs, and refunded/expired replay', async () => {
      const dummyClient: any = {
        from: () => ({
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({ data: null, error: null }),
            }),
          }),
        }),
      };

      // Underpaid Elite upgrade spoof (₹99 paid for ₹2,799 catalog tier)
      await expect(
        fulfillVerifiedPayment({
          client: dummyClient,
          userId: '475bf8b5-8aa4-4d43-a5d9-7d37f46ac35f',
          paymentId: 'pay_spoof1',
          orderId: 'order_spoof1',
          amountInr: 99,
          notes: { kind: 'subscription', plan: 'elite', billingInterval: 'monthly' },
        })
      ).rejects.toThrow(/below the authoritative server catalog price/);

      // Arbitrary credits without catalog packId
      await expect(
        fulfillVerifiedPayment({
          client: dummyClient,
          userId: '475bf8b5-8aa4-4d43-a5d9-7d37f46ac35f',
          paymentId: 'pay_spoof2',
          orderId: 'order_spoof2',
          amountInr: 99,
          notes: { kind: 'credits', packId: 'invalid_pack', credits: '999999' },
        })
      ).rejects.toThrow(/Unknown credit pack/);

      // Refunded payment replay block
      const refundedClient: any = {
        from: () => ({
          select: () => ({
            eq: () => ({
              maybeSingle: async () => ({
                data: { id: 'inv_1', status: 'refunded', period_end: new Date(Date.now() + 86400000).toISOString() },
                error: null,
              }),
            }),
          }),
        }),
      };

      const res = await fulfillVerifiedPayment({
        client: refundedClient,
        userId: '475bf8b5-8aa4-4d43-a5d9-7d37f46ac35f',
        paymentId: 'pay_refunded',
        orderId: 'order_refunded',
        amountInr: 1399,
        notes: { kind: 'subscription', plan: 'pro', billingInterval: 'monthly' },
      });
      expect(res.alreadyProcessed).toBe(true);
      expect((res as any).rejected).toBe(true);
    });

    it('compares secrets cleanly in constant time and escapes XSS in settlement PDF HTML', () => {
      expect(timingSafeEqualStrings('abc123', 'abc123')).toBe(true);
      expect(timingSafeEqualStrings('abc123', 'abc124')).toBe(false);
      expect(timingSafeEqualStrings('', '')).toBe(false);

      const xssHtml = generateSettlementInvoiceHtml(
        {
          id: 's1',
          user_id: 'u1',
          settlement_number: 'SETTLE-1<script>alert(1)</script>',
          week_label: 'Week 1',
          period_start: '2026-11-23T00:00:00Z',
          period_end: '2026-11-29T00:00:00Z',
          payment_deadline: '2026-12-02T00:00:00Z',
          created_at: '2026-11-30T00:00:00Z',
          gross_profit: 1000,
          gross_loss: 0,
          commissions: 0,
          swaps: 0,
          net_realised_profit: 1000,
          previous_loss_carried: 0,
          eligible_profit: 1000,
          customer_share: 500,
          tradifive_share: 500,
          amount_payable: 500,
          status: 'pending',
          payment_reference: '<img src=x onerror=alert(2)>',
          broker_server: 'Exness-Real',
          currency: 'INR',
          mt5_account_number: '123456',
        } as any,
        { full_name: '<b>Evil</b>', email: 'test@example.com' }
      );
      expect(xssHtml).not.toContain('<script>alert(1)</script>');
      expect(xssHtml).not.toContain('<img src=x onerror=alert(2)>');
      expect(xssHtml).toContain('&lt;script&gt;alert(1)&lt;&#x2F;script&gt;');
      expect(xssHtml).toContain('&lt;b&gt;Evil&lt;&#x2F;b&gt;');
    });
  });
});
