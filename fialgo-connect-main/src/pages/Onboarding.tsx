import React, { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { OnboardingFlow } from "@/components/OnboardingFlow";

const isUnverifiedEmailUser = (u: any): boolean => {
  if (!u) return false;
  const provider = u.app_metadata?.provider;
  const isEmailProvider = !provider || provider === 'email';
  if (!isEmailProvider) return false;
  return !u.email_confirmed_at || u.app_metadata?.signup_otp_verified === false;
};

export default function OnboardingPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let mounted = true;

    const checkSession = async () => {
      const { data: { session } } = await supabase.auth.getSession();
      if (!mounted) return;

      if (session?.user) {
        if (isUnverifiedEmailUser(session.user)) {
          await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
          if (mounted) navigate("/login", { replace: true });
          return;
        }
        setUser(session.user);
        setLoading(false);
      } else {
        const timer = setTimeout(async () => {
          if (!mounted) return;
          const { data: { user: currentUser } } = await supabase.auth.getUser();
          if (currentUser && !isUnverifiedEmailUser(currentUser)) {
            setUser(currentUser);
          } else {
            if (currentUser) {
              await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
            }
            navigate("/login", { replace: true });
          }
          setLoading(false);
        }, 500);
        return () => clearTimeout(timer);
      }
    };

    checkSession();

    const { data: { subscription } } = supabase.auth.onAuthStateChange(async (_event, session) => {
      if (session?.user && mounted) {
        if (isUnverifiedEmailUser(session.user)) {
          await supabase.auth.signOut({ scope: 'local' }).catch(() => {});
          if (mounted) navigate("/login", { replace: true });
          return;
        }
        setUser(session.user);
        setLoading(false);
      }
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, [navigate]);

  if (loading || !user) {
    return (
      <div className="min-h-screen bg-white dark:bg-[#08080A] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-slate-900 dark:border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <OnboardingFlow
      user={user}
      onComplete={() => navigate("/home", { replace: true })}
    />
  );
}
