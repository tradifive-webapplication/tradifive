import React, { useState, useEffect, useRef } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { motion } from "framer-motion";
import { AnimatedNumber } from "@/components/ui/AnimatedNumber";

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
import {
  AlertDialog,
  AlertDialogClose,
  AlertDialogPopup,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import {
  Discovery as IconlyDiscovery,
  Location as IconlyLocation,
  Calendar as IconlyCalendar,
  Graph as IconlyGraph,
  ShieldDone as IconlyShieldDone,
  Activity as IconlyActivity,
  Edit as IconlyEdit,
  Send as IconlySend,
  Star as IconlyStar
} from "react-iconly";

import { createPortal } from "react-dom";
import DashboardLayout from "@/components/DashboardLayout";
import VerifiedBadge, { isEliteOrVerified } from "@/components/VerifiedBadge";
import defaultAvatar from "@/assets/default-avatar.svg";
import {
  CheckCircle2, MapPin, Calendar, MoreHorizontal, X,
  Search, Heart, MessageCircle, Bookmark, Share2,
  TrendingUp, Globe, Flame, ShieldCheck, Trophy,
  Star, BarChart2, FileText, Shield, Info, Target, Scale,
  Crown, ArrowRight, ChevronDown, ChevronLeft, Radio, Play, Pencil, Settings, Camera, Link2, Repeat2
} from "lucide-react";
import { supabase } from "@/lib/supabase";
import { toast } from "sonner";
import CreatePostModal from "@/components/CreatePostModal";
import CommentModal from "@/components/CommentModal";
import UserLevelBadge from "@/components/UserLevelBadge";
import { FollowButton } from "@/components/ui/FollowButton";
import FeedCard from "@/components/FeedCard";
import JournalTradesTable from "@/components/journal/JournalTradesTable";
import { JournalSettingsProvider } from "@/contexts/JournalSettingsContext";
import { ProfileTradesLedger } from "@/components/profile/ProfileTradesLedger";
import { getGamificationState } from "@/utils/gamification";
import { calculateTradingMetrics } from "@/utils/tradeMetrics";
import { useMarket } from "@/contexts/MarketContext";
import { FollowListModal } from "@/components/FollowListModal";
import { validateUsername } from "@/utils/usernameValidation";
import ShareProfileModal from "@/components/ShareProfileModal";
import { ProfileSocialIcons } from "@/components/ProfileSocialIcons";

// Placeholder display names to filter out from suggestions
const WrappedTrophy = (props: any) => {
  const { set, primaryColor, stroke, size, strokeWidth, ...rest } = props;
  return <Trophy size={size} strokeWidth={strokeWidth || 2} {...rest} />;
};

const WrappedTarget = (props: any) => {
  const { set, primaryColor, stroke, size, strokeWidth, ...rest } = props;
  return <Target size={size} strokeWidth={strokeWidth || 2} {...rest} />;
};

const WrappedFlame = (props: any) => {
  const { set, primaryColor, stroke, size, strokeWidth, ...rest } = props;
  return <Flame size={size} strokeWidth={strokeWidth || 2} {...rest} />;
};

const PLACEHOLDER_NAMES = ["new trader", "guest trader", "demo trader", "trader", "guest"];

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
            <div
              className="absolute left-0 top-0 bottom-0 bg-blue-500/10 dark:bg-blue-500/15 transition-all duration-500"
              style={{ width: `${percentage}%` }}
            />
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

const getActiveUserId = () => {
  try {
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('sb-') && key.endsWith('-auth-token')) {
        const session = JSON.parse(localStorage.getItem(key) || '{}');
        if (session && session.user && session.user.id) {
          return session.user.id;
        }
      }
    }
  } catch (e) { }
  return 'guest';
};

export default function Profile() {
  const navigate = useNavigate();
  const userIdSync = getActiveUserId();
  const { activeMarket } = useMarket();
  const currencySymbol = activeMarket === "indian" ? "₹" : "$";

  const [profile, setProfile] = useState<any>(() => {
    const cached = localStorage.getItem(`prof_cache_data_${userIdSync}`);
    return cached ? JSON.parse(cached) : null;
  });
  const [posts, setPosts] = useState<any[]>(() => {
    const cached = localStorage.getItem(`prof_cache_posts_${userIdSync}`);
    if (!cached) return [];
    try {
      const deletedArr = JSON.parse(localStorage.getItem('tradifive_deleted_post_ids') || '[]');
      const deletedSet = new Set(deletedArr.map(String));
      return JSON.parse(cached).filter((p: any) => p && !deletedSet.has(String(p.id)));
    } catch (_) {
      return JSON.parse(cached);
    }
  });
  const [loadingProfile, setLoadingProfile] = useState(() => {
    return localStorage.getItem(`prof_cache_data_${userIdSync}`) === null;
  });
  const [loadingPosts, setLoadingPosts] = useState(true);
  const [loadingTrades, setLoadingTrades] = useState(true);
  const [loadingBookmarks, setLoadingBookmarks] = useState(true);
  const [postsPage, setPostsPage] = useState(0);
  const [bookmarksPage, setBookmarksPage] = useState(0);
  const [hasMorePosts, setHasMorePosts] = useState(false);
  const [hasMoreBookmarks, setHasMoreBookmarks] = useState(false);
  const [activeTab, setActiveTab] = useState<string>("All");
  const avatarUploadRef = useRef<HTMLInputElement>(null);
  const bannerUploadRef = useRef<HTMLInputElement>(null);

  // Follow/Profile Stats
  const [followerCount, setFollowerCount] = useState(() => {
    const cached = localStorage.getItem(`prof_cache_followers_${userIdSync}`);
    return cached ? Number(cached) : 0;
  });
  const [followingCount, setFollowingCount] = useState(() => {
    const cached = localStorage.getItem(`prof_cache_following_${userIdSync}`);
    return cached ? Number(cached) : 0;
  });
  const [ownPostsCount, setOwnPostsCount] = useState(() => {
    const cached = localStorage.getItem(`prof_cache_posts_count_${userIdSync}`);
    return cached ? Number(cached) : 0;
  });

  const [followListState, setFollowListState] = useState<{ isOpen: boolean, type: 'followers' | 'following' }>({ isOpen: false, type: 'followers' });
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [showMoreMenu, setShowMoreMenu] = useState(false);

  // Real-time calculated metrics with mockup fallbacks
  const [totalTradesCount, setTotalTradesCount] = useState<number>(() => {
    const cached = localStorage.getItem(`prof_cache_stats_${userIdSync}`);
    return cached ? JSON.parse(cached).totalTradesCount : 0;
  });
  const [winRateVal, setWinRateVal] = useState<string>(() => {
    const cached = localStorage.getItem(`prof_cache_stats_${userIdSync}`);
    return cached ? JSON.parse(cached).winRateVal : "0%";
  });
  const [roiVal, setRoiVal] = useState<string>(() => {
    const cached = localStorage.getItem(`prof_cache_stats_${userIdSync}`);
    return cached ? JSON.parse(cached).roiVal : "0.00%";
  });
  const [avgRRVal, setAvgRRVal] = useState<string>("0");
  const [streakVal, setStreakVal] = useState<string>(() => {
    const cached = localStorage.getItem(`prof_cache_stats_${userIdSync}`);
    return cached ? JSON.parse(cached).streakVal : "0 Days";
  });
  const [bestStreak, setBestStreak] = useState<number>(() => {
    const cached = localStorage.getItem(`prof_cache_stats_${userIdSync}`);
    return cached ? JSON.parse(cached).bestStreak : 0;
  });
  const [streakDots, setStreakDots] = useState<{ date: string; status: 'green' | 'red' | 'gray' }[]>([]);
  const [calendarDayMap, setCalendarDayMap] = useState<Record<string, 'green' | 'red' | 'gray'>>({});
  const [calendarMonth, setCalendarMonth] = useState(() => new Date());

  const [rawTrades, setRawTrades] = useState<any[]>([]);
  const [accountBalance, setAccountBalance] = useState<number>(10000);
  const [perfRange, setPerfRange] = useState<"All" | "1M" | "7D" | "1D">("All");

  const [advMetrics, setAdvMetrics] = useState<any>(() => {
    const cached = localStorage.getItem(`prof_cache_adv_metrics_${userIdSync}`);
    return cached ? JSON.parse(cached) : calculateTradingMetrics([]);
  });

  // Recompute Trading Performance in real time whenever trades, balance, or timeframe changes
  useEffect(() => {
    if (!rawTrades) return;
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
        ? rawTrades.filter((t) => {
            const ts = new Date(t.closed_at || t.created_at || 0).getTime();
            return !isNaN(ts) && ts >= cutoff;
          })
        : rawTrades;
    const computed = calculateTradingMetrics(scoped, accountBalance || 10000, currencySymbol);
    setAdvMetrics(computed);
    if (perfRange === "All") {
      try {
        localStorage.setItem(`prof_cache_adv_metrics_${userIdSync}`, JSON.stringify(computed));
      } catch (_) {}
    }
  }, [rawTrades, accountBalance, perfRange, userIdSync, currencySymbol]);

  // Interaction States
  const [likedPosts, setLikedPosts] = useState<Record<string, boolean>>({});
  const [bookmarkedPosts, setBookmarkedPosts] = useState<Record<string, boolean>>({});
  const [savedPosts, setSavedPosts] = useState<any[]>([]);
  const [repostedPosts, setRepostedPosts] = useState<any[]>([]);
  const [likesOffsets, setLikesOffsets] = useState<Record<string, number>>({});
  const [followedUsers, setFollowedUsers] = useState<Record<string, boolean>>({});
  const [suggestedTraders, setSuggestedTraders] = useState<any[]>([]);
  const [editPost, setEditPost] = useState<any>(null);
  const [openDropdownId, setOpenDropdownId] = useState<string | null>(null);
  const [expandedComments, setExpandedComments] = useState<Record<string, boolean>>({});
  const [commentsCounts, setCommentsCounts] = useState<Record<string, number>>({});
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  const handleDeletePost = async (postId: string) => {
    const postIdStr = String(postId);

    // 1. Immediately remove from state
    setPosts(prev => prev.filter(p => String(p.id) !== postIdStr));
    setSavedPosts(prev => prev.filter(p => String(p.id) !== postIdStr));

    // 2. Permanently purge from all localStorage stores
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

    // 3. Delete from Supabase
    try {
      if (!postIdStr.startsWith('local-')) {
        await Promise.allSettled([
          supabase.from('social_post_likes').delete().eq('post_id', postId),
          supabase.from('social_post_bookmarks').delete().eq('post_id', postId),
          supabase.from('social_post_comments').delete().eq('post_id', postId),
        ]);
        await supabase.from('social_posts').delete().eq('id', postId);
      }
    } catch (err) {
      console.error("Error deleting post:", err);
    }
  };

  // Edit Profile and Privacy States
  const [isEditModalOpen, setIsEditModalOpen] = useState(false);
  const [gamState, setGamState] = useState(() => getGamificationState());

  useEffect(() => {
    const handleXPUpdate = () => {
      setGamState(getGamificationState());
    };
    window.addEventListener("tradifive_xp_update", handleXPUpdate);
    return () => window.removeEventListener("tradifive_xp_update", handleXPUpdate);
  }, []);

  const [privacySettings, setPrivacySettings] = useState<Record<string, any>>({
    show_location: true,
    show_winrate: true,
    show_roi: true,
    show_avg_rr: true,
    show_streak: true,
    show_trades: true,
    show_performance: true,
    show_calendar: true,
    show_followers: true,
    is_private: false,
    account_type: 'personal' as 'personal' | 'creator' | 'business'
  });

  const [editDisplayName, setEditDisplayName] = useState("");
  const [editUsername, setEditUsername] = useState("");
  const [editBio, setEditBio] = useState("");
  const [editLocation, setEditLocation] = useState("");
  const [editCountry, setEditCountry] = useState("");
  const [editCountryEmoji, setEditCountryEmoji] = useState("");
  const [editAvatarUrl, setEditAvatarUrl] = useState("");
  const [editBannerUrl, setEditBannerUrl] = useState("");

  useEffect(() => {
    const syncPrivacyFromStorage = () => {
      try {
        let merged: Record<string, any> = {
          show_location: true,
          show_winrate: true,
          show_roi: true,
          show_avg_rr: true,
          show_streak: true,
          show_trades: true,
          show_performance: true,
          show_calendar: true,
          show_followers: true,
          is_private: false,
          account_type: 'personal'
        };
        const savedToggles = localStorage.getItem('tradifive_card_toggles');
        if (savedToggles) {
          const t = JSON.parse(savedToggles);
          if (typeof t.trades === 'boolean') merged.show_trades = t.trades;
          if (typeof t.winRate === 'boolean') merged.show_winrate = t.winRate;
          if (typeof t.roi === 'boolean') merged.show_roi = t.roi;
          if (typeof t.avgRR === 'boolean') merged.show_avg_rr = t.avgRR;
          if (typeof t.streak === 'boolean') merged.show_streak = t.streak;
          if (typeof t.tradingPerformance === 'boolean') merged.show_performance = t.tradingPerformance;
          if (typeof t.calendar === 'boolean') merged.show_calendar = t.calendar;
          if (typeof t.followers === 'boolean') merged.show_followers = t.followers;
        }
        if (profile?.id) {
          const stored = localStorage.getItem(`tradifive_privacy_${profile.id}`);
          if (stored) {
            merged = { ...merged, ...JSON.parse(stored) };
          }
        }
        setPrivacySettings(merged);
      } catch (_) {}
    };
    syncPrivacyFromStorage();
    window.addEventListener("storage", syncPrivacyFromStorage);
    return () => window.removeEventListener("storage", syncPrivacyFromStorage);
  }, [profile?.id]);

  const openEditModal = () => {
    navigate('/settings?tab=profiles');
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile?.id) return;

    if (editUsername) {
      const validation = validateUsername(editUsername, {
        email: profile?.email,
        currentUsername: profile?.username,
      });
      if (!validation.isValid) {
        toast.error(validation.message);
        return;
      }
    }

    const updatedProfile = {
      ...profile,
      display_name: editDisplayName,
      username: editUsername,
      bio: editBio,
      location: editLocation,
      country: editCountry,
      country_emoji: editCountryEmoji,
      avatar_url: editAvatarUrl,
      banner_url: editBannerUrl
    };

    setProfile(updatedProfile);

    // Save privacy settings locally
    localStorage.setItem(`tradifive_privacy_${profile.id}`, JSON.stringify(privacySettings));

    // Also save privacy settings globally by username for public view lookups
    localStorage.setItem(`tradifive_privacy_user_${editUsername.toLowerCase()}`, JSON.stringify(privacySettings));

    // Also store the updated mock profiles in localStorage for public user profile page to look up!
    localStorage.setItem(`tradifive_mock_profile_${editUsername.toLowerCase()}`, JSON.stringify(updatedProfile));

    // Update tradifive cache keys for sidebar & Settings
    localStorage.setItem("tradifive_cached_display_name", editDisplayName);
    localStorage.setItem("tradifive_cached_username", editUsername);
    localStorage.setItem("tradifive_cached_avatar_url", editAvatarUrl);
    if (editBannerUrl) {
      localStorage.setItem("tradifive_cached_banner_url", editBannerUrl);
    }
    if (profile.id) {
      localStorage.setItem("tradifive_cached_user_id", profile.id);
      localStorage.setItem(`prof_cache_data_${profile.id}`, JSON.stringify(updatedProfile));
    }
    localStorage.setItem("prof_cache_data", JSON.stringify(updatedProfile));

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user && !user.id.startsWith('mock-user-id')) {
        await supabase
          .from('profiles')
          .update({
            display_name: editDisplayName,
            username: editUsername,
            bio: editBio,
            avatar_url: editAvatarUrl,
            banner_url: editBannerUrl
          })
          .eq('id', user.id);
      }
      window.dispatchEvent(new Event("tradifive_profile_update"));
      toast.success("Profile updated successfully!");
    } catch (err) {
      console.error("Error updating database profile:", err);
      toast.error("Failed to save changes in database, but saved locally.");
    } finally {
      setIsEditModalOpen(false);
    }
  };

  useEffect(() => {
    fetchCoreProfile();
    fetchPostsData(0);
    fetchTradesData();
    fetchBookmarksData(0);

    const handlePostSync = (e: Event) => {
      const detail = (e as CustomEvent)?.detail;
      if (!detail || detail.action !== "repost" || !detail.postId) return;
      if (detail.isReposted === false) {
        setRepostedPosts((prev) => prev.filter((p) => String(p.id) !== String(detail.postId)));
      } else if (detail.isReposted === true) {
        fetchPostsData(0);
      }
    };
    const handleProfileUpdate = () => {
      fetchCoreProfile();
    };
    window.addEventListener("tradifive:post_action_sync", handlePostSync);
    window.addEventListener("tradifive_profile_update", handleProfileUpdate);
    return () => {
      window.removeEventListener("tradifive:post_action_sync", handlePostSync);
      window.removeEventListener("tradifive_profile_update", handleProfileUpdate);
    };
  }, []);

  const fetchCoreProfile = async () => {
    // Check local cache for immediate render
    const cacheProf = localStorage.getItem(`prof_cache_data_${userIdSync}`);
    if (cacheProf) {
      setProfile(JSON.parse(cacheProf));
    }
    
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) {
        setProfile({
          id: "guest",
          display_name: "Guest Trader",
          username: "guest",
          bio: "",
          avatar_url: "",
          banner_url: "/default-cover.png",
        });
        setLoadingProfile(false);
        return;
      }
      
      const [ profRes, followersRes, followingRes, sugRes ] = await Promise.all([
          supabase.from('profiles').select('*').eq('id', user.id).maybeSingle(),
          supabase.from('social_follows').select('*', { count: 'exact', head: true }).eq('following_id', user.id),
          supabase.from('social_follows').select('following_id').eq('follower_id', user.id),
          supabase.from('profiles').select('id, display_name, username, avatar_url, win_rate, bio').neq('id', user.id).limit(10)
      ]);

      const profileData = profRes.data;
      if (profileData) {
        const emailUsername = (user.email ? user.email.split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '') : "trader");
        if (profileData.display_name === "Guest Trader" || !profileData.display_name || profileData.username === "guest_trader" || !profileData.username) {
          const meta = user.user_metadata || {};
          const resolvedDisplayName = meta.full_name || meta.name || `${meta.first_name || ''} ${meta.last_name || ''}`.trim() || emailUsername;
          const resolvedUsername = profileData.username && profileData.username !== "guest_trader" ? profileData.username : emailUsername;
          const resolvedAvatarUrl = profileData.avatar_url || meta.avatar_url || meta.picture || defaultAvatar;

          const updatedProfile = {
            ...profileData,
            display_name: profileData.display_name && profileData.display_name !== "Guest Trader" ? profileData.display_name : resolvedDisplayName,
            username: resolvedUsername,
            bio: profileData.bio || "",
            avatar_url: resolvedAvatarUrl,
            banner_url: profileData.banner_url || "/default-cover.png",
          };
          supabase.from('profiles').update({
            display_name: updatedProfile.display_name,
            username: updatedProfile.username,
            avatar_url: updatedProfile.avatar_url,
            banner_url: updatedProfile.banner_url
          }).eq('id', user.id).then();
          setProfile(updatedProfile);
          localStorage.setItem(`prof_cache_data_${userIdSync}`, JSON.stringify(updatedProfile));
        } else {
          setProfile(profileData);
          localStorage.setItem(`prof_cache_data_${userIdSync}`, JSON.stringify(profileData));
          localStorage.setItem("prof_cache_data", JSON.stringify(profileData));
          if (profileData.banner_url) {
            localStorage.setItem("tradifive_cached_banner_url", profileData.banner_url);
          }
          if (profileData.avatar_url) {
            localStorage.setItem("tradifive_cached_avatar_url", profileData.avatar_url);
          }
        }
      } else {
        const meta = user.user_metadata || {};
        const emailUsername = (user.email ? user.email.split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '') : "trader");
        const resolvedDisplayName = meta.full_name || meta.name || `${meta.first_name || ''} ${meta.last_name || ''}`.trim() || emailUsername;
        const fallbackProfile = {
          id: user.id,
          display_name: resolvedDisplayName,
          username: emailUsername,
          bio: "",
          avatar_url: meta.avatar_url || meta.picture || defaultAvatar,
          banner_url: "/default-cover.png"
        };
        setProfile(fallbackProfile);
        localStorage.setItem(`prof_cache_data_${userIdSync}`, JSON.stringify(fallbackProfile));
      }

      if (followersRes.count !== null) {
        setFollowerCount(followersRes.count);
        localStorage.setItem(`prof_cache_followers_${userIdSync}`, String(followersRes.count));
      }
      if (followingRes.data) {
        setFollowingCount(followingRes.data.length);
        localStorage.setItem(`prof_cache_following_${userIdSync}`, String(followingRes.data.length));
        const map = {};
        followingRes.data.forEach((f) => { map[f.following_id] = true; });
        setFollowedUsers(map);
      }

      if (sugRes.data) {
        const realTraders = sugRes.data.filter((p) => {
          const name = (p.display_name || '').trim().toLowerCase();
          return name.length > 0 && !PLACEHOLDER_NAMES.includes(name);
        }).slice(0, 5);
        setSuggestedTraders(realTraders);
      }

    } catch (err) {
      console.error("Error loading core profile data:", err);
    } finally {
      setLoadingProfile(false);
    }
  };

  const fetchPostsData = async (page = 0) => {
    if (page === 0) setLoadingPosts(true);
    const cachePosts = localStorage.getItem(`prof_cache_posts_${userIdSync}`);
    if (cachePosts && page === 0) {
      setPosts(JSON.parse(cachePosts));
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setLoadingPosts(false); return; }

      const [postsRes, likesRes] = await Promise.all([
        supabase.from('social_posts').select('*')
          .eq('user_id', user.id).neq('post_type', 'story')
          .order('created_at', { ascending: false })
          .range(page * 15, (page + 1) * 15 - 1),
        supabase.from('social_post_likes').select('post_id').eq('user_id', user.id)
      ]);

      if (!postsRes.error && postsRes.data) {
        setHasMorePosts(postsRes.data.length === 15);
        const postIds = postsRes.data.map((p: any) => p.id).filter(Boolean);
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
        const localPosts = JSON.parse(localStorage.getItem('fialgo_local_posts') || '[]').filter(p => !p.user_id || p.user_id === user.id);
        
        setPosts(prev => {
           let deletedPostIds = new Set<string>();
      try {
        const deletedArr = JSON.parse(localStorage.getItem('tradifive_deleted_post_ids') || '[]');
        deletedPostIds = new Set(deletedArr.map(String));
      } catch (_) {}
      const safeData = (postsRes.data || []).filter((p: any) => p && !deletedPostIds.has(String(p.id))).map((p: any) => ({
        ...p,
        like_count: Math.max(Number(p.like_count ?? 0), actualLikesMap[p.id] || 0),
        profiles: p.profiles || profile || null
      }));
      const newPosts = page === 0 ? safeData : [...prev, ...safeData];
           const dbIds = new Set(newPosts.map(f => String(f.id)));
           const filteredLocal = localPosts.filter(p => !deletedPostIds.has(String(p.id)) && !dbIds.has(String(p.id)));
           const combined = [...filteredLocal, ...newPosts];
           combined.sort((a, b) => {
             const timeA = a && a.created_at ? new Date(a.created_at).getTime() : 0;
             const timeB = b && b.created_at ? new Date(b.created_at).getTime() : 0;
             return isNaN(timeB) || isNaN(timeA) ? 0 : timeB - timeA;
           });
           if(page === 0) {
              localStorage.setItem(`prof_cache_posts_${userIdSync}`, JSON.stringify(combined));
           }
           setOwnPostsCount(combined.length);
           return combined;
        });
      }

      if (likesRes.data) {
        const likedMap = JSON.parse(localStorage.getItem("fialgo_local_post_likes") || "{}");
        likesRes.data.forEach((l) => { likedMap[l.post_id] = true; });
        setLikedPosts(likedMap);
      }

      // Fetch Reposted posts on page 0 (DB social_post_reposts + tradifive_reposted_posts local fallback)
      if (page === 0) {
        let deletedPostIds = new Set<string>();
        try {
          const deletedArr = JSON.parse(localStorage.getItem('tradifive_deleted_post_ids') || '[]');
          deletedPostIds = new Set(deletedArr.map(String));
        } catch {}

        const localRepostMap: Record<string, boolean> = (() => {
          try {
            return JSON.parse(localStorage.getItem('tradifive_reposted_posts') || '{}');
          } catch {
            return {};
          }
        })();

        const repostRowsById = new Map<string, { createdAt: string; post: any | null }>();
        try {
          const { data: dbReposts } = await supabase
            .from('social_post_reposts')
            .select('post_id, created_at, social_posts(*)')
            .eq('user_id', user.id)
            .order('created_at', { ascending: false });

          if (Array.isArray(dbReposts)) {
            dbReposts.forEach((row: any) => {
              const pid = String(row.post_id || '');
              if (!pid || deletedPostIds.has(pid)) return;
              localRepostMap[pid] = true;
              repostRowsById.set(pid, {
                createdAt: row.created_at || row.social_posts?.created_at || new Date().toISOString(),
                post: row.social_posts || null,
              });
            });
            try {
              localStorage.setItem('tradifive_reposted_posts', JSON.stringify(localRepostMap));
            } catch {}
          }
        } catch {}

        // Also include any locally cached repost IDs not yet in DB
        Object.keys(localRepostMap).forEach((pid) => {
          if (localRepostMap[pid] && !deletedPostIds.has(pid) && !repostRowsById.has(pid)) {
            repostRowsById.set(pid, { createdAt: new Date().toISOString(), post: null });
          }
        });

        const missingUuidIds = Array.from(repostRowsById.entries())
          .filter(([pid, entry]) => !entry.post && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(pid))
          .map(([pid]) => pid);

        if (missingUuidIds.length > 0) {
          const { data: missingPosts } = await supabase
            .from('social_posts')
            .select('*')
            .in('id', missingUuidIds);
          (missingPosts || []).forEach((mp: any) => {
            const cur = repostRowsById.get(String(mp.id));
            if (cur) cur.post = mp;
          });
        }

        const localFeedPosts: any[] = (() => {
          try {
            return JSON.parse(localStorage.getItem('fialgo_local_posts') || '[]');
          } catch {
            return [];
          }
        })();

        const rawRepostedList: any[] = [];
        repostRowsById.forEach((entry, pid) => {
          const postObj = entry.post || localFeedPosts.find((lp: any) => String(lp.id) === pid);
          if (postObj && !deletedPostIds.has(String(postObj.id))) {
            rawRepostedList.push({
              ...postObj,
              _isRepostEntry: true,
              _repostedAt: entry.createdAt || postObj.created_at,
            });
          }
        });

        // Hydrate author profiles for reposted posts
        const repostAuthorIds = Array.from(
          new Set(rawRepostedList.map((p: any) => p.user_id).filter(Boolean))
        );
        if (repostAuthorIds.length > 0) {
          const { data: authorProfs } = await supabase
            .from('profiles')
            .select('id, first_name, last_name, avatar_url, username, display_name, bio, banner_url')
            .in('id', repostAuthorIds);
          const authorMap: Record<string, any> = {};
          (authorProfs || []).forEach((pr: any) => { authorMap[pr.id] = pr; });
          rawRepostedList.forEach((p: any) => {
            if (!p.profiles && authorMap[p.user_id]) {
              p.profiles = authorMap[p.user_id];
            }
          });
        }

        rawRepostedList.sort((a, b) => new Date(b._repostedAt).getTime() - new Date(a._repostedAt).getTime());
        setRepostedPosts(rawRepostedList);
      }
    } catch (err) {
      console.error("Error loading posts:", err);
    } finally {
      setLoadingPosts(false);
    }
  };

  const fetchTradesData = async () => {
    setLoadingTrades(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setLoadingTrades(false); return; }

      // 1. Fetch trades, broker accounts, and risk limits in parallel (directly matching Dashboard & Risk Guard)
      const [tradesRes, mt5Res, indianRes, brokerRes, riskRes] = await Promise.all([
        supabase
          .from('trades')
          .select('id, ticket, profit, created_at, closed_at, risk_reward_ratio, rr, type, volume, symbol')
          .eq('user_id', user.id)
          .order('closed_at', { ascending: false }),
        supabase.from('mt5_accounts').select('balance, algo_status').eq('user_id', user.id).maybeSingle(),
        supabase.from('indian_broker_accounts').select('balance, equity').eq('user_id', user.id).maybeSingle(),
        supabase.from('broker_connections').select('balance').eq('user_id', user.id).eq('connection_status', 'active').maybeSingle(),
        supabase.from('user_risk_configs').select('target_capital').eq('user_id', user.id).maybeSingle()
      ]);

      // Determine real broker balance across Indian and Forex/Global accounts
      const isIndian = activeMarket === 'indian';
      let detectedBalance = 0;

      if (isIndian) {
        detectedBalance = Number(indianRes.data?.balance) || Number((brokerRes.data as any)?.balance) || 0;
      } else {
        detectedBalance = Number(mt5Res.data?.balance) || 0;
      }

      // Safe fallback priority: Target Capital from Risk Guard -> other broker table -> sensible market default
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

      // Never allow divisor to be < 100 to prevent division-by-zero / +100000% glitches
      const safeBalance = Math.max(100, detectedBalance);
      setAccountBalance(safeBalance);

      // Deduplicate trades based on MT5 ticket or Supabase ID (identically to useDashboardData)
      const rawData = tradesRes.data || [];
      const uniqueMap = new Map();
      rawData.forEach((t: any) => {
        const key = t.ticket || t.id;
        if (!uniqueMap.has(key)) {
          uniqueMap.set(key, t);
        }
      });
      const uniqueTrades = Array.from(uniqueMap.values());
      setRawTrades(uniqueTrades);

      if (uniqueTrades.length > 0) {
        const total = uniqueTrades.length;
        const winTrades = uniqueTrades.filter((t: any) => Number(t.profit) > 0);
        const lossTrades = uniqueTrades.filter((t: any) => Number(t.profit) < 0);
        const wins = winTrades.length;
        const wr = total > 0 ? Math.round((wins / total) * 100) : 0;
        const pnlSum = uniqueTrades.reduce((acc: number, t: any) => acc + Number(t.profit || 0), 0);

        // Compute metrics with enhanced calculateTradingMetrics
        const computed = calculateTradingMetrics(uniqueTrades, safeBalance, currencySymbol);
        setAdvMetrics(computed);

        setTotalTradesCount(total);
        setWinRateVal(`${wr}%`);
        setAvgRRVal(computed.avgRR || "1.00R");

        let currentStreak = 0;
        const sortedTrades = [...uniqueTrades].sort((a: any, b: any) => new Date(b.closed_at || b.created_at).getTime() - new Date(a.closed_at || a.created_at).getTime());
        for (const t of sortedTrades) {
          if (Number(t.profit) > 0) { currentStreak++; } else { break; }
        }
        setStreakVal(`${currentStreak} Day${currentStreak !== 1 ? 's' : ''}`);

        let best = 0;
        let runLen = 0;
        const chronoTrades = [...uniqueTrades].sort((a: any, b: any) => new Date(a.closed_at || a.created_at).getTime() - new Date(b.closed_at || b.created_at).getTime());
        for (const t of chronoTrades) {
          if (Number(t.profit) > 0) { runLen++; if (runLen > best) best = runLen; } else { runLen = 0; }
        }
        setBestStreak(best);

        const today = new Date();
        const dots = [];
        const dailyPnl: Record<string, number> = {};
        for (const t of uniqueTrades) {
          const d = new Date(t.closed_at || t.created_at);
          const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          dailyPnl[key] = (dailyPnl[key] || 0) + Number(t.profit || 0);
        }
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
        setStreakDots(dots as any);

        const calMap: Record<string, 'green' | 'red' | 'gray'> = {};
        for (const [key, pnl] of Object.entries(dailyPnl)) {
          calMap[key] = pnl > 0 ? 'green' : 'red';
        }
        setCalendarDayMap(calMap);

        const roiPercent = safeBalance > 0 ? (pnlSum / safeBalance) * 100 : 0;
        const calculatedRoi = (pnlSum >= 0 ? "+" : "") + roiPercent.toFixed(2) + "%";
        setRoiVal(calculatedRoi);

        // Synchronize with database profiles table so public profiles match
        supabase.from('profiles').update({
          total_trades: total,
          win_rate: wr,
          roi_all_time: Number(roiPercent.toFixed(2)),
          avg_rr: Number(parseFloat(computed.avgRR)) || 1.0,
          streak_days: currentStreak
        }).eq('id', user.id).then();

        try {
          localStorage.setItem(
            `prof_cache_stats_${userIdSync}`,
            JSON.stringify({
              totalTradesCount: total,
              winRateVal: `${wr}%`,
              roiVal: calculatedRoi,
              streakVal: `${currentStreak} Day${currentStreak !== 1 ? 's' : ''}`,
              bestStreak: best,
            })
          );
        } catch (_) {}
      } else {
        setTotalTradesCount(0);
        setWinRateVal("0%");
        setAvgRRVal("0.00R");
        setRoiVal("0.00%");
        setStreakVal("0 Days");
        setBestStreak(0);
        setStreakDots([]);
        setCalendarDayMap({});
        setAdvMetrics(calculateTradingMetrics([], safeBalance, currencySymbol));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingTrades(false);
    }
  };

  // Real-time Supabase subscription for live trades updates on Profile
  useEffect(() => {
    const uid = profile?.id || (userIdSync !== 'guest' ? userIdSync : '');
    if (!uid) return;
    const channel = supabase
      .channel(`profile-live-trades-${uid}`)
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'trades', filter: `user_id=eq.${uid}` },
        () => {
          fetchTradesData();
        }
      )
      .subscribe();

    const onTradesUpdated = () => fetchTradesData();
    window.addEventListener('tradifive_trades_updated', onTradesUpdated);
    return () => {
      supabase.removeChannel(channel);
      window.removeEventListener('tradifive_trades_updated', onTradesUpdated);
    };
  }, [profile?.id, userIdSync]);

  const fetchBookmarksData = async (page = 0) => {
    if (page === 0) setLoadingBookmarks(true);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { setLoadingBookmarks(false); return; }

      const bookmarksRes = await supabase.from('social_post_bookmarks')
        .select('post_id, social_posts(*)')
        .eq('user_id', user.id)
        .range(page * 15, (page + 1) * 15 - 1);

      if (bookmarksRes && !bookmarksRes.error && bookmarksRes.data) {
        setHasMoreBookmarks(bookmarksRes.data.length === 15);
        const bookmarkMap = JSON.parse(localStorage.getItem("fialgo_local_bookmarks") || "{}");
        bookmarksRes.data.forEach((b: any) => { bookmarkMap[b.post_id] = true; });
        setBookmarkedPosts(bookmarkMap);
        const rawSaved = bookmarksRes.data.map((b: any) => b.social_posts).filter(Boolean);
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
        setSavedPosts(prev => page === 0 ? parsedSavedPosts : [...prev, ...parsedSavedPosts]);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingBookmarks(false);
    }
  };
  const toggleFollowUser = async (targetUserId: string, targetName: string) => {
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) return;
    if (targetUserId === user.id) return;

    const isFollowing = followedUsers[targetUserId] || false;
    setFollowedUsers(prev => ({ ...prev, [targetUserId]: !isFollowing }));

    try {
      if (isFollowing) {
        setFollowingCount(prev => Math.max(0, prev - 1));
        const { error } = await supabase
          .from('social_follows')
          .delete()
          .eq('follower_id', user.id)
          .eq('following_id', targetUserId);
        if (error) throw error;
        toast.info(`Unfollowed ${targetName}`);
      } else {
        setFollowingCount(prev => prev + 1);
        const { error } = await supabase
          .from('social_follows')
          .insert([{ follower_id: user.id, following_id: targetUserId }]);
        if (error) throw error;
        toast.success(`Followed ${targetName}`);
      }
    } catch (err) {
      console.error("Error toggling follow:", err);
      toast.error("Failed to update follow status.");
      setFollowedUsers(prev => ({ ...prev, [targetUserId]: isFollowing }));
    }
  };

  const handleLikePost = async (postId: string) => {
    const isCurrentlyLiked = likedPosts[postId] || false;
    const nextLiked = !isCurrentlyLiked;

    // Optimistic UI updates
    setLikedPosts(prev => {
      const next = { ...prev, [postId]: nextLiked };
      localStorage.setItem("fialgo_local_post_likes", JSON.stringify(next));
      return next;
    });
    setLikesOffsets(prev => ({
      ...prev,
      [postId]: (prev[postId] || 0) + (nextLiked ? 1 : -1)
    }));

    if (postId.startsWith('local-')) {
      const localPosts = JSON.parse(localStorage.getItem('fialgo_local_posts') || '[]');
      const idx = localPosts.findIndex((p: any) => p.id === postId);
      if (idx !== -1) {
        const currentCount = localPosts[idx].like_count || 0;
        localPosts[idx].like_count = nextLiked ? currentCount + 1 : Math.max(0, currentCount - 1);
        localStorage.setItem('fialgo_local_posts', JSON.stringify(localPosts));
      }
      return;
    }
  };

  const handleBookmarkPost = async (postId: string) => {
    const isCurrentlyBookmarked = bookmarkedPosts[postId] || false;
    const nextBookmarked = !isCurrentlyBookmarked;

    // Optimistic UI updates
    setBookmarkedPosts(prev => {
      const next = { ...prev, [postId]: nextBookmarked };
      localStorage.setItem("fialgo_local_bookmarks", JSON.stringify(next));
      return next;
    });

    if (postId.startsWith('local-')) {
      return;
    }

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (user && !user.id.startsWith('mock-user-id')) {
        if (nextBookmarked) {
          await supabase.from('social_post_bookmarks').insert([{ post_id: postId, user_id: user.id }]);

          // Increment bookmark_count on post
          const { data: postData } = await supabase.from('social_posts').select('bookmark_count').eq('id', postId).single();
          const count = (postData?.bookmark_count || 0) + 1;
          await supabase.from('social_posts').update({ bookmark_count: count }).eq('id', postId);
          toast.success("Post saved to bookmarks!");
        } else {
          await supabase.from('social_post_bookmarks').delete().eq('post_id', postId).eq('user_id', user.id);

          // Decrement bookmark_count on post
          const { data: postData } = await supabase.from('social_posts').select('bookmark_count').eq('id', postId).single();
          const count = Math.max(0, (postData?.bookmark_count || 0) - 1);
          await supabase.from('social_posts').update({ bookmark_count: count }).eq('id', postId);
          toast.info("Post removed from bookmarks.");
        }

        // Refresh saved posts list!
        const savedPostsRes = await supabase
          .from('social_post_bookmarks')
          .select('post_id, social_posts(*)')
          .eq('user_id', user.id);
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
      }
    } catch (err) {
      console.error("Error toggling bookmark:", err);
    }
  };
  const handleVote = async (postId: string, updatedMediaUrl: string) => {
    try {
      const { error } = await supabase
        .from('social_posts')
        .update({ media_url: updatedMediaUrl })
        .eq('id', postId);
      if (error) throw error;
      fetchProfileAndData();
    } catch (err) {
      console.error("Error voting:", err);
    }
  };

  const formatCount = (baseVal: number, offset: number) => {
    const total = Math.max(0, baseVal + offset);
    if (total >= 1000) {
      return (total / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
    }
    return total.toString();
  };

  // Filtering posts based on mobile app rules
  const filteredPosts = posts.filter((p: any) => {
    const pUserIdStr = typeof p.user_id === 'object' ? p.user_id?.id : p.user_id;
    const isOwnPost = pUserIdStr === userIdSync ||
      p.profiles?.id === userIdSync ||
      (p.id && p.id.startsWith('local-'));

    const isTagged = (profile && profile.username && p.content)
      ? p.content.toLowerCase().includes('@' + profile.username.toLowerCase())
      : false;

    if (activeTab === "All") {
      return isOwnPost || isTagged;
    } else if (activeTab === "Posts") {
      return isOwnPost && p.media_type !== 'video' && !p.is_reply;
    } else if (activeTab === "Reposts") {
      return false;
    } else if (activeTab === "Replies") {
      return isOwnPost && (p.is_reply || p.parent_id);
    } else if (activeTab === "Trades") {
      return isOwnPost && (p.is_trade || p.type === 'trade' || p.trade_details);
    } else if (activeTab === "Strategies") {
      return isOwnPost && (p.is_strategy || p.type === 'strategy');
    }
    return false;
  });

  const mergedTimelinePosts = activeTab === "Reposts"
    ? repostedPosts
    : activeTab === "All"
      ? [
          ...filteredPosts.map((p: any) => ({ ...p, _isRepostEntry: false, _sortTime: new Date(p.created_at || 0).getTime() })),
          ...repostedPosts.map((p: any) => ({ ...p, _isRepostEntry: true, _sortTime: new Date(p._repostedAt || p.created_at || 0).getTime() })),
        ].sort((a, b) => b._sortTime - a._sortTime)
      : filteredPosts;

  const headerActions = (
    <div className="flex items-center gap-4">
      {/* Action buttons (e.g., share) could go here */}
    </div>
  );

  const resizeImageFile = (file: File, maxWidth: number, maxHeight: number, quality: number = 0.8): Promise<string> => {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        const img = new Image();
        img.onload = () => {
          const canvas = document.createElement('canvas');
          let width = img.width;
          let height = img.height;

          if (width > height) {
            if (width > maxWidth) {
              height = Math.round((height * maxWidth) / width);
              width = maxWidth;
            }
          } else {
            if (height > maxHeight) {
              width = Math.round((width * maxHeight) / height);
              height = maxHeight;
            }
          }

          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext('2d');
          if (ctx) {
            ctx.drawImage(img, 0, 0, width, height);
            resolve(canvas.toDataURL('image/jpeg', quality));
          } else {
            resolve(e.target?.result as string);
          }
        };
        img.onerror = reject;
        img.src = e.target?.result as string;
      };
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
  };

  if (loadingProfile) {
    return (
      <DashboardLayout breadcrumbs={[{ label: "Home", path: "/home" }, { label: "My Profile", path: "/profile" }]} headerActions={headerActions} noPadding={true}>
        <div className="w-full h-full flex flex-col px-4 lg:px-10 pt-6 pb-6 bg-[#F8FAFC] dark:bg-[#000000]">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 max-w-7xl mx-auto w-full animate-pulse">
            <div className="col-span-12 lg:col-span-8 xl:col-span-9 space-y-6">
              <div className="h-64 sm:h-80 bg-slate-200 dark:bg-[#1E1E1E] rounded-[32px] w-full" />
              <div className="grid grid-cols-2 sm:grid-cols-5 gap-4">
                <div className="h-28 bg-slate-200 dark:bg-[#1E1E1E] rounded-2xl" />
                <div className="h-28 bg-slate-200 dark:bg-[#1E1E1E] rounded-2xl" />
                <div className="h-28 bg-slate-200 dark:bg-[#1E1E1E] rounded-2xl" />
                <div className="h-28 bg-slate-200 dark:bg-[#1E1E1E] rounded-2xl" />
                <div className="h-28 bg-slate-200 dark:bg-[#1E1E1E] rounded-2xl" />
              </div>
              <div className="h-96 bg-slate-200 dark:bg-[#1E1E1E] rounded-[32px] w-full mt-6" />
            </div>
            <div className="col-span-12 lg:col-span-4 xl:col-span-3 space-y-6">
              <div className="h-80 bg-slate-200 dark:bg-[#1E1E1E] rounded-3xl" />
            </div>
          </div>
        </div>
      </DashboardLayout>
    );
  }

  return (
    <>
      <DashboardLayout breadcrumbs={[{ label: "Home", path: "/home" }, { label: "My Profile", path: "/profile" }]} headerActions={headerActions} noPadding={true}>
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
                                const handle = profile?.username || profile?.id || "";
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
                            <div className="my-1 h-px bg-border/60" />
                            <button
                              type="button"
                              onClick={() => {
                                setShowMoreMenu(false);
                                openEditModal();
                              }}
                              className="w-full px-3 py-2 rounded-lg text-[12.5px] font-medium text-popover-foreground hover:bg-accent hover:text-accent-foreground text-left transition-colors flex items-center gap-2.5"
                            >
                              <Pencil size={14} className="text-muted-foreground shrink-0" />
                              <span>Edit profile</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setShowMoreMenu(false);
                                navigate("/settings");
                              }}
                              className="w-full px-3 py-2 rounded-lg text-[12.5px] font-medium text-popover-foreground hover:bg-accent hover:text-accent-foreground text-left transition-colors flex items-center gap-2.5"
                            >
                              <Settings size={14} className="text-muted-foreground shrink-0" />
                              <span>Account settings</span>
                            </button>
                          </div>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="w-full h-full overflow-hidden rounded-t-[24px] bg-slate-200 dark:bg-[#1E1E1E]">
                    {loadingProfile ? (
                      <div className="w-full h-full animate-pulse bg-slate-350 dark:bg-[#1E1E1E]" />
                    ) : !profile?.banner_url ? (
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

                  {/* Top Row: Overlapping Avatar on Left, Solid Pill Buttons on Right */}
                  <div className="flex items-end justify-between gap-2 sm:gap-4">
                    <div className="relative -mt-12 sm:-mt-16 shrink-0 z-20">
                      <div className="w-20 h-20 sm:w-28 sm:h-28 rounded-full border-4 border-white dark:border-[#1A1A1E] overflow-hidden bg-white dark:bg-[#1E1E1E] relative shadow-sm">
                        {loadingProfile ? (
                          <div className="w-full h-full animate-pulse bg-slate-200 dark:bg-slate-700" />
                        ) : (
                          <img
                            src={profile?.avatar_url || "/default-avatar.svg"}
                            alt="Avatar"
                            className="w-full h-full object-cover relative"
                            onError={(e) => { (e.target as HTMLImageElement).src = "/default-avatar.svg"; }}
                          />
                        )}
                      </div>
                    </div>

                    {/* Action Buttons */}
                    <div className="flex items-center gap-1.5 sm:gap-2.5 pb-0.5 sm:pb-1 flex-nowrap justify-end shrink-0">
                      <button
                        type="button"
                        onClick={openEditModal}
                        className="flex items-center justify-center gap-1.5 px-4 sm:px-5 py-1.5 sm:py-2 rounded-full text-[12.5px] sm:text-[13.5px] font-semibold whitespace-nowrap tactile-white-pill cursor-pointer select-none"
                      >
                        <IconlyEdit set="curved" primaryColor="currentColor" size={14} stroke="bold" strokeWidth={2} /> Edit profile
                      </button>
                    </div>
                  </div>

                  {/* Identity & Metadata (Clean Twitter/X Layout) */}
                  <div className="mt-3 text-left">
                    <div className="flex items-center gap-2 flex-wrap">
                      <h1 className="text-[20px] sm:text-[22px] font-bold text-slate-900 dark:text-white leading-tight tracking-tight inline-flex items-center gap-1.5">
                        <span>{profile?.display_name || "Guest Trader"}</span>
                        {isEliteOrVerified(profile) && <VerifiedBadge size={18} />}
                      </h1>
                      {gamState.level > 1 && (
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded-md bg-slate-100 dark:bg-white/[0.07] text-slate-600 dark:text-slate-300 border border-slate-200/70 dark:border-white/10 shrink-0 tabular-nums">
                          Level {gamState.level}
                        </span>
                      )}
                    </div>

                    {/* @Handle directly underneath Display Name */}
                    <p className="text-[14px] text-slate-500 dark:text-neutral-400 mt-0.5 leading-snug">
                      @{profile?.username || "guest_trader"}
                    </p>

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

                    {/* Following & Followers inline counts */}
                    <div className="flex items-center gap-4 text-[13.5px] text-slate-500 dark:text-neutral-400 mt-2.5 select-none">
                      <span
                        onClick={() => setFollowListState({ isOpen: true, type: 'following' })}
                        className="cursor-pointer hover:underline"
                      >
                        <strong className="text-slate-900 dark:text-white font-bold tabular-nums">{Math.max(0, followingCount)}</strong>{" "}
                        Following
                      </span>
                      <span
                        onClick={() => setFollowListState({ isOpen: true, type: 'followers' })}
                        className="cursor-pointer hover:underline"
                      >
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

              {/* ITEM 2: Pinned Right Analytics Column (No overflow clipping so all card borders & shadows render cleanly on all 4 sides) */}
              <div className="lg:col-span-5 xl:col-span-6 lg:col-start-8 xl:col-start-7 lg:row-start-1 lg:row-span-2 lg:sticky lg:top-4 flex flex-col gap-4 min-w-0">

              {/* --- QUICK STATS: COMPACT 1-LINE ROW (All visible stats fit cleanly in 1 Line even on iPhone 16) --- */}
              {(() => {
                const winRateNum = parseFloat(String(winRateVal).replace(/[^0-9.-]/g, "")) || 0;
                const roiNum = parseFloat(String(roiVal).replace(/[^0-9.-]/g, "")) || 0;
                const avgRRNum = parseFloat(String(avgRRVal).replace(/[^0-9.-]/g, "")) || 0;
                const streakNum = parseInt(String(streakVal).replace(/[^0-9-]/g, ""), 10) || 0;

                const visibleCards = [
                  { title: "Trades", shortTitle: "Trades", value: <AnimatedNumber value={totalTradesCount} duration={850} format={(v) => Math.round(v).toLocaleString()} />, isHidden: privacySettings.show_trades === false, icon: <IconlyGraph set="curved" primaryColor="currentColor" size={12} stroke="bold" strokeWidth={2} className="text-blue-500" />, color: "bg-blue-500/10 text-blue-600" },
                  { title: "Win Rate", shortTitle: "Win Rate", value: <><AnimatedNumber value={winRateNum} duration={850} delay={50} />%</>, isHidden: privacySettings.show_winrate === false, icon: <IconlyShieldDone set="curved" primaryColor="currentColor" size={12} stroke="bold" strokeWidth={2} className="text-emerald-500" />, color: "bg-emerald-500/10 text-emerald-600" },
                  { title: "Net ROI", shortTitle: "ROI", value: <><AnimatedNumber value={roiNum} duration={850} delay={100} format={(v) => `${v > 0 ? "+" : ""}${v.toFixed(2)}%`} /></>, isHidden: privacySettings.show_roi === false, icon: <IconlyActivity set="curved" primaryColor="currentColor" size={12} stroke="bold" strokeWidth={2} className="text-emerald-500" />, color: "bg-emerald-500/10 text-emerald-600", highlighted: true },
                  { title: "Avg RR", shortTitle: "Avg RR", value: <><AnimatedNumber value={avgRRNum} duration={850} delay={140} format={(v) => `${v.toFixed(2)}R`} /></>, isHidden: privacySettings.show_avg_rr === false, icon: <WrappedTarget set="curved" primaryColor="currentColor" size={12} stroke="bold" strokeWidth={2} className="text-purple-500" />, color: "bg-purple-500/10 text-purple-600" },
                  { title: "Streak", shortTitle: "Streak", value: <><AnimatedNumber value={streakNum} duration={800} delay={180} /> {streakNum === 1 ? "Day" : "Days"}</>, isHidden: privacySettings.show_streak === false, icon: <WrappedFlame set="curved" primaryColor="currentColor" size={12} stroke="bold" strokeWidth={2} className="text-orange-500" />, color: "bg-orange-500/10 text-orange-600" }
                ].filter(c => !c.isHidden);

                if (visibleCards.length === 0) return null;

                return (
                  <div
                    className="grid gap-1.5 sm:gap-3 w-full"
                    style={{ gridTemplateColumns: `repeat(${visibleCards.length}, minmax(0, 1fr))` }}
                  >
                    {visibleCards.map((card, idx) => (
                      <motion.div variants={profileCardVariants} key={idx} className="py-2 px-1.5 sm:py-3 sm:px-3.5 rounded-[14px] sm:rounded-[18px] bg-white dark:bg-[#1A1A1E] border border-slate-200/75 dark:border-white/[0.08] shadow-[0_2px_12px_rgba(15,23,42,0.045)] dark:shadow-none hover:-translate-y-0.5 transition-all flex flex-col justify-between min-w-0">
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

              {/* --- TRADING PERFORMANCE CARD (Compact & Real-Time; controlled by Settings) --- */}
              {privacySettings.show_performance !== false && (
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
                        <span className={`text-base sm:text-lg font-extrabold tracking-tight leading-none font-sans tabular-nums ${advMetrics.totalPnl >= 0 ? 'text-emerald-500' : 'text-rose-500'}`}>
                          {advMetrics.formattedPnl || advMetrics.totalPnlPercent}
                        </span>
                        <span className={`text-[10px] font-bold tabular-nums ${advMetrics.totalPnl >= 0 ? 'text-emerald-500/80' : 'text-rose-500/80'}`}>
                          ({advMetrics.totalPnlPercent})
                        </span>
                      </div>

                      <div className="h-12 sm:h-14 w-full mt-2 relative">
                        <svg className={`w-full h-full filter ${advMetrics.totalPnl >= 0 ? 'drop-shadow-[0_3px_6px_rgba(59,130,246,0.2)]' : 'drop-shadow-[0_3px_6px_rgba(244,63,94,0.2)]'}`} viewBox="0 0 100 40" preserveAspectRatio="none">
                          <defs>
                            <linearGradient id="pnlGradOwn" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="0%" stopColor={advMetrics.totalPnl >= 0 ? "#3b82f6" : "#f43f5e"} stopOpacity="0.4" />
                              <stop offset="100%" stopColor={advMetrics.totalPnl >= 0 ? "#3b82f6" : "#f43f5e"} stopOpacity="0" />
                            </linearGradient>
                          </defs>
                          <path
                            d={advMetrics.chartPath}
                            fill="none"
                            stroke={advMetrics.totalPnl >= 0 ? "#3b82f6" : "#f43f5e"}
                            strokeWidth="2.5"
                            strokeLinecap="round"
                          />
                          <path
                            d={`${advMetrics.chartPath} L100,40 L0,40 Z`}
                            fill="url(#pnlGradOwn)"
                          />
                          <circle cx="100" cy={advMetrics.chartPath.split(',').pop() || 3} r="3" fill={advMetrics.totalPnl >= 0 ? "#3b82f6" : "#f43f5e"} className="animate-ping" />
                          <circle cx="100" cy={advMetrics.chartPath.split(',').pop() || 3} r="2" fill={advMetrics.totalPnl >= 0 ? "#3b82f6" : "#f43f5e"} />
                        </svg>
                      </div>
                    </div>

                    {/* Right part: compact stats list */}
                    <div className="col-span-7 space-y-1.5 pl-3 sm:pl-4 border-l border-slate-200/80 dark:border-white/5">
                      {[
                        { label: "Profit Factor", value: advMetrics.profitFactor, color: "text-blue-500", icon: <BarChart2 size={11} className="text-blue-500" /> },
                        { label: "Expectancy", value: advMetrics.expectancy, color: advMetrics.expectancy.startsWith('-') ? "text-rose-500" : "text-emerald-500", icon: <TrendingUp size={11} className={advMetrics.expectancy.startsWith('-') ? "text-rose-500" : "text-emerald-500"} /> },
                        { label: "Max Drawdown", value: advMetrics.maxDrawdown, color: "text-rose-500", highlighted: true, icon: <Scale size={11} className="text-rose-500" /> },
                        { label: "Consistency", value: advMetrics.consistencyDisplay || `${advMetrics.consistencyScore}%`, color: "text-blue-500", icon: <CheckCircle2 size={11} className="text-blue-500" />, showInfo: true }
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
              {(privacySettings.show_streak !== false || privacySettings.show_calendar !== false) && (
                <div className={`grid grid-cols-1 ${(privacySettings.show_streak !== false && privacySettings.show_calendar !== false) ? 'sm:grid-cols-2 lg:grid-cols-1 xl:grid-cols-2' : ''} gap-3.5 w-full`}>

                  {/* Trading Streak Widget — Structured & Balanced */}
                  {privacySettings.show_streak !== false && (() => {
                    const dots = streakDots.length > 0 ? streakDots : Array.from({ length: 15 }, () => ({ date: '', status: 'gray' as const }));
                    const winDaysCount = dots.filter(d => d.status === 'green').length;
                    const lossDaysCount = dots.filter(d => d.status === 'red').length;
                    const activeDaysCount = winDaysCount + lossDaysCount;
                    const idleDaysCount = dots.length - activeDaysCount;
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
                            {streakVal}
                          </span>
                        </div>

                        {/* 2-Column Streak Stat Tiles */}
                        <div className="grid grid-cols-2 gap-2.5">
                          <div className="p-2.5 sm:p-3 rounded-xl bg-slate-50/90 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.06]">
                            <span className="text-[10px] font-semibold text-slate-400 dark:text-neutral-500 uppercase tracking-wider block">
                              Current
                            </span>
                            <span className="text-[15px] sm:text-[16px] font-extrabold text-slate-900 dark:text-white tracking-tight tabular-nums mt-0.5 block">
                              {streakVal}
                            </span>
                          </div>
                          <div className="p-2.5 sm:p-3 rounded-xl bg-slate-50/90 dark:bg-white/[0.03] border border-slate-200/60 dark:border-white/[0.06]">
                            <span className="text-[10px] font-semibold text-slate-400 dark:text-neutral-500 uppercase tracking-wider block">
                              Best Record
                            </span>
                            <span className="text-[15px] sm:text-[16px] font-extrabold text-slate-900 dark:text-white tracking-tight tabular-nums mt-0.5 block">
                              {bestStreak} Day{bestStreak !== 1 ? 's' : ''}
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

                  {/* Performance Calendar Widget — Real Data */}
                  {privacySettings.show_calendar !== false && (
                    <motion.div variants={profileCardVariants} className="p-3.5 sm:p-4 rounded-[18px] sm:rounded-[20px] bg-white dark:bg-[#1A1A1E] border border-slate-200/75 dark:border-white/[0.08] shadow-[0_2px_12px_rgba(15,23,42,0.045)] dark:shadow-none flex flex-col justify-between gap-2.5">
                      <div className="flex items-center justify-between pb-2 border-b border-slate-100 dark:border-white/5">
                        <h3 className="text-[11px] sm:text-[12px] font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-1.5">
                          <span className="p-1 rounded-md bg-blue-500/10 text-blue-500">
                            <Calendar size={12} />
                          </span>
                          <span>Calendar</span>
                        </h3>
                        {/* Month Navigation */}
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

                      {/* Dynamic Heatmap Grid Calendar */}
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

                            const todayStr = (() => { const t = new Date(); return `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`; })();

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

                      {/* Legend details row */}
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

              {/* ITEM 3: Unified Sculpted Card for Tabs Bar + Posts / Trades / Strategies Feed */}
              <motion.div variants={profileCardVariants} className="lg:col-span-7 xl:col-span-6 lg:col-start-1 lg:row-start-2 min-w-0 bg-white dark:bg-[#1A1A1E] rounded-[24px] border border-slate-200/75 dark:border-white/[0.08] shadow-[0_2px_14px_rgba(15,23,42,0.045)] dark:shadow-none overflow-hidden">

              {/* --- SYSTEMIC TABS BAR --- */}
              <div className="flex items-center w-full border-b border-slate-200/85 dark:border-white/[0.08] px-2 pt-1 relative z-10 overflow-x-auto no-scrollbar bg-white dark:bg-[#1A1A1E]">
                {["All", "Posts", "Reposts", "Replies", "Trades", "Strategies", ...(profile?.achievements && (profile.achievements as any).length > 0 ? ["Achievements"] : [])].map((tab) => (
                  <button
                    key={tab}
                    type="button"
                    onClick={() => setActiveTab(tab)}
                    className={`flex-1 min-w-[74px] flex items-center justify-center pb-3 pt-2.5 text-[14px] sm:text-[15px] tracking-tight cursor-pointer transition-colors relative select-none shrink-0 ${activeTab === tab
                        ? "font-bold text-slate-900 dark:text-white"
                        : "font-semibold text-slate-400 hover:text-slate-700 dark:text-neutral-500 dark:hover:text-white"
                      }`}
                  >
                    {tab}
                    {activeTab === tab && (
                      <div className="absolute bottom-0 left-1/2 -translate-x-1/2 w-12 sm:w-14 h-[3px] bg-[#2563EB] rounded-full" />
                    )}
                  </button>
                ))}
              </div>

              {/* --- SEAMLESS FEED LIST INSIDE UNIFIED CARD --- */}
              <div className="w-full">

                {/* Feed Posts List (Zero grey gaps between posts, clean hairline dividers like Home) */}
                <div className="w-full">
                  {activeTab === "Trades" ? (
                    <ProfileTradesLedger
                      trades={rawTrades}
                      isOwnProfile={true}
                      currencySymbol={currencySymbol}
                    />
                  ) : activeTab === "Achievements" ? (
                    <div className="p-5 sm:p-6 space-y-6">
                      <div className="flex items-center justify-between pb-3 border-b border-slate-100 dark:border-white/5">
                        <h3 className="text-[13px] font-bold text-slate-900 dark:text-white uppercase tracking-wider flex items-center gap-2">
                          <WrappedTrophy size={18} className="text-blue-500 shrink-0" />
                          <span>Trader Badges & Level Progress</span>
                        </h3>
                        <span className="bg-gradient-to-r from-blue-500/15 to-indigo-500/15 text-blue-600 dark:text-blue-400 text-[10px] font-extrabold px-3 py-1.5 rounded-full border border-blue-500/20 shadow-sm uppercase tracking-wider">
                          Rank: Vanguard
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {/* Active Level Widget */}
                        <div className="p-5 rounded-2xl bg-white dark:bg-[#2A2A2A]/60 border border-slate-150 dark:border-white/5 shadow-sm flex flex-col justify-between h-[120px]">
                          <div className="flex justify-between items-start">
                            <div>
                              <span className="text-[10px] font-bold text-slate-400 dark:text-slate-400 uppercase tracking-wider block">Progression Level</span>
                              <span className="text-2xl font-extrabold text-slate-900 dark:text-white mt-1 block">Level {gamState.level}</span>
                            </div>
                            <Crown size={22} className="text-amber-500 fill-amber-500/20" />
                          </div>
                          <div className="space-y-1.5">
                            <div className="flex justify-between text-[10px] font-bold text-slate-455">
                              <span>XP: {gamState.xp} / {gamState.xp_required}</span>
                              <span>{Math.round((gamState.xp / gamState.xp_required) * 100)}%</span>
                            </div>
                            <div className="w-full h-2 bg-slate-100 dark:bg-[#1E1E1E] rounded-full overflow-hidden border border-slate-200/50 dark:border-slate-850">
                              <div className="h-full bg-gradient-to-r from-blue-500 to-indigo-500 rounded-full" style={{ width: `${(gamState.xp / gamState.xp_required) * 100}%` }} />
                            </div>
                          </div>
                        </div>

                        {/* Discipline Level Modifier */}
                        <div className="p-5 rounded-2xl bg-white dark:bg-[#2A2A2A]/60 border border-slate-150 dark:border-white/5 shadow-sm flex flex-col justify-between h-[120px]">
                          <div className="flex justify-between items-start">
                            <div>
                              <span className="text-[10px] font-bold text-slate-400 dark:text-slate-400 uppercase tracking-wider block">Discipline Score</span>
                              <span className="text-2xl font-extrabold text-emerald-500 mt-1 block">82%</span>
                            </div>
                            <IconlyShieldDone set="curved" primaryColor="currentColor" size={22} stroke="bold" strokeWidth={2} className="text-emerald-500 shrink-0" />
                          </div>
                          <div className="text-[10.5px] text-slate-500 dark:text-[#999] font-semibold leading-relaxed">
                            Your rank is stable. Maintain &gt;75% score to preserve premium badge benefits.
                          </div>
                        </div>
                      </div>

                      <div className="space-y-4 pt-2">
                        <h4 className="text-[11px] font-bold text-slate-400 dark:text-slate-400 uppercase tracking-wider">Achievements Ledger ({[1, 2, 3, 6].length} Unlocked)</h4>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {[
                            { id: 1, name: "100 Winning Trades", desc: "Executed 100 profitable trades with verified parameters.", status: "unlocked", progress: "100/100" },
                            { id: 2, name: "Discipline Master", desc: "Maintained > 80% discipline score for 10 consecutive days.", status: "unlocked", progress: "10/10" },
                            { id: 3, name: "Drawdown Survivor", desc: "Zero days exceeding 2% drawdown limit this month.", status: "unlocked", progress: "30/30" },
                            { id: 4, name: "Risk Maestro", desc: "All executed positions had defined stop-losses and take-profits.", status: "locked", progress: "80/100" },
                            { id: 5, name: "Streak Legend", desc: "Reached a 15-day trading streak on the platform.", status: "locked", progress: `${gamState.streak}/15` },
                            { id: 6, name: "AI Coach Approved", desc: "Cleared 5 personal challenges proposed by the AI Coach.", status: "unlocked", progress: "5/5" }
                          ].map((badge) => (
                            <div
                              key={badge.id}
                              className={`p-4 rounded-2xl border transition-all duration-300 flex items-start gap-3.5 ${badge.status === "unlocked"
                                  ? "bg-white dark:bg-[#2A2A2A]/60 border-slate-150 dark:border-white/5 hover:border-slate-300 dark:hover:border-white/10"
                                  : "bg-slate-50/50 dark:bg-[#1E1E1E]/40 border-transparent opacity-65"
                                }`}
                            >
                              <div className={`p-2.5 rounded-xl shrink-0 ${badge.status === "unlocked" ? "bg-blue-500/10 text-blue-500" : "bg-slate-200 dark:bg-[#1E1E1E] text-slate-400"
                                }`}>
                                {badge.id === 1 ? <Trophy size={18} /> :
                                  badge.id === 2 ? <ShieldCheck size={18} /> :
                                    badge.id === 3 ? <TrendingUp size={18} /> :
                                      badge.id === 4 ? <Target size={18} /> :
                                        badge.id === 5 ? <Flame size={18} /> : <Star size={18} />}
                              </div>
                              <div className="space-y-1 min-w-0">
                                <div className="flex justify-between items-center gap-2">
                                  <h5 className="text-[12.5px] font-bold text-slate-900 dark:text-white truncate">{badge.name}</h5>
                                  <span className={`text-[9px] font-black px-1.5 py-0.5 rounded ${badge.status === "unlocked" ? "bg-emerald-500/10 text-emerald-500" : "bg-slate-100 dark:bg-[#1E1E1E] text-slate-400"
                                    }`}>
                                    {badge.status === "unlocked" ? "COMPLETED" : badge.progress}
                                  </span>
                                </div>
                                <p className="text-[10.5px] text-slate-500 dark:text-[#999] leading-snug font-medium">{badge.desc}</p>
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  ) : activeTab === "Saved" ? (
                    savedPosts.length === 0 ? (
                      <div className="p-6 text-center py-14 flex flex-col items-center justify-center">
                        <p className="text-slate-400 dark:text-neutral-500 text-[13.5px] font-semibold">No Saved Posts Available</p>
                      </div>
                    ) : (
                      <>
                        {savedPosts.map((post: any) => {
                          const isLiked = likedPosts[post.id] || false;
                          return (
                            <FeedCard
                              key={post.id}
                              feed={post}
                              currentUserId={profile?.id || ""}
                              followedUsers={followedUsers}
                              onToggleFollow={toggleFollowUser}
                              isLiked={isLiked}
                              likes={Math.max(0, (post.like_count ?? post.likes_count ?? 0) + (likesOffsets[post.id] || 0))}
                              onLike={handleLikePost}
                              onEdit={setEditPost}
                              onVote={handleVote}
                              onDelete={handleDeletePost}
                            />
                          );
                        })}
                        {hasMoreBookmarks && savedPosts.length > 0 && (
                          <div className="flex justify-center py-5">
                            <button
                              type="button"
                              onClick={() => {
                                const nextPage = bookmarksPage + 1;
                                setBookmarksPage(nextPage);
                                fetchBookmarksData(nextPage);
                              }}
                              disabled={loadingBookmarks}
                              className="px-5 py-2 rounded-full text-[13px] font-semibold bg-slate-50 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.1] transition-all disabled:opacity-50 cursor-pointer"
                            >
                              {loadingBookmarks ? "Loading..." : "Load More Saved Posts"}
                            </button>
                          </div>
                        )}
                      </>
                    )
                  ) : mergedTimelinePosts.length === 0 ? (
                    <div className="p-6 text-center py-14 flex flex-col items-center justify-center">
                      <p className="text-slate-400 dark:text-neutral-500 text-[13.5px] font-semibold">
                        {activeTab === "Reposts" ? "No Reposts Yet" : "No Posts Available"}
                      </p>
                    </div>
                  ) : (
                    mergedTimelinePosts.map((post: any) => {
                      const isLiked = likedPosts[post.id] || false;
                      return (
                        <div key={post._isRepostEntry ? `repost-${post.id}` : post.id}>
                          {post._isRepostEntry && (
                            <div className="flex items-center gap-1.5 px-4 sm:px-5 pt-2.5 -mb-1 text-[12px] font-semibold text-slate-500 dark:text-neutral-400">
                              <Repeat2 size={13} className="text-emerald-500 shrink-0" />
                              <span>You reposted</span>
                            </div>
                          )}
                          <FeedCard
                            feed={post}
                            currentUserId={profile?.id || ""}
                            followedUsers={followedUsers}
                            onToggleFollow={toggleFollowUser}
                            isLiked={isLiked}
                            likes={Math.max(0, (post.like_count ?? post.likes_count ?? 0) + (likesOffsets[post.id] || 0))}
                            onLike={handleLikePost}
                            onEdit={setEditPost}
                            onVote={handleVote}
                            onDelete={handleDeletePost}
                          />
                        </div>
                      );
                    })
                  )}
                  
                  {hasMorePosts && filteredPosts.length > 0 && activeTab !== "Trades" && activeTab !== "Achievements" && activeTab !== "Saved" && activeTab !== "Reposts" && (
                    <div className="flex justify-center py-5">
                      <button
                        type="button"
                        onClick={() => {
                          const nextPage = postsPage + 1;
                          setPostsPage(nextPage);
                          fetchPostsData(nextPage);
                        }}
                        disabled={loadingPosts}
                        className="px-5 py-2 rounded-full text-[13px] font-semibold bg-slate-50 dark:bg-white/[0.06] border border-slate-200/80 dark:border-white/10 text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-white/[0.1] transition-all disabled:opacity-50 cursor-pointer"
                      >
                        {loadingPosts ? "Loading..." : "Load More Posts"}
                      </button>
                    </div>
                  )}
                </div>

              </div>
              </motion.div>

            </motion.div>

          </div>
        </div>

        <CreatePostModal
          isOpen={editPost !== null}
          onClose={() => setEditPost(null)}
          onSuccess={() => { setEditPost(null); fetchProfileAndData(); }}
          userId={profile?.id ?? ""}
          mode="edit"
          postId={editPost?.id}
          initialContent={editPost?.content}
          initialTags={editPost?.tags || []}
          initialMediaUrl={editPost?.media_url}
          initialMediaUrls={editPost?.media_urls}
          initialMediaType={editPost?.media_type as any}
        />
        {/* Real-time Image Zoom Lightbox Overlay */}
        {lightboxImage && createPortal(
          <div
            className="fixed inset-0 z-[99999] bg-slate-955/95 backdrop-blur-md flex items-center justify-center p-4 cursor-zoom-out animate-in fade-in duration-200"
            onClick={() => setLightboxImage(null)}
          >
            <button
              onClick={() => setLightboxImage(null)}
              className="absolute top-6 right-6 w-11 h-11 rounded-full bg-white/10 hover:bg-white/20 text-white flex items-center justify-center border border-white/10 transition-colors shadow-lg z-50 cursor-pointer"
            >
              <X size={20} />
            </button>
            <motion.img
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              transition={{ duration: 0.2 }}
              src={lightboxImage}
              alt="Full size setup chart"
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-[90vh] object-contain rounded-2xl shadow-2xl border border-white/10 select-none cursor-default"
            />
          </div>,
          document.body
        )}

        <FollowListModal
          isOpen={followListState.isOpen}
          onClose={() => setFollowListState({ ...followListState, isOpen: false })}
          userId={userIdSync}
          type={followListState.type}
        />

        <ShareProfileModal
          isOpen={isShareModalOpen}
          onClose={() => setIsShareModalOpen(false)}
          profile={{
            display_name: profile?.display_name,
            username: profile?.username,
            avatar_url: profile?.avatar_url,
            banner_url: profile?.banner_url,
            bio: profile?.bio,
            trading_style: profile?.trading_style,
            trades_count: totalTradesCount,
            win_rate: winRateVal,
            followers_count: followerCount,
            level: gamState?.level || 1,
          }}
        />
      </DashboardLayout>
    </>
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
