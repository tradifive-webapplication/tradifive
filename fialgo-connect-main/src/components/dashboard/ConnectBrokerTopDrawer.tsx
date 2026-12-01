import React, { useState, useEffect } from "react";
import { Link } from "react-router-dom";
import { motion, AnimatePresence } from "framer-motion";
import {
  X,
  Server,
  Eye,
  EyeOff,
  Zap,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";
import { Lock as IconlyLock } from "react-iconly";
import { toast } from "sonner";
import { supabase } from "@/lib/supabase";
import { usePlan } from "@/hooks/usePlan";
import { deployMetaApiAccount, waitForMetaApiInitialSync } from "@/lib/metaapiSync";
import mt5Logo from "@/assets/mt5-logo.jpg";

interface ConnectBrokerTopDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  isConnected?: boolean;
  currentBroker?: string;
  currentEquity?: number;
  onConnected?: () => void;
}

export default function ConnectBrokerTopDrawer({
  isOpen,
  onClose,
  isConnected = false,
  currentBroker = "MT5 Server",
  currentEquity = 0,
  onConnected,
}: ConnectBrokerTopDrawerProps) {
  const { isStarter, brokerAccountLimit } = usePlan();
  const isBrokerLocked = isStarter || brokerAccountLimit <= 0;

  const [brokerServer, setBrokerServer] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Close on Escape key
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const handleConnectMT5 = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isBrokerLocked) {
      toast.info("Pro & Elite Feature · Live MT5 Sync", {
        description: "Upgrade to Pro or Elite to connect a live MetaTrader 5 broker account.",
      });
      return;
    }
    const cleanAccount = accountNumber.trim();
    const cleanPassword = password.trim();
    const cleanServer = brokerServer.trim();

    if (!cleanAccount || !cleanPassword || !cleanServer) {
      toast.error("Please fill in all MT5 credentials.");
      return;
    }

    setIsSubmitting(true);
    const toastId = toast.loading("Connecting to MT5 via MetaAPI Cloud G2...", {
      description: `Authenticating with ${cleanServer} (takes ~15-30s)...`,
    });

    try {
      const { data: { session } } = await supabase.auth.getSession();
      const user = session?.user;

      if (user?.id) {
        const { count } = await supabase
          .from("mt5_accounts")
          .select("id", { count: "exact", head: true })
          .eq("user_id", user.id)
          .eq("is_connected", true);

        if ((count ?? 0) >= brokerAccountLimit) {
          toast.dismiss(toastId);
          toast.error("MT5 Account Limit Reached", {
            description:
              brokerAccountLimit === 1
                ? "Pro allows 1 live MT5 account. Disconnect your current account or upgrade to Elite (up to 3 accounts)."
                : `Your plan allows up to ${brokerAccountLimit} live MT5 accounts.`,
          });
          setIsSubmitting(false);
          return;
        }
      }

      const deployData = await deployMetaApiAccount({
        accountNumber: cleanAccount,
        masterPassword: cleanPassword,
        brokerServer: cleanServer,
        purpose: "risk_journal",
      });

      toast.dismiss(toastId);

      // Cache connection in localStorage for instant UI responsiveness
      localStorage.setItem("tradifive_broker_connected", "true");
      localStorage.setItem("tradifive_cached_account_number", cleanAccount);
      localStorage.setItem("tradifive_broker_name", cleanServer.split(/[-_.]/)[0] || "MT5");
      localStorage.setItem("tradifive_broker_server", cleanServer);
      window.dispatchEvent(new Event("tradifive_broker_connected_update"));

      if (deployData?.warning) {
        toast.warning("MetaAPI Connected (Top-Up Required)", {
          description: deployData.warning,
          duration: 12000,
        });
      } else {
        toast.success("MT5 Account Connected!", {
          description: `Booting ${cleanServer} (#${cleanAccount}). Live balance & trades will sync automatically in ~20-30s.`,
        });
        // Poll across initial warmup window until MetaAPI node reaches CONNECTED
        waitForMetaApiInitialSync(user?.id, {
          onReady: () => {
            if (onConnected) onConnected();
            toast.success("MT5 Live Sync Complete", {
              description: "Balance, positions, and closed trades are synced.",
            });
          },
        }).catch(() => {});
      }

      if (onConnected) onConnected();
      onClose();
    } catch (err: any) {
      toast.dismiss(toastId);
      toast.error("Broker Connection Failed", {
        description: err?.message || "Please verify your MT5 login, master password, and exact server name.",
        duration: 9000,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <AnimatePresence>
      {isOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center">
          {/* Backdrop overlay matching Import Trade Page */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            onClick={onClose}
            className="fixed inset-0 bg-black/60 backdrop-blur-sm"
          />

          {/* Top Drawer Panel - Identical spring slide down from ceiling to Import Trade Page */}
          <motion.div
            initial={{ y: "-100%", opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: "-100%", opacity: 0 }}
            transition={{ type: "spring", damping: 28, stiffness: 320, mass: 0.85 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.8, bottom: 0.05 }}
            onDragEnd={(_, info) => {
              if (info.offset.y < -50 || info.velocity.y < -250) {
                onClose();
              }
            }}
            className="relative z-50 w-full max-w-2xl max-h-[92vh] overflow-hidden bg-white dark:bg-[#161619] border-b border-x border-slate-200/80 dark:border-white/10 rounded-b-[28px] shadow-[0_25px_60px_-15px_rgba(0,0,0,0.3)] select-none overscroll-contain flex flex-col transition-all duration-200"
          >
            {/* Drawer Header */}
            <div className="flex items-center justify-between px-6 pt-4 pb-3.5 border-b border-slate-100 dark:border-white/[0.06] shrink-0 bg-white dark:bg-[#161619]">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl overflow-hidden border border-slate-200/80 dark:border-white/10 shrink-0 shadow-2xs bg-slate-100 dark:bg-white/[0.08]">
                  <img
                    src={mt5Logo}
                    alt="MetaTrader 5"
                    className="w-full h-full object-cover"
                  />
                </div>
                <div>
                  <h2 className="text-[15px] font-bold text-slate-900 dark:text-white tracking-tight leading-tight">
                    Connect Broker Account
                  </h2>
                  <p className="text-[11px] text-slate-500 dark:text-neutral-400">
                    Enter your MT5 server and login credentials to synchronize real-time trades and metrics.
                  </p>
                </div>
              </div>

              {/* Close Button with micro-tap */}
              <motion.button
                whileTap={{ scale: 0.92 }}
                type="button"
                onClick={onClose}
                className="w-7 h-7 rounded-full flex items-center justify-center text-slate-400 hover:text-slate-800 dark:hover:text-white bg-slate-100/90 dark:bg-white/10 hover:bg-slate-200 dark:hover:bg-white/15 border border-slate-200/60 dark:border-white/10 shadow-2xs transition-all cursor-pointer shrink-0"
                title="Close"
              >
                <X size={14} strokeWidth={2.2} />
              </motion.button>
            </div>

            {/* Scrollable Body Content */}
            <div
              onPointerDownCapture={(e) => e.stopPropagation()}
              className="overflow-y-auto max-h-[calc(92vh-115px)] px-6 py-4 select-text"
            >
              <form onSubmit={handleConnectMT5} className="space-y-4">
                {/* Clean, Clear Inputs: Server Name, Account Number, Password */}
                <div className="space-y-3.5">
                  <div>
                    <label className="text-[11px] font-bold text-slate-500 dark:text-neutral-400 uppercase tracking-wider block mb-1">
                      MT5 Server Name
                    </label>
                    <input
                      type="text"
                      value={brokerServer}
                      onChange={(e) => setBrokerServer(e.target.value)}
                      autoComplete="off"
                      placeholder="Enter MT5 server name"
                      className="w-full h-[40px] px-3.5 rounded-xl text-[13px] bg-slate-50/80 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-1 focus:ring-zinc-400 dark:focus:ring-white/40 focus:border-zinc-400 dark:focus:border-white/40 transition-all font-medium"
                      required
                    />
                    <p className="text-[10.5px] text-slate-400 dark:text-neutral-500 mt-1 font-medium">
                      Enter the exact MetaTrader 5 server name provided by your broker.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                    <div>
                      <label className="text-[11px] font-bold text-slate-500 dark:text-neutral-400 uppercase tracking-wider block mb-1">
                        MT5 Account Number
                      </label>
                      <input
                        type="text"
                        inputMode="numeric"
                        value={accountNumber}
                        onChange={(e) => setAccountNumber(e.target.value)}
                        autoComplete="off"
                        placeholder="Enter MT5 account number"
                        className="w-full h-[40px] px-3.5 rounded-xl text-[13px] bg-slate-50/80 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-1 focus:ring-zinc-400 dark:focus:ring-white/40 focus:border-zinc-400 dark:focus:border-white/40 font-mono transition-all font-semibold"
                        required
                      />
                    </div>

                    <div>
                      <label className="text-[11px] font-bold text-slate-500 dark:text-neutral-400 uppercase tracking-wider block mb-1">
                        Password
                      </label>
                      <div className="relative">
                        <input
                          type={showPassword ? "text" : "password"}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          autoComplete="new-password"
                          placeholder="Enter password"
                          className="w-full h-[40px] px-3.5 pr-10 rounded-xl text-[13px] bg-slate-50/80 dark:bg-white/[0.04] border border-slate-200 dark:border-white/10 text-slate-900 dark:text-white placeholder:text-slate-400 dark:placeholder:text-neutral-500 focus:outline-none focus:ring-1 focus:ring-zinc-400 dark:focus:ring-white/40 focus:border-zinc-400 dark:focus:border-white/40 transition-all"
                          required
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 transition-colors cursor-pointer"
                          title={showPassword ? "Hide password" : "Show password"}
                        >
                          {showPassword ? <EyeOff size={15} /> : <Eye size={15} />}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                {/* Bottom Action Buttons: Cancel (white pill) & Connect MT5 Account (locked/animated on Standard) */}
                <div className="pt-2 flex items-center justify-end gap-2.5 border-t border-slate-100 dark:border-white/[0.06]">
                  <motion.button
                    whileTap={{ scale: 0.95 }}
                    type="button"
                    onClick={onClose}
                    className="tactile-white-pill rounded-full px-5 py-2 text-[12px] font-semibold cursor-pointer select-none transition-all"
                  >
                    Cancel
                  </motion.button>
                  {isBrokerLocked ? (
                    <Link
                      to="/upgrade"
                      onClick={() => {
                        toast.info("Pro & Elite Feature · Live MT5 Sync", {
                          description: "Upgrade to Pro or Elite to connect a live MT5 account.",
                        });
                        onClose();
                      }}
                      title="Pro & Elite Feature · Upgrade to connect MT5"
                      className="tactile-white-pill rounded-full px-5 py-2 font-bold text-[12.5px] transition-all inline-flex items-center gap-1.5 cursor-pointer select-none shadow-sm hover:border-blue-400/60"
                    >
                      <span className="inline-flex items-center shrink-0 text-slate-500 dark:text-slate-400">
                        <IconlyLock set="curved" primaryColor="currentColor" size={14} stroke="bold" />
                      </span>
                      <span className="btn-shine">Connect MT5 Account</span>
                    </Link>
                  ) : (
                    <motion.button
                      whileTap={{ scale: 0.95 }}
                      type="submit"
                      disabled={isSubmitting}
                      className="tactile-black-pill rounded-full px-6 py-2 font-bold text-[12.5px] transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50 select-none shadow-sm"
                    >
                      {isSubmitting ? (
                        <>
                          <RefreshCw size={13} className="animate-spin" />
                          <span>Verifying with MT5...</span>
                        </>
                      ) : (
                        <>
                          <Zap size={13} />
                          <span>Connect MT5 Account</span>
                        </>
                      )}
                    </motion.button>
                  )}
                </div>
              </form>
            </div>

            {/* Bottom Grab Handle & Swipe Bar matching Import Trade Page */}
            <div
              onClick={onClose}
              className="flex items-center justify-center py-2.5 border-t border-slate-100 dark:border-white/[0.06] hover:bg-slate-50/60 dark:hover:bg-white/[0.02] transition-colors cursor-pointer group rounded-b-[28px] mt-auto shrink-0 bg-white dark:bg-[#161619]"
              title="Drag up or click to close"
            >
              <motion.div
                whileHover={{ scale: 1.1 }}
                whileTap={{ scale: 0.95 }}
                className="w-11 h-1.5 rounded-full bg-slate-300 dark:bg-white/25 group-hover:bg-slate-400 dark:group-hover:bg-white/40 transition-colors"
              />
            </div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
