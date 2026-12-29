"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Loader2, RefreshCw, Sparkles, Zap } from "lucide-react";
import { executeInstantTrade, type ContractKind } from "@/services/botApi";
import { fetchLiveSignals, type LiveSignalItem } from "@/services/ecosystemApi";
import { useAuthStore } from "@/stores/authStore";
import { useConsoleStore } from "@/stores/consoleStore";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { TradeJournalPanel } from "@/components/trading/TradeJournalPanel";

export default function SignalsHubPage() {
  const user = useAuthStore((s) => s.user);
  const addConsoleEntry = useConsoleStore((s) => s.addEntry);

  const [signals, setSignals] = useState<LiveSignalItem[]>([]);
  const [stake, setStake] = useState("1.0");
  const [confirmReal, setConfirmReal] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const isReal = user?.active_account?.account_type === "real";

  async function refreshSignals() {
    try {
      const data = await fetchLiveSignals();
      setSignals(data);
    } catch {
      // keep existing signals
    }
  }

  useEffect(() => {
    void refreshSignals();
    const timer = setInterval(() => void refreshSignals(), 15_000);
    return () => clearInterval(timer);
  }, []);

  async function handleExecute(sig: LiveSignalItem, openConnectModal: () => void) {
    if (!user) {
      openConnectModal();
      return;
    }
    setFeedback(null);
    if (isReal && !confirmReal) {
      setFeedback("Confirm real-account execution checkbox before executing a signal.");
      return;
    }
    setBusyId(sig.id);
    try {
      const trade = await executeInstantTrade({
        market: sig.market,
        contract_type: sig.contract_type as ContractKind,
        stake: Number(stake) || 1.0,
        duration: sig.timeframe.includes("5") ? 5 : 1,
        duration_unit: "t",
        barrier: sig.barrier ?? undefined,
        confirm_real: isReal ? confirmReal : false,
        bot_slug: "signals",
      });
      addConsoleEntry({
        level: trade.status === "won" ? "success" : "warn",
        category: "signals",
        message: `Signal ${sig.market} (${sig.contract_type}) ${
          trade.status === "won" ? "WON" : "LOST"
        }: ${trade.profit >= 0 ? "+" : ""}$${trade.profit.toFixed(2)}`,
      });
      setFeedback(
        `Signal executed (#${trade.deriv_contract_id}): ${trade.status.toUpperCase()} ${
          trade.profit >= 0 ? "+" : ""
        }$${trade.profit.toFixed(2)}`
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Signal execution failed");
    } finally {
      setBusyId(null);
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
                  <h1 className="text-xl font-extrabold tracking-tight">AI Signals Hub</h1>
                  <span className="rounded-md bg-emerald-500/15 px-2 py-0.5 text-[10px] font-bold text-emerald-400">
                    LIVE FEED
                  </span>
                </div>
                <p className="text-xs text-[var(--ti-text-secondary)]">
                  Confidence-scored synthetic market signals with 1-click FastAPI execution.
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <label className="flex items-center gap-1.5 rounded-xl border px-3 py-1.5" style={{ borderColor: "var(--ti-border-subtle)", backgroundColor: "var(--ti-bg-surface)" }}>
                <span className="text-[var(--ti-text-secondary)]">Stake $</span>
                <input
                  type="number"
                  step="0.1"
                  min="0.35"
                  value={stake}
                  onChange={(e) => setStake(e.target.value)}
                  className="font-mono-num w-14 bg-transparent font-bold outline-none"
                />
              </label>
              <button
                type="button"
                onClick={() => void refreshSignals()}
                className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 font-semibold hover:border-emerald-500/40"
                style={{ borderColor: "var(--ti-border-subtle)", backgroundColor: "var(--ti-bg-surface)" }}
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {isReal && (
            <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-300">
              <input
                type="checkbox"
                checked={confirmReal}
                onChange={(e) => setConfirmReal(e.target.checked)}
                className="accent-amber-500"
              />
              <span>Confirm real-money execution for signals on {user?.active_account?.login_id}</span>
            </label>
          )}

          {feedback && (
            <div
              className="rounded-xl border p-3 font-mono-num text-xs text-emerald-400"
              style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-surface)" }}
            >
              {feedback}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            {signals.map((sig) => (
              <div
                key={sig.id}
                className="flex flex-col justify-between gap-4 rounded-2xl border p-5"
                style={{ backgroundColor: "var(--ti-bg-surface)", borderColor: "var(--ti-border-subtle)" }}
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <span className="text-[11px] font-semibold uppercase tracking-wider text-[var(--ti-text-muted)]">
                        {sig.market_label} &bull; {sig.timeframe}
                      </span>
                      <h2 className="mt-0.5 text-lg font-extrabold">
                        {sig.contract_type} {sig.barrier ? `(Barrier ${sig.barrier})` : ""}
                      </h2>
                    </div>
                    <span className="rounded-xl bg-emerald-500/15 px-3 py-1 font-mono-num text-sm font-extrabold text-emerald-400">
                      {sig.confidence}%
                    </span>
                  </div>
                  <p className="text-xs leading-relaxed text-[var(--ti-text-secondary)]">
                    {sig.rationale}
                  </p>
                </div>

                <button
                  type="button"
                  disabled={busyId !== null}
                  onClick={() => void handleExecute(sig, openConnectModal)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-500 py-2.5 text-xs font-extrabold text-slate-950 hover:bg-emerald-400 disabled:opacity-50"
                >
                  {busyId === sig.id ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Zap className="h-4 w-4" />
                  )}
                  <span>{user ? `Execute Signal ($${Number(stake || 1).toFixed(2)})` : "Connect Deriv to Execute"}</span>
                </button>
              </div>
            ))}
          </div>

          <TradeJournalPanel botSlug="signals" botTitle="AI Signals" />
        </div>
      )}
    </WorkspaceShell>
  );
}
