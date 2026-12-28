"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { Activity, ArrowDownRight, ArrowLeft, ArrowUpRight, Loader2 } from "lucide-react";
import { executeInstantTrade } from "@/services/botApi";
import { publicMarketSocket } from "@/services/publicMarketSocket";
import { useAuthStore } from "@/stores/authStore";
import { useConsoleStore } from "@/stores/consoleStore";
import { SUPPORTED_MARKETS, useTickStore } from "@/stores/tickStore";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { TradeJournalPanel } from "@/components/trading/TradeJournalPanel";

export function TickRadarWorkspace() {
  const { symbol, spot, pipSize, ticksHistory, wsStatus } = useTickStore();
  const user = useAuthStore((s) => s.user);
  const addConsoleEntry = useConsoleStore((s) => s.addEntry);

  const [stake, setStake] = useState("1.0");
  const [duration, setDuration] = useState("5");
  const [confirmReal, setConfirmReal] = useState(false);
  const [busyDir, setBusyDir] = useState<"CALL" | "PUT" | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const recentTicks = useMemo(() => ticksHistory.slice(-60), [ticksHistory]);

  const chartData = useMemo(() => {
    if (recentTicks.length < 2) return null;
    const quotes = recentTicks.map((t) => t.quote);
    const min = Math.min(...quotes);
    const max = Math.max(...quotes);
    const span = max - min || 0.0001;
    const width = 680;
    const height = 200;
    const pad = 16;

    const coords = recentTicks.map((t, idx) => {
      const x = pad + (idx / (recentTicks.length - 1)) * (width - pad * 2);
      const y = height - pad - ((t.quote - min) / span) * (height - pad * 2);
      return { x, y, quote: t.quote, digit: t.digit };
    });

    const linePath = coords.map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`).join(" ");
    const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${height} L ${coords[0].x.toFixed(1)} ${height} Z`;

    let upMoves = 0;
    for (let i = 1; i < quotes.length; i++) {
      if (quotes[i] >= quotes[i - 1]) upMoves += 1;
    }
    const bullPct = Math.round((upMoves / (quotes.length - 1)) * 100);
    const delta = quotes[quotes.length - 1] - quotes[quotes.length - 2];

    return { coords, linePath, areaPath, width, height, min, max, bullPct, delta };
  }, [recentTicks]);

  const isReal = user?.active_account?.account_type === "real";

  async function fireTrade(dir: "CALL" | "PUT", openConnectModal: () => void) {
    if (!user) {
      openConnectModal();
      return;
    }
    setFeedback(null);
    const s = Number(stake);
    const dur = Number(duration);
    if (Number.isNaN(s) || s < 0.35 || Number.isNaN(dur) || dur < 1) {
      setFeedback("Verify stake (>= $0.35) and ticks (1–15).");
      return;
    }
    if (isReal && !confirmReal) {
      setFeedback("Confirm real-account execution checkbox first.");
      return;
    }
    setBusyDir(dir);
    try {
      const trade = await executeInstantTrade({
        market: symbol,
        contract_type: dir,
        stake: s,
        duration: dur,
        duration_unit: "t",
        confirm_real: isReal ? confirmReal : false,
      });
      const won = trade.status === "won";
      addConsoleEntry({
        level: won ? "success" : "warn",
        category: "trades",
        message: `Tick Radar ${won ? "WON" : "LOST"} (${dir} · ${dur}t) · ${
          trade.profit >= 0 ? "+" : ""
        }${trade.profit.toFixed(2)}`,
      });
      setFeedback(
        `${won ? "WON" : "LOST"} #${trade.deriv_contract_id}: ${
          trade.profit >= 0 ? "+" : ""
        }$${trade.profit.toFixed(2)}`
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Trade failed");
    } finally {
      setBusyDir(null);
    }
  }

  return (
    <WorkspaceShell>
      {({ openConnectModal }) => (
        <div className="space-y-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <Link
                href="/"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border hover:border-emerald-500/40"
                style={{ borderColor: "var(--ti-border-subtle)", backgroundColor: "var(--ti-bg-surface)" }}
              >
                <ArrowLeft className="h-4 w-4" />
              </Link>
              <div>
                <div className="flex items-center gap-2">
                  <Activity className="h-5 w-5 text-emerald-500" />
                  <h1 className="text-xl font-extrabold tracking-tight">Tick Radar</h1>
                  <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-500">
                    LIVE TICK STREAM
                  </span>
                </div>
                <p className="text-xs text-[var(--ti-text-secondary)]">
                  Real-time tick momentum chart, velocity split, digit sequence tape, and instant Rise/Fall pad.
                </p>
              </div>
            </div>

            <select
              value={symbol}
              onChange={(e) => publicMarketSocket.changeSymbol(e.target.value)}
              className="rounded-xl border px-3 py-2 text-xs font-bold outline-none"
              style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-surface)" }}
            >
              {SUPPORTED_MARKETS.map((m) => (
                <option key={m.symbol} value={m.symbol}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            {/* Live Chart & Digit Tape */}
            <div
              className="space-y-4 rounded-2xl border p-5 xl:col-span-8"
              style={{ backgroundColor: "var(--ti-bg-surface)", borderColor: "var(--ti-border-subtle)" }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-baseline gap-3">
                  <span className="font-mono-num text-2xl font-extrabold">
                    {spot !== null ? spot.toFixed(pipSize) : "Connecting..."}
                  </span>
                  {chartData && (
                    <span
                      className={`font-mono-num text-xs font-bold ${
                        chartData.delta >= 0 ? "text-emerald-400" : "text-rose-400"
                      }`}
                    >
                      {chartData.delta >= 0 ? "+" : ""}
                      {chartData.delta.toFixed(pipSize)}
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 text-xs">
                  <span className="rounded-lg bg-emerald-500/15 px-2.5 py-1 font-mono-num font-bold text-emerald-400">
                    Bullish Ticks: {chartData ? `${chartData.bullPct}%` : "—"}
                  </span>
                  <span className="rounded-lg bg-white/5 px-2.5 py-1 font-mono-num text-[var(--ti-text-secondary)]">
                    {wsStatus.toUpperCase()}
                  </span>
                </div>
              </div>

              <div
                className="rounded-xl border p-3"
                style={{ borderColor: "var(--ti-border-subtle)", backgroundColor: "var(--ti-bg-canvas)" }}
              >
                {chartData ? (
                  <svg viewBox={`0 0 ${chartData.width} ${chartData.height}`} className="h-52 w-full">
                    <defs>
                      <linearGradient id="tickAreaGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#10B981" stopOpacity="0.35" />
                        <stop offset="100%" stopColor="#10B981" stopOpacity="0.0" />
                      </linearGradient>
                    </defs>
                    <path d={chartData.areaPath} fill="url(#tickAreaGrad)" />
                    <path d={chartData.linePath} fill="none" stroke="#10B981" strokeWidth="2.4" strokeLinecap="round" />
                    <circle
                      cx={chartData.coords[chartData.coords.length - 1].x}
                      cy={chartData.coords[chartData.coords.length - 1].y}
                      r="5"
                      fill="#10B981"
                    />
                  </svg>
                ) : (
                  <div className="flex h-52 items-center justify-center text-xs text-[var(--ti-text-muted)]">
                    Waiting for live Deriv tick stream...
                  </div>
                )}
              </div>

              {/* Last Digit Sequence Tape */}
              <div>
                <p className="mb-2 text-[11px] font-semibold uppercase tracking-wider text-[var(--ti-text-muted)]">
                  Recent Last Digits Tape (Newest &rarr; Oldest)
                </p>
                <div className="flex flex-wrap gap-1.5 font-mono-num">
                  {[...recentTicks]
                    .reverse()
                    .slice(0, 20)
                    .map((t, i) => {
                      const even = t.digit % 2 === 0;
                      return (
                        <span
                          key={`${t.ts}-${i}`}
                          className={`flex h-8 w-8 items-center justify-center rounded-lg text-xs font-extrabold ${
                            i === 0
                              ? "bg-emerald-500 text-slate-950 ring-2 ring-emerald-400/50"
                              : even
                              ? "bg-emerald-500/15 text-emerald-400"
                              : "bg-amber-500/15 text-amber-400"
                          }`}
                        >
                          {t.digit}
                        </span>
                      );
                    })}
                </div>
              </div>
            </div>

            {/* Instant Rise / Fall Pad */}
            <div
              className="space-y-4 rounded-2xl border p-5 xl:col-span-4"
              style={{ backgroundColor: "var(--ti-bg-surface)", borderColor: "var(--ti-border-subtle)" }}
            >
              <h2 className="text-sm font-extrabold">Rapid Rise / Fall Pad</h2>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">Stake ($)</label>
                  <input
                    type="number"
                    min="0.35"
                    step="0.1"
                    value={stake}
                    onChange={(e) => setStake(e.target.value)}
                    className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold outline-none"
                    style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">Duration (Ticks)</label>
                  <input
                    type="number"
                    min="1"
                    max="15"
                    value={duration}
                    onChange={(e) => setDuration(e.target.value)}
                    className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold outline-none"
                    style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
                  />
                </div>
              </div>

              {isReal && (
                <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-2.5 text-[11px] text-amber-300">
                  <input
                    type="checkbox"
                    checked={confirmReal}
                    onChange={(e) => setConfirmReal(e.target.checked)}
                    className="mt-0.5 accent-amber-500"
                  />
                  <span>Confirm real-money execution on {user?.active_account?.login_id}</span>
                </label>
              )}

              <div className="grid grid-cols-2 gap-3 pt-1">
                <button
                  type="button"
                  disabled={busyDir !== null}
                  onClick={() => void fireTrade("CALL", openConnectModal)}
                  className="flex items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-extrabold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
                >
                  {busyDir === "CALL" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ArrowUpRight className="h-4 w-4" />
                  )}
                  <span>Rise</span>
                </button>

                <button
                  type="button"
                  disabled={busyDir !== null}
                  onClick={() => void fireTrade("PUT", openConnectModal)}
                  className="flex items-center justify-center gap-2 rounded-xl bg-rose-500 py-3 text-sm font-extrabold text-white transition hover:bg-rose-400 disabled:opacity-50"
                >
                  {busyDir === "PUT" ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <ArrowDownRight className="h-4 w-4" />
                  )}
                  <span>Fall</span>
                </button>
              </div>

              {feedback && (
                <div
                  className="rounded-xl border p-3 font-mono-num text-xs"
                  style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
                >
                  {feedback}
                </div>
              )}
            </div>
          </div>

          <TradeJournalPanel />
        </div>
      )}
    </WorkspaceShell>
  );
}
