-- =============================================================================
-- TradiFive Social Post Reposts Table (Cross-device profile Reposts tab)
-- =============================================================================

CREATE TABLE IF NOT EXISTS public.social_post_reposts (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  post_id UUID NOT NULL REFERENCES public.social_posts(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (post_id, user_id)
);

CREATE INDEX IF NOT EXISTS idx_social_post_reposts_user_created
  ON public.social_post_reposts (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_social_post_reposts_post_id
  ON public.social_post_reposts (post_id);

ALTER TABLE public.social_post_reposts ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Anyone can view reposts" ON public.social_post_reposts;
CREATE POLICY "Anyone can view reposts"
  ON public.social_post_reposts
  FOR SELECT
  USING (true);

DROP POLICY IF EXISTS "Users manage own reposts" ON public.social_post_reposts;
CREATE POLICY "Users manage own reposts"
  ON public.social_post_reposts
  FOR ALL
  USING (auth.uid() = user_id)
  WITH CHECK (auth.uid() = user_id);
