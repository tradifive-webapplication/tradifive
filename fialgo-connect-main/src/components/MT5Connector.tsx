import React, { useState } from 'react';
import { motion } from 'framer-motion';
import { useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  Loader2,
  Eye,
  EyeOff,
  HelpCircle,
  CheckCircle2,
} from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { usePlan } from '@/hooks/usePlan';
import { deployMetaApiAccount, waitForMetaApiInitialSync } from '@/lib/metaapiSync';
import { toast } from 'sonner';

export const MT5Connector: React.FC = () => {
  const navigate = useNavigate();
  const { brokerAccountLimit, plan } = usePlan();
  const [loading, setLoading] = useState(false);
  const [success, setSuccess] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [formData, setFormData] = useState({
    accountNumber: '',
    masterPassword: '',
    brokerServer: '',
    manualAccountId: '',
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (brokerAccountLimit <= 0) {
      toast.error('Upgrade to Pro or Elite', {
        description: 'Live MT5 account sync is not available on the free Standard plan.',
      });
      return;
    }

    setLoading(true);

    try {
      const { data: { session } } = await supabase.auth.getSession();
      if (session?.user?.id) {
        const { count } = await supabase
          .from('mt5_accounts')
          .select('id', { count: 'exact', head: true })
          .eq('user_id', session.user.id)
          .eq('is_connected', true);
        if ((count ?? 0) >= brokerAccountLimit) {
          toast.error('Account Limit Reached', {
            description: plan === 'pro'
              ? 'Pro supports 1 MT5 account. Upgrade to Elite for up to 3 accounts.'
              : `Your ${plan.toUpperCase()} plan supports up to ${brokerAccountLimit} MT5 accounts.`,
          });
          setLoading(false);
          return;
        }
      }

      const deployResult = await deployMetaApiAccount({
        accountNumber: formData.accountNumber.trim(),
        masterPassword: formData.masterPassword,
        brokerServer: formData.brokerServer.trim(),
        manualAccountId: formData.manualAccountId || undefined,
        purpose: 'risk_journal',
      });

      setSuccess(true);
      toast.success('MT5 Account Connected', {
        description:
          deployResult?.warning ||
          'Cloud terminal booting (~15-30s). Syncing balance, positions, and trades automatically...',
      });

      // Poll across container warmup window so balance & trades land automatically
      waitForMetaApiInitialSync(session?.user?.id, {
        onReady: () => {
          toast.success('MT5 Live Sync Ready', {
            description: 'Account balance and trade history are now synced to your Journal.',
          });
        },
      }).catch(() => {});
    } catch (err: any) {
      toast.error('Sync Failed', {
        description: err.message || 'Please verify your credentials or server name.',
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center w-full max-w-md mx-auto py-12">
      {/* Visual Identity Header */}
      <div className="flex items-center gap-6 mb-10">
        <div className="w-16 h-16 flex items-center justify-center bg-white/[0.03] border border-white/10 rounded-xl">
          <img src="/Mt5 logo.png" alt="MT5" className="w-10 h-10 object-contain" />
        </div>
        <ArrowRight className="text-white/20" size={18} />
        <div className="w-16 h-16 flex items-center justify-center bg-white/[0.03] border border-white/10 rounded-xl">
          <img
            src="/favicon.png"
            alt="Tradifive"
            className="w-10 h-10 object-contain"
          />
        </div>
      </div>

      {/* Text Header */}
      <div className="text-center mb-10 space-y-3">
        <h2 className="text-2xl font-bold text-white tracking-tight leading-tight">
          Connect your MetaTrader 5 account <br /> to Tradifive
        </h2>
        <p className="text-[13px] text-slate-500 font-medium leading-relaxed max-w-[320px] mx-auto">
          Log in using the credentials provided by your broker or prop firm to get started.
        </p>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="w-full space-y-6">
        <div className="space-y-2">
          <label className="text-[13px] font-bold text-slate-400 ml-1">Account Number</label>
          <input
            required
            type="text"
            placeholder="e.g. 50971432"
            className="w-full bg-[#111111] border border-white/10 rounded-xl py-4 px-5 text-[15px] text-white placeholder-slate-700 outline-none focus:border-blue-500/50 transition-all"
            value={formData.accountNumber}
            onChange={(e) => setFormData({ ...formData, accountNumber: e.target.value })}
          />
        </div>

        <div className="space-y-2">
          <label className="text-[13px] font-bold text-slate-400 ml-1">Password</label>
          <div className="relative">
            <input
              required
              type={showPassword ? 'text' : 'password'}
              placeholder="••••••••••••"
              className="w-full bg-[#111111] border border-white/10 rounded-xl py-4 pl-5 pr-12 text-[15px] text-white placeholder-slate-700 outline-none focus:border-blue-500/50 transition-all"
              value={formData.masterPassword}
              onChange={(e) => setFormData({ ...formData, masterPassword: e.target.value })}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute right-4 top-1/2 -translate-y-1/2 text-white/45 hover:text-white transition-colors"
            >
              {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
            </button>
          </div>
        </div>

        <div className="space-y-2">
          <label className="text-[13px] font-bold text-slate-400 ml-1">Server</label>
          <div className="relative">
            <input
              required
              type="text"
              placeholder="e.g. Exness-MT5Real9"
              className="w-full bg-[#111111] border border-white/10 rounded-xl py-4 px-5 text-[15px] text-white placeholder-slate-700 outline-none focus:border-blue-500/50 transition-all"
              value={formData.brokerServer}
              onChange={(e) => setFormData({ ...formData, brokerServer: e.target.value })}
            />
            <HelpCircle size={18} className="absolute right-5 top-1/2 -translate-y-1/2 text-white/40" />
          </div>
        </div>

        <div className="pt-4 space-y-3">
          <button
            disabled={loading || success}
            className={`w-full py-4 rounded-xl font-bold text-[15px] transition-all flex items-center justify-center gap-2 ${success
                ? "bg-emerald-500 text-white cursor-default"
                : "bg-[#2563EB] hover:bg-[#3B82F6] text-white active:scale-[0.98]"
              }`}
          >
            {loading ? (
              <Loader2 size={20} className="animate-spin" />
            ) : success ? (
              <>
                <CheckCircle2 size={18} />
                Connected & Syncing
              </>
            ) : (
              "Log In"
            )}
          </button>

          {success && (
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => navigate('/journal')}
                className="py-2.5 px-3 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-xs font-bold text-white transition-colors"
              >
                Open Journal
              </button>
              <button
                type="button"
                onClick={() => navigate('/risk-guard')}
                className="py-2.5 px-3 rounded-xl bg-blue-600/20 hover:bg-blue-600/30 border border-blue-400/30 text-xs font-bold text-blue-200 transition-colors"
              >
                Open Risk Guard
              </button>
            </div>
          )}
        </div>
      </form>
    </div>
  );
};

export default MT5Connector;
