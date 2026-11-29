-- Fix Play Store / Account Deletion RPCs to match live public schema tables

CREATE OR REPLACE FUNCTION public.delete_own_user()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
DECLARE
  current_uid UUID;
BEGIN
  current_uid := auth.uid();
  IF current_uid IS NULL THEN
    RAISE EXCEPTION 'Not authenticated';
  END IF;

  DELETE FROM public.social_follows WHERE follower_id = current_uid OR following_id = current_uid;
  DELETE FROM public.social_follow_requests WHERE requester_id = current_uid OR target_id = current_uid;
  DELETE FROM public.dm_conversations WHERE user1_id = current_uid OR user2_id = current_uid;
  DELETE FROM public.direct_messages WHERE sender_id = current_uid OR receiver_id = current_uid;
  DELETE FROM public.channel_members WHERE user_id = current_uid;
  DELETE FROM public.channel_messages WHERE user_id = current_uid;
  DELETE FROM public.social_post_likes WHERE user_id = current_uid;
  DELETE FROM public.social_post_bookmarks WHERE user_id = current_uid;
  DELETE FROM public.social_post_comments WHERE user_id = current_uid;
  DELETE FROM public.social_posts WHERE user_id = current_uid;
  DELETE FROM public.trades WHERE user_id = current_uid;
  DELETE FROM public.journal_entries WHERE user_id = current_uid;
  DELETE FROM public.mt5_accounts WHERE user_id = current_uid;
  DELETE FROM public.broker_connections WHERE user_id = current_uid;
  DELETE FROM public.notifications WHERE user_id = current_uid;
  DELETE FROM public.active_bots WHERE user_id = current_uid;
  DELETE FROM public.ai_coach_messages WHERE user_id = current_uid;
  DELETE FROM public.ai_coach_sessions WHERE user_id = current_uid;
  DELETE FROM public.user_risk_configs WHERE user_id = current_uid;
  DELETE FROM public.profiles WHERE id = current_uid;

  DELETE FROM auth.users WHERE id = current_uid;
END;
$$;

CREATE OR REPLACE FUNCTION public.delete_user_account()
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, auth
AS $$
BEGIN
  PERFORM public.delete_own_user();
END;
$$;

GRANT EXECUTE ON FUNCTION public.delete_own_user() TO authenticated;
GRANT EXECUTE ON FUNCTION public.delete_user_account() TO authenticated;
