import { useState, useEffect, useRef } from "react";
import {
   User as IconlyUser,
   Message as IconlyMessage,
   Lock as IconlyLock,
   Show as IconlyShow,
   Hide as IconlyHide,
   ArrowRight as IconlyArrowRight,
   ArrowLeft as IconlyArrowLeft
} from "react-iconly";


import { Mail, RefreshCw, CheckCircle2 } from "lucide-react";
import { useNavigate, Link, useLocation } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import { useIsMobile } from "@/hooks/use-mobile";
// Icons handled entirely via react-iconly
import {
  InputOTP,
  InputOTPGroup,
  InputOTPSlot,
} from "@/components/ui/input-otp";
import { AnimatedInput } from "@/components/ui/animated-input";
import tradifiveLogo from "@/assets/tradifive-login-logo.png";
import { supabase } from "@/lib/supabase";
import { PushableButton } from "@/components/PushableButton";
import { toast } from "sonner";
import { recordUserActivity } from "@/lib/activity";
import { loginLimiter, otpLimiter } from "@/lib/rateLimiter";
import { sanitizeEmail, sanitizeName, sanitizeReferralCode, validatePassword } from "@/lib/sanitize";
import {
  capturePendingReferralCode,
  getPendingReferralCode,
  syncPendingReferralToServer,
} from "@/lib/referralStorage";
import { checkUserAutoTradeAccess } from "@/utils/autoTradeAccess";
import { applyLightThemeDefault } from "@/utils/themeTransition";

export default function Login() {
  const location = useLocation();
  const searchParams = new URLSearchParams(location.search);
  // Capture and persist referral code across page refreshes and OAuth redirects
  const [referralCode, setReferralCode] = useState<string>(() =>
    capturePendingReferralCode(window.location.search)
  );
  useEffect(() => {
    const captured = capturePendingReferralCode(location.search);
    if (captured && captured !== referralCode) {
      setReferralCode(captured);
    }
  }, [location.search, referralCode]);
  const isSignupPath = location.pathname === '/signup' || location.pathname === '/register';
  const [isLogin, setIsLogin] = useState(!isSignupPath && location.state?.mode !== 'signup' && !referralCode);
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPw, setShowPw] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [step, setStep] = useState<'auth' | 'otp' | 'verify_signup' | 'forgot_password'>('auth');
  const [otpCode, setOtpCode] = useState("");
  const [isResetSent, setIsResetSent] = useState(false);
  const [lockoutSeconds, setLockoutSeconds] = useState(0);
  const [tempUser, setTempUser] = useState<any>(null);
  const [mfaChallenge, setMfaChallenge] = useState<{ factorId: string; challengeId: string } | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [otpDeliveryError, setOtpDeliveryError] = useState<string | null>(null);

  useEffect(() => {
    if (resendCooldown > 0) {
      const timer = setTimeout(() => setResendCooldown(resendCooldown - 1), 1000);
      return () => clearTimeout(timer);
    }
  }, [resendCooldown]);

  // Handle email verification callback or OAuth error/return
  useEffect(() => {
    const verifiedParam = searchParams.get('verified');
    const oauthError = searchParams.get('oauth_error');
    const hash = window.location.hash;

    if (oauthError) {
      toast.error(`Google Login: ${decodeURIComponent(oauthError)}`, { duration: 10000 });
      return;
    }

    if (hash.includes('error=')) {
      const params = new URLSearchParams(hash.replace(/^#/, '?'));
      const errorDesc = params.get('error_description') || params.get('error');
      if (errorDesc) {
        toast.error(`Login error: ${decodeURIComponent(errorDesc)}`, { duration: 10000 });
        return;
      }
    }

    // Handle explicit email verification redirects before checking generic OAuth callbacks
    const isOAuth = (hash.includes('access_token=') || searchParams.has('code')) && verifiedParam !== 'true';
    const isSignupCallback = verifiedParam === 'true' || (!isOAuth && ((hash.includes('type=signup') && !hash.includes('access_token=')) || hash.includes('confirmation_token')));
    if (isSignupCallback) {
      setIsLogin(true);
      setStep('auth');
      supabase.auth.signOut().catch(() => {});
      toast.success("Email verified successfully! Please enter your password to sign in.", { duration: 8000 });
      try {
        window.history.replaceState({}, document.title, window.location.pathname);
      } catch {
        // Ignore history state restrictions
      }
    }
  }, [location.search, location.hash]);
  const navigate = useNavigate();
  const isMobile = useIsMobile();

  // Force white mode only on the login/register pages and disable page-level scrolling
  useEffect(() => {
    document.documentElement.classList.remove("dark");

    // Save original overflow styles
    const originalBodyOverflow = document.body.style.overflow;
    const originalHtmlOverflow = document.documentElement.style.overflow;

    // Disable scrolling on body and html
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    return () => {
      // Restore original overflow styles on unmount
      document.body.style.overflow = originalBodyOverflow;
      document.documentElement.style.overflow = originalHtmlOverflow;
    };
  }, []);

  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const modeParam = params.get('mode');
    if (
      location.pathname === '/signup' ||
      location.pathname === '/register' ||
      location.state?.mode === 'signup' ||
      modeParam === 'signup'
    ) {
      setIsLogin(false);
    } else if (location.state?.mode === 'login' || modeParam === 'login') {
      setIsLogin(true);
    }

    // If returning from an explicit logout or logout param is present, ensure local session is purged
    const isLogoutIntent = params.get('logout') === 'true' || sessionStorage.getItem('fialgo_logged_out') === 'true';
    if (isLogoutIntent) {
      supabase.auth.signOut({ scope: 'local' }).catch(() => {});
      try {
        sessionStorage.removeItem('fialgo_logged_out');
      } catch {
        // Ignore storage access errors
      }
    }

    const mfaParam = params.get('mfa');
    if (mfaParam === 'required' && !isLogoutIntent) {
      supabase.auth.getSession().then(async ({ data: { session } }) => {
        if (!session?.user) return;
        const { data: mfaList } = await supabase.auth.mfa.listFactors();
        const verifiedTotp = mfaList?.totp?.find((f: any) => f.status === 'verified');
        if (!verifiedTotp) {
          await finalizeLogin(session.user, "Google OAuth");
          return;
        }
        const { data: challengeData, error: challengeError } = await supabase.auth.mfa.challenge({
          factorId: verifiedTotp.id,
        });
        if (challengeError || !challengeData?.id) {
          toast.error("Could not start 2FA verification challenge. Please sign in again.");
          return;
        }
        setMfaChallenge({ factorId: verifiedTotp.id, challengeId: challengeData.id });
        setTempUser(session.user);
        setOtpCode("");
        setStep('otp');
      });
      return;
    }

    const verifiedParam = params.get('verified');
    // Only auto-finalize if an explicit OAuth callback code or access_token is present and NOT an email signup confirmation
    const hash = window.location.hash || '';
    const hasOAuthReturn = verifiedParam !== 'true' && (hash.includes('access_token=') || params.has('code'));

    if (hasOAuthReturn) {
      const { data: { subscription } } = supabase.auth.onAuthStateChange(async (event, session) => {
        if (session?.user && event === 'SIGNED_IN') {
          const { data: aal } = await supabase.auth.mfa.getAuthenticatorAssuranceLevel();
          if (aal?.nextLevel === 'aal2' && aal?.currentLevel !== 'aal2') {
            const { data: mfaList } = await supabase.auth.mfa.listFactors();
            const verifiedTotp = mfaList?.totp?.find((f: any) => f.status === 'verified');
            if (verifiedTotp) {
              const { data: challengeData } = await supabase.auth.mfa.challenge({ factorId: verifiedTotp.id });
              if (challengeData?.id) {
                setMfaChallenge({ factorId: verifiedTotp.id, challengeId: challengeData.id });
                setTempUser(session.user);
                setOtpCode("");
                setStep('otp');
                return;
              }
            }
          }
          applyLightThemeDefault(session.user.id);

          const { data: prof } = await supabase
            .from('profiles')
            .select('has_chosen_username')
            .eq('id', session.user.id)
            .maybeSingle();

          if (!prof || prof.has_chosen_username === false || prof.has_chosen_username === null) {
            navigate("/onboarding", { replace: true });
          } else {
            navigate("/home", { replace: true });
          }
        }
      });

      return () => {
        subscription.unsubscribe();
      };
    }
  }, [location.pathname, location.search, location.state?.mode, navigate]);

  const finalizeLogin = async (user: any, loginMethod = "Email & Password") => {
    // Reset the login rate limiter on successful auth
    loginLimiter.reset();

    // Always default to white/light theme immediately after login for any user
    applyLightThemeDefault(user?.id);

    // Sync any pending referral code captured prior to login / OAuth
    const pendingRef = getPendingReferralCode() || user?.user_metadata?.referred_by;
    if (pendingRef) {
      const { data: { session: activeSession } } = await supabase.auth.getSession();
      if (activeSession?.access_token) {
        await syncPendingReferralToServer(activeSession.access_token, pendingRef);
      }
    }

    // Clear old cached profile from localStorage to prevent session pollution.
    // NOTE: We only store non-sensitive theme/preferences in localStorage.
    // Profile data is fetched fresh from Supabase on each session.
    try {
      localStorage.removeItem("tradifive_cached_display_name");
      localStorage.removeItem("tradifive_cached_username");
      localStorage.removeItem("tradifive_cached_avatar_url");
      localStorage.removeItem("tradifive_cached_mt5_acc");

      // Clear any previous auto-trade setup & payment state so new user starts clean
      localStorage.removeItem("tradifive_auto_trade_setup");
      localStorage.removeItem("tradifive_connected_mt5_account");
      localStorage.removeItem("tradifive_ib_proof_request");
      localStorage.removeItem("tradifive_payment_request");
      localStorage.removeItem("tradifive_payment_status");
      localStorage.removeItem("fialgo_user_profile");

      // Clear any stale mock profile overrides from localStorage
      const keysToRemove: string[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && (key.startsWith('tradifive_mock_profile_') || key.startsWith('tradifive_privacy_user_'))) {
          keysToRemove.push(key);
        }
      }
      keysToRemove.forEach(key => localStorage.removeItem(key));
    } catch (e) {
      console.warn("localStorage not accessible during login cleanup");
    }

    // Verify whether this specific user already has an approved AutoTrade setup in database
    if (user?.id) {
      checkUserAutoTradeAccess(user.id).catch(() => {});
    }

    // Set marker for fresh login so the listener knows to redirect
    sessionStorage.setItem('fresh_login', 'true');

    try {
      // Update last_login_at timestamp
      await supabase
        .from('profiles')
        .update({ last_login_at: new Date().toISOString() })
        .eq('id', user.id);

      // Record activity
      await recordUserActivity('LOGIN', `User logged in from ${window.location.hostname}`);

      // Fire the "New sign-in detected" security email — runs in background, non-blocking
      const { data: sessionData } = await supabase.auth.getSession();
      if (sessionData?.session?.access_token) {
        fetch('/api/auth-email-otp', {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
            "Authorization": `Bearer ${sessionData.session.access_token}`,
          },
          body: JSON.stringify({
            action: "login_alert",
            method: loginMethod,
            redirectOrigin: window.location.origin,
          }),
        }).catch(() => {/* Non-critical — don't block login */ });
      }
    } catch {
      // Non-critical: don't block login on audit failures
    }

    toast.success("Welcome back!");

    const { data: prof } = await supabase
      .from('profiles')
      .select('has_chosen_username')
      .eq('id', user.id)
      .maybeSingle();

    if (!prof || prof.has_chosen_username === false || prof.has_chosen_username === null) {
      navigate("/onboarding", { replace: true });
    } else {
      navigate("/home", { replace: true });
    }
  };

  const isUnverifiedEmailAccount = (user: any): boolean => {
    if (!user) return false;
    const provider = user.app_metadata?.provider;
    const isEmailProvider = !provider || provider === 'email';
    if (!isEmailProvider) return false;
    return !user.email_confirmed_at || user.app_metadata?.signup_otp_verified === false;
  };

  const requestSignupOtpEmail = async (action: 'register' | 'resend', payload: Record<string, any>) => {
    const resp = await fetch('/api/auth-email-otp', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action,
        redirectOrigin: window.location.origin,
        ...payload,
      }),
    });
    const result = await resp.json().catch(() => ({}));
    return { ok: resp.ok, status: resp.status, result };
  };

  const handleResendSignupEmail = async () => {
    if (resendCooldown > 0) return;
    const targetEmail = tempUser?.email || email;
    if (!targetEmail) {
      toast.error("No email address found to resend to.");
      return;
    }
    try {
      const { ok, result } = await requestSignupOtpEmail('resend', { email: targetEmail });
      if (!ok || !result?.emailSent) {
        const msg = result?.error || result?.deliveryError || "Failed to send verification OTP.";
        setOtpDeliveryError(msg);
        toast.error(msg, { duration: 8000 });
      } else {
        setOtpDeliveryError(null);
        toast.success("6-digit verification OTP sent! Please check your inbox and spam folder.");
        setResendCooldown(60);
      }
    } catch {
      toast.error("Failed to resend verification email.");
    }
  };

  const handleVerifyOTP = async (e: React.FormEvent) => {
    e.preventDefault();

    // Rate-limit OTP verification attempts
    if (otpLimiter.isBlocked()) {
      const secs = otpLimiter.getRemainingLockoutSeconds();
      toast.error(`Too many attempts. Please wait ${secs} seconds.`);
      return;
    }

    setIsLoading(true);

    if (!tempUser?.email) {
      toast.error("Session expired. Please sign in again.");
      setStep('auth');
      setIsLoading(false);
      return;
    }

    try {
      const cleanToken = otpCode.trim();

      // Supabase TOTP MFA verification flow
      if (step === 'otp' && mfaChallenge) {
        const { error: mfaError } = await supabase.auth.mfa.verify({
          factorId: mfaChallenge.factorId,
          challengeId: mfaChallenge.challengeId,
          code: cleanToken,
        });
        if (mfaError) {
          otpLimiter.recordFailedAttempt();
          const remaining = otpLimiter.attemptsRemaining();
          toast.error(`Invalid authenticator code. ${remaining > 0 ? `${remaining} attempt${remaining === 1 ? '' : 's'} remaining.` : 'Temporarily locked.'}`);
          setIsLoading(false);
          return;
        }
        otpLimiter.reset();
        setMfaChallenge(null);
        await finalizeLogin(tempUser);
        return;
      }

      const isSignup = step === 'verify_signup';

      if (isSignup) {
        const verifyResp = await fetch('/api/auth-email-otp', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'verify',
            email: tempUser.email,
            otp: cleanToken,
            profileData: tempUser.profileData,
          }),
        });
        const verifyJson = await verifyResp.json().catch(() => ({}));

        if (!verifyResp.ok || !verifyJson?.verified) {
          otpLimiter.recordFailedAttempt();
          const remaining = otpLimiter.attemptsRemaining();
          toast.error(
            verifyJson?.error ||
              `Invalid code. ${remaining > 0 ? `${remaining} attempt${remaining === 1 ? '' : 's'} remaining.` : 'Account temporarily locked.'}`
          );
          setIsLoading(false);
          return;
        }

        otpLimiter.reset();
        setOtpDeliveryError(null);
        await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
        setStep('auth');
        setIsLogin(true);
        setEmail(tempUser.email);
        setPassword("");
        setConfirmPassword("");
        setOtpCode("");
        setIsLoading(false);
        toast.success("Email verified! Please sign in with your email and password.", { duration: 7000 });
        return;
      }

      // Verify using Supabase server-side email OTP (non-signup 2FA)
      const { data, error } = await supabase.auth.verifyOtp({
        email: tempUser.email,
        token: cleanToken,
        type: 'email',
      });

      if (error) {
        otpLimiter.recordFailedAttempt();
        const remaining = otpLimiter.attemptsRemaining();
        toast.error(`Invalid code. ${remaining > 0 ? `${remaining} attempt${remaining === 1 ? '' : 's'} remaining.` : 'Account temporarily locked.'}`);
        setIsLoading(false);
      } else {
        otpLimiter.reset();
        await finalizeLogin(data?.user || tempUser);
      }
    } catch {
      toast.error("Verification failed. Please try again.");
      setIsLoading(false);
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setIsLoading(true);

    if (!email) {
      toast.error("Please enter your email address.");
      setIsLoading(false);
      return;
    }

    try {
      const resp = await fetch('/api/auth-email-otp', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'forgot_password',
          email,
          redirectOrigin: window.location.origin,
        }),
      });
      const result = await resp.json().catch(() => ({}));

      if (!resp.ok) {
        toast.error(result?.error || "Failed to send password reset email.");
      } else {
        setIsResetSent(true);
        toast.success("Reset link sent to your email!");
      }
    } catch {
      toast.error("An unexpected error occurred. Please try again.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    // Check rate limiter before processing
    if (loginLimiter.isBlocked()) {
      const secs = loginLimiter.getRemainingLockoutSeconds();
      setLockoutSeconds(secs);
      toast.error(`Too many failed attempts. Please wait ${secs} seconds before trying again.`);
      return;
    }

    setIsLoading(true);

    // Sanitize all inputs before use
    const cleanEmail = sanitizeEmail(email);
    const cleanFirstName = sanitizeName(firstName);
    const cleanLastName = sanitizeName(lastName);

    if (!cleanEmail) {
      toast.error("Please enter a valid email address.");
      setIsLoading(false);
      return;
    }

    try {
      if (!isLogin) {
        // Sign Up — validate password strength
        const pwError = validatePassword(password);
        if (pwError) {
          toast.error(pwError);
          setIsLoading(false);
          return;
        }
        if (password !== confirmPassword) {
          toast.error("Passwords do not match.");
          setIsLoading(false);
          return;
        }

        // Ensure any prior session is cleared before registration
        await supabase.auth.signOut({ scope: 'local' }).catch(() => {});

        const { ok, result } = await requestSignupOtpEmail('register', {
          email: cleanEmail,
          password,
          firstName: cleanFirstName,
          lastName: cleanLastName,
          referralCode,
        });

        if (!ok || !result?.accountCreated) {
          toast.error(result?.error || "Unable to create account. Please try again.");
        } else {
          const generatedUsername = cleanEmail.split('@')[0].toLowerCase().replace(/[^a-z0-9]/g, '') + Math.floor(100 + Math.random() * 900);

          const profileData = {
            id: result.userId,
            email: cleanEmail,
            first_name: cleanFirstName,
            last_name: cleanLastName,
            full_name: `${cleanFirstName} ${cleanLastName}`.trim(),
            username: generatedUsername,
            has_chosen_username: false,
            avatar_url: "/default-avatar.svg",
            referred_by: referralCode || null,
            xp_total: 0,
            xp_level: 1,
            streak_days: 0,
            created_at: new Date().toISOString(),
          };

          setTempUser({
            email: cleanEmail,
            profileData,
            referralCode,
          });
          setOtpCode("");
          setStep('verify_signup');

          if (result.emailSent) {
            setOtpDeliveryError(null);
            setResendCooldown(60);
            toast.success("6-digit verification OTP sent to your email!", { duration: 7000 });
          } else {
            const msg = result.deliveryError || "Could not send verification OTP email.";
            setOtpDeliveryError(msg);
            toast.error(msg, { duration: 9000 });
          }
        }
      } else {
        // Sign In
        const { data, error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        });

        if (error) {
          const errMsg = (error.message || "").toLowerCase();
          if (errMsg.includes('email not confirmed') || errMsg.includes('not confirmed') || errMsg.includes('verify your email')) {
            const { ok: resendOk, result: resendRes } = await requestSignupOtpEmail('resend', { email: cleanEmail });
            setTempUser({ email: cleanEmail });
            setStep('verify_signup');
            setOtpCode("");
            if (resendOk && resendRes?.emailSent) {
              setOtpDeliveryError(null);
              setResendCooldown(60);
              toast.info("Email verification required", {
                description: `A 6-digit verification OTP has been sent to ${cleanEmail}. Verify your email before signing in.`,
                duration: 8000,
              });
            } else {
              const msg = resendRes?.error || resendRes?.deliveryError || "Email verification required before signing in.";
              setOtpDeliveryError(msg);
              toast.error(msg, { duration: 9000 });
            }
          } else {
            // Record failed attempt for rate limiting
            const isNowLocked = loginLimiter.recordFailedAttempt();
            if (isNowLocked) {
              const secs = loginLimiter.getRemainingLockoutSeconds();
              toast.error(`Too many failed attempts. Account locked for ${secs} seconds.`);
            } else {
              const remaining = loginLimiter.attemptsRemaining();
              toast.error(`${error.message}${remaining <= 2 ? ` (${remaining} attempt${remaining === 1 ? '' : 's'} remaining)` : ''}`);
            }
          }
        } else if (isUnverifiedEmailAccount(data.user)) {
          // Strict gate: never allow unverified email sessions into the app
          await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
          const { ok: resendOk, result: resendRes } = await requestSignupOtpEmail('resend', { email: cleanEmail });
          setTempUser({ email: cleanEmail });
          setStep('verify_signup');
          setOtpCode("");
          if (resendOk && resendRes?.emailSent) {
            setOtpDeliveryError(null);
            setResendCooldown(60);
            toast.info("Email verification required", {
              description: `Please verify the 6-digit OTP sent to ${cleanEmail} before logging in.`,
              duration: 8000,
            });
          } else {
            const msg = resendRes?.error || resendRes?.deliveryError || "Please verify your email before logging in.";
            setOtpDeliveryError(msg);
            toast.error(msg, { duration: 9000 });
          }
        } else {
          // Enforce real Supabase TOTP MFA if the user has a verified authenticator factor
          const { data: mfaList } = await supabase.auth.mfa.listFactors();
          const verifiedTotp = mfaList?.totp?.find((f: any) => f.status === 'verified');

          if (verifiedTotp) {
            const { data: challengeData, error: challengeError } = await supabase.auth.mfa.challenge({
              factorId: verifiedTotp.id,
            });
            if (challengeError || !challengeData?.id) {
              await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
              toast.error("Could not start 2FA verification challenge. Please try again.");
              setIsLoading(false);
              return;
            }
            setMfaChallenge({ factorId: verifiedTotp.id, challengeId: challengeData.id });
            setTempUser(data.user);
            setOtpCode("");
            setStep('otp');
            toast.info("2FA Authenticator Required", {
              description: "Enter the 6-digit code from your authenticator app.",
              duration: 10000,
            });
            setIsLoading(false);
            return;
          }

          // No TOTP MFA enabled — proceed cleanly
          await finalizeLogin(data.user);
        }
      }
    } catch {
      toast.error("An unexpected error occurred. Please try again.");
    } finally {
      if (step !== 'otp') setIsLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    const toastId = toast.loading("Initializing Google login...");

    try {
      const { data, error } = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {
          // Only redirect to our own origin — prevents open redirect
          redirectTo: `${window.location.origin}/auth-callback`,
          queryParams: {
            access_type: 'offline',
            prompt: 'consent',
          }
        }
      });

      if (error) {
        toast.error(`Login failed: ${error.message}`, { id: toastId });
        return;
      }

      if (data?.url) {
        sessionStorage.setItem('fresh_login', 'true');
        toast.success("Redirecting to Google...", { id: toastId });
        window.location.href = data.url;
      } else {
        toast.dismiss(toastId);
      }
    } catch {
      toast.error("Failed to initialize Google login.", { id: toastId });
    }
  };

  const handleAppleLogin = async () => {
    toast.info("Apple login coming soon!");
  };

  return (
    <div
      style={{
        background: "linear-gradient(to right, #3b82f6 0%, #93c5fd 35%, #eff6ff 60%, #ffffff 85%)"
      }}
      className="flex h-screen h-[100dvh] w-screen font-sans selection:bg-primary/10 relative overflow-hidden dark:!bg-black"
    >
      {/* All fonts loaded globally via index.html (Inter) */}

            {/* Left Side - Institutional Trading Showcase */}
      <div className="hidden lg:flex lg:w-1/2 p-6 bg-transparent shrink-0 items-center justify-center">
        <div className="w-full h-full bg-black rounded-[2rem] flex flex-col justify-between p-12 relative overflow-hidden shadow-2xl border border-white/10">
          





          {/* Top-Left Branding */}
          <motion.div
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.5 }}
            className="relative z-10 flex flex-col items-start pointer-events-none"
          >
            <img src={tradifiveLogo} alt="Tradifive" className="w-[180px] h-auto mb-3" />
            <p className="text-white/60 text-[10px] font-black uppercase tracking-[0.3em] leading-tight">AI-Powered Trading, Unleashed.</p>
          </motion.div>

          {/* Footer */}
          <div className="relative z-10">
            <p className="text-white/40 text-[10px] tracking-[0.2em] font-bold uppercase whitespace-nowrap">
              Built by a <span className="text-white font-black cursor-default">Trader</span>, for <span className="text-white font-black cursor-default">Traders</span>
            </p>
          </div>
        </div>
      </div>

      {/* Right Side - Form area */}
      <div className="flex w-full lg:w-1/2 items-center justify-center px-8 lg:px-20 bg-white lg:bg-transparent dark:bg-black lg:dark:bg-transparent relative h-full overflow-y-auto py-6 lg:py-12 amazing-scrollbar">
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.15 }}
          className="w-full max-w-[420px]"
        >
          <div className="lg:hidden flex items-center gap-2 mb-6">
            <img
              src="/tf-logo.png"
              alt="TradiFive"
              className="h-7 w-7 object-contain shrink-0"
            />
            <img
              src="/Tradifive_logo1.png"
              alt="TradiFive"
              className="h-[22px] w-auto object-contain dark:hidden"
            />
            <img
              src="/Dark mode logo with white.png"
              alt="TradiFive"
              className="h-[22px] w-auto object-contain hidden dark:block"
            />
          </div>

          <div className="mb-6 lg:mb-10 text-left">
            <h2 className="text-3xl lg:text-4xl font-black tracking-tighter text-slate-900 dark:text-white mb-1.5 lg:mb-2">
              {step === 'verify_signup' ? "Verify" : step === 'otp' ? "Verify" : step === 'forgot_password' ? "Forgot" : isLogin ? "Welcome" : "Get"} <span className="text-primary">{step === 'verify_signup' ? "Your Email" : step === 'otp' ? "Identity" : step === 'forgot_password' ? "Password?" : isLogin ? "Back" : "Started"}</span>
            </h2>
            <p className="text-slate-500 text-xs lg:text-sm font-semibold">
              {step === 'verify_signup' ? "Activate your account to start trading." : step === 'otp' ? "Enter the 6-digit code from your authenticator app to continue." : step === 'forgot_password' ? (isResetSent ? "Check your inbox for the reset link." : "Enter your email to receive reset instructions.") : isLogin ? "Please enter your details to sign in." : "Fill in the information to get started."}
            </p>
          </div>

          <AnimatePresence mode="wait">
            {step === 'auth' ? (
              <motion.div
                key="auth-form"
                initial={{ opacity: 0, x: -20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: 20 }}
                transition={{ duration: 0.3 }}
              >
                <div className="grid grid-cols-2 gap-3 lg:gap-4 mb-5 lg:mb-8">
                  <button
                    type="button"
                    onClick={handleGoogleLogin}
                    className="tactile-white-pill flex items-center justify-center gap-2 py-2.5 lg:py-3 rounded-full text-[11px] lg:text-[12px] font-bold uppercase cursor-pointer"
                  >
                    <svg className="w-4 h-4" viewBox="0 0 24 24">
                      <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z" />
                      <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z" />
                      <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z" />
                      <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z" />
                    </svg>
                    Google
                  </button>
                  <button
                    type="button"
                    onClick={handleAppleLogin}
                    className="tactile-white-pill flex items-center justify-center gap-2 py-2.5 lg:py-3 rounded-full text-[11px] lg:text-[12px] font-bold uppercase cursor-pointer"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      viewBox="0 0 384 512"
                      className="w-3.5 h-3.5 lg:w-4 lg:h-4"
                      fill="currentColor"
                    >
                      <path d="M318.7 268.7c-.2-36.7 16.4-64.4 50-84.8-18.8-26.9-47.2-41.7-84.7-44.6-35.5-2.8-74.3 20.7-88.5 20.7-15 0-49.4-19.7-76.4-19.7C63.3 141.2 4 184.8 4 273.5q0 39.3 14.4 81.2c12.8 36.7 59 126.7 107.2 125.2 25.2-.6 43-17.9 75.8-17.9 31.8 0 48.3 17.9 76.4 17.9 48.6-.7 90.4-82.5 102.6-119.3-65.2-30.7-61.7-90-61.7-91.9zm-56.6-164.2c27.3-32.4 24.8-61.9 24-72.5-24.1 1.4-52 16.4-67.9 34.9-17.5 19.8-27.8 44.3-25.6 71.9 26.1 2 49.9-11.4 69.5-34.3z" />
                    </svg>
                    Apple
                  </button>
                </div>

                <div className="flex items-center gap-3 lg:gap-4 mb-5 lg:mb-8">
                  <div className="h-px flex-1 bg-slate-200 lg:bg-slate-100 dark:bg-[#1E1E1E]" />
                  <span className="text-[9px] lg:text-[10px] text-slate-400 lg:text-slate-300 uppercase tracking-widest font-black">Or</span>
                  <div className="h-px flex-1 bg-slate-200 lg:bg-slate-100 dark:bg-[#1E1E1E]" />
                </div>

                <form onSubmit={handleSubmit} className="space-y-3.5 lg:space-y-4">
                  <AnimatePresence mode="wait">
                    {!isLogin && (
                      <motion.div
                        key="signup-names"
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="grid grid-cols-2 gap-3 lg:gap-4"
                      >
                        <div className="space-y-1 lg:space-y-1.5">
                          <label className="text-[9px] lg:text-[10px] font-extrabold uppercase tracking-wider text-slate-500 lg:text-slate-400 ml-1">First Name</label>
                          <div className="relative group">
                            <div className="absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none text-slate-400 dark:text-slate-500 transition-colors">
                              <IconlyUser set="curved" primaryColor="currentColor" size={19} stroke="bold" strokeWidth={2} />
                            </div>
                            <AnimatedInput
                              type="text"
                              value={firstName}
                              onChange={(e) => setFirstName(e.target.value)}
                              className="w-full bg-white lg:bg-slate-50 dark:bg-[#141414] border border-slate-200 lg:border-slate-100 dark:border-[#333333] rounded-xl py-2.5 lg:py-3 pl-10 pr-3.5 lg:pr-4 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-slate-900/35 dark:focus:border-white/30 focus:ring-1 focus:ring-slate-900/10 dark:focus:ring-white/10 transition-colors duration-200 text-[13px] lg:text-sm font-semibold lg:font-medium shadow-sm"
                              placeholder="First name"
                              required={!isLogin}
                            />
                          </div>
                        </div>
                        <div className="space-y-1 lg:space-y-1.5">
                          <label className="text-[9px] lg:text-[10px] font-extrabold uppercase tracking-wider text-slate-500 lg:text-slate-400 ml-1">Last Name</label>
                          <div className="relative group">
                            <div className="absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none text-slate-400 dark:text-slate-500 transition-colors">
                              <IconlyUser set="curved" primaryColor="currentColor" size={19} stroke="bold" strokeWidth={2} />
                            </div>
                            <AnimatedInput
                              type="text"
                              value={lastName}
                              onChange={(e) => setLastName(e.target.value)}
                              className="w-full bg-white lg:bg-slate-50 dark:bg-[#141414] border border-slate-200 lg:border-slate-100 dark:border-[#333333] rounded-xl py-2.5 lg:py-3 pl-10 pr-3.5 lg:pr-4 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-slate-900/35 dark:focus:border-white/30 focus:ring-1 focus:ring-slate-900/10 dark:focus:ring-white/10 transition-colors duration-200 text-[13px] lg:text-sm font-semibold lg:font-medium shadow-sm"
                              placeholder="Last name"
                              required={!isLogin}
                            />
                          </div>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <div className="space-y-1 lg:space-y-1.5">
                    <label className="text-[9px] lg:text-[10px] font-extrabold uppercase tracking-wider text-slate-500 lg:text-slate-400 ml-1">Email Address</label>
                    <div className="relative group">
                      <div className="absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none text-slate-400 dark:text-slate-500 transition-colors">
                        <IconlyMessage set="curved" primaryColor="currentColor" size={19} stroke="bold" strokeWidth={2} />
                      </div>
                      <AnimatedInput
                        type="email"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        className="w-full bg-white lg:bg-slate-50 dark:bg-[#141414] border border-slate-200 lg:border-slate-100 dark:border-[#333333] rounded-xl py-2.5 lg:py-3 pl-10 pr-3.5 lg:pr-4 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-slate-900/35 dark:focus:border-white/30 focus:ring-1 focus:ring-slate-900/10 dark:focus:ring-white/10 transition-colors duration-200 text-[13px] lg:text-sm font-semibold lg:font-medium shadow-sm"
                        placeholder="Enter your email"
                        required
                        autoComplete="off"
                      />
                    </div>
                  </div>

                  <div className="space-y-1 lg:space-y-1.5">
                    <div className="flex justify-between items-center px-1">
                      <label className="text-[9px] lg:text-[10px] font-extrabold uppercase tracking-wider text-slate-500 lg:text-slate-400">Password</label>
                      {isLogin && (
                        <button
                          type="button"
                          onClick={() => setStep('forgot_password')}
                          className="text-[9px] lg:text-[10px] font-extrabold uppercase tracking-wider text-primary hover:text-primary/70 transition-colors"
                        >
                          Forgot password?
                        </button>
                      )}
                    </div>
                    <div className="relative group">
                      <div className="absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none text-slate-400 dark:text-slate-500 transition-colors">
                        <IconlyLock set="curved" primaryColor="currentColor" size={19} stroke="bold" strokeWidth={2} />
                      </div>
                      <AnimatedInput
                        type={showPw ? "text" : "password"}
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        className="w-full bg-white lg:bg-slate-50 dark:bg-[#141414] border border-slate-200 lg:border-slate-100 dark:border-[#333333] rounded-xl py-2.5 lg:py-3 pl-10 pr-10 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-slate-900/35 dark:focus:border-white/30 focus:ring-1 focus:ring-slate-900/10 dark:focus:ring-white/10 transition-colors duration-200 text-[13px] lg:text-sm font-semibold lg:font-medium shadow-sm"
                        placeholder={isLogin ? "Enter your password" : "Create a password"}
                        required
                        autoComplete="new-password"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPw(!showPw)}
                        className="absolute right-3.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors z-10"
                      >
                        {showPw ? <IconlyHide set="curved" primaryColor="currentColor" size={19} stroke="bold" strokeWidth={2} /> : <IconlyShow set="curved" primaryColor="currentColor" size={19} stroke="bold" strokeWidth={2} />}
                      </button>
                    </div>
                  </div>

                  <AnimatePresence>
                    {!isLogin && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: "auto" }}
                        exit={{ opacity: 0, height: 0 }}
                        className="space-y-1 lg:space-y-1.5"
                      >
                        <label className="text-[9px] lg:text-[10px] font-extrabold uppercase tracking-wider text-slate-500 lg:text-slate-400 ml-1">Confirm Password</label>
                        <div className="relative group">
                          <div className="absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none text-slate-400 dark:text-slate-500 transition-colors">
                            <IconlyLock set="curved" primaryColor="currentColor" size={19} stroke="bold" strokeWidth={2} />
                          </div>
                          <AnimatedInput
                            type={showPw ? "text" : "password"}
                            value={confirmPassword}
                            onChange={(e) => setConfirmPassword(e.target.value)}
                            className="w-full bg-white lg:bg-slate-50 dark:bg-[#141414] border border-slate-200 lg:border-slate-100 dark:border-[#333333] rounded-xl py-2.5 lg:py-3 pl-10 pr-3.5 lg:pr-4 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-slate-900/35 dark:focus:border-white/30 focus:ring-1 focus:ring-slate-900/10 dark:focus:ring-white/10 transition-colors duration-200 text-[13px] lg:text-sm font-semibold lg:font-medium shadow-sm"
                            placeholder="Confirm your password"
                            required={!isLogin}
                            autoComplete="new-password"
                          />
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>

                  <div className="pt-4 lg:pt-6">
                    <button
                      type="submit"
                      disabled={isLoading}
                      className="w-full tactile-blue-pill font-bold uppercase tracking-wide text-xs lg:text-sm py-3 lg:py-3.5 rounded-full flex items-center justify-center disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
                    >
                      {isLoading ? "Processing..." : (
                        <>
                          {isLogin ? "Sign In" : "Create Account"}
                          <IconlyArrowRight set="curved" primaryColor="currentColor" size={18} stroke="bold" strokeWidth={2} className="ml-2" />
                        </>
                      )}
                    </button>
                  </div>
                </form>

                <p className="mt-8 lg:mt-12 text-center text-[10px] lg:text-[11px] font-bold text-slate-500 lg:text-slate-400 tracking-wide uppercase">
                  {isLogin ? "Don't have an account?" : "Already have an account?"}{" "}
                  <button
                    type="button"
                    onClick={() => {
                      setIsLogin((prev) => !prev);
                    }}
                    className="text-primary hover:text-primary/70 ml-1 font-bold cursor-pointer"
                    style={{
                      transition: 'all 0.3s cubic-bezier(0.16, 1, 0.3, 1)',
                      display: 'inline-block' }}
                    onMouseEnter={e => { e.currentTarget.style.transform = 'translateY(-2px) scale(1.05)'; e.currentTarget.style.textShadow = '0 2px 8px rgba(37,99,235,0.3)'; }}
                    onMouseLeave={e => { e.currentTarget.style.transform = 'translateY(0) scale(1)'; e.currentTarget.style.textShadow = 'none'; }}
                  >
                    {isLogin ? "Create one" : "Sign in here"}
                  </button>
                </p>
              </motion.div>
            ) : step === 'forgot_password' ? (
              <motion.div
                key="forgot-password-form"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.3 }}
                className="flex flex-col"
              >
                {!isResetSent ? (
                  <form onSubmit={handleForgotPassword} className="space-y-4">
                    <div className="space-y-1 lg:space-y-1.5">
                      <label className="text-[9px] lg:text-[10px] font-extrabold uppercase tracking-wider text-slate-500 lg:text-slate-400 ml-1">Email Address</label>
                      <div className="relative group">
                        <div className="absolute left-3.5 top-1/2 -translate-y-1/2 z-10 pointer-events-none text-slate-400 dark:text-slate-500 transition-colors">
                          <IconlyMessage set="curved" primaryColor="currentColor" size={19} stroke="bold" strokeWidth={2} />
                        </div>
                        <AnimatedInput
                          type="email"
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          className="w-full bg-white lg:bg-slate-50 dark:bg-[#141414] border border-slate-200 lg:border-slate-100 dark:border-[#333333] rounded-xl py-2.5 lg:py-3 pl-10 pr-3.5 lg:pr-4 text-slate-900 dark:text-white placeholder:text-slate-400 focus:outline-none focus:border-slate-900/35 dark:focus:border-white/30 focus:ring-1 focus:ring-slate-900/10 dark:focus:ring-white/10 transition-colors duration-200 text-[13px] lg:text-sm font-semibold lg:font-medium shadow-sm"
                          placeholder="Enter your email"
                          required
                        />
                      </div>
                    </div>

                    <div className="pt-2">
                      <button
                        type="submit"
                        disabled={isLoading}
                        className="w-full tactile-blue-pill font-bold uppercase tracking-wide text-xs lg:text-sm py-3 lg:py-3.5 rounded-full flex items-center justify-center disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
                      >
                        {isLoading ? "Processing..." : (
                          <>
                            Send Instructions
                            <IconlyArrowRight set="curved" primaryColor="currentColor" size={18} stroke="bold" strokeWidth={2} className="ml-2" />
                          </>
                        )}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => setStep('auth')}
                      className="w-full mt-4 py-2 text-[9px] lg:text-[10px] font-black text-slate-400 uppercase tracking-widest hover:text-slate-600 transition-colors flex items-center justify-center gap-2"
                    >
                      <IconlyArrowLeft set="curved" primaryColor="currentColor" size={16} stroke="bold" strokeWidth={2} />
                      Back to Login
                    </button>
                  </form>
                ) : (
                  <div className="text-center py-4 relative z-10 flex flex-col items-center">
                    <div className="w-16 h-16 bg-blue-50 dark:bg-blue-600/10 rounded-2xl flex items-center justify-center mb-6 text-blue-600 border border-blue-100 dark:border-blue-600/20">
                      <IconlyMessage set="bold" primaryColor="currentColor" size={28} />
                    </div>
                    <h3 className="text-xl font-extrabold text-slate-900 dark:text-white mb-2">Check your inbox</h3>
                    <p className="text-slate-500 mb-8 text-sm font-medium leading-relaxed">
                      We've sent a link to <br/> 
                      <span className="text-slate-900 dark:text-white font-bold underline decoration-primary decoration-2 underline-offset-4">{email}</span>
                    </p>
                    <button
                      type="button"
                      onClick={() => {
                        setIsResetSent(false);
                        setStep('auth');
                      }}
                      className="w-full tactile-blue-pill font-bold uppercase tracking-wide text-xs lg:text-sm py-3 lg:py-3.5 rounded-full flex items-center justify-center cursor-pointer"
                    >
                      Back to Login
                    </button>
                  </div>
                )}
              </motion.div>
            ) : step === 'verify_signup' ? (
              <motion.div
                key="verify-signup-view"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.3 }}
                className="flex flex-col items-center text-center w-full"
              >
                {/* Mail Icon with Success Badge */}
                <div className="relative mb-3">
                  <div className="w-16 h-16 rounded-2xl bg-gradient-to-tr from-blue-600/15 to-indigo-600/25 border border-blue-500/30 flex items-center justify-center text-primary shadow-inner">
                    <Mail className="w-8 h-8 text-primary" />
                  </div>
                  <div className="absolute -top-1 -right-1 w-5 h-5 rounded-full bg-emerald-500 flex items-center justify-center text-white ring-2 ring-white dark:ring-[#141414]">
                    <CheckCircle2 className="w-3.5 h-3.5" />
                  </div>
                </div>

                <div className="px-3.5 py-1.5 rounded-xl bg-slate-100 dark:bg-[#1E1E1E] text-slate-800 dark:text-slate-100 font-bold text-xs lg:text-sm border border-slate-200 dark:border-[#333333] mb-2 max-w-full truncate shadow-sm">
                  {tempUser?.email || email}
                </div>

                <p className="text-slate-500 dark:text-slate-400 text-xs lg:text-[13px] font-medium leading-relaxed mb-4 max-w-[360px]">
                  Please enter the 6-digit verification OTP code sent to your email address to verify your account before signing in.
                </p>

                {otpDeliveryError && (
                  <div className="w-full mb-4 rounded-xl border border-amber-300/80 bg-amber-50 px-3.5 py-2.5 text-left text-[11.5px] font-medium leading-snug text-amber-900">
                    {otpDeliveryError}
                  </div>
                )}

                {/* 6-Digit OTP Form as PRIMARY Interface */}
                <form onSubmit={handleVerifyOTP} className="w-full space-y-5 flex flex-col items-center">
                  <InputOTP
                    maxLength={6}
                    value={otpCode}
                    onChange={(val) => setOtpCode(val)}
                  >
                    <InputOTPGroup className="gap-2 sm:gap-2.5">
                      {[0, 1, 2, 3, 4, 5].map((index) => (
                        <InputOTPSlot
                          key={index}
                          index={index}
                          className="w-10 sm:w-12 h-12 sm:h-14 text-lg sm:text-xl font-black border-2 border-slate-200 dark:border-[#333333] rounded-xl bg-white dark:bg-[#1E1E1E] text-slate-900 dark:text-white focus:ring-2 focus:ring-primary/20 shadow-xs"
                        />
                      ))}
                    </InputOTPGroup>
                  </InputOTP>

                  <div className="w-full space-y-3 pt-2">
                    <button
                      type="submit"
                      disabled={isLoading || otpCode.length !== 6}
                      className="w-full tactile-blue-pill font-bold uppercase tracking-wide text-xs lg:text-sm py-3 lg:py-3.5 rounded-full flex items-center justify-center disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
                    >
                      {isLoading ? "Verifying OTP..." : "Verify OTP & Continue"}
                      <IconlyArrowRight set="curved" primaryColor="currentColor" size={18} stroke="bold" strokeWidth={2} className="ml-2" />
                    </button>

                    <button
                      type="button"
                      disabled={resendCooldown > 0}
                      onClick={handleResendSignupEmail}
                      className="w-full py-2.5 text-[11px] lg:text-xs font-bold text-primary hover:text-primary/80 transition-colors flex items-center justify-center gap-1.5 disabled:opacity-50 cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${resendCooldown > 0 ? 'animate-spin' : ''}`} />
                      {resendCooldown > 0 ? `Resend OTP in ${resendCooldown}s` : "Resend 6-Digit OTP"}
                    </button>
                  </div>
                </form>

                {/* Alternative note: Login is unlocked only after verification */}
                <div className="w-full border-t border-slate-200/80 dark:border-white/10 mt-6 pt-4 text-center">
                  <p className="text-[11px] text-slate-400">
                    Already verified your email? Sign in with your email and password.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setStep('auth');
                      setIsLogin(true);
                      setOtpDeliveryError(null);
                      setEmail(tempUser?.email || email);
                      setPassword("");
                    }}
                    className="mt-2 text-[11.5px] font-bold text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white underline cursor-pointer"
                  >
                    Return to Sign In
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    setStep('auth');
                    setIsLogin(false);
                    setOtpCode("");
                  }}
                  className="mt-5 text-[10px] lg:text-[11px] font-bold text-slate-400 uppercase tracking-widest hover:text-slate-600 transition-colors flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <IconlyArrowLeft set="bold" primaryColor="currentColor" size={14} />
                  Change Email / Back
                </button>
              </motion.div>
            ) : step === 'otp' ? (
              <motion.div
                key="otp-form"
                initial={{ opacity: 0, x: 20 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -20 }}
                transition={{ duration: 0.3 }}
                className="flex flex-col items-center"
              >
                {/* Shield icon removed per request */}

                <form onSubmit={handleVerifyOTP} className="w-full space-y-6 lg:space-y-8 flex flex-col items-center">
                  <InputOTP
                    maxLength={6}
                    value={otpCode}
                    onChange={(val) => setOtpCode(val)}
                  >
                    <InputOTPGroup className="gap-1.5 lg:gap-2">
                      {[0, 1, 2, 3, 4, 5].map((index) => (
                        <InputOTPSlot
                          key={index}
                          index={index}
                          className="w-10 lg:w-12 h-12 lg:h-14 text-lg lg:text-xl font-black border-slate-200 dark:border-[#333333] rounded-xl bg-white dark:bg-[#1E1E1E] text-slate-900 dark:text-white focus:ring-2 focus:ring-primary/20"
                        />
                      ))}
                    </InputOTPGroup>
                  </InputOTP>

                  <div className="w-full space-y-3 lg:space-y-4">
                    <div className="pt-2">
                      <button
                        type="submit"
                        disabled={isLoading || otpCode.length !== 6}
                        className="w-full tactile-blue-pill font-bold uppercase tracking-wide text-xs lg:text-sm py-3 lg:py-3.5 rounded-full flex items-center justify-center disabled:opacity-50 disabled:pointer-events-none cursor-pointer"
                      >
                        {isLoading ? "Verifying..." : (
                          <>
                            Verify & Sign In
                            <IconlyArrowRight set="curved" primaryColor="currentColor" size={18} stroke="bold" strokeWidth={2} className="ml-2" />
                          </>
                        )}
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        setMfaChallenge(null);
                        setTempUser(null);
                        supabase.auth.signOut({ scope: 'local' }).catch(() => {});
                        setStep('auth');
                        setOtpCode("");
                      }}
                      className="w-full py-2 lg:py-4 text-[9px] lg:text-[10px] font-black text-slate-400 uppercase tracking-widest hover:text-slate-600 transition-colors flex items-center justify-center gap-2"
                    >
                      <IconlyArrowLeft set="bold" primaryColor="currentColor" size={14} />
                      Back to Login
                    </button>
                  </div>
                </form>
              </motion.div>
            ) : null}
          </AnimatePresence>
        </motion.div>
      </div>
    </div>
  );
}






