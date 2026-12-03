-- ============================================================================
-- TRADIFIVE FULL SECURITY HARDENING MIGRATION (2026-12-03)
-- ============================================================================
-- Closes all critical & high RLS, trigger, privilege-escalation, and RPC flaws:
--   1. Drops any blanket `allow_all_*` / legacy `USING (true)` policies across
--      public tables and storage.objects.
--   2. Locks all sensitive `profiles` columns (role, subscription_status,
--      plan_type, is_pro, next_billing_at, ai_credits_*, is_banned, is_frozen,
--      is_verified, activation_key, xp_*, current_xp, streak_days, win_rate,
--      total_trades, roi_all_time, avg_rr, referred_by) on INSERT & UPDATE.
--   3. Revokes anonymous access to `profiles`, `hr_*`, `waitlist`, `payouts`,
--      `transactions`, `signup_clearance_codes`, `department_access_keys`,
--      `system_config`, `system_metrics`, `ticket_replies`, and private channels.
--   4. Protects reserved global keys in `system_settings` via a BEFORE trigger.
--   5. Drops/locks insecure SECURITY DEFINER RPCs (`register_admin_secure`,
--      `admin_*`, `calculate_weekly_settlement`, `get_db_stats`, `award_trade_xp`,
--      `award_referral_xp`, `register_referral`, `log_audit_event`, etc.).
-- ============================================================================

-- ── 1. Hardened Admin Helpers (with fixed search_path = public) ──────────────
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
DECLARE
  v_uid UUID := auth.uid();
  has_admin_profile BOOLEAN := false;
  has_hr_employee BOOLEAN := false;
  has_profile_role BOOLEAN := false;
BEGIN
  IF v_uid IS NULL THEN
    RETURN false;
  END IF;

  IF to_regclass('public.admin_profiles') IS NOT NULL THEN
    EXECUTE 'SELECT EXISTS (
      SELECT 1 FROM public.admin_profiles
      WHERE id = $1
        AND COALESCE(is_active, true) = true
        AND LOWER(COALESCE(role, '''')) IN (
          ''ceo'', ''super_admin'', ''admin'', ''support_agent'', ''finance_admin'',
          ''hr_manager'', ''risk_executive'', ''finance_executive'',
          ''operations_executive'', ''technical_lead''
        )
    )' INTO has_admin_profile USING v_uid;
  END IF;

  IF to_regclass('public.hr_employees') IS NOT NULL THEN
    EXECUTE 'SELECT EXISTS (
      SELECT 1 FROM public.hr_employees
      WHERE auth_id = $1 AND role_title IN (''CEO'', ''Master Admin'', ''System Admin'', ''CTO'')
    )' INTO has_hr_employee USING v_uid;
  END IF;

  IF EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'profiles' AND column_name = 'role'
  ) THEN
    EXECUTE 'SELECT EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = $1 AND LOWER(COALESCE(role, '''')) IN (''super_admin'', ''ceo'', ''admin'', ''support_agent'', ''finance_admin'')
    )' INTO has_profile_role USING v_uid;
  END IF;

  RETURN has_admin_profile OR has_hr_employee OR has_profile_role;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.is_settlement_admin()
RETURNS BOOLEAN AS $$
DECLARE
  v_uid UUID := auth.uid();
  has_admin BOOLEAN := false;
BEGIN
  IF v_uid IS NULL THEN
    RETURN false;
  END IF;
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = v_uid AND LOWER(COALESCE(role, '')) IN ('super_admin', 'ceo', 'finance_admin')
  ) INTO has_admin;
  IF NOT has_admin AND to_regclass('public.admin_profiles') IS NOT NULL THEN
    EXECUTE 'SELECT EXISTS (
      SELECT 1 FROM public.admin_profiles
      WHERE id = $1 AND COALESCE(is_active, true) = true
        AND LOWER(COALESCE(role, '''')) IN (''ceo'', ''super_admin'', ''finance_admin'', ''finance_executive'')
    )' INTO has_admin USING v_uid;
  END IF;
  RETURN has_admin;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ── 2. Comprehensive Trigger Protecting Sensitive Profile Columns ────────────
CREATE OR REPLACE FUNCTION public.protect_profile_billing_columns()
RETURNS TRIGGER AS $$
DECLARE
  jwt_role TEXT := COALESCE(
    NULLIF(current_setting('role', true), ''),
    NULLIF((current_setting('request.jwt.claims', true)::jsonb ->> 'role'), ''),
    ''
  );
  is_privileged_caller BOOLEAN := (
    current_user IN ('postgres', 'supabase_admin', 'service_role')
    OR jwt_role IN ('service_role', 'supabase_admin', 'postgres')
    OR public.is_admin()
  );
BEGIN
  IF NOT is_privileged_caller THEN
    IF TG_OP = 'INSERT' THEN
      NEW.role := 'user';
      NEW.subscription_status := 'starter';
      NEW.plan_type := 'starter';
      NEW.is_pro := false;
      NEW.ai_credits_remaining := 5;
      NEW.ai_credits_max := 5;
      NEW.ai_credits_last_reset := NULL;
      NEW.next_billing_at := NULL;
      NEW.is_banned := false;
      NEW.is_frozen := false;
      NEW.is_verified := false;
      NEW.activation_key := NULL;
      NEW.xp_total := 0;
      NEW.xp_level := 1;
      NEW.streak_days := 0;
      NEW.current_xp := 0;
      NEW.progress_percent := 0;
      NEW.total_trades := 0;
      NEW.win_rate := 0;
      NEW.roi_all_time := 0;
      NEW.avg_rr := 0;
    ELSIF TG_OP = 'UPDATE' THEN
      NEW.role := OLD.role;
      NEW.subscription_status := OLD.subscription_status;
      NEW.plan_type := OLD.plan_type;
      NEW.is_pro := OLD.is_pro;
      NEW.ai_credits_remaining := OLD.ai_credits_remaining;
      NEW.ai_credits_max := OLD.ai_credits_max;
      NEW.ai_credits_last_reset := OLD.ai_credits_last_reset;
      NEW.next_billing_at := OLD.next_billing_at;
      NEW.is_banned := OLD.is_banned;
      NEW.is_frozen := OLD.is_frozen;
      NEW.is_verified := OLD.is_verified;
      NEW.activation_key := OLD.activation_key;
      NEW.xp_total := OLD.xp_total;
      NEW.xp_level := OLD.xp_level;
      NEW.streak_days := OLD.streak_days;
      NEW.current_xp := OLD.current_xp;
      NEW.progress_percent := OLD.progress_percent;
      NEW.referred_by := OLD.referred_by;
      NEW.total_trades := OLD.total_trades;
      NEW.win_rate := OLD.win_rate;
      NEW.roi_all_time := OLD.roi_all_time;
      NEW.avg_rr := OLD.avg_rr;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS trg_protect_profile_billing_columns ON public.profiles;
DROP TRIGGER IF EXISTS protect_profile_billing_columns_trigger ON public.profiles;
CREATE TRIGGER protect_profile_billing_columns_trigger
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_billing_columns();

-- ── 3. Sweep & Drop Legacy Blanket `allow_all_*` & Open `USING (true)` Policies ─
DO $$
DECLARE
  pol RECORD;
BEGIN
  -- Drop every allow_all_* policy left by COMPLETE_TRADIFIVE_SETUP.sql
  FOR pol IN
    SELECT schemaname, tablename, policyname
    FROM pg_policies
    WHERE schemaname IN ('public', 'storage')
      AND (
        policyname LIKE 'allow_all_%'
        OR policyname IN (
          'auth_insert_avatars',
          'auth_update_avatars',
          'Anyone can view employees',
          'Anyone can view attendance',
          'Anyone can view payslips',
          'Admins can read all payouts',
          'Admins can update payouts',
          'Admins can read all transactions',
          'System can insert transactions',
          'Admins can read all journals',
          'Admins can insert pings',
          'Anyone can read ticket replies',
          'Admins can insert ticket replies',
          'Allow public read of active clearance codes',
          'Allow authenticated users to see waitlist',
          'Anyone can insert system logs',
          'Anyone read channel messages',
          'Members post channel messages',
          'Public profiles visible to all',
          'Anyone can view profiles'
        )
      )
  LOOP
    EXECUTE format('DROP POLICY IF EXISTS %I ON %I.%I', pol.policyname, pol.schemaname, pol.tablename);
  END LOOP;
END $$;

-- ── 4. Lock `public.profiles` to Authenticated Users (Zero Anonymous Reads) ──
REVOKE ALL ON public.profiles FROM anon;
GRANT SELECT, INSERT, UPDATE ON public.profiles TO authenticated;
DO $$
BEGIN
  DROP POLICY IF EXISTS "Authenticated users can read profiles" ON public.profiles;
  DROP POLICY IF EXISTS "Users can insert own profile" ON public.profiles;
  DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;

  CREATE POLICY "Authenticated users can read profiles"
    ON public.profiles FOR SELECT TO authenticated
    USING (true);

  CREATE POLICY "Users can insert own profile"
    ON public.profiles FOR INSERT TO authenticated
    WITH CHECK (auth.uid()::text = id::text OR public.is_admin());

  CREATE POLICY "Users can update own profile"
    ON public.profiles FOR UPDATE TO authenticated
    USING (auth.uid()::text = id::text OR public.is_admin())
    WITH CHECK (auth.uid()::text = id::text OR public.is_admin());
END $$;

-- ── 5. Lock `admin_profiles`, Clearance Codes, Dept Keys, System Config/Metrics ─
DO $$
BEGIN
  IF to_regclass('public.admin_profiles') IS NOT NULL THEN
    ALTER TABLE public.admin_profiles ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Users can insert their own profile" ON public.admin_profiles;
    DROP POLICY IF EXISTS "Admins can update their own profile" ON public.admin_profiles;
    DROP POLICY IF EXISTS "Authenticated users can read own admin profile" ON public.admin_profiles;
    DROP POLICY IF EXISTS "Admin profiles strict read" ON public.admin_profiles;
    DROP POLICY IF EXISTS "Admin profiles CEO manage" ON public.admin_profiles;

    CREATE POLICY "Admin profiles strict read"
      ON public.admin_profiles FOR SELECT TO authenticated
      USING (auth.uid()::text = id::text OR public.is_admin());

    CREATE POLICY "Admin profiles CEO manage"
      ON public.admin_profiles FOR ALL TO authenticated
      USING (public.is_admin())
      WITH CHECK (public.is_admin());
  END IF;

  IF to_regclass('public.signup_clearance_codes') IS NOT NULL THEN
    ALTER TABLE public.signup_clearance_codes ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.signup_clearance_codes FROM anon;
    DROP POLICY IF EXISTS "Only admins manage clearance codes" ON public.signup_clearance_codes;
    CREATE POLICY "Only admins manage clearance codes"
      ON public.signup_clearance_codes FOR ALL TO authenticated
      USING (public.is_admin())
      WITH CHECK (public.is_admin());
  END IF;

  IF to_regclass('public.department_access_keys') IS NOT NULL THEN
    ALTER TABLE public.department_access_keys ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.department_access_keys FROM anon;
    DROP POLICY IF EXISTS "Admins read dept keys" ON public.department_access_keys;
    DROP POLICY IF EXISTS "Admins manage dept keys" ON public.department_access_keys;
    CREATE POLICY "Admins manage dept keys"
      ON public.department_access_keys FOR ALL TO authenticated
      USING (public.is_admin())
      WITH CHECK (public.is_admin());
  END IF;

  IF to_regclass('public.system_config') IS NOT NULL THEN
    ALTER TABLE public.system_config ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.system_config FROM anon;
    DROP POLICY IF EXISTS "Admins manage system_config" ON public.system_config;
    CREATE POLICY "Admins manage system_config"
      ON public.system_config FOR ALL TO authenticated
      USING (public.is_admin())
      WITH CHECK (public.is_admin());
  END IF;

  IF to_regclass('public.system_metrics') IS NOT NULL THEN
    ALTER TABLE public.system_metrics ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.system_metrics FROM anon;
    DROP POLICY IF EXISTS "Admins read system_metrics" ON public.system_metrics;
    CREATE POLICY "Admins read system_metrics"
      ON public.system_metrics FOR SELECT TO authenticated
      USING (public.is_admin());
  END IF;
END $$;

-- ── 6. Lock Financial, HR, Support, Waitlist & Channel Tables ────────────────
DO $$
BEGIN
  IF to_regclass('public.payout_requests') IS NOT NULL THEN
    ALTER TABLE public.payout_requests ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.payout_requests FROM anon;
    DROP POLICY IF EXISTS "Users view own payouts or admin" ON public.payout_requests;
    DROP POLICY IF EXISTS "Users create own payouts" ON public.payout_requests;
    DROP POLICY IF EXISTS "Only admins update payouts" ON public.payout_requests;
    CREATE POLICY "Users view own payouts or admin"
      ON public.payout_requests FOR SELECT TO authenticated
      USING (auth.uid()::text = user_id::text OR public.is_admin());
    CREATE POLICY "Users create own payouts"
      ON public.payout_requests FOR INSERT TO authenticated
      WITH CHECK (auth.uid()::text = user_id::text AND status = 'pending');
    CREATE POLICY "Only admins update payouts"
      ON public.payout_requests FOR UPDATE TO authenticated
      USING (public.is_admin())
      WITH CHECK (public.is_admin());
  END IF;

  IF to_regclass('public.transactions') IS NOT NULL THEN
    ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.transactions FROM anon;
    DROP POLICY IF EXISTS "Users view own transactions or admin" ON public.transactions;
    CREATE POLICY "Users view own transactions or admin"
      ON public.transactions FOR SELECT TO authenticated
      USING (auth.uid()::text = user_id::text OR public.is_admin());
  END IF;

  IF to_regclass('public.support_tickets') IS NOT NULL THEN
    ALTER TABLE public.support_tickets ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.support_tickets FROM anon;
    GRANT SELECT, INSERT, UPDATE ON public.support_tickets TO authenticated;
    DROP POLICY IF EXISTS "Users and admins read support tickets" ON public.support_tickets;
    DROP POLICY IF EXISTS "Users create own support tickets" ON public.support_tickets;
    DROP POLICY IF EXISTS "Users and admins update support tickets" ON public.support_tickets;
    CREATE POLICY "Users and admins read support tickets"
      ON public.support_tickets FOR SELECT TO authenticated
      USING (auth.uid()::text = user_id::text OR public.is_admin());
    CREATE POLICY "Users create own support tickets"
      ON public.support_tickets FOR INSERT TO authenticated
      WITH CHECK (auth.uid()::text = user_id::text OR public.is_admin());
    CREATE POLICY "Users and admins update support tickets"
      ON public.support_tickets FOR UPDATE TO authenticated
      USING (auth.uid()::text = user_id::text OR public.is_admin())
      WITH CHECK (auth.uid()::text = user_id::text OR public.is_admin());
  END IF;

  IF to_regclass('public.ticket_replies') IS NOT NULL AND to_regclass('public.support_tickets') IS NOT NULL THEN
    ALTER TABLE public.ticket_replies ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.ticket_replies FROM anon;
    GRANT SELECT, INSERT ON public.ticket_replies TO authenticated;
    DROP POLICY IF EXISTS "Ticket participants and admins read replies" ON public.ticket_replies;
    DROP POLICY IF EXISTS "Ticket participants and admins insert replies" ON public.ticket_replies;
    CREATE POLICY "Ticket participants and admins read replies"
      ON public.ticket_replies FOR SELECT TO authenticated
      USING (
        public.is_admin()
        OR EXISTS (
          SELECT 1 FROM public.support_tickets t
          WHERE t.id::text = ticket_replies.ticket_id::text AND t.user_id::text = auth.uid()::text
        )
      );
    CREATE POLICY "Ticket participants and admins insert replies"
      ON public.ticket_replies FOR INSERT TO authenticated
      WITH CHECK (
        public.is_admin()
        OR EXISTS (
          SELECT 1 FROM public.support_tickets t
          WHERE t.id::text = ticket_replies.ticket_id::text AND t.user_id::text = auth.uid()::text
        )
      );
  END IF;

  IF to_regclass('public.waitlist') IS NOT NULL THEN
    ALTER TABLE public.waitlist ENABLE ROW LEVEL SECURITY;
    DROP POLICY IF EXISTS "Only admins read waitlist" ON public.waitlist;
    CREATE POLICY "Only admins read waitlist"
      ON public.waitlist FOR SELECT TO authenticated
      USING (public.is_admin());
  END IF;

  IF to_regclass('public.hr_employees') IS NOT NULL THEN
    ALTER TABLE public.hr_employees ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.hr_employees FROM anon;
    DROP POLICY IF EXISTS "HR employee self or admin read" ON public.hr_employees;
    CREATE POLICY "HR employee self or admin read"
      ON public.hr_employees FOR SELECT TO authenticated
      USING (auth.uid()::text = (to_jsonb(hr_employees)->>'auth_id') OR public.is_admin());
  END IF;

  IF to_regclass('public.hr_attendance') IS NOT NULL AND to_regclass('public.hr_employees') IS NOT NULL THEN
    ALTER TABLE public.hr_attendance ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.hr_attendance FROM anon;
    DROP POLICY IF EXISTS "HR attendance self or admin read" ON public.hr_attendance;
    CREATE POLICY "HR attendance self or admin read"
      ON public.hr_attendance FOR SELECT TO authenticated
      USING (
        public.is_admin()
        OR employee_id::text IN (
          SELECT id::text FROM public.hr_employees e WHERE (to_jsonb(e)->>'auth_id') = auth.uid()::text
        )
      );
  END IF;

  IF to_regclass('public.hr_payslips') IS NOT NULL AND to_regclass('public.hr_employees') IS NOT NULL THEN
    ALTER TABLE public.hr_payslips ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.hr_payslips FROM anon;
    DROP POLICY IF EXISTS "HR payslips self or admin read" ON public.hr_payslips;
    CREATE POLICY "HR payslips self or admin read"
      ON public.hr_payslips FOR SELECT TO authenticated
      USING (
        public.is_admin()
        OR employee_id::text IN (
          SELECT id::text FROM public.hr_employees e WHERE (to_jsonb(e)->>'auth_id') = auth.uid()::text
        )
      );
  END IF;

  IF to_regclass('public.channel_messages') IS NOT NULL AND to_regclass('public.channels') IS NOT NULL THEN
    ALTER TABLE public.channel_messages ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.channel_messages FROM anon;
    DROP POLICY IF EXISTS "Channel members or public read messages" ON public.channel_messages;
    DROP POLICY IF EXISTS "Non-muted channel members post messages" ON public.channel_messages;
    CREATE POLICY "Channel members or public read messages"
      ON public.channel_messages FOR SELECT TO authenticated
      USING (
        EXISTS (
          SELECT 1 FROM public.channels c
          WHERE c.id::text = channel_messages.channel_id::text
            AND (
              COALESCE(to_jsonb(c)->>'channel_type', 'public') = 'public'
              OR (to_jsonb(c)->>'created_by') = auth.uid()::text
              OR EXISTS (
                SELECT 1 FROM public.channel_members m
                WHERE m.channel_id::text = c.id::text AND m.user_id::text = auth.uid()::text
              )
            )
        )
      );
    CREATE POLICY "Non-muted channel members post messages"
      ON public.channel_messages FOR INSERT TO authenticated
      WITH CHECK (
        auth.uid()::text = user_id::text
        AND EXISTS (
          SELECT 1 FROM public.channels c
          WHERE c.id::text = channel_messages.channel_id::text
            AND (
              COALESCE(to_jsonb(c)->>'channel_type', 'public') = 'public'
              OR (to_jsonb(c)->>'created_by') = auth.uid()::text
              OR EXISTS (
                SELECT 1 FROM public.channel_members m
                WHERE m.channel_id::text = c.id::text
                  AND m.user_id::text = auth.uid()::text
                  AND COALESCE((to_jsonb(m)->>'is_muted')::boolean, false) = false
              )
            )
        )
      );
  END IF;

  IF to_regclass('public.user_xp_ledger') IS NOT NULL THEN
    ALTER TABLE public.user_xp_ledger ENABLE ROW LEVEL SECURITY;
    REVOKE INSERT, UPDATE, DELETE ON public.user_xp_ledger FROM anon, authenticated;
    DROP POLICY IF EXISTS "Users read own xp ledger" ON public.user_xp_ledger;
    CREATE POLICY "Users read own xp ledger"
      ON public.user_xp_ledger FOR SELECT TO authenticated
      USING (auth.uid()::text = user_id::text OR public.is_admin());
  END IF;
END $$;

-- ── 7. Protect Global Admin Keys inside `system_settings` via Trigger ────────
CREATE OR REPLACE FUNCTION public.protect_system_settings_admin_keys()
RETURNS TRIGGER AS $$
DECLARE
  target_id TEXT := COALESCE(NEW.id::text, OLD.id::text, '');
  jwt_role TEXT := COALESCE(
    NULLIF(current_setting('role', true), ''),
    NULLIF((current_setting('request.jwt.claims', true)::jsonb ->> 'role'), ''),
    ''
  );
  is_privileged BOOLEAN := (
    current_user IN ('postgres', 'supabase_admin', 'service_role')
    OR jwt_role IN ('service_role', 'supabase_admin', 'postgres')
    OR public.is_admin()
  );
  reserved_ids TEXT[] := ARRAY[
    '11111111-1111-4111-8111-111111111111',
    '22222222-2222-4222-8222-222222222222',
    '33333333-3333-4333-8333-333333333333',
    '44444444-4444-4444-8444-444444444444',
    '55555555-5555-4555-8555-555555555555',
    '66666666-6666-4666-8666-666666666666',
    '77777777-7777-4777-8777-777777777777',
    '88888888-8888-4888-8888-888888888888',
    '99999999-9999-4999-8999-999999999999',
    '00000000-0000-4000-8000-000000000001',
    '00000000-0000-4000-8000-000000000002',
    '00000000-0000-4000-8000-000000000003',
    '00000000-0000-4000-8000-000000000004',
    '00000000-0000-4000-8000-000000000005',
    '00000000-0000-4000-8000-000000000006',
    '00000000-0000-4000-8000-000000000007',
    'maintenance_mode',
    'global_kill_switch',
    'mt5_telemetry_live'
  ];
BEGIN
  IF NOT is_privileged AND (
    target_id = ANY(reserved_ids)
    OR target_id LIKE 'mt5_telemetry_live_%'
  ) THEN
    RAISE EXCEPTION 'Forbidden: Admin privileges required to modify system setting %', target_id;
  END IF;
  RETURN COALESCE(NEW, OLD);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DO $$
BEGIN
  IF to_regclass('public.system_settings') IS NOT NULL THEN
    ALTER TABLE public.system_settings ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.system_settings FROM anon, authenticated;
    GRANT SELECT ON public.system_settings TO anon, authenticated;
    GRANT INSERT, UPDATE, DELETE ON public.system_settings TO authenticated;

    DROP POLICY IF EXISTS "Public read system_settings" ON public.system_settings;
    DROP POLICY IF EXISTS "Admins manage system_settings" ON public.system_settings;

    CREATE POLICY "Public read system_settings"
      ON public.system_settings FOR SELECT TO anon, authenticated
      USING (true);

    CREATE POLICY "Admins manage system_settings"
      ON public.system_settings FOR ALL TO authenticated
      USING (public.is_admin())
      WITH CHECK (public.is_admin());

    DROP TRIGGER IF EXISTS trg_protect_system_settings_admin_keys ON public.system_settings;
    CREATE TRIGGER trg_protect_system_settings_admin_keys
      BEFORE INSERT OR UPDATE OR DELETE ON public.system_settings
      FOR EACH ROW
      EXECUTE FUNCTION public.protect_system_settings_admin_keys();
  END IF;
END $$;

-- ── 8. Drop Vulnerable Admin Escalation RPCs & Enforce Authz on Existing RPCs ─
DO $$
DECLARE
  fn RECORD;
BEGIN
  FOR fn IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN ('register_admin_secure', 'auto_confirm_admin_email')
  LOOP
    EXECUTE format('DROP FUNCTION IF EXISTS %s CASCADE', fn.sig);
  END LOOP;
END $$;

-- Lock admin_* helper RPCs so only verified admins / service_role can call them
DO $$
DECLARE
  fn RECORD;
BEGIN
  FOR fn IN
    SELECT p.oid::regprocedure AS sig, p.proname
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN (
        'get_db_stats',
        'log_audit_event',
        'check_login_rate_limit',
        'validate_dept_key'
      )
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon, authenticated', fn.sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO service_role', fn.sig);
  END LOOP;

  -- Restrict admin_* RPCs to authenticated admins only (never PUBLIC/anon)
  FOR fn IN
    SELECT p.oid::regprocedure AS sig
    FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public'
      AND p.proname IN (
        'admin_delete_user',
        'admin_update_standing',
        'admin_change_plan',
        'admin_reset_xp',
        'admin_verify_account'
      )
  LOOP
    EXECUTE format('REVOKE ALL ON FUNCTION %s FROM PUBLIC, anon', fn.sig);
    EXECUTE format('GRANT EXECUTE ON FUNCTION %s TO authenticated, service_role', fn.sig);
  END LOOP;
END $$;

-- Harden `calculate_weekly_settlement`, `admin_*`, `award_trade_xp`, `award_referral_xp` bodies
-- AND block non-privileged updates to `admin_profiles.role` / `is_active`.

CREATE OR REPLACE FUNCTION public.protect_admin_profiles_columns()
RETURNS TRIGGER AS $$
DECLARE
  jwt_role TEXT := COALESCE(
    NULLIF(current_setting('role', true), ''),
    NULLIF((current_setting('request.jwt.claims', true)::jsonb ->> 'role'), ''),
    ''
  );
  is_super BOOLEAN := (
    current_user IN ('postgres', 'supabase_admin', 'service_role')
    OR jwt_role IN ('service_role', 'supabase_admin', 'postgres')
    OR EXISTS (
      SELECT 1 FROM public.admin_profiles
      WHERE id::text = auth.uid()::text AND COALESCE(is_active, true) = true AND LOWER(COALESCE(role, '')) IN ('ceo', 'super_admin')
    )
  );
BEGIN
  IF NOT is_super THEN
    IF TG_OP = 'INSERT' THEN
      RAISE EXCEPTION 'Forbidden: Only CEO or super_admin may provision admin_profiles rows';
    ELSIF TG_OP = 'UPDATE' THEN
      NEW.role := OLD.role;
      NEW.is_active := OLD.is_active;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DO $$
BEGIN
  IF to_regclass('public.admin_profiles') IS NOT NULL THEN
    DROP TRIGGER IF EXISTS trg_protect_admin_profiles_columns ON public.admin_profiles;
    CREATE TRIGGER trg_protect_admin_profiles_columns
      BEFORE INSERT OR UPDATE ON public.admin_profiles
      FOR EACH ROW
      EXECUTE FUNCTION public.protect_admin_profiles_columns();
  END IF;
END $$;

CREATE OR REPLACE FUNCTION public.admin_delete_user(target_user_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF COALESCE(current_setting('role', true), '') NOT IN ('service_role', 'supabase_admin', 'postgres')
     AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: Admin privileges required';
  END IF;

  UPDATE public.profiles
  SET username = '[DELETED]_' || target_user_id::text,
      is_frozen = true,
      is_banned = true,
      full_name = '[ACCOUNT DELETED]',
      email = 'deleted_' || extract(epoch from now())::text || '@removed.com',
      subscription_status = 'expired'
  WHERE id = target_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_update_standing(target_user_id UUID, p_standing TEXT, p_message TEXT)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF COALESCE(current_setting('role', true), '') NOT IN ('service_role', 'supabase_admin', 'postgres')
     AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: Admin privileges required';
  END IF;

  UPDATE public.profiles
  SET is_banned = (p_standing = 'BANNED'),
      is_frozen = (p_standing IN ('BANNED', 'RESTRICTED'))
  WHERE id = target_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_change_plan(target_user_id UUID, p_plan TEXT)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF COALESCE(current_setting('role', true), '') NOT IN ('service_role', 'supabase_admin', 'postgres')
     AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: Admin privileges required';
  END IF;

  UPDATE public.profiles
  SET subscription_status = p_plan,
      plan_type = p_plan,
      is_pro = (LOWER(COALESCE(p_plan, 'starter')) <> 'starter')
  WHERE id = target_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_reset_xp(target_user_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF COALESCE(current_setting('role', true), '') NOT IN ('service_role', 'supabase_admin', 'postgres')
     AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: Admin privileges required';
  END IF;

  UPDATE public.profiles
  SET xp_total = 0,
      xp_level = 1,
      streak_days = 0
  WHERE id = target_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.admin_verify_account(target_user_id UUID)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF COALESCE(current_setting('role', true), '') NOT IN ('service_role', 'supabase_admin', 'postgres')
     AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: Admin privileges required';
  END IF;

  UPDATE public.profiles
  SET is_verified = true
  WHERE id = target_user_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.award_trade_xp(
  p_user_id UUID,
  p_trade_id UUID,
  p_consistency_score INTEGER,
  p_discipline_score INTEGER,
  p_profit NUMERIC
)
RETURNS JSONB AS $$
DECLARE
  trade_rec   RECORD;
  v_xp_amount INTEGER := 0;
  v_base_xp   INTEGER := 25;
  v_bonus_xp  INTEGER := 0;
  v_cap_cons  INTEGER := LEAST(100, GREATEST(0, COALESCE(p_consistency_score, 0)));
  v_cap_disc  INTEGER := LEAST(100, GREATEST(0, COALESCE(p_discipline_score, 0)));
BEGIN
  IF COALESCE(current_setting('role', true), '') NOT IN ('service_role', 'supabase_admin', 'postgres')
     AND auth.uid() IS DISTINCT FROM p_user_id THEN
    RAISE EXCEPTION 'Forbidden: Cannot award XP for another user';
  END IF;

  IF to_regclass('public.trades') IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'Trades table unavailable');
  END IF;

  SELECT id, user_id, profit, xp_awarded
  INTO trade_rec
  FROM public.trades
  WHERE id = p_trade_id AND user_id = p_user_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'Trade not found or unauthorized');
  END IF;

  IF trade_rec.xp_awarded = true THEN
    RETURN jsonb_build_object('success', false, 'error', 'XP already awarded for this trade');
  END IF;

  IF COALESCE(trade_rec.profit, 0) <= 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Trade is not profitable');
  END IF;

  IF v_cap_cons < 50 OR v_cap_disc < 40 THEN
    RETURN jsonb_build_object('success', false, 'error', 'Minimum discipline criteria not met');
  END IF;

  v_bonus_xp := LEAST(75, GREATEST(0, ((v_cap_cons - 50) * 3)));
  v_xp_amount := LEAST(100, v_base_xp + v_bonus_xp);

  UPDATE public.trades
  SET xp_awarded = true,
      xp_amount = v_xp_amount,
      xp_awarded_at = now()
  WHERE id = p_trade_id;

  UPDATE public.profiles
  SET xp_total = COALESCE(xp_total, 0) + v_xp_amount
  WHERE id = p_user_id;

  INSERT INTO public.user_xp_ledger (user_id, xp_amount, event_type, description, source_page)
  VALUES (
    p_user_id,
    v_xp_amount,
    'TRADE_XP',
    format('Profitable Disciplined Trade (consistency: %s%%, discipline: %s%%)', v_cap_cons, v_cap_disc),
    'dashboard'
  );

  RETURN jsonb_build_object(
    'success', true,
    'xp_awarded', v_xp_amount,
    'consistency_score', v_cap_cons,
    'discipline_score', v_cap_disc
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.award_referral_xp(p_referrer_id UUID, p_referred_id UUID)
RETURNS JSONB AS $$
DECLARE
  xp_reward INTEGER := 500;
BEGIN
  IF COALESCE(current_setting('role', true), '') NOT IN ('service_role', 'supabase_admin', 'postgres')
     AND auth.uid() IS DISTINCT FROM p_referred_id
     AND NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: Unauthorized referral activation';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.referrals
    WHERE referrer_id = p_referrer_id
      AND referred_id = p_referred_id
      AND status = 'pending'
  ) THEN
    RETURN jsonb_build_object('success', false, 'error', 'No pending referral found');
  END IF;

  UPDATE public.referrals
  SET status = 'completed',
      referrer_xp = xp_reward,
      referred_xp = xp_reward,
      completed_at = now()
  WHERE referrer_id = p_referrer_id AND referred_id = p_referred_id;

  UPDATE public.profiles SET xp_total = COALESCE(xp_total, 0) + xp_reward WHERE id = p_referrer_id;
  UPDATE public.profiles SET xp_total = COALESCE(xp_total, 0) + xp_reward WHERE id = p_referred_id;

  INSERT INTO public.user_xp_ledger (user_id, xp_amount, event_type, description, source_page)
  VALUES
    (p_referrer_id, xp_reward, 'REFERRAL', 'Referral reward: friend connected their account', 'referrals'),
    (p_referred_id, xp_reward, 'REFERRAL', 'Welcome bonus: joined via referral link', 'referrals');

  RETURN jsonb_build_object('success', true, 'xp_awarded', xp_reward);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DO $$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_proc p
    JOIN pg_namespace n ON n.oid = p.pronamespace
    WHERE n.nspname = 'public' AND p.proname = 'calculate_weekly_settlement'
  ) THEN
    EXECUTE $fn$
      CREATE OR REPLACE FUNCTION public.calculate_weekly_settlement(
          p_user_id UUID,
          p_mt5_account_number TEXT,
          p_period_start TIMESTAMPTZ,
          p_period_end TIMESTAMPTZ
      )
      RETURNS JSONB AS $body$
      DECLARE
          v_gross_profit DECIMAL(14,2) := 0.00;
          v_gross_loss DECIMAL(14,2) := 0.00;
          v_commissions DECIMAL(14,2) := 0.00;
          v_swaps DECIMAL(14,2) := 0.00;
          v_net_realised_profit DECIMAL(14,2) := 0.00;
          v_loss_carry_forward DECIMAL(14,2) := 0.00;
          v_eligible_profit DECIMAL(14,2) := 0.00;
          v_tradifive_share DECIMAL(14,2) := 0.00;
          v_customer_share DECIMAL(14,2) := 0.00;
          v_amount_payable DECIMAL(14,2) := 0.00;
          v_status TEXT := 'pending';
          v_settlement_number TEXT;
          v_week_label TEXT;
          v_deadline TIMESTAMPTZ;
      BEGIN
          IF COALESCE(current_setting('role', true), '') NOT IN ('service_role', 'supabase_admin', 'postgres')
             AND auth.uid() IS DISTINCT FROM p_user_id
             AND NOT public.is_settlement_admin() THEN
            RAISE EXCEPTION 'Forbidden: Unauthorized settlement calculation';
          END IF;

          SELECT COALESCE(loss_carry_forward, 0.00)
          INTO v_loss_carry_forward
          FROM public.settlement_accounts
          WHERE user_id = p_user_id AND mt5_account_number = p_mt5_account_number;

          SELECT
              COALESCE(SUM(CASE WHEN profit > 0 THEN profit ELSE 0 END), 0.00),
              COALESCE(SUM(CASE WHEN profit < 0 THEN ABS(profit) ELSE 0 END), 0.00),
              COALESCE(SUM(ABS(COALESCE(commission, 0.00))), 0.00),
              COALESCE(SUM(ABS(COALESCE(swap, 0.00))), 0.00)
          INTO
              v_gross_profit,
              v_gross_loss,
              v_commissions,
              v_swaps
          FROM public.trades
          WHERE user_id = p_user_id
            AND closed_at >= p_period_start
            AND closed_at <= p_period_end;

          v_net_realised_profit := v_gross_profit - v_gross_loss - v_commissions - v_swaps;

          IF v_net_realised_profit <= 0 OR v_net_realised_profit <= v_loss_carry_forward THEN
              v_eligible_profit := 0.00;
              v_tradifive_share := 0.00;
              v_customer_share := 0.00;
              v_amount_payable := 0.00;
              v_status := 'loss_week';
          ELSE
              v_eligible_profit := v_net_realised_profit - v_loss_carry_forward;
              v_tradifive_share := ROUND((v_eligible_profit * 0.50), 2);
              v_customer_share := ROUND((v_eligible_profit * 0.50), 2);
              v_amount_payable := v_tradifive_share;
              v_status := 'pending';
          END IF;

          v_week_label := 'Week ' || TO_CHAR(p_period_start, 'WW (Mon DD - ') || TO_CHAR(p_period_end, 'Mon DD, YYYY)');
          v_settlement_number := 'SETTLE-' || TO_CHAR(p_period_start, 'YYYY-') || 'W' || TO_CHAR(p_period_start, 'IW-') || SUBSTRING(p_mt5_account_number FROM GREATEST(1, LENGTH(p_mt5_account_number)-3) FOR 4);
          v_deadline := p_period_end + INTERVAL '3 days';

          RETURN jsonb_build_object(
              'settlement_number', v_settlement_number,
              'week_label', v_week_label,
              'gross_profit', v_gross_profit,
              'gross_loss', v_gross_loss,
              'commissions', v_commissions,
              'swaps', v_swaps,
              'net_realised_profit', v_net_realised_profit,
              'previous_loss_carried', v_loss_carry_forward,
              'eligible_profit', v_eligible_profit,
              'tradifive_share', v_tradifive_share,
              'customer_share', v_customer_share,
              'amount_payable', v_amount_payable,
              'status', v_status,
              'payment_deadline', v_deadline
          );
      END;
      $body$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
    $fn$;
    REVOKE ALL ON FUNCTION public.calculate_weekly_settlement(UUID, TEXT, TIMESTAMPTZ, TIMESTAMPTZ) FROM PUBLIC, anon;
    GRANT EXECUTE ON FUNCTION public.calculate_weekly_settlement(UUID, TEXT, TIMESTAMPTZ, TIMESTAMPTZ) TO authenticated, service_role;
  END IF;
END $$;

REVOKE ALL ON FUNCTION public.admin_delete_user(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_delete_user(UUID) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.admin_update_standing(UUID, TEXT, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_update_standing(UUID, TEXT, TEXT) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.admin_change_plan(UUID, TEXT) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_change_plan(UUID, TEXT) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.admin_reset_xp(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_reset_xp(UUID) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.admin_verify_account(UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.admin_verify_account(UUID) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.award_trade_xp(UUID, UUID, INTEGER, INTEGER, NUMERIC) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.award_trade_xp(UUID, UUID, INTEGER, INTEGER, NUMERIC) TO authenticated, service_role;
REVOKE ALL ON FUNCTION public.award_referral_xp(UUID, UUID) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.award_referral_xp(UUID, UUID) TO authenticated, service_role;

-- ── 12. Scoped Storage Policies for `avatars` Bucket ────────────────────────
DO $$
BEGIN
  DROP POLICY IF EXISTS "Public read avatars" ON storage.objects;
  DROP POLICY IF EXISTS "Users upload own avatars" ON storage.objects;
  DROP POLICY IF EXISTS "Users update own avatars" ON storage.objects;
  DROP POLICY IF EXISTS "Users delete own avatars" ON storage.objects;

  CREATE POLICY "Public read avatars"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'avatars');

  CREATE POLICY "Users upload own avatars"
    ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (
      bucket_id = 'avatars'
      AND (auth.uid()::text = (storage.foldername(name))[1] OR public.is_admin())
    );

  CREATE POLICY "Users update own avatars"
    ON storage.objects FOR UPDATE TO authenticated
    USING (
      bucket_id = 'avatars'
      AND (auth.uid()::text = (storage.foldername(name))[1] OR public.is_admin())
    )
    WITH CHECK (
      bucket_id = 'avatars'
      AND (auth.uid()::text = (storage.foldername(name))[1] OR public.is_admin())
    );

  CREATE POLICY "Users delete own avatars"
    ON storage.objects FOR DELETE TO authenticated
    USING (
      bucket_id = 'avatars'
      AND (auth.uid()::text = (storage.foldername(name))[1] OR public.is_admin())
    );
END $$;

-- ── 13. Scoped RLS Policies for `trades`, `mt5_accounts`, `indian_broker_accounts` ─
DO $$
BEGIN
  IF to_regclass('public.trades') IS NOT NULL THEN
    ALTER TABLE public.trades ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.trades FROM anon;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.trades TO authenticated;

    DROP POLICY IF EXISTS "Users read own trades" ON public.trades;
    DROP POLICY IF EXISTS "Users insert own trades" ON public.trades;
    DROP POLICY IF EXISTS "Users update own trades" ON public.trades;
    DROP POLICY IF EXISTS "Users delete own trades" ON public.trades;

    CREATE POLICY "Users read own trades"
      ON public.trades FOR SELECT TO authenticated
      USING (auth.uid()::text = user_id::text OR public.is_admin());

    CREATE POLICY "Users insert own trades"
      ON public.trades FOR INSERT TO authenticated
      WITH CHECK (auth.uid()::text = user_id::text OR public.is_admin());

    CREATE POLICY "Users update own trades"
      ON public.trades FOR UPDATE TO authenticated
      USING (auth.uid()::text = user_id::text OR public.is_admin())
      WITH CHECK (auth.uid()::text = user_id::text OR public.is_admin());

    CREATE POLICY "Users delete own trades"
      ON public.trades FOR DELETE TO authenticated
      USING (auth.uid()::text = user_id::text OR public.is_admin());
  END IF;

  IF to_regclass('public.mt5_accounts') IS NOT NULL THEN
    ALTER TABLE public.mt5_accounts ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.mt5_accounts FROM anon;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.mt5_accounts TO authenticated;

    DROP POLICY IF EXISTS "Users read own mt5_accounts" ON public.mt5_accounts;
    DROP POLICY IF EXISTS "Users insert own mt5_accounts" ON public.mt5_accounts;
    DROP POLICY IF EXISTS "Users update own mt5_accounts" ON public.mt5_accounts;
    DROP POLICY IF EXISTS "Users delete own mt5_accounts" ON public.mt5_accounts;

    CREATE POLICY "Users read own mt5_accounts"
      ON public.mt5_accounts FOR SELECT TO authenticated
      USING (auth.uid()::text = user_id::text OR public.is_admin());

    CREATE POLICY "Users insert own mt5_accounts"
      ON public.mt5_accounts FOR INSERT TO authenticated
      WITH CHECK (auth.uid()::text = user_id::text OR public.is_admin());

    CREATE POLICY "Users update own mt5_accounts"
      ON public.mt5_accounts FOR UPDATE TO authenticated
      USING (auth.uid()::text = user_id::text OR public.is_admin())
      WITH CHECK (auth.uid()::text = user_id::text OR public.is_admin());

    CREATE POLICY "Users delete own mt5_accounts"
      ON public.mt5_accounts FOR DELETE TO authenticated
      USING (auth.uid()::text = user_id::text OR public.is_admin());
  END IF;

  IF to_regclass('public.indian_broker_accounts') IS NOT NULL THEN
    ALTER TABLE public.indian_broker_accounts ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.indian_broker_accounts FROM anon;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.indian_broker_accounts TO authenticated;

    DROP POLICY IF EXISTS "Users read own indian_broker_accounts" ON public.indian_broker_accounts;
    DROP POLICY IF EXISTS "Users insert own indian_broker_accounts" ON public.indian_broker_accounts;
    DROP POLICY IF EXISTS "Users update own indian_broker_accounts" ON public.indian_broker_accounts;
    DROP POLICY IF EXISTS "Users delete own indian_broker_accounts" ON public.indian_broker_accounts;

    CREATE POLICY "Users read own indian_broker_accounts"
      ON public.indian_broker_accounts FOR SELECT TO authenticated
      USING (auth.uid()::text = user_id::text OR public.is_admin());

    CREATE POLICY "Users insert own indian_broker_accounts"
      ON public.indian_broker_accounts FOR INSERT TO authenticated
      WITH CHECK (auth.uid()::text = user_id::text OR public.is_admin());

    CREATE POLICY "Users update own indian_broker_accounts"
      ON public.indian_broker_accounts FOR UPDATE TO authenticated
      USING (auth.uid()::text = user_id::text OR public.is_admin())
      WITH CHECK (auth.uid()::text = user_id::text OR public.is_admin());

    CREATE POLICY "Users delete own indian_broker_accounts"
      ON public.indian_broker_accounts FOR DELETE TO authenticated
      USING (auth.uid()::text = user_id::text OR public.is_admin());
  END IF;
END $$;

-- ── 14. Scoped Storage & RLS Policies for Social Feed (`attachments`, `post-media`, `social_posts`, etc.) ─
DO $$
BEGIN
  DROP POLICY IF EXISTS "Public read feed media" ON storage.objects;
  DROP POLICY IF EXISTS "Users upload own feed media" ON storage.objects;
  DROP POLICY IF EXISTS "Users update own feed media" ON storage.objects;
  DROP POLICY IF EXISTS "Users delete own feed media" ON storage.objects;

  CREATE POLICY "Public read feed media"
    ON storage.objects FOR SELECT
    USING (bucket_id IN ('attachments', 'post-media'));

  CREATE POLICY "Users upload own feed media"
    ON storage.objects FOR INSERT TO authenticated
    WITH CHECK (
      bucket_id IN ('attachments', 'post-media')
      AND (auth.uid()::text = (storage.foldername(name))[1] OR public.is_admin())
    );

  CREATE POLICY "Users update own feed media"
    ON storage.objects FOR UPDATE TO authenticated
    USING (
      bucket_id IN ('attachments', 'post-media')
      AND (auth.uid()::text = (storage.foldername(name))[1] OR public.is_admin())
    )
    WITH CHECK (
      bucket_id IN ('attachments', 'post-media')
      AND (auth.uid()::text = (storage.foldername(name))[1] OR public.is_admin())
    );

  CREATE POLICY "Users delete own feed media"
    ON storage.objects FOR DELETE TO authenticated
    USING (
      bucket_id IN ('attachments', 'post-media')
      AND (auth.uid()::text = (storage.foldername(name))[1] OR public.is_admin())
    );

  IF to_regclass('public.social_posts') IS NOT NULL THEN
    ALTER TABLE public.social_posts ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.social_posts FROM anon;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.social_posts TO authenticated;

    DROP POLICY IF EXISTS "Authenticated read social_posts" ON public.social_posts;
    DROP POLICY IF EXISTS "Users insert own social_posts" ON public.social_posts;
    DROP POLICY IF EXISTS "Users update own social_posts" ON public.social_posts;
    DROP POLICY IF EXISTS "Users delete own social_posts" ON public.social_posts;

    CREATE POLICY "Authenticated read social_posts"
      ON public.social_posts FOR SELECT TO authenticated
      USING (true);

    CREATE POLICY "Users insert own social_posts"
      ON public.social_posts FOR INSERT TO authenticated
      WITH CHECK (auth.uid()::text = user_id::text OR public.is_admin());

    CREATE POLICY "Users update own social_posts"
      ON public.social_posts FOR UPDATE TO authenticated
      USING (auth.uid()::text = user_id::text OR public.is_admin())
      WITH CHECK (auth.uid()::text = user_id::text OR public.is_admin());

    CREATE POLICY "Users delete own social_posts"
      ON public.social_posts FOR DELETE TO authenticated
      USING (auth.uid()::text = user_id::text OR public.is_admin());
  END IF;

  IF to_regclass('public.social_post_likes') IS NOT NULL THEN
    ALTER TABLE public.social_post_likes ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.social_post_likes FROM anon;
    GRANT SELECT, INSERT, DELETE ON public.social_post_likes TO authenticated;

    DROP POLICY IF EXISTS "Authenticated read social_post_likes" ON public.social_post_likes;
    DROP POLICY IF EXISTS "Users manage own social_post_likes" ON public.social_post_likes;

    CREATE POLICY "Authenticated read social_post_likes"
      ON public.social_post_likes FOR SELECT TO authenticated USING (true);
    CREATE POLICY "Users manage own social_post_likes"
      ON public.social_post_likes FOR ALL TO authenticated
      USING (auth.uid()::text = user_id::text OR public.is_admin())
      WITH CHECK (auth.uid()::text = user_id::text OR public.is_admin());
  END IF;

  IF to_regclass('public.social_post_comments') IS NOT NULL THEN
    ALTER TABLE public.social_post_comments ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.social_post_comments FROM anon;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.social_post_comments TO authenticated;

    DROP POLICY IF EXISTS "Authenticated read social_post_comments" ON public.social_post_comments;
    DROP POLICY IF EXISTS "Users manage own social_post_comments" ON public.social_post_comments;

    CREATE POLICY "Authenticated read social_post_comments"
      ON public.social_post_comments FOR SELECT TO authenticated USING (true);
    CREATE POLICY "Users manage own social_post_comments"
      ON public.social_post_comments FOR ALL TO authenticated
      USING (auth.uid()::text = user_id::text OR public.is_admin())
      WITH CHECK (auth.uid()::text = user_id::text OR public.is_admin());
  END IF;

  IF to_regclass('public.social_post_bookmarks') IS NOT NULL THEN
    ALTER TABLE public.social_post_bookmarks ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.social_post_bookmarks FROM anon;
    GRANT SELECT, INSERT, DELETE ON public.social_post_bookmarks TO authenticated;

    DROP POLICY IF EXISTS "Users manage own social_post_bookmarks" ON public.social_post_bookmarks;
    CREATE POLICY "Users manage own social_post_bookmarks"
      ON public.social_post_bookmarks FOR ALL TO authenticated
      USING (auth.uid()::text = user_id::text OR public.is_admin())
      WITH CHECK (auth.uid()::text = user_id::text OR public.is_admin());
  END IF;

  IF to_regclass('public.social_follows') IS NOT NULL THEN
    ALTER TABLE public.social_follows ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.social_follows FROM anon;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.social_follows TO authenticated;

    DROP POLICY IF EXISTS "Authenticated read social_follows" ON public.social_follows;
    DROP POLICY IF EXISTS "Users manage own social_follows" ON public.social_follows;

    CREATE POLICY "Authenticated read social_follows"
      ON public.social_follows FOR SELECT TO authenticated USING (true);
    CREATE POLICY "Users manage own social_follows"
      ON public.social_follows FOR ALL TO authenticated
      USING (auth.uid()::text = follower_id::text OR auth.uid()::text = following_id::text OR public.is_admin())
      WITH CHECK (auth.uid()::text = follower_id::text OR public.is_admin());
  END IF;

  IF to_regclass('public.feed_watchlist') IS NOT NULL THEN
    ALTER TABLE public.feed_watchlist ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.feed_watchlist FROM anon;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.feed_watchlist TO authenticated;

    DROP POLICY IF EXISTS "Users manage own feed_watchlist" ON public.feed_watchlist;
    CREATE POLICY "Users manage own feed_watchlist"
      ON public.feed_watchlist FOR ALL TO authenticated
      USING (auth.uid()::text = user_id::text OR public.is_admin())
      WITH CHECK (auth.uid()::text = user_id::text OR public.is_admin());
  END IF;
END $$;

-- ── 15. Scoped RLS Policies for Channels, DMs, Follow Requests, Risk Guard, Journal & AI ─
DO $$
BEGIN
  IF to_regclass('public.channels') IS NOT NULL THEN
    ALTER TABLE public.channels ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.channels FROM anon;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.channels TO authenticated;

    DROP POLICY IF EXISTS "Authenticated read channels" ON public.channels;
    DROP POLICY IF EXISTS "Users create own channels" ON public.channels;
    DROP POLICY IF EXISTS "Users update own channels" ON public.channels;
    DROP POLICY IF EXISTS "Users delete own channels" ON public.channels;

    CREATE POLICY "Authenticated read channels"
      ON public.channels FOR SELECT TO authenticated USING (true);

    CREATE POLICY "Users create own channels"
      ON public.channels FOR INSERT TO authenticated
      WITH CHECK (auth.uid()::text = created_by::text OR public.is_admin());

    CREATE POLICY "Users update own channels"
      ON public.channels FOR UPDATE TO authenticated
      USING (auth.uid()::text = created_by::text OR public.is_admin())
      WITH CHECK (auth.uid()::text = created_by::text OR public.is_admin());

    CREATE POLICY "Users delete own channels"
      ON public.channels FOR DELETE TO authenticated
      USING (auth.uid()::text = created_by::text OR public.is_admin());
  END IF;

  IF to_regclass('public.channel_members') IS NOT NULL AND to_regclass('public.channels') IS NOT NULL THEN
    ALTER TABLE public.channel_members ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.channel_members FROM anon;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.channel_members TO authenticated;

    DROP POLICY IF EXISTS "Authenticated read channel_members" ON public.channel_members;
    DROP POLICY IF EXISTS "Users join or owners manage channel_members" ON public.channel_members;

    CREATE POLICY "Authenticated read channel_members"
      ON public.channel_members FOR SELECT TO authenticated USING (true);

    CREATE POLICY "Users join or owners manage channel_members"
      ON public.channel_members FOR ALL TO authenticated
      USING (
        auth.uid()::text = user_id::text
        OR public.is_admin()
        OR EXISTS (
          SELECT 1 FROM public.channels c
          WHERE c.id::text = channel_members.channel_id::text
            AND c.created_by::text = auth.uid()::text
        )
      )
      WITH CHECK (
        auth.uid()::text = user_id::text
        OR public.is_admin()
        OR EXISTS (
          SELECT 1 FROM public.channels c
          WHERE c.id::text = channel_members.channel_id::text
            AND c.created_by::text = auth.uid()::text
        )
      );
  END IF;

  IF to_regclass('public.channel_messages') IS NOT NULL THEN
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.channel_messages TO authenticated;
    DROP POLICY IF EXISTS "Users delete own channel_messages" ON public.channel_messages;
    CREATE POLICY "Users delete own channel_messages"
      ON public.channel_messages FOR DELETE TO authenticated
      USING (auth.uid()::text = user_id::text OR public.is_admin());
  END IF;

  IF to_regclass('public.dm_conversations') IS NOT NULL THEN
    ALTER TABLE public.dm_conversations ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.dm_conversations FROM anon;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.dm_conversations TO authenticated;

    DROP POLICY IF EXISTS "Participants manage dm_conversations" ON public.dm_conversations;
    CREATE POLICY "Participants manage dm_conversations"
      ON public.dm_conversations FOR ALL TO authenticated
      USING (
        auth.uid()::text = user1_id::text
        OR auth.uid()::text = user2_id::text
        OR public.is_admin()
      )
      WITH CHECK (
        auth.uid()::text = user1_id::text
        OR auth.uid()::text = user2_id::text
        OR public.is_admin()
      );
  END IF;

  IF to_regclass('public.direct_messages') IS NOT NULL THEN
    ALTER TABLE public.direct_messages ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.direct_messages FROM anon;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.direct_messages TO authenticated;

    DROP POLICY IF EXISTS "Participants manage direct_messages" ON public.direct_messages;
    CREATE POLICY "Participants manage direct_messages"
      ON public.direct_messages FOR ALL TO authenticated
      USING (
        auth.uid()::text = sender_id::text
        OR auth.uid()::text = receiver_id::text
        OR public.is_admin()
      )
      WITH CHECK (
        auth.uid()::text = sender_id::text
        OR public.is_admin()
      );
  END IF;

  IF to_regclass('public.social_follow_requests') IS NOT NULL THEN
    ALTER TABLE public.social_follow_requests ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.social_follow_requests FROM anon;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.social_follow_requests TO authenticated;

    DROP POLICY IF EXISTS "Users manage social_follow_requests" ON public.social_follow_requests;
    CREATE POLICY "Users manage social_follow_requests"
      ON public.social_follow_requests FOR ALL TO authenticated
      USING (
        auth.uid()::text = requester_id::text
        OR auth.uid()::text = target_id::text
        OR public.is_admin()
      )
      WITH CHECK (
        auth.uid()::text = requester_id::text
        OR public.is_admin()
      );
  END IF;

  IF to_regclass('public.social_post_reposts') IS NOT NULL THEN
    ALTER TABLE public.social_post_reposts ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.social_post_reposts FROM anon;
    GRANT SELECT, INSERT, DELETE ON public.social_post_reposts TO authenticated;

    DROP POLICY IF EXISTS "Authenticated read social_post_reposts" ON public.social_post_reposts;
    DROP POLICY IF EXISTS "Users manage own social_post_reposts" ON public.social_post_reposts;
    CREATE POLICY "Authenticated read social_post_reposts"
      ON public.social_post_reposts FOR SELECT TO authenticated USING (true);
    CREATE POLICY "Users manage own social_post_reposts"
      ON public.social_post_reposts FOR ALL TO authenticated
      USING (auth.uid()::text = user_id::text OR public.is_admin())
      WITH CHECK (auth.uid()::text = user_id::text OR public.is_admin());
  END IF;

  IF to_regclass('public.notifications') IS NOT NULL THEN
    ALTER TABLE public.notifications ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.notifications FROM anon;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.notifications TO authenticated;

    DROP POLICY IF EXISTS "Users read and update own notifications" ON public.notifications;
    DROP POLICY IF EXISTS "Authenticated insert notifications" ON public.notifications;
    CREATE POLICY "Users read and update own notifications"
      ON public.notifications FOR SELECT TO authenticated
      USING (auth.uid()::text = user_id::text OR public.is_admin());
    CREATE POLICY "Users update own notifications"
      ON public.notifications FOR UPDATE TO authenticated
      USING (auth.uid()::text = user_id::text OR public.is_admin());
    CREATE POLICY "Users delete own notifications"
      ON public.notifications FOR DELETE TO authenticated
      USING (auth.uid()::text = user_id::text OR public.is_admin());
    CREATE POLICY "Authenticated insert notifications"
      ON public.notifications FOR INSERT TO authenticated
      WITH CHECK (true);
  END IF;

  IF to_regclass('public.user_risk_configs') IS NOT NULL THEN
    ALTER TABLE public.user_risk_configs ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.user_risk_configs FROM anon;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.user_risk_configs TO authenticated;

    DROP POLICY IF EXISTS "Users manage own user_risk_configs" ON public.user_risk_configs;
    CREATE POLICY "Users manage own user_risk_configs"
      ON public.user_risk_configs FOR ALL TO authenticated
      USING (auth.uid()::text = user_id::text OR public.is_admin())
      WITH CHECK (auth.uid()::text = user_id::text OR public.is_admin());
  END IF;

  IF to_regclass('public.risk_breach_logs') IS NOT NULL THEN
    ALTER TABLE public.risk_breach_logs ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.risk_breach_logs FROM anon;
    GRANT SELECT, INSERT, UPDATE ON public.risk_breach_logs TO authenticated;

    DROP POLICY IF EXISTS "Users manage own risk_breach_logs" ON public.risk_breach_logs;
    CREATE POLICY "Users manage own risk_breach_logs"
      ON public.risk_breach_logs FOR ALL TO authenticated
      USING (auth.uid()::text = user_id::text OR public.is_admin())
      WITH CHECK (auth.uid()::text = user_id::text OR public.is_admin());
  END IF;

  IF to_regclass('public.journal_entries') IS NOT NULL THEN
    ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.journal_entries FROM anon;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.journal_entries TO authenticated;

    DROP POLICY IF EXISTS "Users manage own journal_entries" ON public.journal_entries;
    CREATE POLICY "Users manage own journal_entries"
      ON public.journal_entries FOR ALL TO authenticated
      USING (auth.uid()::text = user_id::text OR public.is_admin())
      WITH CHECK (auth.uid()::text = user_id::text OR public.is_admin());
  END IF;

  IF to_regclass('public.journal_trades') IS NOT NULL THEN
    ALTER TABLE public.journal_trades ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.journal_trades FROM anon;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.journal_trades TO authenticated;

    DROP POLICY IF EXISTS "Users manage own journal_trades" ON public.journal_trades;
    CREATE POLICY "Users manage own journal_trades"
      ON public.journal_trades FOR ALL TO authenticated
      USING (auth.uid()::text = user_id::text OR public.is_admin())
      WITH CHECK (auth.uid()::text = user_id::text OR public.is_admin());
  END IF;

  IF to_regclass('public.ai_coach_sessions') IS NOT NULL THEN
    ALTER TABLE public.ai_coach_sessions ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.ai_coach_sessions FROM anon;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_coach_sessions TO authenticated;

    DROP POLICY IF EXISTS "Users manage own ai_coach_sessions" ON public.ai_coach_sessions;
    CREATE POLICY "Users manage own ai_coach_sessions"
      ON public.ai_coach_sessions FOR ALL TO authenticated
      USING (auth.uid()::text = user_id::text OR public.is_admin())
      WITH CHECK (auth.uid()::text = user_id::text OR public.is_admin());
  END IF;

  IF to_regclass('public.ai_coach_messages') IS NOT NULL THEN
    ALTER TABLE public.ai_coach_messages ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.ai_coach_messages FROM anon;
    GRANT SELECT, INSERT, UPDATE, DELETE ON public.ai_coach_messages TO authenticated;

    DROP POLICY IF EXISTS "Users manage own ai_coach_messages" ON public.ai_coach_messages;
    CREATE POLICY "Users manage own ai_coach_messages"
      ON public.ai_coach_messages FOR ALL TO authenticated
      USING (auth.uid()::text = user_id::text OR public.is_admin())
      WITH CHECK (auth.uid()::text = user_id::text OR public.is_admin());
  END IF;

  IF to_regclass('public.economic_calendar') IS NOT NULL THEN
    ALTER TABLE public.economic_calendar ENABLE ROW LEVEL SECURITY;
    GRANT SELECT ON public.economic_calendar TO authenticated;
    DROP POLICY IF EXISTS "Authenticated read economic_calendar" ON public.economic_calendar;
    CREATE POLICY "Authenticated read economic_calendar"
      ON public.economic_calendar FOR SELECT TO authenticated USING (true);
  END IF;

  IF to_regclass('public.competitions') IS NOT NULL THEN
    ALTER TABLE public.competitions ENABLE ROW LEVEL SECURITY;
    GRANT SELECT ON public.competitions TO authenticated;
    DROP POLICY IF EXISTS "Authenticated read competitions" ON public.competitions;
    CREATE POLICY "Authenticated read competitions"
      ON public.competitions FOR SELECT TO authenticated USING (true);
  END IF;

  IF to_regclass('public.competition_entries') IS NOT NULL THEN
    ALTER TABLE public.competition_entries ENABLE ROW LEVEL SECURITY;
    REVOKE ALL ON public.competition_entries FROM anon;
    GRANT SELECT, INSERT, UPDATE ON public.competition_entries TO authenticated;
    DROP POLICY IF EXISTS "Authenticated read competition_entries" ON public.competition_entries;
    DROP POLICY IF EXISTS "Users manage own competition_entries" ON public.competition_entries;
    CREATE POLICY "Authenticated read competition_entries"
      ON public.competition_entries FOR SELECT TO authenticated USING (true);
    CREATE POLICY "Users manage own competition_entries"
      ON public.competition_entries FOR ALL TO authenticated
      USING (auth.uid()::text = user_id::text OR public.is_admin())
      WITH CHECK (auth.uid()::text = user_id::text OR public.is_admin());
  END IF;

  IF to_regclass('public.marketplace_items') IS NOT NULL THEN
    ALTER TABLE public.marketplace_items ENABLE ROW LEVEL SECURITY;
    GRANT SELECT ON public.marketplace_items TO authenticated;
    DROP POLICY IF EXISTS "Authenticated read marketplace_items" ON public.marketplace_items;
    CREATE POLICY "Authenticated read marketplace_items"
      ON public.marketplace_items FOR SELECT TO authenticated USING (true);
  END IF;
END $$;

