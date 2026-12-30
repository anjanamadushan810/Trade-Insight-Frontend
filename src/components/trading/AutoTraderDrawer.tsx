"use client";

import { useEffect, useState } from "react";
import { AlertTriangle, Clock, Loader2, Play, ShieldCheck, X } from "lucide-react";
import { startAiAutoTrader } from "@/services/botApi";
import {
  computeMaxFeasibleSteps,
  getContractProfitFactor,
  getSuggestedMultiplier,
  MAX_DERIV_STAKE,
  MAX_RECOVERY_STEPS_UI,
} from "@/lib/recoveryMath";
import { useAuthStore } from "@/stores/authStore";
import { IDLE_BOT_LIVE, useBotStore } from "@/stores/botStore";
import { useConsoleStore } from "@/stores/consoleStore";
import { SUPPORTED_MARKETS, useTickStore } from "@/stores/tickStore";
import type { DurationUnit } from "@/components/trading/BotAutoRunnerPanel";
import { SmartRecoveryControl } from "@/components/trading/SmartRecoveryControl";

interface AutoTraderDrawerProps {
  open: boolean;
  onClose: () => void;
  defaultStake: number;
  defaultTakeProfit: number;
  defaultStopLoss: number;
}

export function AutoTraderDrawer({
  open,
  onClose,
  defaultStake,
  defaultTakeProfit,
  defaultStopLoss,
}: AutoTraderDrawerProps) {
  const user = useAuthStore((s) => s.user);
  const live = useBotStore((s) => s.sessionsByBot["ai-auto-trader"]) ?? IDLE_BOT_LIVE;
  const currentSymbol = useTickStore((s) => s.symbol);
  const addConsoleEntry = useConsoleStore((s) => s.addEntry);

  const [market, setMarket] = useState(currentSymbol || "1HZ100V");
  const [contractType, setContractType] = useState<"CALL" | "PUT" | "DIGITEVEN" | "DIGITODD">("CALL");
  const [strategy, setStrategy] = useState<"martingale" | "fixed" | "anti_martingale">("martingale");
  const [stake, setStake] = useState(String(defaultStake));
  const [takeProfit, setTakeProfit] = useState(String(defaultTakeProfit));
  const [stopLoss, setStopLoss] = useState(String(defaultStopLoss));
  const [durationUnit, setDurationUnit] = useState<DurationUnit>("t");
  const [duration, setDuration] = useState("5");
  const [multiplier, setMultiplier] = useState("2.05");
  const [autoMatchMult, setAutoMatchMult] = useState(true);
  const [maxSteps, setMaxSteps] = useState("5");
  const [confirmReal, setConfirmReal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isActiveSession = ["running", "analyzing", "open_trade", "paused"].includes(live.status);
  const profitFactor = getContractProfitFactor(contractType);
  const suggestedMult = getSuggestedMultiplier(profitFactor);

  useEffect(() => {
    if (autoMatchMult) {
      setMultiplier(suggestedMult.toFixed(2));
    }
  }, [autoMatchMult, suggestedMult]);

  useEffect(() => {
    if (!open || isActiveSession) return;
    setMarket(currentSymbol || "1HZ100V");
    setStake(String(defaultStake));
    setTakeProfit(String(defaultTakeProfit));
    setStopLoss(String(defaultStopLoss));
    setError(null);
  }, [open, isActiveSession, currentSymbol, defaultStake, defaultTakeProfit, defaultStopLoss]);

  if (!open) return null;

  const isReal = user?.active_account?.account_type === "real";

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    const parsedStake = Number(stake);
    const parsedTp = Number(takeProfit);
    const parsedSl = Number(stopLoss);
    const parsedDur = Number(duration);
    const parsedMult = Number(multiplier);
    const parsedSteps = Number(maxSteps);

    if (Number.isNaN(parsedStake) || parsedStake < 0.35) {
      setError("Base stake must be at least $0.35.");
      return;
    }
    if (Number.isNaN(parsedTp) || parsedTp <= 0 || Number.isNaN(parsedSl) || parsedSl < parsedStake) {
      setError("Take Profit must be > 0 and Stop Loss must be >= Base Stake.");
      return;
    }
    if (isReal && !confirmReal) {
      setError("Confirm real-account execution before starting.");
      return;
    }

    setSubmitting(true);
    try {
      await startAiAutoTrader({
        bot_slug: "ai-auto-trader",
        market,
        contract_type: contractType,
        strategy,
        stake: parsedStake,
        take_profit: parsedTp,
        stop_loss: parsedSl,
        duration: parsedDur,
        duration_unit: durationUnit,
        multiplier: strategy === "fixed" ? 1.1 : Math.max(1.0, Math.min(50, parsedMult || suggestedMult)),
        max_steps: (() => {
          if (strategy === "fixed") return 1;
          const requested = Math.max(1, Math.min(MAX_RECOVERY_STEPS_UI, Math.round(parsedSteps || 5)));
          if (strategy !== "martingale") return requested;
          const mult = Math.max(1.0, Math.min(50, parsedMult || suggestedMult));
          const cap = computeMaxFeasibleSteps(
            parsedStake,
            mult,
            profitFactor,
            autoMatchMult || mult >= suggestedMult - 0.05,
            MAX_DERIV_STAKE
          ).maxFeasibleSteps;
          return Math.min(requested, cap);
        })(),
        confirm_real: isReal ? confirmReal : false,
      });
      addConsoleEntry({
        level: "success",
        category: "trades",
        message: `Launched AI Auto Trader on ${market} (${contractType} · ${parsedDur}${durationUnit} · ${strategy})`,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to start AI Auto Trader");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/65 backdrop-blur-xs">
      <div
        className="flex h-full w-full max-w-md flex-col border-l shadow-2xl"
        style={{
          backgroundColor: "var(--ti-bg-surface)",
          borderColor: "var(--ti-border-strong)",
        }}
      >
        {/* Header */}
        <div
          className="flex items-center justify-between border-b px-5 py-4"
          style={{ borderColor: "var(--ti-border-subtle)" }}
        >
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#FF5416]/15 text-[#FF5416]">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold">AI Auto Trader Settings</h2>
              <p className="text-[11px] text-[var(--ti-text-secondary)]">
                Account: {user?.active_account?.login_id ?? "—"} ({isReal ? "REAL LIVE" : "DEMO"})
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-[var(--ti-text-muted)] hover:bg-white/10"
            aria-label="Close drawer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={(e) => void handleSubmit(e)} className="flex-1 space-y-4 overflow-y-auto p-5 text-xs">
          {isReal && (
            <div className="rounded-xl border border-[#FF5416]/45 bg-[#FF5416]/10 p-3 text-[#FF6B35]">
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>Real Account Execution Mode</span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed">
                Trades execute on live funds ({user?.active_account?.login_id}). Double-check Stop Loss and Max Steps.
              </p>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[var(--ti-text-secondary)]">
                Market
              </label>
              <select
                value={market}
                onChange={(e) => setMarket(e.target.value)}
                className="w-full rounded-xl border px-3 py-2 font-semibold outline-none focus:border-[#FF5416]"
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

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[var(--ti-text-secondary)]">
                Contract Type
              </label>
              <select
                value={contractType}
                onChange={(e) =>
                  setContractType(e.target.value as "CALL" | "PUT" | "DIGITEVEN" | "DIGITODD")
                }
                className="w-full rounded-xl border px-3 py-2 font-semibold outline-none focus:border-[#FF5416]"
                style={{
                  borderColor: "var(--ti-border-strong)",
                  backgroundColor: "var(--ti-bg-elevated)",
                }}
              >
                <option value="CALL">Rise (CALL)</option>
                <option value="PUT">Fall (PUT)</option>
                <option value="DIGITEVEN">Digit Even</option>
                <option value="DIGITODD">Digit Odd</option>
              </select>
            </div>
          </div>

          {/* Duration Unit + Value */}
          <div
            className="space-y-2 rounded-xl border p-3"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            <div className="flex items-center justify-between">
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold">
                <Clock className="h-3.5 w-3.5 text-[#FF5416]" />
                <span>Duration Unit</span>
              </span>
              <div className="flex gap-1">
                {(
                  [
                    { id: "t", label: "Ticks" },
                    { id: "s", label: "Seconds" },
                    { id: "m", label: "Minutes" },
                  ] as const
                ).map((u) => (
                  <button
                    key={u.id}
                    type="button"
                    onClick={() => setDurationUnit(u.id)}
                    className={`rounded-md px-2 py-1 text-[10.5px] font-bold ${
                      durationUnit === u.id
                        ? "bg-[#FF5416] text-white"
                        : "text-[var(--ti-text-secondary)]"
                    }`}
                  >
                    {u.label}
                  </button>
                ))}
              </div>
            </div>
            <input
              type="number"
              min="1"
              max={durationUnit === "t" ? 10 : durationUnit === "s" ? 300 : 60}
              value={duration}
              onChange={(e) => setDuration(e.target.value)}
              className="font-mono-num w-full rounded-lg border px-3 py-1.5 font-bold outline-none focus:border-[#FF5416]"
              style={{
                borderColor: "var(--ti-border-strong)",
                backgroundColor: "var(--ti-bg-surface)",
              }}
            />
          </div>

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[var(--ti-text-secondary)]">
              On-Loss Money Management
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "martingale", label: "Martingale" },
                  { id: "fixed", label: "Same Stake" },
                  { id: "anti_martingale", label: "Anti-Mart." },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStrategy(item.id)}
                  className={`rounded-xl border px-2.5 py-2 font-semibold transition ${
                    strategy === item.id
                      ? "border-[#FF5416] bg-[#FF5416]/15 text-[#FF5416]"
                      : "text-[var(--ti-text-secondary)]"
                  }`}
                  style={
                    strategy === item.id
                      ? undefined
                      : {
                          borderColor: "var(--ti-border-subtle)",
                          backgroundColor: "var(--ti-bg-elevated)",
                        }
                  }
                >
                  {item.label}
                </button>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[var(--ti-text-secondary)]">
                Base Stake ($)
              </label>
              <input
                type="number"
                step="0.01"
                min="0.35"
                value={stake}
                onChange={(e) => setStake(e.target.value)}
                className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold outline-none focus:border-[#FF5416]"
                style={{
                  borderColor: "var(--ti-border-strong)",
                  backgroundColor: "var(--ti-bg-elevated)",
                }}
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[var(--ti-text-secondary)]">
                Target ($)
              </label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                value={takeProfit}
                onChange={(e) => setTakeProfit(e.target.value)}
                className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold text-[var(--ti-profit)] outline-none focus:border-[#FF5416]"
                style={{
                  borderColor: "var(--ti-border-strong)",
                  backgroundColor: "var(--ti-bg-elevated)",
                }}
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[var(--ti-text-secondary)]">
                Stop Loss ($)
              </label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                value={stopLoss}
                onChange={(e) => setStopLoss(e.target.value)}
                className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold text-[var(--ti-danger)] outline-none focus:border-[#FF5416]"
                style={{
                  borderColor: "var(--ti-border-strong)",
                  backgroundColor: "var(--ti-bg-elevated)",
                }}
              />
            </div>
          </div>

          <SmartRecoveryControl
            strategy={strategy}
            baseStake={Math.max(0.35, Number(stake) || 0.35)}
            profitFactor={profitFactor}
            multiplierInput={multiplier}
            onMultiplierChange={(val, isAuto) => {
              setAutoMatchMult(isAuto);
              setMultiplier(val);
            }}
            autoMatch={autoMatchMult}
            maxStepsInput={maxSteps}
            onMaxStepsChange={setMaxSteps}
            disabled={isActiveSession}
          />

          {isReal && (
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-[#FF5416]/35 bg-[#FF5416]/10 p-3 text-[11px] text-[#FF6B35]">
              <input
                type="checkbox"
                checked={confirmReal}
                onChange={(e) => setConfirmReal(e.target.checked)}
                className="mt-0.5 accent-[#FF5416]"
              />
              <span>
                I confirm trading with live funds on <strong>{user?.active_account?.login_id}</strong>.
              </span>
            </label>
          )}

          {error && (
            <div className="rounded-xl border border-[#EF4444]/40 bg-[#EF4444]/10 p-2.5 text-xs text-[#EF4444]">
              {error}
            </div>
          )}

          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6B35] via-[#FF5416] to-[#DC2626] py-3 text-sm font-extrabold text-white shadow-[0_10px_28px_-6px_rgba(255,84,22,0.55)] transition hover:brightness-110 disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4 fill-current" />
              )}
              <span>Run AI Auto Trader</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
