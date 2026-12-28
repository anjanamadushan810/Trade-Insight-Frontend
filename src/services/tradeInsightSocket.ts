"use client";

import { refreshAccessToken } from "@/services/apiClient";
import { useAuthStore } from "@/stores/authStore";
import { useBotStore } from "@/stores/botStore";
import { useConsoleStore } from "@/stores/consoleStore";

const WS_BASE = process.env.NEXT_PUBLIC_WS_URL || "ws://127.0.0.1:8000";

export function buildAuthenticatedWsUrl(path: string, accessToken: string): string {
  const cleanBase = WS_BASE.replace(/\/+$/, "");
  const cleanPath = path.startsWith("/") ? path : `/${path}`;
  return `${cleanBase}${cleanPath}?access_token=${encodeURIComponent(accessToken)}`;
}

class AuthenticatedChannel {
  private ws: WebSocket | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private attempt = 0;
  private stopped = true;

  constructor(
    private readonly path: string,
    private readonly onMessage: (data: Record<string, unknown>) => void
  ) {}

  start(): void {
    if (typeof window === "undefined") return;
    this.stopped = false;
    void this.connect();
  }

  stop(): void {
    this.stopped = true;
    this.clearTimers();
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }
  }

  private clearTimers(): void {
    if (this.pingTimer) {
      clearInterval(this.pingTimer);
      this.pingTimer = null;
    }
    if (this.reconnectTimer) {
      clearTimeout(this.reconnectTimer);
      this.reconnectTimer = null;
    }
  }

  private async connect(): Promise<void> {
    if (this.stopped) return;
    this.clearTimers();

    let token = useAuthStore.getState().accessToken;
    if (!token) {
      token = await refreshAccessToken();
    }
    if (!token || this.stopped) return;

    const url = buildAuthenticatedWsUrl(this.path, token);
    const socket = new WebSocket(url);
    this.ws = socket;

    socket.onopen = () => {
      this.attempt = 0;
      this.pingTimer = setInterval(() => {
        if (socket.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({ type: "ping" }));
        }
      }, 15_000);
    };

    socket.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data as string) as Record<string, unknown>;
        if (data.type === "pong") return;
        this.onMessage(data);
      } catch {
        // ignore non-JSON frame
      }
    };

    socket.onclose = async (ev) => {
      this.clearTimers();
      if (this.stopped) return;
      if (ev.code === 4401) {
        await refreshAccessToken();
      }
      const delay = Math.min(15_000, 1000 * 2 ** Math.min(this.attempt, 4));
      this.attempt += 1;
      this.reconnectTimer = setTimeout(() => void this.connect(), delay);
    };
  }
}

class TradeInsightSocketCoordinator {
  private positionsChannel: AuthenticatedChannel | null = null;
  private consoleChannel: AuthenticatedChannel | null = null;
  private botsChannel: AuthenticatedChannel | null = null;
  private activeToken: string | null = null;

  syncWithSession(accessToken: string | null): void {
    if (!accessToken) {
      this.stopAll();
      return;
    }
    if (
      this.activeToken === accessToken &&
      this.positionsChannel &&
      this.consoleChannel &&
      this.botsChannel
    ) {
      return;
    }
    this.stopAll();
    this.activeToken = accessToken;

    this.positionsChannel = new AuthenticatedChannel("/ws/positions", (data) => {
      if (data.type === "account_snapshot") {
        useAuthStore
          .getState()
          .setBalanceSnapshot(
            Number(data.balance ?? 0),
            Boolean(data.needs_reconnect),
            Boolean(data.sandbox)
          );
      }
    });

    this.consoleChannel = new AuthenticatedChannel("/ws/console", (data) => {
      if (data.type === "console_log") {
        useConsoleStore.getState().addEntry({
          timestamp: typeof data.timestamp === "string" ? data.timestamp : undefined,
          level: (data.level as "info" | "success" | "warn" | "error") || "info",
          category: (data.category as "system" | "trades" | "signals") || "system",
          message: String(data.message || ""),
        });
      }
    });

    this.botsChannel = new AuthenticatedChannel("/ws/bots", (data) => {
      if (data.type === "bot_status") {
        useBotStore.getState().applyBotEvent(data);
      }
    });

    this.positionsChannel.start();
    this.consoleChannel.start();
    this.botsChannel.start();
  }

  stopAll(): void {
    this.activeToken = null;
    this.positionsChannel?.stop();
    this.consoleChannel?.stop();
    this.botsChannel?.stop();
    this.positionsChannel = null;
    this.consoleChannel = null;
    this.botsChannel = null;
  }
}

export const tradeInsightSockets = new TradeInsightSocketCoordinator();
