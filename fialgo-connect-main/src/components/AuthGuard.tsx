import { useEffect, useState, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { UsernameSetup } from "./UsernameSetup";
import { PageLoader } from "./PageLoader";
import { prefetchProtectedRoutes } from "@/utils/prefetchRoutes";
import { applyLightThemeDefault, THEME_OWNER_KEY } from "@/utils/themeTransition";

const AUTH_VERIFIED_UID_KEY = "tradifive_auth_ok_uid";

function isUnverifiedEmailSession(user: any): boolean {
  if (!user) return false;
  const provider = user.app_metadata?.provider;
  const isEmailProvider = !provider || provider === 'email';
  if (!isEmailProvider) return false;
  return !user.email_confirmed_at || user.app_metadata?.signup_otp_verified === false;
}

/**
 * Synchronously checks whether a verified Supabase session exists in localStorage
 * so returning/signed-in users skip the blocking auth spinner & network waterfall.
 */
function hasVerifiedCachedSession(): boolean {
  try {
    const verifiedUid = localStorage.getItem(AUTH_VERIFIED_UID_KEY);
    if (!verifiedUid) return false;
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith("sb-") && key.endsWith("-auth-token")) {
        const raw = localStorage.getItem(key);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        if (
          parsed?.access_token &&
          parsed?.user?.id === verifiedUid &&
          !isUnverifiedEmailSession(parsed?.user)
        ) {
          return true;
        }
      }
    }
  } catch {
    // Fall back to standard async session check
  }
  return false;
}

export const AuthGuard = ({ children }: { children: React.ReactNode }) => {
  const [isLoading, setIsLoading] = useState(() => !hasVerifiedCachedSession());
  const [requiresSetup, setRequiresSetup] = useState(false);
  const [setupInitialStep] = useState<'username' | 'market'>('username');
  const [sessionUser, setSessionUser] = useState<any>(null);
  const navigate = useNavigate();
  const isMounted = useRef(true);

  // Handle initial theme application (always default to white/light unless explicitly set for active user)
  useEffect(() => {
    const savedTheme = localStorage.getItem("theme") || "light";
    const themeOwner = localStorage.getItem(THEME_OWNER_KEY);
    if (savedTheme === 'dark' && themeOwner) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
      localStorage.setItem("theme", "light");
      localStorage.setItem("tradifive_user_theme", "light");
    }
  }, []);

  useEffect(() => {
    isMounted.current = true;

    const checkSession = async () => {
      try {
        // Use getSession() — it reads from local storage without acquiring
        // the auth lock. This avoids NavigatorLockAcquireTimeoutError when
        // multiple components (AuthGuard, useDashboardData, AppSidebar)
        // all try to call getUser() simultaneously on mount.
        let { data: { session } } = await supabase.auth.getSession();

        if (!session) {
          // If URL has OAuth callback params, wait for Supabase to finish exchanging before navigating away
          const hasOAuthParams = window.location.search.includes('code=') || window.location.hash.includes('access_token=');
          if (hasOAuthParams) {
            // Wait up to 3 seconds for session to populate from URL
            const startWait = Date.now();
            while (!session && Date.now() - startWait < 3000) {
              await new Promise(r => setTimeout(r, 200));
              const res = await supabase.auth.getSession();
              session = res.data.session;
            }
          }
        }

        if (!session || isUnverifiedEmailSession(session.user)) {
          localStorage.removeItem(AUTH_VERIFIED_UID_KEY);
          sessionStorage.removeItem("fialgo_loaded");
          if (session) {
            await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
          }
          if (isMounted.current) {
            navigate("/login");
          }
          return;
        }

        // Kick off background chunk prefetch as soon as a valid session exists
        prefetchProtectedRoutes();

        // If user was already verified earlier, unblock UI immediately without waiting on profiles DB
        const isCachedValid = localStorage.getItem(AUTH_VERIFIED_UID_KEY) === session.user.id;
        if (isCachedValid && isMounted.current) {
          setIsLoading(false);
        }

        // ── Send "New sign-in detected" email for OAuth logins ──────────────
        // This runs in checkSession (not onAuthStateChange) because for OAuth redirects,
        // Supabase fires SIGNED_IN BEFORE React's useEffect registers the listener.
        // Here we reliably have the session available.
        const isFreshOAuthLogin = sessionStorage.getItem("fresh_login") === "true";
        const provider = session.user?.app_metadata?.provider;

        if (isFreshOAuthLogin && (provider === "google" || provider === "apple")) {
          // Clear immediately — prevents duplicate sends on fast re-renders
          sessionStorage.removeItem("fresh_login");

          if (session.access_token) {
            const method = provider === "google" ? "Google" : "Apple";
            fetch('/api/auth-email-otp', {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${session.access_token}`,
              },
              body: JSON.stringify({
                action: "login_alert",
                method,
                redirectOrigin: window.location.origin,
              }),
            }).catch(() => {/* Non-critical */ });
          }
        }
        // ───────────────────────────────────────────────────────────────────

        // Ensure a profile row exists for OAuth users (Google, GitHub)
        if (session?.user) {
          const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
          if (aal?.nextLevel === 'aal2' && aal?.currentLevel !== 'aal2') {
            localStorage.removeItem(AUTH_VERIFIED_UID_KEY);
            if (isMounted.current) {
              navigate("/login?mfa=required", { replace: true });
            }
            return;
          }

          const user = session.user;
          setSessionUser(user);
          try {
            if (localStorage.getItem(THEME_OWNER_KEY) !== user.id) {
              applyLightThemeDefault(user.id);
            }
          } catch {
            // Ignore storage access errors
          }
          const isValidUUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(user.id);

          if (isValidUUID) {
            const { data: existingProfile } = await supabase
              .from('profiles')
              .select('id, username, has_chosen_username, is_banned, is_frozen, full_name, preferred_market')
              .eq('id', user.id)
              .maybeSingle();

            if (existingProfile && (existingProfile.is_banned || existingProfile.is_frozen)) {
              // User is banned or restricted
              localStorage.removeItem(AUTH_VERIFIED_UID_KEY);
              sessionStorage.removeItem("fialgo_loaded");
              if (isMounted.current) {
                navigate("/account-frozen");
              }
              return;
            }

            if (!existingProfile) {
              // Verify if the user actually exists in auth.users
              const { data: authUserData, error: authUserErr } = await supabase.auth.getUser();
              if (authUserErr || !authUserData?.user) {
                // Ghost session from deleted user: purge stale caches and redirect
                localStorage.removeItem(AUTH_VERIFIED_UID_KEY);
                sessionStorage.clear();
                try {
                  localStorage.removeItem("fialgo_local_posts");
                  localStorage.removeItem("tradifive_discover_cache_v1");
                  localStorage.removeItem("home_cache_feeds");
                } catch (_) {}
                await supabase.auth.signOut();
                if (isMounted.current) {
                  navigate("/login");
                }
                return;
              }

              // First-time OAuth user — create a profile from auth metadata with has_chosen_username = false
              const meta = user.user_metadata || {};
              const emailUsername = user.email?.split('@')[0]?.toLowerCase().replace(/[^a-z0-9]/g, '') || "trader";
              const resolvedName = meta.full_name || meta.name || `${meta.first_name || ''} ${meta.last_name || ''}`.trim() || emailUsername;
              const resolvedUsername = emailUsername + Math.floor(100 + Math.random() * 900);

              await supabase.from('profiles').upsert({
                id: user.id,
                email: user.email,
                first_name: meta.first_name || resolvedName.split(' ')[0] || "",
                last_name: meta.last_name || resolvedName.split(' ').slice(1).join(' ') || "",
                full_name: resolvedName,
                display_name: resolvedName,
                username: resolvedUsername,
                has_chosen_username: false,
                avatar_url: meta.avatar_url || meta.picture || "/default-avatar.svg",
                xp_total: 0,
                xp_level: 1,
                streak_days: 0,
                created_at: new Date().toISOString(),
              }, { onConflict: 'id' });

              if (isMounted.current && window.location.pathname !== '/onboarding') {
                navigate("/onboarding", { replace: true });
                return;
              }
            } else {
              if (
                (existingProfile.has_chosen_username === false || existingProfile.has_chosen_username === null) &&
                user.user_metadata?.onboarding_completed !== true
              ) {
                localStorage.removeItem(AUTH_VERIFIED_UID_KEY);
                if (isMounted.current && window.location.pathname !== '/onboarding') {
                  navigate("/onboarding", { replace: true });
                  return;
                }
              } else {
                if (existingProfile.has_chosen_username !== true && user.user_metadata?.onboarding_completed === true) {
                  const metaPatch: Record<string, any> = { has_chosen_username: true };
                  if (user.user_metadata?.username) {
                    metaPatch.username = user.user_metadata.username;
                  }
                  if (user.user_metadata?.display_name || user.user_metadata?.full_name) {
                    metaPatch.display_name = user.user_metadata.display_name || user.user_metadata.full_name;
                    metaPatch.full_name = user.user_metadata.full_name || user.user_metadata.display_name;
                  }
                  supabase.from('profiles').update(metaPatch).eq('id', user.id).then(() => {});
                }
                localStorage.setItem(AUTH_VERIFIED_UID_KEY, user.id);
              }
            }
          }
        }

        if (!isMounted.current) return;

        sessionStorage.setItem("fialgo_loaded", "true");

        // ── Realtime Listener for Profile Status Changes ──
        const profileChannel = supabase.channel(`authguard_profile_${session.user.id}`)
          .on('postgres_changes', {
            event: 'UPDATE',
            schema: 'public',
            table: 'profiles',
            filter: `id=eq.${session.user.id}`
          }, async (payload) => {
            const updatedProfile = payload.new;
            if (updatedProfile && (updatedProfile.is_banned || updatedProfile.is_frozen)) {
              localStorage.removeItem(AUTH_VERIFIED_UID_KEY);
              sessionStorage.removeItem("fialgo_loaded");
              if (isMounted.current) {
                navigate("/account-frozen");
              }
            }
          })
          .subscribe();

        // ──────────────────────────────────────────────────

        setIsLoading(false);
      } catch (err) {
        if (isMounted.current) {
          const isElectron = navigator.userAgent.toLowerCase().includes('electron');
          navigate(isElectron ? "/login" : "/");
        }
        setIsLoading(false);
      }
    };

    checkSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, session) => {
      // Only redirect on an explicit user-initiated sign out.
      // Ignore transient events like TOKEN_REFRESHED or INITIAL_SESSION
      // that can briefly produce a null session during token refresh.
      if (event === "SIGNED_OUT" && !session) {
        if (isMounted.current) {
          localStorage.removeItem(AUTH_VERIFIED_UID_KEY);
          sessionStorage.removeItem("fialgo_loaded");
          const isElectron = navigator.userAgent.toLowerCase().includes('electron');
          navigate(isElectron ? "/login" : "/");
        }
      }

      // Send "New sign-in detected" security email for OAuth logins (Google, Apple).
      // fresh_login marker is set by finalizeLogin (email/password) — exclude those 
      // since they already call the Edge Function directly.
      // For OAuth, the page reloads so we detect via SIGNED_IN event + provider check.
      if (event === "SIGNED_IN" && session) {
        const provider = session.user?.app_metadata?.provider;
        const isFreshLogin = sessionStorage.getItem("fresh_login") === "true";

        if ((provider === "google" || provider === "apple") && isFreshLogin) {
          // Clear the marker immediately to prevent duplicate sends
          sessionStorage.removeItem("fresh_login");

          if (session.access_token) {
            const method = provider === "google" ? "Google" : "Apple";
            fetch('/api/auth-email-otp', {
              method: "POST",
              headers: {
                "Content-Type": "application/json",
                "Authorization": `Bearer ${session.access_token}`,
              },
              body: JSON.stringify({
                action: "login_alert",
                method,
                redirectOrigin: window.location.origin,
              }),
            }).catch(() => {/* Non-critical */ });
          }
        }
      }
    });

    return () => {
      isMounted.current = false;
      subscription.unsubscribe();

      // Clean up the realtime channel
      supabase.getChannels().forEach(channel => {
        if (channel.topic.startsWith('realtime:authguard_profile_')) {
          supabase.removeChannel(channel);
        }
      });
    };
  }, [navigate]);

  if (isLoading) {
    return <PageLoader fullScreen />;
  }

  return (
    <>
      {requiresSetup && sessionUser && (
        <UsernameSetup
          user={sessionUser}
          initialStep={setupInitialStep}
          onComplete={() => setRequiresSetup(false)}
        />
      )}
      {children}
    </>
  );
};





