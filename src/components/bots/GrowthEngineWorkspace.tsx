"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, Play, Square, TrendingUp, Zap } from "lucide-react";
import { executeInstantTrade, startAiAutoTrader, stopAiAutoTrader } from "@/services/botApi";
import { publicMarketSocket } from "@/services/publicMarketSocket";
import { useAuthStore } from "@/stores/authStore";
import { IDLE_BOT_LIVE, useBotStore } from "@/stores/botStore";
import { useConsoleStore } from "@/stores/consoleStore";
import { SUPPORTED_MARKETS, useTickStore } from "@/stores/tickStore";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { SessionPnlHud } from "@/components/trading/SessionPnlHud";
import { TradeJournalPanel } from "@/components/trading/TradeJournalPanel";

const GROWTH_RATES = [
  { rate: 0.01, label: "1%", risk: "Low" },
  { rate: 0.02, label: "2%", risk: "Balanced" },
  { rate: 0.03, label: "3%", risk: "Moderate" },
  { rate: 0.04, label: "4%", risk: "High" },
  { rate: 0.05, label: "5%", risk: "Max" },
] as const;

export function GrowthEngineWorkspace() {
  const { symbol, spot, pipSize } = useTickStore();
  const user = useAuthStore((s) => s.user);
  const activeBalance = useAuthStore((s) => s.activeBalance);
  const live = useBotStore((s) => s.sessionsByBot["growth-engine"]) ?? IDLE_BOT_LIVE;
  const addConsoleEntry = useConsoleStore((s) => s.addEntry);

  const [manualPnl, setManualPnl] = useState(0);
  const [growthRate, setGrowthRate] = useState<number>(0.02);
  const [stake, setStake] = useState("2.0");
  const [takeProfit, setTakeProfit] = useState("15.0");
  const [stopLoss, setStopLoss] = useState("10.0");
  const [confirmReal, setConfirmReal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<string | null>(null);

  const isRunning = ["running", "analyzing", "open_trade"].includes(live.status);
  const isReal = user?.active_account?.account_type === "real";

  async function fireSingleAccu(openConnectModal: () => void) {
    if (!user) {
      openConnectModal();
      return;
    }
    setMessage(null);
    const s = Number(stake);
    if (Number.isNaN(s) || s < 0.35) {
      setMessage("Stake must be at least $0.35.");
      return;
    }
    if (isReal && !confirmReal) {
      setMessage("Confirm real-account execution checkbox first.");
      return;
    }
    setBusy(true);
    try {
      const trade = await executeInstantTrade({
        market: symbol,
        contract_type: "ACCU",
        stake: s,
        growth_rate: growthRate,
        confirm_real: isReal ? confirmReal : false,
        bot_slug: "growth-engine",
      });
      setManualPnl((prev) => Math.round((prev + trade.profit) * 100) / 100);
      addConsoleEntry({
        level: trade.status === "won" ? "success" : "warn",
        category: "trades",
        message: `Growth Engine ACCU (${Math.round(growthRate * 100)}%) ${
          trade.status === "won" ? "WON" : "LOST"
        }: ${trade.profit >= 0 ? "+" : ""}$${trade.profit.toFixed(2)}`,
      });
      setMessage(
        `${trade.status.toUpperCase()} #${trade.deriv_contract_id}: ${
          trade.profit >= 0 ? "+" : ""
        }$${trade.profit.toFixed(2)}`
      );
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Accumulator trade failed");
    } finally {
      setBusy(false);
    }
  }

  async function startAutoAccu(openConnectModal: () => void) {
    if (!user) {
      openConnectModal();
      return;
    }
    setMessage(null);
    const s = Number(stake);
    const tp = Number(takeProfit);
    const sl = Number(stopLoss);
    if (Number.isNaN(s) || s < 0.35 || Number.isNaN(tp) || tp <= 0 || Number.isNaN(sl) || sl < s) {
      setMessage("Verify Stake, Take Profit, and Stop Loss.");
      return;
    }
    if (isReal && !confirmReal) {
      setMessage("Confirm real-account execution checkbox first.");
      return;
    }
    setBusy(true);
    try {
      await startAiAutoTrader({
        bot_slug: "growth-engine",
        market: symbol,
        contract_type: "ACCU",
        strategy: "fixed",
        stake: s,
        take_profit: tp,
        stop_loss: sl,
        duration: 5,
        duration_unit: "t",
        multiplier: 1.5,
        max_steps: 3,
        growth_rate: growthRate,
        confirm_real: isReal ? confirmReal : false,
      });
    } catch (err) {
      setMessage(err instanceof Error ? err.message : "Failed to start Growth Engine");
    } finally {
      setBusy(false);
    }
  }

  return (
    <WorkspaceShell>
      {({ openConnectModal }) => (
        <div className="space-y-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-3">
              <Link
                href="/"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border hover:border-emerald-500/40"
                style={{ borderColor: "var(--ti-border-subtle)", backgroundColor: "var(--ti-bg-surface)" }}
              >
                <ArrowLeft className="h-4 w-4" />
              </Link>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <TrendingUp className="h-5 w-5 text-emerald-500" />
                  <h1 className="text-xl font-extrabold tracking-tight">Growth Engine</h1>
                  <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                    ACCUMULATOR (ACCU)
                  </span>
                </div>
                <p className="text-xs text-[var(--ti-text-secondary)]">
                  Compound tick-by-tick returns at 1%–5% growth rate with automated TP/SL protection.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <SessionPnlHud
                botSlug="growth-engine"
                botTitle="Growth Engine"
                sessionPnl={Math.round((manualPnl + live.netPnl) * 100) / 100}
                balance={activeBalance}
                connected={Boolean(user)}
                isAutoRunning={isRunning}
              />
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
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            <div
              className="space-y-5 rounded-2xl border p-6 lg:col-span-7"
              style={{ backgroundColor: "var(--ti-bg-surface)", borderColor: "var(--ti-border-subtle)" }}
            >
              <div className="flex items-center justify-between">
                <div>
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ti-text-muted)]">
                    Live Spot Reference
                  </span>
                  <p className="font-mono-num text-3xl font-extrabold">
                    {spot !== null ? spot.toFixed(pipSize) : "—"}
                  </p>
                </div>
                <div className="text-right">
                  <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ti-text-muted)]">
                    Selected Growth Rate
                  </span>
                  <p className="font-mono-num text-2xl font-extrabold text-emerald-500">
                    +{Math.round(growthRate * 100)}% / tick
                  </p>
                </div>
              </div>

              <div>
                <p className="mb-2 text-xs font-semibold text-[var(--ti-text-secondary)]">
                  Select Growth Rate (Barrier Range Scales Automatically)
                </p>
                <div className="grid grid-cols-5 gap-2">
                  {GROWTH_RATES.map((g) => (
                    <button
                      key={g.label}
                      type="button"
                      onClick={() => setGrowthRate(g.rate)}
                      className={`rounded-xl border py-3 text-center transition ${
                        growthRate === g.rate
                          ? "border-emerald-500 bg-emerald-500/15 text-emerald-400"
                          : "hover:border-emerald-500/35"
                      }`}
                      style={
                        growthRate === g.rate
                          ? undefined
                          : { borderColor: "var(--ti-border-subtle)", backgroundColor: "var(--ti-bg-elevated)" }
                      }
                    >
                      <div className="font-mono-num text-sm font-extrabold">{g.label}</div>
                      <div className="text-[10px] text-[var(--ti-text-muted)]">{g.risk}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">Stake ($)</label>
                  <input
                    type="number"
                    min="0.35"
                    step="0.5"
                    value={stake}
                    onChange={(e) => setStake(e.target.value)}
                    className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold outline-none"
                    style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">Take Profit ($)</label>
                  <input
                    type="number"
                    step="1"
                    value={takeProfit}
                    onChange={(e) => setTakeProfit(e.target.value)}
                    className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold text-emerald-500 outline-none"
                    style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">Stop Loss ($)</label>
                  <input
                    type="number"
                    step="1"
                    value={stopLoss}
                    onChange={(e) => setStopLoss(e.target.value)}
                    className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold text-rose-500 outline-none"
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
                  <span>Confirm real-money Accumulator execution on {user?.active_account?.login_id}</span>
                </label>
              )}

              {message && (
                <div
                  className="rounded-xl border p-3 font-mono-num text-xs"
                  style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
                >
                  {message}
                </div>
              )}

              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <button
                  type="button"
                  disabled={busy || isRunning}
                  onClick={() => void fireSingleAccu(openConnectModal)}
                  className="flex items-center justify-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 py-3 text-xs font-extrabold text-emerald-400 hover:bg-emerald-500/20 disabled:opacity-50"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
                  <span>Single ACCU Trade</span>
                </button>

                {isRunning ? (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      live.sessionId && void stopAiAutoTrader(live.sessionId, "growth-engine")
                    }
                    className="flex items-center justify-center gap-2 rounded-xl bg-rose-500 py-3 text-xs font-extrabold text-white"
                  >
                    <Square className="h-4 w-4 fill-current" />
                    <span>Stop Auto Accumulator</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void startAutoAccu(openConnectModal)}
                    className="flex items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-xs font-extrabold text-slate-950 hover:bg-emerald-400"
                  >
                    <Play className="h-4 w-4 fill-current" />
                    <span>Start Auto Growth Engine</span>
                  </button>
                )}
              </div>
            </div>

            {/* Session Summary Card */}
            <div
              className="flex flex-col justify-between rounded-2xl border p-6 lg:col-span-5"
              style={{ backgroundColor: "var(--ti-bg-surface)", borderColor: "var(--ti-border-subtle)" }}
            >
              <div>
                <h2 className="text-sm font-extrabold">Growth Telemetry</h2>
                <p className="mt-1 text-xs text-[var(--ti-text-secondary)]">
                  Live session P/L and tick-survival feedback from FastAPI&apos;s execution engine.
                </p>
                <p
                  className={`font-mono-num mt-6 text-4xl font-extrabold ${
                    live.netPnl > 0 ? "text-emerald-500" : live.netPnl < 0 ? "text-rose-500" : ""
                  }`}
                >
                  {live.netPnl >= 0 ? "+" : ""}
                  {live.netPnl.toFixed(2)} USD
                </p>
              </div>

              <div className="mt-6 grid grid-cols-3 gap-2 border-t pt-4 text-center" style={{ borderColor: "var(--ti-border-subtle)" }}>
                <div>
                  <p className="text-[10px] uppercase text-[var(--ti-text-muted)]">Status</p>
                  <p className="mt-0.5 text-xs font-bold capitalize">{live.status}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-[var(--ti-text-muted)]">Runs</p>
                  <p className="font-mono-num mt-0.5 text-xs font-bold">{live.tradesCount}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-[var(--ti-text-muted)]">Wins</p>
                  <p className="font-mono-num mt-0.5 text-xs font-bold text-emerald-500">
                    {live.winsCount}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <TradeJournalPanel botSlug="growth-engine" botTitle="Growth Engine" />
        </div>
      )}
    </WorkspaceShell>
  );
}
