"use client";

import { useState } from "react";
import { AlertTriangle, ShieldAlert, Sparkles, TrendingUp } from "lucide-react";
import {
  computeMaxFeasibleSteps,
  computeRecoveryLadder,
  getSuggestedMultiplier,
  MAX_DERIV_STAKE,
  MAX_RECOVERY_STEPS_UI,
} from "@/lib/recoveryMath";

interface SmartRecoveryControlProps {
  strategy: "fixed" | "martingale" | "anti_martingale";
  baseStake: number;
  profitFactor: number;
  multiplierInput: string;
  onMultiplierChange: (val: string, isAutoMatch: boolean) => void;
  autoMatch: boolean;
  maxStepsInput: string;
  onMaxStepsChange: (val: string) => void;
  disabled?: boolean;
}

export function SmartRecoveryControl({
  strategy,
  baseStake,
  profitFactor,
  multiplierInput,
  onMultiplierChange,
  autoMatch,
  maxStepsInput,
  onMaxStepsChange,
  disabled = false,
}: SmartRecoveryControlProps) {
  const [warnDismissed, setWarnDismissed] = useState(false);

  if (strategy === "fixed") return null;

  const suggested = getSuggestedMultiplier(profitFactor);
  const activeMult = Math.max(1.0, Math.min(50, Number(multiplierInput) || suggested));
  const capSteps = Math.max(
    1,
    Math.min(MAX_RECOVERY_STEPS_UI, Math.round(Number(maxStepsInput) || 5))
  );

  const isMartingale = strategy === "martingale";
  const isUnderCovered = isMartingale && activeMult < suggested - 0.05;
  const useExact = isMartingale && (autoMatch || activeMult >= suggested - 0.05);

  const feasibility = computeMaxFeasibleSteps(
    baseStake,
    activeMult,
    profitFactor,
    useExact,
    MAX_DERIV_STAKE
  );

  const ladder = computeRecoveryLadder(
    baseStake,
    activeMult,
    profitFactor,
    useExact,
    capSteps,
    MAX_DERIV_STAKE
  );

  const payoutPct = Math.round(profitFactor * 1000) / 10;
  const exceedsDerivCap = isMartingale && capSteps > feasibility.maxFeasibleSteps;
  const isHighStepDepth = capSteps > 10;

  return (
    <div
      className="space-y-2.5 rounded-xl border p-3"
      style={{
        borderColor:
          exceedsDerivCap || isUnderCovered || isHighStepDepth
            ? "var(--ti-warning)"
            : "var(--ti-border-subtle)",
        backgroundColor: "var(--ti-bg-surface)",
      }}
    >
      {/* Suggested Match Header */}
      {isMartingale && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[var(--ti-text-secondary)]">
            <Sparkles className="h-3 w-3 text-[var(--ti-accent-primary)]" />
            <span>
              Suggested for +{payoutPct}% payout:{" "}
              <strong className="font-mono-num text-[var(--ti-profit)]">
                ×{suggested.toFixed(2)}
              </strong>
            </span>
          </span>

          {!autoMatch && (
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                setWarnDismissed(false);
                onMultiplierChange(suggested.toFixed(2), true);
              }}
              className="rounded-md border px-2 py-0.5 font-mono-num text-[10px] font-extrabold text-[var(--ti-accent-primary)] hover:brightness-110 cursor-pointer disabled:opacity-50"
              style={{
                borderColor: "var(--ti-accent-primary)",
                backgroundColor: "var(--ti-accent-glow)",
              }}
            >
              Auto-Match ×{suggested.toFixed(2)}
            </button>
          )}
        </div>
      )}

      {/* Multiplier & Max Steps Inputs */}
      <div className="grid grid-cols-2 gap-2.5">
        <div>
          <label className="mb-1 block text-[10.5px] font-semibold text-[var(--ti-text-secondary)]">
            {isMartingale ? "Raise Stake By (×)" : "Win Scale Factor (×)"}
          </label>
          <input
            type="number"
            step="0.1"
            min="1.0"
            max="50"
            disabled={disabled}
            value={multiplierInput}
            onChange={(e) => {
              setWarnDismissed(false);
              onMultiplierChange(e.target.value, false);
            }}
            className="font-mono-num w-full rounded-xl border px-3 py-1.5 text-xs font-bold outline-none focus:border-[#FF5416] disabled:opacity-50"
            style={{
              borderColor: isUnderCovered ? "var(--ti-warning)" : "var(--ti-border-strong)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          />
        </div>

        <div>
          <div className="mb-1 flex items-center justify-between gap-1">
            <label className="text-[10.5px] font-semibold text-[var(--ti-text-secondary)]">
              Max Recovery Steps
            </label>
            {isMartingale && (
              <button
                type="button"
                disabled={disabled}
                onClick={() => onMaxStepsChange(String(feasibility.maxFeasibleSteps))}
                title={`Deriv $${MAX_DERIV_STAKE.toLocaleString()} max stake fits up to ${feasibility.maxFeasibleSteps} steps from $${baseStake.toFixed(2)}`}
                className="font-mono-num text-[9.5px] font-extrabold text-[var(--ti-accent-primary)] hover:underline cursor-pointer disabled:opacity-50"
              >
                $5k Max: {feasibility.maxFeasibleSteps}st
              </button>
            )}
          </div>
          <input
            type="number"
            min="1"
            max={MAX_RECOVERY_STEPS_UI}
            disabled={disabled}
            value={maxStepsInput}
            onChange={(e) => onMaxStepsChange(e.target.value)}
            className="font-mono-num w-full rounded-xl border px-3 py-1.5 text-xs font-bold outline-none focus:border-[#FF5416] disabled:opacity-50"
            style={{
              borderColor:
                exceedsDerivCap || isHighStepDepth
                  ? "var(--ti-warning)"
                  : "var(--ti-border-strong)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          />
        </div>
      </div>

      {/* Recovery Ladder Preview (with Final Step & Total Drawdown Risk) */}
      <div
        className="rounded-lg border px-2.5 py-2 text-[10.5px] space-y-1"
        style={{
          borderColor: "var(--ti-border-subtle)",
          backgroundColor: "var(--ti-bg-elevated)",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-1 text-[var(--ti-text-secondary)]">
          <span className="inline-flex items-center gap-1 font-semibold">
            <TrendingUp className="h-3 w-3 text-[#FF5416]" />
            <span>{isMartingale ? "Recovery Ladder:" : "Compounding Ladder:"}</span>
          </span>
          {isMartingale && (
            <span className="font-mono-num text-[10px] text-[var(--ti-text-muted)]">
              Max {capSteps}-step risk:{" "}
              <strong className="text-[var(--ti-text-primary)]">
                ${ladder.totalExposure.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}
              </strong>
            </span>
          )}
        </div>
        <div className="font-mono-num font-bold text-[#FF5416]">
          Base ${baseStake.toFixed(2)} &rarr;{" "}
          {ladder.stakes
            .slice(0, 3)
            .map((s, idx) => `L${idx + 1}: $${s.toFixed(2)}`)
            .join(" → ")}
          {ladder.stakes.length > 4
            ? ` → ... → L${ladder.stakes.length}: $${ladder.finalStepStake.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
            : ladder.stakes.length === 4
              ? ` → L4: $${ladder.stakes[3].toFixed(2)}`
              : ""}
        </div>
      </div>

      {/* High Recovery Depth Warning (> 10 Steps) */}
      {isHighStepDepth && (
        <div
          role="alert"
          className="flex items-start gap-2 rounded-xl border p-2.5 text-[11px]"
          style={{
            borderColor: "var(--ti-warning)",
            backgroundColor: "var(--ti-warning-soft)",
            color: "var(--ti-warning)",
          }}
        >
          <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
          <div className="leading-snug">
            <strong>High Depth Alert (&gt;10 Steps):</strong> Setting{" "}
            <span className="font-mono-num font-bold">{capSteps} recovery steps</span> exposes up
            to{" "}
            <span className="font-mono-num font-bold">
              ${ladder.totalExposure.toLocaleString(undefined, { maximumFractionDigits: 2 })}
            </span>{" "}
            total balance if hit in a row. Check your Stop-Loss carefully.
          </div>
        </div>
      )}

      {/* Deriv $5,000 Max Stake Ceiling Warning */}
      {exceedsDerivCap && (
        <div
          role="alert"
          className="rounded-xl border p-2.5 text-[11px] space-y-2"
          style={{
            borderColor: "var(--ti-danger)",
            backgroundColor: "var(--ti-danger-soft)",
            color: "var(--ti-danger)",
          }}
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div className="leading-snug">
              <strong>Deriv $5,000 Ceiling Reached at Step {feasibility.maxFeasibleSteps}:</strong>{" "}
              From Base <span className="font-mono-num font-bold">${baseStake.toFixed(2)}</span>{" "}
              (×{activeMult.toFixed(2)}), Step {feasibility.maxFeasibleSteps + 1} needs{" "}
              <span className="font-mono-num font-bold">
                ${(feasibility.firstExceedingStake ?? 5000).toLocaleString()}
              </span>
              , exceeding Deriv&apos;s $5,000 limit.
            </div>
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              disabled={disabled}
              onClick={() => onMaxStepsChange(String(feasibility.maxFeasibleSteps))}
              className="rounded-lg bg-[#FF5416] px-2.5 py-1 text-[10px] font-extrabold text-white cursor-pointer disabled:opacity-50"
            >
              Set Max {feasibility.maxFeasibleSteps} Steps
            </button>
          </div>
        </div>
      )}

      {/* Under-Coverage Warning Pop-up */}
      {isUnderCovered && !warnDismissed && (
        <div
          role="alert"
          className="rounded-xl border p-2.5 text-[11px] space-y-2 shadow-sm"
          style={{
            borderColor: "var(--ti-warning)",
            backgroundColor: "var(--ti-warning-soft)",
            color: "var(--ti-warning)",
          }}
        >
          <div className="flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
            <div className="leading-snug">
              <strong>Loss Not Fully Covered:</strong> At{" "}
              <span className="font-mono-num font-bold">×{activeMult.toFixed(2)}</span>, winning{" "}
              <span className="font-mono-num font-bold">+${ladder.step1WinProfit.toFixed(2)}</span>{" "}
              leaves{" "}
              <span className="font-mono-num font-bold">-${ladder.step1Shortfall.toFixed(2)}</span>{" "}
              uncovered after Loss 1. Need{" "}
              <span className="font-mono-num font-bold">×{suggested.toFixed(2)}</span> for full
              1-win recovery.
            </div>
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setWarnDismissed(true)}
              className="rounded-lg border px-2 py-1 text-[10px] font-bold opacity-85 hover:opacity-100 cursor-pointer"
              style={{ borderColor: "var(--ti-warning)" }}
            >
              Keep ×{activeMult} anyway
            </button>
            <button
              type="button"
              disabled={disabled}
              onClick={() => {
                setWarnDismissed(false);
                onMultiplierChange(suggested.toFixed(2), true);
              }}
              className="rounded-lg bg-[#FF5416] px-2.5 py-1 text-[10px] font-extrabold text-white cursor-pointer disabled:opacity-50"
            >
              Use Exact ×{suggested.toFixed(2)}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
