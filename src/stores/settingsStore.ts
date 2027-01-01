"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export type DefaultRecoveryStrategy = "fixed" | "martingale" | "anti_martingale";
export type TimezoneDisplay = "local" | "utc";

export interface UserSettingsData {
  // Global Risk Guardrails
  personalMaxStake: number;
  dailyLossLimit: number;
  dailyLossGuardEnabled: boolean;
  maxConcurrentBots: number;
  requireRealConfirm: boolean;

  // Default Trading Presets
  defaultMarket: string;
  defaultStake: number;
  defaultTakeProfit: number;
  defaultStopLoss: number;
  defaultStrategy: DefaultRecoveryStrategy;
  defaultMaxSteps: number;

  // Notifications & Audio
  soundOnWin: boolean;
  soundOnLoss: boolean;
  soundOnLimitStop: boolean;
  browserAlerts: boolean;
  telegramEnabled: boolean;
  telegramHandle: string;

  // Display & Workspace
  timezoneMode: TimezoneDisplay;
  compactCards: boolean;
}

export const DEFAULT_USER_SETTINGS: UserSettingsData = {
  personalMaxStake: 5000,
  dailyLossLimit: 100,
  dailyLossGuardEnabled: false,
  maxConcurrentBots: 5,
  requireRealConfirm: true,

  defaultMarket: "1HZ100V",
  defaultStake: 1.0,
  defaultTakeProfit: 10,
  defaultStopLoss: 10,
  defaultStrategy: "martingale",
  defaultMaxSteps: 5,

  soundOnWin: true,
  soundOnLoss: false,
  soundOnLimitStop: true,
  browserAlerts: false,
  telegramEnabled: false,
  telegramHandle: "",

  timezoneMode: "local",
  compactCards: false,
};

interface SettingsStoreState extends UserSettingsData {
  updateSettings: (patch: Partial<UserSettingsData>) => void;
  resetDefaults: () => void;
}

export const useSettingsStore = create<SettingsStoreState>()(
  persist(
    (set) => ({
      ...DEFAULT_USER_SETTINGS,
      updateSettings: (patch) => set((state) => ({ ...state, ...patch })),
      resetDefaults: () => set({ ...DEFAULT_USER_SETTINGS }),
    }),
    {
      name: "ti-user-settings-v1",
    }
  )
);
