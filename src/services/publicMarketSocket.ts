"use client";

import { useTickStore } from "@/stores/tickStore";

const DERIV_V3_BASE =
  process.env.NEXT_PUBLIC_DERIV_V3_URL || "wss://ws.derivws.com/websockets/v3";
const DERIV_APP_ID = process.env.NEXT_PUBLIC_DERIV_APP_ID || "1089";

class PublicMarketSocket {
  private ws: WebSocket | null = null;
  private pingTimer: ReturnType<typeof setInterval> | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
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
      if (s !== this.activeSymbol && !this.extraSymbols.has(s)) {
        this.extraSymbols.add(s);
        if (this.ws?.readyState === WebSocket.OPEN) {
          this.ws.send(JSON.stringify({ ticks: s, subscribe: 1 }));
        }
      }
    }
  }

  changeSymbol(symbol: string): void {
    if (this.activeSymbol === symbol && this.ws?.readyState === WebSocket.OPEN) {
      return;
    }
    this.activeSymbol = symbol;
    useTickStore.getState().setSymbol(symbol);
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ forget_all: "ticks" }));
      this.subscribeTicks(symbol);
    } else {
      this.connect();
    }
  }

  stop(): void {
    this.stopped = true;
    this.clearTimers();
    if (this.ws) {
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
  }

  private connect(): void {
    if (typeof window === "undefined" || this.stopped) return;
    this.clearTimers();
    if (this.ws) {
      this.ws.onclose = null;
      this.ws.close();
      this.ws = null;
    }

    const store = useTickStore.getState();
    store.setWsStatus(this.attempt > 0 ? "reconnecting" : "connecting");

    const url = `${DERIV_V3_BASE}?app_id=${encodeURIComponent(DERIV_APP_ID)}`;
    const socket = new WebSocket(url);
    this.ws = socket;

    socket.onopen = () => {
      this.attempt = 0;
      useTickStore.getState().setWsStatus("live");
      this.subscribeTicks(this.activeSymbol);
      for (const extra of this.extraSymbols) {
        if (extra !== this.activeSymbol) {
          socket.send(JSON.stringify({ ticks: extra, subscribe: 1 }));
        }
      }

      // Keepalive: {"ping": 1} every 30s (never sends authorize or tokens)
      this.pingTimer = setInterval(() => {
        if (socket.readyState === WebSocket.OPEN) {
          socket.send(JSON.stringify({ ping: 1 }));
        }
      }, 30_000);
    };

    socket.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data as string);
        if (msg.error) return;

        if (msg.msg_type === "history" && msg.history?.prices) {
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
