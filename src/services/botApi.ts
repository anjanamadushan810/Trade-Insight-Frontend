import { apiFetch } from "@/services/apiClient";
import { useAuthStore } from "@/stores/authStore";
import { useBotStore, type TradeLogItem } from "@/stores/botStore";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

export interface BotStartPayload {
  bot_slug?: string;
  market: string;
  contract_type: "CALL" | "PUT" | "DIGITEVEN" | "DIGITODD" | "DIGITOVER" | "DIGITUNDER";
  strategy: "martingale" | "fixed" | "anti_martingale";
  stake: number;
  take_profit: number;
  stop_loss: number;
  duration: number;
  duration_unit?: "t";
  multiplier: number;
  max_steps: number;
  barrier?: string;
  confirm_real: boolean;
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
