import { useState, useEffect, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { RotateCcw, Maximize2, Sparkles, X, Crown, Zap } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAui } from '@assistant-ui/react';
import { toast } from 'sonner';
import Assistant from '@/assistant';
import { useAICoachData, type Message } from '@/hooks/useAICoachData';
import { useDashboardData } from '@/hooks/useDashboardData';
import { usePlan } from '@/hooks/usePlan';
import { supabase } from '@/lib/supabase';
import { DEMO_JOURNAL_ENTRIES } from '@/utils/demoData';
import { useMarket } from '@/contexts/MarketContext';
import { APP_WALKTHROUGH_CONTENT } from '@/utils/WalkthroughData';
import { buildCoachSystemInstruction } from '@/utils/aiCoachPrompt';

interface FloatingAICoachProps {
  isOpen: boolean;
  onClose: () => void;
  initialMessage?: { text: string; autoSend?: boolean; postContext?: any } | null;
  onClearInitialMessage?: () => void;
}

export default function FloatingAICoach({
  isOpen,
  onClose,
  initialMessage,
  onClearInitialMessage,
}: FloatingAICoachProps) {
  const navigate = useNavigate();
  const [user, setUser] = useState<any>(null);
  const [userProfile, setUserProfile] = useState<any>(null);
  const { activeMarket } = useMarket();

  const [activePersona, setActivePersona] = useState<
    'Strict Guard' | 'Analytical Quant' | 'Mindset Partner'
  >('Analytical Quant');
  const [customDrawdown, setCustomDrawdown] = useState(3.0);
  const [customCooldown, setCustomCooldown] = useState(30);
  const [customProfitCap, setCustomProfitCap] = useState(5.0);
  const [userBio, setUserBio] = useState('');
  const [miniResetNonce, setMiniResetNonce] = useState(0);
  const [miniAutoPrompt, setMiniAutoPrompt] = useState<string | null>(null);
  const [miniMessages, setMiniMessages] = useState<Message[]>([]);

  useEffect(() => {
    const fetchUser = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      setUser(session?.user || null);
      if (session?.user) {
        try {
          const { data: profile } = await supabase
            .from('profiles')
            .select('display_name, username, bio, location, country')
            .eq('id', session.user.id)
            .maybeSingle();
          if (profile) {
            setUserProfile(profile);
          }
        } catch (err) {
          console.error('Error loading user profile context for AI:', err);
        }
      }
    };
    fetchUser();
  }, []);

  useEffect(() => {
    if (user) {
      const savedPersona = localStorage.getItem(`tradifive_ai_persona_${user.id}`);
      if (savedPersona) setActivePersona(savedPersona as any);

      const savedDrawdown = localStorage.getItem(`tradifive_ai_drawdown_${user.id}`);
      if (savedDrawdown) setCustomDrawdown(parseFloat(savedDrawdown));

      const savedCooldown = localStorage.getItem(`tradifive_ai_cooldown_${user.id}`);
      if (savedCooldown) setCustomCooldown(parseInt(savedCooldown, 10));

      const savedProfitCap = localStorage.getItem(`tradifive_ai_profit_cap_${user.id}`);
      if (savedProfitCap) setCustomProfitCap(parseFloat(savedProfitCap));

      const savedBio = localStorage.getItem(`tradifive_ai_bio_${user.id}`);
      if (savedBio) {
        setUserBio(savedBio);
      } else if (userProfile?.bio) {
        setUserBio(userProfile.bio);
      }
    }
  }, [user, userProfile]);

  const {
    creditsLeft,
    maxCredits,
    syncCredits,
    refreshCredits,
  } = useAICoachData(user?.id);
  const { plan: activePlanTier } = usePlan();
  const { isConnected, balance, equity, drawdown, isDemoMode, recentTrades, accountMetrics } =
    useDashboardData();

  useEffect(() => {
    if (isOpen && initialMessage?.text) {
      if (initialMessage.autoSend) {
        setMiniMessages([]);
        setMiniAutoPrompt(initialMessage.text);
        setMiniResetNonce((n) => n + 1);
      } else {
        setMiniAutoPrompt(initialMessage.text);
      }
      onClearInitialMessage?.();
    }
  }, [isOpen, initialMessage, onClearInitialMessage]);

  const miniSystemInstruction = useMemo(() => {
    const canSeeLiveTradeData = activePlanTier === 'pro' || activePlanTier === 'elite';
    const contextData = {
      userEmail: user?.email,
      userId: user?.id,
      userDisplayName: userProfile?.display_name || user?.user_metadata?.full_name || 'Trader',
      userUsername: userProfile?.username || user?.email?.split('@')[0] || 'trader',
      userBio: userProfile?.bio || userBio || 'Not set',
      planTier: activePlanTier,
      account: canSeeLiveTradeData ? accountMetrics : null,
      balance: canSeeLiveTradeData ? balance : null,
      equity: canSeeLiveTradeData ? equity : null,
      drawdown: canSeeLiveTradeData ? drawdown : null,
      trades: canSeeLiveTradeData ? (recentTrades || []).slice(0, 10) : [],
      journal: canSeeLiveTradeData && isDemoMode ? DEMO_JOURNAL_ENTRIES : [],
      isDemo: isDemoMode,
      isConnected,
      appWalkthrough: APP_WALKTHROUGH_CONTENT,
    };

    return buildCoachSystemInstruction({
      planTier: activePlanTier,
      activePersona,
      customDrawdown,
      customCooldown,
      customProfitCap,
      userBio,
      appWalkthrough: APP_WALKTHROUGH_CONTENT,
      contextData,
    });
  }, [
    activePlanTier,
    user,
    userProfile,
    userBio,
    accountMetrics,
    balance,
    equity,
    drawdown,
    recentTrades,
    isDemoMode,
    isConnected,
    activePersona,
    customDrawdown,
    customCooldown,
    customProfitCap,
  ]);

  const handleMiniTurnComplete = useCallback(
    async ({ userText, assistantText }: { userText: string; assistantText: string }) => {
      setMiniMessages((prev) => [
        ...prev,
        { role: 'user', content: userText, timestamp: new Date() },
        { role: 'ai', content: assistantText, timestamp: new Date() },
      ]);
      if (typeof creditsLeft === 'number') {
        syncCredits(Math.max(0, creditsLeft - 1), maxCredits);
      }
      if (refreshCredits) {
        await refreshCredits();
      }
    },
    [creditsLeft, maxCredits, refreshCredits, syncCredits]
  );

  const handleMiniError = useCallback(
    (err: Error) => {
      const msg = err?.message || 'Unable to complete response.';
      const lower = msg.toLowerCase();
      if (lower.includes('credit') || lower.includes('402') || lower.includes('exhausted')) {
        syncCredits(0, maxCredits);
        if (refreshCredits) void refreshCredits();
        toast.info('Daily AI Credits Used', {
          description: `You've used all ${maxCredits} daily credits. Resets at 00:00 IST.`,
          action: { label: 'Upgrade', onClick: () => navigate('/upgrade') },
        });
      } else {
        toast.error(msg);
      }
    },
    [maxCredits, navigate, refreshCredits, syncCredits]
  );

  const quickPrompts = useMemo(
    () =>
      activePlanTier === 'starter'
        ? [
            'Calculate optimal lot size for 0.5% risk',
            'Help me build a pre-market checklist',
            'How do I stop revenge trading?',
          ]
        : activeMarket === 'indian'
        ? [
            'Audit my recent Nifty / BankNifty trades',
            'Check my risk & drawdown today',
            'What mistakes am I repeating?',
          ]
        : [
            'Audit my recent trades',
            'Check my risk & drawdown today',
            'What trading mistakes am I repeating?',
          ],
    [activeMarket, activePlanTier]
  );

  const MiniCoachWelcome = useMemo(() => {
    return function FloatingCoachWelcome() {
      const aui = useAui();
      return (
        <div className="flex flex-col justify-between gap-3 py-1">
          <div className="flex gap-2.5 items-start">
            <div className="w-6 h-6 mt-0.5 rounded-lg bg-blue-50 dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-400 flex items-center justify-center shrink-0">
              <Sparkles size={13} strokeWidth={2.2} />
            </div>
            <div className="max-w-[90%] text-[12.5px] leading-relaxed px-3 py-2 rounded-2xl rounded-tl-sm bg-white dark:bg-[#1C1C20] text-slate-700 dark:text-neutral-200 border border-slate-200/75 dark:border-white/[0.07] shadow-2xs text-left">
              Hey! Ready to review your trades? Ask me about your setups, psychology, or risk rules.
            </div>
          </div>

          <div className="space-y-1.5 pt-2">
            <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-neutral-500 px-0.5">
              Quick prompts
            </p>
            <div className="flex flex-col gap-1.5">
              {quickPrompts.map((prompt) => (
                <button
                  key={prompt}
                  type="button"
                  onClick={() => aui.thread().append(prompt)}
                  className="w-full text-left px-3 py-2 rounded-xl bg-white dark:bg-[#1C1C20] hover:bg-blue-50/60 dark:hover:bg-blue-500/10 border border-slate-200/75 dark:border-white/[0.07] hover:border-blue-200 dark:hover:border-blue-500/30 text-[12px] font-medium text-slate-700 dark:text-neutral-200 hover:text-[#2563EB] dark:hover:text-blue-400 transition-colors cursor-pointer"
                >
                  {prompt}
                </button>
              ))}
            </div>
          </div>
        </div>
      );
    };
  }, [quickPrompts]);

  if (!isOpen) return null;

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0, y: 18, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 18, scale: 0.96 }}
        transition={{ duration: 0.24, ease: [0.16, 1, 0.3, 1] }}
        className="fixed bottom-5 right-5 w-[390px] max-w-[calc(100vw-2.5rem)] h-[560px] max-h-[calc(100vh-100px)] z-[9999] flex flex-col bg-white dark:bg-[#17171A] rounded-[22px] border border-slate-200/80 dark:border-white/[0.08] shadow-[0_14px_40px_rgba(15,23,42,0.12),0_2px_10px_rgba(15,23,42,0.05)] dark:shadow-[0_16px_44px_rgba(0,0,0,0.45)] overflow-hidden font-sans"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 dark:border-white/[0.06] bg-white dark:bg-[#17171A] shrink-0">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-8 h-8 rounded-[11px] bg-slate-900 dark:bg-white text-white dark:text-slate-900 flex items-center justify-center shrink-0">
              <Sparkles size={14} strokeWidth={2.2} />
            </div>
            <div className="min-w-0">
              <p className="text-[13.5px] font-bold text-slate-900 dark:text-white tracking-tight leading-tight truncate">
                TradiFive AI Coach
              </p>
              <p className="text-[11px] text-slate-400 dark:text-neutral-500 leading-tight mt-0.5 truncate tabular-nums">
                {activePersona} · {creditsLeft} / {maxCredits} credits left
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                setMiniMessages([]);
                setMiniAutoPrompt(null);
                setMiniResetNonce((n) => n + 1);
              }}
              className="flex items-center justify-center w-7 h-7 rounded-full border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-white/[0.04] hover:bg-slate-50 dark:hover:bg-white/[0.08] text-slate-500 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white transition-colors cursor-pointer"
              title="Reset Chat"
            >
              <RotateCcw size={13} strokeWidth={2.1} />
            </button>
            <button
              type="button"
              onClick={() => {
                onClose();
                navigate('/ai-coach', {
                  state: miniMessages.length > 0 ? { initialMessages: miniMessages } : undefined,
                });
              }}
              className="flex items-center justify-center w-7 h-7 rounded-full border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-white/[0.04] hover:bg-slate-50 dark:hover:bg-white/[0.08] text-slate-500 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white transition-colors cursor-pointer"
              title="Expand to Fullscreen"
            >
              <Maximize2 size={13} strokeWidth={2.1} />
            </button>
            <button
              type="button"
              onClick={onClose}
              className="flex items-center justify-center w-7 h-7 rounded-full border border-slate-200/80 dark:border-white/[0.08] bg-white dark:bg-white/[0.04] hover:bg-slate-50 dark:hover:bg-white/[0.08] text-slate-500 hover:text-slate-900 dark:text-neutral-400 dark:hover:text-white transition-colors cursor-pointer"
              title="Close"
            >
              <X size={13.5} strokeWidth={2.2} />
            </button>
          </div>
        </div>

        {/* Body powered by assistant-ui streaming Thread */}
        <div className="flex-1 min-h-0 flex flex-col overflow-hidden bg-[#F7F8FA]/55 dark:bg-[#131316]/60 aui-mini-coach">
          {creditsLeft <= 0 ? (
            <div className="flex-1 flex flex-col items-center justify-center p-5 text-center gap-3">
              <div className="p-2 rounded-xl bg-blue-50 dark:bg-blue-500/15 text-[#2563EB] dark:text-blue-400">
                <Zap className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-bold text-[14px] text-slate-900 dark:text-white">
                  Daily limit reached (0 / {maxCredits})
                </h4>
                <p className="text-[12px] text-slate-500 dark:text-neutral-400 leading-relaxed mt-1">
                  Credits reset at 00:00 IST and are shared across Mini AI Coach &amp; AI Coach.
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  onClose();
                  navigate('/upgrade');
                }}
                className="tactile-black-pill h-9 px-5 rounded-full font-bold text-[12px] inline-flex items-center justify-center gap-1.5 cursor-pointer"
              >
                <Crown className="w-3.5 h-3.5" />
                <span>Upgrade Plan</span>
              </button>
            </div>
          ) : (
            <Assistant
              key={miniResetNonce}
              systemInstruction={miniSystemInstruction}
              welcomeComponent={MiniCoachWelcome}
              onTurnComplete={handleMiniTurnComplete}
              onError={handleMiniError}
              autoSendPrompt={miniAutoPrompt}
              onAutoSendConsumed={() => setMiniAutoPrompt(null)}
              className="h-full w-full flex-1 min-h-0"
            />
          )}
        </div>
      </motion.div>
    </AnimatePresence>
  );
}
