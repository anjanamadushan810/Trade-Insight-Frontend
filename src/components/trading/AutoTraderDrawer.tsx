"use client";

import { useState } from "react";
import { AlertTriangle, Loader2, Play, ShieldCheck, X } from "lucide-react";
import { startAiAutoTrader } from "@/services/botApi";
import { useAuthStore } from "@/stores/authStore";
import { useConsoleStore } from "@/stores/consoleStore";
import { SUPPORTED_MARKETS, useTickStore } from "@/stores/tickStore";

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
  const currentSymbol = useTickStore((s) => s.symbol);
  const addConsoleEntry = useConsoleStore((s) => s.addEntry);

  const [market, setMarket] = useState(currentSymbol || "1HZ100V");
  const [contractType, setContractType] = useState<"CALL" | "PUT" | "DIGITEVEN" | "DIGITODD">("CALL");
  const [strategy, setStrategy] = useState<"martingale" | "fixed" | "anti_martingale">("martingale");
  const [stake, setStake] = useState(String(defaultStake));
  const [takeProfit, setTakeProfit] = useState(String(defaultTakeProfit));
  const [stopLoss, setStopLoss] = useState(String(defaultStopLoss));
  const [duration, setDuration] = useState("5");
  const [multiplier, setMultiplier] = useState("2.1");
  const [maxSteps, setMaxSteps] = useState("5");
  const [confirmReal, setConfirmReal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
        duration_unit: "t",
        multiplier: parsedMult,
        max_steps: parsedSteps,
        confirm_real: isReal ? confirmReal : false,
      });
      addConsoleEntry({
        level: "success",
        category: "trades",
        message: `Launched AI Auto Trader on ${market} (${contractType} · ${strategy})`,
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
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500">
              <ShieldCheck className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-sm font-extrabold">AI Auto Trader Settings</h2>
              <p className="text-[11px] text-[var(--ti-text-secondary)]">
                Account: {user?.active_account?.login_id ?? "—"} (
                {isReal ? "REAL LIVE" : "DEMO"})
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
            <div className="rounded-xl border border-amber-500/45 bg-amber-500/10 p-3 text-amber-300">
              <div className="flex items-center gap-2 font-bold">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>Real Account Execution Mode</span>
              </div>
              <p className="mt-1 text-[11px] leading-relaxed">
                Trades will execute on live funds ({user?.active_account?.login_id}). Double-check
                your Stop Loss and Max Martingale Steps.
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
                className="w-full rounded-xl border px-3 py-2 font-semibold outline-none focus:border-emerald-500"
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
                className="w-full rounded-xl border px-3 py-2 font-semibold outline-none focus:border-emerald-500"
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

          <div>
            <label className="mb-1 block text-[11px] font-semibold text-[var(--ti-text-secondary)]">
              Money Management Strategy
            </label>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: "martingale", label: "Martingale" },
                  { id: "fixed", label: "Fixed Stake" },
                  { id: "anti_martingale", label: "Anti-Mart." },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setStrategy(item.id)}
                  className={`rounded-xl border px-2.5 py-2 font-semibold transition ${
                    strategy === item.id
                      ? "border-emerald-500/60 bg-emerald-500/15 text-emerald-400"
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
                className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold outline-none focus:border-emerald-500"
                style={{
                  borderColor: "var(--ti-border-strong)",
                  backgroundColor: "var(--ti-bg-elevated)",
                }}
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[var(--ti-text-secondary)]">
                Take Profit ($)
              </label>
              <input
                type="number"
                step="0.5"
                min="0.5"
                value={takeProfit}
                onChange={(e) => setTakeProfit(e.target.value)}
                className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold text-emerald-500 outline-none focus:border-emerald-500"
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
                className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold text-rose-500 outline-none focus:border-emerald-500"
                style={{
                  borderColor: "var(--ti-border-strong)",
                  backgroundColor: "var(--ti-bg-elevated)",
                }}
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-2.5">
            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[var(--ti-text-secondary)]">
                Ticks (1–15)
              </label>
              <input
                type="number"
                min="1"
                max="15"
                value={duration}
                onChange={(e) => setDuration(e.target.value)}
                className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold outline-none focus:border-emerald-500"
                style={{
                  borderColor: "var(--ti-border-strong)",
                  backgroundColor: "var(--ti-bg-elevated)",
                }}
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[var(--ti-text-secondary)]">
                Multiplier
              </label>
              <input
                type="number"
                step="0.1"
                min="1.1"
                max="3.5"
                disabled={strategy === "fixed"}
                value={multiplier}
                onChange={(e) => setMultiplier(e.target.value)}
                className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold outline-none focus:border-emerald-500 disabled:opacity-45"
                style={{
                  borderColor: "var(--ti-border-strong)",
                  backgroundColor: "var(--ti-bg-elevated)",
                }}
              />
            </div>

            <div>
              <label className="mb-1 block text-[11px] font-semibold text-[var(--ti-text-secondary)]">
                Max Steps
              </label>
              <input
                type="number"
                min="1"
                max="10"
                disabled={strategy === "fixed"}
                value={maxSteps}
                onChange={(e) => setMaxSteps(e.target.value)}
                className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold outline-none focus:border-emerald-500 disabled:opacity-45"
                style={{
                  borderColor: "var(--ti-border-strong)",
                  backgroundColor: "var(--ti-bg-elevated)",
                }}
              />
            </div>
          </div>

          {isReal && (
            <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-amber-500/35 bg-amber-500/10 p-3 text-[11px] text-amber-200">
              <input
                type="checkbox"
                checked={confirmReal}
                onChange={(e) => setConfirmReal(e.target.checked)}
                className="mt-0.5 accent-amber-500"
              />
              <span>
                I confirm I am trading with real funds on{" "}
                <strong>{user?.active_account?.login_id}</strong> and accept the risk limits above.
              </span>
            </label>
          )}

          {error && (
            <div className="rounded-xl border border-rose-500/40 bg-rose-500/10 p-2.5 text-xs text-rose-400">
              {error}
            </div>
          )}

          <div className="pt-2">
            <button
              type="submit"
              disabled={submitting}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-3 text-sm font-bold text-slate-950 shadow-[0_0_24px_-6px_rgba(16,185,129,0.75)] transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {submitting ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Play className="h-4 w-4 fill-current" />
              )}
              <span>Save &amp; Start AI Auto Trader</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
