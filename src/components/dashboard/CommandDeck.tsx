"use client";

import { useMemo, useState } from "react";
import {
  ArrowUpRight,
  Loader2,
  Play,
  ShieldCheck,
  SlidersHorizontal,
  Sparkles,
  Square,
  Terminal,
  Trash2,
} from "lucide-react";
import { stopAiAutoTrader } from "@/services/botApi";
import { publicMarketSocket } from "@/services/publicMarketSocket";
import { useAuthStore } from "@/stores/authStore";
import { useBotStore } from "@/stores/botStore";
import { useConsoleStore } from "@/stores/consoleStore";
import { SUPPORTED_MARKETS, useTickStore } from "@/stores/tickStore";

interface CommandDeckProps {
  defaultStake: number;
  defaultTakeProfit: number;
  defaultStopLoss: number;
  onLaunchClick: () => void;
}

export function CommandDeck({
  defaultStake,
  defaultTakeProfit,
  defaultStopLoss,
  onLaunchClick,
}: CommandDeckProps) {
  const [logFilter, setLogFilter] = useState<"all" | "trades" | "system">("all");
  const [stopping, setStopping] = useState(false);

  const { symbol, spot, pipSize, lastDigit, digitsHistory, wsStatus } = useTickStore();
  const { entries, clearEntries } = useConsoleStore();
  const user = useAuthStore((s) => s.user);
  const { live } = useBotStore();

  const isRunning = ["running", "analyzing", "open_trade"].includes(live.status);
  const winRate =
    live.tradesCount > 0 ? ((live.winsCount / live.tradesCount) * 100).toFixed(1) : "—";

  const digitStats = useMemo(() => {
    const total = digitsHistory.length;
    const counts = new Array<number>(10).fill(0);
    for (const d of digitsHistory) {
      if (d >= 0 && d <= 9) counts[d] += 1;
    }
    const pcts = counts.map((c) => (total > 0 ? (c / total) * 100 : 10));
    const maxPct = Math.max(...pcts);
    const minPct = Math.min(...pcts);
    return pcts.map((pct, digit) => ({
      digit,
      pct,
      isHot: total >= 10 && pct === maxPct,
      isCold: total >= 10 && pct === minPct,
    }));
  }, [digitsHistory]);

  const filteredLogs = useMemo(() => {
    if (logFilter === "all") return entries;
    return entries.filter((e) => e.category === logFilter);
  }, [entries, logFilter]);

  async function handleStop() {
    if (!live.sessionId || stopping) return;
    setStopping(true);
    try {
      await stopAiAutoTrader(live.sessionId);
    } finally {
      setStopping(false);
    }
  }

  const statusPill = (() => {
    if (live.status === "analyzing") return { label: "Analyzing", cls: "border-sky-500/40 bg-sky-500/15 text-sky-400", dot: "bg-sky-400 animate-pulse" };
    if (live.status === "open_trade") return { label: "Open Trade", cls: "border-emerald-500/45 bg-emerald-500/15 text-emerald-400", dot: "bg-emerald-400 animate-ping" };
    if (live.status === "running") return { label: "Running", cls: "border-emerald-500/45 bg-emerald-500/15 text-emerald-400", dot: "bg-emerald-400" };
    if (live.status === "stopped_tp") return { label: "TP Reached", cls: "border-emerald-500/45 bg-emerald-500/15 text-emerald-400", dot: "bg-emerald-400" };
    if (live.status === "stopped_sl") return { label: "Stop Loss", cls: "border-rose-500/45 bg-rose-500/15 text-rose-400", dot: "bg-rose-400" };
    if (live.status === "stopped_manual") return { label: "Stopped", cls: "border-amber-500/40 bg-amber-500/10 text-amber-400", dot: "bg-amber-400" };
    return {
      label: user ? "Ready" : "Standby",
      cls: user
        ? "border-emerald-500/35 bg-emerald-500/10 text-emerald-400"
        : "border-slate-600/40 bg-slate-500/10 text-[var(--ti-text-secondary)]",
      dot: user ? "bg-emerald-400" : "bg-slate-400",
    };
  })();

  return (
    <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
      {/* Left 7 cols: Asymmetric Quant Hero + Live Tier-A Digit Radar */}
      <div
        className="relative overflow-hidden rounded-2xl border p-6 sm:p-7 xl:col-span-7"
        style={{
          backgroundColor: "var(--ti-bg-surface)",
          borderColor: "var(--ti-border-subtle)",
          boxShadow: "var(--ti-shadow-card)",
        }}
      >
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full opacity-25 blur-3xl"
          style={{ background: "radial-gradient(circle, #10B981 0%, transparent 70%)" }}
        />

        <div className="relative flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-500">
            <Sparkles className="h-3.5 w-3.5" />
            AI Quantitative Trading Desk
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/25 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-500">
            <ShieldCheck className="h-3.5 w-3.5" />
            Risk-Guarded Execution
          </span>
        </div>

        <h1 className="relative mt-4 text-2xl font-extrabold tracking-tight sm:text-3xl lg:text-[34px] lg:leading-[1.15]">
          Precision Automation.
          <span className="block text-emerald-500">Built for Trade Insight.</span>
        </h1>

        <p className="relative mt-3 max-w-xl text-sm leading-relaxed text-[var(--ti-text-secondary)]">
          Stream real-time synthetic market digits via Tier-A public sockets and run automated
          Rise/Fall or Digit bots through FastAPI&apos;s risk-guarded execution engine.
        </p>

        {/* Quick Strategy Parameter Chips */}
        <div className="relative mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div
            className="rounded-xl border px-3 py-2"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ti-text-muted)]">
              Market
            </span>
            <select
              value={symbol}
              onChange={(e) => publicMarketSocket.changeSymbol(e.target.value)}
              className="mt-0.5 w-full bg-transparent text-xs font-bold outline-none cursor-pointer"
              aria-label="Select synthetic market"
            >
              {SUPPORTED_MARKETS.map((m) => (
                <option key={m.symbol} value={m.symbol} className="bg-slate-900 text-white">
                  {m.label}
                </option>
              ))}
            </select>
          </div>
          <div
            className="rounded-xl border px-3 py-2"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ti-text-muted)]">
              {isRunning ? "Active Stake" : "Base Stake"}
            </span>
            <p className="font-mono-num mt-0.5 text-xs font-bold">
              ${(isRunning ? live.currentStake : defaultStake).toFixed(2)}
            </p>
          </div>
          <div
            className="rounded-xl border px-3 py-2"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ti-text-muted)]">
              Take Profit
            </span>
            <p className="font-mono-num mt-0.5 text-xs font-bold text-emerald-500">
              +${(isRunning ? live.takeProfit : defaultTakeProfit).toFixed(2)}
            </p>
          </div>
          <div
            className="rounded-xl border px-3 py-2"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ti-text-muted)]">
              Stop Loss
            </span>
            <p className="font-mono-num mt-0.5 text-xs font-bold text-rose-500">
              -${(isRunning ? live.stopLoss : defaultStopLoss).toFixed(2)}
            </p>
          </div>
        </div>

        {/* Live 0-9 Digit Radar */}
        <div
          className="relative mt-5 rounded-xl border p-3.5"
          style={{
            borderColor: "var(--ti-border-subtle)",
            backgroundColor: "var(--ti-bg-canvas)",
          }}
        >
            <div className="mb-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
              <div className="flex items-center gap-2">
                <span className="font-semibold text-[var(--ti-text-secondary)]">
                  Live Digit Radar (0–9)
                </span>
                <span className="font-mono-num rounded bg-white/5 px-1.5 py-0.5 text-[10px] text-[var(--ti-text-muted)]">
                  {digitsHistory.length} ticks
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono-num text-[11px]">
                <span className="text-[var(--ti-text-secondary)]">
                  Spot:{" "}
                  <strong className="text-[var(--ti-text-primary)]">
                    {spot !== null ? spot.toFixed(pipSize) : "—"}
                  </strong>
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${wsStatus === "live"
                      ? "bg-emerald-500/15 text-emerald-500"
                      : "bg-amber-500/15 text-amber-500"
                    }`}
                >
                  {wsStatus === "live" ? `LAST: ${lastDigit ?? "—"}` : wsStatus.toUpperCase()}
                </span>
              </div>
            </div>

                  <div className="grid grid-cols-10 gap-1.5">
                    {digitStats.map((b) => {
                      const isLatest = lastDigit === b.digit;
                      return (
                        <div key={b.digit} className="flex flex-col items-center gap-1">
                          <span className="font-mono-num text-[9px] text-[var(--ti-text-muted)]">
                            {b.pct.toFixed(0)}%
                          </span>
                          <div
                            className={`flex h-12 w-full items-end overflow-hidden rounded-md p-0.5 transition ${isLatest
                                ? "bg-emerald-500/15 ring-1 ring-emerald-500/60"
                                : "bg-white/5"
                              }`}
                          >
                            <div
                              className={`w-full rounded-sm transition-all duration-300 ${b.isHot
                                  ? "bg-emerald-500"
                                  : b.isCold
                                    ? "bg-amber-500/80"
                                    : "bg-slate-500/55"
                                }`}
                              style={{ height: `${Math.min(100, Math.max(10, b.pct * 4.5))}%` }}
                            />
                          </div>
                          <span
                            className={`font-mono-num text-[10px] font-bold ${isLatest ? "text-emerald-400" : "text-[var(--ti-text-secondary)]"
                              }`}
                          >
                            {b.digit}
                          </span>
                        </div>
                      );
                    })}
          </div>
          </div>

            {/* Action Buttons */}
            <div className="relative mt-5 flex flex-wrap items-center gap-3">
              {isRunning ? (
                <button
                  type="button"
                  disabled={stopping}
                  onClick={() => void handleStop()}
                  className="inline-flex items-center gap-2 rounded-xl bg-rose-500 px-5 py-2.5 text-sm font-bold text-white shadow-[0_0_24px_-6px_rgba(239,68,68,0.7)] transition hover:bg-rose-400 disabled:opacity-60"
                >
                  {stopping ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Square className="h-4 w-4 fill-current" />
                  )}
                  <span>Stop AI Auto Trader</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onLaunchClick}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 shadow-[0_0_28px_-6px_rgba(16,185,129,0.75)] transition hover:bg-emerald-400 active:scale-[0.98]"
                >
                  <Play className="h-4 w-4 fill-current" />
                  <span>{user ? "Configure & Start Trading" : "Connect Deriv to Trade"}</span>
                </button>
              )}

          <a
                href="#tools-catalog"
                className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition hover:border-emerald-500/40"
                style={{
                  borderColor: "var(--ti-border-strong)",
                  backgroundColor: "var(--ti-bg-elevated)",
                }}
              >
                <SlidersHorizontal className="h-4 w-4 text-emerald-500" />
                <span>Explore 12 Tools</span>
                <ArrowUpRight className="h-4 w-4 text-[var(--ti-text-muted)]" />
              </a>
            </div>
          </div>

          {/* Right 5 cols: Session Telemetry + Live Execution Console */}
          <div className="flex flex-col gap-4 xl:col-span-5">
            <div
              className="rounded-2xl border p-5"
              style={{
                backgroundColor: "var(--ti-bg-surface)",
                borderColor: "var(--ti-border-subtle)",
                boxShadow: "var(--ti-shadow-card)",
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ti-text-muted)]">
                    AI Auto Trader &bull; Session P/L
                  </p>
                  <p
                    className={`font-mono-num mt-1 text-3xl font-extrabold tracking-tight ${live.netPnl > 0
                        ? "text-emerald-500"
                        : live.netPnl < 0
                          ? "text-rose-500"
                          : ""
                      }`}
                  >
                  {live.netPnl > 0 ? "+" : ""}
                  {live.netPnl.toFixed(2)}{" "}
                  <span className="text-base font-semibold text-[var(--ti-text-secondary)]">
                    {user?.active_account?.currency ?? "USD"}
                  </span>
                </p>
              </div>
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-semibold ${statusPill.cls}`}
              >
                <span className={`h-2 w-2 rounded-full ${statusPill.dot}`} />
                {statusPill.label}
              </span>
            </div>

          <div
                    className="mt-4 grid grid-cols-3 gap-2 border-t pt-3.5 text-center"
                    style={{ borderColor: "var(--ti-border-subtle)" }}
                  >
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-[var(--ti-text-muted)]">
                        Step / Stake
                      </p>
                      <p className="font-mono-num mt-0.5 text-xs font-bold">
                        #{live.step + 1} &bull; ${live.currentStake.toFixed(2)}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-[var(--ti-text-muted)]">
                        Wins / Trades
                      </p>
                      <p className="font-mono-num mt-0.5 text-xs font-bold">
                        {live.winsCount} / {live.tradesCount}
                      </p>
                    </div>
                    <div>
                      <p className="text-[10px] font-semibold uppercase text-[var(--ti-text-muted)]">
                        Win Rate
                      </p>
                      <p className="font-mono-num mt-0.5 text-xs font-bold text-emerald-500">
                        {winRate === "—" ? "—" : `${winRate}%`}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Live Execution Console */}
                <div
                  id="execution-console"
                  className="flex flex-1 flex-col overflow-hidden rounded-2xl border"
                  style={{
                    backgroundColor: "var(--ti-bg-console)",
                    borderColor: "var(--ti-border-subtle)",
                  }}
                >
                  <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
                    <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
                      <Terminal className="h-3.5 w-3.5 text-emerald-400" />
                      <span>Execution Console</span>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="flex items-center gap-1 rounded-lg bg-white/5 p-0.5 text-[11px]">
                        {(["all", "trades", "system"] as const).map((tab) => (
                          <button
                            key={tab}
                            type="button"
                            onClick={() => setLogFilter(tab)}
                            className={`rounded-md px-2 py-0.5 font-semibold capitalize transition ${logFilter === tab
                                ? "bg-emerald-500/20 text-emerald-300"
                                : "text-slate-400 hover:text-white"
                              }`}
                          >
                    { tab }
                  </button>
                ))}
                    </div>
              <button
                    type="button"
                    onClick={clearEntries}
                    className="rounded-md p-1 text-slate-500 hover:bg-white/10 hover:text-slate-200"
                    title="Clear console"
                    aria-label="Clear console"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <div className="font-mono-num max-h-[210px] min-h-[180px] flex-1 space-y-2 overflow-y-auto p-4 text-xs leading-relaxed text-slate-300">
                {filteredLogs.length === 0 ? (
                  <p className="text-slate-500">No log entries matching current filter.</p>
                ) : (
                  filteredLogs.map((row) => {
                    const tone =
                      row.level === "success"
                        ? "text-emerald-400"
                        : row.level === "warn"
                          ? "text-amber-400"
                          : row.level === "error"
                            ? "text-rose-400"
                            : "text-sky-400";
                    return (
                      <div key={row.id} className="flex gap-2.5">
                        <span className="shrink-0 text-slate-500">{row.timestamp}</span>
                        <span className={tone}>{row.message}</span>
                      </div>
            );
              })
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
