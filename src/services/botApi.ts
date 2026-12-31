import { apiFetch } from "@/services/apiClient";
import { isLocalUiSandbox } from "@/services/derivOAuth";
import {
  computeMaxFeasibleSteps,
  computeNextCumulativeRecoveryStake,
  getContractProfitFactor,
  getSuggestedMultiplier,
  MAX_DERIV_STAKE,
} from "@/lib/recoveryMath";
import { useAuthStore } from "@/stores/authStore";
import { getBotDisplayName, useBotStore, type TradeLogItem } from "@/stores/botStore";
import { useConsoleStore } from "@/stores/consoleStore";

const API_BASE = process.env.NEXT_PUBLIC_API_URL || "http://127.0.0.1:8000";

const localBotTimers = new Map<string, ReturnType<typeof setInterval>>();
let localTradeSeq = Date.now();

function clearLocalBotTimer(botSlug?: string) {
  if (botSlug) {
    const existing = localBotTimers.get(botSlug);
    if (existing) {
      clearInterval(existing);
      localBotTimers.delete(botSlug);
    }
    return;
  }
  for (const timer of localBotTimers.values()) {
    clearInterval(timer);
  }
  localBotTimers.clear();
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
  accu_target_profit?: number;
  accu_target_ticks?: number;
  confirm_real: boolean;
  bot_slug?: string;
  sim_win_prob?: number;
  sim_payout_factor?: number;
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

function buildSimulatedTrade(
  payload: InstantTradePayload,
  sessionId: number | null = null
): TradeLogItem {
  const digit = Math.floor(Math.random() * 10);
  const barrier = payload.barrier !== undefined ? Number(payload.barrier) : 4;
  let won = false;

  switch (payload.contract_type) {
    case "DIGITDIFF":
      won = digit !== barrier;
      break;
    case "DIGITMATCH":
      won = digit === barrier;
      break;
    case "DIGITOVER":
      won = digit > barrier;
      break;
    case "DIGITUNDER":
      won = digit < barrier;
      break;
    case "DIGITEVEN":
      won = digit % 2 === 0;
      break;
    case "DIGITODD":
      won = digit % 2 === 1;
      break;
    case "ACCU":
      won = Math.random() < (payload.sim_win_prob ?? 0.72);
      break;
    default:
      won = Math.random() < (payload.sim_win_prob ?? 0.54);
      break;
  }

  const payoutFactor =
    payload.sim_payout_factor ??
    getContractProfitFactor(payload.contract_type, barrier, payload.growth_rate);

  const stake = Number(payload.stake) || 1;
  const profit = Math.round((won ? stake * payoutFactor : -stake) * 100) / 100;
  const payout = won ? Math.round((stake + profit) * 100) / 100 : 0;

  localTradeSeq += 1;
  return {
    id: localTradeSeq,
    session_id: sessionId,
    bot_slug: payload.bot_slug ?? null,
    bot_name: payload.bot_slug ? getBotDisplayName(payload.bot_slug) : null,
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
    trades: [trade, ...botState.trades.filter((t) => t.id !== trade.id)].slice(0, 80),
  });

  const authState = useAuthStore.getState();
  const accountId = authState.user?.active_account?.login_id ?? "VRTC9042108";
  botState.recordBotTrades([trade], accountId);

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

  const {
    sim_win_prob: _omitWinProb,
    sim_payout_factor: _omitPayout,
    ...apiPayload
  } = payload;
  const rawTrade = await apiFetch<TradeLogItem>("/api/v1/trades/execute", {
    method: "POST",
    body: JSON.stringify(apiPayload),
  });
  const trade: TradeLogItem = {
    ...rawTrade,
    bot_slug: rawTrade.bot_slug ?? payload.bot_slug ?? null,
    bot_name: rawTrade.bot_name ?? (payload.bot_slug ? getBotDisplayName(payload.bot_slug) : null),
  };
  const state = useBotStore.getState();
  const nextTotal = state.journalSummary.total_trades + 1;
  const nextWins = state.journalSummary.wins + (trade.status === "won" ? 1 : 0);
  const nextLosses = state.journalSummary.losses + (trade.status === "lost" ? 1 : 0);
  const nextPnl = Math.round((state.journalSummary.net_pnl + trade.profit) * 100) / 100;
  const botState = useBotStore.getState();
  const accountId = useAuthStore.getState().user?.active_account?.login_id ?? "VRTC9042108";
  botState.recordBotTrades([trade], accountId);
  botState.setJournal({
    total_trades: nextTotal,
    wins: nextWins,
    losses: nextLosses,
    win_rate: nextTotal > 0 ? Math.round((nextWins / nextTotal) * 1000) / 10 : 0,
    net_pnl: nextPnl,
    trades: [trade, ...state.trades.filter((t) => t.id !== trade.id)].slice(0, 80),
  });
  return trade;
}

export async function executeBatchTrades(
  trades: InstantTradePayload[],
  confirmReal: boolean,
  botSlug?: string
): Promise<BatchTradeResponse> {
  if (isLocalUiSandbox()) {
    const simulated = trades.map((item) => {
      const slug = item.bot_slug ?? botSlug;
      const t = buildSimulatedTrade({ ...item, bot_slug: slug });
      recordLocalTradeIntoStores(t);
      return t;
    });
    const wins = simulated.filter((t) => t.status === "won").length;
    const total_profit =
      Math.round(simulated.reduce((acc, t) => acc + t.profit, 0) * 100) / 100;
    return { total: simulated.length, wins, total_profit, trades: simulated };
  }

  const sanitizedTrades = trades.map(
    ({
      sim_win_prob: _omitWinProb,
      sim_payout_factor: _omitPayout,
      ...rest
    }) => ({
      ...rest,
      bot_slug: rest.bot_slug ?? botSlug,
    })
  );
  const res = await apiFetch<BatchTradeResponse>("/api/v1/trades/execute-batch", {
    method: "POST",
    body: JSON.stringify({
      bot_slug: botSlug,
      trades: sanitizedTrades,
      confirm_real: confirmReal,
    }),
  });
  const attributedTrades = res.trades.map((t, idx) => {
    const slug = t.bot_slug ?? trades[idx]?.bot_slug ?? botSlug ?? null;
    return {
      ...t,
      bot_slug: slug,
      bot_name: t.bot_name ?? (slug ? getBotDisplayName(slug) : null),
    };
  });
  const state = useBotStore.getState();
  const nextTotal = state.journalSummary.total_trades + res.total;
  const nextWins = state.journalSummary.wins + res.wins;
  const nextLosses = state.journalSummary.losses + (res.total - res.wins);
  const nextPnl = Math.round((state.journalSummary.net_pnl + res.total_profit) * 100) / 100;
  const botState = useBotStore.getState();
  const accountId = useAuthStore.getState().user?.active_account?.login_id ?? "VRTC9042108";
  botState.recordBotTrades(attributedTrades, accountId);
  botState.setJournal({
    total_trades: nextTotal,
    wins: nextWins,
    losses: nextLosses,
    win_rate: nextTotal > 0 ? Math.round((nextWins / nextTotal) * 1000) / 10 : 0,
    net_pnl: nextPnl,
    trades: [...attributedTrades, ...state.trades].slice(0, 80),
  });
  return { ...res, trades: attributedTrades };
}

function startLocalSandboxBotLoop(
  payload: BotStartPayload,
  sessionId: number,
  botSlug: string
) {
  clearLocalBotTimer(botSlug);
  let step = 0;
  let cumLoss = 0;
  let currentStake = payload.stake;
  let netPnl = 0;
  let tradesCount = 0;
  let winsCount = 0;

  const profitFactor = getContractProfitFactor(
    payload.contract_type,
    payload.barrier,
    payload.growth_rate
  );
  const suggestedMult = getSuggestedMultiplier(profitFactor);
  const useExactCumulative = payload.multiplier >= suggestedMult - 0.05;
  const maxFeasibleForMartingale =
    payload.strategy === "martingale"
      ? computeMaxFeasibleSteps(
          payload.stake,
          payload.multiplier,
          profitFactor,
          useExactCumulative,
          MAX_DERIV_STAKE
        ).maxFeasibleSteps
      : payload.max_steps;
  const effectiveMaxSteps =
    payload.strategy === "martingale"
      ? Math.min(payload.max_steps, maxFeasibleForMartingale)
      : payload.max_steps;

  const timer = setInterval(() => {
    const botState = useBotStore.getState().sessionsByBot[botSlug];
    const liveStatus = botState?.status ?? "idle";
    if (liveStatus === "paused") return;
    if (liveStatus !== "running" && liveStatus !== "analyzing" && liveStatus !== "open_trade") {
      clearLocalBotTimer(botSlug);
      return;
    }

    const trade = buildSimulatedTrade(
      {
        market: payload.market,
        contract_type: payload.contract_type,
        stake: currentStake,
        barrier: payload.barrier,
        growth_rate: payload.growth_rate,
        sim_payout_factor: profitFactor,
        confirm_real: payload.confirm_real,
        bot_slug: botSlug,
      },
      sessionId
    );

    tradesCount += 1;
    let maxStepResetTriggered = false;
    if (trade.status === "won") {
      winsCount += 1;
      cumLoss = 0;
      if (payload.strategy === "anti_martingale") {
        const nextAntiStep = step + 1;
        if (nextAntiStep > effectiveMaxSteps) {
          step = 0;
          maxStepResetTriggered = true;
        } else {
          step = nextAntiStep;
        }
      } else {
        step = 0;
      }
    } else {
      cumLoss = Math.round((cumLoss + currentStake) * 100) / 100;
      if (payload.strategy === "martingale") {
        const nextMartStep = step + 1;
        if (nextMartStep > effectiveMaxSteps) {
          step = 0;
          cumLoss = 0;
          maxStepResetTriggered = true;
        } else {
          step = nextMartStep;
        }
      } else {
        step = 0;
      }
    }

    netPnl = Math.round((netPnl + trade.profit) * 100) / 100;
    if (step === 0) {
      currentStake = payload.stake;
    } else if (payload.strategy === "martingale" && useExactCumulative) {
      currentStake = computeNextCumulativeRecoveryStake(payload.stake, cumLoss, profitFactor);
    } else {
      currentStake = Math.min(
        MAX_DERIV_STAKE,
        Math.round(payload.stake * Math.pow(payload.multiplier, step) * 100) / 100
      );
    }

    let nextStatus = "running";
    if (netPnl >= payload.take_profit) nextStatus = "stopped_tp";
    else if (netPnl <= -Math.abs(payload.stop_loss)) nextStatus = "stopped_sl";

    useBotStore.getState().applyBotEvent({
      session_id: sessionId,
      bot_slug: botSlug,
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
      message: `[${getBotDisplayName(botSlug)
        }] ${payload.contract_type} ${payload.market} -> ${trade.status.toUpperCase()} (${trade.profit >= 0 ? "+" : ""}${trade.profit.toFixed(2)} USD, Net ${netPnl >= 0 ? "+" : ""}${netPnl.toFixed(2)})${
        maxStepResetTriggered
          ? ` · Max Steps (${effectiveMaxSteps}) reached, reset to $${payload.stake.toFixed(2)}`
          : ""
      }`,
    });

    if (nextStatus !== "running") {
      clearLocalBotTimer(botSlug);
    }
  }, 2200);

  localBotTimers.set(botSlug, timer);
}

export async function startAiAutoTrader(payload: BotStartPayload): Promise<BotSessionResponse> {
  if (isLocalUiSandbox()) {
    const loginId = useAuthStore.getState().user?.active_account?.login_id ?? "VRTC9042108";
    const botSlug = payload.bot_slug ?? "ai-auto-trader";
    const session: BotSessionResponse = {
      id: Date.now() + Math.floor(Math.random() * 1000),
      account_login_id: loginId,
      bot_slug: botSlug,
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
    startLocalSandboxBotLoop(payload, session.id, botSlug);
    return session;
  }

  const sanitizedPayload: BotStartPayload = {
    ...payload,
    multiplier: Math.min(50, Math.max(1.0, payload.multiplier)),
    max_steps: Math.min(100, Math.max(1, Math.round(payload.max_steps))),
  };

  const session = await apiFetch<BotSessionResponse>("/api/v1/bots/start", {
    method: "POST",
    body: JSON.stringify(sanitizedPayload),
  });
  useBotStore.getState().setActiveSession(session);
  return session;
}

function findSandboxBot(sessionId: number, botSlug?: string) {
  const map = useBotStore.getState().sessionsByBot;
  if (botSlug && map[botSlug]) return map[botSlug];
  return Object.values(map).find((b) => b.sessionId === sessionId) ?? useBotStore.getState().live;
}

export async function stopAiAutoTrader(
  sessionId: number,
  botSlug?: string
): Promise<BotSessionResponse> {
  if (isLocalUiSandbox()) {
    const cur = findSandboxBot(sessionId, botSlug);
    const targetSlug = botSlug ?? cur.botSlug;
    clearLocalBotTimer(targetSlug);
    const session: BotSessionResponse = {
      id: sessionId,
      account_login_id: useAuthStore.getState().user?.active_account?.login_id ?? "VRTC9042108",
      bot_slug: targetSlug,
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

export async function pauseBotSession(
  sessionId: number,
  botSlug?: string
): Promise<BotSessionResponse> {
  if (isLocalUiSandbox()) {
    const cur = findSandboxBot(sessionId, botSlug);
    const targetSlug = botSlug ?? cur.botSlug;
    const session: BotSessionResponse = {
      id: sessionId,
      account_login_id: useAuthStore.getState().user?.active_account?.login_id ?? "VRTC9042108",
      bot_slug: targetSlug,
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

export async function resumeBotSession(
  sessionId: number,
  botSlug?: string
): Promise<BotSessionResponse> {
  if (isLocalUiSandbox()) {
    const cur = findSandboxBot(sessionId, botSlug);
    const targetSlug = botSlug ?? cur.botSlug;
    const session: BotSessionResponse = {
      id: sessionId,
      account_login_id: useAuthStore.getState().user?.active_account?.login_id ?? "VRTC9042108",
      bot_slug: targetSlug,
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

export async function fetchAllActiveBotSessions(): Promise<BotSessionResponse[]> {
  if (isLocalUiSandbox()) return [];
  const sessions = await apiFetch<BotSessionResponse[]>("/api/v1/bots/active-all");
  for (const session of sessions) {
    useBotStore.getState().setActiveSession(session);
  }
  return sessions;
}

export async function fetchActiveBotSession(): Promise<BotSessionResponse | null> {
  if (isLocalUiSandbox()) return null;
  const sessions = await fetchAllActiveBotSessions();
  return sessions[0] ?? null;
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

export async function downloadTradeJournalCsv(
  rowsOverride?: TradeLogItem[],
  filenameTag?: string
): Promise<void> {
  if (isLocalUiSandbox() || rowsOverride) {
    const rows = rowsOverride ?? useBotStore.getState().trades;
    const header =
      "id,bot_name,market,contract_type,buy_price,payout,profit,status,executed_at";
    const lines = rows.map(
      (r) =>
        `${r.id},"${r.bot_name || getBotDisplayName(r.bot_slug)}",${r.market},${r.contract_type},${r.buy_price},${r.payout},${r.profit},${r.status},${r.executed_at}`
    );
    const blob = new Blob([[header, ...lines].join("\n")], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filenameTag
      ? `trade_insight_${filenameTag}_journal.csv`
      : "trade_insight_sandbox_journal.csv";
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
