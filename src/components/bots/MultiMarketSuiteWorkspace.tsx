"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft, CheckSquare, Grid3X3, Keyboard, Layers, Loader2, Zap } from "lucide-react";
import { executeBatchTrades, type ContractKind } from "@/services/botApi";
import { publicMarketSocket } from "@/services/publicMarketSocket";
import { useAuthStore } from "@/stores/authStore";
import { useConsoleStore } from "@/stores/consoleStore";
import { SUPPORTED_MARKETS, useTickStore } from "@/stores/tickStore";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { MatrixGridWorkspace } from "@/components/bots/MatrixGridWorkspace";
import { TradeJournalPanel } from "@/components/trading/TradeJournalPanel";

type SuiteMode = "multi-strike" | "matrix-grid" | "digit-pad";

const MODE_META: Record<
  SuiteMode,
  {
    title: string;
    badge: string;
    subtitle: string;
    defaultContract: "DIGITOVER" | "DIGITUNDER" | "DIGITDIFF" | "DIGITMATCH";
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  "multi-strike": {
    title: "Multi-Market Strike",
    badge: "10-MARKET BASKET",
    subtitle: "Fire simultaneous 1-tick Over/Under contracts across up to 10 synthetic markets.",
    defaultContract: "DIGITOVER",
    icon: Layers,
  },
  "matrix-grid": {
    title: "Matrix Grid",
    badge: "HEATMAP + EXECUTION",
    subtitle: "Monitor live 0–9 digit prints across 10 markets and execute Matches/Differs in parallel.",
    defaultContract: "DIGITDIFF",
    icon: Grid3X3,
  },
  "digit-pad": {
    title: "Quick Digit Pad",
    badge: "RAPID SNIPER",
    subtitle: "Tap any digit (0–9) to immediately fire across all armed synthetic markets.",
    defaultContract: "DIGITDIFF",
    icon: Keyboard,
  },
};

export function MultiMarketSuiteWorkspace({ mode }: { mode: SuiteMode }) {
  if (mode === "matrix-grid") {
    return <MatrixGridWorkspace />;
  }

  const meta = MODE_META[mode];
  const Icon = meta.icon;

  const marketSnapshots = useTickStore((s) => s.marketSnapshots);
  const user = useAuthStore((s) => s.user);
  const addConsoleEntry = useConsoleStore((s) => s.addEntry);

  const [selectedMarkets, setSelectedMarkets] = useState<string[]>(
    SUPPORTED_MARKETS.slice(0, 6).map((m) => m.symbol)
  );
  const [contractType, setContractType] = useState<
    "DIGITOVER" | "DIGITUNDER" | "DIGITDIFF" | "DIGITMATCH"
  >(meta.defaultContract);
  const [barrier, setBarrier] = useState<number>(mode === "multi-strike" ? 3 : 4);
  const [stakePerMarket, setStakePerMarket] = useState<string>("1.0");
  const [confirmReal, setConfirmReal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [lastResult, setLastResult] = useState<string | null>(null);

  useEffect(() => {
    publicMarketSocket.subscribeMultiMarkets(SUPPORTED_MARKETS.map((m) => m.symbol));
  }, []);

  const isReal = user?.active_account?.account_type === "real";

  function toggleMarket(sym: string) {
    setSelectedMarkets((prev) =>
      prev.includes(sym) ? prev.filter((s) => s !== sym) : [...prev, sym]
    );
  }

  async function fireBasket(overrideDigit: number | null, openConnectModal: () => void) {
    if (!user) {
      openConnectModal();
      return;
    }
    setLastResult(null);
    if (selectedMarkets.length === 0) {
      setLastResult("Select at least 1 market first.");
      return;
    }
    const stakeVal = Number(stakePerMarket);
    if (Number.isNaN(stakeVal) || stakeVal < 0.35) {
      setLastResult("Stake per market must be at least $0.35.");
      return;
    }
    if (isReal && !confirmReal) {
      setLastResult("Confirm real-account execution checkbox first.");
      return;
    }

    const activeBarrier = String(overrideDigit ?? barrier);
    setBusy(true);
    try {
      const res = await executeBatchTrades(
        selectedMarkets.map((mkt) => ({
          market: mkt,
          contract_type: contractType as ContractKind,
          stake: stakeVal,
          duration: 1,
          duration_unit: "t",
          barrier: activeBarrier,
          confirm_real: isReal ? confirmReal : false,
          bot_slug: mode,
        })),
        isReal ? confirmReal : false,
        mode
      );
      addConsoleEntry({
        level: res.total_profit >= 0 ? "success" : "warn",
        category: "trades",
        message: `${meta.title}: ${res.wins}/${res.total} won (${contractType} ${activeBarrier}) · Net ${
          res.total_profit >= 0 ? "+" : ""
        }${res.total_profit.toFixed(2)}`,
      });
      setLastResult(
        `Executed ${res.total} legs: ${res.wins}/${res.total} won · Net ${
          res.total_profit >= 0 ? "+" : ""
        }$${res.total_profit.toFixed(2)}`
      );
    } catch (err) {
      setLastResult(err instanceof Error ? err.message : "Batch execution failed");
    } finally {
      setBusy(false);
    }
  }

  return (
    <WorkspaceShell>
      {({ openConnectModal }) => (
        <div className="space-y-6">
          {/* Header */}
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3">
              <Link
                href="/"
                className="inline-flex h-9 w-9 items-center justify-center rounded-xl border transition hover:border-[var(--ti-border-strong)]"
                style={{ borderColor: "var(--ti-border-subtle)", backgroundColor: "var(--ti-bg-surface)" }}
              >
                <ArrowLeft className="h-4 w-4" />
              </Link>
              <div>
                <div className="flex items-center gap-2">
                  <Icon className="h-5 w-5 text-[var(--ti-accent-primary)]" />
                  <h1 className="text-xl font-extrabold tracking-tight">{meta.title}</h1>
                  <span
                    className="rounded-md border px-2 py-0.5 text-[10px] font-bold"
                    style={{
                      borderColor: "var(--ti-border-strong)",
                      backgroundColor: "var(--ti-bg-elevated)",
                      color: "var(--ti-accent-primary)",
                    }}
                  >
                    {meta.badge}
                  </span>
                </div>
                <p className="text-xs text-[var(--ti-text-secondary)]">{meta.subtitle}</p>
              </div>
            </div>

            <div className="flex items-center gap-2 text-xs">
              <button
                type="button"
                onClick={() => setSelectedMarkets(SUPPORTED_MARKETS.map((m) => m.symbol))}
                className="rounded-xl border px-3 py-1.5 font-semibold transition hover:border-[var(--ti-border-strong)]"
                style={{ borderColor: "var(--ti-border-subtle)", backgroundColor: "var(--ti-bg-surface)" }}
              >
                Arm All 10
              </button>
              <button
                type="button"
                onClick={() => setSelectedMarkets([])}
                className="rounded-xl border px-3 py-1.5 font-semibold transition hover:border-[var(--ti-danger)]"
                style={{ borderColor: "var(--ti-border-subtle)", backgroundColor: "var(--ti-bg-surface)" }}
              >
                Clear
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            {/* Multi-Market Matrix Cards */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:col-span-8">
              {SUPPORTED_MARKETS.map((mkt) => {
                const armed = selectedMarkets.includes(mkt.symbol);
                const snap = marketSnapshots[mkt.symbol];
                const recent = snap?.digits.slice(-10) ?? [];
                return (
                  <button
                    key={mkt.symbol}
                    type="button"
                    onClick={() => toggleMarket(mkt.symbol)}
                    className={`flex flex-col gap-2.5 rounded-2xl border p-4 text-left transition ${
                      armed ? "" : "opacity-75 hover:opacity-100"
                    }`}
                    style={
                      armed
                        ? {
                            borderColor: "var(--ti-accent-primary)",
                            backgroundColor: "var(--ti-bg-elevated)",
                            boxShadow: "0 0 0 1px var(--ti-accent-glow)",
                          }
                        : {
                            borderColor: "var(--ti-border-subtle)",
                            backgroundColor: "var(--ti-bg-surface)",
                          }
                    }
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <CheckSquare
                          className={`h-4 w-4 ${
                            armed ? "text-[var(--ti-accent-primary)]" : "text-[var(--ti-text-muted)]"
                          }`}
                        />
                        <span className="text-xs font-extrabold">{mkt.label}</span>
                      </div>
                      <span className="font-mono-num text-xs font-bold">
                        {snap ? snap.spot.toFixed(snap.pipSize) : "Syncing..."}
                      </span>
                    </div>

                    <div className="flex items-center justify-between gap-2">
                      <div className="flex gap-1 font-mono-num">
                        {recent.length === 0 ? (
                          <span className="text-[11px] text-[var(--ti-text-muted)]">
                            Waiting for ticks...
                          </span>
                        ) : (
                          recent.map((d, idx) => (
                            <span
                              key={idx}
                              className={`flex h-6 w-6 items-center justify-center rounded text-[11px] font-bold ${
                                idx === recent.length - 1
                                  ? "bg-[#FF5416] text-white"
                                  : "border text-[var(--ti-text-secondary)]"
                              }`}
                              style={
                                idx === recent.length - 1
                                  ? undefined
                                  : {
                                      borderColor: "var(--ti-border-subtle)",
                                      backgroundColor: armed
                                        ? "var(--ti-bg-surface)"
                                        : "var(--ti-bg-elevated)",
                                    }
                              }
                            >
                              {d}
                            </span>
                          ))
                        )}
                      </div>
                      {snap && (
                        <span
                          className="rounded-md px-2 py-0.5 font-mono-num text-[11px] font-bold"
                          style={{
                            backgroundColor: "var(--ti-profit-soft)",
                            color: "var(--ti-profit)",
                          }}
                        >
                          D:{snap.digit}
                        </span>
                      )}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Control Ticket */}
            <div
              className="space-y-4 rounded-2xl border p-5 xl:col-span-4"
              style={{
                backgroundColor: "var(--ti-bg-surface)",
                borderColor: "var(--ti-border-subtle)",
                boxShadow: "var(--ti-shadow-card)",
              }}
            >
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-extrabold">Basket Execution Ticket</h2>
                <span
                  className="rounded-md border px-2 py-0.5 font-mono-num text-[11px] font-bold"
                  style={{
                    borderColor: "var(--ti-border-strong)",
                    backgroundColor: "var(--ti-bg-elevated)",
                    color: "var(--ti-accent-primary)",
                  }}
                >
                  {selectedMarkets.length} Armed
                </span>
              </div>

              <div className="grid grid-cols-2 gap-3 text-xs">
                <div>
                  <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">
                    Contract
                  </label>
                  <select
                    value={contractType}
                    onChange={(e) =>
                      setContractType(
                        e.target.value as "DIGITOVER" | "DIGITUNDER" | "DIGITDIFF" | "DIGITMATCH"
                      )
                    }
                    className="w-full rounded-xl border px-3 py-2 font-semibold outline-none"
                    style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
                  >
                    <option value="DIGITOVER">Over</option>
                    <option value="DIGITUNDER">Under</option>
                    <option value="DIGITDIFF">Differs</option>
                    <option value="DIGITMATCH">Matches</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">
                    Stake / Market ($)
                  </label>
                  <input
                    type="number"
                    min="0.35"
                    step="0.1"
                    value={stakePerMarket}
                    onChange={(e) => setStakePerMarket(e.target.value)}
                    className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold outline-none"
                    style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
                  />
                </div>
              </div>

              {/* 0-9 Keypad (Quick Digit Pad fires immediately on tap in digit-pad mode!) */}
              <div>
                <p className="mb-2 text-[11px] font-semibold text-[var(--ti-text-secondary)]">
                  {mode === "digit-pad"
                    ? "Tap Any Digit to Fire Immediately Across Armed Markets"
                    : `Select Target Digit Barrier (${barrier})`}
                </p>
                <div className="grid grid-cols-5 gap-2">
                  {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                    <button
                      key={d}
                      type="button"
                      disabled={busy}
                      onClick={() => {
                        setBarrier(d);
                        if (mode === "digit-pad") {
                          void fireBasket(d, openConnectModal);
                        }
                      }}
                      className={`rounded-xl border py-2.5 font-mono-num text-sm font-extrabold transition ${
                        barrier === d
                          ? "border-[#FF5416] bg-[#FF5416] text-white"
                          : "hover:border-[var(--ti-border-strong)]"
                      }`}
                      style={
                        barrier === d
                          ? undefined
                          : { borderColor: "var(--ti-border-subtle)", backgroundColor: "var(--ti-bg-elevated)" }
                      }
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              <div
                className="flex items-center justify-between rounded-xl border px-3 py-2 text-xs"
                style={{ borderColor: "var(--ti-border-subtle)", backgroundColor: "var(--ti-bg-elevated)" }}
              >
                <span className="text-[var(--ti-text-secondary)]">Total Basket Risk</span>
                <span className="font-mono-num font-bold">
                  ${(selectedMarkets.length * (Number(stakePerMarket) || 0)).toFixed(2)}
                </span>
              </div>

              {isReal && (
                <label
                  className="flex cursor-pointer items-start gap-2 rounded-xl border p-2.5 text-[11px]"
                  style={{
                    borderColor: "var(--ti-warning)",
                    backgroundColor: "var(--ti-warning-soft)",
                    color: "var(--ti-warning)",
                  }}
                >
                  <input
                    type="checkbox"
                    checked={confirmReal}
                    onChange={(e) => setConfirmReal(e.target.checked)}
                    className="mt-0.5 accent-[#FF5416]"
                  />
                  <span>Confirm real-money batch execution on {user?.active_account?.login_id}</span>
                </label>
              )}

              <button
                type="button"
                disabled={busy || selectedMarkets.length === 0}
                onClick={() => void fireBasket(null, openConnectModal)}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6B35] via-[#FF5416] to-[#DC2626] py-3 text-sm font-extrabold text-white shadow-sm transition hover:brightness-110 disabled:opacity-50"
              >
                {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
                <span>
                  Fire {selectedMarkets.length} Markets ({contractType} {barrier})
                </span>
              </button>

              {lastResult && (
                <div
                  className="rounded-xl border p-3 font-mono-num text-xs"
                  style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-elevated)" }}
                >
                  {lastResult}
                </div>
              )}
            </div>
          </div>

          <TradeJournalPanel botSlug={mode} botTitle={meta.title} />
        </div>
      )}
    </WorkspaceShell>
  );
}
