import React, { useState, useEffect } from "react";
import DashboardLayout from "@/components/DashboardLayout";
import FiAlgoAdminDashboard from "@/components/FiAlgoAdminDashboard";
import AutoTradeModernDashboard from "@/components/AutoTradeModernDashboard";
import { ArrowLeft, Monitor } from "lucide-react";
import { useNavigate } from "react-router-dom";
import { checkUserAutoTradeAccess } from "@/utils/autoTradeAccess";

interface FiAlgoWorkspaceProps {
  defaultTab?: string;
}

export default function FiAlgoWorkspace({ defaultTab }: FiAlgoWorkspaceProps) {
  const navigate = useNavigate();
  const [isVerifying, setIsVerifying] = useState(true);
  const [hasAccess, setHasAccess] = useState(false);
  const [activeMt5Account, setActiveMt5Account] = useState<string>("");

  useEffect(() => {
    let isMounted = true;

    async function verifyAccess() {
      setIsVerifying(true);
      const access = await checkUserAutoTradeAccess();

      if (!isMounted) return;

      if (!access.hasAccess) {
        // User has not completed setup / not yet approved by Admin -> redirect to setup wizard
        navigate("/auto-trade/setup", { replace: true });
      } else {
        setHasAccess(true);
        setActiveMt5Account(access.mt5Account || localStorage.getItem("tradifive_connected_mt5_account") || "Connected");
        setIsVerifying(false);
      }
    }

    verifyAccess();

    return () => {
      isMounted = false;
    };
  }, [navigate]);

  const [viewMode, setViewMode] = useState<"overview" | "terminal">(
    defaultTab === "autotrade" ? "terminal" : "overview"
  );

  if (isVerifying) {
    return (
      <DashboardLayout>
        <div className="min-h-[calc(100dvh-5rem)] w-full flex flex-col items-center justify-center gap-3">
          <div className="w-6 h-6 rounded-full border-2 border-slate-200 border-t-slate-900 dark:border-white/15 dark:border-t-white animate-spin" />
          <p className="text-[11px] font-medium text-slate-500 dark:text-neutral-400 tracking-wide">
            Checking FiAlgo Account Setup...
          </p>
        </div>
      </DashboardLayout>
    );
  }

  if (!hasAccess) {
    return null;
  }

  if (viewMode === "terminal") {
    return (
      <DashboardLayout>
        <div className="space-y-4 max-w-[1500px] mx-auto w-full font-sans select-none text-slate-900 dark:text-white">
          {/* Header bar allowing return to overview */}
          <div className="flex items-center justify-between bg-white dark:bg-[#17171A] border border-slate-200/70 dark:border-white/[0.07] rounded-[18px] p-3.5 shadow-xs">
            <div className="flex items-center gap-2">
              <Monitor size={16} className="text-purple-600 dark:text-purple-400" />
              <span className="text-xs font-bold uppercase tracking-wider text-slate-900 dark:text-white">
                Auto Trade Engine Terminal
              </span>
            </div>
            <button
              onClick={() => setViewMode("overview")}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 dark:bg-white/5 dark:hover:bg-white/10 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors cursor-pointer"
            >
              <ArrowLeft size={13} />
              <span>Back to FiAlgo Overview Dashboard</span>
            </button>
          </div>

          <AutoTradeModernDashboard
            onBack={() => setViewMode("overview")}
            algo={{ name: "FiAlgo V1 (Gold Specialist)", risk: "Low Risk · Dynamic Basket", deposit: 0 }}
            mt5Account={activeMt5Account}
          />
        </div>
      </DashboardLayout>
    );
  }

  return (
    <DashboardLayout>
      <FiAlgoAdminDashboard onOpenFullTerminal={() => setViewMode("terminal")} />
    </DashboardLayout>
  );
}
