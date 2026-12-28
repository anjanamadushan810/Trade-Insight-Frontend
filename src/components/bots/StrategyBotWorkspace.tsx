"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Crosshair, Loader2, Play, ShieldCheck, Square, Target } from "lucide-react";
import { startAiAutoTrader, stopAiAutoTrader, type ContractKind } from "@/services/botApi";
import { useAuthStore } from "@/stores/authStore";
import { useBotStore } from "@/stores/botStore";
import { useConsoleStore } from "@/stores/consoleStore";
import { SUPPORTED_MARKETS } from "@/stores/tickStore";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { TradeJournalPanel } from "@/components/trading/TradeJournalPanel";

type BotMode = "strategy-vault" | "precision-strike" | "precision-classic";

interface StrategyPreset {
  id: string;
  name: string;
  risk: "low" | "medium" | "high";
  contract: ContractKind;
  barrier?: string;
  strategy: "martingale" | "fixed" | "anti_martingale";
  multiplier: number;
  maxSteps: number;
  duration: number;
  summary: string;
}

const VAULT_STRATEGIES: StrategyPreset[] = [
  { id: "diff-shield", name: "1. Differs Shield", risk: "low", contract: "DIGITDIFF", barrier: "4", strategy: "fixed", multiplier: 1.5, maxSteps: 2, duration: 1, summary: "High win-rate Digit Differs without aggressive martingale." },
  { id: "even-odd-flow", name: "2. Even/Odd Flow", risk: "medium", contract: "DIGITEVEN", strategy: "martingale", multiplier: 2.1, maxSteps: 5, duration: 1, summary: "Balanced parity runner with step-capped recovery." },
  { id: "over2-safe", name: "3. Over 2 Steady", risk: "low", contract: "DIGITOVER", barrier: "2", strategy: "martingale", multiplier: 2.4, maxSteps: 4, duration: 1, summary: "70% base probability Over 2 setup." },
  { id: "under7-safe", name: "4. Under 7 Steady", risk: "low", contract: "DIGITUNDER", barrier: "7", strategy: "martingale", multiplier: 2.4, maxSteps: 4, duration: 1, summary: "70% base probability Under 7 setup." },
  { id: "rise-trend", name: "5. Rise Trend Rider", risk: "medium", contract: "CALL", strategy: "anti_martingale", multiplier: 1.8, maxSteps: 4, duration: 5, summary: "Compounds winning streaks on 5-tick Rise contracts." },
  { id: "fall-trend", name: "6. Fall Trend Rider", risk: "medium", contract: "PUT", strategy: "anti_martingale", multiplier: 1.8, maxSteps: 4, duration: 5, summary: "Compounds winning streaks on 5-tick Fall contracts." },
  { id: "over4-balanced", name: "7. Over 4 Balanced", risk: "medium", contract: "DIGITOVER", barrier: "4", strategy: "martingale", multiplier: 2.1, maxSteps: 5, duration: 1, summary: "50/50 payout profile with standard martingale." },
  { id: "match-sniper", name: "8. Match Sniper", risk: "high", contract: "DIGITMATCH", barrier: "7", strategy: "fixed", multiplier: 1.2, maxSteps: 6, duration: 1, summary: "High-payout (~9.8x) targeted digit match hunting." },
  { id: "odd-scalper", name: "9. Odd Scalper Pro", risk: "high", contract: "DIGITODD", strategy: "martingale", multiplier: 2.2, maxSteps: 6, duration: 1, summary: "Rapid 1-tick Odd execution with 6-step cap." },
];

const MODE_INFO: Record<
  BotMode,
  { title: string; badge: string; subtitle: string; icon: React.ComponentType<{ className?: string }> }
> = {
  "strategy-vault": {
    title: "Strategy Vault",
    badge: "9 BUILT-IN MODES",
    subtitle: "Pick from 9 curated digit and price-action strategies inside one unified runner.",
    icon: ShieldCheck,
  },
  "precision-strike": {
    title: "Precision Strike",
    badge: "PRO SNIPER",
    subtitle: "High-precision automated digit bot with configurable martingale cap and TP/SL.",
    icon: Crosshair,
  },
  "precision-classic": {
    title: "Precision Classic",
    badge: "CLASSIC",
    subtitle: "Streamlined classic digit recovery bot engineered for steady session targets.",
    icon: Target,
  },
};

export function StrategyBotWorkspace({ mode }: { mode: BotMode }) {
  const info = MODE_INFO[mode];
  const Icon = info.icon;

  const user = useAuthStore((s) => s.user);
  const { live } = useBotStore();
  const addConsoleEntry = useConsoleStore((s) => s.addEntry);

  const initialPreset =
    mode === "precision-strike"
      ? VAULT_STRATEGIES[7]
      : mode === "precision-classic"
      ? VAULT_STRATEGIES[2]
      : VAULT_STRATEGIES[0];

  const [selectedPresetId, setSelectedPresetId] = useState(initialPreset.id);
  const [market, setMarket] = useState("1HZ100V");
  const [contractType, setContractType] = useState<ContractKind>(initialPreset.contract);
  const [strategy, setStrategy] = useState<"martingale" | "fixed" | "anti_martingale">(
    initialPreset.strategy
  );
  const [barrier, setBarrier] = useState(initialPreset.barrier ?? "4");
  const [stake, setStake] = useState("1.0");
  const [takeProfit, setTakeProfit] = useState("10.0");
  const [stopLoss, setStopLoss] = useState("10.0");
  const [multiplier, setMultiplier] = useState(String(initialPreset.multiplier));
  const [maxSteps, setMaxSteps] = useState(String(initialPreset.maxSteps));
  const [confirmReal, setConfirmReal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isRunning = ["running", "analyzing", "open_trade"].includes(live.status);
  const isReal = user?.active_account?.account_type === "real";
  const needsBarrier = ["DIGITOVER", "DIGITUNDER", "DIGITDIFF", "DIGITMATCH"].includes(contractType);

  function applyPreset(p: StrategyPreset) {
    setSelectedPresetId(p.id);
    setContractType(p.contract);
    setStrategy(p.strategy);
    if (p.barrier !== undefined) setBarrier(p.barrier);
    setMultiplier(String(p.multiplier));
    setMaxSteps(String(p.maxSteps));
  }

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
      setError("Confirm real-account execution checkbox first.");
      return;
    }
    setBusy(true);
    try {
      await startAiAutoTrader({
        bot_slug: mode,
        market,
        contract_type: contractType,
        strategy,
        stake: s,
        take_profit: tp,
        stop_loss: sl,
        duration: contractType === "CALL" || contractType === "PUT" ? 5 : 1,
        duration_unit: "t",
        multiplier: Number(multiplier) || 2.1,
        max_steps: Number(maxSteps) || 5,
        barrier: needsBarrier ? barrier : undefined,
        confirm_real: isReal ? confirmReal : false,
      });
      addConsoleEntry({
        level: "success",
        category: "trades",
        message: `${info.title} started (${market} · ${contractType})`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start bot");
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
                <Icon className="h-5 w-5 text-emerald-500" />
                <h1 className="text-xl font-extrabold tracking-tight">{info.title}</h1>
                <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-400">
                  {info.badge}
                </span>
              </div>
              <p className="text-xs text-[var(--ti-text-secondary)]">{info.subtitle}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            {/* Strategy Presets Grid (especially rich for Strategy Vault 9-in-1) */}
            <div className="space-y-3 xl:col-span-7">
              <h2 className="text-sm font-extrabold">
                {mode === "strategy-vault" ? "9 Built-In Strategy Presets" : "Strategy Profiles"}
              </h2>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {VAULT_STRATEGIES.map((p) => {
                  const active = selectedPresetId === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => applyPreset(p)}
                      className={`flex flex-col justify-between gap-2 rounded-2xl border p-3.5 text-left transition ${
                        active ? "border-emerald-500/60 bg-emerald-500/10" : "hover:border-emerald-500/35"
                      }`}
                      style={
                        active
                          ? undefined
                          : { borderColor: "var(--ti-border-subtle)", backgroundColor: "var(--ti-bg-surface)" }
                      }
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-extrabold">{p.name}</span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                            p.risk === "low"
                              ? "bg-emerald-500/15 text-emerald-400"
                              : p.risk === "high"
                              ? "bg-rose-500/15 text-rose-400"
                              : "bg-amber-500/15 text-amber-400"
                          }`}
                        >
                          {p.risk}
                        </span>
                      </div>
                      <p className="text-[11px] leading-snug text-[var(--ti-text-secondary)]">
                        {p.summary}
                      </p>
                      <span className="font-mono-num text-[10px] font-semibold text-emerald-400">
                        {p.contract} {p.barrier ?? ""} &bull; {p.strategy}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Runner Controls */}
            <div
              className="space-y-4 rounded-2xl border p-5 xl:col-span-5"
              style={{ backgroundColor: "var(--ti-bg-surface)", borderColor: "var(--ti-border-subtle)" }}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold">Bot Execution Console</h2>
                <span
                  className={`font-mono-num text-sm font-extrabold ${
                    live.netPnl >= 0 ? "text-emerald-500" : "text-rose-500"
                  }`}
                >
                  P/L: {live.netPnl >= 0 ? "+" : ""}
                  {live.netPnl.toFixed(2)} USD
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">Market</label>
                  <select
                    value={market}
                    onChange={(e) => setMarket(e.target.value)}
                    className="w-full rounded-xl border px-3 py-2 font-semibold outline-none"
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
                  <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">Contract</label>
                  <select
                    value={contractType}
                    onChange={(e) => setContractType(e.target.value as ContractKind)}
                    className="w-full rounded-xl border px-3 py-2 font-semibold outline-none"
                    style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
                  >
                    <option value="DIGITDIFF">Differs</option>
                    <option value="DIGITMATCH">Matches</option>
                    <option value="DIGITOVER">Over</option>
                    <option value="DIGITUNDER">Under</option>
                    <option value="DIGITEVEN">Even</option>
                    <option value="DIGITODD">Odd</option>
                    <option value="CALL">Rise</option>
                    <option value="PUT">Fall</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-xs">
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">Stake ($)</label>
                  <input
                    type="number"
                    step="0.1"
                    min="0.35"
                    value={stake}
                    onChange={(e) => setStake(e.target.value)}
                    className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold outline-none"
                    style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">Take Profit</label>
                  <input
                    type="number"
                    step="0.5"
                    value={takeProfit}
                    onChange={(e) => setTakeProfit(e.target.value)}
                    className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold text-emerald-500 outline-none"
                    style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">Stop Loss</label>
                  <input
                    type="number"
                    step="0.5"
                    value={stopLoss}
                    onChange={(e) => setStopLoss(e.target.value)}
                    className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold text-rose-500 outline-none"
                    style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2.5 text-xs">
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">Barrier</label>
                  <input
                    type="number"
                    min="0"
                    max="9"
                    disabled={!needsBarrier}
                    value={barrier}
                    onChange={(e) => setBarrier(e.target.value)}
                    className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold outline-none disabled:opacity-40"
                    style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">Multiplier</label>
                  <input
                    type="number"
                    step="0.1"
                    value={multiplier}
                    onChange={(e) => setMultiplier(e.target.value)}
                    className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold outline-none"
                    style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">Max Steps</label>
                  <input
                    type="number"
                    min="1"
                    max="10"
                    value={maxSteps}
                    onChange={(e) => setMaxSteps(e.target.value)}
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

              {error && (
                <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-2.5 text-xs text-rose-400">
                  {error}
                </div>
              )}

              {isRunning ? (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleStop()}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-rose-500 py-3 text-sm font-extrabold text-white"
                >
                  <Square className="h-4 w-4 fill-current" />
                  <span>Stop {info.title} ({live.tradesCount} trades)</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleStart(openConnectModal)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-extrabold text-slate-950 hover:bg-emerald-400"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4 fill-current" />}
                  <span>Launch {info.title}</span>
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
