import { apiFetch } from "@/services/apiClient";
import { isLocalUiSandbox } from "@/services/derivOAuth";
import { useAuthStore } from "@/stores/authStore";
import { useBotStore, type TradeLogItem } from "@/stores/botStore";
import { useConsoleStore } from "@/stores/consoleStore";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

let localBotTimer: ReturnType<typeof setInterval> | null = null;
let localTradeSeq = Date.now();

function clearLocalBotTimer() {
  if (localBotTimer) {
    clearInterval(localBotTimer);
    localBotTimer = null;
  }
}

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
  duration_unit?: "t" | "s" | "m";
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
  duration_unit?: "t" | "s" | "m";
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

function buildSimulatedTrade(payload: InstantTradePayload): TradeLogItem {
  const digit = Math.floor(Math.random() * 10);
  const barrier = payload.barrier !== undefined ? Number(payload.barrier) : 4;
  let won = false;
  let payoutFactor = 0.95;

  switch (payload.contract_type) {
    case "DIGITDIFF":
      won = digit !== barrier;
      payoutFactor = 0.096;
      break;
    case "DIGITMATCH":
      won = digit === barrier;
      payoutFactor = 8.0;
      break;
    case "DIGITOVER": {
      won = digit > barrier;
      const winProb = Math.max(0.1, (9 - barrier) / 10);
      payoutFactor =
        barrier === 0 ? 0.07 : barrier === 1 ? 0.22 : barrier === 3 ? 0.6 : Math.max(0.07, Math.round((0.95 / winProb - 1) * 100) / 100);
      break;
    }
    case "DIGITUNDER": {
      won = digit < barrier;
      const winProb = Math.max(0.1, barrier / 10);
      payoutFactor =
        barrier === 9 ? 0.07 : barrier === 8 ? 0.22 : barrier === 6 ? 0.6 : Math.max(0.07, Math.round((0.95 / winProb - 1) * 100) / 100);
      break;
    }
    case "DIGITEVEN":
      won = digit % 2 === 0;
      payoutFactor = 0.95;
      break;
    case "DIGITODD":
      won = digit % 2 === 1;
      payoutFactor = 0.95;
      break;
    case "ACCU":
      won = Math.random() < 0.72;
      payoutFactor = 0.35;
      break;
    default:
      won = Math.random() < 0.54;
      payoutFactor = 0.85;
      break;
  }

  const stake = Number(payload.stake) || 1;
  const profit = Math.round((won ? stake * payoutFactor : -stake) * 100) / 100;
  const payout = won ? Math.round((stake + profit) * 100) / 100 : 0;

  localTradeSeq += 1;
  return {
    id: localTradeSeq,
    session_id: useBotStore.getState().live.sessionId,
    deriv_contract_id: `SBX-${localTradeSeq.toString().slice(-6)}`,
    market: payload.market,
    contract_type: payload.contract_type,
    buy_price: stake,
    payout,
    profit,
    status: won ? "won" : "lost",
    executed_at: new Date().toISOString(),
  };
}

function recordLocalTradeIntoStores(trade: TradeLogItem) {
  const botState = useBotStore.getState();
  const nextTotal = botState.journalSummary.total_trades + 1;
  const nextWins = botState.journalSummary.wins + (trade.status === "won" ? 1 : 0);
  const nextLosses = botState.journalSummary.losses + (trade.status === "lost" ? 1 : 0);
  const nextPnl = Math.round((botState.journalSummary.net_pnl + trade.profit) * 100) / 100;

  botState.setJournal({
    total_trades: nextTotal,
    wins: nextWins,
    losses: nextLosses,
    win_rate: nextTotal > 0 ? Math.round((nextWins / nextTotal) * 1000) / 10 : 0,
    net_pnl: nextPnl,
    trades: [trade, ...botState.trades.filter((t) => t.id !== trade.id)].slice(0, 50),
  });

  const authState = useAuthStore.getState();
  const curBal = authState.activeBalance ?? 10000;
  authState.setBalanceSnapshot(
    Math.round((curBal + trade.profit) * 100) / 100,
    false,
    true
  );
}

export async function executeInstantTrade(payload: InstantTradePayload): Promise<TradeLogItem> {
  if (isLocalUiSandbox()) {
    const trade = buildSimulatedTrade(payload);
    recordLocalTradeIntoStores(trade);
    return trade;
  }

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
  if (isLocalUiSandbox()) {
    const simulated = trades.map((item) => {
      const t = buildSimulatedTrade(item);
      recordLocalTradeIntoStores(t);
      return t;
    });
    const wins = simulated.filter((t) => t.status === "won").length;
    const total_profit =
      Math.round(simulated.reduce((acc, t) => acc + t.profit, 0) * 100) / 100;
    return { total: simulated.length, wins, total_profit, trades: simulated };
  }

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

function startLocalSandboxBotLoop(payload: BotStartPayload, sessionId: number) {
  clearLocalBotTimer();
  let step = 0;
  let currentStake = payload.stake;
  let netPnl = 0;
  let tradesCount = 0;
  let winsCount = 0;

  localBotTimer = setInterval(() => {
    const liveStatus = useBotStore.getState().live.status;
    if (liveStatus === "paused") return;
    if (liveStatus !== "running" && liveStatus !== "analyzing" && liveStatus !== "open_trade") {
      clearLocalBotTimer();
      return;
    }

    const trade = buildSimulatedTrade({
      market: payload.market,
      contract_type: payload.contract_type,
      stake: currentStake,
      barrier: payload.barrier,
      growth_rate: payload.growth_rate,
      confirm_real: payload.confirm_real,
    });

    tradesCount += 1;
    if (trade.status === "won") {
      winsCount += 1;
      step = payload.strategy === "anti_martingale" ? Math.min(step + 1, payload.max_steps) : 0;
    } else {
      step = payload.strategy === "martingale" ? Math.min(step + 1, payload.max_steps) : 0;
    }

    netPnl = Math.round((netPnl + trade.profit) * 100) / 100;
    currentStake =
      step === 0
        ? payload.stake
        : Math.round(payload.stake * Math.pow(payload.multiplier, step) * 100) / 100;

    let nextStatus = "running";
    if (netPnl >= payload.take_profit) nextStatus = "stopped_tp";
    else if (netPnl <= -Math.abs(payload.stop_loss)) nextStatus = "stopped_sl";

    useBotStore.getState().applyBotEvent({
      session_id: sessionId,
      bot_slug: payload.bot_slug ?? "ai-auto-trader",
      market: payload.market,
      status: nextStatus,
      base_stake: payload.stake,
      current_stake: currentStake,
      step,
      take_profit: payload.take_profit,
      stop_loss: payload.stop_loss,
      net_pnl: netPnl,
      trades_count: tradesCount,
      wins_count: winsCount,
      last_trade: trade,
    });

    const authState = useAuthStore.getState();
    authState.setBalanceSnapshot(
      Math.round(((authState.activeBalance ?? 10000) + trade.profit) * 100) / 100,
      false,
      true
    );

    useConsoleStore.getState().addEntry({
      level: trade.status === "won" ? "success" : "warn",
      category: "trades",
      message: `[Sandbox] ${payload.contract_type} ${trade.status.toUpperCase()} · ${
        trade.profit >= 0 ? "+" : ""
      }${trade.profit.toFixed(2)} USD (Net ${netPnl >= 0 ? "+" : ""}${netPnl.toFixed(2)})`,
    });

    if (nextStatus !== "running") {
      clearLocalBotTimer();
    }
  }, 2200);
}

export async function startAiAutoTrader(payload: BotStartPayload): Promise<BotSessionResponse> {
  if (isLocalUiSandbox()) {
    const loginId = useAuthStore.getState().user?.active_account?.login_id ?? "VRTC9042108";
    const session: BotSessionResponse = {
      id: Date.now(),
      account_login_id: loginId,
      bot_slug: payload.bot_slug ?? "ai-auto-trader",
      mode: payload.mode ?? "server",
      market: payload.market,
      status: "running",
      stake: payload.stake,
      take_profit: payload.take_profit,
      stop_loss: payload.stop_loss,
      net_pnl: 0,
      trades_count: 0,
      wins_count: 0,
    };
    useBotStore.getState().setActiveSession(session);
    startLocalSandboxBotLoop(payload, session.id);
    return session;
  }

  const session = await apiFetch<BotSessionResponse>("/api/v1/bots/start", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  useBotStore.getState().setActiveSession(session);
  return session;
}

export async function stopAiAutoTrader(sessionId: number): Promise<BotSessionResponse> {
  if (isLocalUiSandbox()) {
    clearLocalBotTimer();
    const cur = useBotStore.getState().live;
    const session: BotSessionResponse = {
      id: sessionId,
      account_login_id: useAuthStore.getState().user?.active_account?.login_id ?? "VRTC9042108",
      bot_slug: cur.botSlug,
      mode: "server",
      market: cur.market,
      status: "stopped_manual",
      stake: cur.baseStake,
      take_profit: cur.takeProfit,
      stop_loss: cur.stopLoss,
      net_pnl: cur.netPnl,
      trades_count: cur.tradesCount,
      wins_count: cur.winsCount,
    };
    useBotStore.getState().setActiveSession(session);
    return session;
  }

  const session = await apiFetch<BotSessionResponse>(`/api/v1/bots/${sessionId}/stop`, {
    method: "POST",
  });
  useBotStore.getState().setActiveSession(session);
  return session;
}

export async function pauseBotSession(sessionId: number): Promise<BotSessionResponse> {
  if (isLocalUiSandbox()) {
    const cur = useBotStore.getState().live;
    const session: BotSessionResponse = {
      id: sessionId,
      account_login_id: useAuthStore.getState().user?.active_account?.login_id ?? "VRTC9042108",
      bot_slug: cur.botSlug,
      mode: "cloud_pilot",
      market: cur.market,
      status: "paused",
      stake: cur.baseStake,
      take_profit: cur.takeProfit,
      stop_loss: cur.stopLoss,
      net_pnl: cur.netPnl,
      trades_count: cur.tradesCount,
      wins_count: cur.winsCount,
    };
    useBotStore.getState().setActiveSession(session);
    return session;
  }

  const session = await apiFetch<BotSessionResponse>(`/api/v1/bots/${sessionId}/pause`, {
    method: "POST",
  });
  useBotStore.getState().setActiveSession(session);
  return session;
}

export async function resumeBotSession(sessionId: number): Promise<BotSessionResponse> {
  if (isLocalUiSandbox()) {
    const cur = useBotStore.getState().live;
    const session: BotSessionResponse = {
      id: sessionId,
      account_login_id: useAuthStore.getState().user?.active_account?.login_id ?? "VRTC9042108",
      bot_slug: cur.botSlug,
      mode: "cloud_pilot",
      market: cur.market,
      status: "running",
      stake: cur.baseStake,
      take_profit: cur.takeProfit,
      stop_loss: cur.stopLoss,
      net_pnl: cur.netPnl,
      trades_count: cur.tradesCount,
      wins_count: cur.winsCount,
    };
    useBotStore.getState().setActiveSession(session);
    return session;
  }

  const session = await apiFetch<BotSessionResponse>(`/api/v1/bots/${sessionId}/resume`, {
    method: "POST",
  });
  useBotStore.getState().setActiveSession(session);
  return session;
}

export async function fetchActiveBotSession(): Promise<BotSessionResponse | null> {
  if (isLocalUiSandbox()) return null;
  const session = await apiFetch<BotSessionResponse | null>("/api/v1/bots/active");
  if (session) {
    useBotStore.getState().setActiveSession(session);
  }
  return session;
}

export async function fetchTradeJournal(): Promise<TradeSummaryResponse> {
  if (isLocalUiSandbox()) {
    const state = useBotStore.getState();
    return {
      ...state.journalSummary,
      trades: state.trades,
    };
  }
  const summary = await apiFetch<TradeSummaryResponse>("/api/v1/trades?limit=40");
  useBotStore.getState().setJournal(summary);
  return summary;
}

export async function downloadTradeJournalCsv(): Promise<void> {
  if (isLocalUiSandbox()) {
    const rows = useBotStore.getState().trades;
    const header = "id,market,contract_type,buy_price,payout,profit,status,executed_at";
    const lines = rows.map(
      (r) =>
        `${r.id},${r.market},${r.contract_type},${r.buy_price},${r.payout},${r.profit},${r.status},${r.executed_at}`
    );
    const blob = new Blob([[header, ...lines].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = "trade_insight_sandbox_journal.csv";
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
    return;
  }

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
