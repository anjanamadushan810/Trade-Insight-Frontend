"use client";

import { create } from "zustand";

export const SUPPORTED_MARKETS = [
  { symbol: "1HZ100V", label: "Volatility 100 (1s)" },
  { symbol: "1HZ75V", label: "Volatility 75 (1s)" },
  { symbol: "R_100", label: "Volatility 100" },
  { symbol: "R_50", label: "Volatility 50" },
] as const;

export type PublicWsStatus = "connecting" | "live" | "reconnecting" | "offline";

interface TickState {
  symbol: string;
  spot: number | null;
  pipSize: number;
  lastDigit: number | null;
  digitsHistory: number[];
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
  wsStatus: "connecting",
  setSymbol: (symbol) =>
    set({
      symbol,
      spot: null,
      lastDigit: null,
      digitsHistory: [],
    }),
  setWsStatus: (wsStatus) => set({ wsStatus }),
  seedHistory: (symbol, quotes, pipSize) => {
    if (get().symbol !== symbol || quotes.length === 0) return;
    const digits = quotes.slice(-200).map((q) => extractLastDigit(q, pipSize));
    const latestQuote = quotes[quotes.length - 1];
    set({
      spot: latestQuote,
      pipSize,
      lastDigit: digits[digits.length - 1] ?? null,
      digitsHistory: digits,
    });
  },
  pushTick: (symbol, quote, pipSize) => {
    if (get().symbol !== symbol) return;
    const digit = extractLastDigit(quote, pipSize);
    set((state) => ({
      spot: quote,
      pipSize,
      lastDigit: digit,
      digitsHistory: [...state.digitsHistory.slice(-199), digit],
    }));
  },
}));
