"use client";

import { create } from "zustand";

export interface ConsoleEntry {
  id: string;
  timestamp: string;
  level: "info" | "success" | "warn" | "error";
  category: "system" | "trades" | "signals";
  message: string;
}

interface ConsoleState {
  entries: ConsoleEntry[];
  addEntry: (entry: Omit<ConsoleEntry, "id" | "timestamp"> & { timestamp?: string }) => void;
  clearEntries: () => void;
}

function formatTime(iso?: string): string {
  const date = iso ? new Date(iso) : new Date();
  return date.toLocaleTimeString([], {
    hour12: false,
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
  });
}

// Static initial timestamps prevent SSR/Client React hydration mismatches.
export const useConsoleStore = create<ConsoleState>((set) => ({
  entries: [
    {
      id: "init-1",
      timestamp: "READY",
      level: "success",
      category: "system",
      message: "Trade Insight Terminal initialized — live market stream active.",
    },
    {
      id: "init-2",
      timestamp: "AUTH",
      level: "info",
      category: "system",
      message: "Connect your Deriv account to activate Demo or Real automated trading.",
    },
  ],
  addEntry: (entry) =>
    set((state) => ({
      entries: [
        {
          id: `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
          timestamp: formatTime(entry.timestamp),
          level: entry.level,
          category: entry.category,
          message: entry.message,
        },
        ...state.entries,
      ].slice(0, 150),
    })),
  clearEntries: () => set({ entries: [] }),
}));
