export interface LocalCampaign {
  id: string;
  platform: "tiktok" | "instagram" | "youtube" | "telegram";
  title: string;
  url: string;
  reward: number;
  targetClicks: number;
  completedClicks: number;
  status: "approved" | "pending";
}

export interface LocalWithdrawal {
  id: string;
  amount: number;
  method: string;
  destination: string;
  status: "pending" | "paid";
  createdAt: string;
}

export interface LocalGameState {
  userId: number;
  name: string;
  balance: number;
  inPool: boolean;
  poolSize: number;
  xp: number;
  level: number;
  vip: boolean;
  boosted: boolean;
  permanentBoost: boolean;
  freeSpin: boolean;
  vipSpin: boolean;
  paidSpins: number;
  checkedIn: boolean;
  lastCheckinDate: string;
  streak: number;
  adsWatchedToday: number;
  lastAdDate: string;
  completedSocialTasks: string[];
  completedCampaignIds: string[];
  referrals: number;
  totalReferrals: number;
  claimedMilestones: number[];
  poolMultiplier: number;
  weeklyPool: number;
  weeklyEndsAt: string;
  isAdmin: boolean;
  leaders: { id: number; name: string; xp: number; level: number }[];
  requests: never[];
  purchases: never[];
  history: { id: string; label: string; amount: number; createdAt: string }[];
  tasks: never[];
  sponsoredTasks: LocalCampaign[];
  withdrawals: LocalWithdrawal[];
  campaigns: LocalCampaign[];
}

const STORAGE_KEY = "gamelevel_local_state_v1";

const DEFAULT_CAMPAIGNS: LocalCampaign[] = [
  {
    id: "smm_tiktok_1",
    platform: "tiktok",
    title: "Follow Creator on TikTok",
    url: "https://tiktok.com",
    reward: 0.25,
    targetClicks: 500,
    completedClicks: 124,
    status: "approved",
  },
  {
    id: "smm_ig_1",
    platform: "instagram",
    title: "Follow Page on Instagram",
    url: "https://instagram.com",
    reward: 0.25,
    targetClicks: 500,
    completedClicks: 210,
    status: "approved",
  },
  {
    id: "smm_yt_1",
    platform: "youtube",
    title: "Subscribe YouTube Channel",
    url: "https://youtube.com",
    reward: 0.50,
    targetClicks: 500,
    completedClicks: 89,
    status: "approved",
  },
];

function getInitialState(): LocalGameState {
  const nextWeek = new Date(Date.now() + 5 * 86400 * 1000).toISOString();
  const today = new Date().toDateString();
  return {
    userId: 1001,
    name: "Player",
    balance: 0,
    inPool: false,
    poolSize: 128,
    xp: 0,
    level: 1,
    vip: false,
    boosted: false,
    permanentBoost: false,
    freeSpin: true,
    vipSpin: false,
    paidSpins: 0,
    checkedIn: false,
    lastCheckinDate: "",
    streak: 0,
    adsWatchedToday: 0,
    lastAdDate: today,
    completedSocialTasks: [],
    completedCampaignIds: [],
    referrals: 0,
    totalReferrals: 0,
    claimedMilestones: [],
    poolMultiplier: 1,
    weeklyPool: 1250,
    weeklyEndsAt: nextWeek,
    isAdmin: true,
    leaders: [
      { id: 1, name: "Alex", xp: 14200, level: 15 },
      { id: 2, name: "Mina", xp: 9800, level: 10 },
      { id: 3, name: "Leo", xp: 6400, level: 7 },
    ],
    requests: [],
    purchases: [],
    history: [],
    tasks: [],
    sponsoredTasks: DEFAULT_CAMPAIGNS,
    withdrawals: [],
    campaigns: DEFAULT_CAMPAIGNS,
  };
}

export function loadLocalState(): LocalGameState {
  if (typeof window === "undefined") return getInitialState();
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    const base = getInitialState();
    if (!raw) {
      saveLocalState(base);
      return base;
    }
    const parsed = JSON.parse(raw) as Partial<LocalGameState>;
    const today = new Date().toDateString();
    const state: LocalGameState = { ...base, ...parsed };

    if (state.lastAdDate !== today) {
      state.adsWatchedToday = 0;
      state.lastAdDate = today;
    }
    state.checkedIn = state.lastCheckinDate === today;
    state.level = Math.max(1, Math.floor(state.xp / 1000) + 1);
    return state;
  } catch {
    return getInitialState();
  }
}

export function saveLocalState(state: LocalGameState): LocalGameState {
  if (typeof window !== "undefined") {
    state.level = Math.max(1, Math.floor(state.xp / 1000) + 1);
    state.balance = Number(state.balance.toFixed(2));
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  }
  return state;
}

export function addHistory(state: LocalGameState, label: string, amount: number) {
  state.history = [
    { id: crypto.randomUUID(), label, amount, createdAt: new Date().toISOString() },
    ...state.history.slice(0, 29),
  ];
}
