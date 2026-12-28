"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Play, Sparkles, Square } from "lucide-react";
import { startAiAutoTrader, stopAiAutoTrader } from "@/services/botApi";
import { publicMarketSocket } from "@/services/publicMarketSocket";
import { useAuthStore } from "@/stores/authStore";
import { useBotStore } from "@/stores/botStore";
import { useConsoleStore } from "@/stores/consoleStore";
import { SUPPORTED_MARKETS, useTickStore } from "@/stores/tickStore";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { TradeJournalPanel } from "@/components/trading/TradeJournalPanel";

const HEAT_WINDOWS = [25, 50, 100, 500, 1000] as const;

export function DigitPulseProWorkspace() {
  const { symbol, digitsHistory, lastDigit } = useTickStore();
  const user = useAuthStore((s) => s.user);
  const { live } = useBotStore();
  const addConsoleEntry = useConsoleStore((s) => s.addEntry);

  const [targetDigit, setTargetDigit] = useState<number>(0);
  const [contractType, setContractType] = useState<"DIGITDIFF" | "DIGITMATCH" | "DIGITOVER" | "DIGITUNDER">("DIGITDIFF");
  const [strategy, setStrategy] = useState<"martingale" | "fixed">("martingale");
  const [stake, setStake] = useState("1.0");
  const [takeProfit, setTakeProfit] = useState("8.0");
  const [stopLoss, setStopLoss] = useState("10.0");
  const [confirmReal, setConfirmReal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isRunning = ["running", "analyzing", "open_trade"].includes(live.status);
  const isReal = user?.active_account?.account_type === "real";

  const matrix = useMemo(() => {
    return HEAT_WINDOWS.map((win) => {
      const slice = digitsHistory.slice(-win);
      const counts = new Array<number>(10).fill(0);
      for (const d of slice) counts[d] += 1;
      const total = slice.length;
      const pcts = counts.map((c) => (total > 0 ? (c / total) * 100 : 10));
      return { win, total, pcts };
    });
  }, [digitsHistory]);

  async function handleStart(openConnectModal: () => void) {
    if (!user) {
      openConnectModal();
      return;
    }
    setError(null);
    const s = Number(stake);
    const tp = Number(takeProfit);
    const sl = Number(stopLoss);
    if (Number.isNaN(s) || s < 0.35 || Number.isNaN(tp) || tp <= 0 || Number.isNaN(sl) || sl < s) {
      setError("Verify stake (>= $0.35), Take Profit, and Stop Loss (>= Stake).");
      return;
    }
    if (isReal && !confirmReal) {
      setError("Confirm real-account execution before starting.");
      return;
    }
    setBusy(true);
    try {
      await startAiAutoTrader({
        bot_slug: "digit-pulse-pro",
        market: symbol,
        contract_type: contractType,
        strategy,
        stake: s,
        take_profit: tp,
        stop_loss: sl,
        duration: 1,
        duration_unit: "t",
        multiplier: 2.2,
        max_steps: 4,
        barrier: String(targetDigit),
        confirm_real: isReal ? confirmReal : false,
      });
      addConsoleEntry({
        level: "success",
        category: "trades",
        message: `Digit Pulse Pro started (${symbol} · ${contractType} ${targetDigit})`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start Digit Pulse Pro");
    } finally {
      setBusy(false);
    }
  }

  async function handleStop() {
    if (!live.sessionId) return;
    setBusy(true);
    try {
      await stopAiAutoTrader(live.sessionId);
    } finally {
      setBusy(false);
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
                  <Sparkles className="h-5 w-5 text-emerald-500" />
                  <h1 className="text-xl font-extrabold tracking-tight">Digit Pulse Pro</h1>
                  <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-400">
                    MULTI-WINDOW HEATMAP
                  </span>
                </div>
                <p className="text-xs text-[var(--ti-text-secondary)]">
                  Compare 25–1000 tick windows simultaneously and launch automated Matches/Differs or Over/Under bots.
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
            {/* Heatmap Matrix */}
            <div
              className="rounded-2xl border p-5 xl:col-span-8 overflow-x-auto"
              style={{ backgroundColor: "var(--ti-bg-surface)", borderColor: "var(--ti-border-subtle)" }}
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-extrabold">0–9 Multi-Window Heatmap</h2>
                <span className="font-mono-num text-xs text-[var(--ti-text-secondary)]">
                  Last Digit: <strong className="text-emerald-400">{lastDigit ?? "—"}</strong>
                </span>
              </div>

              <table className="w-full min-w-[540px] border-separate border-spacing-1.5 text-center text-xs">
                <thead>
                  <tr className="text-[11px] font-bold text-[var(--ti-text-muted)]">
                    <th className="py-1 text-left">Window</th>
                    {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                      <th key={d}>
                        <button
                          type="button"
                          onClick={() => setTargetDigit(d)}
                          className={`mx-auto flex h-7 w-7 items-center justify-center rounded-lg font-mono-num transition ${
                            targetDigit === d
                              ? "bg-emerald-500 text-slate-950 font-extrabold"
                              : "bg-white/5 hover:bg-white/10"
                          }`}
                        >
                          {d}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="font-mono-num">
                  {matrix.map((row) => {
                    const maxP = Math.max(...row.pcts);
                    const minP = Math.min(...row.pcts);
                    return (
                      <tr key={row.win}>
                        <td className="py-1.5 pr-2 text-left text-[11px] font-bold text-[var(--ti-text-secondary)]">
                          {row.win}t
                        </td>
                        {row.pcts.map((pct, d) => {
                          const isHot = row.total >= 10 && pct === maxP;
                          const isCold = row.total >= 10 && pct === minP;
                          return (
                            <td
                              key={d}
                              onClick={() => setTargetDigit(d)}
                              className={`cursor-pointer rounded-lg py-2 text-[11px] font-bold transition ${
                                isHot
                                  ? "bg-emerald-500/25 text-emerald-300 ring-1 ring-emerald-500/50"
                                  : isCold
                                  ? "bg-amber-500/20 text-amber-300 ring-1 ring-amber-500/40"
                                  : pct >= 12
                                  ? "bg-emerald-500/10 text-emerald-400"
                                  : "bg-white/[0.04] text-[var(--ti-text-secondary)]"
                              }`}
                            >
                              {pct.toFixed(0)}%
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Automated Digit Bot Runner */}
            <div
              className="space-y-4 rounded-2xl border p-5 xl:col-span-4"
              style={{ backgroundColor: "var(--ti-bg-surface)", borderColor: "var(--ti-border-subtle)" }}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold">Auto-Trigger Runner</h2>
                <span className="font-mono-num text-xs font-bold text-emerald-500">
                  P/L: {live.netPnl >= 0 ? "+" : ""}
                  {live.netPnl.toFixed(2)}
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">
                    Target Digit
                  </label>
                  <input
                    type="number"
                    min="0"
                    max="9"
                    value={targetDigit}
                    onChange={(e) => setTargetDigit(Math.max(0, Math.min(9, Number(e.target.value) || 0)))}
                    className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold outline-none"
                    style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">
                    Contract
                  </label>
                  <select
                    value={contractType}
                    onChange={(e) =>
                      setContractType(e.target.value as "DIGITDIFF" | "DIGITMATCH" | "DIGITOVER" | "DIGITUNDER")
                    }
                    className="w-full rounded-xl border px-3 py-2 font-semibold outline-none"
                    style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
                  >
                    <option value="DIGITDIFF">Differs</option>
                    <option value="DIGITMATCH">Matches</option>
                    <option value="DIGITOVER">Over</option>
                    <option value="DIGITUNDER">Under</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">Stake</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.35"
                    value={stake}
                    onChange={(e) => setStake(e.target.value)}
                    className="font-mono-num w-full rounded-xl border px-2.5 py-2 font-bold outline-none"
                    style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">TP ($)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={takeProfit}
                    onChange={(e) => setTakeProfit(e.target.value)}
                    className="font-mono-num w-full rounded-xl border px-2.5 py-2 font-bold text-emerald-500 outline-none"
                    style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">SL ($)</label>
                  <input
                    type="number"
                    step="0.5"
                    value={stopLoss}
                    onChange={(e) => setStopLoss(e.target.value)}
                    className="font-mono-num w-full rounded-xl border px-2.5 py-2 font-bold text-rose-500 outline-none"
                    style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2 text-xs">
                {(["martingale", "fixed"] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setStrategy(st)}
                    className={`rounded-xl border py-2 font-semibold capitalize ${
                      strategy === st
                        ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-400"
                        : "text-[var(--ti-text-secondary)]"
                    }`}
                    style={
                      strategy === st
                        ? undefined
                        : { borderColor: "var(--ti-border-subtle)", backgroundColor: "var(--ti-bg-elevated)" }
                    }
                  >
                    {st}
                  </button>
                ))}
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

              {error && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-2 text-xs text-rose-400">
                  {error}
                </div>
              )}

              {isRunning ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleStop()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-500 py-2.5 text-xs font-bold text-white"
                >
                  <Square className="h-4 w-4 fill-current" />
                  <span>Stop Auto Runner ({live.tradesCount} trades)</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleStart(openConnectModal)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-xs font-bold text-slate-950 hover:bg-emerald-400"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4 fill-current" />}
                  <span>Start Digit Pro Auto-Trader</span>
                </button>
              )}
            </div>
          </div>

          <TradeJournalPanel />
        </div>
      )}
    </WorkspaceShell>
  );
}
