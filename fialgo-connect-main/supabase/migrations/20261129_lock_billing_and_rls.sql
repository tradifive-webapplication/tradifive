-- Migration: Lock billing/subscription columns on profiles against direct browser escalation
-- Note: Server-side fulfillment via SUPABASE_SERVICE_ROLE_KEY runs with role='service_role' and bypasses this guard.
-- Client-side self-downgrades/cancellations (e.g., elite -> pro -> starter) remain permitted.

CREATE OR REPLACE FUNCTION public.protect_profile_billing_columns()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  jwt_role text;
  old_rank int;
  new_rank int;
BEGIN
  jwt_role := COALESCE(current_setting('request.jwt.claim.role', true), '');

  -- Allow service_role, postgres superuser migrations, or non-JWT internal triggers
  IF jwt_role = 'service_role' OR current_user IN ('postgres', 'supabase_admin') THEN
    RETURN NEW;
  END IF;

  old_rank := CASE LOWER(COALESCE(OLD.subscription_status, OLD.plan_type, 'starter'))
    WHEN 'elite' THEN 2
    WHEN 'pro' THEN 1
    ELSE 0
  END;

  new_rank := CASE LOWER(COALESCE(NEW.subscription_status, NEW.plan_type, 'starter'))
    WHEN 'elite' THEN 2
    WHEN 'pro' THEN 1
    ELSE 0
  END;

  -- Block any upward tier escalation from the client browser
  IF new_rank > old_rank THEN
    RAISE EXCEPTION 'Paid plan upgrades must be verified through server payment checkout.';
  END IF;

  IF NEW.plan_type IS DISTINCT FROM OLD.plan_type THEN
    IF (CASE LOWER(COALESCE(NEW.plan_type, 'starter')) WHEN 'elite' THEN 2 WHEN 'pro' THEN 1 ELSE 0 END) > old_rank THEN
      RAISE EXCEPTION 'Paid plan changes must be verified through server payment checkout.';
    END IF;
  END IF;

  IF NEW.is_pro IS DISTINCT FROM OLD.is_pro AND NEW.is_pro = true AND old_rank = 0 THEN
    RAISE EXCEPTION 'is_pro cannot be self-assigned from the client.';
  END IF;

  -- Block arbitrary client AI credit inflation above current allowance
  IF NEW.ai_credits_remaining IS DISTINCT FROM OLD.ai_credits_remaining
     AND NEW.ai_credits_remaining > GREATEST(COALESCE(OLD.ai_credits_remaining, 0), 5) THEN
    RAISE EXCEPTION 'AI credit purchases must be verified through server payment checkout.';
  END IF;

  IF NEW.ai_credits_max IS DISTINCT FROM OLD.ai_credits_max
     AND NEW.ai_credits_max > GREATEST(COALESCE(OLD.ai_credits_max, 5), 5) THEN
    RAISE EXCEPTION 'AI credit limits cannot be inflated directly from client.';
  END IF;

  -- Protect admin & moderation flags from client tampering
  IF NEW.is_admin IS DISTINCT FROM OLD.is_admin
     OR NEW.is_banned IS DISTINCT FROM OLD.is_banned
     OR NEW.is_frozen IS DISTINCT FROM OLD.is_frozen THEN
    RAISE EXCEPTION 'Administrative flags cannot be modified directly.';
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_protect_profile_billing_columns ON public.profiles;
CREATE TRIGGER trg_protect_profile_billing_columns
BEFORE UPDATE ON public.profiles
FOR EACH ROW
EXECUTE FUNCTION public.protect_profile_billing_columns();
