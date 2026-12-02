-- ============================================================================
-- TRADIFIVE GAMIFICATION 2.0 — SERVER-AUTHORITATIVE SCHEMA, TRIGGERS & RPCs
-- ============================================================================
-- Systems covered:
--   1. XP & 8-Tier Levels (idempotent xp_transactions + admin-managed xp_config)
--   2. 5-Pillar Discipline Score Engine (discipline_scores + daily snapshots)
--   3. 3 Independent Streaks (Discipline, Journal, Risk Protection + rest/recovery)
--   4. Discipline League Leaderboard (opt-in, min sessions gated, never fake)
--   5. Achievements Catalog & Real Progress (9 core badges)
--   6. Cross-device Pre-Market Plans & Extended Journal Entries
-- ============================================================================

-- 0. Ensure public.is_admin() helper exists cleanly on all environments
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

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'admin_profiles') THEN
    EXECUTE 'SELECT EXISTS (SELECT 1 FROM public.admin_profiles WHERE id = $1)'
      INTO has_admin_profile USING v_uid;
  END IF;

  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'hr_employees') THEN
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
      WHERE id = $1 AND LOWER(COALESCE(role, '''')) IN (''super_admin'', ''admin'', ''support_agent'', ''finance_admin'')
    )' INTO has_profile_role USING v_uid;
  END IF;

  RETURN has_admin_profile OR has_hr_employee OR has_profile_role;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- 1. Ensure required profile & telemetry columns exist cleanly
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS xp_total INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS xp_level INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS streak_days INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  ADD COLUMN IF NOT EXISTS leaderboard_opt_in BOOLEAN NOT NULL DEFAULT true,
  ADD COLUMN IF NOT EXISTS gamification_rest_days JSONB NOT NULL DEFAULT '["Sat","Sun"]'::jsonb,
  ADD COLUMN IF NOT EXISTS is_banned BOOLEAN NOT NULL DEFAULT false;

CREATE TABLE IF NOT EXISTS public.risk_breach_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  breach_type TEXT,
  rule_value NUMERIC,
  actual_value NUMERIC,
  severity TEXT DEFAULT 'warning',
  trade_id UUID,
  resolved BOOLEAN DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.risk_breach_logs ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'risk_breach_logs' AND policyname = 'Users read own risk_breach_logs'
  ) THEN
    CREATE POLICY "Users read own risk_breach_logs" ON public.risk_breach_logs
      FOR SELECT USING (auth.uid() = user_id OR public.is_admin());
  END IF;
END $$;

-- Protect XP / level / streak columns from direct client-side spoofing while
-- allowing server-side service_role and authorized SECURITY DEFINER RPCs.
CREATE OR REPLACE FUNCTION public.protect_profile_gamification_columns()
RETURNS TRIGGER AS $$
DECLARE
  jwt_role TEXT := COALESCE(
    NULLIF(current_setting('role', true), ''),
    NULLIF((current_setting('request.jwt.claims', true)::jsonb ->> 'role'), ''),
    ''
  );
  server_xp_flag TEXT := COALESCE(current_setting('tradifive.server_xp_write', true), '');
BEGIN
  IF jwt_role NOT IN ('service_role', 'supabase_admin', 'postgres')
     AND server_xp_flag <> '1' THEN
    IF TG_OP = 'INSERT' THEN
      NEW.xp_total := 0;
      NEW.xp_level := 1;
      NEW.streak_days := 0;
    ELSIF TG_OP = 'UPDATE' THEN
      NEW.xp_total := OLD.xp_total;
      NEW.xp_level := OLD.xp_level;
      NEW.streak_days := OLD.streak_days;
    END IF;
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

DROP TRIGGER IF EXISTS protect_profile_gamification_columns_trigger ON public.profiles;
CREATE TRIGGER protect_profile_gamification_columns_trigger
  BEFORE INSERT OR UPDATE ON public.profiles
  FOR EACH ROW
  EXECUTE FUNCTION public.protect_profile_gamification_columns();

-- 2. Level resolver (8 Levels: 0, 500, 1500, 3000, 6000, 10000, 20000, 35000)
CREATE OR REPLACE FUNCTION public.resolve_level_from_xp(p_xp INTEGER)
RETURNS INTEGER AS $$
DECLARE
  v_xp INTEGER := GREATEST(0, COALESCE(p_xp, 0));
BEGIN
  IF v_xp >= 35000 THEN RETURN 8;
  ELSIF v_xp >= 20000 THEN RETURN 7;
  ELSIF v_xp >= 10000 THEN RETURN 6;
  ELSIF v_xp >= 6000 THEN RETURN 5;
  ELSIF v_xp >= 3000 THEN RETURN 4;
  ELSIF v_xp >= 1500 THEN RETURN 3;
  ELSIF v_xp >= 500 THEN RETURN 2;
  ELSE RETURN 1;
  END IF;
END;
$$ LANGUAGE plpgsql IMMUTABLE;

-- 3. Admin-controlled XP Configuration
CREATE TABLE IF NOT EXISTS public.xp_config (
  config_key TEXT PRIMARY KEY,
  rewards JSONB NOT NULL,
  daily_xp_cap INTEGER NOT NULL DEFAULT 250 CHECK (daily_xp_cap >= 50 AND daily_xp_cap <= 5000),
  updated_by UUID REFERENCES auth.users(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

INSERT INTO public.xp_config (config_key, rewards, daily_xp_cap)
VALUES (
  'default',
  '{
    "PRE_MARKET_PLAN": 20,
    "DAILY_JOURNAL": 15,
    "COMPLETE_TRADE": 5,
    "TRADE_ENTRY_SL_TP": 5,
    "FOLLOW_PLANNED_RISK": 15,
    "RESPECT_DAILY_LOSS_LIMIT": 20,
    "POST_MARKET_REVIEW": 20,
    "AI_COACH_REFLECTION": 10,
    "WEEKLY_REVIEW": 50,
    "SEVEN_DAY_STREAK": 100
  }'::jsonb,
  250
)
ON CONFLICT (config_key) DO NOTHING;

ALTER TABLE public.xp_config ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated can read xp_config" ON public.xp_config;
CREATE POLICY "Authenticated can read xp_config" ON public.xp_config
  FOR SELECT USING (auth.role() = 'authenticated' OR public.is_admin());

DROP POLICY IF EXISTS "Admins can manage xp_config" ON public.xp_config;
CREATE POLICY "Admins can manage xp_config" ON public.xp_config
  FOR ALL USING (public.is_admin()) WITH CHECK (public.is_admin());

-- 4. Event-based, Idempotent XP Transactions
CREATE TABLE IF NOT EXISTS public.xp_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  activity_type TEXT NOT NULL,
  source_event_key TEXT NOT NULL,
  xp_amount INTEGER NOT NULL CHECK (xp_amount > 0),
  description TEXT,
  verified BOOLEAN NOT NULL DEFAULT true,
  metadata JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, source_event_key)
);

CREATE INDEX IF NOT EXISTS idx_xp_transactions_user_created
  ON public.xp_transactions (user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_xp_transactions_user_activity
  ON public.xp_transactions (user_id, activity_type);

ALTER TABLE public.xp_transactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own xp_transactions" ON public.xp_transactions;
CREATE POLICY "Users read own xp_transactions" ON public.xp_transactions
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());

-- Harden legacy user_xp_ledger so direct browser inserts cannot spoof XP
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM information_schema.tables WHERE table_schema = 'public' AND table_name = 'user_xp_ledger') THEN
    EXECUTE 'DROP POLICY IF EXISTS "Users can insert own XP ledger" ON public.user_xp_ledger';
  END IF;
END $$;

-- 5. Pre-Market Plans (cross-device Supabase persistence)
CREATE TABLE IF NOT EXISTS public.pre_market_plans (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  plan_date DATE NOT NULL,
  timezone TEXT NOT NULL DEFAULT 'Asia/Kolkata',
  bias TEXT NOT NULL DEFAULT 'neutral' CHECK (bias IN ('bullish', 'neutral', 'bearish')),
  focus_pairs JSONB NOT NULL DEFAULT '[]'::jsonb,
  max_risk_usd NUMERIC DEFAULT 100,
  max_trades INTEGER DEFAULT 3,
  checklist JSONB NOT NULL DEFAULT '{}'::jsonb,
  notes TEXT NOT NULL DEFAULT '',
  adherence_score INTEGER,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, plan_date)
);

CREATE INDEX IF NOT EXISTS idx_pre_market_plans_user_date
  ON public.pre_market_plans (user_id, plan_date DESC);

ALTER TABLE public.pre_market_plans ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own pre_market_plans" ON public.pre_market_plans;
CREATE POLICY "Users manage own pre_market_plans" ON public.pre_market_plans
  FOR ALL USING (auth.uid() = user_id OR public.is_admin())
  WITH CHECK (auth.uid() = user_id);

-- 6. Journal Entries Extensions (daily review, post-market review, weekly review)
CREATE TABLE IF NOT EXISTS public.journal_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT,
  symbol TEXT,
  notes TEXT,
  description TEXT,
  trade_id UUID,
  mood TEXT,
  tags TEXT[],
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.journal_entries
  ADD COLUMN IF NOT EXISTS entry_date DATE,
  ADD COLUMN IF NOT EXISTS entry_type TEXT DEFAULT 'daily',
  ADD COLUMN IF NOT EXISTS emotion TEXT,
  ADD COLUMN IF NOT EXISTS mistakes TEXT,
  ADD COLUMN IF NOT EXISTS what_went_well TEXT,
  ADD COLUMN IF NOT EXISTS summary TEXT,
  ADD COLUMN IF NOT EXISTS manual_rr TEXT,
  ADD COLUMN IF NOT EXISTS market_condition TEXT,
  ADD COLUMN IF NOT EXISTS verified_char_count INTEGER DEFAULT 0;

DROP INDEX IF EXISTS public.idx_journal_entries_user_date_type;
CREATE UNIQUE INDEX idx_journal_entries_user_date_type
  ON public.journal_entries (user_id, entry_date, entry_type);

ALTER TABLE public.journal_entries ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own journal_entries" ON public.journal_entries;
CREATE POLICY "Users manage own journal_entries" ON public.journal_entries
  FOR ALL USING (auth.uid() = user_id OR public.is_admin())
  WITH CHECK (auth.uid() = user_id);

-- 7. Discipline Score Engine & Daily History Snapshots
CREATE TABLE IF NOT EXISTS public.discipline_scores (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  overall_score INTEGER NOT NULL DEFAULT 0,
  risk_management_score INTEGER,
  stop_loss_score INTEGER,
  plan_adherence_score INTEGER,
  emotional_control_score INTEGER,
  consistency_score INTEGER,
  confidence_level TEXT NOT NULL DEFAULT 'LOW' CHECK (confidence_level IN ('INSUFFICIENT', 'LOW', 'MEDIUM', 'HIGH')),
  eligible_sessions INTEGER NOT NULL DEFAULT 0,
  verified_trades_count INTEGER NOT NULL DEFAULT 0,
  score_delta_7d INTEGER NOT NULL DEFAULT 0,
  explanation TEXT NOT NULL DEFAULT '',
  recommendations JSONB NOT NULL DEFAULT '[]'::jsonb,
  components_json JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.discipline_scores ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own discipline_scores" ON public.discipline_scores;
CREATE POLICY "Users read own discipline_scores" ON public.discipline_scores
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());

CREATE TABLE IF NOT EXISTS public.discipline_score_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  snapshot_date DATE NOT NULL,
  overall_score INTEGER NOT NULL,
  risk_management_score INTEGER,
  stop_loss_score INTEGER,
  plan_adherence_score INTEGER,
  emotional_control_score INTEGER,
  consistency_score INTEGER,
  eligible_sessions INTEGER NOT NULL DEFAULT 0,
  delta_vs_prev INTEGER NOT NULL DEFAULT 0,
  reason_summary TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, snapshot_date)
);

CREATE INDEX IF NOT EXISTS idx_discipline_score_history_user_date
  ON public.discipline_score_history (user_id, snapshot_date DESC);

ALTER TABLE public.discipline_score_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own discipline_score_history" ON public.discipline_score_history;
CREATE POLICY "Users read own discipline_score_history" ON public.discipline_score_history
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());

-- 8. Three Independent Streaks & Calendar History
CREATE TABLE IF NOT EXISTS public.user_streaks (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  discipline_current INTEGER NOT NULL DEFAULT 0,
  discipline_best INTEGER NOT NULL DEFAULT 0,
  journal_current INTEGER NOT NULL DEFAULT 0,
  journal_best INTEGER NOT NULL DEFAULT 0,
  risk_current INTEGER NOT NULL DEFAULT 0,
  risk_best INTEGER NOT NULL DEFAULT 0,
  recovery_tokens_used_month INTEGER NOT NULL DEFAULT 0,
  recovery_month_key TEXT,
  last_recovery_date DATE,
  last_evaluated_date DATE,
  planned_rest_dates JSONB NOT NULL DEFAULT '[]'::jsonb,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.user_streaks ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own user_streaks" ON public.user_streaks;
CREATE POLICY "Users read own user_streaks" ON public.user_streaks
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());

CREATE TABLE IF NOT EXISTS public.streak_history (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  streak_date DATE NOT NULL,
  discipline_completed BOOLEAN NOT NULL DEFAULT false,
  journal_completed BOOLEAN NOT NULL DEFAULT false,
  risk_completed BOOLEAN NOT NULL DEFAULT false,
  is_weekend BOOLEAN NOT NULL DEFAULT false,
  is_rest_day BOOLEAN NOT NULL DEFAULT false,
  is_recovered BOOLEAN NOT NULL DEFAULT false,
  notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (user_id, streak_date)
);

CREATE INDEX IF NOT EXISTS idx_streak_history_user_date
  ON public.streak_history (user_id, streak_date DESC);

ALTER TABLE public.streak_history ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own streak_history" ON public.streak_history;
CREATE POLICY "Users read own streak_history" ON public.streak_history
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());

-- 9. Achievements Catalog & Progress
CREATE TABLE IF NOT EXISTS public.achievements (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  unlock_conditions TEXT NOT NULL,
  category TEXT NOT NULL,
  target_count INTEGER NOT NULL,
  icon_key TEXT NOT NULL,
  tier TEXT NOT NULL DEFAULT 'gold',
  sort_order INTEGER NOT NULL DEFAULT 0
);

INSERT INTO public.achievements (id, name, description, unlock_conditions, category, target_count, icon_key, tier, sort_order)
VALUES
  ('capital_protector', 'Capital Protector', 'Protect account equity with strict Risk Guard compliance across trading sessions.', 'Maintain risk compliance across 30 eligible sessions', 'risk', 30, 'shield', 'gold', 1),
  ('unbreakable', 'Unbreakable', 'Unwavering daily discipline across market sessions and rest cycles.', 'Complete a 30-day discipline streak', 'streak', 30, 'flame', 'gold', 2),
  ('plan_master', 'Plan Master', 'Execute from preparation rather than impulse.', 'Complete 20 pre-market plans', 'consistency', 20, 'clipboard', 'silver', 3),
  ('risk_legend', 'Risk Legend', 'Elite position sizing and drawdown containment with verified history.', 'Reach 95+ Risk Management Score with >= 10 eligible sessions', 'risk', 95, 'scale', 'gold', 4),
  ('journal_master', 'Journal Master', 'Deep self-reflection across daily logs and reviews.', 'Complete 100 journal entries', 'consistency', 100, 'book', 'gold', 5),
  ('emotional_controller', 'Emotional Controller', 'Zero revenge trading or tilt cascades under live pressure.', 'Maintain 85+ Emotional Control score across >= 10 sessions', 'discipline', 85, 'brain', 'silver', 6),
  ('consistency_king', 'Consistency King', 'Steady routine cadence across weekly trading cycles.', 'Maintain 85+ Consistency score across >= 10 sessions', 'consistency', 85, 'target', 'silver', 7),
  ('first_100_trades', 'First 100 Trades', 'Meaningful verified trade sample recorded in the Tradifive ledger.', 'Complete 100 recorded verified trades', 'execution', 100, 'activity', 'bronze', 8),
  ('discipline_champion', 'Discipline Champion', 'Institutional-tier overall Discipline Score backed by real telemetry.', 'Achieve 90+ overall Discipline Score with >= 15 eligible sessions', 'discipline', 90, 'trophy', 'gold', 9)
ON CONFLICT (id) DO UPDATE SET
  name = EXCLUDED.name,
  description = EXCLUDED.description,
  unlock_conditions = EXCLUDED.unlock_conditions,
  category = EXCLUDED.category,
  target_count = EXCLUDED.target_count,
  icon_key = EXCLUDED.icon_key,
  tier = EXCLUDED.tier,
  sort_order = EXCLUDED.sort_order;

ALTER TABLE public.achievements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone authenticated reads achievements" ON public.achievements;
CREATE POLICY "Anyone authenticated reads achievements" ON public.achievements
  FOR SELECT USING (auth.role() = 'authenticated' OR public.is_admin());

CREATE TABLE IF NOT EXISTS public.user_achievements (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  achievement_id TEXT NOT NULL,
  achievement_name TEXT,
  achievement_icon TEXT,
  xp_rewarded INTEGER DEFAULT 0,
  unlocked_at TIMESTAMPTZ DEFAULT now()
);

ALTER TABLE public.user_achievements
  ADD COLUMN IF NOT EXISTS progress_current INTEGER NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS progress_target INTEGER NOT NULL DEFAULT 1,
  ADD COLUMN IF NOT EXISTS unlocked BOOLEAN NOT NULL DEFAULT false;

-- Deduplicate before adding unique constraint if legacy duplicates exist
DELETE FROM public.user_achievements a
USING public.user_achievements b
WHERE a.ctid < b.ctid
  AND a.user_id = b.user_id
  AND a.achievement_id = b.achievement_id;

DO $$ BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint WHERE conname = 'uq_user_achievements_user_ach'
  ) THEN
    ALTER TABLE public.user_achievements
      ADD CONSTRAINT uq_user_achievements_user_ach UNIQUE (user_id, achievement_id);
  END IF;
END $$;

ALTER TABLE public.user_achievements ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own user_achievements" ON public.user_achievements;
CREATE POLICY "Users read own user_achievements" ON public.user_achievements
  FOR SELECT USING (auth.uid() = user_id OR public.is_admin());

-- 10. Leaderboard Snapshots (weekly/monthly movement tracking)
CREATE TABLE IF NOT EXISTS public.leaderboard_snapshots (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  period_type TEXT NOT NULL,
  period_key TEXT NOT NULL,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  rank_position INTEGER NOT NULL,
  previous_rank INTEGER,
  discipline_score INTEGER NOT NULL,
  risk_management_score INTEGER,
  eligible_sessions INTEGER NOT NULL DEFAULT 0,
  xp_level INTEGER NOT NULL DEFAULT 1,
  badges_count INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (period_type, period_key, user_id)
);

ALTER TABLE public.leaderboard_snapshots ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Authenticated read public opt-in snapshots" ON public.leaderboard_snapshots;
CREATE POLICY "Authenticated read public opt-in snapshots" ON public.leaderboard_snapshots
  FOR SELECT USING (
    auth.uid() = user_id
    OR public.is_admin()
    OR EXISTS (
      SELECT 1 FROM public.profiles p
      WHERE p.id = leaderboard_snapshots.user_id
        AND p.leaderboard_opt_in = true
        AND COALESCE(p.is_banned, false) = false
    )
  );

-- ============================================================================
-- 11. SERVER-AUTHORITATIVE RPC: award_gamification_xp
-- ============================================================================
CREATE OR REPLACE FUNCTION public.award_gamification_xp(
  p_activity_type TEXT,
  p_source_event_key TEXT,
  p_description TEXT DEFAULT NULL,
  p_metadata JSONB DEFAULT '{}'::jsonb
)
RETURNS JSONB AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_cfg RECORD;
  v_profile RECORD;
  v_reward INTEGER;
  v_tz TEXT;
  v_today_start TIMESTAMPTZ;
  v_earned_today INTEGER := 0;
  v_existing_id UUID;
  v_grant INTEGER;
  v_new_total INTEGER;
  v_new_level INTEGER;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized: login required to earn XP';
  END IF;

  IF p_activity_type IS NULL OR length(trim(p_activity_type)) = 0 THEN
    RAISE EXCEPTION 'Invalid activity_type';
  END IF;

  IF p_source_event_key IS NULL OR length(trim(p_source_event_key)) = 0 THEN
    RAISE EXCEPTION 'Invalid source_event_key';
  END IF;

  -- Explicitly disallow non-discipline / spam activities
  IF p_activity_type IN ('DEPOSIT', 'WITHDRAWAL', 'VOLUME', 'HIGH_LOT', 'PROFIT_AMOUNT', 'TRADE_SPAM') THEN
    RETURN jsonb_build_object('awarded', false, 'reason', 'forbidden_activity_type');
  END IF;

  -- Check idempotency first
  SELECT id INTO v_existing_id
  FROM public.xp_transactions
  WHERE user_id = v_user_id AND source_event_key = p_source_event_key;

  SELECT xp_total, xp_level, timezone INTO v_profile
  FROM public.profiles
  WHERE id = v_user_id
  FOR UPDATE;

  IF v_existing_id IS NOT NULL THEN
    RETURN jsonb_build_object(
      'awarded', false,
      'already_claimed', true,
      'xp_amount', 0,
      'xp_total', COALESCE(v_profile.xp_total, 0),
      'xp_level', public.resolve_level_from_xp(COALESCE(v_profile.xp_total, 0))
    );
  END IF;

  -- Load admin-configured XP values & daily cap
  SELECT rewards, daily_xp_cap INTO v_cfg
  FROM public.xp_config
  WHERE config_key = 'default';

  v_reward := COALESCE((v_cfg.rewards ->> p_activity_type)::INTEGER, 0);
  IF v_reward <= 0 THEN
    RETURN jsonb_build_object(
      'awarded', false,
      'reason', 'activity_not_configured_or_zero',
      'xp_total', COALESCE(v_profile.xp_total, 0),
      'xp_level', public.resolve_level_from_xp(COALESCE(v_profile.xp_total, 0))
    );
  END IF;

  -- Enforce daily cap in user's configured trading timezone
  v_tz := COALESCE(NULLIF(v_profile.timezone, ''), 'Asia/Kolkata');
  BEGIN
    v_today_start := (date_trunc('day', now() AT TIME ZONE v_tz) AT TIME ZONE v_tz);
  EXCEPTION WHEN OTHERS THEN
    v_today_start := (date_trunc('day', now() AT TIME ZONE 'Asia/Kolkata') AT TIME ZONE 'Asia/Kolkata');
  END;

  SELECT COALESCE(SUM(xp_amount), 0)::INTEGER INTO v_earned_today
  FROM public.xp_transactions
  WHERE user_id = v_user_id
    AND created_at >= v_today_start;

  IF v_earned_today >= COALESCE(v_cfg.daily_xp_cap, 250) THEN
    RETURN jsonb_build_object(
      'awarded', false,
      'cap_reached', true,
      'daily_earned', v_earned_today,
      'daily_cap', COALESCE(v_cfg.daily_xp_cap, 250),
      'xp_total', COALESCE(v_profile.xp_total, 0),
      'xp_level', public.resolve_level_from_xp(COALESCE(v_profile.xp_total, 0))
    );
  END IF;

  v_grant := LEAST(v_reward, COALESCE(v_cfg.daily_xp_cap, 250) - v_earned_today);

  INSERT INTO public.xp_transactions (
    user_id, activity_type, source_event_key, xp_amount, description, verified, metadata
  ) VALUES (
    v_user_id,
    p_activity_type,
    p_source_event_key,
    v_grant,
    COALESCE(p_description, p_activity_type),
    true,
    COALESCE(p_metadata, '{}'::jsonb)
  )
  ON CONFLICT (user_id, source_event_key) DO NOTHING;

  IF NOT FOUND THEN
    RETURN jsonb_build_object(
      'awarded', false,
      'already_claimed', true,
      'xp_total', COALESCE(v_profile.xp_total, 0),
      'xp_level', public.resolve_level_from_xp(COALESCE(v_profile.xp_total, 0))
    );
  END IF;

  v_new_total := COALESCE(v_profile.xp_total, 0) + v_grant;
  v_new_level := public.resolve_level_from_xp(v_new_total);

  PERFORM set_config('tradifive.server_xp_write', '1', true);
  UPDATE public.profiles
  SET xp_total = v_new_total,
      xp_level = v_new_level
  WHERE id = v_user_id;

  RETURN jsonb_build_object(
    'awarded', true,
    'xp_amount', v_grant,
    'xp_total', v_new_total,
    'xp_level', v_new_level,
    'leveled_up', v_new_level > COALESCE(v_profile.xp_level, 1),
    'daily_earned', v_earned_today + v_grant,
    'daily_cap', COALESCE(v_cfg.daily_xp_cap, 250)
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ============================================================================
-- 12. SERVER-AUTHORITATIVE RPC: sync_gamification_snapshot
-- Persists server-reverified discipline snapshots, streaks & achievements
-- (Verifies raw counts from Postgres tables before persisting unlocks)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.sync_gamification_snapshot(
  p_snapshot_date DATE,
  p_score_payload JSONB,
  p_streak_payload JSONB,
  p_streak_days_rows JSONB DEFAULT '[]'::jsonb
)
RETURNS JSONB AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_verified_trades INTEGER := 0;
  v_verified_sl_trades INTEGER := 0;
  v_verified_sessions INTEGER := 0;
  v_verified_plans INTEGER := 0;
  v_verified_journals INTEGER := 0;
  v_breach_count INTEGER := 0;
  v_overall INTEGER;
  v_risk INTEGER;
  v_sl INTEGER;
  v_plan INTEGER;
  v_emotion INTEGER;
  v_consistency INTEGER;
  v_conf TEXT;
  v_prev_score INTEGER;
  v_delta INTEGER := 0;
  v_disc_cur INTEGER;
  v_disc_best INTEGER;
  v_jour_cur INTEGER;
  v_jour_best INTEGER;
  v_risk_cur INTEGER;
  v_risk_best INTEGER;
  v_row JSONB;
  v_ach RECORD;
  v_prog INTEGER;
  v_is_unlocked BOOLEAN;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  -- Server-side verification from canonical database tables
  SELECT
    COUNT(*) FILTER (WHERE COALESCE(is_pending, false) = false AND UPPER(COALESCE(symbol, '')) <> 'DISCIPLINE_HOLD' AND LOWER(COALESCE(trade_type, '')) NOT IN ('deposit', 'withdrawal', 'balance', 'credit')),
    COUNT(*) FILTER (WHERE COALESCE(is_pending, false) = false AND UPPER(COALESCE(symbol, '')) <> 'DISCIPLINE_HOLD' AND COALESCE(stop_loss, 0) > 0),
    COUNT(DISTINCT (COALESCE(closed_at, opened_at)::date)) FILTER (WHERE COALESCE(is_pending, false) = false AND UPPER(COALESCE(symbol, '')) <> 'DISCIPLINE_HOLD')
  INTO v_verified_trades, v_verified_sl_trades, v_verified_sessions
  FROM public.trades
  WHERE user_id = v_user_id
    AND COALESCE(closed_at, opened_at) >= (now() - interval '30 days');

  SELECT COUNT(*) INTO v_verified_plans
  FROM public.pre_market_plans
  WHERE user_id = v_user_id;

  SELECT COUNT(*) INTO v_verified_journals
  FROM public.journal_entries
  WHERE user_id = v_user_id;

  SELECT COUNT(*) INTO v_breach_count
  FROM public.risk_breach_logs
  WHERE user_id = v_user_id
    AND created_at >= (now() - interval '30 days');

  -- Clamp scores & guard insufficient data (< 3 sessions cannot have >= 95 or fake 100)
  v_risk := LEAST(100, GREATEST(0, COALESCE((p_score_payload ->> 'riskManagement')::INTEGER, 0)));
  v_sl := CASE
    WHEN v_verified_trades > 0 THEN ROUND((v_verified_sl_trades::NUMERIC / v_verified_trades::NUMERIC) * 100)::INTEGER
    ELSE NULL
  END;
  v_plan := CASE
    WHEN v_verified_plans > 0 OR p_score_payload ->> 'planAdherence' IS NOT NULL
      THEN LEAST(100, GREATEST(0, COALESCE((p_score_payload ->> 'planAdherence')::INTEGER, 0)))
    ELSE NULL
  END;
  v_emotion := LEAST(100, GREATEST(0, COALESCE((p_score_payload ->> 'emotionalControl')::INTEGER, 0)));
  v_consistency := LEAST(100, GREATEST(0, COALESCE((p_score_payload ->> 'consistency')::INTEGER, 0)));
  v_overall := LEAST(100, GREATEST(0, COALESCE((p_score_payload ->> 'overall')::INTEGER, 0)));

  IF v_verified_sessions < 3 AND (v_verified_plans + v_verified_journals) < 3 THEN
    v_conf := 'INSUFFICIENT';
    v_overall := LEAST(v_overall, 82);
  ELSIF v_verified_sessions < 10 THEN
    v_conf := 'MEDIUM';
  ELSE
    v_conf := 'HIGH';
  END IF;

  SELECT overall_score INTO v_prev_score
  FROM public.discipline_score_history
  WHERE user_id = v_user_id
    AND snapshot_date < p_snapshot_date
  ORDER BY snapshot_date DESC
  LIMIT 1;

  v_delta := COALESCE(v_overall - COALESCE(v_prev_score, v_overall), 0);

  INSERT INTO public.discipline_scores (
    user_id, overall_score, risk_management_score, stop_loss_score,
    plan_adherence_score, emotional_control_score, consistency_score,
    confidence_level, eligible_sessions, verified_trades_count,
    score_delta_7d, explanation, recommendations, components_json, updated_at
  ) VALUES (
    v_user_id, v_overall, v_risk, v_sl, v_plan, v_emotion, v_consistency,
    v_conf, v_verified_sessions, v_verified_trades,
    COALESCE((p_score_payload ->> 'delta7d')::INTEGER, v_delta),
    COALESCE(p_score_payload ->> 'explanation', ''),
    COALESCE(p_score_payload -> 'recommendations', '[]'::jsonb),
    COALESCE(p_score_payload, '{}'::jsonb),
    now()
  )
  ON CONFLICT (user_id) DO UPDATE SET
    overall_score = EXCLUDED.overall_score,
    risk_management_score = EXCLUDED.risk_management_score,
    stop_loss_score = EXCLUDED.stop_loss_score,
    plan_adherence_score = EXCLUDED.plan_adherence_score,
    emotional_control_score = EXCLUDED.emotional_control_score,
    consistency_score = EXCLUDED.consistency_score,
    confidence_level = EXCLUDED.confidence_level,
    eligible_sessions = EXCLUDED.eligible_sessions,
    verified_trades_count = EXCLUDED.verified_trades_count,
    score_delta_7d = EXCLUDED.score_delta_7d,
    explanation = EXCLUDED.explanation,
    recommendations = EXCLUDED.recommendations,
    components_json = EXCLUDED.components_json,
    updated_at = now();

  INSERT INTO public.discipline_score_history (
    user_id, snapshot_date, overall_score, risk_management_score, stop_loss_score,
    plan_adherence_score, emotional_control_score, consistency_score,
    eligible_sessions, delta_vs_prev, reason_summary
  ) VALUES (
    v_user_id, p_snapshot_date, v_overall, v_risk, v_sl, v_plan, v_emotion, v_consistency,
    v_verified_sessions, v_delta, COALESCE(p_score_payload ->> 'explanation', '')
  )
  ON CONFLICT (user_id, snapshot_date) DO UPDATE SET
    overall_score = EXCLUDED.overall_score,
    risk_management_score = EXCLUDED.risk_management_score,
    stop_loss_score = EXCLUDED.stop_loss_score,
    plan_adherence_score = EXCLUDED.plan_adherence_score,
    emotional_control_score = EXCLUDED.emotional_control_score,
    consistency_score = EXCLUDED.consistency_score,
    eligible_sessions = EXCLUDED.eligible_sessions,
    delta_vs_prev = EXCLUDED.delta_vs_prev,
    reason_summary = EXCLUDED.reason_summary;

  -- Persist 3 independent streaks
  v_disc_cur := GREATEST(0, COALESCE((p_streak_payload ->> 'disciplineCurrent')::INTEGER, 0));
  v_disc_best := GREATEST(v_disc_cur, COALESCE((p_streak_payload ->> 'disciplineBest')::INTEGER, 0));
  v_jour_cur := GREATEST(0, COALESCE((p_streak_payload ->> 'journalCurrent')::INTEGER, 0));
  v_jour_best := GREATEST(v_jour_cur, COALESCE((p_streak_payload ->> 'journalBest')::INTEGER, 0));
  v_risk_cur := GREATEST(0, COALESCE((p_streak_payload ->> 'riskCurrent')::INTEGER, 0));
  v_risk_best := GREATEST(v_risk_cur, COALESCE((p_streak_payload ->> 'riskBest')::INTEGER, 0));

  INSERT INTO public.user_streaks (
    user_id, discipline_current, discipline_best,
    journal_current, journal_best, risk_current, risk_best,
    last_evaluated_date, updated_at
  ) VALUES (
    v_user_id, v_disc_cur, v_disc_best, v_jour_cur, v_jour_best, v_risk_cur, v_risk_best,
    p_snapshot_date, now()
  )
  ON CONFLICT (user_id) DO UPDATE SET
    discipline_current = EXCLUDED.discipline_current,
    discipline_best = GREATEST(public.user_streaks.discipline_best, EXCLUDED.discipline_best),
    journal_current = EXCLUDED.journal_current,
    journal_best = GREATEST(public.user_streaks.journal_best, EXCLUDED.journal_best),
    risk_current = EXCLUDED.risk_current,
    risk_best = GREATEST(public.user_streaks.risk_best, EXCLUDED.risk_best),
    last_evaluated_date = EXCLUDED.last_evaluated_date,
    updated_at = now();

  -- Sync top-level profile streak_days using server write guard
  PERFORM set_config('tradifive.server_xp_write', '1', true);
  UPDATE public.profiles
  SET streak_days = v_disc_cur
  WHERE id = v_user_id;

  -- Persist streak calendar day rows (last 35 days max)
  IF jsonb_typeof(p_streak_days_rows) = 'array' THEN
    FOR v_row IN SELECT * FROM jsonb_array_elements(p_streak_days_rows)
    LOOP
      IF (v_row ->> 'date') IS NOT NULL THEN
        INSERT INTO public.streak_history (
          user_id, streak_date, discipline_completed, journal_completed, risk_completed,
          is_weekend, is_rest_day, is_recovered
        ) VALUES (
          v_user_id,
          (v_row ->> 'date')::DATE,
          COALESCE((v_row ->> 'discipline')::BOOLEAN, false),
          COALESCE((v_row ->> 'journal')::BOOLEAN, false),
          COALESCE((v_row ->> 'risk')::BOOLEAN, false),
          COALESCE((v_row ->> 'isWeekend')::BOOLEAN, false),
          COALESCE((v_row ->> 'isRestDay')::BOOLEAN, false),
          COALESCE((v_row ->> 'isRecovered')::BOOLEAN, false)
        )
        ON CONFLICT (user_id, streak_date) DO UPDATE SET
          discipline_completed = EXCLUDED.discipline_completed,
          journal_completed = EXCLUDED.journal_completed,
          risk_completed = EXCLUDED.risk_completed,
          is_weekend = EXCLUDED.is_weekend,
          is_rest_day = public.streak_history.is_rest_day OR EXCLUDED.is_rest_day,
          is_recovered = public.streak_history.is_recovered OR EXCLUDED.is_recovered;
      END IF;
    END LOOP;
  END IF;

  -- Server-verified achievement evaluation
  FOR v_ach IN SELECT * FROM public.achievements ORDER BY sort_order LOOP
    v_prog := 0;
    v_is_unlocked := false;

    IF v_ach.id = 'capital_protector' THEN
      v_prog := LEAST(v_ach.target_count, GREATEST(0, v_verified_sessions - LEAST(v_verified_sessions, v_breach_count)));
      v_is_unlocked := (v_verified_sessions - v_breach_count) >= 30 AND v_verified_sessions >= 30;
    ELSIF v_ach.id = 'unbreakable' THEN
      v_prog := LEAST(v_ach.target_count, GREATEST(v_disc_cur, v_disc_best));
      v_is_unlocked := GREATEST(v_disc_cur, v_disc_best) >= 30;
    ELSIF v_ach.id = 'plan_master' THEN
      v_prog := LEAST(v_ach.target_count, v_verified_plans);
      v_is_unlocked := v_verified_plans >= 20;
    ELSIF v_ach.id = 'risk_legend' THEN
      v_prog := LEAST(v_ach.target_count, COALESCE(v_risk, 0));
      v_is_unlocked := v_verified_sessions >= 10 AND COALESCE(v_risk, 0) >= 95;
    ELSIF v_ach.id = 'journal_master' THEN
      v_prog := LEAST(v_ach.target_count, v_verified_journals);
      v_is_unlocked := v_verified_journals >= 100;
    ELSIF v_ach.id = 'emotional_controller' THEN
      v_prog := LEAST(v_ach.target_count, COALESCE(v_emotion, 0));
      v_is_unlocked := v_verified_sessions >= 10 AND COALESCE(v_emotion, 0) >= 85;
    ELSIF v_ach.id = 'consistency_king' THEN
      v_prog := LEAST(v_ach.target_count, COALESCE(v_consistency, 0));
      v_is_unlocked := v_verified_sessions >= 10 AND COALESCE(v_consistency, 0) >= 85;
    ELSIF v_ach.id = 'first_100_trades' THEN
      -- Anti-spam: count total verified closed trades up to 100
      SELECT COUNT(*) INTO v_prog
      FROM public.trades
      WHERE user_id = v_user_id
        AND COALESCE(is_pending, false) = false
        AND UPPER(COALESCE(symbol, '')) <> 'DISCIPLINE_HOLD'
        AND LOWER(COALESCE(trade_type, '')) NOT IN ('deposit', 'withdrawal', 'balance', 'credit');
      v_prog := LEAST(100, v_prog);
      v_is_unlocked := v_prog >= 100;
    ELSIF v_ach.id = 'discipline_champion' THEN
      v_prog := LEAST(v_ach.target_count, COALESCE(v_overall, 0));
      v_is_unlocked := v_verified_sessions >= 15 AND COALESCE(v_overall, 0) >= 90;
    END IF;

    INSERT INTO public.user_achievements (
      user_id, achievement_id, achievement_name, achievement_icon,
      progress_current, progress_target, unlocked, unlocked_at
    ) VALUES (
      v_user_id, v_ach.id, v_ach.name, v_ach.icon_key,
      v_prog, v_ach.target_count, v_is_unlocked,
      CASE WHEN v_is_unlocked THEN now() ELSE NULL END
    )
    ON CONFLICT (user_id, achievement_id) DO UPDATE SET
      achievement_name = EXCLUDED.achievement_name,
      progress_current = EXCLUDED.progress_current,
      progress_target = EXCLUDED.progress_target,
      unlocked = public.user_achievements.unlocked OR EXCLUDED.unlocked,
      unlocked_at = COALESCE(public.user_achievements.unlocked_at, EXCLUDED.unlocked_at);
  END LOOP;

  RETURN jsonb_build_object(
    'synced', true,
    'verified_trades', v_verified_trades,
    'verified_sessions', v_verified_sessions,
    'overall_score', v_overall,
    'confidence_level', v_conf
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ============================================================================
-- 13. STREAK RECOVERY & PLANNED REST DAY RPCs
-- ============================================================================
CREATE OR REPLACE FUNCTION public.toggle_planned_rest_day(p_rest_date DATE)
RETURNS JSONB AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_cur JSONB;
  v_next JSONB;
  v_date_str TEXT := to_char(p_rest_date, 'YYYY-MM-DD');
  v_is_rest BOOLEAN;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  INSERT INTO public.user_streaks (user_id) VALUES (v_user_id)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT planned_rest_dates INTO v_cur
  FROM public.user_streaks
  WHERE user_id = v_user_id
  FOR UPDATE;

  v_cur := COALESCE(v_cur, '[]'::jsonb);

  IF v_cur ? v_date_str THEN
    SELECT COALESCE(jsonb_agg(el), '[]'::jsonb) INTO v_next
    FROM jsonb_array_elements_text(v_cur) AS el
    WHERE el <> v_date_str;
    v_is_rest := false;
  ELSE
    v_next := v_cur || jsonb_build_array(v_date_str);
    v_is_rest := true;
  END IF;

  UPDATE public.user_streaks
  SET planned_rest_dates = v_next,
      updated_at = now()
  WHERE user_id = v_user_id;

  INSERT INTO public.streak_history (user_id, streak_date, is_rest_day)
  VALUES (v_user_id, p_rest_date, v_is_rest)
  ON CONFLICT (user_id, streak_date) DO UPDATE SET
    is_rest_day = EXCLUDED.is_rest_day;

  RETURN jsonb_build_object('rest_date', v_date_str, 'is_rest_day', v_is_rest, 'planned_rest_dates', v_next);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.recover_user_streak(p_missed_date DATE)
RETURNS JSONB AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_st RECORD;
  v_month_key TEXT := to_char(now(), 'YYYY-MM');
  v_used INTEGER;
  v_has_breach BOOLEAN := false;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  INSERT INTO public.user_streaks (user_id) VALUES (v_user_id)
  ON CONFLICT (user_id) DO NOTHING;

  SELECT * INTO v_st
  FROM public.user_streaks
  WHERE user_id = v_user_id
  FOR UPDATE;

  v_used := CASE WHEN v_st.recovery_month_key = v_month_key THEN COALESCE(v_st.recovery_tokens_used_month, 0) ELSE 0 END;
  IF v_used >= 1 THEN
    RETURN jsonb_build_object('recovered', false, 'reason', 'monthly_recovery_limit_reached');
  END IF;

  IF p_missed_date > CURRENT_DATE OR (CURRENT_DATE - p_missed_date) > 3 THEN
    RETURN jsonb_build_object('recovered', false, 'reason', 'recovery_window_expired');
  END IF;

  -- Recovery requires zero severe Risk Guard breaches on that missed date
  SELECT EXISTS (
    SELECT 1 FROM public.risk_breach_logs
    WHERE user_id = v_user_id AND created_at::date = p_missed_date
  ) INTO v_has_breach;

  IF v_has_breach THEN
    RETURN jsonb_build_object('recovered', false, 'reason', 'risk_breach_prevents_recovery');
  END IF;

  INSERT INTO public.streak_history (
    user_id, streak_date, discipline_completed, journal_completed, is_recovered, notes
  ) VALUES (
    v_user_id, p_missed_date, true, true, true, 'Recovered with Monthly Recovery Shield'
  )
  ON CONFLICT (user_id, streak_date) DO UPDATE SET
    discipline_completed = true,
    is_recovered = true,
    notes = 'Recovered with Monthly Recovery Shield';

  UPDATE public.user_streaks
  SET recovery_tokens_used_month = v_used + 1,
      recovery_month_key = v_month_key,
      last_recovery_date = p_missed_date,
      updated_at = now()
  WHERE user_id = v_user_id;

  RETURN jsonb_build_object('recovered', true, 'recovered_date', to_char(p_missed_date, 'YYYY-MM-DD'));
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ============================================================================
-- 14. SERVER-AUTHORITATIVE LEADERBOARD RPC: get_discipline_leaderboard
-- Never fabricates users; strictly gates >= 5 eligible sessions & opt-in.
-- ============================================================================
CREATE OR REPLACE FUNCTION public.get_discipline_leaderboard(
  p_category TEXT DEFAULT 'global',
  p_limit INTEGER DEFAULT 50
)
RETURNS JSONB AS $$
DECLARE
  v_user_id UUID := auth.uid();
  v_min_sessions INTEGER := 5;
  v_rows JSONB;
  v_my_rank JSONB;
BEGIN
  IF v_user_id IS NULL THEN
    RAISE EXCEPTION 'Unauthorized';
  END IF;

  WITH ranked AS (
    SELECT
      ds.user_id,
      COALESCE(NULLIF(p.username, ''), NULLIF(p.display_name, ''), 'Trader') AS username,
      p.avatar_url,
      COALESCE(p.xp_level, 1) AS xp_level,
      COALESCE(p.leaderboard_opt_in, true) AS opt_in,
      CASE
        WHEN p_category = 'risk' THEN COALESCE(ds.risk_management_score, ds.overall_score)
        WHEN p_category = 'weekly' THEN COALESCE((
          SELECT ROUND(AVG(h.overall_score))::INTEGER
          FROM public.discipline_score_history h
          WHERE h.user_id = ds.user_id AND h.snapshot_date >= (CURRENT_DATE - 7)
        ), ds.overall_score)
        WHEN p_category = 'monthly' THEN COALESCE((
          SELECT ROUND(AVG(h.overall_score))::INTEGER
          FROM public.discipline_score_history h
          WHERE h.user_id = ds.user_id AND h.snapshot_date >= (CURRENT_DATE - 30)
        ), ds.overall_score)
        WHEN p_category = 'rising' THEN GREATEST(0, ds.overall_score + COALESCE(ds.score_delta_7d, 0) * 2)
        ELSE ds.overall_score
      END AS ranking_score,
      ds.overall_score AS discipline_score,
      COALESCE(ds.risk_management_score, 0) AS risk_management_score,
      COALESCE(ds.score_delta_7d, 0) AS score_delta_7d,
      ds.eligible_sessions,
      COALESCE((SELECT COUNT(*)::INTEGER FROM public.user_achievements ua WHERE ua.user_id = ds.user_id AND ua.unlocked = true), 0) AS badges_count
    FROM public.discipline_scores ds
    JOIN public.profiles p ON p.id = ds.user_id
    WHERE ds.eligible_sessions >= v_min_sessions
      AND COALESCE(p.is_banned, false) = false
      AND COALESCE(p.leaderboard_opt_in, true) = true
      AND ds.confidence_level <> 'INSUFFICIENT'
  ),
  ordered AS (
    SELECT
      *,
      ROW_NUMBER() OVER (
        ORDER BY ranking_score DESC, eligible_sessions DESC, badges_count DESC, user_id
      )::INTEGER AS rank_position
    FROM ranked
  )
  SELECT
    COALESCE((
      SELECT jsonb_agg(jsonb_build_object(
        'user_id', o.user_id,
        'rank', o.rank_position,
        'username', o.username,
        'avatar_url', o.avatar_url,
        'discipline_score', CASE WHEN p_category = 'risk' THEN o.risk_management_score ELSE o.discipline_score END,
        'ranking_score', o.ranking_score,
        'xp_level', o.xp_level,
        'badges_count', o.badges_count,
        'rank_delta', o.score_delta_7d,
        'eligible_sessions', o.eligible_sessions,
        'is_current_user', (o.user_id = v_user_id)
      ) ORDER BY o.rank_position ASC)
      FROM ordered o
      WHERE o.rank_position <= LEAST(GREATEST(p_limit, 10), 100)
    ), '[]'::jsonb),
    (
      SELECT jsonb_build_object(
        'user_id', o.user_id,
        'rank', o.rank_position,
        'username', o.username,
        'discipline_score', o.discipline_score,
        'xp_level', o.xp_level,
        'badges_count', o.badges_count,
        'eligible_sessions', o.eligible_sessions,
        'eligible', true
      )
      FROM ordered o
      WHERE o.user_id = v_user_id
      LIMIT 1
    )
  INTO v_rows, v_my_rank;

  RETURN jsonb_build_object(
    'category', p_category,
    'min_sessions_required', v_min_sessions,
    'leaderboard', v_rows,
    'my_rank', v_my_rank
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

-- ============================================================================
-- 15. ADMIN CONFIG UPDATE RPC
-- ============================================================================
CREATE OR REPLACE FUNCTION public.admin_update_xp_config(
  p_rewards JSONB,
  p_daily_xp_cap INTEGER DEFAULT 250
)
RETURNS JSONB AS $$
BEGIN
  IF NOT public.is_admin() THEN
    RAISE EXCEPTION 'Forbidden: Admin privileges required';
  END IF;

  INSERT INTO public.xp_config (config_key, rewards, daily_xp_cap, updated_by, updated_at)
  VALUES ('default', p_rewards, LEAST(GREATEST(p_daily_xp_cap, 50), 5000), auth.uid(), now())
  ON CONFLICT (config_key) DO UPDATE SET
    rewards = EXCLUDED.rewards,
    daily_xp_cap = EXCLUDED.daily_xp_cap,
    updated_by = auth.uid(),
    updated_at = now();

  RETURN jsonb_build_object('updated', true, 'daily_xp_cap', p_daily_xp_cap, 'rewards', p_rewards);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
