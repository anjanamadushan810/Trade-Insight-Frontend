"use client";

import { useState } from "react";
import { AlertTriangle, Sparkles, TrendingUp } from "lucide-react";
import { computeRecoveryLadder, getSuggestedMultiplier } from "@/lib/recoveryMath";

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
  const capSteps = Math.max(1, Math.min(10, Math.round(Number(maxStepsInput) || 5)));

  const isMartingale = strategy === "martingale";
  const isUnderCovered = isMartingale && activeMult < suggested - 0.05;
  const useExact = isMartingale && (autoMatch || activeMult >= suggested - 0.05);

  const ladder = computeRecoveryLadder(
    baseStake,
    activeMult,
    profitFactor,
    useExact,
    Math.min(3, capSteps)
  );

  const payoutPct = Math.round(profitFactor * 1000) / 10;

  return (
    <div
      className="space-y-2.5 rounded-xl border p-3"
      style={{
        borderColor: isUnderCovered ? "var(--ti-warning)" : "var(--ti-border-subtle)",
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
          <label className="mb-1 block text-[10.5px] font-semibold text-[var(--ti-text-secondary)]">
            Max Recovery Steps
          </label>
          <input
            type="number"
            min="1"
            max="10"
            disabled={disabled}
            value={maxStepsInput}
            onChange={(e) => onMaxStepsChange(e.target.value)}
            className="font-mono-num w-full rounded-xl border px-3 py-1.5 text-xs font-bold outline-none focus:border-[#FF5416] disabled:opacity-50"
            style={{
              borderColor: "var(--ti-border-strong)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          />
        </div>
      </div>

      {/* 3-Step Recovery Ladder Preview */}
      <div
        className="rounded-lg border px-2.5 py-2 text-[10.5px]"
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
              L1 win:{" "}
              <strong
                style={{ color: isUnderCovered ? "var(--ti-warning)" : "var(--ti-profit)" }}
              >
                +${ladder.step1WinProfit.toFixed(2)}
              </strong>{" "}
              vs -${baseStake.toFixed(2)}
            </span>
          )}
        </div>
        <div className="font-mono-num mt-1 font-bold text-[#FF5416]">
          Base ${baseStake.toFixed(2)} &rarr;{" "}
          {ladder.stakes.map((s, idx) => `L${idx + 1}: $${s.toFixed(2)}`).join(" → ")}
        </div>
      </div>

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
