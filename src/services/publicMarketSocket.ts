"use client";

import { useTickStore } from "@/stores/tickStore";

// Public Deriv options WebSocket (confirmed live, zero-auth market data)
const DERIV_PUBLIC_WS_URL =
  process.env.NEXT_PUBLIC_DERIV_WS_URL ||
  "wss://api.derivws.com/trading/v1/options/ws/public?l=en&brand=deriv";

class PublicMarketSocket {
  private ws: WebSocket | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private forgetFallbackTimer: ReturnType<typeof setTimeout> | null = null;
  private historyRetryTimer: ReturnType<typeof setTimeout> | null = null;
  private historyRetryCount = 0;
  private awaitingForget = false;
  private attempt = 0;
  private stopped = false;
  private activeSymbol = "1HZ100V";
  private extraSymbols: Set<string> = new Set();

  start(symbol?: string): void {
    if (symbol) this.activeSymbol = symbol;
    this.stopped = false;
    this.connect();
  }

  subscribeMultiMarkets(symbols: string[]): void {
    for (const s of symbols) {
      const alreadyTracked = this.extraSymbols.has(s);
      if (!alreadyTracked) {
        this.extraSymbols.add(s);
      }
      if (
        !alreadyTracked &&
        !this.awaitingForget &&
        s !== this.activeSymbol &&
        this.ws?.readyState === WebSocket.OPEN
      ) {
        this.ws.send(JSON.stringify({ ticks: s, subscribe: 1 }));
      }
    }
  }

  changeSymbol(symbol: string): void {
    if (this.activeSymbol === symbol && this.ws?.readyState === WebSocket.OPEN) {
      return;
    }
    this.activeSymbol = symbol;
    this.historyRetryCount = 0;
    if (this.historyRetryTimer) {
      clearTimeout(this.historyRetryTimer);
      this.historyRetryTimer = null;
    }
    useTickStore.getState().setSymbol(symbol);

    if (this.ws?.readyState === WebSocket.OPEN) {
      // Wait for Deriv forget_all acknowledgment before calling ticks_history to prevent InternalServerError
      if (!this.awaitingForget) {
        this.awaitingForget = true;
        this.ws.send(JSON.stringify({ forget_all: "ticks" }));
      }
      if (this.forgetFallbackTimer) clearTimeout(this.forgetFallbackTimer);
      this.forgetFallbackTimer = setTimeout(() => {
        if (this.awaitingForget) {
          this.flushPendingSubscriptions();
        }
      }, 650);
    } else {
      this.connect();
    }
  }

  stop(): void {
    this.stopped = true;
    this.clearTimers();
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }
    useTickStore.getState().setWsStatus("offline");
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
    if (this.forgetFallbackTimer) {
      clearTimeout(this.forgetFallbackTimer);
      this.forgetFallbackTimer = null;
    }
    if (this.historyRetryTimer) {
      clearTimeout(this.historyRetryTimer);
      this.historyRetryTimer = null;
    }
    this.awaitingForget = false;
  }

  private flushPendingSubscriptions(): void {
    this.awaitingForget = false;
    if (this.forgetFallbackTimer) {
      clearTimeout(this.forgetFallbackTimer);
      this.forgetFallbackTimer = null;
    }
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.subscribeTicks(this.activeSymbol);
    for (const extra of this.extraSymbols) {
      if (extra !== this.activeSymbol) {
        this.ws.send(JSON.stringify({ ticks: extra, subscribe: 1 }));
      }
    }
  }

  private connect(): void {
    if (typeof window === "undefined" || this.stopped) return;
    this.clearTimers();
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }

    useTickStore.getState().setWsStatus(this.attempt > 0 ? "reconnecting" : "connecting");

    const socket = new WebSocket(DERIV_PUBLIC_WS_URL);
    this.ws = socket;

    socket.onopen = () => {
      this.attempt = 0;
      this.historyRetryCount = 0;
      useTickStore.getState().setWsStatus("live");
      this.subscribeTicks(this.activeSymbol);
      for (const extra of this.extraSymbols) {
        if (extra !== this.activeSymbol) {
          socket.send(JSON.stringify({ ticks: extra, subscribe: 1 }));
        }
      }

      this.pingTimer = setInterval(() => {
        if (socket.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({ ping: 1 }));
        }
      }, 30_000);
    };

    socket.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data as string);

        if (msg.msg_type === "forget_all") {
          if (this.awaitingForget) {
            this.flushPendingSubscriptions();
          }
          return;
        }

        if (msg.error) {
          const failedSym = msg.echo_req?.ticks_history;
          if (failedSym && failedSym === this.activeSymbol && this.historyRetryCount < 3) {
            this.historyRetryCount += 1;
            if (this.historyRetryTimer) clearTimeout(this.historyRetryTimer);
            this.historyRetryTimer = setTimeout(() => {
              this.subscribeTicks(this.activeSymbol);
            }, 450);
          }
          return;
        }

        if (msg.msg_type === "history" && msg.history?.prices) {
          this.historyRetryCount = 0;
          const sym = msg.echo_req?.ticks_history || this.activeSymbol;
          const pipSize = Number(msg.pip_size ?? 2);
          const prices = (msg.history.prices as Array<number | string>).map(Number);
          useTickStore.getState().seedHistory(sym, prices, pipSize);
        } else if (msg.msg_type === "tick" && msg.tick) {
          const sym = msg.tick.symbol as string;
          const quote = Number(msg.tick.quote);
          const pipSize = Number(msg.tick.pip_size ?? 2);
          useTickStore.getState().pushTick(sym, quote, pipSize);
        }
      } catch {
        // ignore malformed market message
      }
    };

    socket.onerror = () => {
      // handled in onclose
    };

    socket.onclose = () => {
      this.clearTimers();
      if (this.stopped) return;
      useTickStore.getState().setWsStatus("reconnecting");
      const delay = Math.min(15_000, 1000 * 2 ** Math.min(this.attempt, 4));
      this.attempt += 1;
      this.reconnectTimer = setTimeout(() => this.connect(), delay);
    };
  }

  private subscribeTicks(symbol: string): void {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) return;
    this.ws.send(
      JSON.stringify({
        ticks_history: symbol,
        adjust_start_time: 1,
        count: 1000,
        end: "latest",
        style: "ticks",
        subscribe: 1,
      })
    );
  }
}

export const publicMarketSocket = new PublicMarketSocket();
