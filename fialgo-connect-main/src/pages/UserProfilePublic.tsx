import React, { useState, useEffect, useMemo, useCallback } from "react";
import { motion } from "framer-motion";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";
import { addXP } from "@/utils/gamification";
import { getPublicHandleDisplay, getPublicProfileSlug } from "@/utils/usernameValidation";

const PROFILE_EXPO_OUT: [number, number, number, number] = [0.16, 1, 0.3, 1];

const profileContainerVariants = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.055, delayChildren: 0.03 },
  },
};

const profileCardVariants = {
  hidden: { opacity: 0, y: 16, scale: 0.98 },
  visible: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { duration: 0.44, ease: PROFILE_EXPO_OUT },
  },
};
import DashboardLayout from "@/components/DashboardLayout";
import { useParams, Link, useNavigate } from "react-router-dom";
import {
  CheckCircle2, MapPin, Calendar, MoreHorizontal,
  Search, Heart, MessageCircle, MessageSquare, Bookmark, Share2,
  TrendingUp, Globe, Flame, ShieldCheck, Trophy,
  Star, BarChart2, FileText, Shield, Info, Target, Scale,
  Crown, ArrowRight, ChevronDown, ChevronLeft, Radio, Play, UserPlus, UserCheck, Mail, Lock, Clock, Camera, Link2, AlertTriangle, Repeat2
} from 'lucide-react';
import {
  Edit as IconlyEdit,
  Graph as IconlyGraph,
  ShieldDone as IconlyShieldDone,
  Activity as IconlyActivity,
} from "react-iconly";
import { supabase } from "@/lib/supabase";
import FeedCard from "@/components/FeedCard";
import { toast } from "sonner";
import { calculateTradingMetrics } from "@/utils/tradeMetrics";
import { FollowListModal } from "@/components/FollowListModal";
import { CommentModal } from "@/components/CommentModal";
import VerifiedBadge, { isEliteOrVerified } from "@/components/VerifiedBadge";
import ShareProfileModal from "@/components/ShareProfileModal";
import { ProfileSocialIcons } from "@/components/ProfileSocialIcons";
import { ProfileTradesLedger } from "@/components/profile/ProfileTradesLedger";

// Placeholder display names to filter out from suggestions
const PLACEHOLDER_NAMES = ["new trader", "guest trader", "demo trader", "trader", "guest"];

// --- MOCK FALLBACK TRADES ---


function PollBlock({
  post,
  currentUserId,
  onVoteSuccess
}: {
  post: any;
  currentUserId: string;
  onVoteSuccess: () => void;
}) {
  const votedOptionKey = `tradifive_voted_poll_${post.id}`;
  const [votedOption, setVotedOption] = useState<number | null>(() => {
    const val = localStorage.getItem(votedOptionKey);
    return val !== null ? Number(val) : null;
  });

  let pollData: { options: string[]; votes: number[] } | null = null;
  if (post.post_type === "poll" && post.media_url) {
    try {
      pollData = JSON.parse(post.media_url);
    } catch (e) { }
  }

  if (!pollData) return null;

  const handleVoteOption = async (e: React.MouseEvent, index: number) => {
    e.preventDefault();
    e.stopPropagation();
    if (!pollData || votedOption !== null || post.user_id === currentUserId) return;
    const updatedVotes = [...pollData.votes];
    updatedVotes[index]++;
    const updatedPoll = { ...pollData, votes: updatedVotes };
    localStorage.setItem(votedOptionKey, String(index));
    setVotedOption(index);
    try {
      const { error } = await supabase
        .from('social_posts')
        .update({ media_url: JSON.stringify(updatedPoll) })
        .eq('id', post.id);
      if (error) throw error;
      onVoteSuccess();
    } catch (err) {
      console.error("Error voting:", err);
    }
  };

  const totalPollVotes = pollData.votes.reduce((a, b) => a + b, 0);
  const hasVotedOrOwns = votedOption !== null || post.user_id === currentUserId;

  return (
    <div className="mb-4 p-4 rounded-2xl border border-slate-200 dark:border-white/5 bg-slate-50/30 dark:bg-[#1E1E1E]/10 space-y-3">
      {pollData.options.map((opt, idx) => {
        const votes = pollData!.votes[idx] || 0;
        const percentage = totalPollVotes > 0 ? Math.round((votes / totalPollVotes) * 100) : 0;
        return hasVotedOrOwns ? (
          <div key={idx} className="relative w-full p-3.5 rounded-xl border border-slate-200 dark:border-white/5 bg-slate-50/50 dark:bg-[#1E1E1E] overflow-hidden select-none font-semibold text-xs text-slate-800 dark:text-white flex items-center justify-between">
            <div className="absolute left-0 top-0 bottom-0 bg-blue-500/10 dark:bg-blue-500/15 transition-all duration-500" style={{ width: `${percentage}%` }} />
            <span className="relative z-10 flex items-center gap-2 font-bold">
              {opt} {votedOption === idx && <span className="text-[10px] text-blue-500 font-extrabold">(Your Vote)</span>}
            </span>
            <span className="relative z-10 font-extrabold text-slate-700 dark:text-slate-355">
              {percentage}% ({votes})
            </span>
          </div>
        ) : (
          <button
            key={idx}
            onClick={(e) => handleVoteOption(e, idx)}
            className="w-full text-left p-3.5 rounded-xl border-2 border-slate-200 dark:border-white/5 hover:border-blue-500 dark:hover:border-blue-600 hover:bg-blue-50/10 dark:hover:bg-blue-500/5 transition-all font-semibold text-xs text-slate-700 dark:text-[#CCC] hover:text-blue-500 select-none cursor-pointer"
          >
            {opt}
          </button>
        );
      })}
      <div className="text-[10.5px] font-bold text-slate-400 dark:text-slate-400 px-1 pt-1 flex justify-between">
        <span>Total: {totalPollVotes} vote{totalPollVotes !== 1 ? 's' : ''}</span>
        {post.user_id === currentUserId && <span className="text-blue-500">Your Poll</span>}
      </div>
    </div>
  );
}

export default function UserProfilePublic() {
  const { username } = useParams<{ username: string }>();
  const [currentUserId, setCurrentUserId] = useState<string>("");

  const [profile, setProfile] = useState<any>(null);
  const [posts, setPosts] = useState<any[]>([]);
  const [repostedPosts, setRepostedPosts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<string>("All");
  const [suggestedTraders, setSuggestedTraders] = useState<any[]>([]);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);

  // Follow/Profile Stats matching image exactly
  const [followerCount, setFollowerCount] = useState(0);
  const [followingCount, setFollowingCount] = useState(0);
  const [ownPostsCount, setOwnPostsCount] = useState(0);
  const [followedByCount, setFollowedByCount] = useState(0);
  const [followListState, setFollowListState] = useState<{ isOpen: boolean, type: 'followers' | 'following' }>({ isOpen: false, type: 'followers' });
  const [followedUsers, setFollowedUsers] = useState<Record<string, boolean>>({});

  // Dynamic calculated metrics states
  const [totalTradesCount, setTotalTradesCount] = useState<number>(0);
  const [displayWinRate, setWinRateVal] = useState<string>("0%");
  const [displayRoi, setRoiVal] = useState<string>("0.00%");
  const [displayAvgRR, setAvgRRVal] = useState<string>("0");
  const [displayStreak, setStreakVal] = useState<string>("0 Days");
  const [bestStreak, setBestStreak] = useState<number>(0);
  const [streakDots, setStreakDots] = useState<{ date: string; status: 'green' | 'red' | 'gray' }[]>([]);
  const [calendarDayMap, setCalendarDayMap] = useState<Record<string, 'green' | 'red'>>({});
  const [calendarMonth, setCalendarMonth] = useState(() => new Date());
  const [perfRange, setPerfRange] = useState<"All" | "1M" | "7D" | "1D">("All");
  const [accountBalance, setAccountBalance] = useState<number>(10000);

  const [advMetrics, setAdvMetrics] = useState<any>(calculateTradingMetrics([]));

  // Privacy Settings state
  const [privacySettings, setPrivacySettings] = useState<Record<string, any>>({
    show_location: true,
    show_winrate: true,
    show_roi: true,
    show_avg_rr: true,
    show_streak: true,
    show_trades: true,
    show_performance: true,
    show_ai_analysis: true,
    show_followers: true,
    show_calendar: true,
    is_private: false,
    account_type: 'personal' as 'personal' | 'creator' | 'business'
  });

  const [publicTrades, setPublicTrades] = useState<any[]>([]);
  const [userChannel, setUserChannel] = useState<any>(null);
  const [levelVal, setLevelVal] = useState(1);
  const [xpVal, setXpVal] = useState(0);
  const [xpRequiredVal, setXpRequiredVal] = useState(500);

  // Interaction States
  const [likedPosts, setLikedPosts] = useState<Record<string, boolean>>({});
  const [bookmarkedPosts, setBookmarkedPosts] = useState<Record<string, boolean>>({});
  const [savedPosts, setSavedPosts] = useState<any[]>([]);
  const [likesOffsets, setLikesOffsets] = useState<Record<string, number>>({});
  const [hasRequested, setHasRequested] = useState<boolean>(false);

  // Helper to check if string is a UUID
  const isUUID = (str: string) => /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(str);

  // Recompute Trading Performance in real time whenever trades, balance, or timeframe changes
  useEffect(() => {
    if (!publicTrades || publicTrades.length === 0) return;
    const now = Date.now();
    const cutoff =
      perfRange === "1D"
        ? now - 24 * 60 * 60 * 1000
        : perfRange === "7D"
        ? now - 7 * 24 * 60 * 60 * 1000
        : perfRange === "1M"
        ? now - 30 * 24 * 60 * 60 * 1000
        : 0;
    const scoped =
      cutoff > 0
        ? publicTrades.filter((t) => {
            const ts = new Date(t.closed_at || t.created_at || 0).getTime();
            return !isNaN(ts) && ts >= cutoff;
          })
        : publicTrades;
    const isIndian = profile?.preferred_market === "indian";
    const curr = isIndian ? "₹" : "$";
    const computed = calculateTradingMetrics(scoped, accountBalance || 10000, curr);
    setAdvMetrics(computed);
    if (computed?.avgRR) setAvgRRVal(computed.avgRR);
  }, [publicTrades, accountBalance, perfRange, profile?.preferred_market]);

  useEffect(() => {
    fetchProfileAndData();
  }, [username]);

  const fetchProfileAndData = async () => {
    setLoading(true);
    try {
      const rawParam = (username || '').trim();
      const cleanUsername = rawParam.replace(/^@+/, '');
      const lowerUsername = cleanUsername.toLowerCase();

      let loadedPrivacy: any = {
        show_location: true,
        show_winrate: true,
        show_roi: true,
        show_avg_rr: true,
        show_streak: true,
        show_trades: true,
        show_performance: true,
        show_ai_analysis: true,
        show_followers: true,
        show_calendar: true,
        is_private: false,
        account_type: 'personal'
      };

      // Try loading privacy settings from localStorage
      const storedPrivacyStr = localStorage.getItem(`tradifive_privacy_user_${lowerUsername}`) || localStorage.getItem(`tradifive_privacy_user_${rawParam.toLowerCase()}`);
      if (storedPrivacyStr) {
        try {
          loadedPrivacy = { ...loadedPrivacy, ...JSON.parse(storedPrivacyStr) };
        } catch (e) { }
      }

      let profileId = "";

      const isParamUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(rawParam) || /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(cleanUsername);

      const PUBLIC_PROFILE_COLS =
        'id, username, has_chosen_username, display_name, full_name, avatar_url, banner_url, cover_url, bio, location, preferred_market, trading_style, is_pro, is_verified, subscription_status, plan_type, streak_days, win_rate, total_trades, roi_all_time, avg_rr, xp_level, xp_total, show_portfolio, show_roi, show_streak, show_trades, show_winrate, created_at';

      let profileData: any = null;

      if (isParamUUID) {
        const targetId = rawParam.includes('-') ? rawParam : cleanUsername;
        const { data } = await supabase.from('profiles').select(PUBLIC_PROFILE_COLS).eq('id', targetId).maybeSingle();
        if (data) profileData = data;
      }

      if (!profileData && cleanUsername) {
        // 1. Case-insensitive lookup by username without @
        const { data: byUser } = await supabase.from('profiles').select(PUBLIC_PROFILE_COLS).ilike('username', cleanUsername).maybeSingle();
        if (byUser) {
          profileData = byUser;
        } else {
          // 2. Lookup by username with @ prefix
          const { data: byAtUser } = await supabase.from('profiles').select(PUBLIC_PROFILE_COLS).ilike('username', `@${cleanUsername}`).maybeSingle();
          if (byAtUser) {
            profileData = byAtUser;
          } else {
            // 3. Fallback lookup by display_name
            const { data: byName } = await supabase.from('profiles').select(PUBLIC_PROFILE_COLS).ilike('display_name', cleanUsername).maybeSingle();
            if (byName) {
              profileData = byName;
            } else if (!isParamUUID && rawParam) {
              // 4. Fallback lookup by raw id
              const { data: byId } = await supabase.from('profiles').select(PUBLIC_PROFILE_COLS).eq('id', rawParam).maybeSingle();
              if (byId) profileData = byId;
            }
          }
        }
      }

      if (profileData) {
        // Real profile found in database
        setProfile(profileData);
        profileId = profileData.id;

        // Try loading privacy from localStorage by id
        let finalPrivacy = loadedPrivacy;
        const idPrivacyStr = localStorage.getItem(`tradifive_privacy_${profileData.id}`);
        if (idPrivacyStr) {
          try {
            const parsed = JSON.parse(idPrivacyStr);
            finalPrivacy = { ...loadedPrivacy, ...parsed };
          } catch (e) { }
        }

        // Ensure database is_private overrides localStorage if available
        if (profileData.is_private !== undefined && profileData.is_private !== null) {
          finalPrivacy.is_private = profileData.is_private;
        }

        setPrivacySettings(finalPrivacy);

        // Fetch posts for this user
        const { data: rawPostsData, error: postsErr } = await supabase
          .from('social_posts')
          .select('*')
          .eq('user_id', profileData.id)
          .neq('post_type', 'story')
          .order('created_at', { ascending: false });
        if (!postsErr && rawPostsData) {
          const postIds = rawPostsData.map((p: any) => p.id).filter(Boolean);
          const actualLikesMap: Record<string, number> = {};
          if (postIds.length > 0) {
            const { data: postLikeRows } = await supabase
              .from('social_post_likes')
              .select('post_id')
              .in('post_id', postIds);
            (postLikeRows || []).forEach((r: any) => {
              if (r.post_id) actualLikesMap[r.post_id] = (actualLikesMap[r.post_id] || 0) + 1;
            });
          }
          let deletedSet = new Set<string>();
          try {
            const delArr = JSON.parse(localStorage.getItem('tradifive_deleted_post_ids') || '[]');
            deletedSet = new Set(delArr.map(String));
          } catch (_) {}
          const safePosts = rawPostsData.filter((p: any) => p && !deletedSet.has(String(p.id))).map((p: any) => ({
            ...p,
            like_count: Math.max(Number(p.like_count ?? 0), actualLikesMap[p.id] || 0),
            profiles: p.profiles || profileData
          }));
          setPosts(safePosts);
          setOwnPostsCount(safePosts.length);
        } else {
          setPosts([]);
          setOwnPostsCount(0);
        }

        // Fetch reposts for this user
        try {
          const { data: repostRows } = await supabase
            .from('social_post_reposts')
            .select('post_id, created_at, social_posts(*)')
            .eq('user_id', profileData.id)
            .order('created_at', { ascending: false });

          if (Array.isArray(repostRows) && repostRows.length > 0) {
            const rawReposted = repostRows
              .filter((r: any) => r.social_posts)
              .map((r: any) => ({
                ...r.social_posts,
                _isRepostEntry: true,
                _repostedAt: r.created_at || r.social_posts.created_at,
              }));
            const rAuthorIds = Array.from(new Set(rawReposted.map((p: any) => p.user_id).filter(Boolean)));
            const rProfMap: Record<string, any> = {};
            if (rAuthorIds.length > 0) {
              const { data: rProfs } = await supabase
                .from('profiles')
                .select('id, first_name, last_name, avatar_url, username, display_name, bio, banner_url')
                .in('id', rAuthorIds);
              (rProfs || []).forEach((pr: any) => { rProfMap[pr.id] = pr; });
            }
            setRepostedPosts(
              rawReposted.map((p: any) => ({
                ...p,
                profiles: rProfMap[p.user_id] || null,
              }))
            );
          } else {
            setRepostedPosts([]);
          }
        } catch {
          setRepostedPosts([]);
        }

        // Fetch channel for this user
        const { data: channelData } = await supabase
          .from('channels')
          .select('*')
          .eq('created_by', profileData.id)
          .maybeSingle();
        setUserChannel(channelData);

        // Fetch bookmarks for this user
        const { data: rawBookmarksData, error: bookmarksErr } = await supabase
          .from('social_post_bookmarks')
          .select('post_id, social_posts(*)')
          .eq('user_id', profileData.id);
        if (!bookmarksErr && rawBookmarksData) {
          const bookmarkMap: Record<string, boolean> = JSON.parse(localStorage.getItem("fialgo_local_bookmarks") || "{}");
          rawBookmarksData.forEach((b: any) => { bookmarkMap[b.post_id] = true; });
          setBookmarkedPosts(bookmarkMap);
          const rawSaved = rawBookmarksData.map((b: any) => b.social_posts).filter(Boolean);
          const authorIds = Array.from(new Set(rawSaved.map((p: any) => p.user_id).filter(Boolean)));
          let profMap: Record<string, any> = {};
          if (authorIds.length > 0) {
            const { data: profs } = await supabase.from('profiles').select('id, first_name, last_name, avatar_url, username, display_name, bio, banner_url').in('id', authorIds);
            if (profs) profs.forEach((pr: any) => { profMap[pr.id] = pr; });
          }
          const parsedSavedPosts = rawSaved.map((p: any) => ({
            ...p,
            profiles: profMap[p.user_id] || null
          }));
          setSavedPosts(parsedSavedPosts);
        } else {
          const bookmarkMap: Record<string, boolean> = JSON.parse(localStorage.getItem("fialgo_local_bookmarks") || "{}");
          setBookmarkedPosts(bookmarkMap);
        }
      } else {
        // User not found in database — show generic placeholder profile
        const placeholderProfile = {
          id: 'not-found',
          display_name: isUUID(cleanUsername) ? "Unknown Trader" : (cleanUsername ? cleanUsername.charAt(0).toUpperCase() + cleanUsername.slice(1) : "Unknown Trader"),
          username: isUUID(cleanUsername) ? "unknown" : (cleanUsername || "unknown"),
          bio: "This trader hasn't set up their profile yet.",
          avatar_url: "/default-avatar.svg",
          banner_url: "/default-cover.png",
          location: "",
          country: "",
          country_emoji: "🌍"
        };
        setProfile(placeholderProfile);
        profileId = placeholderProfile.id;
        setPrivacySettings(loadedPrivacy);
        setPosts([]);
        setOwnPostsCount(0);
      }

      // Fetch Trades for stats calculations (only for real DB profiles)
      if (profileId && profileId !== 'not-found' && !profileId.startsWith('mock-')) {
        const { count: followers } = await supabase
          .from('social_follows')
          .select('*', { count: 'exact', head: true })
          .eq('following_id', profileId);

        const { count: following } = await supabase
          .from('social_follows')
          .select('*', { count: 'exact', head: true })
          .eq('follower_id', profileId);

        if (followers !== null) setFollowerCount(followers);
        if (following !== null) setFollowingCount(following);

        const { data: { user: currentUser } } = await supabase.auth.getUser();
        if (currentUser) {
          setCurrentUserId(currentUser.id);
          const { data: followRecord } = await supabase
            .from('social_follows')
            .select('*')
            .eq('follower_id', currentUser.id)
            .eq('following_id', profileId)
            .maybeSingle();

          // Fetch all follows of current user
          const { data: allFollows } = await supabase
            .from('social_follows')
            .select('following_id')
            .eq('follower_id', currentUser.id);

          const map: Record<string, boolean> = { [profileId]: !!followRecord };
          if (allFollows) {
            allFollows.forEach((f: any) => {
              map[f.following_id] = true;
            });
          }
          setFollowedUsers(map);

          // Check if a follow request is pending
          if (profileId !== currentUser.id && profileId !== 'not-found' && !profileId.startsWith('mock-')) {
            const { data: requestRecord } = await supabase
              .from('social_follow_requests')
              .select('id')
              .eq('requester_id', currentUser.id)
              .eq('target_id', profileId)
              .maybeSingle();

            if (requestRecord) {
              setHasRequested(true);
            } else {
              setHasRequested(false);
            }

            // Record profile visit for Big-Tech "Suggestions for You" (profile visitor tracking)
            try {
              const vKey = `tradifive_profile_views_${profileId}`;
              const prev = JSON.parse(localStorage.getItem(vKey) || '[]');
              const filtered = Array.isArray(prev) ? prev.filter((p: any) => p && p.viewer_id !== currentUser.id) : [];
              filtered.unshift({
                viewer_id: currentUser.id,
                viewed_at: new Date().toISOString()
              });
              localStorage.setItem(vKey, JSON.stringify(filtered.slice(0, 30)));
            } catch (_) {}

            // Send profile view notification to target user
            supabase.from('notifications').insert({
              user_id: profileId,
              type: 'profile_view',
              title: 'Profile Visitor',
              message: 'viewed your profile',
              metadata: {
                viewer_id: currentUser.id,
                viewed_at: new Date().toISOString()
              }
            }).then(() => {}).catch(() => {});
          }

          // Fetch Liked Posts
          const { data: likedData } = await supabase
            .from('social_post_likes')
            .select('post_id')
            .eq('user_id', currentUser.id);
          if (likedData) {
            const likedMap: Record<string, boolean> = {};
            likedData.forEach(item => { likedMap[item.post_id] = true; });
            setLikedPosts(likedMap);
          }

          // Fetch Suggested Traders from database (users other than logged-in user)
          const { data: sugData } = await supabase
            .from('profiles')
            .select('id, display_name, username, avatar_url, win_rate, bio')
            .neq('id', currentUser.id)
            .limit(10);
          if (sugData) {
            // Filter out placeholder/mock profiles
            const realTraders = sugData.filter((p: any) => {
              const name = (p.display_name || '').trim().toLowerCase();
              return name.length > 0 && !PLACEHOLDER_NAMES.includes(name);
            }).slice(0, 5);
            setSuggestedTraders(realTraders);
          }
        }

        const [tradesRes, mt5Res, indianRes, brokerRes, riskRes] = await Promise.all([
          supabase.from('trades').select('*').eq('user_id', profileId).order('closed_at', { ascending: false }),
          supabase.from('mt5_accounts').select('balance').eq('user_id', profileId).maybeSingle(),
          supabase.from('indian_broker_accounts').select('balance').eq('user_id', profileId).maybeSingle(),
          supabase.from('broker_connections').select('balance').eq('user_id', profileId).eq('connection_status', 'active').maybeSingle(),
          supabase.from('user_risk_configs').select('target_capital').eq('user_id', profileId).maybeSingle(),
        ]);

        const isIndian = profileData?.preferred_market === 'indian';
        const currencySymbol = isIndian ? '₹' : '$';

        let detectedBalance = 0;
        if (isIndian) {
          detectedBalance = Number(indianRes.data?.balance) || Number((brokerRes.data as any)?.balance) || 0;
        } else {
          detectedBalance = Number(mt5Res.data?.balance) || 0;
        }

        if (detectedBalance < 50) {
          if (Number(riskRes.data?.target_capital) >= 50) {
            detectedBalance = Number(riskRes.data?.target_capital);
          } else if (Number(mt5Res.data?.balance) >= 50) {
            detectedBalance = Number(mt5Res.data?.balance);
          } else if (Number(indianRes.data?.balance) >= 50) {
            detectedBalance = Number(indianRes.data?.balance);
          } else {
            detectedBalance = isIndian ? 100000 : 10000;
          }
        }

        const safeBalance = Math.max(100, detectedBalance);
        setAccountBalance(safeBalance);

        // Deduplicate trades
        const rawTradesData = tradesRes.data || [];
        const uniqueMap = new Map();
        rawTradesData.forEach((t: any) => {
          const key = t.ticket || t.id;
          if (!uniqueMap.has(key)) {
            uniqueMap.set(key, t);
          }
        });
        const tradesData = Array.from(uniqueMap.values());

        if (tradesData && tradesData.length > 0) {
          const total = tradesData.length;
          const wins = tradesData.filter((t: any) => Number(t.profit) > 0).length;
          const wr = total > 0 ? Math.round((wins / total) * 100) : 0;
          const pnlSum = tradesData.reduce((acc: number, t: any) => acc + Number(t.profit || 0), 0);

          setTotalTradesCount(total);
          setWinRateVal(`${wr}%`);

          let currentStreak = 0;
          const sortedTrades = [...tradesData].sort((a: any, b: any) => new Date(b.closed_at || b.created_at).getTime() - new Date(a.closed_at || a.created_at).getTime());
          for (const t of sortedTrades) {
            if (Number(t.profit) > 0) {
              currentStreak++;
            } else {
              break;
            }
          }
          setStreakVal(`${currentStreak} Day${currentStreak !== 1 ? 's' : ''}`);

          let best = 0;
          let runLen = 0;
          const chronoTrades = [...tradesData].sort((a: any, b: any) => new Date(a.closed_at || a.created_at).getTime() - new Date(b.closed_at || b.created_at).getTime());
          for (const t of chronoTrades) {
            if (Number(t.profit) > 0) { runLen++; if (runLen > best) best = runLen; } else { runLen = 0; }
          }
          setBestStreak(best);

          const today = new Date();
          const dailyPnl: Record<string, number> = {};
          for (const t of tradesData) {
            const d = new Date(t.closed_at || t.created_at);
            if (!isNaN(d.getTime())) {
              const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
              dailyPnl[key] = (dailyPnl[key] || 0) + Number(t.profit || 0);
            }
          }
          const dots: { date: string; status: 'green' | 'red' | 'gray' }[] = [];
          for (let i = 14; i >= 0; i--) {
            const d = new Date(today);
            d.setDate(d.getDate() - i);
            const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
            if (dailyPnl[key] !== undefined) {
              dots.push({ date: key, status: dailyPnl[key] > 0 ? 'green' : 'red' });
            } else {
              dots.push({ date: key, status: 'gray' });
            }
          }
          setStreakDots(dots);

          const calMap: Record<string, 'green' | 'red'> = {};
          for (const [key, pnl] of Object.entries(dailyPnl)) {
            calMap[key] = pnl > 0 ? 'green' : 'red';
          }
          setCalendarDayMap(calMap);

          const roiPercent = safeBalance > 0 ? (pnlSum / safeBalance) * 100 : 0;
          setRoiVal((pnlSum >= 0 ? "+" : "") + roiPercent.toFixed(2) + "%");
          setPublicTrades(tradesData);
          const computed = calculateTradingMetrics(tradesData, safeBalance, currencySymbol);
          setAdvMetrics(computed);
          if (computed?.avgRR) setAvgRRVal(computed.avgRR);
        } else if (profileData && (profileData.total_trades > 0 || profileData.win_rate !== null || profileData.roi_all_time !== null)) {
          // If trades table is protected by RLS, display the user's authentic verified stats from profiles table
          const total = profileData.total_trades || 0;
          const wr = profileData.win_rate !== null ? `${profileData.win_rate}%` : "0%";
          const roiNum = profileData.roi_all_time || 0;
          const roiSign = roiNum >= 0 ? "+" : "";
          const roiStr = `${roiSign}${roiNum.toFixed(2)}%`;
          const avgRR = profileData.avg_rr ? `${profileData.avg_rr.toFixed(2)}R` : "1.00R";
          const streak = profileData.streak_days ? `${profileData.streak_days} Day${profileData.streak_days !== 1 ? 's' : ''}` : "0 Days";

          setTotalTradesCount(total);
          setWinRateVal(wr);
          setRoiVal(roiStr);
          setAvgRRVal(avgRR);
          setStreakVal(streak);
          setBestStreak(profileData.streak_days || 0);

          setAdvMetrics({
            profitFactor: "——",
            expectancy: "+1.00R",
            maxDrawdown: "0.00%",
            consistencyScore: profileData.win_rate || 50,
            consistencyDisplay: profileData.win_rate ? `${profileData.win_rate}%` : "—",
            emotionalDiscipline: 85,
            revengeRisk: "Low",
            confidenceScore: profileData.win_rate || 50,
            bestSession: "London (3AM - 11AM)",
            suggestedImprovement: "Keep up the good work!",
            totalPnl: 0,
            formattedPnl: roiStr,
            totalPnlPercent: roiStr,
            avgRR,
            chartPath: "M0,32 Q25,26 50,20 T75,14 T100,8",
            totalTrades: total,
          });
        } else {
          setTotalTradesCount(0);
          setWinRateVal("0%");
          setStreakVal("0 Days");
          setBestStreak(0);
          setStreakDots([]);
          setCalendarDayMap({});
          setRoiVal("0.00%");
          setPublicTrades([]);
          setAdvMetrics(calculateTradingMetrics([], safeBalance, currencySymbol));
        }
      } else {
        setTotalTradesCount(0);
        setWinRateVal("0%");
        setStreakVal("0 Days");
        setRoiVal("0.00%");
        setPublicTrades([]);
      }

      // Load gamification stats for this target user
      if (username && currentUserId) {
        // Check if viewing own profile
        const { data: currentProfile } = await supabase
          .from('profiles')
          .select('username')
          .eq('id', currentUserId)
          .maybeSingle();

        const isSelf = Boolean(
          (currentUserId && profileId && currentUserId === profileId) ||
          (currentProfile?.username && cleanUsername && currentProfile.username.toLowerCase() === cleanUsername.toLowerCase())
        );
        if (isSelf) {
          const selfGam = localStorage.getItem("tradifive_gamification_state");
          if (selfGam) {
            try {
              const parsed = JSON.parse(selfGam);
              setLevelVal(parsed.level || 1);
              setXpVal(parsed.xp || 0);
              setXpRequiredVal(parsed.xp_required || 1000);
            } catch (e) { }
          }
        } else {
          // Use actual persisted level from profile (default 1, never fabricate random level)
          const actualLevel = Number(profileData?.xp_level) || 1;
          setLevelVal(actualLevel);
          setXpVal(Number(profileData?.xp_total) || 0);
          setXpRequiredVal(Math.floor(500 * Math.pow(actualLevel, 1.2)));
        }
      }

    } catch (err) {
      console.error(err);
      setPosts([]);
      setPublicTrades([]);
      setTotalTradesCount(0);
      setWinRateVal("0%");
      setStreakVal("0 Days");
      setRoiVal("0.00%");
    } finally {
      setLoading(false);
    }
  };

  const toggleFollowUser = useCallback(async (targetUserId: string, targetName: string) => {
    // Block follows on placeholder/non-DB profiles
    if (!targetUserId || targetUserId === 'not-found' || targetUserId.startsWith('mock-')) {
      toast.error("This user hasn't set up their profile yet.");
      return;
    }

    const { data: { user: currentUser } } = await supabase.auth.getUser();
    if (!currentUser) {
      toast.error("Please login to follow traders.");
      return;
    }
    if (targetUserId === currentUser.id) {
      toast.error("You cannot follow yourself.");
      return;
    }

    const isFollowing = followedUsers[targetUserId] || false;

    try {
      if (isFollowing) {
        // Unfollow
        setFollowedUsers(prev => ({ ...prev, [targetUserId]: false }));
        if (targetUserId === profile?.id) {
          setFollowerCount(prev => Math.max(0, prev - 1));
        }
        const { error } = await supabase
          .from('social_follows')
          .delete()
          .eq('follower_id', currentUser.id)
          .eq('following_id', targetUserId);
        if (error) throw error;
        toast.info(`Unfollowed ${targetName}`);
      } else if (hasRequested && targetUserId === profile?.id) {
        // Cancel pending request
        setHasRequested(false);
        const { error } = await supabase
          .from('social_follow_requests')
          .delete()
          .eq('requester_id', currentUser.id)
          .eq('target_id', targetUserId);
        if (error) throw error;
        toast.info("Follow request cancelled");
      } else {
        // Try to follow
        // We only use the local privacy settings if we are on their page
        const isTargetPrivate = targetUserId === profile?.id ? privacySettings.is_private : false;

        if (isTargetPrivate) {
          // Send follow request
          setHasRequested(true);
          const { error } = await supabase
            .from('social_follow_requests')
            .insert([{ requester_id: currentUser.id, target_id: targetUserId }]);
          if (error) throw error;
          toast.success("Follow request sent");

          // Notify target user
          const myName = currentUser.user_metadata?.full_name || currentUser.user_metadata?.username || currentUser.email?.split('@')[0] || 'A trader';
          supabase.from('notifications').insert([{
            user_id: targetUserId,
            type: 'FOLLOW_REQUEST',
            title: 'Follow Request',
            message: `${myName} requested to follow you.`,
            priority: 'normal',
            is_read: false,
            metadata: {
              sender_id: currentUser.id,
              sender_name: myName,
              sender_username: currentUser.user_metadata?.username || currentUser.email?.split('@')[0],
              sender_avatar: currentUser.user_metadata?.avatar_url || null
            }
          }]).then(() => {});
        } else {
          // Direct follow
          setFollowedUsers(prev => ({ ...prev, [targetUserId]: true }));
          if (targetUserId === profile?.id) {
            setFollowerCount(prev => prev + 1);
          }
          const { error } = await supabase
            .from('social_follows')
            .insert([{ follower_id: currentUser.id, following_id: targetUserId }]);
          if (error) throw error;
          toast.success(`Followed ${targetName}`);

          // Trigger instant real-time notification
          const myName = currentUser.user_metadata?.full_name || currentUser.user_metadata?.username || currentUser.email?.split('@')[0] || 'A trader';
          const myUsername = currentUser.user_metadata?.username || currentUser.email?.split('@')[0];
          const myAvatar = currentUser.user_metadata?.avatar_url || null;

          supabase.from('notifications').insert([{
            user_id: targetUserId,
            type: 'FOLLOW',
            title: 'New Follower',
            message: `${myName} started following you!`,
            priority: 'normal',
            is_read: false,
            metadata: {
              sender_id: currentUser.id,
              sender_username: myUsername,
              sender_name: myName,
              sender_avatar: myAvatar,
              action: 'follow_back'
            }
          }]).then(() => {});
        }
      }
    } catch (err: any) {
      console.error("Error toggling follow:", err);
      toast.error("Failed to update follow status.");
      // The optimistic UI updates would be slightly complex to fully revert here reliably 
      // without refreshing, but a full reload isn't needed usually.
    }
  }, [followedUsers, hasRequested, profile?.id, privacySettings.is_private]);

  const handleFollowStatClick = (type) => {
    if (!profile?.id || profile.id === 'not-found' || profile.id.startsWith('mock-')) return;
    const isOwnProfile = currentUserId === profile.id;
    const isPrivate = privacySettings.is_private;
    const isFollowing = followedUsers[profile.id];
    if (!isOwnProfile && isPrivate && !isFollowing) {
      toast.error(`This account is private. Follow to see their ${type}.`);
      return;
    }
    setFollowListState({ isOpen: true, type });
  };

  const navigate = useNavigate();

  const handleStartConversation = async () => {
    try {
      const { data: { user: authUser } } = await supabase.auth.getUser();
      if (!authUser) { toast.error("Please log in to send messages."); return; }
      const targetId = profile?.id;
      if (!targetId || targetId === 'not-found' || targetId.startsWith('mock-')) {
        toast.error("This user hasn't set up their profile yet."); return;
      }
      if (authUser.id === targetId) { toast.error("You cannot message yourself."); return; }
      // Block if private and NOT a confirmed follower.
      // hasRequested=true = pending request only, NOT approved yet.
      const isPrivate = privacySettings.is_private;
      const isActuallyFollowing = followedUsers[targetId] === true;
      if (isPrivate && !isActuallyFollowing) {
        if (hasRequested) {
          toast.error("Your follow request is still pending. You can message them once they accept.");
        } else {
          toast.error("This account is private. Follow them first to send a message.");
        }
        return;
      }
      const user1_id = authUser.id < targetId ? authUser.id : targetId;
      const user2_id = authUser.id > targetId ? authUser.id : targetId;
      const { data: existing } = await supabase
        .from('dm_conversations').select('id, last_message_id')
        .eq('user1_id', user1_id).eq('user2_id', user2_id).maybeSingle();
      if (existing?.last_message_id) {
        navigate(`/inbox?conv=${existing.id}&partnerId=${targetId}&focus=true`);
        return;
      }
      const { data: existingReversed } = await supabase
        .from('dm_conversations').select('id, last_message_id')
        .eq('user1_id', user2_id).eq('user2_id', user1_id).maybeSingle();
      if (existingReversed?.last_message_id) {
        navigate(`/inbox?conv=${existingReversed.id}&partnerId=${targetId}&focus=true`);
        return;
      }
      // Do NOT pre-create an empty dm_conversations row before a message is actually sent.
      // Inbox creates & displays the conversation only once the user sends their first message.
      navigate(`/inbox?partnerId=${targetId}&focus=true`);
    } catch (err) {
      console.error('Error starting conversation:', err);
      navigate('/inbox');
    }
  };

  const handleLikePost = useCallback(async (postId) => {
    if (!currentUserId) { toast.error("Please log in to like posts."); return; }
    const isCurrentlyLiked = likedPosts[postId] || false;
    const nextLiked = !isCurrentlyLiked;
    setLikedPosts(prev => ({ ...prev, [postId]: nextLiked }));
    setLikesOffsets(prev => ({ ...prev, [postId]: (prev[postId] || 0) + (nextLiked ? 1 : -1) }));
  }, [currentUserId, likedPosts]);

  const handleBookmarkPost = useCallback(async (postId) => {
    if (!currentUserId) { toast.error("Please log in to bookmark posts."); return; }
    const isCurrentlyBookmarked = bookmarkedPosts[postId] || false;
    const nextBookmarked = !isCurrentlyBookmarked;
    setBookmarkedPosts(prev => {
      const next = { ...prev, [postId]: nextBookmarked };
      localStorage.setItem("fialgo_local_bookmarks", JSON.stringify(next));
      return next;
    });

    try {
      if (nextBookmarked) {
        await supabase.from('social_post_bookmarks').insert([{ post_id: postId, user_id: currentUserId }]);
        toast.success("Post saved to bookmarks!");
      } else {
        await supabase.from('social_post_bookmarks').delete().eq('post_id', postId).eq('user_id', currentUserId);
        toast.info("Post removed from bookmarks.");
      }
      const { data: postData } = await supabase.from('social_posts').select('bookmark_count').eq('id', postId).single();
      const currentCount = postData?.bookmark_count || 0;
      const newCount = nextBookmarked ? currentCount + 1 : Math.max(0, currentCount - 1);
      await supabase.from('social_posts').update({ bookmark_count: newCount }).eq('id', postId);

      // Refresh saved posts list!
      const savedPostsRes = await supabase
        .from('social_post_bookmarks')
        .select('post_id, social_posts(*)')
        .eq('user_id', currentUserId);
      if (savedPostsRes.data) {
        const rawSaved = savedPostsRes.data.map((b: any) => b.social_posts).filter(Boolean);
        const authorIds = Array.from(new Set(rawSaved.map((p: any) => p.user_id).filter(Boolean)));
        let profMap: Record<string, any> = {};
        if (authorIds.length > 0) {
          const { data: profs } = await supabase.from('profiles').select('id, first_name, last_name, avatar_url, username, display_name, bio, banner_url').in('id', authorIds);
          if (profs) profs.forEach((pr: any) => { profMap[pr.id] = pr; });
        }
        const parsedSavedPosts = rawSaved.map((p: any) => ({
          ...p,
          profiles: profMap[p.user_id] || null
        }));
        setSavedPosts(parsedSavedPosts);
      }
    } catch (err) { console.error("Error toggling bookmark:", err); }
  }, [currentUserId, bookmarkedPosts]);

  const formatCount = (baseVal, offset) => {
    const total = Math.max(0, baseVal + offset);
    if (total >= 1000) return (total / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
    return total.toString();
  };

  const headerActions = (
    <div className="flex items-center gap-4">
    </div>
  );

  const handleVote = useCallback(async (postId, updatedMediaUrl) => {
    try {
      await supabase.from('social_posts').update({ media_url: updatedMediaUrl }).eq('id', postId);
      setPosts(prev => prev.map(p => p.id === postId ? { ...p, media_url: updatedMediaUrl } : p));
    } catch (error) {
      console.error("Error saving vote:", error);
    }
  }, []);

  const handleDeletePost = useCallback(async (postId: any) => {
    const postIdStr = String(postId);
    setPosts(prev => prev.filter(p => String(p.id) !== postIdStr));

    try {
      const localPosts = JSON.parse(localStorage.getItem('fialgo_local_posts') || '[]');
      const updatedLocal = localPosts.filter((p: any) => String(p.id) !== postIdStr);
      localStorage.setItem('fialgo_local_posts', JSON.stringify(updatedLocal));

      localStorage.removeItem('home_cache_feeds');

      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (k && k.startsWith('prof_cache_posts_')) {
          try {
            const arr = JSON.parse(localStorage.getItem(k) || '[]');
            const filtered = arr.filter((p: any) => String(p.id) !== postIdStr);
            localStorage.setItem(k, JSON.stringify(filtered));
          } catch (_) {}
        }
      }

      const deletedIds = JSON.parse(localStorage.getItem('tradifive_deleted_post_ids') || '[]');
      if (!deletedIds.includes(postIdStr)) {
        deletedIds.push(postIdStr);
        localStorage.setItem('tradifive_deleted_post_ids', JSON.stringify(deletedIds.slice(-500)));
      }
    } catch (_) {}

    toast.success("Post deleted successfully!");

    try {
      if (!postIdStr.startsWith('local-')) {
        await Promise.allSettled([
          supabase.from('social_post_likes').delete().eq('post_id', postId),
          supabase.from('social_post_bookmarks').delete().eq('post_id', postId),
          supabase.from('social_post_comments').delete().eq('post_id', postId),
        ]);
        await supabase.from('social_posts').delete().eq('id', postId);
      }
    } catch (error) {
      console.error("Error deleting post:", error);
    }
  }, []);

  const userFeedsRender = useMemo(() => {
    const filteredPosts = activeTab === "Reposts"
      ? repostedPosts
      : activeTab === "All"
        ? [
            ...posts.map((p: any) => ({ ...p, _isRepostEntry: false, _sortTime: new Date(p.created_at || 0).getTime() })),
            ...repostedPosts.map((p: any) => ({ ...p, _isRepostEntry: true, _sortTime: new Date(p._repostedAt || p.created_at || 0).getTime() })),
          ].sort((a, b) => b._sortTime - a._sortTime)
        : posts.filter((p: any) => {
            if (activeTab === "Posts") {
              return p.media_type !== 'video' && !p.is_reply;
            } else if (activeTab === "Replies") {
              return p.is_reply || p.parent_id;
            } else if (activeTab === "Trades") {
              return p.is_trade || p.type === 'trade' || p.trade_details;
            } else if (activeTab === "Strategies") {
              return p.is_strategy || p.type === 'strategy';
            }
            return true;
          });

    if (filteredPosts.length === 0) {
      return (
        <div className="p-6 rounded-3xl border-2 border-white dark:border-white/5 bg-gradient-to-b from-[#FAFBFD] to-[#FFFFFF] dark:bg-none dark:bg-[#1E1E1E] shadow-[0_4px_7px_-5px_rgba(0,0,0,0.06),_0_0_0_2px_#E7E7E7] dark:shadow-none text-center py-12 flex flex-col items-center justify-center">
          <p className="text-slate-500 dark:text-[#999] text-sm font-bold">
            {activeTab === "Reposts" ? "No Reposts Available" : "No Posts Available"}
          </p>
        </div>
      );
    }
    return filteredPosts.map((post: any) => {
      const isLiked = likedPosts[post.id] || false;
      return (
        <div key={post._isRepostEntry ? `repost-${post.id}` : post.id}>
          {post._isRepostEntry && (
            <div className="flex items-center gap-1.5 px-4 sm:px-5 pt-2.5 -mb-1 text-[12px] font-semibold text-slate-500 dark:text-neutral-400">
              <Repeat2 size={13} className="text-emerald-500 shrink-0" />
              <span>{profile?.display_name || profile?.username || "Trader"} reposted</span>
            </div>
          )}
          <FeedCard
            feed={post}
            currentUserId={currentUserId || ""}
            followedUsers={followedUsers}
            onToggleFollow={toggleFollowUser}
            isLiked={isLiked}
            likes={Math.max(0, (post.like_count ?? post.likes_count ?? 0) + (likesOffsets[post.id] || 0))}
            onLike={handleLikePost}
            onVote={handleVote}
            onDelete={handleDeletePost}
          />
        </div>
      );
    });
  }, [posts, repostedPosts, likedPosts, followedUsers, currentUserId, likesOffsets, handleLikePost, handleVote, handleDeletePost, toggleFollowUser, activeTab, profile]);

  const savedFeedsRender = useMemo(() => {
    if (savedPosts.length === 0) {
      return (
        <div className="p-6 rounded-3xl border-2 border-white dark:border-white/5 bg-gradient-to-b from-[#FAFBFD] to-[#FFFFFF] dark:bg-none dark:bg-[#1E1E1E] shadow-[0_4px_7px_-5px_rgba(0,0,0,0.06),_0_0_0_2px_#E7E7E7] dark:shadow-none text-center py-12 flex flex-col items-center justify-center">
          <p className="text-slate-500 dark:text-[#999] text-sm font-bold">No Saved Posts Available</p>
        </div>
      );
    }
    return savedPosts.map((post: any) => {
      const isLiked = likedPosts[post.id] || false;
      return (
        <FeedCard
          key={post.id}
          feed={post}
          currentUserId={currentUserId || ""}
          followedUsers={followedUsers}
          onToggleFollow={toggleFollowUser}
          isLiked={isLiked}
          likes={Math.max(0, (post.like_count ?? post.likes_count ?? 0) + (likesOffsets[post.id] || 0))}
          onLike={handleLikePost}
          onVote={handleVote}
          onDelete={handleDeletePost}
        />
      );
    });
  }, [savedPosts, likedPosts, followedUsers, currentUserId, likesOffsets, handleLikePost, handleVote, handleDeletePost, toggleFollowUser]);

  const isLocked = privacySettings.is_private && !followedUsers[profile?.id ?? ''] && currentUserId !== profile?.id;

  const safeTradesCount = isLocked ? 0 : totalTradesCount;
  const safeWinRate = isLocked ? "0%" : displayWinRate;
  const safeRoi = isLocked ? "0.00%" : displayRoi;
  const safeAvgRR = isLocked ? "0" : displayAvgRR;
  const safeStreak = isLocked ? "0 Days" : displayStreak;

  const safeAdvMetrics = isLocked ? {
    totalPnlPercent: "+0.0%",
    chartPath: "M0,20 L100,20",
    profitFactor: "0.00",
    expectancy: "0.00",
    maxDrawdown: "0.0%",
    consistencyScore: 0,
    emotionalDiscipline: 0,
    revengeRisk: "Low",
    confidenceScore: 0,
    bestSession: "N/A",
    suggestedImprovement: "N/A"
  } : advMetrics;

  const resolvedPublicHandle = getPublicHandleDisplay(profile);
  const resolvedProfileSlug = profile ? getPublicProfileSlug(profile) : (username || "user");
  const breadcrumbLabel = resolvedPublicHandle || profile?.display_name || profile?.full_name || (!isUUID(username || '') && !/^[a-z0-9._]+_[0-9a-f]{5,6}$/i.test(username || '') ? `@${username}` : "Profile");

  return (
    <DashboardLayout breadcrumbs={[{ label: "Home", path: "/home" }, { label: breadcrumbLabel, path: `/user/${resolvedProfileSlug}` }]} headerActions={headerActions} noPadding={true}>
      <div className="w-full min-h-screen flex flex-col px-3 sm:px-6 lg:px-8 pt-4 sm:pt-6 pb-28 md:pb-10 select-none font-sans text-slate-800 dark:text-slate-100 bg-[#F7F8FA] dark:bg-[#141416]">
        <div className="max-w-4xl lg:max-w-[1440px] mx-auto w-full space-y-5">

          {/* --- UNIFIED 2-COLUMN BENTO: Left scrolls (Profile Header + Tabs/Posts), Right stays pinned/sticky (Stats + Performance + Streak + Calendar) --- */}
          <motion.div
            variants={profileContainerVariants}
            initial="hidden"
            animate="visible"
            className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start"
          >

            {/* ITEM 1: Profile Header Card (Left column row 1 on desktop; #1 on mobile) */}
            <motion.div variants={profileCardVariants} className="lg:col-span-7 xl:col-span-6 lg:col-start-1 lg:row-start-1 bg-white dark:bg-[#1A1A1E] rounded-[24px] border border-slate-200/75 dark:border-white/[0.08] shadow-[0_2px_14px_rgba(15,23,42,0.045)] dark:shadow-none relative flex flex-col">
              {/* Cover Banner */}
              <div className="h-44 sm:h-52 w-full relative">
                {/* Top-Left Back Button Overlay */}
                <button
                  type="button"
                  onClick={() => navigate(-1)}
                  className="absolute top-3.5 left-3.5 z-20 w-9 h-9 rounded-full bg-black/50 hover:bg-black/70 backdrop-blur-sm text-white flex items-center justify-center shadow-sm active:scale-95 transition-all cursor-pointer"
                  title="Go Back"
                  aria-label="Go Back"
                >
                  <ChevronLeft size={19} strokeWidth={2.2} />
                </button>

                {/* Top-Right Social Link Circles + 3-Dot Action Menu */}
                <div className="absolute top-3.5 right-3.5 z-30 flex items-center gap-2">
                  <ProfileSocialIcons profile={profile} />
                  <div className="relative">
                    <button
                      type="button"
                      onClick={() => setShowMoreMenu((prev) => !prev)}
                      className="w-9 h-9 rounded-full bg-black/50 hover:bg-black/70 backdrop-blur-sm text-white flex items-center justify-center shadow-sm active:scale-95 transition-all cursor-pointer"
                      title="More options"
                      aria-label="More options"
                      aria-expanded={showMoreMenu}
                    >
                      <MoreHorizontal size={19} strokeWidth={2.2} />
                    </button>

                    {showMoreMenu && (
                      <>
                        <div className="fixed inset-0 z-40" onClick={() => setShowMoreMenu(false)} />
                        <div className="absolute right-0 mt-2 w-48 rounded-xl bg-popover text-popover-foreground ring-1 ring-border/70 shadow-[0_12px_36px_-12px_rgba(15,23,42,0.2)] dark:shadow-[0_12px_36px_-12px_rgba(0,0,0,0.65)] z-50 p-1.5 text-left animate-in fade-in zoom-in-95 duration-150">
                          <button
                            type="button"
                            onClick={() => {
                              setShowMoreMenu(false);
                              const handle = getPublicProfileSlug(profile) || (!isUUID(username || '') ? username : profile?.id || "");
                              navigator.clipboard.writeText(`${window.location.origin}/user/${handle}`);
                              toast.success("Profile link copied");
                            }}
                            className="w-full px-3 py-2 rounded-lg text-[12.5px] font-medium text-popover-foreground hover:bg-accent hover:text-accent-foreground text-left transition-colors flex items-center gap-2.5"
                          >
                            <Link2 size={14} className="text-muted-foreground shrink-0" />
                            <span>Copy profile link</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setShowMoreMenu(false);
                              setIsShareModalOpen(true);
                            }}
                            className="w-full px-3 py-2 rounded-lg text-[12.5px] font-medium text-popover-foreground hover:bg-accent hover:text-accent-foreground text-left transition-colors flex items-center gap-2.5"
                          >
                            <Share2 size={14} className="text-muted-foreground shrink-0" />
                            <span>Share profile</span>
                          </button>
                          {!(currentUserId && profile?.id && currentUserId === profile.id) && (
                            <>
                              <button
                                type="button"
                                onClick={() => {
                                  setShowMoreMenu(false);
                                  handleStartConversation();
                                }}
                                className="w-full px-3 py-2 rounded-lg text-[12.5px] font-medium text-popover-foreground hover:bg-accent hover:text-accent-foreground text-left transition-colors flex items-center gap-2.5"
                              >
                                <MessageSquare size={14} className="text-muted-foreground shrink-0" />
                                <span>Send message</span>
                              </button>
                              <div className="my-1 h-px bg-border/60" />
                              <button
                                type="button"
                                onClick={() => {
                                  setShowMoreMenu(false);
                                  toast.success("Profile reported");
                                }}
                                className="w-full px-3 py-2 rounded-lg text-[12.5px] font-medium text-rose-600 dark:text-rose-400 hover:bg-rose-500/10 text-left transition-colors flex items-center gap-2.5"
                              >
                                <AlertTriangle size={14} className="shrink-0" />
                                <span>Report account</span>
                              </button>
                            </>
                          )}
                        </div>
                      </>
                    )}
                  </div>
                </div>

                <div className="w-full h-full overflow-hidden rounded-t-[24px] bg-slate-200 dark:bg-[#1E1E1E]">
                  {loading ? (
                    <div className="w-full h-full animate-pulse bg-slate-350 dark:bg-[#1E1E1E]" />
                  ) : !profile?.banner_url || profile.banner_url === "/default-cover.png" ? (
                    <div className="w-full h-full bg-slate-800 dark:bg-[#111318]" />
                  ) : (
                    <img
                      src={profile.banner_url}
                      alt="Cover"
                      className="w-full h-full object-cover"
                      onError={(e) => { (e.target as HTMLImageElement).src = "/default-cover.png"; }}
                    />
                  )}
                </div>
              </div>

              {/* Profile Details Area */}
              <div className="px-4 sm:px-7 pb-5 sm:pb-6 relative pt-2.5 sm:pt-3">
                {/* Top Row: Avatar on left overlapping banner, Action buttons on right */}
                <div className="flex items-end justify-between gap-2 sm:gap-4">
                  {/* Left: Avatar container overlapping cover */}
                  <div className="relative -mt-12 sm:-mt-16 shrink-0 z-20">
                    <div className="w-20 h-20 sm:w-28 sm:h-28 rounded-full border-4 border-white dark:border-[#1A1A1E] overflow-hidden bg-white dark:bg-[#1E1E1E] relative shadow-sm">
                      {loading ? (
                        <div className="w-full h-full animate-pulse bg-slate-200 dark:bg-slate-700" />
                      ) : (
                        <img
                          src={profile?.avatar_url || "/default-avatar.svg"}
                          alt="Avatar"
                          className="w-full h-full object-cover"
                          onError={(e) => { (e.target as HTMLImageElement).src = "/default-avatar.svg"; }}
                        />
                      )}
                    </div>
                  </div>

                  {/* Right: Action Buttons */}
                  <div className="flex items-center gap-1.5 sm:gap-2.5 pb-0.5 sm:pb-1 flex-nowrap justify-end shrink-0">
                    {currentUserId && profile?.id && currentUserId === profile.id ? (
                      <button
                        type="button"
                        onClick={() => navigate('/settings?tab=profiles')}
                        className="flex items-center justify-center gap-1.5 px-4 sm:px-5 py-1.5 sm:py-2 rounded-full text-[12.5px] sm:text-[13.5px] font-semibold whitespace-nowrap tactile-white-pill cursor-pointer select-none"
                      >
                        <IconlyEdit set="curved" primaryColor="currentColor" size={14} stroke="bold" strokeWidth={2} /> Edit profile
                      </button>
                    ) : (
                      <>
                        {/* Follow button */}
                        <button
                          type="button"
                          onClick={() => profile?.id && toggleFollowUser(profile.id, profile.display_name)}
                          className={`flex items-center justify-center gap-1 sm:gap-1.5 px-4 sm:px-6 py-1.5 sm:py-2 rounded-full text-[12.5px] sm:text-[13.5px] font-bold whitespace-nowrap cursor-pointer select-none ${
                            followedUsers[profile?.id]
                              ? "tactile-white-pill"
                              : "tactile-black-pill"
                          }`}
                        >
                          {followedUsers[profile?.id] ? <><UserCheck size={13} strokeWidth={2.4} className="text-emerald-500" /> Following</> : (hasRequested ? <><Clock size={13} strokeWidth={2.4} /> Requested</> : "Follow")}
                        </button>

                        {/* Message button */}
                        <button
                          type="button"
                          onClick={handleStartConversation}
                          className="flex items-center justify-center gap-1 sm:gap-1.5 px-3.5 sm:px-5 py-1.5 sm:py-2 rounded-full tactile-white-pill text-[12.5px] sm:text-[13.5px] font-bold whitespace-nowrap cursor-pointer select-none"
                        >
                          <MessageSquare size={13} strokeWidth={2.4} /> Message
                        </button>

                        {/* Channel button (conditional) */}
                        {userChannel && (
                          <Link to={`/channel/${userChannel.id}`} className="hidden sm:flex items-center justify-center gap-1.5 px-4 py-2 rounded-full tactile-white-pill text-[13px] font-bold whitespace-nowrap select-none">
                            <Radio size={14} /> Channel
                          </Link>
                        )}
                      </>
                    )}
                  </div>
                </div>

                {/* Profile Identity & Info (Clean Twitter/X Layout) */}
                <div className="mt-3 text-left">
                  <div className="flex items-center gap-2 flex-wrap">
                    <h1 className="text-[20px] sm:text-[22px] font-bold text-slate-900 dark:text-white leading-tight tracking-tight inline-flex items-center gap-1.5">
                      {loading ? (
                        <div className="h-7 w-44 bg-slate-200 dark:bg-slate-700 animate-pulse rounded-lg" />
                      ) : (
                        <>
                          <span>{profile?.display_name || profile?.full_name || (!isUUID(username || '') ? username : "Anonymous Trader")}</span>
                          {isEliteOrVerified(profile) && <VerifiedBadge size={18} />}
                        </>
                      )}
                    </h1>
                    {levelVal > 1 && (
                      <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/[0.07] text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-white/10 shrink-0 tabular-nums">
                        Level {levelVal}
                      </span>
                    )}
                  </div>

                  {/* @Handle directly underneath Display Name */}
                  {resolvedPublicHandle && (
                    <p className="text-[14px] text-slate-500 dark:text-neutral-400 mt-0.5 leading-snug">
                      {resolvedPublicHandle}
                    </p>
                  )}

                  {/* Bio */}
                  {profile?.bio && (
                    <p className="text-[14px] text-slate-800 dark:text-slate-200 leading-relaxed mt-3 max-w-2xl whitespace-pre-wrap">
                      {profile.bio}
                    </p>
                  )}

                  {/* Twitter-style Location & Joined Date Row */}
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[13.5px] text-slate-500 dark:text-neutral-400 mt-2.5">
                    {profile?.location && (
                      <span className="inline-flex items-center gap-1.5">
                        <MapPin size={14} className="shrink-0 text-slate-400 dark:text-neutral-500" />
                        <span>{profile.location}</span>
                      </span>
                    )}
                    <span className="inline-flex items-center gap-1.5">
                      <Calendar size={14} className="shrink-0 text-slate-400 dark:text-neutral-500" />
                      <span>
                        Joined{" "}
                        {profile?.created_at
                          ? new Date(profile.created_at).toLocaleDateString("en-US", {
                              month: "long",
                              year: "numeric",
                            })
                          : "November 2026"}
                      </span>
                    </span>
                  </div>

                  {/* Following & Followers counts */}
                  <div className="flex items-center gap-4 text-[13.5px] text-slate-500 dark:text-neutral-400 mt-2.5 select-none">
                    <span onClick={() => handleFollowStatClick('following')} className="cursor-pointer hover:underline">
                      <strong className="text-slate-900 dark:text-white font-bold tabular-nums">{Math.max(0, followingCount)}</strong>{" "}
                      Following
                    </span>
                    <span onClick={() => handleFollowStatClick('followers')} className="cursor-pointer hover:underline">
                      <strong className="text-slate-900 dark:text-white font-bold tabular-nums">{Math.max(0, followerCount)}</strong>{" "}
                      Followers
                    </span>
                  </div>

                  {/* Trading Style Tags */}
                  {profile?.trading_style && (
                    <div className="flex flex-wrap items-center gap-2 mt-3">
                      {profile.trading_style.split(',').map((tag: string, idx: number) => (
                        <span key={idx} className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11.5px] font-medium bg-slate-100/80 dark:bg-white/[0.06] text-slate-700 dark:text-slate-300 border border-slate-200/70 dark:border-white/10">
                          {tag.trim()}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </motion.div>

            {/* ITEM 2: Pinned Right Analytics Column (Right column on desktop; sticky) */}
            <div className="lg:col-span-5 xl:col-span-6 lg:col-start-8 xl:col-start-7 lg:row-start-1 lg:row-span-2 lg:sticky lg:top-4 flex flex-col gap-4 min-w-0">

              {/* --- QUICK STATS: COMPACT 1-LINE ROW --- */}
              {(() => {
                const winRateNum = parseFloat(String(safeWinRate).replace(/[^0-9.-]/g, "")) || 0;
                const roiNum = parseFloat(String(safeRoi).replace(/[^0-9.-]/g, "")) || 0;
                const avgRRNum = parseFloat(String(safeAvgRR).replace(/[^0-9.-]/g, "")) || 0;
                const streakNum = parseInt(String(safeStreak).replace(/[^0-9-]/g, ""), 10) || 0;

                const visibleCards = [
                  { title: "Trades", shortTitle: "Trades", value: <AnimatedNumber value={safeTradesCount} duration={850} format={(v) => Math.round(v).toLocaleString()} />, isHidden: (!privacySettings.show_trades || isLocked), icon: <IconlyGraph set="curved" primaryColor="currentColor" size={12} stroke="bold" strokeWidth={2} className="text-blue-500" />, color: "bg-blue-500/10 text-blue-600" },
                  { title: "Win Rate", shortTitle: "Win Rate", value: <><AnimatedNumber value={winRateNum} duration={850} delay={50} />%</>, isHidden: (!privacySettings.show_winrate || isLocked), icon: <IconlyShieldDone set="curved" primaryColor="currentColor" size={12} stroke="bold" strokeWidth={2} className="text-emerald-500" />, color: "bg-emerald-500/10 text-emerald-600" },
                  { title: "Net ROI", shortTitle: "ROI", value: <><AnimatedNumber value={roiNum} duration={850} delay={100} format={(v) => `${v > 0 ? "+" : ""}${v.toFixed(2)}%`} /></>, isHidden: (!privacySettings.show_roi || isLocked), icon: <IconlyActivity set="curved" primaryColor="currentColor" size={12} stroke="bold" strokeWidth={2} className="text-emerald-500" />, color: "bg-emerald-500/10 text-emerald-600", highlighted: true },
                  { title: "Avg RR", shortTitle: "Avg RR", value: <><AnimatedNumber value={avgRRNum} duration={850} delay={140} format={(v) => `${v.toFixed(2)}R`} /></>, isHidden: (!privacySettings.show_avg_rr || isLocked), icon: <Target size={12} className="text-purple-500" />, color: "bg-purple-500/10 text-purple-600" },
                  { title: "Streak", shortTitle: "Streak", value: <><AnimatedNumber value={streakNum} duration={800} delay={180} /> {streakNum === 1 ? "Day" : "Days"}</>, isHidden: (!privacySettings.show_streak || isLocked), icon: <Flame size={12} className="text-orange-500" />, color: "bg-orange-500/10 text-orange-600" }
                ].filter(card => !card.isHidden);

                if (visibleCards.length === 0) return null;

                return (
                  <div
                    className="grid gap-1.5 sm:gap-3 w-full"
                    style={{ gridTemplateColumns: `repeat(${visibleCards.length}, minmax(0, 1fr))` }}
                  >
                    {visibleCards.map((card, idx) => (
                      <motion.div
                        variants={profileCardVariants}
                        key={idx}
                        className="py-2 px-1.5 sm:py-3 sm:px-3.5 rounded-[14px] sm:rounded-[18px] bg-white dark:bg-[#1A1A1E] border border-slate-200/75 dark:border-white/[0.08] shadow-[0_2px_12px_rgba(15,23,42,0.045)] dark:shadow-none hover:-translate-y-0.5 transition-all flex flex-col justify-between min-w-0"
                      >
                        <div className="flex flex-col-reverse min-[440px]:flex-row min-[440px]:items-center justify-between gap-1 mb-1 sm:mb-1.5">
                          <span className="text-[8px] sm:text-[10px] font-bold text-slate-400 dark:text-slate-400 uppercase tracking-tight sm:tracking-wider truncate">
                            <span className="sm:hidden">{card.shortTitle}</span>
                            <span className="hidden sm:inline">{card.title}</span>
                          </span>
                          <div className={`w-5 h-5 sm:w-auto sm:h-auto p-1 sm:p-1.5 rounded-md sm:rounded-lg ${card.color} shrink-0 flex items-center justify-center`}>
                            {card.icon}
                          </div>
                        </div>
                        <p className={`text-[12.5px] sm:text-[17px] md:text-[19px] font-extrabold leading-tight font-sans tracking-tight truncate tabular-nums ${card.highlighted ? 'text-emerald-500' : 'text-slate-900 dark:text-white'}`}>
                          {card.value}
                        </p>
                      </motion.div>
                    ))}
                  </div>
                );
              })()}

              {/* --- TRADING PERFORMANCE CARD --- */}
              {!isLocked && privacySettings.show_performance !== false && (
                <motion.div variants={profileCardVariants} className="bg-white dark:bg-[#1A1A1E] p-3.5 sm:p-4 rounded-[18px] sm:rounded-[20px] border border-slate-200/75 dark:border-white/[0.08] shadow-[0_2px_12px_rgba(15,23,42,0.045)] dark:shadow-none flex flex-col gap-3">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-[11px] sm:text-[12px] font-bold text-slate-900 dark:text-white uppercase tracking-wider">Trading Performance</h3>

                    <div className="inline-flex items-center p-0.5 rounded-full bg-[#F4F5F7] dark:bg-[#2A2A2A] border border-slate-200/60 dark:border-white/10">
                      {(["All", "1M", "7D", "1D"] as const).map((range) => (
                        <button
                          key={range}
                          type="button"
                          onClick={() => setPerfRange(range)}
                          className={`px-2 py-0.5 rounded-full text-[10px] font-bold transition-all cursor-pointer select-none ${
                            perfRange === range
                              ? "bg-white dark:bg-[#1A1A1E] text-slate-900 dark:text-white shadow-xs"
                              : "text-slate-400 hover:text-slate-700 dark:hover:text-white"
                          }`}
                        >
                          {range === "All" ? "All Time" : range}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="grid grid-cols-12 gap-3 items-center">

                    {/* Left part: Total PnL Label & compact Line Chart */}
                    <div className="col-span-5 flex flex-col">
                      <span className="text-[9px] font-bold text-slate-400 uppercase tracking-wider leading-none">Total PnL</span>
                      <div className="flex items-baseline gap-1 mt-1.5 flex-wrap">
                        <span className={`text-base sm:text-lg font-extrabold tracking-tight leading-none font-sans tabular-nums ${safeAdvMetrics.totalPnl >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                          {safeAdvMetrics.formattedPnl || safeAdvMetrics.totalPnlPercent}
                        </span>
                        <span className={`text-[10px] font-bold tabular-nums ${safeAdvMetrics.totalPnl >= 0 ? 'text-emerald-500/80' : 'text-rose-500/80'}`}>
                          ({safeAdvMetrics.totalPnlPercent})
                        </span>
                      </div>

                      <div className="h-12 sm:h-14 w-full mt-2 relative">
                        <svg className={`w-full h-full filter ${safeAdvMetrics.totalPnl >= 0 ? 'drop-shadow-[0_3px_6px_rgba(59,130,246,0.2)]' : 'drop-shadow-[0_3px_6px_rgba(244,63,94,0.2)]'}`} viewBox="0 0 100 40" preserveAspectRatio="none">
                          <defs>
                            <linearGradient id="pnlGradPub" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor={safeAdvMetrics.totalPnl >= 0 ? "#3b82f6" : "#f43f5e"} stopOpacity="0.4" />
                              <stop offset="100%" stopColor={safeAdvMetrics.totalPnl >= 0 ? "#3b82f6" : "#f43f5e"} stopOpacity="0" />
                            </linearGradient>
                          </defs>
                          <path
                            d={safeAdvMetrics.chartPath}
                            fill="none"
                            stroke={safeAdvMetrics.totalPnl >= 0 ? "#3b82f6" : "#f43f5e"}
                            strokeWidth="2.5"
                            strokeLinecap="round"
                          />
                          <path
                            d={`${safeAdvMetrics.chartPath} L100,40 L0,40 Z`}
                            fill="url(#pnlGradPub)"
                          />
                          <circle cx="100" cy={safeAdvMetrics.chartPath.split(',').pop() || 3} r="3" fill={safeAdvMetrics.totalPnl >= 0 ? "#3b82f6" : "#f43f5e"} className="animate-ping" />
                          <circle cx="100" cy={safeAdvMetrics.chartPath.split(',').pop() || 3} r="2" fill={safeAdvMetrics.totalPnl >= 0 ? "#3b82f6" : "#f43f5e"} />
                        </svg>
                      </div>
                    </div>

                    {/* Right part: compact stats list */}
                    <div className="col-span-7 space-y-1.5 pl-3 sm:pl-4 border-l border-slate-200/80 dark:border-white/5">
                      {[
                        { label: "Profit Factor", value: safeAdvMetrics.profitFactor, color: "text-blue-500", icon: <BarChart2 size={11} className="text-blue-500" /> },
                        { label: "Expectancy", value: safeAdvMetrics.expectancy, color: safeAdvMetrics.expectancy.startsWith('-') ? "text-rose-500" : "text-emerald-500", icon: <TrendingUp size={11} className={safeAdvMetrics.expectancy.startsWith('-') ? "text-rose-500" : "text-emerald-500"} /> },
                        { label: "Max Drawdown", value: safeAdvMetrics.maxDrawdown, color: "text-rose-500", highlighted: true, icon: <Scale size={11} className="text-rose-500" /> },
                        { label: "Consistency", value: safeAdvMetrics.consistencyDisplay || `${safeAdvMetrics.consistencyScore}%`, color: "text-blue-500", icon: <CheckCircle2 size={11} className="text-blue-500" />, showInfo: true }
                      ].map((stat, i) => (
                        <div key={i} className="flex justify-between items-center text-[10.5px] sm:text-[11.5px] gap-1">
                          <span className="font-bold text-slate-500 dark:text-[#999] flex items-center gap-1.5 min-w-0">
                            <div className="p-1 rounded-md bg-slate-100 dark:bg-white/5 shrink-0">
                              {stat.icon}
                            </div>
                            <span className="flex items-center gap-1 font-semibold truncate">
                              {stat.label}
                              {stat.showInfo && <Info size={10} className="text-slate-400 hover:text-slate-600 cursor-pointer shrink-0" />}
                            </span>
                          </span>
                          <span className={`font-bold tracking-tight font-sans tabular-nums shrink-0 ${stat.highlighted ? 'text-rose-500' : 'text-slate-900 dark:text-[#EEE]'}`}>{stat.value}</span>
                        </div>
                      ))}
                    </div>

                  </div>
                </motion.div>
              )}

              {/* --- TRADING STREAK & CALENDAR ROW --- */}
              {!isLocked && (privacySettings.show_streak !== false || privacySettings.show_calendar !== false) && (
                <div className={`grid grid-cols-1 ${(privacySettings.show_streak !== false && privacySettings.show_calendar !== false) ? 'sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2' : ''} gap-3.5 w-full`}>

                  {/* Trading Streak Card — Structured & Balanced */}
                  {privacySettings.show_streak !== false && (() => {
                    const dots = streakDots.length > 0 ? streakDots : Array.from({ length: 15 }, () => ({ date: '', status: 'gray' as const }));
                    const winDaysCount = dots.filter(d => d.status === 'green').length;
                    const lossDaysCount = dots.filter(d => d.status === 'red').length;
                    const activeDaysCount = winDaysCount + lossDaysCount;
                    const idleDaysCount = dots.length - activeDaysCount;
                    const bestVal = Math.max(bestStreak, profile?.best_streak || 0);
                    const startDateLabel = dots.length > 0 && dots[0].date
                      ? (() => {
                          const d = new Date(dots[0].date);
                          return isNaN(d.getTime()) ? '15 Days Ago' : d.toLocaleDateString('en-US', { day: 'numeric', month: 'short' });
                        })()
                      : '15 Days Ago';

                    return (
                      <motion.div variants={profileCardVariants} className="p-3.5 sm:p-4 rounded-[18px] sm:rounded-[20px] bg-white dark:bg-[#1A1A1E] border border-slate-200/75 dark:border-white/[0.08] shadow-[0_2px_12px_rgba(15,23,42,0.045)] dark:shadow-none flex flex-col justify-between gap-3 h-full">
                        <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-white/5">
                          <h3 className="text-[11px] sm:text-[12px] font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                            <span className="p-1 rounded-md bg-orange-500/10 text-orange-500">
                              <Flame size={12} className="fill-orange-500/15" />
                            </span>
                            <span>Trading Streak</span>
                          </h3>
                          <span className="px-2 py-0.5 rounded-full bg-orange-500/10 text-orange-600 dark:text-orange-400 text-[10.5px] font-bold tabular-nums leading-none">
                            {safeStreak}
                          </span>
                        </div>

                        {/* 2-Column Streak Stat Tiles */}
                        <div className="grid grid-cols-2 gap-2.5">
                          <div className="p-2.5 sm:p-3 rounded-xl bg-slate-50/90 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.06]">
                            <span className="text-[10px] font-semibold text-slate-400 dark:text-neutral-500 uppercase tracking-wider block">
                              Current
                            </span>
                            <span className="text-[15px] sm:text-[16px] font-extrabold text-slate-900 dark:text-white tracking-tight tabular-nums mt-0.5 block">
                              {safeStreak}
                            </span>
                          </div>
                          <div className="p-2.5 sm:p-3 rounded-xl bg-slate-50/90 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.06]">
                            <span className="text-[10px] font-semibold text-slate-400 dark:text-neutral-500 uppercase tracking-wider block">
                              Best Record
                            </span>
                            <span className="text-[15px] sm:text-[16px] font-extrabold text-slate-900 dark:text-white tracking-tight tabular-nums mt-0.5 block">
                              {bestVal} Day{bestVal !== 1 ? 's' : ''}
                            </span>
                          </div>
                        </div>

                        {/* 15-Day Activity Pill Bars */}
                        <div className="p-3 rounded-xl bg-slate-50/70 dark:bg-white/[0.02] border border-slate-200/50 dark:border-white/[0.05] space-y-2.5">
                          <div className="flex items-center justify-between text-[10px] font-semibold">
                            <span className="text-slate-500 dark:text-neutral-400 uppercase tracking-wider">15-Day Pulse</span>
                            <span className="text-slate-700 dark:text-neutral-300 tabular-nums">{activeDaysCount} / 15 Active</span>
                          </div>

                          <div className="flex items-center gap-1 h-7">
                            {dots.map((dot, idx) => (
                              <span
                                key={idx}
                                title={dot.date ? `${dot.date} — ${dot.status === 'green' ? 'Profitable' : dot.status === 'red' ? 'Loss' : 'No Trade'}` : 'No Trade'}
                                className={`flex-1 h-full rounded-[4px] block transition-all hover:scale-y-110 ${
                                  dot.status === 'green'
                                    ? 'bg-[#10b981] shadow-[0_1px_4px_rgba(16,185,129,0.3)]'
                                    : dot.status === 'red'
                                      ? 'bg-[#ef4444] shadow-[0_1px_4px_rgba(239,68,68,0.28)]'
                                      : 'bg-slate-200/80 dark:bg-white/[0.08]'
                                }`}
                              />
                            ))}
                          </div>

                          <div className="flex justify-between text-[9px] text-slate-400 dark:text-neutral-500 font-bold uppercase tracking-wider leading-none">
                            <span>{startDateLabel}</span>
                            <span>Today</span>
                          </div>
                        </div>

                        {/* Bottom Summary Legend matching Calendar Footer */}
                        <div className="flex items-center justify-between text-[9px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider pt-2 border-t border-slate-100 dark:border-white/5 tabular-nums">
                          <span className="flex items-center gap-1">
                            <span className="w-2 h-2 rounded-[2px] bg-[#10b981]" /> {winDaysCount} Win
                          </span>
                          <span className="flex items-center gap-1">
                            <span className="w-2 h-2 rounded-[2px] bg-[#ef4444]" /> {lossDaysCount} Loss
                          </span>
                          <span className="flex items-center gap-1">
                            <span className="w-2 h-2 rounded-[2px] bg-slate-200 dark:bg-white/10" /> {idleDaysCount} Idle
                          </span>
                        </div>
                      </motion.div>
                    );
                  })()}

                  {/* Performance Calendar Card */}
                  {privacySettings.show_calendar !== false && (
                    <motion.div variants={profileCardVariants} className="p-3.5 sm:p-4 rounded-[18px] sm:rounded-[20px] bg-white dark:bg-[#1A1A1E] border border-slate-200/75 dark:border-white/[0.08] shadow-[0_2px_12px_rgba(15,23,42,0.045)] dark:shadow-none flex flex-col justify-between gap-2.5">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-white/5">
                        <h3 className="text-[11px] sm:text-[12px] font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                          <span className="p-1 rounded-md bg-blue-500/10 text-blue-500">
                            <Calendar size={12} />
                          </span>
                          <span>Calendar</span>
                        </h3>

                        {/* Interactive Month Navigation */}
                        <div className="flex items-center gap-0.5">
                          <button
                            type="button"
                            onClick={() => setCalendarMonth(prev => { const d = new Date(prev); d.setMonth(d.getMonth() - 1); return d; })}
                            className="p-1 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 transition-colors text-slate-500 hover:text-slate-800 dark:hover:text-white"
                            aria-label="Previous month"
                          >
                            <ChevronDown size={12} className="rotate-90" />
                          </button>
                          <span className="px-2.5 py-0.5 rounded-full bg-[#F4F5F7] dark:bg-[#2A2A2A] text-slate-700 dark:text-slate-200 text-[10px] font-extrabold uppercase tracking-wider border border-slate-200/60 dark:border-white/10 select-none min-w-[78px] text-center">
                            {calendarMonth.toLocaleDateString('en-US', { month: 'short', year: 'numeric' })}
                          </span>
                          <button
                            type="button"
                            onClick={() => setCalendarMonth(prev => { const d = new Date(prev); d.setMonth(d.getMonth() + 1); return d; })}
                            className="p-1 rounded-full hover:bg-slate-100 dark:hover:bg-white/10 transition-colors text-slate-500 hover:text-slate-800 dark:hover:text-white"
                            aria-label="Next month"
                          >
                            <ChevronDown size={12} className="-rotate-90" />
                          </button>
                        </div>
                      </div>

                      {/* Dynamic Heatmap Grid */}
                      <div className="space-y-1">
                        <div className="grid grid-cols-7 gap-1 text-center text-[9px] font-bold text-slate-400 uppercase tracking-widest">
                          {["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map(d => <span key={d}>{d.substring(0, 1)}</span>)}
                        </div>

                        <div className="grid grid-cols-7 gap-1">
                          {(() => {
                            const year = calendarMonth.getFullYear();
                            const month = calendarMonth.getMonth();
                            const firstDay = new Date(year, month, 1);
                            const lastDay = new Date(year, month + 1, 0);
                            const startOffset = (firstDay.getDay() + 6) % 7;
                            const cells: React.ReactNode[] = [];

                            for (let i = 0; i < startOffset; i++) {
                              cells.push(<span key={`empty-${i}`} className="h-[20px] sm:h-[22px]" />);
                            }

                            const todayDate = new Date();
                            const todayStr = `${todayDate.getFullYear()}-${String(todayDate.getMonth() + 1).padStart(2, '0')}-${String(todayDate.getDate()).padStart(2, '0')}`;

                            for (let day = 1; day <= lastDay.getDate(); day++) {
                              const key = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
                              const status = calendarDayMap[key];
                              const isToday = key === todayStr;

                              let cellClass = "h-[20px] sm:h-[22px] w-full rounded-[5px] flex items-center justify-center text-[9px] font-bold transition-all ";
                              if (status === 'green') {
                                cellClass += "bg-[#10b981]/20 text-emerald-700 dark:bg-[#10b981]/30 dark:text-emerald-300 border border-[#10b981]/30";
                              } else if (status === 'red') {
                                cellClass += "bg-[#ef4444]/15 text-rose-700 dark:bg-[#ef4444]/25 dark:text-rose-300 border border-[#ef4444]/25";
                              } else {
                                cellClass += "bg-slate-100/90 dark:bg-white/[0.04] text-slate-400 dark:text-neutral-500 border border-slate-200/40 dark:border-white/5";
                              }
                              if (isToday) {
                                cellClass += " ring-1.5 ring-slate-900 dark:ring-white ring-offset-1 dark:ring-offset-[#1E1E1E]";
                              }

                              cells.push(
                                <span
                                  key={key}
                                  className={cellClass}
                                  title={`${key}${status === 'green' ? ' — Profitable' : status === 'red' ? ' — Loss' : ' — No Trade'}`}
                                >
                                  {day}
                                </span>
                              );
                            }

                            return cells;
                          })()}
                        </div>
                      </div>

                      {/* Legend */}
                      <div className="flex items-center justify-between text-[9px] text-slate-500 dark:text-slate-400 font-bold uppercase tracking-wider pt-2 border-t border-slate-100 dark:border-white/5">
                        <span className="flex items-center gap-1">
                          <span className="w-2 h-2 rounded-[2px] bg-[#10b981]" /> Profitable
                        </span>
                        <span className="flex items-center gap-1">
                          <span className="w-2 h-2 rounded-[2px] bg-[#ef4444]" /> Loss
                        </span>
                        <span className="flex items-center gap-1">
                          <span className="w-2 h-2 rounded-[2px] bg-slate-200 dark:bg-white/10" /> No Trade
                        </span>
                      </div>
                    </motion.div>
                  )}

                </div>
              )}

            </div>

            {/* ITEM 3: Unified Sculpted Card for Tabs Bar + Posts / Trades / Strategies Feed (Left column row 2) */}
            <motion.div variants={profileCardVariants} className="lg:col-span-7 xl:col-span-6 lg:col-start-1 lg:row-start-2 min-w-0 bg-white dark:bg-[#1A1A1E] rounded-[24px] border border-slate-200/75 dark:border-white/[0.08] shadow-[0_2px_14px_rgba(15,23,42,0.045)] dark:shadow-none overflow-hidden">

              {/* --- SYSTEMIC TABS BAR --- */}
              <div className="flex items-center w-full border-b border-slate-200/85 dark:border-white/[0.08] px-2 pt-1 relative z-10 overflow-x-auto no-scrollbar bg-white dark:bg-[#1A1A1E]">
                {isLocked ? (
                  <div className="py-3.5 text-slate-500 dark:text-[#999] text-sm font-bold w-full text-center">
                    <ShieldCheck size={20} className="inline-block mr-2 text-slate-400" />
                    Posts and Trades are private
                  </div>
                ) : (
                  ["All", "Posts", "Reposts", "Replies", "Trades", "Strategies"].map((tab) => (
                    <button
                      key={tab}
                      type="button"
                      onClick={() => setActiveTab(tab)}
                      className={`flex-1 min-w-[74px] flex items-center justify-center pb-3 pt-2.5 text-[14px] sm:text-[15px] tracking-tight cursor-pointer transition-colors relative select-none shrink-0 ${
                        activeTab === tab
                          ? "font-bold text-slate-900 dark:text-white"
                          : "font-semibold text-slate-400 hover:text-slate-700 dark:text-neutral-500 dark:hover:text-white"
                      }`}
                    >
                      {tab}
                      {activeTab === tab && (
                        <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 sm:w-14 h-[3px] bg-[#2563EB] rounded-full" />
                      )}
                    </button>
                  ))
                )}
              </div>

              {/* --- SEAMLESS FEED LIST --- */}
              <div className="w-full">
                {isLocked ? (
                  <div className="flex flex-col items-center justify-center py-20 text-center opacity-80">
                    <ShieldCheck size={48} className="text-slate-300 dark:text-slate-400 mb-4" />
                    <h3 className="text-lg font-bold text-slate-800 dark:text-[#EEE]">Account is Private</h3>
                    <p className="text-xs text-slate-500 mt-1 max-w-sm">Follow this user to view their complete timeline and trading history.</p>
                  </div>
                ) : activeTab === "Trades" ? (
                  !privacySettings.show_trades ? (
                    <div className="p-12 flex flex-col items-center justify-center gap-4 text-center">
                      <div className="w-16 h-16 rounded-full bg-slate-100 dark:bg-[#1E1E1E] border-2 border-white dark:border-white/5 shadow-md flex items-center justify-center text-slate-400 dark:text-slate-400 animate-pulse">
                        <Shield size={28} />
                      </div>
                      <div className="space-y-1">
                        <h4 className="text-sm font-bold text-slate-900 dark:text-white uppercase tracking-wider">Trading Ledger is Private</h4>
                        <p className="text-xs text-slate-500 dark:text-[#999] max-w-sm font-medium">This trader has disabled public visibility for their verified execution ledger.</p>
                      </div>
                    </div>
                  ) : (
                    <ProfileTradesLedger
                      trades={publicTrades}
                      isOwnProfile={false}
                      currencySymbol={profile?.preferred_market === "indian" ? "₹" : "$"}
                    />
                  )
                ) : activeTab === "Saved" ? (
                  savedFeedsRender
                ) : posts.length === 0 && repostedPosts.length === 0 ? (
                  <div className="p-8 text-center py-16 flex flex-col items-center justify-center">
                    <p className="text-slate-400 dark:text-neutral-500 text-sm font-semibold">No Posts Available</p>
                  </div>
                ) : (
                  userFeedsRender
                )}
              </div>
            </motion.div>

          </motion.div>
        </div>
      </div>

      <FollowListModal
        isOpen={followListState.isOpen}
        onClose={() => setFollowListState({ ...followListState, isOpen: false })}
        userId={profile?.id}
        type={followListState.type}
      />

      <ShareProfileModal
        isOpen={isShareModalOpen}
        onClose={() => setIsShareModalOpen(false)}
        profile={profile || {}}
      />
    </DashboardLayout>
  );
}

// Get post user helper function
function getPostUser(post: any) {
  if (post.profiles) {
    return {
      name: post.profiles.display_name || post.profiles.username || "User",
      username: post.profiles.username || "user",
      avatar: post.profiles.avatar_url || "/default-avatar.svg"
    };
  }
  return {
    name: "Guest Trader",
    username: "guest_trader",
    avatar: "/default-avatar.svg"
  };
}
