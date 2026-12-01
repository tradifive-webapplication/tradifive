-- =============================================================================
-- TradiFive Telegram Bot & Browser Web Push Channels
-- Idempotent migration for user alert links and Web Push device subscriptions
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.user_alert_channels (
  user_id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  telegram_chat_id BIGINT UNIQUE,
  telegram_username TEXT,
  telegram_first_name TEXT,
  telegram_link_token TEXT UNIQUE,
  telegram_verified BOOLEAN NOT NULL DEFAULT false,
  telegram_enabled BOOLEAN NOT NULL DEFAULT true,
  browser_push_enabled BOOLEAN NOT NULL DEFAULT true,
  alert_preferences JSONB NOT NULL DEFAULT '{"trade":true,"risk":true,"ai_coach":true,"announcements":true,"community":false}'::jsonb,
  linked_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_user_alert_channels_token
  ON public.user_alert_channels (telegram_link_token)
  WHERE telegram_link_token IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_user_alert_channels_chat_id
  ON public.user_alert_channels (telegram_chat_id)
  WHERE telegram_chat_id IS NOT NULL;

ALTER TABLE public.user_alert_channels ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users read own alert channels" ON public.user_alert_channels;
CREATE POLICY "Users read own alert channels"
  ON public.user_alert_channels
  FOR SELECT
  USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users upsert own alert channels" ON public.user_alert_channels;
CREATE POLICY "Users upsert own alert channels"
  ON public.user_alert_channels
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);


CREATE TABLE IF NOT EXISTS public.web_push_subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  endpoint TEXT NOT NULL UNIQUE,
  p256dh TEXT NOT NULL,
  auth TEXT NOT NULL,
  user_agent TEXT,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  last_used_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS idx_web_push_subscriptions_user_active
  ON public.web_push_subscriptions (user_id, is_active);

ALTER TABLE public.web_push_subscriptions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users manage own web push subscriptions" ON public.web_push_subscriptions;
CREATE POLICY "Users manage own web push subscriptions"
  ON public.web_push_subscriptions
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
