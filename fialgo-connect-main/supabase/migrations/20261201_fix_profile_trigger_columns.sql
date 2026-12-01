-- Hotfix: remove non-existent creator_verified/activation_key/role references
-- from protect_profile_billing_columns() that caused `record "new" has no field "creator_verified"`.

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
