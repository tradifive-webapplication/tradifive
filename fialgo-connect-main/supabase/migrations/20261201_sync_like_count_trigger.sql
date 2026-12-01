-- =============================================================================
-- Ensure social_posts.like_count stays in sync even across different authors
-- (SECURITY DEFINER trigger on public.social_post_likes + full backfill)
-- =============================================================================

CREATE OR REPLACE FUNCTION public.update_social_post_likes()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF TG_OP = 'INSERT' THEN
    UPDATE public.social_posts
    SET like_count = COALESCE(
      (SELECT COUNT(*)::int FROM public.social_post_likes WHERE post_id = NEW.post_id),
      COALESCE(like_count, 0) + 1
    )
    WHERE id = NEW.post_id;
    RETURN NEW;
  ELSIF TG_OP = 'DELETE' THEN
    UPDATE public.social_posts
    SET like_count = COALESCE(
      (SELECT COUNT(*)::int FROM public.social_post_likes WHERE post_id = OLD.post_id),
      0
    )
    WHERE id = OLD.post_id;
    RETURN OLD;
  END IF;
  RETURN NULL;
END;
$$;

DROP TRIGGER IF EXISTS trigger_update_social_post_likes ON public.social_post_likes;
CREATE TRIGGER trigger_update_social_post_likes
AFTER INSERT OR DELETE ON public.social_post_likes
FOR EACH ROW
EXECUTE FUNCTION public.update_social_post_likes();

-- Backfill any existing posts whose like_count fell behind social_post_likes
UPDATE public.social_posts sp
SET like_count = COALESCE(counts.cnt, 0)
FROM (
  SELECT p.id, COUNT(l.id)::int AS cnt
  FROM public.social_posts p
  LEFT JOIN public.social_post_likes l ON l.post_id = p.id
  GROUP BY p.id
) counts
WHERE sp.id = counts.id
  AND COALESCE(sp.like_count, 0) <> counts.cnt;
