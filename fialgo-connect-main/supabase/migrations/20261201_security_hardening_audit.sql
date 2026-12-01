-- Consolidated Security Hardening Audit Migration (2026-12-01)
-- Protects billing columns on BOTH INSERT and UPDATE using guaranteed profiles schema columns,
-- and locks AI credit RPCs to auth.uid().

ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS next_billing_at TIMESTAMPTZ,
  ADD COLUMN IF NOT EXISTS ai_credits_remaining INTEGER DEFAULT 5,
  ADD COLUMN IF NOT EXISTS ai_credits_max INTEGER DEFAULT 5;

CREATE OR REPLACE FUNCTION public.protect_profile_billing_columns()
RETURNS TRIGGER AS $$
DECLARE
  jwt_role TEXT := COALESCE(
    NULLIF(current_setting('role', true), ''),
    NULLIF((current_setting('request.jwt.claims', true)::jsonb ->> 'role'), ''),
    ''
  );
BEGIN
  IF jwt_role NOT IN ('service_role', 'supabase_admin', 'postgres') THEN
    IF TG_OP = 'INSERT' THEN
      NEW.subscription_status := 'starter';
      NEW.plan_type := 'starter';
      NEW.is_pro := false;
      NEW.ai_credits_remaining := 5;
      NEW.ai_credits_max := 5;
      NEW.next_billing_at := NULL;
    ELSIF TG_OP = 'UPDATE' THEN
      NEW.subscription_status := OLD.subscription_status;
      NEW.plan_type := OLD.plan_type;
      NEW.is_pro := OLD.is_pro;
      NEW.ai_credits_remaining := OLD.ai_credits_remaining;
      NEW.ai_credits_max := OLD.ai_credits_max;
      NEW.next_billing_at := OLD.next_billing_at;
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

CREATE OR REPLACE FUNCTION public.get_ai_credits(p_user_id UUID)
RETURNS JSONB AS $$
DECLARE
  profile_rec RECORD;
  max_cred INTEGER;
BEGIN
  IF COALESCE(current_setting('role', true), '') NOT IN ('service_role', 'supabase_admin', 'postgres')
     AND auth.uid() IS DISTINCT FROM p_user_id THEN
    RAISE EXCEPTION 'Unauthorized credit inspection';
  END IF;

  SELECT ai_credits_remaining, ai_credits_max, ai_credits_last_reset, subscription_status
  INTO profile_rec
  FROM public.profiles
  WHERE id = p_user_id;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('credits_remaining', 0, 'credits_max', 5);
  END IF;

  max_cred := 5;
  IF profile_rec.subscription_status IN ('pro', 'intermediate') THEN
    max_cred := 50;
  ELSIF profile_rec.subscription_status IN ('elite', 'advanced', 'institutional') THEN
    max_cred := 150;
  END IF;

  IF COALESCE(profile_rec.ai_credits_last_reset, '2000-01-01'::date) < (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date THEN
    UPDATE public.profiles
    SET ai_credits_remaining = max_cred,
        ai_credits_max = max_cred,
        ai_credits_last_reset = (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date
    WHERE id = p_user_id;

    RETURN jsonb_build_object('credits_remaining', max_cred, 'credits_max', max_cred);
  END IF;

  IF max_cred = 5 AND COALESCE(profile_rec.ai_credits_max, 10) > 5 THEN
    UPDATE public.profiles
    SET ai_credits_max = 5,
        ai_credits_remaining = LEAST(COALESCE(ai_credits_remaining, 5), 5)
    WHERE id = p_user_id;
    RETURN jsonb_build_object('credits_remaining', LEAST(COALESCE(profile_rec.ai_credits_remaining, 5), 5), 'credits_max', 5);
  END IF;

  RETURN jsonb_build_object(
    'credits_remaining', COALESCE(profile_rec.ai_credits_remaining, max_cred),
    'credits_max', COALESCE(profile_rec.ai_credits_max, max_cred)
  );
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;

CREATE OR REPLACE FUNCTION public.consume_ai_credit(p_user_id UUID)
RETURNS JSONB AS $$
DECLARE
  profile_rec RECORD;
  new_credits INTEGER;
  max_cred INTEGER := 5;
BEGIN
  IF COALESCE(current_setting('role', true), '') NOT IN ('service_role', 'supabase_admin', 'postgres')
     AND auth.uid() IS DISTINCT FROM p_user_id THEN
    RAISE EXCEPTION 'Unauthorized credit consumption';
  END IF;

  SELECT ai_credits_remaining, ai_credits_max, ai_credits_last_reset, subscription_status
  INTO profile_rec
  FROM public.profiles
  WHERE id = p_user_id FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'user_not_found');
  END IF;

  IF profile_rec.subscription_status IN ('pro', 'intermediate') THEN
    max_cred := 50;
  ELSIF profile_rec.subscription_status IN ('elite', 'advanced', 'institutional') THEN
    max_cred := 150;
  END IF;

  IF COALESCE(profile_rec.ai_credits_last_reset, '2000-01-01'::date) < (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date THEN
    UPDATE public.profiles
    SET ai_credits_remaining = max_cred,
        ai_credits_max = max_cred,
        ai_credits_last_reset = (CURRENT_TIMESTAMP AT TIME ZONE 'Asia/Kolkata')::date
    WHERE id = p_user_id;

    profile_rec.ai_credits_remaining := max_cred;
  ELSIF max_cred = 5 AND COALESCE(profile_rec.ai_credits_max, 10) > 5 THEN
    UPDATE public.profiles
    SET ai_credits_max = 5,
        ai_credits_remaining = LEAST(COALESCE(ai_credits_remaining, 5), 5)
    WHERE id = p_user_id;
    profile_rec.ai_credits_remaining := LEAST(COALESCE(profile_rec.ai_credits_remaining, 5), 5);
  END IF;

  IF COALESCE(profile_rec.ai_credits_remaining, 0) <= 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'out_of_credits', 'credits_remaining', 0);
  END IF;

  UPDATE public.profiles
  SET ai_credits_remaining = COALESCE(ai_credits_remaining, max_cred) - 1
  WHERE id = p_user_id
  RETURNING ai_credits_remaining INTO new_credits;

  RETURN jsonb_build_object('success', true, 'credits_remaining', new_credits);
END;
$$ LANGUAGE plpgsql SECURITY DEFINER SET search_path = public;
