export interface MockNotificationActor {
  id: string;
  full_name: string;
  display_name: string;
  username: string;
  avatar_url: string;
}

export interface MockNotificationItem {
  id: string;
  type: string;
  title: string;
  message: string;
  is_read: boolean;
  priority?: string;
  created_at: string;
  sender_id?: string;
  sender_name?: string;
  sender_username?: string;
  post_id?: string;
  route?: string;
  details?: string;
  actionLabel?: string;
  isMock?: boolean;
}

export interface MockFollowRequestItem {
  id: string;
  requester_id: string;
  created_at: string;
  isMock?: boolean;
  requester: MockNotificationActor;
}

export const MOCK_NOTIFICATION_ACTORS: Record<string, MockNotificationActor> = {
  'mock-actor-elena': {
    id: 'mock-actor-elena',
    full_name: 'Elena Vance',
    display_name: 'Elena Vance',
    username: 'elenavance',
    avatar_url: '',
  },
  'mock-actor-marcus': {
    id: 'mock-actor-marcus',
    full_name: 'Marcus Chen',
    display_name: 'Marcus Chen',
    username: 'marcusfx',
    avatar_url: '',
  },
  'mock-actor-liam': {
    id: 'mock-actor-liam',
    full_name: "Liam O'Connor",
    display_name: "Liam O'Connor",
    username: 'liamtrades',
    avatar_url: '',
  },
  'mock-actor-sofia': {
    id: 'mock-actor-sofia',
    full_name: 'Sofia Rossi',
    display_name: 'Sofia Rossi',
    username: 'sofiarossi',
    avatar_url: '',
  },
  'mock-actor-daniel': {
    id: 'mock-actor-daniel',
    full_name: 'Daniel Kim',
    display_name: 'Daniel Kim',
    username: 'dkim_macro',
    avatar_url: '',
  },
  'mock-actor-noah': {
    id: 'mock-actor-noah',
    full_name: 'Noah Williams',
    display_name: 'Noah Williams',
    username: 'noah_priceaction',
    avatar_url: '',
  },
};

const minsAgo = (m: number) => new Date(Date.now() - m * 60 * 1000).toISOString();
const hoursAgo = (h: number) => new Date(Date.now() - h * 60 * 60 * 1000).toISOString();
const daysAgo = (d: number) => new Date(Date.now() - d * 24 * 60 * 60 * 1000).toISOString();

export function getMockFollowRequests(): MockFollowRequestItem[] {
  return [
    {
      id: 'mock-freq-1',
      requester_id: 'mock-actor-elena',
      created_at: minsAgo(3),
      isMock: true,
      requester: MOCK_NOTIFICATION_ACTORS['mock-actor-elena'],
    },
    {
      id: 'mock-freq-2',
      requester_id: 'mock-actor-marcus',
      created_at: minsAgo(24),
      isMock: true,
      requester: MOCK_NOTIFICATION_ACTORS['mock-actor-marcus'],
    },
  ];
}

export function getMockNotifications(): MockNotificationItem[] {
  return [
    {
      id: 'mock-notif-1',
      type: 'RISK_GUARD',
      title: 'Daily Drawdown Warning (78%)',
      message: 'Session loss reached $390 of your $500 daily limit. RiskGuard will lock trading automatically at 100%.',
      priority: 'high',
      is_read: false,
      created_at: minsAgo(5),
      route: '/risk-guard',
      details: '2 consecutive stopped setups during NY open. Consider pausing until volatility settles.',
      actionLabel: 'Review RiskGuard',
      isMock: true,
    },
    {
      id: 'mock-notif-2',
      type: 'FOLLOW',
      title: 'started following you',
      message: "Liam O'Connor started following you! Check out their verified gold & FX setups.",
      sender_id: 'mock-actor-liam',
      sender_name: "Liam O'Connor",
      sender_username: 'liamtrades',
      is_read: false,
      created_at: minsAgo(14),
      route: '/discover',
      isMock: true,
    },
    {
      id: 'mock-notif-3',
      type: 'COMMENT',
      title: 'replied to your trade breakdown',
      message: 'Clean liquidity sweep on M5! Did you trail behind the Asian low or scale out 50% at 2R?',
      sender_id: 'mock-actor-daniel',
      sender_name: 'Daniel Kim',
      sender_username: 'dkim_macro',
      is_read: false,
      created_at: minsAgo(32),
      route: '/home',
      isMock: true,
    },
    {
      id: 'mock-notif-4',
      type: 'LIKE',
      title: 'liked your journal post',
      message: 'Sofia Rossi liked "XAUUSD London Session +2.8R Execution Breakdown".',
      sender_id: 'mock-actor-sofia',
      sender_name: 'Sofia Rossi',
      sender_username: 'sofiarossi',
      is_read: false,
      created_at: hoursAgo(1),
      route: '/home',
      isMock: true,
    },
    {
      id: 'mock-notif-5',
      type: 'MENTION',
      title: 'mentioned you in Market Thread',
      message: 'Noah Williams mentioned you: "@trader look at the DXY 1H rejection right before CPI."',
      sender_id: 'mock-actor-noah',
      sender_name: 'Noah Williams',
      sender_username: 'noah_priceaction',
      is_read: false,
      created_at: hoursAgo(2),
      route: '/home',
      isMock: true,
    },
    {
      id: 'mock-notif-6',
      type: 'TRADE',
      title: 'MT5 Trade Synced (+$642.50)',
      message: 'XAUUSD BUY 0.50 lots closed in profit (+2.4R) and automatically logged to your Journal.',
      is_read: false,
      created_at: hoursAgo(3),
      route: '/journal',
      details: 'Entry 2,641.20 -> Exit 2,654.05 · Zero slippage · Tagged: London Sweep.',
      actionLabel: 'Inspect Trade',
      isMock: true,
    },
    {
      id: 'mock-notif-7',
      type: 'AI_COACH',
      title: 'Weekly AI Debrief Ready',
      message: 'Your win rate improved +9% this week with 100% RiskGuard compliance across 14 trades.',
      is_read: true,
      created_at: hoursAgo(5),
      route: '/ai-coach',
      details: 'Best pair: XAUUSD (+3.9R net) · Weakest window: First 10m of NY Open.',
      actionLabel: 'Open AI Coach',
      isMock: true,
    },
    {
      id: 'mock-notif-8',
      type: 'PAYMENT',
      title: 'Pro Plan Credits Refreshed',
      message: 'Your 50 daily AI Coach credits are replenished and active across desktop & mobile.',
      is_read: true,
      created_at: hoursAgo(8),
      route: '/settings?tab=billing',
      isMock: true,
    },
    {
      id: 'mock-notif-9',
      type: 'ACHIEVEMENT',
      title: '14-Day Discipline Streak (+250 XP)',
      message: 'Earned by maintaining max 1% risk per trade for two consecutive trading weeks.',
      is_read: true,
      created_at: daysAgo(1),
      route: '/rewards',
      isMock: true,
    },
    {
      id: 'mock-notif-10',
      type: 'SECURITY',
      title: 'New Sign-In Detected',
      message: 'Signed in from Google Chrome on Windows. Review active sessions if this was not you.',
      priority: 'high',
      is_read: true,
      created_at: daysAgo(1),
      route: '/settings?tab=security',
      details: 'Verified via email & password login guard.',
      actionLabel: 'Security Settings',
      isMock: true,
    },
    {
      id: 'mock-notif-11',
      type: 'SYSTEM',
      title: 'Live Channel Audio & Signals Update',
      message: 'Channels now load faster with instant trade setup formatting and attachment previews.',
      is_read: true,
      created_at: daysAgo(2),
      route: '/channel',
      isMock: true,
    },
  ];
}
