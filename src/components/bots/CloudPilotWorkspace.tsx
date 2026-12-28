"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Cloud, Loader2, Pause, Play, Server, Square } from "lucide-react";
import {
  pauseBotSession,
  resumeBotSession,
  startAiAutoTrader,
  stopAiAutoTrader,
  type ContractKind,
} from "@/services/botApi";
import { useAuthStore } from "@/stores/authStore";
import { useBotStore } from "@/stores/botStore";
import { useConsoleStore } from "@/stores/consoleStore";
import { SUPPORTED_MARKETS } from "@/stores/tickStore";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { TradeJournalPanel } from "@/components/trading/TradeJournalPanel";

export function CloudPilotWorkspace() {
  const user = useAuthStore((s) => s.user);
  const { live } = useBotStore();
  const addConsoleEntry = useConsoleStore((s) => s.addEntry);

  const [market, setMarket] = useState("1HZ100V");
  const [contractType, setContractType] = useState<ContractKind>("CALL");
  const [strategy, setStrategy] = useState<"martingale" | "fixed" | "anti_martingale">("martingale");
  const [stake, setStake] = useState("1.0");
  const [takeProfit, setTakeProfit] = useState("12.0");
  const [stopLoss, setStopLoss] = useState("15.0");
  const [multiplier, setMultiplier] = useState("2.1");
  const [maxSteps, setMaxSteps] = useState("4");
  const [confirmReal, setConfirmReal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isRunning = ["running", "analyzing", "open_trade"].includes(live.status);
  const isPaused = live.status === "paused";
  const isActive = isRunning || isPaused;
  const isReal = user?.active_account?.account_type === "real";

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
      setError("Check stake (>= $0.35), Take Profit, and Stop Loss (>= Stake).");
      return;
    }
    if (isReal && !confirmReal) {
      setError("Confirm real-account execution before launching Cloud Pilot.");
      return;
    }
    setBusy(true);
    try {
      await startAiAutoTrader({
        bot_slug: "cloud-pilot",
        mode: "cloud_pilot",
        market,
        contract_type: contractType,
        strategy,
        stake: s,
        take_profit: tp,
        stop_loss: sl,
        duration: 5,
        duration_unit: "t",
        multiplier: Number(multiplier) || 2.1,
        max_steps: Number(maxSteps) || 4,
        confirm_real: isReal ? confirmReal : false,
      });
      addConsoleEntry({
        level: "success",
        category: "trades",
        message: `Cloud Pilot launched server-side on ${market} (${contractType})`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start Cloud Pilot");
    } finally {
      setBusy(false);
    }
  }

  async function handlePauseResume() {
    if (!live.sessionId) return;
    setBusy(true);
    try {
      if (isPaused) await resumeBotSession(live.sessionId);
      else await pauseBotSession(live.sessionId);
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
                <Cloud className="h-5 w-5 text-emerald-500" />
                <h1 className="text-xl font-extrabold tracking-tight">Cloud Pilot</h1>
                <span className="rounded-md bg-sky-500/15 px-2 py-0.5 text-[10px] font-bold text-sky-400">
                  SERVER-SIDE 24/7
                </span>
              </div>
              <p className="text-xs text-[var(--ti-text-secondary)]">
                Runs persistently on FastAPI so trading continues even after you close this browser tab.
              </p>
            </div>
          </div>

          <div
            className="flex items-center gap-2.5 rounded-xl border border-sky-500/30 bg-sky-500/10 px-4 py-2.5 text-xs text-sky-300"
          >
            <Server className="h-4 w-4 shrink-0" />
            <span>
              Cloud Pilot executes directly inside the backend async engine with atomic Take-Profit &amp; Stop-Loss enforcement. Use Pause/Resume/Stop anytime.
            </span>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Config */}
            <div
              className="space-y-4 rounded-2xl border p-6 lg:col-span-7"
              style={{ backgroundColor: "var(--ti-bg-surface)", borderColor: "var(--ti-border-subtle)" }}
            >
              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">Market</label>
                  <select
                    value={market}
                    disabled={isActive}
                    onChange={(e) => setMarket(e.target.value)}
                    className="w-full rounded-xl border px-3 py-2 font-semibold outline-none disabled:opacity-50"
                    style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
                  >
                    {SUPPORTED_MARKETS.map((m) => (
                      <option key={m.symbol} value={m.symbol}>
                        {m.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">Contract Type</label>
                  <select
                    value={contractType}
                    disabled={isActive}
                    onChange={(e) => setContractType(e.target.value as ContractKind)}
                    className="w-full rounded-xl border px-3 py-2 font-semibold outline-none disabled:opacity-50"
                    style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
                  >
                    <option value="CALL">Rise (CALL)</option>
                    <option value="PUT">Fall (PUT)</option>
                    <option value="DIGITEVEN">Digit Even</option>
                    <option value="DIGITODD">Digit Odd</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">Stake ($)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.35"
                    disabled={isActive}
                    value={stake}
                    onChange={(e) => setStake(e.target.value)}
                    className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold outline-none disabled:opacity-50"
                    style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">Take Profit ($)</label>
                  <input
                    type="number"
                    step="0.5"
                    disabled={isActive}
                    value={takeProfit}
                    onChange={(e) => setTakeProfit(e.target.value)}
                    className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold text-emerald-500 outline-none disabled:opacity-50"
                    style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">Stop Loss ($)</label>
                  <input
                    type="number"
                    step="0.5"
                    disabled={isActive}
                    value={stopLoss}
                    onChange={(e) => setStopLoss(e.target.value)}
                    className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold text-rose-500 outline-none disabled:opacity-50"
                    style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 text-xs">
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">Strategy</label>
                  <select
                    value={strategy}
                    disabled={isActive}
                    onChange={(e) =>
                      setStrategy(e.target.value as "martingale" | "fixed" | "anti_martingale")
                    }
                    className="w-full rounded-xl border px-3 py-2 font-semibold outline-none disabled:opacity-50"
                    style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
                  >
                    <option value="martingale">Martingale</option>
                    <option value="fixed">Fixed Stake</option>
                    <option value="anti_martingale">Anti-Martingale</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">Multiplier</label>
                  <input
                    type="number"
                    step="0.1"
                    disabled={isActive}
                    value={multiplier}
                    onChange={(e) => setMultiplier(e.target.value)}
                    className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold outline-none disabled:opacity-50"
                    style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">Max Steps</label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    disabled={isActive}
                    value={maxSteps}
                    onChange={(e) => setMaxSteps(e.target.value)}
                    className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold outline-none disabled:opacity-50"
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
                  <span>Confirm real-money Cloud Pilot execution on {user?.active_account?.login_id}</span>
                </label>
              )}

              {error && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-2.5 text-xs text-rose-400">
                  {error}
                </div>
              )}

              {isActive ? (
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handlePauseResume()}
                    className="flex items-center justify-center gap-2 rounded-xl border border-amber-500/45 bg-amber-500/15 py-3 text-xs font-extrabold text-amber-400 hover:bg-amber-500/25"
                  >
                    {isPaused ? <Play className="h-4 w-4 fill-current" /> : <Pause className="h-4 w-4" />}
                    <span>{isPaused ? "Resume Pilot" : "Pause Pilot"}</span>
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void handleStop()}
                    className="flex items-center justify-center gap-2 rounded-xl bg-rose-500 py-3 text-xs font-extrabold text-white hover:bg-rose-400"
                  >
                    <Square className="h-4 w-4 fill-current" />
                    <span>Stop Pilot</span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleStart(openConnectModal)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-extrabold text-slate-950 hover:bg-emerald-400"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4 fill-current" />}
                  <span>Deploy Cloud Pilot</span>
                </button>
              )}
            </div>

            {/* Live Cloud Monitor */}
            <div
              className="flex flex-col justify-between rounded-2xl border p-6 lg:col-span-5"
              style={{ backgroundColor: "var(--ti-bg-surface)", borderColor: "var(--ti-border-subtle)" }}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold">Cloud Run Monitor</h2>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                      isPaused
                        ? "bg-amber-500/15 text-amber-400"
                        : isRunning
                        ? "bg-emerald-500/15 text-emerald-400"
                        : "bg-white/5 text-[var(--ti-text-secondary)]"
                    }`}
                  >
                    {live.status}
                  </span>
                </div>
                <p
                  className={`font-mono-num mt-6 text-4xl font-extrabold ${
                    live.netPnl > 0 ? "text-emerald-500" : live.netPnl < 0 ? "text-rose-500" : ""
                  }`}
                >
                  {live.netPnl >= 0 ? "+" : ""}
                  {live.netPnl.toFixed(2)} USD
                </p>
                <p className="mt-1 text-xs text-[var(--ti-text-secondary)]">
                  Target: +${live.takeProfit.toFixed(2)} &bull; Stop Limit: -${live.stopLoss.toFixed(2)}
                </p>
              </div>

              <div className="mt-6 grid grid-cols-3 gap-2 border-t pt-4 text-center" style={{ borderColor: "var(--ti-border-subtle)" }}>
                <div>
                  <p className="text-[10px] uppercase text-[var(--ti-text-muted)]">Step</p>
                  <p className="font-mono-num mt-0.5 text-xs font-bold">#{live.step + 1}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-[var(--ti-text-muted)]">Trades</p>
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

          <TradeJournalPanel />
        </div>
      )}
    </WorkspaceShell>
  );
}
