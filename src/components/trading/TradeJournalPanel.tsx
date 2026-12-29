"use client";

import { useMemo, useState } from "react";
import { Download, History, RefreshCw } from "lucide-react";
import { downloadTradeJournalCsv, fetchTradeJournal } from "@/services/botApi";
import { useAuthStore } from "@/stores/authStore";
import { getBotDisplayName, useBotStore } from "@/stores/botStore";

interface TradeJournalPanelProps {
  botSlug?: string;
  botTitle?: string;
}

export function TradeJournalPanel({ botSlug, botTitle }: TradeJournalPanelProps) {
  const user = useAuthStore((s) => s.user);
  const { trades, journalSummary } = useBotStore();
  const [loading, setLoading] = useState(false);
  const [scope, setScope] = useState<"bot" | "all">("bot");

  const botLabel = botTitle || getBotDisplayName(botSlug);
  const showAll = !botSlug || scope === "all";

  const displayedTrades = useMemo(() => {
    if (showAll) return trades;
    return trades.filter((t) => t.bot_slug === botSlug);
  }, [showAll, trades, botSlug]);

  const botOnlyCount = useMemo(
    () => (botSlug ? trades.filter((t) => t.bot_slug === botSlug).length : trades.length),
    [trades, botSlug]
  );

  const summary = useMemo(() => {
    if (showAll) {
      return journalSummary;
    }
    const total_trades = displayedTrades.length;
    const wins = displayedTrades.filter((t) => t.status === "won").length;
    const losses = displayedTrades.filter((t) => t.status === "lost").length;
    const win_rate = total_trades > 0 ? Math.round((wins / total_trades) * 1000) / 10 : 0;
    const net_pnl =
      Math.round(displayedTrades.reduce((acc, t) => acc + t.profit, 0) * 100) / 100;
    return { total_trades, wins, losses, win_rate, net_pnl };
  }, [showAll, journalSummary, displayedTrades]);

  if (!user) return null;

  async function handleRefresh() {
    setLoading(true);
    try {
      await fetchTradeJournal();
    } finally {
      setLoading(false);
    }
  }

  function handleExport() {
    if (!showAll && botSlug) {
      void downloadTradeJournalCsv(displayedTrades, botSlug);
      return;
    }
    void downloadTradeJournalCsv();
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
          <div
            className="flex h-9 w-9 items-center justify-center rounded-xl border"
            style={{
              borderColor: "var(--ti-border-strong)",
              backgroundColor: "var(--ti-bg-elevated)",
              color: "var(--ti-accent-primary)",
            }}
          >
            <History className="h-4 w-4" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-sm font-extrabold tracking-tight">
                Trade Journal &amp; Executions
              </h2>
              {botSlug && (
                <span
                  className="rounded-md border px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider"
                  style={{
                    borderColor: "var(--ti-border-subtle)",
                    backgroundColor: "var(--ti-bg-elevated)",
                    color: showAll ? "var(--ti-text-secondary)" : "var(--ti-accent-primary)",
                  }}
                >
                  {showAll ? "All Bots" : botLabel}
                </span>
              )}
            </div>
            <p className="text-[11px] text-[var(--ti-text-secondary)]">
              {summary.total_trades} trades &bull; {summary.wins}W / {summary.losses}L &bull; Win
              Rate{" "}
              <span className="font-mono-num font-bold text-[var(--ti-profit)]">
                {summary.win_rate.toFixed(1)}%
              </span>{" "}
              &bull; Net{" "}
              <span
                className={`font-mono-num font-bold ${
                  summary.net_pnl >= 0 ? "text-[var(--ti-profit)]" : "text-[var(--ti-danger)]"
                }`}
              >
                {summary.net_pnl >= 0 ? "+" : ""}
                {summary.net_pnl.toFixed(2)} USD
              </span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {botSlug && (
            <div
              className="inline-flex rounded-xl border p-0.5 text-[11px] font-semibold"
              style={{
                borderColor: "var(--ti-border-subtle)",
                backgroundColor: "var(--ti-bg-elevated)",
              }}
              role="tablist"
              aria-label="Journal scope filter"
            >
              <button
                type="button"
                role="tab"
                aria-selected={!showAll}
                onClick={() => setScope("bot")}
                className="rounded-lg px-2.5 py-1 transition"
                style={
                  !showAll
                    ? {
                        backgroundColor: "var(--ti-bg-surface)",
                        color: "var(--ti-accent-primary)",
                        boxShadow: "var(--ti-shadow-card)",
                      }
                    : { color: "var(--ti-text-secondary)" }
                }
              >
                {botLabel} Only ({botOnlyCount})
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={showAll}
                onClick={() => setScope("all")}
                className="rounded-lg px-2.5 py-1 transition"
                style={
                  showAll
                    ? {
                        backgroundColor: "var(--ti-bg-surface)",
                        color: "var(--ti-text-primary)",
                        boxShadow: "var(--ti-shadow-card)",
                      }
                    : { color: "var(--ti-text-secondary)" }
                }
              >
                All Bots ({trades.length})
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={() => void handleRefresh()}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition hover:border-[var(--ti-border-strong)]"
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
            onClick={handleExport}
            className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-semibold transition hover:border-[var(--ti-accent-primary)]"
            style={{
              borderColor: "var(--ti-border-strong)",
              backgroundColor: "var(--ti-bg-elevated)",
              color: "var(--ti-accent-primary)",
            }}
          >
            <Download className="h-3.5 w-3.5" />
            <span>Export CSV</span>
          </button>
        </div>
      </div>

      {displayedTrades.length === 0 ? (
        <p
          className="mt-4 rounded-xl border border-dashed p-4 text-center text-xs text-[var(--ti-text-muted)]"
          style={{ borderColor: "var(--ti-border-subtle)" }}
        >
          {botSlug && !showAll
            ? `No executed trades from ${botLabel} yet. Run ${botLabel} above, or switch to All Bots to see trades from other active bots.`
            : "No executed trades yet. Start a bot or place a trade above to record executions in your journal."}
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
                {showAll && <th className="pb-2 pr-3">Bot</th>}
                <th className="pb-2 pr-3">Contract</th>
                <th className="pb-2 pr-3">Market</th>
                <th className="pb-2 pr-3">Type</th>
                <th className="pb-2 pr-3 text-right">Stake</th>
                <th className="pb-2 pr-3 text-right">Payout</th>
                <th className="pb-2 pr-3 text-right">P/L</th>
                <th className="pb-2 text-right">Result</th>
              </tr>
            </thead>
            <tbody className="font-mono-num">
              {displayedTrades.slice(0, 12).map((t) => {
                const won = t.status === "won";
                const sourceLabel = t.bot_name || getBotDisplayName(t.bot_slug);
                const isCurrentBot = Boolean(botSlug && t.bot_slug === botSlug);
                return (
                  <tr
                    key={t.id}
                    className="border-t transition-colors hover:bg-[var(--ti-bg-elevated)]"
                    style={{ borderColor: "var(--ti-border-subtle)" }}
                  >
                    <td className="py-2 pr-3 text-[var(--ti-text-muted)]">
                      {new Date(t.executed_at).toLocaleTimeString([], {
                        hour12: false,
                        hour: "2-digit",
                        minute: "2-digit",
                        second: "2-digit",
                      })}
                    </td>
                    {showAll && (
                      <td className="py-2 pr-3 font-sans">
                        <span
                          className="inline-flex items-center rounded-md border px-2 py-0.5 text-[10px] font-semibold"
                          style={{
                            borderColor: isCurrentBot
                              ? "var(--ti-border-strong)"
                              : "var(--ti-border-subtle)",
                            backgroundColor: "var(--ti-bg-elevated)",
                            color: isCurrentBot
                              ? "var(--ti-accent-primary)"
                              : "var(--ti-text-secondary)",
                          }}
                        >
                          {sourceLabel}
                        </span>
                      </td>
                    )}
                    <td className="py-2 pr-3 text-[var(--ti-text-secondary)]">
                      {t.deriv_contract_id || `#${t.id}`}
                    </td>
                    <td className="py-2 pr-3 font-sans font-semibold">{t.market}</td>
                    <td className="py-2 pr-3">{t.contract_type}</td>
                    <td className="py-2 pr-3 text-right">${t.buy_price.toFixed(2)}</td>
                    <td className="py-2 pr-3 text-right">${t.payout.toFixed(2)}</td>
                    <td
                      className={`py-2 pr-3 text-right font-bold ${
                        won ? "text-[var(--ti-profit)]" : "text-[var(--ti-danger)]"
                      }`}
                    >
                      {t.profit >= 0 ? "+" : ""}
                      {t.profit.toFixed(2)}
                    </td>
                    <td className="py-2 text-right">
                      <span
                        className="rounded-md px-1.5 py-0.5 text-[10px] font-bold uppercase"
                        style={
                          won
                            ? {
                                backgroundColor: "var(--ti-profit-soft)",
                                color: "var(--ti-profit)",
                              }
                            : {
                                backgroundColor: "var(--ti-danger-soft)",
                                color: "var(--ti-danger)",
                              }
                        }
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
