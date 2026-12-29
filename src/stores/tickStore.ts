"use client";

import { create } from "zustand";

export const SUPPORTED_MARKETS = [
  { symbol: "1HZ100V", label: "Volatility 100 (1s)" },
  { symbol: "1HZ75V", label: "Volatility 75 (1s)" },
  { symbol: "1HZ50V", label: "Volatility 50 (1s)" },
  { symbol: "1HZ25V", label: "Volatility 25 (1s)" },
  { symbol: "1HZ10V", label: "Volatility 10 (1s)" },
  { symbol: "R_100", label: "Volatility 100" },
  { symbol: "R_75", label: "Volatility 75" },
  { symbol: "R_50", label: "Volatility 50" },
  { symbol: "R_25", label: "Volatility 25" },
  { symbol: "R_10", label: "Volatility 10" },
] as const;

export type PublicWsStatus = "connecting" | "live" | "reconnecting" | "offline";

export interface TickPoint {
  quote: number;
  digit: number;
  ts: number;
}

export interface MarketSnapshot {
  spot: number;
  digit: number;
  pipSize: number;
  digits: number[];
}

interface TickState {
  symbol: string;
  spot: number | null;
  pipSize: number;
  lastDigit: number | null;
  digitsHistory: number[];
  ticksHistory: TickPoint[];
  marketSnapshots: Record<string, MarketSnapshot>;
  wsStatus: PublicWsStatus;
  setSymbol: (symbol: string) => void;
  setWsStatus: (status: PublicWsStatus) => void;
  seedHistory: (symbol: string, quotes: number[], pipSize: number) => void;
  pushTick: (symbol: string, quote: number, pipSize: number) => void;
}

export function extractLastDigit(quote: number, pipSize: number): number {
  const fixed = quote.toFixed(Math.max(0, pipSize));
  const ch = fixed.charAt(fixed.length - 1);
  const parsed = Number(ch);
  return Number.isNaN(parsed) ? 0 : parsed;
}

export const useTickStore = create<TickState>((set, get) => ({
  symbol: "1HZ100V",
  spot: null,
  pipSize: 2,
  lastDigit: null,
  digitsHistory: [],
  ticksHistory: [],
  marketSnapshots: {},
  wsStatus: "connecting",
  setSymbol: (symbol) =>
    set({
      symbol,
      spot: null,
      lastDigit: null,
      digitsHistory: [],
      ticksHistory: [],
    }),
  setWsStatus: (wsStatus) => set({ wsStatus }),
  seedHistory: (symbol, quotes, pipSize) => {
    if (get().symbol !== symbol || quotes.length === 0) return;
    const sliced = quotes.slice(-1000);
    const now = Date.now();
    const ticks: TickPoint[] = sliced.map((q, idx) => ({
      quote: q,
      digit: extractLastDigit(q, pipSize),
      ts: now - (sliced.length - idx) * 1000,
    }));
    const digits = ticks.map((t) => t.digit);
    const latestQuote = sliced[sliced.length - 1];
    const latestDigit = digits[digits.length - 1] ?? 0;
    set((state) => ({
      spot: latestQuote,
      pipSize,
      lastDigit: digits[digits.length - 1] ?? null,
      digitsHistory: digits,
      ticksHistory: ticks,
      marketSnapshots: {
        ...state.marketSnapshots,
        [symbol]: {
          spot: latestQuote,
          digit: latestDigit,
          pipSize,
          digits: digits.slice(-50),
        },
      },
    }));
  },
  pushTick: (symbol, quote, pipSize) => {
    const digit = extractLastDigit(quote, pipSize);
    const point: TickPoint = { quote, digit, ts: Date.now() };
    set((state) => {
      const prevSnap = state.marketSnapshots[symbol];
      const nextSnapshots = {
        ...state.marketSnapshots,
        [symbol]: {
          spot: quote,
          digit,
          pipSize,
          digits: [...(prevSnap?.digits ?? []).slice(-49), digit],
        },
      };

      if (state.symbol !== symbol) {
        return { marketSnapshots: nextSnapshots };
      }

      return {
        spot: quote,
        pipSize,
        lastDigit: digit,
        digitsHistory: [...state.digitsHistory.slice(-999), digit],
        ticksHistory: [...state.ticksHistory.slice(-999), point],
        marketSnapshots: nextSnapshots,
      };
    });
  },
}));
