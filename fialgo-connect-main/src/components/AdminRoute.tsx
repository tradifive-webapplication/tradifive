import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { supabase } from "@/lib/supabase";
import { motion } from "framer-motion";

const DEFAULT_ADMIN_ROLES = ['super_admin', 'ceo', 'support_agent', 'finance_admin'];

export const AdminRoute = ({
  children,
  allowedRoles = DEFAULT_ADMIN_ROLES,
}: {
  children: React.ReactNode;
  allowedRoles?: string[];
}) => {
  const [isAdmin, setIsAdmin] = useState<boolean | null>(null);
  const navigate = useNavigate();

  useEffect(() => {
    const checkAdmin = async () => {
      const { data: { user }, error: authErr } = await supabase.auth.getUser();

      if (authErr || !user) {
        navigate("/login");
        return;
      }

      const [{ data: profile }, { data: adminProfile }] = await Promise.all([
        supabase
          .from("profiles")
          .select("role")
          .eq("id", user.id)
          .maybeSingle(),
        supabase
          .from("admin_profiles")
          .select("role, is_active")
          .eq("id", user.id)
          .maybeSingle(),
      ]);

      const activeAdminRole =
        adminProfile && adminProfile.is_active !== false
          ? String(adminProfile.role || '').toLowerCase()
          : '';
      const profileRole = String(profile?.role || '').toLowerCase();
      const allowedSet = new Set(allowedRoles.map((r) => r.toLowerCase()));

      if (!allowedSet.has(activeAdminRole) && !allowedSet.has(profileRole)) {
        console.error("Access denied: Insufficient admin clearance");
        navigate("/journal");
        return;
      }

      setIsAdmin(true);
    };

    checkAdmin();
  }, [navigate, allowedRoles]);

  if (isAdmin === null) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="flex flex-col items-center gap-4">
          <motion.div 
            animate={{ rotate: 360 }}
            transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
            className="w-10 h-10 border-[#D6E4FF] dark:border-[#333333] border-primary border-t-transparent rounded-full"
          />
          <p className="text-muted-foreground animate-pulse">Verifying Admin Access...</p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
};

