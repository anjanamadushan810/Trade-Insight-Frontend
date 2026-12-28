"use client";

import { create } from "zustand";
import { persist } from "zustand/middleware";

export interface DerivAccount {
  login_id: string;
  account_type: "demo" | "real" | string;
  currency: string;
  is_active: boolean;
  needs_reconnect: boolean;
  token_expires_at?: string | null;
}

export interface UserProfile {
  id: number;
  deriv_user_id: string;
  email?: string | null;
  display_name?: string | null;
  role: string;
  active_account?: DerivAccount | null;
  accounts: DerivAccount[];
  needs_reconnect: boolean;
}

interface AuthState {
  accessToken: string | null;
  refreshToken: string | null;
  user: UserProfile | null;
  activeBalance: number | null;
  isSandbox: boolean;
  setSession: (accessToken: string, refreshToken: string, user: UserProfile) => void;
  setUser: (user: UserProfile) => void;
  setBalanceSnapshot: (balance: number, needsReconnect: boolean, sandbox: boolean) => void;
  clearSession: () => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set) => ({
      accessToken: null,
      refreshToken: null,
      user: null,
      activeBalance: null,
      isSandbox: false,
      setSession: (accessToken, refreshToken, user) =>
        set({ accessToken, refreshToken, user }),
      setUser: (user) => set({ user }),
      setBalanceSnapshot: (activeBalance, needsReconnect, isSandbox) =>
        set((state) => ({
          activeBalance,
          isSandbox,
          user: state.user
            ? { ...state.user, needs_reconnect: needsReconnect }
            : null,
        })),
      clearSession: () =>
        set({
          accessToken: null,
          refreshToken: null,
          user: null,
          activeBalance: null,
          isSandbox: false,
        }),
    }),
    {
      name: "trade-insight-session",
      partialize: (s) => ({
        accessToken: s.accessToken,
        refreshToken: s.refreshToken,
        user: s.user,
      }),
    }
  )
);
