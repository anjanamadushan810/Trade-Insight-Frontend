import { apiFetch } from "@/services/apiClient";
import { useAuthStore } from "@/stores/authStore";
import { useBotStore, type TradeLogItem } from "@/stores/botStore";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export type ContractKind =
  | "CALL"
  | "PUT"
  | "DIGITEVEN"
  | "DIGITODD"
  | "DIGITOVER"
  | "DIGITUNDER"
  | "DIGITMATCH"
  | "DIGITDIFF"
  | "ACCU";

export interface BotStartPayload {
  bot_slug?: string;
  mode?: "server" | "cloud_pilot";
  market: string;
  contract_type: ContractKind;
  strategy: "martingale" | "fixed" | "anti_martingale";
  stake: number;
  take_profit: number;
  stop_loss: number;
  duration: number;
  duration_unit?: "t";
  multiplier: number;
  max_steps: number;
  barrier?: string;
  growth_rate?: number;
  confirm_real: boolean;
}

export interface InstantTradePayload {
  market: string;
  contract_type: ContractKind;
  stake: number;
  duration?: number;
  duration_unit?: "t";
  barrier?: string;
  growth_rate?: number;
  confirm_real: boolean;
}

export interface BatchTradeResponse {
  total: number;
  wins: number;
  total_profit: number;
  trades: TradeLogItem[];
}

export interface BotSessionResponse {
  id: number;
  account_login_id: string;
  bot_slug: string;
  mode: string;
  market: string;
  status: string;
  stake: number;
  take_profit: number;
  stop_loss: number;
  net_pnl: number;
  trades_count: number;
  wins_count: number;
}

export interface TradeSummaryResponse {
  total_trades: number;
  wins: number;
  losses: number;
  win_rate: number;
  net_pnl: number;
  trades: TradeLogItem[];
}

export async function executeInstantTrade(payload: InstantTradePayload): Promise<TradeLogItem> {
  const trade = await apiFetch<TradeLogItem>("/api/v1/trades/execute", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  const state = useBotStore.getState();
  const nextTotal = state.journalSummary.total_trades + 1;
  const nextWins = state.journalSummary.wins + (trade.status === "won" ? 1 : 0);
  const nextLosses = state.journalSummary.losses + (trade.status === "lost" ? 1 : 0);
  const nextPnl = Math.round((state.journalSummary.net_pnl + trade.profit) * 100) / 100;
  useBotStore.getState().setJournal({
    total_trades: nextTotal,
    wins: nextWins,
    losses: nextLosses,
    win_rate: nextTotal > 0 ? Math.round((nextWins / nextTotal) * 1000) / 10 : 0,
    net_pnl: nextPnl,
    trades: [trade, ...state.trades.filter((t) => t.id !== trade.id)].slice(0, 50),
  });
  return trade;
}

export async function executeBatchTrades(
  trades: InstantTradePayload[],
  confirmReal: boolean
): Promise<BatchTradeResponse> {
  const res = await apiFetch<BatchTradeResponse>("/api/v1/trades/execute-batch", {
    method: "POST",
    body: JSON.stringify({ trades, confirm_real: confirmReal }),
  });
  const state = useBotStore.getState();
  const nextTotal = state.journalSummary.total_trades + res.total;
  const nextWins = state.journalSummary.wins + res.wins;
  const nextLosses = state.journalSummary.losses + (res.total - res.wins);
  const nextPnl = Math.round((state.journalSummary.net_pnl + res.total_profit) * 100) / 100;
  useBotStore.getState().setJournal({
    total_trades: nextTotal,
    wins: nextWins,
    losses: nextLosses,
    win_rate: nextTotal > 0 ? Math.round((nextWins / nextTotal) * 1000) / 10 : 0,
    net_pnl: nextPnl,
    trades: [...res.trades, ...state.trades].slice(0, 50),
  });
  return res;
}

export async function startAiAutoTrader(payload: BotStartPayload): Promise<BotSessionResponse> {
  const session = await apiFetch<BotSessionResponse>("/api/v1/bots/start", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  useBotStore.getState().setActiveSession(session);
  return session;
}

export async function stopAiAutoTrader(sessionId: number): Promise<BotSessionResponse> {
  const session = await apiFetch<BotSessionResponse>(`/api/v1/bots/${sessionId}/stop`, {
    method: "POST",
  });
  useBotStore.getState().setActiveSession(session);
  return session;
}

export async function pauseBotSession(sessionId: number): Promise<BotSessionResponse> {
  const session = await apiFetch<BotSessionResponse>(`/api/v1/bots/${sessionId}/pause`, {
    method: "POST",
  });
  useBotStore.getState().setActiveSession(session);
  return session;
}

export async function resumeBotSession(sessionId: number): Promise<BotSessionResponse> {
  const session = await apiFetch<BotSessionResponse>(`/api/v1/bots/${sessionId}/resume`, {
    method: "POST",
  });
  useBotStore.getState().setActiveSession(session);
  return session;
}

export async function fetchActiveBotSession(): Promise<BotSessionResponse | null> {
  const session = await apiFetch<BotSessionResponse | null>("/api/v1/bots/active");
  if (session) {
    useBotStore.getState().setActiveSession(session);
  }
  return session;
}

export async function fetchTradeJournal(): Promise<TradeSummaryResponse> {
  const summary = await apiFetch<TradeSummaryResponse>("/api/v1/trades?limit=40");
  useBotStore.getState().setJournal(summary);
  return summary;
}

export async function downloadTradeJournalCsv(): Promise<void> {
  const token = useAuthStore.getState().accessToken;
  if (!token) return;
  const res = await fetch(`${API_BASE}/api/v1/trades/export`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("Failed to export trade journal CSV");
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "trade_insight_journal.csv";
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
