"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Sparkles } from "lucide-react";
import { publicMarketSocket } from "@/services/publicMarketSocket";
import { useAuthStore } from "@/stores/authStore";
import { IDLE_BOT_LIVE, useBotStore } from "@/stores/botStore";
import { SUPPORTED_MARKETS, useTickStore } from "@/stores/tickStore";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { BotAutoRunnerPanel } from "@/components/trading/BotAutoRunnerPanel";
import { SessionPnlHud } from "@/components/trading/SessionPnlHud";
import { TradeJournalPanel } from "@/components/trading/TradeJournalPanel";

const HEAT_WINDOWS = [25, 50, 100, 500, 1000] as const;

export function DigitPulseProWorkspace() {
  const { symbol, digitsHistory, lastDigit } = useTickStore();
  const user = useAuthStore((s) => s.user);
  const activeBalance = useAuthStore((s) => s.activeBalance);
  const live = useBotStore((s) => s.sessionsByBot["digit-pulse-pro"]) ?? IDLE_BOT_LIVE;
  const [targetDigit, setTargetDigit] = useState<number>(0);

  const matrix = useMemo(() => {
    return HEAT_WINDOWS.map((win) => {
      const slice = digitsHistory.slice(-win);
      const counts = new Array<number>(10).fill(0);
      for (const d of slice) counts[d] += 1;
      const total = slice.length;
      const pcts = counts.map((c) => (total > 0 ? (c / total) * 100 : 10));
      return { win, total, pcts };
    });
  }, [digitsHistory]);

  return (
    <WorkspaceShell>
      {({ openConnectModal }) => (
        <div className="space-y-6">
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-3">
              <Link
                href="/"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border hover:border-[#FF5416]/45"
                style={{ borderColor: "var(--ti-border-subtle)", backgroundColor: "var(--ti-bg-surface)" }}
              >
                <ArrowLeft className="h-4 w-4" />
              </Link>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Sparkles className="h-5 w-5 text-[#FF5416]" />
                  <h1 className="text-xl font-extrabold tracking-tight">Digit Pulse Pro</h1>
                  <span className="rounded-md bg-[#FF5416]/15 px-2 py-0.5 text-[10px] font-bold text-[#FF5416]">
                    MULTI-WINDOW HEATMAP
                  </span>
                </div>
                <p className="text-xs text-[var(--ti-text-secondary)]">
                  Compare 25–1000 tick windows simultaneously and run automated Matches/Differs or Over/Under bots.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <SessionPnlHud
                botSlug="digit-pulse-pro"
                botTitle="Digit Pulse Pro"
                sessionPnl={live.netPnl}
                balance={activeBalance}
                connected={Boolean(user)}
                isAutoRunning={["running", "analyzing", "open_trade"].includes(live.status)}
              />
              <select
                value={symbol}
                onChange={(e) => publicMarketSocket.changeSymbol(e.target.value)}
                className="rounded-xl border px-3 py-2 text-xs font-bold outline-none"
                style={{ borderColor: "var(--ti-border-strong)", backgroundColor: "var(--ti-bg-surface)" }}
              >
                {SUPPORTED_MARKETS.map((m) => (
                  <option key={m.symbol} value={m.symbol}>
                    {m.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            {/* Heatmap Matrix */}
            <div
              className="rounded-2xl border p-5 xl:col-span-8 overflow-x-auto"
              style={{
                backgroundColor: "var(--ti-bg-surface)",
                borderColor: "var(--ti-border-subtle)",
                boxShadow: "var(--ti-shadow-card)",
              }}
            >
              <div className="mb-4 flex items-center justify-between">
                <h2 className="text-sm font-extrabold">0–9 Multi-Window Heatmap</h2>
                <span className="font-mono-num text-xs text-[var(--ti-text-secondary)]">
                  Last Digit: <strong className="text-[#FF5416]">{lastDigit ?? "—"}</strong>
                </span>
              </div>

              <table className="w-full min-w-[540px] border-separate border-spacing-1.5 text-center text-xs">
                <thead>
                  <tr className="text-[11px] font-bold text-[var(--ti-text-muted)]">
                    <th className="py-1 text-left">Window</th>
                    {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                      <th key={d}>
                        <button
                          type="button"
                          onClick={() => setTargetDigit(d)}
                          className={`mx-auto flex h-7 w-7 items-center justify-center rounded-lg font-mono-num transition ${
                            targetDigit === d
                              ? "bg-[#FF5416] text-white font-extrabold"
                              : "bg-black/15 hover:bg-[#FF5416]/20"
                          }`}
                        >
                          {d}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="font-mono-num">
                  {matrix.map((row) => {
                    const maxP = Math.max(...row.pcts);
                    const minP = Math.min(...row.pcts);
                    return (
                      <tr key={row.win}>
                        <td className="py-1.5 pr-2 text-left text-[11px] font-bold text-[var(--ti-text-secondary)]">
                          {row.win}t
                        </td>
                        {row.pcts.map((pct, d) => {
                          const isHot = row.total >= 10 && pct === maxP;
                          const isCold = row.total >= 10 && pct === minP;
                          return (
                            <td
                              key={d}
                              onClick={() => setTargetDigit(d)}
                              className={`cursor-pointer rounded-lg py-2 text-[11px] font-bold transition ${
                                isHot
                                  ? "bg-[#22C55E]/20 text-[var(--ti-profit)] ring-1 ring-[#22C55E]/50"
                                  : isCold
                                  ? "bg-[#EF4444]/18 text-[var(--ti-danger)] ring-1 ring-[#EF4444]/40"
                                  : pct >= 12
                                  ? "bg-[#FF5416]/15 text-[#FF5416]"
                                  : "bg-black/10 text-[var(--ti-text-secondary)]"
                              }`}
                            >
                              {pct.toFixed(0)}%
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Automated Digit Bot Runner */}
            <div
              className="space-y-4 rounded-2xl border p-5 xl:col-span-4"
              style={{
                backgroundColor: "var(--ti-bg-surface)",
                borderColor: "var(--ti-border-subtle)",
                boxShadow: "var(--ti-shadow-card)",
              }}
            >
              <h2 className="text-sm font-extrabold">Auto-Trigger Bot Runner</h2>
              <BotAutoRunnerPanel
                botSlug="digit-pulse-pro"
                botTitle="Digit Pulse Pro"
                market={symbol}
                barrier={targetDigit}
                onBarrierChange={setTargetDigit}
                defaultContract="DIGITDIFF"
                defaultMultiplier={2.2}
                defaultMaxSteps={4}
                onOpenConnectModal={openConnectModal}
              />
            </div>
          </div>

          <TradeJournalPanel botSlug="digit-pulse-pro" botTitle="Digit Pulse Pro" />
        </div>
      )}
    </WorkspaceShell>
  );
}
