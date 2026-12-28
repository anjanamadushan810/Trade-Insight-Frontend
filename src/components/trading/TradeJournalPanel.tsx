"use client";

import { useState } from "react";
import { Download, History, RefreshCw } from "lucide-react";
import { downloadTradeJournalCsv, fetchTradeJournal } from "@/services/botApi";
import { useAuthStore } from "@/stores/authStore";
import { useBotStore } from "@/stores/botStore";

export function TradeJournalPanel() {
  const user = useAuthStore((s) => s.user);
  const { trades, journalSummary } = useBotStore();
  const [loading, setLoading] = useState(false);

  if (!user) return null;

  async function handleRefresh() {
    setLoading(true);
    try {
      await fetchTradeJournal();
    } finally {
      setLoading(false);
    }
  }

  return (
    <section
      className="rounded-2xl border p-5"
      style={{
        backgroundColor: "var(--ti-bg-surface)",
        borderColor: "var(--ti-border-subtle)",
        boxShadow: "var(--ti-shadow-card)",
      }}
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-2.5">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-500/15 text-emerald-500">
            <History className="h-4 w-4" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold tracking-tight">Trade Journal &amp; Executions</h2>
            <p className="text-[11px] text-[var(--ti-text-secondary)]">
              {journalSummary.total_trades} trades &bull; {journalSummary.wins}W /{" "}
              {journalSummary.losses}L &bull; Win Rate{" "}
              <span className="font-mono-num font-bold text-emerald-500">
                {journalSummary.win_rate.toFixed(1)}%
              </span>{" "}
              &bull; Net{" "}
              <span
                className={`font-mono-num font-bold ${
                  journalSummary.net_pnl >= 0 ? "text-emerald-500" : "text-rose-500"
                }`}
              >
                {journalSummary.net_pnl >= 0 ? "+" : ""}
                {journalSummary.net_pnl.toFixed(2)} USD
              </span>
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void handleRefresh()}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition hover:border-emerald-500/40"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
            <span>Refresh</span>
          </button>

          <button
            type="button"
            onClick={() => void downloadTradeJournalCsv()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-500 transition hover:bg-emerald-500/20"
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {trades.length === 0 ? (
        <p className="mt-4 rounded-xl border border-dashed p-4 text-center text-xs text-[var(--ti-text-muted)]" style={{ borderColor: "var(--ti-border-subtle)" }}>
          No executed trades yet. Start the AI Auto Trader above to record trades in your journal.
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr
                className="border-b text-[10px] uppercase tracking-wider text-[var(--ti-text-muted)]"
                style={{ borderColor: "var(--ti-border-subtle)" }}
              >
                <th className="pb-2 pr-3">Time</th>
                <th className="pb-2 pr-3">Contract</th>
                <th className="pb-2 pr-3">Market</th>
                <th className="pb-2 pr-3">Type</th>
                <th className="pb-2 pr-3 text-right">Stake</th>
                <th className="pb-2 pr-3 text-right">Payout</th>
                <th className="pb-2 pr-3 text-right">P/L</th>
                <th className="pb-2 text-right">Result</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/5 font-mono-num">
              {trades.slice(0, 12).map((t) => {
                const won = t.status === "won";
                return (
                  <tr key={t.id} className="hover:bg-white/[0.02]">
                    <td className="py-2 pr-3 text-[var(--ti-text-muted)]">
                      {new Date(t.executed_at).toLocaleTimeString([], {
                        hour12: false,
                        hour: "2-digit",
                        minute: "2-digit",
                        second: "2-digit",
                      })}
                    </td>
                    <td className="py-2 pr-3 text-[var(--ti-text-secondary)]">
                      {t.deriv_contract_id || `#${t.id}`}
                    </td>
                    <td className="py-2 pr-3 font-sans font-semibold">{t.market}</td>
                    <td className="py-2 pr-3">{t.contract_type}</td>
                    <td className="py-2 pr-3 text-right">${t.buy_price.toFixed(2)}</td>
                    <td className="py-2 pr-3 text-right">${t.payout.toFixed(2)}</td>
                    <td
                      className={`py-2 pr-3 text-right font-bold ${
                        won ? "text-emerald-500" : "text-rose-500"
                      }`}
                    >
                      {t.profit >= 0 ? "+" : ""}
                      {t.profit.toFixed(2)}
                    </td>
                    <td className="py-2 text-right">
                      <span
                        className={`rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase ${
                          won
                            ? "bg-emerald-500/15 text-emerald-500"
                            : "bg-rose-500/15 text-rose-500"
                        }`}
                      >
                        {t.status}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
