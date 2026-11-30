-- ==============================================================================
-- TRADIFIVE COMPLETE FRESH START DATABASE RESET
-- Target Supabase Project: hcgylvdvlandtiuudefu
-- Run this in your Supabase SQL Editor:
-- https://supabase.com/dashboard/project/hcgylvdvlandtiuudefu/sql/new
-- ==============================================================================

DO $$
DECLARE
  tbl text;
  tables_to_wipe text[] := ARRAY[
    -- Social posts, interactions & follows
    'public.social_post_likes',
    'public.social_post_comments',
    'public.social_post_reposts',
    'public.social_posts',
    'public.social_follows',
    'public.social_follow_requests',
    -- Direct messages & Channels (including all channel rooms & memberships)
    'public.direct_messages',
    'public.dm_messages',
    'public.dm_conversations',
    'public.channel_messages',
    'public.channel_members',
    'public.channels',
    -- Trading & Risk Guard
    'public.trades',
    'public.journal_entries',
    'public.mt5_accounts',
    'public.indian_broker_accounts',
    -- Store, billing & AI usage
    'public.notifications',
    'public.transactions',
    'public.payout_requests',
    'public.store_products',
    'public.weekly_profit_settlements',
    'public.ai_usage_logs',
    'public.audit_logs',
    -- User profiles
    'public.profiles'
  ];
BEGIN
  FOREACH tbl IN ARRAY tables_to_wipe LOOP
    IF to_regclass(tbl) IS NOT NULL THEN
      EXECUTE format('TRUNCATE TABLE %s RESTART IDENTITY CASCADE;', tbl);
    END IF;
  END LOOP;
END $$;

-- Delete all Authentication Users so everyone registers and verifies fresh
DELETE FROM auth.users;
