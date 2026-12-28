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

interface BotStoreState {
  live: BotLiveStatus;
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
  resetBot: () => void;
}

const INITIAL_LIVE: BotLiveStatus = {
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

export const useBotStore = create<BotStoreState>((set) => ({
  live: INITIAL_LIVE,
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

      const tradesCount = Number(ev.trades_count ?? state.live.tradesCount);
      const winsCount = Number(ev.wins_count ?? state.live.winsCount);
      const netPnl = Number(ev.net_pnl ?? state.live.netPnl);

      return {
        live: {
          sessionId: Number(ev.session_id ?? state.live.sessionId),
          botSlug: String(ev.bot_slug ?? state.live.botSlug),
          market: String(ev.market ?? state.live.market),
          status: (ev.status as BotPhaseStatus) || state.live.status,
          baseStake: Number(ev.base_stake ?? state.live.baseStake),
          currentStake: Number(ev.current_stake ?? state.live.currentStake),
          step: Number(ev.step ?? state.live.step),
          takeProfit: Number(ev.take_profit ?? state.live.takeProfit),
          stopLoss: Number(ev.stop_loss ?? state.live.stopLoss),
          netPnl,
          tradesCount,
          winsCount,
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
    set((state) => ({
      live: {
        ...state.live,
        sessionId: session.id,
        botSlug: session.bot_slug,
        market: session.market,
        status: session.status as BotPhaseStatus,
        baseStake: session.stake,
        currentStake: session.stake,
        takeProfit: session.take_profit,
        stopLoss: session.stop_loss,
        netPnl: session.net_pnl,
        tradesCount: session.trades_count,
        winsCount: session.wins_count,
      },
    })),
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
  resetBot: () => set({ live: INITIAL_LIVE }),
}));
