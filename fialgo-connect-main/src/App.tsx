import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, HashRouter, Route, Routes, Navigate, Outlet, useLocation } from "react-router-dom";
import { Suspense, lazy, useEffect } from "react";
import { PageTransition } from "./components/PageTransition";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { TradingProvider } from "@/contexts/TradingContext";
import { AuthGuard } from "@/components/AuthGuard";
import { MaintenanceGuard } from "@/components/MaintenanceGuard";
import { ProtectedLayout } from "./components/ProtectedLayout";
import CommunityShell from "./components/CommunityShell";
import { CustomCursor } from "./components/CustomCursor";
import { NetworkNotifier } from "@/components/NetworkNotifier";
import { AppUpdateBanner } from "@/components/AppUpdateBanner";
import { AdminRoute } from "./components/AdminRoute";
import FloatingHelpButton from "./components/FloatingHelpButton";
import GlobalPushNotificationListener from "@/components/notifications/GlobalPushNotificationListener";
import { PageLoader } from "./components/PageLoader";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { prefetchProtectedRoutes, prefetchPublicRoutes } from "@/utils/prefetchRoutes";

// ── All pages are lazy-loaded to split the bundle into per-route chunks.
// Helper to automatically recover if a chunk fails to load due to a new deployment:
function lazyWithRetry<T extends React.ComponentType<any>>(
  factory: () => Promise<{ default: T }>
) {
  const factorySource = factory.toString();
  const routeKey = factorySource.slice(factorySource.indexOf('import(')).replace(/[^a-z0-9]/gi, '').slice(0, 48) || 'route';
  return lazy(async () => {
    try {
      return await factory();
    } catch (error: any) {
      const isChunkError =
        error?.name === 'ChunkLoadError' ||
        error?.message?.includes('Failed to fetch dynamically imported module') ||
        error?.message?.includes('Loading chunk') ||
        error?.message?.includes('dynamically imported module');

      let alreadyRetried = false;
      try {
        alreadyRetried = Boolean(sessionStorage.getItem(key));
        if (isChunkError && !alreadyRetried) {
          sessionStorage.setItem(key, 'true');
        }
      } catch {
        // Ignore storage errors in restricted browsers/crawlers
      }

      if (isChunkError && !alreadyRetried) {
        window.location.reload();
        return { default: (() => null) as unknown as T };
      }
      throw error;
    }
  });
}

const Landing = lazyWithRetry(() => import("./pages/Landing"));
const ContactPublic = lazy(() => import("./pages/ContactPublic"));
const DownloadAppPublic = lazy(() => import("./pages/DownloadAppPublic"));
const Login = lazyWithRetry(() => import("./pages/Login"));
const Changelog = lazyWithRetry(() => import("./pages/Changelog"));
const AuthCallback = lazyWithRetry(() => import("./pages/AuthCallback"));
const Dashboard = lazyWithRetry(() => import("./pages/Dashboard"));
const Portfolio = lazyWithRetry(() => import("./pages/dashboard/Portfolio"));
const Reports = lazyWithRetry(() => import("./pages/dashboard/Reports"));
const Settings = lazyWithRetry(() => import("./pages/Settings"));
const BrokerConnect = lazyWithRetry(() => import("./pages/BrokerConnect"));
const Profile = lazyWithRetry(() => import("./pages/Profile"));
const Channel = lazy(() => import("./pages/Channel"));
const Inbox = lazyWithRetry(() => import("./pages/Inbox"));
const NotFound = lazy(() => import("./pages/NotFound"));
const RiskGuard = lazyWithRetry(() => import("./pages/RiskGuard"));
const Journal = lazyWithRetry(() => import("./pages/Journal"));
const Rewards = lazyWithRetry(() => import("./pages/Rewards"));
const VerifyEmail = lazyWithRetry(() => import("./pages/VerifyEmail"));
const Support = lazy(() => import("./pages/Support"));
const Feedback = lazy(() => import("./pages/Feedback"));
const Upgrade = lazyWithRetry(() => import("./pages/Upgrade"));
const Notifications = lazyWithRetry(() => import("./pages/Notifications"));
const ForgotPassword = lazyWithRetry(() => import("./pages/ForgotPassword"));
const ResetPassword = lazyWithRetry(() => import("./pages/ResetPassword"));
const CompetitionsDashboard = lazy(() => import("./pages/CompetitionsDashboard"));
const CompetitionsLeaderboard = lazy(() => import("./pages/CompetitionsLeaderboard"));
const CompetitionsRewards = lazy(() => import("./pages/CompetitionsRewards"));
const TradifiveAI = lazyWithRetry(() => import("./pages/TradifiveAI"));
const AITrading = lazy(() => import("./pages/AITrading"));
const AutoTradeDashboardPage = lazy(() => import('./pages/AutoTradeDashboardPage'));
const MyRobots = lazy(() => import('./pages/MyRobots'));
const StrategyBuilderPage = lazy(() => import('./pages/StrategyBuilderPage'));
const TradeHistory = lazy(() => import('./pages/TradeHistory'));
const EASetup = lazy(() => import('./pages/EASetup'));
const ChallengeConsole = lazy(() => import("./pages/ChallengeConsole"));
const Payouts = lazy(() => import("./pages/Payouts"));
const Transactions = lazy(() => import("./pages/Transactions"));
const Referrals = lazy(() => import("./pages/Referrals"));
const Create = lazy(() => import("./pages/create"));
const Home = lazyWithRetry(() => import("./pages/Home"));
const PostDetail = lazyWithRetry(() => import("./pages/PostDetail"));
const Discover = lazy(() => import("./pages/Discover"));
const UserProfilePublic = lazyWithRetry(() => import("./pages/UserProfilePublic"));
const AutoTradeLocked = lazy(() => import("./pages/AutoTradeLocked"));
const PrivacyPolicyPublic = lazy(() => import("./pages/PrivacyPolicyPublic"));
const TermsOfServicePublic = lazy(() => import("./pages/TermsOfServicePublic"));
const DeleteAccountPublic = lazy(() => import("./pages/DeleteAccountPublic"));
const RefundPolicyPublic = lazy(() => import("./pages/RefundPolicyPublic"));
const RiskDisclosurePublic = lazy(() => import("./pages/RiskDisclosurePublic"));
const CookiePolicyPublic = lazy(() => import("./pages/CookiePolicyPublic"));
const AmlKycPolicyPublic = lazy(() => import("./pages/AmlKycPolicyPublic"));
const OnboardingPage = lazy(() => import("./pages/Onboarding"));
const AccountFrozen = lazy(() => import("./pages/AccountFrozen"));
const AccountDeleted = lazy(() => import("./pages/AccountDeleted"));
const AdminOverview = lazy(() => import("./pages/admin/AdminOverview"));
const AdminAutoTrade = lazy(() => import("./pages/admin/AdminAutoTrade"));
const AdminUsers = lazy(() => import("./pages/admin/AdminUsers"));
const AdminDeleted = lazy(() => import("./pages/admin/AdminDeleted"));
const AdminTrading = lazy(() => import("./pages/admin/AdminTrading"));
const AdminFinance = lazy(() => import("./pages/admin/AdminFinance"));
const AdminSupport = lazy(() => import("./pages/admin/AdminSupport"));
const AdminLogs = lazy(() => import("./pages/admin/AdminLogs"));
const AdminWaitlist = lazy(() => import("./pages/admin/AdminWaitlist"));
const AdminSettlements = lazy(() => import("./pages/admin/AdminSettlements"));
const WeeklySettlements = lazy(() => import("./pages/WeeklySettlements"));
const BrokerAuth = lazy(() => import("./pages/BrokerAuth"));
const FiAlgoWorkspace = lazy(() => import("./pages/FiAlgoWorkspace"));

import { MarketProvider } from "@/contexts/MarketContext";
import { PresenceProvider } from "@/contexts/PresenceContext";
import { WorkspaceProvider } from "@/contexts/WorkspaceContext";
import { initGlobalHaptics } from "@/utils/haptics";
import { Capacitor } from "@capacitor/core";
import { App as CapApp } from "@capacitor/app";

const queryClient = new QueryClient();

const isElectron = navigator.userAgent.toLowerCase().includes('electron');
const AppRouter = isElectron ? HashRouter : BrowserRouter;

const DEFAULT_SEO = {
  title: 'TradiFive — AI Trading Journal, Risk Guard & Execution Terminal',
  description:
    'TradiFive is an AI-powered trading ecosystem with automated MT5 journaling, Risk Guard tilt protection, AI Coach debriefs, and discipline analytics.',
  canonicalPath: '/',
};

const PUBLIC_ROUTE_SEO: Record<
  string,
  { title: string; description: string; canonicalPath?: string }
> = {
  '/': DEFAULT_SEO,
  '/login': {
    title: 'TradiFive Login — Sign in to Your Trading Workspace | TradiFive',
    description:
      'Sign in to your TradiFive account to access your AI trading journal, live MT5 Risk Guard, and discipline analytics.',
  },
  '/signup': {
    title: 'Create Free Account — Get Started | TradiFive',
    description:
      'Create a free TradiFive account for automated trade journaling, Risk Guard loss cooldowns, and AI trade debriefs.',
  },
  '/register': {
    title: 'Create Free Account — Get Started | TradiFive',
    description:
      'Create a free TradiFive account for automated trade journaling, Risk Guard loss cooldowns, and AI trade debriefs.',
    canonicalPath: '/signup',
  },
  '/download': {
    title: 'Download TradiFive App — Desktop & Mobile | TradiFive',
    description:
      'Download the TradiFive desktop terminal and mobile app for instant MT5 sync, Risk Guard alerts, and trade journaling.',
  },
  '/changelog': {
    title: 'Changelog & Product Updates — TradiFive',
    description:
      'Explore the latest TradiFive releases, Risk Guard improvements, AI Coach updates, and execution tools.',
  },
  '/contact': {
    title: 'Contact TradiFive Support — Help & Inquiries | TradiFive',
    description:
      'Contact the TradiFive team for platform support, MT5 connection help, billing questions, or partnership inquiries.',
  },
  '/privacy-policy': {
    title: 'Privacy Policy — TradiFive',
    description: 'Read how TradiFive collects, protects, and processes trader account and execution data.',
    canonicalPath: '/privacy-policy',
  },
  '/privacy': {
    title: 'Privacy Policy — TradiFive',
    description: 'Read how TradiFive collects, protects, and processes trader account and execution data.',
    canonicalPath: '/privacy-policy',
  },
  '/terms-of-service': {
    title: 'Terms of Service — TradiFive',
    description: 'Review the TradiFive Terms of Service governing platform access, subscriptions, and trading tools.',
    canonicalPath: '/terms-of-service',
  },
  '/terms': {
    title: 'Terms of Service — TradiFive',
    description: 'Review the TradiFive Terms of Service governing platform access, subscriptions, and trading tools.',
    canonicalPath: '/terms-of-service',
  },
  '/refund-policy': {
    title: 'Refund & Cancellation Policy — TradiFive',
    description: 'Learn about TradiFive subscription cancellations, billing cycles, and refund eligibility.',
  },
  '/risk-disclosure': {
    title: 'Risk Disclosure — TradiFive',
    description: 'Important risk disclosure regarding financial markets, automated risk controls, and analytics tools.',
  },
  '/cookie-policy': {
    title: 'Cookie Policy — TradiFive',
    description: 'Details on how TradiFive uses essential and preference cookies across its web platform.',
  },
  '/aml-kyc-policy': {
    title: 'AML & KYC Policy — TradiFive',
    description: 'Anti-Money Laundering and Know Your Customer compliance policy for TradiFive.',
  },
  '/delete-account': {
    title: 'Account Deletion Request — TradiFive',
    description: 'Instructions and request portal for permanently deleting your TradiFive account and data.',
  },
};

const upsertHeadMeta = (selector: string, attr: 'name' | 'property', key: string, content: string) => {
  let el = document.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
};

const PublicRouteLayout = () => {
  const location = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });

    const seo = PUBLIC_ROUTE_SEO[location.pathname] ?? {
      title: DEFAULT_SEO.title,
      description: DEFAULT_SEO.description,
      canonicalPath: location.pathname,
    };
    const canonicalUrl = `https://www.tradifive.in${seo.canonicalPath ?? location.pathname}`;

    document.title = seo.title;
    upsertHeadMeta(
      'meta[name="robots"]',
      'name',
      'robots',
      'index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1'
    );
    upsertHeadMeta('meta[name="description"]', 'name', 'description', seo.description);
    upsertHeadMeta('meta[property="og:title"]', 'property', 'og:title', seo.title);
    upsertHeadMeta('meta[property="og:description"]', 'property', 'og:description', seo.description);
    upsertHeadMeta('meta[property="og:url"]', 'property', 'og:url', canonicalUrl);
    upsertHeadMeta('meta[name="twitter:title"]', 'name', 'twitter:title', seo.title);
    upsertHeadMeta('meta[name="twitter:description"]', 'name', 'twitter:description', seo.description);

    let canonicalLink = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonicalLink) {
      canonicalLink = document.createElement('link');
      canonicalLink.setAttribute('rel', 'canonical');
      document.head.appendChild(canonicalLink);
    }
    canonicalLink.setAttribute('href', canonicalUrl);
  }, [location.pathname]);

  return (
    <PageTransition key={location.pathname} className="w-full min-h-screen flex flex-col">
      <Outlet />
    </PageTransition>
  );
};

const AdminRouteLayout = () => {
  const location = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, [location.pathname]);

  return (
    <PageTransition key={location.pathname} className="w-full min-h-screen flex flex-col">
      <Outlet />
    </PageTransition>
  );
};

const App = () => {
  useEffect(() => {
    const cleanup = initGlobalHaptics();

    let backListenerPromise: Promise<{ remove: () => Promise<void> }> | null = null;
    if (Capacitor.isNativePlatform()) {
      backListenerPromise = CapApp.addListener("backButton", ({ canGoBack }) => {
        if (canGoBack && window.history.length > 1) {
          window.history.back();
        } else {
          CapApp.exitApp();
        }
      });
    }

    // Warm up chunks based on whether user has an active session so switching tabs is instant
    const prefetchRelevantRoutes = () => {
      try {
        const hasToken = Object.keys(localStorage).some(
          (k) => k.startsWith("sb-") && k.endsWith("-auth-token") && Boolean(localStorage.getItem(k))
        );
        if (hasToken) {
          prefetchProtectedRoutes();
        } else {
          prefetchPublicRoutes();
        }
      } catch {
        prefetchPublicRoutes();
      }
    };

    if (typeof window !== 'undefined' && 'requestIdleCallback' in window) {
      (window as any).requestIdleCallback(prefetchRelevantRoutes, { timeout: 600 });
    } else {
      setTimeout(prefetchRelevantRoutes, 400);
    }

    return () => {
      cleanup();
      if (backListenerPromise) {
        backListenerPromise.then((handle) => handle.remove()).catch(() => {});
      }
    };
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
    <TooltipProvider>
      <Toaster />
      <Sonner />
      <NetworkNotifier />
      <AppUpdateBanner />
      <MarketProvider>
        <TradingProvider>
          <PresenceProvider>
          <AppRouter>
            <GlobalPushNotificationListener />
            <WorkspaceProvider>
            <CustomCursor />
            <ErrorBoundary>
            <Suspense fallback={<PageLoader fullScreen />}>
              <Routes>
                {/* Public & Marketing Routes Wrapper with Animated Entrance */}
                <Route element={<PublicRouteLayout />}>
                  <Route path="/" element={isElectron ? <Navigate to="/home" replace /> : <Landing />} />
                  <Route path="/download" element={<DownloadAppPublic />} />
                  <Route path="/changelog" element={<Changelog />} />
                  <Route path="/updates" element={<Navigate to="/changelog" replace />} />
                  <Route path="/privacy-policy" element={<PrivacyPolicyPublic />} />
                  <Route path="/privacy" element={<PrivacyPolicyPublic />} />
                  <Route path="/terms-of-service" element={<TermsOfServicePublic />} />
                  <Route path="/terms" element={<TermsOfServicePublic />} />
                  <Route path="/delete-account" element={<DeleteAccountPublic />} />
                  <Route path="/refund-policy" element={<RefundPolicyPublic />} />
                  <Route path="/risk-disclosure" element={<RiskDisclosurePublic />} />
                  <Route path="/cookie-policy" element={<CookiePolicyPublic />} />
                  <Route path="/aml-kyc-policy" element={<AmlKycPolicyPublic />} />
                  <Route path="/login" element={<Login />} />
                  <Route path="/signup" element={<Login />} />
                  <Route path="/register" element={<Login />} />
                  <Route path="/auth-callback" element={<AuthCallback />} />
                  <Route path="/contact" element={<ContactPublic />} />
                  <Route path="/forgot-password" element={<ForgotPassword />} />
                  <Route path="/reset-password" element={<ResetPassword />} />
                  <Route path="/verify-email" element={<VerifyEmail />} />
                  <Route path="/features/*" element={<Navigate to="/" replace />} />
                  <Route path="/onboarding" element={<OnboardingPage />} />
                  <Route path="/account-frozen" element={<AccountFrozen />} />
                  <Route path="/account-deleted" element={<AccountDeleted />} />
                  <Route path="/broker-auth/:brokerId" element={<BrokerAuth />} />
                </Route>
                {/* Protected Routes Wrapper */}
                <Route element={<ProtectedLayout />}>
                  {/* Persistent Community Shell: Top Logo, Profile/Bell, and 5-Icon Bar stay fixed while lower content animates */}
                  <Route element={<CommunityShell />}>
                    <Route path="/home" element={<Home />} />
                    <Route path="/discover" element={<Discover />} />
                    <Route path="/marketplace" element={<Discover />} />
                    <Route path="/auto-trade/marketplace" element={<Discover />} />
                    <Route path="/marketplace/store" element={<Discover />} />
                    <Route path="/marketplace/signals" element={<Discover />} />
                    <Route path="/store" element={<Discover />} />
                    <Route path="/learning" element={<Discover />} />
                    <Route path="/courses" element={<Discover />} />
                    <Route path="/creator/live" element={<Navigate to="/home" replace />} />
                    <Route path="/channel" element={<Channel />} />
                    <Route path="/channel/:channelId" element={<Channel />} />
                    <Route path="/inbox" element={<Inbox />} />
                  </Route>
                  <Route path="/post/:postId" element={<PostDetail />} />
                  <Route path="/dashboard" element={<Dashboard />} />
                  <Route path="/dashboard/portfolio" element={<Navigate to="/dashboard?tab=portfolio" replace />} />
                  <Route path="/dashboard/brokers" element={<Navigate to="/settings?tab=trading" replace />} />
                  <Route path="/dashboard/reports" element={<Navigate to="/dashboard?tab=reports" replace />} />
                  <Route path="/reports" element={<Navigate to="/dashboard?tab=reports" replace />} />
                  <Route path="/broker-connect" element={<Navigate to="/settings?tab=trading" replace />} />
                  <Route path="/journal" element={<Journal />} />
                  <Route path="/charts" element={<Navigate to="/journal" replace />} />
                  <Route path="/chart" element={<Navigate to="/journal" replace />} />
                  <Route path="/analytics" element={<Navigate to="/journal" replace />} />
                  <Route path="/journal/history" element={<TradeHistory />} />
                  <Route path="/journal/mistakes" element={<Navigate to="/journal" replace />} />
                  <Route path="/mistakes" element={<Navigate to="/journal" replace />} />
                  <Route path="/mistake-tracking" element={<Navigate to="/journal" replace />} />
                  <Route path="/journal/tags" element={<Navigate to="/journal" replace />} />
                  <Route path="/risk-guard" element={<RiskGuard />} />
                  <Route path="/risk-guard/limits" element={<Navigate to="/risk-guard" replace />} />
                  <Route path="/risk-guard/exposure" element={<Navigate to="/risk-guard" replace />} />
                  <Route path="/risk-guard/kill-switch" element={<Navigate to="/risk-guard" replace />} />
                  <Route path="/settings" element={<Settings />} />
                  <Route path="/ai-coach" element={<TradifiveAI />} />
                  <Route path="/ai-coach/chat" element={<Navigate to="/ai-coach" replace />} />
                  <Route path="/ai-coach/feedback" element={<Navigate to="/ai-coach" replace />} />
                  <Route path="/ai-coach/goals" element={<Navigate to="/ai-coach" replace />} />
                  <Route path="/fialgo" element={<FiAlgoWorkspace />} />
                  <Route path="/fialgo/autotrade" element={<FiAlgoWorkspace defaultTab="autotrade" />} />
                  <Route path="/fialgo/backtesting" element={<Navigate to="/auto-trade/active-bots" replace />} />
                  <Route path="/fialgo/strategy" element={<FiAlgoWorkspace defaultTab="strategy" />} />
                  <Route path="/fialgo/bots" element={<FiAlgoWorkspace defaultTab="bots" />} />
                  <Route path="/fialgo/logs" element={<FiAlgoWorkspace defaultTab="logs" />} />
                  <Route path="/autotrade" element={<AutoTradeLocked />} />
                  <Route path="/auto-trade" element={<AutoTradeLocked />} />
                  <Route path="/auto-trade/setup" element={<AutoTradeLocked />} />
                  <Route path="/auto-trade/dashboard" element={<AutoTradeLocked />} />
                  <Route path="/auto-trade/active-bots" element={<AutoTradeLocked />} />
                  <Route path="/auto-trade/builder" element={<AutoTradeLocked />} />
                  <Route path="/strategy-builder" element={<AutoTradeLocked />} />
                  <Route path="/strategy" element={<AutoTradeLocked />} />
                  <Route path="/auto-trade/backtest" element={<AutoTradeLocked />} />
                  <Route path="/backtest" element={<AutoTradeLocked />} />
                  <Route path="/auto-trade/history" element={<TradeHistory />} />
                  <Route path="/history" element={<TradeHistory />} />
                  <Route path="/order-history" element={<TradeHistory />} />
                  <Route path="/auto-trade/license" element={<EASetup />} />
                  <Route path="/license" element={<EASetup />} />
                  <Route path="/activation" element={<EASetup />} />
                  <Route path="/ai-trading" element={<AutoTradeLocked />} />
                  <Route path="/rewards" element={<Rewards />} />
                  <Route path="/profile" element={<Profile />} />
                  <Route path="/user/:username" element={<UserProfilePublic />} />
                  <Route path="/channels" element={<Navigate to="/channel" replace />} />
                  <Route path="/channels/all" element={<Navigate to="/channel" replace />} />
                  <Route path="/messages" element={<Navigate to="/inbox" replace />} />
                  <Route path="/channels/messages" element={<Navigate to="/inbox" replace />} />
                  <Route path="/discover/strategies" element={<Navigate to="/discover" replace />} />
                  <Route path="/discover/traders" element={<Navigate to="/discover" replace />} />
                  <Route path="/finance" element={<Navigate to="/dashboard/portfolio" replace />} />
                  <Route path="/support" element={<Support />} />
                  <Route path="/feedback" element={<Feedback />} />
                  <Route path="/upgrade" element={<Upgrade />} />
                  <Route path="/notifications" element={<Notifications />} />
                  <Route path="/competitions/dashboard" element={<CompetitionsDashboard />} />
                  <Route path="/competitions/leaderboard" element={<CompetitionsLeaderboard />} />
                  <Route path="/competitions/challenge/:id" element={<ChallengeConsole />} />
                  <Route path="/competitions/payouts" element={<Payouts />} />
                  <Route path="/competitions/transaction" element={<Transactions />} />
                  <Route path="/competitions/rewards" element={<CompetitionsRewards />} />
                  <Route path="/referrals" element={<Referrals />} />
                  <Route path="/weekly-settlements" element={<WeeklySettlements />} />
                  <Route path="/settlements" element={<Navigate to="/weekly-settlements" replace />} />
                  <Route path="/creator/*" element={<Navigate to="/home" replace />} />
                </Route>

                {/* Admin Routes with Role-Based Access Control */}
                <Route element={<AdminRouteLayout />}>
                  <Route path="/admin" element={<AdminRoute><AdminOverview /></AdminRoute>} />
                  <Route path="/admin/auto-trade" element={<AdminRoute allowedRoles={['super_admin', 'ceo', 'finance_admin']}><AdminAutoTrade /></AdminRoute>} />
                  <Route path="/admin/settlements" element={<AdminRoute allowedRoles={['super_admin', 'ceo', 'finance_admin']}><AdminSettlements /></AdminRoute>} />
                  <Route path="/admin/users" element={<AdminRoute allowedRoles={['super_admin', 'ceo']}><AdminUsers /></AdminRoute>} />
                  <Route path="/admin/deleted" element={<AdminRoute allowedRoles={['super_admin', 'ceo']}><AdminDeleted /></AdminRoute>} />
                  <Route path="/admin/trading" element={<AdminRoute allowedRoles={['super_admin', 'ceo']}><AdminTrading /></AdminRoute>} />
                  <Route path="/admin/finance" element={<AdminRoute allowedRoles={['super_admin', 'ceo', 'finance_admin']}><AdminFinance /></AdminRoute>} />
                  <Route path="/admin/support" element={<AdminRoute allowedRoles={['super_admin', 'ceo', 'support_agent']}><AdminSupport /></AdminRoute>} />
                  <Route path="/admin/logs" element={<AdminRoute allowedRoles={['super_admin', 'ceo']}><AdminLogs /></AdminRoute>} />
                  <Route path="/admin/waitlist" element={<AdminRoute allowedRoles={['super_admin', 'ceo']}><AdminWaitlist /></AdminRoute>} />
                </Route>

                <Route path="*" element={<PageTransition className="w-full min-h-screen flex flex-col"><NotFound /></PageTransition>} />
              </Routes>
            </Suspense>
            </ErrorBoundary>
            <FloatingHelpButton />
            </WorkspaceProvider>
          </AppRouter>
          </PresenceProvider>
        </TradingProvider>
      </MarketProvider>
    </TooltipProvider>
  </QueryClientProvider>
  );
};

export default App;
