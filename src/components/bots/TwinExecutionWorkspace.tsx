"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, GitFork, Loader2, Zap } from "lucide-react";
import { executeBatchTrades, type ContractKind } from "@/services/botApi";
import { useAuthStore } from "@/stores/authStore";
import { useConsoleStore } from "@/stores/consoleStore";
import { SUPPORTED_MARKETS } from "@/stores/tickStore";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { SessionPnlHud } from "@/components/trading/SessionPnlHud";
import { TradeJournalPanel } from "@/components/trading/TradeJournalPanel";

interface LegConfig {
  market: string;
  contract_type: ContractKind;
  barrier: string;
  stake: string;
  duration: string;
}

const BARRIER_TYPES = new Set<ContractKind>([
  "DIGITOVER",
  "DIGITUNDER",
  "DIGITDIFF",
  "DIGITMATCH",
]);

export function TwinExecutionWorkspace() {
  const user = useAuthStore((s) => s.user);
  const activeBalance = useAuthStore((s) => s.activeBalance);
  const addConsoleEntry = useConsoleStore((s) => s.addEntry);

  const [sessionPnl, setSessionPnl] = useState(0);

  const [legA, setLegA] = useState<LegConfig>({
    market: "1HZ100V",
    contract_type: "DIGITOVER",
    barrier: "3",
    stake: "1.0",
    duration: "1",
  });
  const [legB, setLegB] = useState<LegConfig>({
    market: "1HZ100V",
    contract_type: "DIGITUNDER",
    barrier: "6",
    stake: "1.0",
    duration: "1",
  });
  const [confirmReal, setConfirmReal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [resultMsg, setResultMsg] = useState<string | null>(null);

  const isReal = user?.active_account?.account_type === "real";

  async function fireTwin(openConnectModal: () => void) {
    if (!user) {
      openConnectModal();
      return;
    }
    setResultMsg(null);
    const sA = Number(legA.stake);
    const sB = Number(legB.stake);
    if (Number.isNaN(sA) || sA < 0.35 || Number.isNaN(sB) || sB < 0.35) {
      setResultMsg("Both legs require stake >= $0.35.");
      return;
    }
    if (isReal && !confirmReal) {
      setResultMsg("Confirm real-account execution checkbox first.");
      return;
    }

    setBusy(true);
    try {
      const res = await executeBatchTrades(
        [legA, legB].map((leg) => ({
          market: leg.market,
          contract_type: leg.contract_type,
          stake: Number(leg.stake),
          duration: Number(leg.duration) || 1,
          duration_unit: "t",
          barrier: BARRIER_TYPES.has(leg.contract_type) ? leg.barrier : undefined,
          confirm_real: isReal ? confirmReal : false,
          bot_slug: "twin-execution",
        })),
        isReal ? confirmReal : false,
        "twin-execution"
      );
      setSessionPnl((prev) => Math.round((prev + res.total_profit) * 100) / 100);
      addConsoleEntry({
        level: res.total_profit >= 0 ? "success" : "warn",
        category: "trades",
        message: `Twin Execution: ${res.wins}/2 legs won · Net ${
          res.total_profit >= 0 ? "+" : ""
        }${res.total_profit.toFixed(2)}`,
      });
      setResultMsg(
        `Twin settled: ${res.wins}/2 won · Net ${
          res.total_profit >= 0 ? "+" : ""
        }$${res.total_profit.toFixed(2)}`
      );
    } catch (err) {
      setResultMsg(err instanceof Error ? err.message : "Twin execution failed");
    } finally {
      setBusy(false);
    }
  }

  const renderLegCard = (
    title: string,
    accent: string,
    leg: LegConfig,
    setLeg: (next: LegConfig) => void
  ) => (
    <div
      className="space-y-4 rounded-2xl border p-5"
      style={{ backgroundColor: "var(--ti-bg-surface)", borderColor: "var(--ti-border-subtle)" }}
    >
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-extrabold">{title}</h2>
        <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${accent}`}>SIMULTANEOUS</span>
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs">
        <div>
          <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">Market</label>
          <select
            value={leg.market}
            onChange={(e) => setLeg({ ...leg, market: e.target.value })}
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
            value={leg.contract_type}
            onChange={(e) => setLeg({ ...leg, contract_type: e.target.value as ContractKind })}
            className="w-full rounded-xl border px-3 py-2 font-semibold outline-none"
            style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
          >
            <option value="DIGITOVER">Digit Over</option>
            <option value="DIGITUNDER">Digit Under</option>
            <option value="DIGITDIFF">Digit Differs</option>
            <option value="DIGITMATCH">Digit Matches</option>
            <option value="DIGITEVEN">Digit Even</option>
            <option value="DIGITODD">Digit Odd</option>
            <option value="CALL">Rise (CALL)</option>
            <option value="PUT">Fall (PUT)</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5 text-xs">
        <div>
          <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">Stake ($)</label>
          <input
            type="number"
            min="0.35"
            step="0.1"
            value={leg.stake}
            onChange={(e) => setLeg({ ...leg, stake: e.target.value })}
            className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold outline-none"
            style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">Ticks</label>
          <input
            type="number"
            min="1"
            max="15"
            value={leg.duration}
            onChange={(e) => setLeg({ ...leg, duration: e.target.value })}
            className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold outline-none"
            style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">Barrier (0–9)</label>
          <input
            type="number"
            min="0"
            max="9"
            disabled={!BARRIER_TYPES.has(leg.contract_type)}
            value={leg.barrier}
            onChange={(e) => setLeg({ ...leg, barrier: e.target.value })}
            className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold outline-none disabled:opacity-40"
            style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
          />
        </div>
      </div>
    </div>
  );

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
                  <GitFork className="h-5 w-5 text-emerald-500" />
                  <h1 className="text-xl font-extrabold tracking-tight">Twin Execution</h1>
                  <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-400">
                    DUAL-LEG
                  </span>
                </div>
                <p className="text-xs text-[var(--ti-text-secondary)]">
                  Execute two independent or paired synthetic contracts in the exact same tick window.
                </p>
              </div>
            </div>

            <SessionPnlHud
              botSlug="twin-execution"
              botTitle="Twin Execution"
              sessionPnl={sessionPnl}
              balance={activeBalance}
              connected={Boolean(user)}
            />
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
            {renderLegCard("Leg A — Primary Setup", "bg-emerald-500/15 text-emerald-400", legA, setLegA)}
            {renderLegCard("Leg B — Paired Setup", "bg-sky-500/15 text-sky-400", legB, setLegB)}
          </div>

          <div
            className="flex flex-col gap-3 rounded-2xl border p-5 sm:flex-row sm:items-center sm:justify-between"
            style={{ backgroundColor: "var(--ti-bg-surface)", borderColor: "var(--ti-border-subtle)" }}
          >
            <div className="space-y-2">
              <p className="text-xs font-semibold text-[var(--ti-text-secondary)]">
                Combined Exposure:{" "}
                <strong className="font-mono-num text-[var(--ti-text-primary)]">
                  ${((Number(legA.stake) || 0) + (Number(legB.stake) || 0)).toFixed(2)}
                </strong>
              </p>
              {isReal && (
                <label className="flex cursor-pointer items-center gap-2 text-[11px] text-amber-300">
                  <input
                    type="checkbox"
                    checked={confirmReal}
                    onChange={(e) => setConfirmReal(e.target.checked)}
                    className="accent-amber-500"
                  />
                  <span>Confirm real-money dual execution on {user?.active_account?.login_id}</span>
                </label>
              )}
              {resultMsg && <p className="font-mono-num text-xs text-emerald-400">{resultMsg}</p>}
            </div>

            <button
              type="button"
              disabled={busy}
              onClick={() => void fireTwin(openConnectModal)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-6 py-3 text-sm font-extrabold text-slate-950 transition hover:bg-emerald-400 disabled:opacity-50"
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
              <span>Fire Twin Legs</span>
            </button>
          </div>

          <TradeJournalPanel botSlug="twin-execution" botTitle="Twin Execution" />
        </div>
      )}
    </WorkspaceShell>
  );
}
