import { Outlet, useLocation } from "react-router-dom";
import { Suspense, useEffect } from "react";
import { AuthGuard } from "./AuthGuard";
import { MaintenanceGuard } from "./MaintenanceGuard";
import { PageLoader } from "./PageLoader";

export const ProtectedLayout = () => {
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: "instant" as ScrollBehavior });
  }, [location.pathname]);

  return (
    <AuthGuard>
      <MaintenanceGuard>
        <Suspense fallback={<PageLoader fullScreen />}>
          <Outlet />
        </Suspense>
      </MaintenanceGuard>
    </AuthGuard>
  );
};

export default ProtectedLayout;
