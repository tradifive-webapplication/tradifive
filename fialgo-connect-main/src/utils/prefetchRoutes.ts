let communityPrefetched = false;
let protectedPrefetched = false;

/**
 * Preload lightweight public/social chunks when the browser is idle.
 */
export function prefetchPublicRoutes(): void {
  if (communityPrefetched) return;
  communityPrefetched = true;
  void import("../pages/Login");
  void import("../pages/UserProfilePublic");
}

/**
 * Preload core authenticated app chunks in the background so switching between
 * Home, Dashboard, Settings, Journal, Risk Guard, AI Coach, and Upgrade feels instant
 * without showing a route-level Suspense spinner.
 */
export function prefetchProtectedRoutes(): void {
  if (protectedPrefetched) return;
  protectedPrefetched = true;

  const schedule = () => {
    void import("../pages/Home");
    void import("../pages/Settings");
    void import("../pages/Dashboard");
    void import("../pages/Journal");
    void import("../pages/RiskGuard");
    void import("../pages/TradifiveAI");
    void import("../pages/Upgrade");
    void import("../pages/Profile");
    void import("../pages/Discover");
    void import("../pages/Inbox");
    void import("../pages/Channel");
    void import("../pages/PostDetail");
    void import("../pages/Notifications");
    void import("../pages/UserProfilePublic");
  };

  if (typeof window !== "undefined" && "requestIdleCallback" in window) {
    (window as any).requestIdleCallback(schedule, { timeout: 600 });
  } else {
    setTimeout(schedule, 250);
  }
}
