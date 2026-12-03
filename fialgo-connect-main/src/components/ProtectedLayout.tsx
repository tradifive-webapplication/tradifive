import { Outlet, useLocation } from "react-router-dom";
import { Suspense, useEffect, useState } from "react";
import { AuthGuard } from "./AuthGuard";
import { MaintenanceGuard } from "./MaintenanceGuard";
import { PageLoader } from "./PageLoader";
import { OnboardingModal } from "./OnboardingModal";
import { supabase } from "@/lib/supabase";

export const ProtectedLayout = () => {
  const location = useLocation();
  const [userId, setUserId] = useState<string | undefined>(undefined);

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
  }, [location.pathname]);

  useEffect(() => {
    let mounted = true;
    supabase.auth.getSession().then(({ data: { session } }) => {
      if (mounted && session?.user?.id) {
        setUserId(session.user.id);
      }
    });
    return () => {
      mounted = false;
    };
  }, []);

  return (
    <AuthGuard>
      <MaintenanceGuard>
        <Suspense fallback={<PageLoader fullScreen />}>
          <Outlet />
        </Suspense>
        <OnboardingModal userId={userId} onComplete={() => {}} />
      </MaintenanceGuard>
    </AuthGuard>
  );
};

export default ProtectedLayout;
