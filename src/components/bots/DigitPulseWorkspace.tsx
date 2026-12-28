"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Flame, Loader2, Radar, Zap } from "lucide-react";
import { executeInstantTrade } from "@/services/botApi";
import { publicMarketSocket } from "@/services/publicMarketSocket";
import { useAuthStore } from "@/stores/authStore";
import { useConsoleStore } from "@/stores/consoleStore";
import { SUPPORTED_MARKETS, useTickStore } from "@/stores/tickStore";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { TradeJournalPanel } from "@/components/trading/TradeJournalPanel";

const WINDOWS = [25, 50, 100, 500, 1000] as const;

export function DigitPulseWorkspace() {
  const { symbol, spot, pipSize, lastDigit, digitsHistory, wsStatus } = useTickStore();
  const user = useAuthStore((s) => s.user);
  const addConsoleEntry = useConsoleStore((s) => s.addEntry);

  const [windowSize, setWindowSize] = useState<number>(100);
  const [barrier, setBarrier] = useState<number>(4);
  const [stake, setStake] = useState<string>("1.0");
  const [confirmReal, setConfirmReal] = useState(false);
  const [busyContract, setBusyContract] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const sample = useMemo(
    () => digitsHistory.slice(-windowSize),
    [digitsHistory, windowSize]
  );

  const stats = useMemo(() => {
    const total = sample.length;
    const counts = new Array<number>(10).fill(0);
    let even = 0;
    let over = 0;
    let under = 0;
    for (const d of sample) {
      counts[d] += 1;
      if (d % 2 === 0) even += 1;
      if (d > barrier) over += 1;
      if (d < barrier) under += 1;
    }

    const pcts = counts.map((c) => (total > 0 ? (c / total) * 100 : 10));
    const maxPct = Math.max(...pcts);
    const minPct = Math.min(...pcts);
    const hotDigit = pcts.indexOf(maxPct);
    const coldDigit = pcts.indexOf(minPct);

    // Current Even/Odd streak from tail
    let streakLen = 0;
    let streakKind = "—";
    if (total > 0) {
      const targetEven = sample[total - 1] % 2 === 0;
      streakKind = targetEven ? "EVEN" : "ODD";
      for (let i = total - 1; i >= 0; i--) {
        if ((sample[i] % 2 === 0) === targetEven) streakLen += 1;
        else break;
      }
    }

    return {
      total,
      counts,
      pcts,
      hotDigit,
      coldDigit,
      evenPct: total > 0 ? (even / total) * 100 : 50,
      oddPct: total > 0 ? ((total - even) / total) * 100 : 50,
      overPct: total > 0 ? (over / total) * 100 : 50,
      underPct: total > 0 ? (under / total) * 100 : 50,
      streakLen,
      streakKind,
    };
  }, [sample, barrier]);

  const isReal = user?.active_account?.account_type === "real";

  async function runInstant(
    contractType: "DIGITOVER" | "DIGITUNDER" | "DIGITEVEN" | "DIGITODD" | "DIGITDIFF" | "DIGITMATCH",
    openConnectModal: () => void
  ) {
    if (!user) {
      openConnectModal();
      return;
    }
    setFeedback(null);
    const parsedStake = Number(stake);
    if (Number.isNaN(parsedStake) || parsedStake < 0.35) {
      setFeedback("Stake must be at least $0.35.");
      return;
    }
    if (isReal && !confirmReal) {
      setFeedback("Confirm real-account execution checkbox first.");
      return;
    }
    setBusyContract(contractType);
    try {
      const trade = await executeInstantTrade({
        market: symbol,
        contract_type: contractType,
        stake: parsedStake,
        duration: 1,
        duration_unit: "t",
        barrier: ["DIGITOVER", "DIGITUNDER", "DIGITDIFF", "DIGITMATCH"].includes(contractType)
          ? String(barrier)
          : undefined,
        confirm_real: isReal ? confirmReal : false,
      });
      const won = trade.status === "won";
      addConsoleEntry({
        level: won ? "success" : "warn",
        category: "trades",
        message: `Digit Pulse ${won ? "WON" : "LOST"} (${contractType}) · ${
          trade.profit >= 0 ? "+" : ""
        }${trade.profit.toFixed(2)}`,
      });
      setFeedback(
        `${won ? "WON" : "LOST"} #${trade.deriv_contract_id}: ${
          trade.profit >= 0 ? "+" : ""
        }$${trade.profit.toFixed(2)}`
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Trade execution failed");
    } finally {
      setBusyContract(null);
    }
  }

  return (
    <WorkspaceShell>
      {({ openConnectModal }) => (
        <div className="space-y-6">
          {/* Header */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <Link
                href="/"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border hover:border-emerald-500/40"
                style={{
                  borderColor: "var(--ti-border-subtle)",
                  backgroundColor: "var(--ti-bg-surface)",
                }}
              >
                <ArrowLeft className="h-4 w-4" />
              </Link>
              <div>
                <div className="flex items-center gap-2">
                  <Radar className="h-5 w-5 text-emerald-500" />
                  <h1 className="text-xl font-extrabold tracking-tight">Digit Pulse</h1>
                  <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-500">
                    LIVE ANALYZER
                  </span>
                </div>
                <p className="text-xs text-[var(--ti-text-secondary)]">
                  Real-time 0–9 last-digit distribution, Even/Odd &amp; Over/Under probabilities, and instant execution.
                </p>
              </div>
            </div>

            {/* Market & Window Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={symbol}
                onChange={(e) => publicMarketSocket.changeSymbol(e.target.value)}
                className="rounded-xl border px-3 py-2 text-xs font-bold outline-none"
                style={{
                  borderColor: "var(--ti-border-strong)",
                  backgroundColor: "var(--ti-bg-surface)",
                }}
              >
                {SUPPORTED_MARKETS.map((m) => (
                  <option key={m.symbol} value={m.symbol}>
                    {m.label}
                  </option>
                ))}
              </select>

              <div
                className="flex items-center rounded-xl border p-0.5 text-xs"
                style={{
                  borderColor: "var(--ti-border-subtle)",
                  backgroundColor: "var(--ti-bg-surface)",
                }}
              >
                {WINDOWS.map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setWindowSize(w)}
                    className={`rounded-lg px-2.5 py-1 font-mono-num font-semibold transition ${
                      windowSize === w
                        ? "bg-emerald-500/20 text-emerald-400"
                        : "text-[var(--ti-text-secondary)]"
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Main Grid */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            {/* Left 8 cols: 0-9 Frequency Histogram + Split Gauges */}
            <div
              className="space-y-5 rounded-2xl border p-5 xl:col-span-8"
              style={{
                backgroundColor: "var(--ti-bg-surface)",
                borderColor: "var(--ti-border-subtle)",
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="font-mono-num text-2xl font-extrabold">
                    {spot !== null ? spot.toFixed(pipSize) : "—"}
                  </span>
                  {lastDigit !== null && (
                    <span className="rounded-xl bg-emerald-500/15 px-3 py-1 font-mono-num text-sm font-extrabold text-emerald-400">
                      Last Digit: {lastDigit}
                    </span>
                  )}
                </div>

                <div className="flex items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-emerald-500/15 px-2.5 py-1 font-semibold text-emerald-400">
                    <Flame className="h-3.5 w-3.5" />
                    Hot: {stats.hotDigit} ({stats.pcts[stats.hotDigit].toFixed(1)}%)
                  </span>
                  <span className="rounded-lg bg-amber-500/15 px-2.5 py-1 font-semibold text-amber-400">
                    Cold: {stats.coldDigit} ({stats.pcts[stats.coldDigit].toFixed(1)}%)
                  </span>
                  <span className="rounded-lg bg-white/5 px-2.5 py-1 font-mono-num text-[var(--ti-text-secondary)]">
                    {stats.streakLen}x {stats.streakKind}
                  </span>
                </div>
              </div>

              {/* 0-9 Bars */}
              <div
                className="rounded-xl border p-4"
                style={{
                  borderColor: "var(--ti-border-subtle)",
                  backgroundColor: "var(--ti-bg-canvas)",
                }}
              >
                <div className="grid grid-cols-10 gap-2">
                  {stats.pcts.map((pct, digit) => {
                    const isHot = digit === stats.hotDigit;
                    const isCold = digit === stats.coldDigit;
                    const isLatest = digit === lastDigit;
                    return (
                      <div key={digit} className="flex flex-col items-center gap-1.5">
                        <span className="font-mono-num text-[11px] font-bold text-[var(--ti-text-secondary)]">
                          {pct.toFixed(1)}%
                        </span>
                        <div
                          className={`flex h-36 w-full items-end overflow-hidden rounded-lg p-1 ${
                            isLatest
                              ? "bg-emerald-500/15 ring-1 ring-emerald-500"
                              : "bg-white/5"
                          }`}
                        >
                          <div
                            className={`w-full rounded-md transition-all duration-300 ${
                              isHot
                                ? "bg-emerald-500"
                                : isCold
                                ? "bg-amber-500"
                                : "bg-sky-500/70"
                            }`}
                            style={{ height: `${Math.min(100, Math.max(8, pct * 4.2))}%` }}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => setBarrier(digit)}
                          className={`flex h-8 w-8 items-center justify-center rounded-lg font-mono-num text-xs font-extrabold transition ${
                            barrier === digit
                              ? "bg-emerald-500 text-slate-950"
                              : "bg-white/5 text-[var(--ti-text-primary)] hover:bg-white/10"
                          }`}
                          title={`Set barrier to digit ${digit}`}
                        >
                          {digit}
                        </button>
                      </div>
                    );
                  })}
                </div>
                <p className="mt-3 text-center text-[11px] text-[var(--ti-text-muted)]">
                  Sample: {stats.total} ticks ({wsStatus.toUpperCase()}) &bull; Click any digit button (0–9) to set active Barrier ({barrier})
                </p>
              </div>

              {/* Even/Odd & Over/Under Split */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div
                  className="rounded-xl border p-3.5"
                  style={{
                    borderColor: "var(--ti-border-subtle)",
                    backgroundColor: "var(--ti-bg-elevated)",
                  }}
                >
                  <div className="mb-2 flex justify-between text-xs font-bold">
                    <span className="text-emerald-400">EVEN {stats.evenPct.toFixed(1)}%</span>
                    <span className="text-amber-400">ODD {stats.oddPct.toFixed(1)}%</span>
                  </div>
                  <div className="flex h-2.5 overflow-hidden rounded-full bg-amber-500/30">
                    <div
                      className="bg-emerald-500 transition-all duration-300"
                      style={{ width: `${stats.evenPct}%` }}
                    />
                  </div>
                </div>

                <div
                  className="rounded-xl border p-3.5"
                  style={{
                    borderColor: "var(--ti-border-subtle)",
                    backgroundColor: "var(--ti-bg-elevated)",
                  }}
                >
                  <div className="mb-2 flex justify-between text-xs font-bold">
                    <span className="text-sky-400">
                      OVER {barrier}: {stats.overPct.toFixed(1)}%
                    </span>
                    <span className="text-rose-400">
                      UNDER {barrier}: {stats.underPct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="flex h-2.5 overflow-hidden rounded-full bg-rose-500/30">
                    <div
                      className="bg-sky-500 transition-all duration-300"
                      style={{ width: `${stats.overPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Right 4 cols: One-Click Digit Execution Ticket */}
            <div
              className="space-y-4 rounded-2xl border p-5 xl:col-span-4"
              style={{
                backgroundColor: "var(--ti-bg-surface)",
                borderColor: "var(--ti-border-subtle)",
              }}
            >
              <div className="flex items-center gap-2">
                <Zap className="h-4 w-4 text-emerald-500" />
                <h2 className="text-sm font-extrabold">Instant Digit Execution</h2>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[var(--ti-text-secondary)]">
                    Stake ($)
                  </label>
                  <input
                    type="number"
                    min="0.35"
                    step="0.1"
                    value={stake}
                    onChange={(e) => setStake(e.target.value)}
                    className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold outline-none focus:border-emerald-500"
                    style={{
                      borderColor: "var(--ti-border-strong)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] font-semibold text-[var(--ti-text-secondary)]">
                    Target Digit (0–9)
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="9"
                    value={barrier}
                    onChange={(e) =>
                      setBarrier(Math.max(0, Math.min(9, Number(e.target.value) || 0)))
                    }
                    className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold outline-none focus:border-emerald-500"
                    style={{
                      borderColor: "var(--ti-border-strong)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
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

              <div className="grid grid-cols-2 gap-2.5 text-xs">
                {(
                  [
                    { type: "DIGITOVER", label: `Over ${barrier}`, cls: "bg-sky-500/15 text-sky-400 border-sky-500/35 hover:bg-sky-500/25" },
                    { type: "DIGITUNDER", label: `Under ${barrier}`, cls: "bg-rose-500/15 text-rose-400 border-rose-500/35 hover:bg-rose-500/25" },
                    { type: "DIGITEVEN", label: "Even", cls: "bg-emerald-500/15 text-emerald-400 border-emerald-500/35 hover:bg-emerald-500/25" },
                    { type: "DIGITODD", label: "Odd", cls: "bg-amber-500/15 text-amber-400 border-amber-500/35 hover:bg-amber-500/25" },
                    { type: "DIGITDIFF", label: `Differs ${barrier}`, cls: "bg-emerald-500 text-slate-950 border-emerald-500 hover:bg-emerald-400" },
                    { type: "DIGITMATCH", label: `Matches ${barrier}`, cls: "bg-white/10 text-[var(--ti-text-primary)] border-white/20 hover:bg-white/20" },
                  ] as const
                ).map((btn) => (
                  <button
                    key={btn.type}
                    type="button"
                    disabled={busyContract !== null}
                    onClick={() => void runInstant(btn.type, openConnectModal)}
                    className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 font-bold transition disabled:opacity-50 ${btn.cls}`}
                  >
                    {busyContract === btn.type && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                    <span>{btn.label}</span>
                  </button>
                ))}
              </div>

              {feedback && (
                <div
                  className="rounded-xl border p-3 font-mono-num text-xs"
                  style={{
                    borderColor: "var(--ti-border-strong)",
                    backgroundColor: "var(--ti-bg-elevated)",
                  }}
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
