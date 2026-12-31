import { apiFetch } from "@/services/apiClient";
import { isLocalUiSandbox } from "@/services/derivOAuth";

export interface CopyStrategyItem {
  id: number;
  slug: string;
  name: string;
  description: string;
  risk_level: "low" | "medium" | "high" | string;
  win_rate: number;
  total_pnl: number;
  drawdown: number;
  is_featured: boolean;
  sparkline: number[];
}

export interface CopySubscriptionItem {
  id: number;
  strategy_id: number;
  strategy_name: string;
  account_login_id: string;
  stake_override: number;
  take_profit: number;
  stop_loss: number;
  status: "active" | "paused" | string;
  net_pnl: number;
}

export interface LiveSignalItem {
  id: string;
  market: string;
  market_label: string;
  contract_type: string;
  barrier?: string | null;
  confidence: number;
  timeframe: string;
  rationale: string;
  generated_at: string;
}

export interface BotPresetItem {
  slug: string;
  name: string;
  tier: "FREE" | "PRO" | string;
  category: string;
  market: string;
  contract_type: string;
  strategy: "martingale" | "fixed" | "anti_martingale";
  stake: number;
  take_profit: number;
  stop_loss: number;
  multiplier: number;
  max_steps: number;
  barrier?: string | null;
  description: string;
  bot_route: string;
}

const SANDBOX_COPY_STRATEGIES: CopyStrategyItem[] = [
  {
    id: 1,
    slug: "quant-differs-shield",
    name: "Quant Differs Shield",
    description: "Cold-digit Differ sniper across V100 (1s) and V75 (1s) with strict 2-step risk cap.",
    risk_level: "low",
    win_rate: 89.4,
    total_pnl: 1420.5,
    drawdown: 4.2,
    is_featured: true,
    sparkline: [12, 18, 25, 22, 34, 41, 48, 56, 63, 72],
  },
  {
    id: 2,
    slug: "momentum-rise-pulse",
    name: "Momentum Rise/Fall Alpha",
    description: "Tick-velocity breakout engine riding micro-trends on Synthetic Volatility 50 (1s).",
    risk_level: "medium",
    win_rate: 67.8,
    total_pnl: 2190.2,
    drawdown: 9.6,
    is_featured: true,
    sparkline: [10, 15, 11, 24, 31, 28, 39, 46, 52, 61],
  },
  {
    id: 3,
    slug: "accu-compound-vault",
    name: "Accumulator Compound Vault",
    description: "2% growth-rate compounding accumulator with automated 12-tick take-profit lock.",
    risk_level: "high",
    win_rate: 74.1,
    total_pnl: 3110.0,
    drawdown: 14.5,
    is_featured: false,
    sparkline: [8, 19, 14, 29, 42, 35, 51, 59, 68, 79],
  },
];

let localSubscriptions: CopySubscriptionItem[] = [];

const SANDBOX_SIGNALS: LiveSignalItem[] = [
  {
    id: "sig-v100-diff",
    market: "1HZ100V",
    market_label: "Volatility 100 (1s)",
    contract_type: "DIGITDIFF",
    barrier: "7",
    confidence: 88,
    timeframe: "1 Tick",
    rationale: "Digit 7 frequency dropped to 6.2% across last 250 ticks.",
    generated_at: new Date().toISOString(),
  },
  {
    id: "sig-v75-over",
    market: "1HZ75V",
    market_label: "Volatility 75 (1s)",
    contract_type: "DIGITOVER",
    barrier: "3",
    confidence: 76,
    timeframe: "1 Tick",
    rationale: "Upper digits (4–9) hold 64% dominance over 100 ticks.",
    generated_at: new Date().toISOString(),
  },
  {
    id: "sig-r100-even",
    market: "R_100",
    market_label: "Volatility 100",
    contract_type: "DIGITEVEN",
    barrier: null,
    confidence: 71,
    timeframe: "1 Tick",
    rationale: "3-tick Odd cluster exhaustion detected; mean-reversion favored.",
    generated_at: new Date().toISOString(),
  },
];

const SANDBOX_PRESETS: BotPresetItem[] = [
  {
    slug: "digit-pulse-safe",
    name: "Digit Pulse Conservative",
    tier: "FREE",
    category: "analyzers",
    market: "1HZ100V",
    contract_type: "DIGITDIFF",
    strategy: "fixed",
    stake: 1.0,
    take_profit: 8.0,
    stop_loss: 10.0,
    multiplier: 1.0,
    max_steps: 1,
    barrier: "7",
    description: "Fixed-stake Differs template targeting coldest digit on Volatility 100 (1s).",
    bot_route: "/bots/digit-pulse",
  },
  {
    slug: "precision-strike-trend",
    name: "Precision Strike Sequence",
    tier: "PRO",
    category: "auto-traders",
    market: "1HZ50V",
    contract_type: "CALL",
    strategy: "martingale",
    stake: 1.0,
    take_profit: 15.0,
    stop_loss: 20.0,
    multiplier: 2.18,
    max_steps: 4,
    barrier: null,
    description: "Capped 4-step Martingale Rise rotation runner built for Precision Strike.",
    bot_route: "/bots/precision-strike",
  },
  {
    slug: "growth-engine-2pct",
    name: "Growth Engine 2% Lock",
    tier: "FREE",
    category: "accumulators",
    market: "1HZ100V",
    contract_type: "ACCU",
    strategy: "fixed",
    stake: 5.0,
    take_profit: 25.0,
    stop_loss: 15.0,
    multiplier: 1.0,
    max_steps: 1,
    barrier: null,
    description: "Steady 2% growth rate Accumulator preset with disciplined stop-loss guard.",
    bot_route: "/bots/growth-engine",
  },
];

export async function fetchCopyStrategies(): Promise<CopyStrategyItem[]> {
  try {
    return await apiFetch<CopyStrategyItem[]>("/api/v1/copy-trading/strategies", {}, false);
  } catch {
    return SANDBOX_COPY_STRATEGIES;
  }
}

export async function fetchCopySubscriptions(): Promise<CopySubscriptionItem[]> {
  if (isLocalUiSandbox()) return localSubscriptions;
  try {
    return await apiFetch<CopySubscriptionItem[]>("/api/v1/copy-trading/subscriptions");
  } catch {
    return localSubscriptions;
  }
}

export async function subscribeCopyStrategy(payload: {
  strategy_id: number;
  stake_override: number;
  take_profit: number;
  stop_loss: number;
  confirm_real: boolean;
}): Promise<CopySubscriptionItem> {
  if (isLocalUiSandbox()) {
    const strat = SANDBOX_COPY_STRATEGIES.find((s) => s.id === payload.strategy_id);
    const sub: CopySubscriptionItem = {
      id: Date.now(),
      strategy_id: payload.strategy_id,
      strategy_name: strat?.name ?? `Strategy #${payload.strategy_id}`,
      account_login_id: "VRTC9042108",
      stake_override: payload.stake_override,
      take_profit: payload.take_profit,
      stop_loss: payload.stop_loss,
      status: "active",
      net_pnl: 0,
    };
    localSubscriptions = [sub, ...localSubscriptions];
    return sub;
  }
  return apiFetch<CopySubscriptionItem>("/api/v1/copy-trading/subscribe", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function toggleCopySubscription(subId: number): Promise<CopySubscriptionItem> {
  if (isLocalUiSandbox()) {
    localSubscriptions = localSubscriptions.map((s) =>
      s.id === subId ? { ...s, status: s.status === "active" ? "paused" : "active" } : s
    );
    const found = localSubscriptions.find((s) => s.id === subId);
    if (!found) throw new Error("Subscription not found");
    return found;
  }
  return apiFetch<CopySubscriptionItem>(`/api/v1/copy-trading/subscriptions/${subId}/toggle`, {
    method: "POST",
  });
}

export async function unsubscribeCopyStrategy(subId: number): Promise<void> {
  if (isLocalUiSandbox()) {
    localSubscriptions = localSubscriptions.filter((s) => s.id !== subId);
    return;
  }
  await apiFetch(`/api/v1/copy-trading/subscriptions/${subId}`, { method: "DELETE" });
}

export async function fetchLiveSignals(): Promise<LiveSignalItem[]> {
  try {
    return await apiFetch<LiveSignalItem[]>("/api/v1/signals/live", {}, false);
  } catch {
    return SANDBOX_SIGNALS;
  }
}

export async function fetchBotPresets(): Promise<BotPresetItem[]> {
  try {
    return await apiFetch<BotPresetItem[]>("/api/v1/store/presets", {}, false);
  } catch {
    return SANDBOX_PRESETS;
  }
}
