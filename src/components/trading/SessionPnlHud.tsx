"use client";

import { Activity, TrendingDown, TrendingUp, Wallet } from "lucide-react";

interface SessionPnlHudProps {
  sessionPnl: number;
  balance?: number | null;
  connected?: boolean;
  isAutoRunning?: boolean;
}

export function SessionPnlHud({
  sessionPnl,
  balance = null,
  connected = false,
  isAutoRunning = false,
}: SessionPnlHudProps) {
  const isProfit = sessionPnl > 0;
  const isLoss = sessionPnl < 0;

  // Dynamic rotating multi-color light border matching live P/L & Trade Insight spectrum
  const orbitGradient = isProfit
    ? "conic-gradient(from 0deg, #22c55e 0deg, #06b6d4 95deg, #fde047 180deg, #10b981 265deg, #22c55e 360deg)"
    : isLoss
      ? "conic-gradient(from 0deg, #ef4444 0deg, #ff5416 105deg, #f59e0b 200deg, #fb7185 285deg, #ef4444 360deg)"
      : "conic-gradient(from 0deg, #ff5416 0deg, #f59e0b 85deg, #a855f7 170deg, #06b6d4 255deg, #22c55e 320deg, #ff5416 360deg)";

  const outerGlow = isProfit
    ? "0 0 28px -6px rgba(34, 197, 94, 0.45), 0 10px 24px -14px rgba(6, 182, 212, 0.35)"
    : isLoss
      ? "0 0 28px -6px rgba(239, 68, 68, 0.45), 0 10px 24px -14px rgba(255, 84, 22, 0.35)"
      : "0 0 24px -8px rgba(255, 84, 22, 0.38), 0 10px 24px -14px rgba(168, 85, 247, 0.25)";

  const accentColor = isProfit
    ? "var(--ti-profit)"
    : isLoss
      ? "var(--ti-danger)"
      : "var(--ti-text-primary)";

  const badgeStyle = isProfit
    ? { backgroundColor: "var(--ti-profit-soft)", color: "var(--ti-profit)" }
    : isLoss
      ? { backgroundColor: "var(--ti-danger-soft)", color: "var(--ti-danger)" }
      : {
          backgroundColor: "var(--ti-bg-elevated)",
          color: "var(--ti-accent-primary)",
        };

  return (
    <div
      className="relative inline-flex overflow-hidden rounded-2xl p-[2px]"
      style={{ boxShadow: outerGlow }}
    >
      {/* Rotating multi-color luminous perimeter light */}
      <span
        aria-hidden="true"
        className="ti-orbit-beam"
        style={{ background: orbitGradient }}
      />

      {/* High-contrast inner HUD */}
      <div
        className="relative z-10 flex flex-wrap items-center gap-3.5 rounded-[14px] px-4 py-2.5 sm:flex-nowrap"
        style={{ backgroundColor: "var(--ti-bg-surface)" }}
      >
        {/* Account Balance */}
        <div className="flex items-center gap-2.5">
          <div
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-elevated)",
              color: "var(--ti-text-secondary)",
            }}
          >
            <Wallet className="h-4 w-4" />
          </div>
          <div>
            <span className="block text-[9.5px] font-bold uppercase tracking-wider text-[var(--ti-text-muted)]">
              Balance
            </span>
            <span className="font-mono-num block text-xs font-extrabold text-[var(--ti-text-primary)] sm:text-sm">
              {connected && balance !== null
                ? `$${balance.toLocaleString(undefined, {
                    minimumFractionDigits: 2,
                    maximumFractionDigits: 2,
                  })} USD`
                : "Preview Mode"}
            </span>
          </div>
        </div>

        <div
          className="hidden h-8 w-px sm:block"
          style={{ backgroundColor: "var(--ti-border-subtle)" }}
        />

        {/* Highlighted Session P/L Spotlight */}
        <div className="min-w-[148px]">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 text-[10px] font-extrabold uppercase tracking-wider text-[var(--ti-text-secondary)]">
              <span
                className={`h-1.5 w-1.5 rounded-full ${isAutoRunning || sessionPnl !== 0 ? "animate-pulse" : ""}`}
                style={{
                  backgroundColor: isProfit
                    ? "var(--ti-profit)"
                    : isLoss
                      ? "var(--ti-danger)"
                      : "var(--ti-accent-primary)",
                }}
              />
              <span>Session P/L</span>
            </span>

            <span
              className="inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wide"
              style={badgeStyle}
            >
              {isProfit ? (
                <>
                  <TrendingUp className="h-2.5 w-2.5" />
                  <span>Profit</span>
                </>
              ) : isLoss ? (
                <>
                  <TrendingDown className="h-2.5 w-2.5" />
                  <span>Loss</span>
                </>
              ) : (
                <>
                  <Activity className="h-2.5 w-2.5" />
                  <span>{isAutoRunning ? "Live" : "Ready"}</span>
                </>
              )}
            </span>
          </div>

          <div
            className="font-mono-num mt-0.5 text-lg font-black leading-none tracking-tight sm:text-xl"
            style={{ color: accentColor }}
          >
            {sessionPnl >= 0 ? "+" : "-"}${Math.abs(sessionPnl).toFixed(2)}{" "}
            <span className="text-[11px] font-bold opacity-80">USD</span>
          </div>
        </div>
      </div>
    </div>
  );
}
