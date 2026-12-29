"use client";

import { useEffect, useMemo, useState } from "react";
import {
  Clock,
  Info,
  Loader2,
  Pause,
  Play,
  ShieldCheck,
  SlidersHorizontal,
  Square,
  TrendingUp,
} from "lucide-react";
import {
  pauseBotSession,
  resumeBotSession,
  startAiAutoTrader,
  stopAiAutoTrader,
  type ContractKind,
} from "@/services/botApi";
import { useAuthStore } from "@/stores/authStore";
import { IDLE_BOT_LIVE, useBotStore } from "@/stores/botStore";
import { useConsoleStore } from "@/stores/consoleStore";
import { SUPPORTED_MARKETS } from "@/stores/tickStore";

export type DurationUnit = "t" | "s" | "m";
export type RecoveryStrategy = "fixed" | "martingale" | "anti_martingale";

export interface BotContractOption {
  value: ContractKind;
  label: string;
}

const DEFAULT_CONTRACT_OPTIONS: BotContractOption[] = [
  { value: "CALL", label: "Rise (CALL)" },
  { value: "PUT", label: "Fall (PUT)" },
  { value: "DIGITEVEN", label: "Digit Even" },
  { value: "DIGITODD", label: "Digit Odd" },
  { value: "DIGITDIFF", label: "Digit Differs" },
  { value: "DIGITMATCH", label: "Digit Matches" },
  { value: "DIGITOVER", label: "Digit Over" },
  { value: "DIGITUNDER", label: "Digit Under" },
];

const DURATION_PRESETS: Record<DurationUnit, { label: string; min: number; max: number; values: number[] }> = {
  t: { label: "Ticks", min: 1, max: 10, values: [1, 2, 3, 5, 10] },
  s: { label: "Seconds", min: 15, max: 300, values: [15, 30, 60, 120] },
  m: { label: "Minutes", min: 1, max: 60, values: [1, 2, 5, 15] },
};

const MULTIPLIER_PRESETS = [1.5, 2.0, 2.1, 2.5];

interface BotAutoRunnerPanelProps {
  botSlug: string;
  botTitle: string;
  mode?: "server" | "cloud_pilot";
  market: string;
  onMarketChange?: (market: string) => void;
  showMarketPicker?: boolean;
  contractOptions?: BotContractOption[];
  defaultContract?: ContractKind;
  defaultDurationUnit?: DurationUnit;
  defaultDuration?: number;
  defaultStrategy?: RecoveryStrategy;
  defaultMultiplier?: number;
  defaultMaxSteps?: number;
  barrier?: number;
  onBarrierChange?: (barrier: number) => void;
  onOpenConnectModal: () => void;
}

export function BotAutoRunnerPanel({
  botSlug,
  botTitle,
  mode = "server",
  market,
  onMarketChange,
  showMarketPicker = false,
  contractOptions = DEFAULT_CONTRACT_OPTIONS,
  defaultContract = "DIGITDIFF",
  defaultDurationUnit = "t",
  defaultDuration = 1,
  defaultStrategy = "martingale",
  defaultMultiplier = 2.1,
  defaultMaxSteps = 5,
  barrier: controlledBarrier,
  onBarrierChange,
  onOpenConnectModal,
}: BotAutoRunnerPanelProps) {
  const user = useAuthStore((s) => s.user);
  const live = useBotStore((s) => s.sessionsByBot[botSlug]) ?? IDLE_BOT_LIVE;
  const addConsoleEntry = useConsoleStore((s) => s.addEntry);

  const [contractType, setContractType] = useState<ContractKind>(defaultContract);
  const [localBarrier, setLocalBarrier] = useState<number>(controlledBarrier ?? 4);
  const [durationUnit, setDurationUnit] = useState<DurationUnit>(defaultDurationUnit);
  const [duration, setDuration] = useState<string>(String(defaultDuration));
  const [stake, setStake] = useState<string>("1.0");
  const [takeProfit, setTakeProfit] = useState<string>("10.0");
  const [stopLoss, setStopLoss] = useState<string>("10.0");
  const [strategy, setStrategy] = useState<RecoveryStrategy>(defaultStrategy);
  const [multiplier, setMultiplier] = useState<string>(String(defaultMultiplier));
  const [maxSteps, setMaxSteps] = useState<string>(String(defaultMaxSteps));
  const [confirmReal, setConfirmReal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (controlledBarrier !== undefined) {
      setLocalBarrier(controlledBarrier);
    }
  }, [controlledBarrier]);

  const activeBarrier = controlledBarrier !== undefined ? controlledBarrier : localBarrier;
  const isReal = user?.active_account?.account_type === "real";
  const isRunning = ["running", "analyzing", "open_trade"].includes(live.status);
  const isPaused = live.status === "paused";
  const isActive = isRunning || isPaused;

  const isDigitContract = contractType.startsWith("DIGIT");
  const needsBarrier = ["DIGITOVER", "DIGITUNDER", "DIGITDIFF", "DIGITMATCH"].includes(contractType);

  // Live 4-step stake recovery ladder preview
  const recoveryLadder = useMemo(() => {
    const base = Math.max(0.35, Number(stake) || 1);
    const mult = strategy === "fixed" ? 1 : Math.max(1.1, Number(multiplier) || 2.1);
    const cap = strategy === "fixed" ? 1 : Math.max(1, Math.min(10, Number(maxSteps) || 5));
    const steps: number[] = [];
    const previewCount = Math.min(4, cap);
    for (let i = 0; i < previewCount; i++) {
      steps.push(Math.round(base * Math.pow(mult, i) * 100) / 100);
    }
    let totalExposure = 0;
    for (let i = 0; i < cap; i++) {
      totalExposure += Math.round(base * Math.pow(mult, i) * 100) / 100;
    }
    return { steps, cap, totalExposure: Math.round(totalExposure * 100) / 100 };
  }, [stake, strategy, multiplier, maxSteps]);

  function handleUnitSwitch(unit: DurationUnit) {
    setDurationUnit(unit);
    const preset = DURATION_PRESETS[unit];
    const cur = Number(duration) || preset.values[0];
    if (cur < preset.min || cur > preset.max) {
      setDuration(String(preset.values[0]));
    }
  }

  function handleBarrierInput(val: number) {
    const clamped = Math.max(0, Math.min(9, val));
    setLocalBarrier(clamped);
    onBarrierChange?.(clamped);
  }

  async function handleStart() {
    if (!user) {
      onOpenConnectModal();
      return;
    }
    setError(null);

    const parsedStake = Number(stake);
    const parsedTp = Number(takeProfit);
    const parsedSl = Number(stopLoss);
    const parsedDur = Number(duration);
    const parsedMult = Number(multiplier);
    const parsedSteps = Number(maxSteps);

    if (Number.isNaN(parsedStake) || parsedStake < 0.35) {
      setError("Base Stake must be at least $0.35.");
      return;
    }
    if (Number.isNaN(parsedTp) || parsedTp <= 0) {
      setError("Target Profit (Take Profit) must be greater than $0.");
      return;
    }
    if (Number.isNaN(parsedSl) || parsedSl < parsedStake) {
      setError("Stop Loss must be greater than or equal to Base Stake.");
      return;
    }
    if (Number.isNaN(parsedDur) || parsedDur < 1) {
      setError("Duration must be at least 1.");
      return;
    }
    if (isReal && !confirmReal) {
      setError("Confirm real-account execution checkbox first.");
      return;
    }

    setBusy(true);
    try {
      await startAiAutoTrader({
        bot_slug: botSlug,
        mode,
        market,
        contract_type: contractType,
        strategy,
        stake: parsedStake,
        take_profit: parsedTp,
        stop_loss: parsedSl,
        duration: parsedDur,
        duration_unit: durationUnit,
        multiplier: strategy === "fixed" ? 1.1 : Math.max(1.1, Math.min(5, parsedMult || 2.1)),
        max_steps: strategy === "fixed" ? 1 : Math.max(1, Math.min(10, parsedSteps || 5)),
        barrier: needsBarrier ? String(activeBarrier) : undefined,
        confirm_real: isReal ? confirmReal : false,
      });
      addConsoleEntry({
        level: "success",
        category: "trades",
        message: `${botTitle} Auto Bot started · ${market} · ${contractType} (${parsedDur}${durationUnit}) · ${strategy.toUpperCase()}`,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start Auto Bot");
    } finally {
      setBusy(false);
    }
  }

  async function handleStop() {
    if (!live.sessionId || busy) return;
    setBusy(true);
    try {
      await stopAiAutoTrader(live.sessionId, botSlug);
      addConsoleEntry({
        level: "warn",
        category: "trades",
        message: `${botTitle} stopped · Net P/L ${live.netPnl >= 0 ? "+" : ""}${live.netPnl.toFixed(2)} USD`,
      });
    } finally {
      setBusy(false);
    }
  }

  async function handlePauseResume() {
    if (!live.sessionId || busy) return;
    setBusy(true);
    try {
      if (isPaused) await resumeBotSession(live.sessionId, botSlug);
      else await pauseBotSession(live.sessionId, botSlug);
    } finally {
      setBusy(false);
    }
  }

  const tpProgress =
    live.takeProfit > 0 ? Math.max(0, Math.min(100, (live.netPnl / live.takeProfit) * 100)) : 0;

  return (
    <div className="space-y-3.5 text-xs">
      {/* Live Session Banner when running/paused */}
      {isActive && (
        <div
          className="rounded-xl border border-[#FF5416]/40 bg-[#FF5416]/10 p-3 space-y-2"
        >
          <div className="flex items-center justify-between">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-extrabold text-[#FF5416]">
              <span
                className={`h-2 w-2 rounded-full ${
                  isPaused ? "bg-[#F59E0B]" : "bg-[#22C55E] animate-pulse"
                }`}
              />
              {isPaused ? "BOT PAUSED" : "AUTO BOT RUNNING"}
            </span>
            <span
              className={`font-mono-num text-sm font-extrabold ${
                live.netPnl >= 0 ? "text-[var(--ti-profit)]" : "text-[var(--ti-danger)]"
              }`}
            >
              {live.netPnl >= 0 ? "+" : ""}
              {live.netPnl.toFixed(2)} USD
            </span>
          </div>

          <div className="flex items-center justify-between text-[10.5px] text-[var(--ti-text-secondary)]">
            <span>
              Step #{live.step + 1} · Next Stake:{" "}
              <strong className="font-mono-num text-[var(--ti-text-primary)]">
                ${live.currentStake.toFixed(2)}
              </strong>
            </span>
            <span className="font-mono-num">
              {live.winsCount}W / {live.tradesCount}T
            </span>
          </div>

          <div className="h-1.5 overflow-hidden rounded-full bg-black/25">
            <div
              className="h-full rounded-full bg-gradient-to-r from-[#FF5416] to-[#22C55E] transition-all duration-300"
              style={{ width: `${tpProgress}%` }}
            />
          </div>
        </div>
      )}

      {/* Market (optional) + Contract + Barrier */}
      <div className={`grid gap-2.5 ${showMarketPicker ? "grid-cols-2" : needsBarrier ? "grid-cols-2" : "grid-cols-1"}`}>
        {showMarketPicker && (
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[var(--ti-text-secondary)]">
              Market
            </label>
            <select
              value={market}
              disabled={isActive}
              onChange={(e) => onMarketChange?.(e.target.value)}
              className="w-full rounded-xl border px-3 py-2 font-semibold outline-none disabled:opacity-50"
              style={{
                borderColor: "var(--ti-border-strong)",
                backgroundColor: "var(--ti-bg-elevated)",
              }}
            >
              {SUPPORTED_MARKETS.map((m) => (
                <option key={m.symbol} value={m.symbol}>
                  {m.label}
                </option>
              ))}
            </select>
          </div>
        )}

        <div>
          <label className="mb-1 block text-[11px] font-semibold text-[var(--ti-text-secondary)]">
            Trade Strategy / Contract
          </label>
          <select
            value={contractType}
            disabled={isActive}
            onChange={(e) => setContractType(e.target.value as ContractKind)}
            className="w-full rounded-xl border px-3 py-2 font-semibold outline-none disabled:opacity-50"
            style={{
              borderColor: "var(--ti-border-strong)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            {contractOptions.map((c) => (
              <option key={c.value} value={c.value}>
                {c.label}
              </option>
            ))}
          </select>
        </div>

        {needsBarrier && (
          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[var(--ti-text-secondary)]">
              Target Digit (0–9)
            </label>
            <input
              type="number"
              min="0"
              max="9"
              disabled={isActive}
              value={activeBarrier}
              onChange={(e) => handleBarrierInput(Number(e.target.value) || 0)}
              className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold outline-none disabled:opacity-50"
              style={{
                borderColor: "var(--ti-border-strong)",
                backgroundColor: "var(--ti-bg-elevated)",
              }}
            />
          </div>
        )}
      </div>

      {/* Trade Duration: Ticks / Seconds / Minutes */}
      <div
        className="space-y-2 rounded-xl border p-3"
        style={{
          borderColor: "var(--ti-border-subtle)",
          backgroundColor: "var(--ti-bg-elevated)",
        }}
      >
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--ti-text-primary)]">
            <Clock className="h-3.5 w-3.5 text-[#FF5416]" />
            <span>Duration</span>
          </span>

          <div
            className="flex items-center rounded-lg border p-0.5"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-surface)",
            }}
          >
            {(["t", "s", "m"] as const).map((unit) => (
              <button
                key={unit}
                type="button"
                disabled={isActive}
                onClick={() => handleUnitSwitch(unit)}
                className={`rounded-md px-2 py-1 text-[10.5px] font-bold transition ${
                  durationUnit === unit
                    ? "bg-[#FF5416] text-white"
                    : "text-[var(--ti-text-secondary)] hover:text-[var(--ti-text-primary)]"
                }`}
              >
                {DURATION_PRESETS[unit].label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-2">
          <input
            type="number"
            min={DURATION_PRESETS[durationUnit].min}
            max={DURATION_PRESETS[durationUnit].max}
            disabled={isActive}
            value={duration}
            onChange={(e) => setDuration(e.target.value)}
            className="font-mono-num w-20 rounded-lg border px-2.5 py-1.5 text-xs font-bold outline-none disabled:opacity-50"
            style={{
              borderColor: "var(--ti-border-strong)",
              backgroundColor: "var(--ti-bg-surface)",
            }}
          />
          <div className="flex flex-wrap gap-1">
            {DURATION_PRESETS[durationUnit].values.map((v) => (
              <button
                key={v}
                type="button"
                disabled={isActive}
                onClick={() => setDuration(String(v))}
                className={`rounded-lg border px-2 py-1 font-mono-num text-[10.5px] font-bold transition ${
                  Number(duration) === v
                    ? "border-[#FF5416] bg-[#FF5416]/15 text-[#FF5416]"
                    : "text-[var(--ti-text-secondary)] hover:border-[#FF5416]/40"
                }`}
                style={
                  Number(duration) === v
                    ? undefined
                    : {
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-surface)",
                      }
                }
              >
                {v}
                {durationUnit}
              </button>
            ))}
          </div>
        </div>

        {isDigitContract && durationUnit !== "t" && (
          <p className="flex items-start gap-1.5 text-[10px] leading-snug text-[#F59E0B]">
            <Info className="h-3.5 w-3.5 shrink-0 mt-0.5" />
            <span>
              Note: On live Deriv, Digit contracts execute in Ticks (1–10t). Switch contract to
              Rise/Fall for Seconds/Minutes expiry.
            </span>
          </p>
        )}
      </div>

      {/* Stake, Target Profit & Stop Loss */}
      <div className="grid grid-cols-3 gap-2">
        <div>
          <label className="mb-1 block text-[10.5px] font-semibold text-[var(--ti-text-secondary)]">
            Base Stake ($)
          </label>
          <input
            type="number"
            min="0.35"
            step="0.1"
            disabled={isActive}
            value={stake}
            onChange={(e) => setStake(e.target.value)}
            className="font-mono-num w-full rounded-xl border px-2.5 py-2 font-bold outline-none disabled:opacity-50"
            style={{
              borderColor: "var(--ti-border-strong)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          />
        </div>

        <div>
          <label className="mb-1 block text-[10.5px] font-semibold text-[var(--ti-text-secondary)]">
            Target Profit ($)
          </label>
          <input
            type="number"
            min="0.5"
            step="0.5"
            disabled={isActive}
            value={takeProfit}
            onChange={(e) => setTakeProfit(e.target.value)}
            className="font-mono-num w-full rounded-xl border px-2.5 py-2 font-bold text-[var(--ti-profit)] outline-none disabled:opacity-50"
            style={{
              borderColor: "var(--ti-border-strong)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          />
        </div>

        <div>
          <label className="mb-1 block text-[10.5px] font-semibold text-[var(--ti-text-secondary)]">
            Stop Loss ($)
          </label>
          <input
            type="number"
            min="0.35"
            step="0.5"
            disabled={isActive}
            value={stopLoss}
            onChange={(e) => setStopLoss(e.target.value)}
            className="font-mono-num w-full rounded-xl border px-2.5 py-2 font-bold text-[var(--ti-danger)] outline-none disabled:opacity-50"
            style={{
              borderColor: "var(--ti-border-strong)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          />
        </div>
      </div>

      {/* Recovery / Loss Handling Mode */}
      <div
        className="space-y-2.5 rounded-xl border p-3"
        style={{
          borderColor: "var(--ti-border-subtle)",
          backgroundColor: "var(--ti-bg-elevated)",
        }}
      >
        <div className="flex items-center justify-between">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--ti-text-primary)]">
            <SlidersHorizontal className="h-3.5 w-3.5 text-[#FF5416]" />
            <span>On-Loss Money Management</span>
          </span>
        </div>

        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              { id: "fixed", title: "Same Stake", sub: "No multiply" },
              { id: "martingale", title: "Martingale", sub: "Scale on loss" },
              { id: "anti_martingale", title: "Anti-Mart.", sub: "Scale on win" },
            ] as const
          ).map((item) => {
            const selected = strategy === item.id;
            return (
              <button
                key={item.id}
                type="button"
                disabled={isActive}
                onClick={() => setStrategy(item.id)}
                className={`rounded-xl border px-2 py-2 text-left transition ${
                  selected
                    ? "border-[#FF5416] bg-[#FF5416]/14 text-[#FF5416]"
                    : "text-[var(--ti-text-secondary)] hover:border-[#FF5416]/35"
                }`}
                style={
                  selected
                    ? undefined
                    : {
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-surface)",
                      }
                }
              >
                <div className="text-[11px] font-extrabold leading-tight">{item.title}</div>
                <div className="mt-0.5 text-[9.5px] opacity-80">{item.sub}</div>
              </button>
            );
          })}
        </div>

        {strategy !== "fixed" && (
          <div className="space-y-2 pt-1">
            <div className="grid grid-cols-2 gap-2">
              <div>
                <label className="mb-1 block text-[10px] font-semibold text-[var(--ti-text-secondary)]">
                  Multiplier (Factor)
                </label>
                <div className="flex items-center gap-1.5">
                  <input
                    type="number"
                    min="1.1"
                    max="5"
                    step="0.1"
                    disabled={isActive}
                    value={multiplier}
                    onChange={(e) => setMultiplier(e.target.value)}
                    className="font-mono-num w-full rounded-lg border px-2.5 py-1.5 text-xs font-bold outline-none disabled:opacity-50"
                    style={{
                      borderColor: "var(--ti-border-strong)",
                      backgroundColor: "var(--ti-bg-surface)",
                    }}
                  />
                  <span className="font-mono-num text-[11px] font-bold text-[#FF5416]">x</span>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-[10px] font-semibold text-[var(--ti-text-secondary)]">
                  Max Recovery Steps
                </label>
                <input
                  type="number"
                  min="1"
                  max="10"
                  disabled={isActive}
                  value={maxSteps}
                  onChange={(e) => setMaxSteps(e.target.value)}
                  className="font-mono-num w-full rounded-lg border px-2.5 py-1.5 text-xs font-bold outline-none disabled:opacity-50"
                  style={{
                    borderColor: "var(--ti-border-strong)",
                    backgroundColor: "var(--ti-bg-surface)",
                  }}
                />
              </div>
            </div>

            <div className="flex flex-wrap gap-1">
              {MULTIPLIER_PRESETS.map((m) => (
                <button
                  key={m}
                  type="button"
                  disabled={isActive}
                  onClick={() => setMultiplier(String(m))}
                  className={`rounded-md border px-2 py-0.5 font-mono-num text-[10px] font-bold transition ${
                    Number(multiplier) === m
                      ? "border-[#FF5416] bg-[#FF5416]/15 text-[#FF5416]"
                      : "text-[var(--ti-text-muted)]"
                  }`}
                  style={
                    Number(multiplier) === m
                      ? undefined
                      : {
                          borderColor: "var(--ti-border-subtle)",
                          backgroundColor: "var(--ti-bg-surface)",
                        }
                  }
                >
                  {m}x
                </button>
              ))}
            </div>

            {/* Live Stake Recovery Ladder Preview */}
            <div
              className="rounded-lg border px-2.5 py-2 text-[10px]"
              style={{
                borderColor: "var(--ti-border-subtle)",
                backgroundColor: "var(--ti-bg-surface)",
              }}
            >
              <div className="flex items-center justify-between text-[var(--ti-text-secondary)]">
                <span className="inline-flex items-center gap-1 font-semibold">
                  <TrendingUp className="h-3 w-3 text-[#FF5416]" />
                  <span>Recovery Stake Sequence</span>
                </span>
                <span className="font-mono-num font-bold text-[var(--ti-text-primary)]">
                  Max {recoveryLadder.cap}-step risk: ${recoveryLadder.totalExposure.toFixed(2)}
                </span>
              </div>
              <div className="mt-1 font-mono-num font-bold text-[#FF5416]">
                {recoveryLadder.steps.map((s, idx) => `S${idx + 1}: $${s.toFixed(2)}`).join(" → ")}
                {recoveryLadder.cap > 4 ? " → ..." : ""}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Real-account safety confirmation */}
      {isReal && (
        <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-[#FF5416]/40 bg-[#FF5416]/10 p-2.5 text-[11px] text-[#FF6B35]">
          <input
            type="checkbox"
            checked={confirmReal}
            onChange={(e) => setConfirmReal(e.target.checked)}
            className="mt-0.5 accent-[#FF5416]"
          />
          <span>
            Confirm live funds execution on <strong>{user?.active_account?.login_id}</strong>
          </span>
        </label>
      )}

      {error && (
        <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-2.5 text-xs text-[#EF4444]">
          {error}
        </div>
      )}

      {/* Run / Pause / Stop Buttons */}
      {isActive ? (
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => void handlePauseResume()}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-[#F59E0B]/45 bg-[#F59E0B]/15 py-3 text-xs font-extrabold text-[#F59E0B] transition hover:bg-[#F59E0B]/25 disabled:opacity-50"
          >
            {isPaused ? <Play className="h-4 w-4 fill-current" /> : <Pause className="h-4 w-4" />}
            <span>{isPaused ? "Resume Bot" : "Pause Bot"}</span>
          </button>

          <button
            type="button"
            disabled={busy}
            onClick={() => void handleStop()}
            className="flex items-center justify-center gap-1.5 rounded-xl bg-[#EF4444] py-3 text-xs font-extrabold text-white shadow-md transition hover:brightness-110 disabled:opacity-50"
          >
            <Square className="h-4 w-4 fill-current" />
            <span>Stop Bot</span>
          </button>
        </div>
      ) : (
        <button
          type="button"
          disabled={busy}
          onClick={() => void handleStart()}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6B35] via-[#FF5416] to-[#DC2626] py-3 text-sm font-extrabold text-white shadow-[0_10px_28px_-6px_rgba(255,84,22,0.55)] transition hover:brightness-110 disabled:opacity-50 cursor-pointer"
        >
          {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4 fill-current" />}
          <span>{mode === "cloud_pilot" ? `Deploy ${botTitle}` : `Run ${botTitle} Bot`}</span>
        </button>
      )}

      <p className="flex items-center justify-center gap-1.5 text-[10px] text-[var(--ti-text-muted)]">
        <ShieldCheck className="h-3 w-3 text-[var(--ti-profit)]" />
        <span>Auto-stops immediately when Target Profit or Stop Loss is reached.</span>
      </p>
    </div>
  );
}
