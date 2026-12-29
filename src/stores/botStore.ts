"use client";

import { create } from "zustand";

export type BotPhaseStatus =
  | "idle"
  | "running"
  | "analyzing"
  | "open_trade"
  | "paused"
  | "stopped_tp"
  | "stopped_sl"
  | "stopped_manual"
  | "error";

export interface TradeLogItem {
  id: number;
  session_id?: number | null;
  deriv_contract_id?: string | null;
  market: string;
  contract_type: string;
  buy_price: number;
  payout: number;
  profit: number;
  status: "open" | "won" | "lost" | string;
  executed_at: string;
}

export interface BotLiveStatus {
  sessionId: number | null;
  botSlug: string;
  market: string;
  status: BotPhaseStatus;
  baseStake: number;
  currentStake: number;
  step: number;
  takeProfit: number;
  stopLoss: number;
  netPnl: number;
  tradesCount: number;
  winsCount: number;
}

export const IDLE_BOT_LIVE: BotLiveStatus = {
  sessionId: null,
  botSlug: "ai-auto-trader",
  market: "1HZ100V",
  status: "idle",
  baseStake: 1,
  currentStake: 1,
  step: 0,
  takeProfit: 10,
  stopLoss: 10,
  netPnl: 0,
  tradesCount: 0,
  winsCount: 0,
};

export function createIdleBotLive(botSlug: string): BotLiveStatus {
  return {
    ...IDLE_BOT_LIVE,
    botSlug,
  };
}

interface BotStoreState {
  live: BotLiveStatus;
  sessionsByBot: Record<string, BotLiveStatus>;
  trades: TradeLogItem[];
  journalSummary: {
    total_trades: number;
    wins: number;
    losses: number;
    win_rate: number;
    net_pnl: number;
  };
  applyBotEvent: (event: Record<string, unknown>) => void;
  setActiveSession: (session: {
    id: number;
    bot_slug: string;
    market: string;
    status: string;
    stake: number;
    take_profit: number;
    stop_loss: number;
    net_pnl: number;
    trades_count: number;
    wins_count: number;
  }) => void;
  setJournal: (data: {
    total_trades: number;
    wins: number;
    losses: number;
    win_rate: number;
    net_pnl: number;
    trades: TradeLogItem[];
  }) => void;
  resetBot: (botSlug?: string) => void;
}

export const useBotStore = create<BotStoreState>((set) => ({
  live: IDLE_BOT_LIVE,
  sessionsByBot: {},
  trades: [],
  journalSummary: {
    total_trades: 0,
    wins: 0,
    losses: 0,
    win_rate: 0,
    net_pnl: 0,
  },
  applyBotEvent: (ev) =>
    set((state) => {
      const lastTrade = ev.last_trade as TradeLogItem | null | undefined;
      const nextTrades = lastTrade
        ? [lastTrade, ...state.trades.filter((t) => t.id !== lastTrade.id)].slice(0, 50)
        : state.trades;

      const slug = String(ev.bot_slug ?? state.live.botSlug ?? "ai-auto-trader");
      const prevBot = state.sessionsByBot[slug] ?? createIdleBotLive(slug);

      const updatedBot: BotLiveStatus = {
        sessionId: Number(ev.session_id ?? prevBot.sessionId),
        botSlug: slug,
        market: String(ev.market ?? prevBot.market),
        status: (ev.status as BotPhaseStatus) || prevBot.status,
        baseStake: Number(ev.base_stake ?? prevBot.baseStake),
        currentStake: Number(ev.current_stake ?? prevBot.currentStake),
        step: Number(ev.step ?? prevBot.step),
        takeProfit: Number(ev.take_profit ?? prevBot.takeProfit),
        stopLoss: Number(ev.stop_loss ?? prevBot.stopLoss),
        netPnl: Number(ev.net_pnl ?? prevBot.netPnl),
        tradesCount: Number(ev.trades_count ?? prevBot.tradesCount),
        winsCount: Number(ev.wins_count ?? prevBot.winsCount),
      };

      return {
        live: updatedBot,
        sessionsByBot: {
          ...state.sessionsByBot,
          [slug]: updatedBot,
        },
        trades: nextTrades,
        journalSummary: lastTrade
          ? {
              total_trades: state.journalSummary.total_trades + 1,
              wins: state.journalSummary.wins + (lastTrade.status === "won" ? 1 : 0),
              losses: state.journalSummary.losses + (lastTrade.status === "lost" ? 1 : 0),
              win_rate:
                state.journalSummary.total_trades + 1 > 0
                  ? Math.round(
                      ((state.journalSummary.wins + (lastTrade.status === "won" ? 1 : 0)) /
                        (state.journalSummary.total_trades + 1)) *
                        1000
                    ) / 10
                  : 0,
              net_pnl: Math.round((state.journalSummary.net_pnl + lastTrade.profit) * 100) / 100,
            }
          : state.journalSummary,
      };
    }),
  setActiveSession: (session) =>
    set((state) => {
      const slug = session.bot_slug || "ai-auto-trader";
      const prevBot = state.sessionsByBot[slug] ?? createIdleBotLive(slug);
      const updatedBot: BotLiveStatus = {
        ...prevBot,
        sessionId: session.id,
        botSlug: slug,
        market: session.market,
        status: session.status as BotPhaseStatus,
        baseStake: session.stake,
        currentStake: session.stake,
        takeProfit: session.take_profit,
        stopLoss: session.stop_loss,
        netPnl: session.net_pnl,
        tradesCount: session.trades_count,
        winsCount: session.wins_count,
      };
      return {
        live: updatedBot,
        sessionsByBot: {
          ...state.sessionsByBot,
          [slug]: updatedBot,
        },
      };
    }),
  setJournal: (data) =>
    set({
      trades: data.trades,
      journalSummary: {
        total_trades: data.total_trades,
        wins: data.wins,
        losses: data.losses,
        win_rate: data.win_rate,
        net_pnl: data.net_pnl,
      },
    }),
  resetBot: (botSlug) =>
    set((state) => {
      if (!botSlug) {
        return { live: IDLE_BOT_LIVE, sessionsByBot: {} };
      }
      const nextMap = { ...state.sessionsByBot };
      delete nextMap[botSlug];
      return {
        sessionsByBot: nextMap,
        live: state.live.botSlug === botSlug ? IDLE_BOT_LIVE : state.live,
      };
    }),
}));
