import { useState, useEffect, useMemo, useCallback, useRef, type FC } from 'react';
import { Maximize2 } from 'lucide-react';
import { formatDistanceToNowStrict } from 'date-fns';
import { useNavigate } from 'react-router-dom';
import {
  AssistantRuntimeProvider,
  AuiConfig,
  Suggestions,
  useAui,
  useAuiState,
} from '@assistant-ui/react';
import { AssistantChatTransport, useChatRuntime } from '@assistant-ui/ai-sdk';
import { lastAssistantMessageIsCompleteWithToolCalls, type UIMessage } from 'ai';
import { toast } from 'sonner';
import { AssistantModal } from '@/components/assistant-ui/elements/assistant-modal.aui';
import { QuotaBanner, getNextISTMidnight } from '@/components/assistant-ui/elements/quota-banner';
import { TooltipIconButton } from '@/components/assistant-ui/elements/tooltip-icon-button';
import { useAICoachData, type Message } from '@/hooks/useAICoachData';
import { useDashboardData } from '@/hooks/useDashboardData';
import { usePlan } from '@/hooks/usePlan';
import { supabase } from '@/lib/supabase';
import { DEMO_JOURNAL_ENTRIES } from '@/utils/demoData';
import { useMarket } from '@/contexts/MarketContext';
import { APP_WALKTHROUGH_CONTENT } from '@/utils/WalkthroughData';
import { buildCoachSystemInstruction } from '@/utils/aiCoachPrompt';
import { createQuotaAwareChatFetch, parseQuotaLimitText } from '@/lib/aiCoachQuotaStream';
import { awardGamificationXP, fetchGamificationOverview, type GamificationOverview } from '@/services/gamificationService';
import { formatDateInTimezone } from '@/lib/gamificationEngine';

interface FloatingAICoachProps {
  isOpen: boolean;
  onClose: () => void;
  initialMessage?: { text: string; autoSend?: boolean; postContext?: any } | null;
  onClearInitialMessage?: () => void;
}

function extractMessageText(message?: UIMessage): string {
  if (!message?.parts) return '';
  return message.parts
    .filter(
      (part): part is { type: 'text'; text: string } =>
        part.type === 'text' && typeof part.text === 'string'
    )
    .map((part) => part.text)
    .join('');
}

const MiniAutoSender: FC<{
  prompt?: string | null;
  onConsumed?: () => void;
}> = ({ prompt, onConsumed }) => {
  const aui = useAui();
  const isRunning = useAuiState((s) => s.thread.isRunning);
  const sentRef = useRef<string | null>(null);

  useEffect(() => {
    const trimmed = prompt?.trim();
    if (!trimmed || isRunning || sentRef.current === trimmed) return;
    sentRef.current = trimmed;
    aui.thread().append(trimmed);
    onConsumed?.();
  }, [aui, isRunning, onConsumed, prompt]);

  return null;
};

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
  const [miniAutoPrompt, setMiniAutoPrompt] = useState<string | null>(null);
  const [miniMessages, setMiniMessages] = useState<Message[]>([]);
  const [showQuotaBanner, setShowQuotaBanner] = useState(false);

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

  const { creditsLeft, maxCredits, syncCredits, refreshCredits } = useAICoachData(user?.id);
  const { plan: activePlanTier } = usePlan();
  const { isConnected, balance, equity, drawdown, isDemoMode, recentTrades, breachLogs, accountMetrics } =
    useDashboardData();
  const [gamificationContext, setGamificationContext] = useState<GamificationOverview | null>(null);

  useEffect(() => {
    let active = true;
    if (!user?.id || !isOpen) return;
    fetchGamificationOverview({
      userId: user.id,
      trades: recentTrades || [],
      breaches: breachLogs || [],
    })
      .then((res) => {
        if (active) setGamificationContext(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [user?.id, isOpen, recentTrades, breachLogs]);

  useEffect(() => {
    if (isOpen && initialMessage?.text) {
      setMiniAutoPrompt(initialMessage.text);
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
      gamification: gamificationContext
        ? {
            totalXp: gamificationContext.totalXp,
            level: gamificationContext.levelInfo.level,
            levelName: gamificationContext.levelInfo.name,
            xpNeededForNextLevel: gamificationContext.levelInfo.xpNeeded,
            disciplineScore: gamificationContext.discipline.overallScore,
            scoreDelta7d: gamificationContext.discipline.scoreDelta7d,
            scoreExplanation: gamificationContext.discipline.explanation,
            recommendations: gamificationContext.discipline.recommendations,
            pillars: {
              riskManagement: gamificationContext.discipline.pillars.riskManagement.score,
              stopLoss: gamificationContext.discipline.pillars.stopLoss.score,
              planAdherence: gamificationContext.discipline.pillars.planAdherence.score,
              emotionalControl: gamificationContext.discipline.pillars.emotionalControl.score,
              consistency: gamificationContext.discipline.pillars.consistency.score,
            },
            streaks: {
              disciplineCurrent: gamificationContext.streaks.disciplineCurrent,
              journalCurrent: gamificationContext.streaks.journalCurrent,
              riskCurrent: gamificationContext.streaks.riskCurrent,
            },
            unlockedBadges: gamificationContext.achievements.filter((a) => a.unlocked).map((a) => a.name),
          }
        : null,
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
      compact: true,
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
    gamificationContext,
    isDemoMode,
    isConnected,
    activePersona,
    customDrawdown,
    customCooldown,
    customProfitCap,
  ]);

  const systemRef = useRef(miniSystemInstruction);
  systemRef.current = miniSystemInstruction;

  const creditsRef = useRef({ creditsLeft, maxCredits });
  creditsRef.current = { creditsLeft, maxCredits };

  const handleMiniError = useCallback(
    (err: Error) => {
      let msg = err?.message || 'Unable to complete response.';
      const trimmed = msg.trim();
      if (trimmed.startsWith('{') && trimmed.endsWith('}')) {
        try {
          const parsed = JSON.parse(trimmed);
          msg = String(parsed?.message || parsed?.error || msg);
        } catch {
          // Ignore invalid JSON error payload
        }
      }
      const lower = msg.toLowerCase();
      if (lower.includes('credit') || lower.includes('402') || lower.includes('exhausted') || lower.includes('used all')) {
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

  const transport = useMemo(
    () =>
      new AssistantChatTransport({
        api: '/api/chat',
        fetch: createQuotaAwareChatFetch(
          () => creditsRef.current,
          (limit) => syncCredits(0, limit)
        ),
        headers: async () => {
          const { data } = await supabase.auth.getSession();
          const token = data?.session?.access_token;
          return token ? { Authorization: `Bearer ${token}` } : {};
        },
        body: () => ({ systemInstruction: systemRef.current }),
      }),
    [syncCredits]
  );

  const runtime = useChatRuntime({
    sendAutomaticallyWhen: lastAssistantMessageIsCompleteWithToolCalls,
    transport,
    onFinish: async ({ message, messages, isAbort, isError }) => {
      if (isAbort || isError) return;
      const assistantText = extractMessageText(message);
      if (!assistantText.trim()) return;
      if (parseQuotaLimitText(assistantText).isQuotaReply) return;
      const lastUser = [...messages].reverse().find((m) => m.role === 'user');
      const userText = extractMessageText(lastUser);

      setMiniMessages((prev) => [
        ...prev,
        { role: 'user', content: userText, timestamp: new Date() },
        { role: 'ai', content: assistantText, timestamp: new Date() },
      ]);

      const { creditsLeft: currentLeft, maxCredits: currentMax } = creditsRef.current;
      if (typeof currentLeft === 'number') {
        syncCredits(Math.max(0, currentLeft - 1), currentMax);
      }
      if (refreshCredits) {
        await refreshCredits();
      }
      if (user?.id && userText.trim().length >= 8) {
        const todayStr = formatDateInTimezone(new Date(), gamificationContext?.timeZone);
        awardGamificationXP({
          activityType: 'AI_COACH_REFLECTION',
          sourceEventKey: `ai_coach_${todayStr}`,
          description: 'completing an AI Coach reflection',
          metadata: { date: todayStr, source: 'mini_coach' },
        });
      }
    },
    onError: handleMiniError,
  });

  const suggestionItems = useMemo(
    () =>
      activePlanTier === 'starter'
        ? [
            {
              title: 'Calculate optimal lot size',
              label: 'for 0.5% risk across pairs',
              prompt: 'Calculate optimal lot size for 0.5% risk',
            },
            {
              title: 'Pre-market checklist',
              label: 'discipline routine before session',
              prompt: 'Help me build a pre-market checklist',
            },
            {
              title: 'Stop revenge trading',
              label: 'reset rules after a loss',
              prompt: 'How do I stop revenge trading?',
            },
          ]
        : activeMarket === 'indian'
        ? [
            {
              title: 'Audit Nifty / BankNifty',
              label: 'review recent setups & exits',
              prompt: 'Audit my recent Nifty / BankNifty trades',
            },
            {
              title: 'Check today’s risk',
              label: 'and drawdown safety status',
              prompt: 'Check my risk & drawdown today',
            },
            {
              title: 'Spot repeated mistakes',
              label: 'in execution & sizing',
              prompt: 'What mistakes am I repeating?',
            },
          ]
        : [
            {
              title: 'Audit recent trades',
              label: 'win-rate & setup leaks',
              prompt: 'Audit my recent trades',
            },
            {
              title: 'Check today’s risk',
              label: 'and drawdown limits',
              prompt: 'Check my risk & drawdown today',
            },
            {
              title: 'Find repeating mistakes',
              label: 'in my execution habits',
              prompt: 'What trading mistakes am I repeating?',
            },
          ],
    [activeMarket, activePlanTier]
  );

  const auiConfig = useMemo(
    () =>
      AuiConfig({
        suggestions: Suggestions(suggestionItems),
      }),
    [suggestionItems]
  );

  const usedCredits = Math.max(0, maxCredits - creditsLeft);
  const isQuotaLowOrEmpty =
    maxCredits > 0 && (creditsLeft <= 0 || usedCredits / maxCredits >= 0.9);
  const resetsIn = formatDistanceToNowStrict(getNextISTMidnight());

  return (
    <AssistantRuntimeProvider runtime={runtime} config={auiConfig}>
      <MiniAutoSender
        prompt={isOpen ? miniAutoPrompt : null}
        onConsumed={() => setMiniAutoPrompt(null)}
      />
      <AssistantModal
        open={isOpen}
        onOpenChange={(nextOpen) => {
          if (!nextOpen) onClose();
        }}
        anchorClassName={`aui-root aui-modal-anchor fixed right-4 bottom-20 sm:bottom-4 size-11 z-[9998] transition-opacity duration-150 ${
          isOpen ? 'opacity-100 pointer-events-auto' : 'opacity-0 pointer-events-none'
        }`}
        subtitle={`${activePersona} · ${creditsLeft} / ${maxCredits} credits`}
        onSubtitleClick={() => setShowQuotaBanner((prev) => !prev)}
        banner={
          showQuotaBanner || isQuotaLowOrEmpty ? (
            <QuotaBanner
              used={usedCredits}
              limit={maxCredits}
              unit="AI credits"
              resetsIn={resetsIn}
              upgradeLabel="Upgrade Plan"
              onUpgrade={() => {
                onClose();
                navigate('/upgrade');
              }}
              className="max-w-none"
            />
          ) : undefined
        }
        extraHeaderActions={
          <TooltipIconButton
            tooltip="Expand to AI Coach"
            side="bottom"
            className="text-muted-foreground hover:text-foreground size-7 rounded-md p-0"
            onClick={() => {
              onClose();
              navigate('/ai-coach', {
                state: miniMessages.length > 0 ? { initialMessages: miniMessages } : undefined,
              });
            }}
          >
            <Maximize2 className="size-3.5" />
          </TooltipIconButton>
        }
      />
    </AssistantRuntimeProvider>
  );
}
