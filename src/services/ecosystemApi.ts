import { apiFetch } from "@/services/apiClient";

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

export async function fetchCopyStrategies(): Promise<CopyStrategyItem[]> {
  return apiFetch<CopyStrategyItem[]>("/api/v1/copy-trading/strategies", {}, false);
}

export async function fetchCopySubscriptions(): Promise<CopySubscriptionItem[]> {
  return apiFetch<CopySubscriptionItem[]>("/api/v1/copy-trading/subscriptions");
}

export async function subscribeCopyStrategy(payload: {
  strategy_id: number;
  stake_override: number;
  take_profit: number;
  stop_loss: number;
  confirm_real: boolean;
}): Promise<CopySubscriptionItem> {
  return apiFetch<CopySubscriptionItem>("/api/v1/copy-trading/subscribe", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

export async function toggleCopySubscription(subId: number): Promise<CopySubscriptionItem> {
  return apiFetch<CopySubscriptionItem>(`/api/v1/copy-trading/subscriptions/${subId}/toggle`, {
    method: "POST",
  });
}

export async function unsubscribeCopyStrategy(subId: number): Promise<void> {
  await apiFetch(`/api/v1/copy-trading/subscriptions/${subId}`, { method: "DELETE" });
}

export async function fetchLiveSignals(): Promise<LiveSignalItem[]> {
  return apiFetch<LiveSignalItem[]>("/api/v1/signals/live", {}, false);
}

export async function fetchBotPresets(): Promise<BotPresetItem[]> {
  return apiFetch<BotPresetItem[]>("/api/v1/store/presets", {}, false);
}
