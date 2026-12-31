"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowLeft, Bot, Flame, Loader2, Radar, Zap } from "lucide-react";
import { executeInstantTrade } from "@/services/botApi";
import { publicMarketSocket } from "@/services/publicMarketSocket";
import { useAuthStore } from "@/stores/authStore";
import { IDLE_BOT_LIVE, useBotStore } from "@/stores/botStore";
import { useConsoleStore } from "@/stores/consoleStore";
import { SUPPORTED_MARKETS, useTickStore } from "@/stores/tickStore";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { BotAutoRunnerPanel } from "@/components/trading/BotAutoRunnerPanel";
import { HelpTipButton } from "@/components/trading/BotHelpModal";
import { BOT_HELP_TOPICS } from "@/components/trading/botHelpTopics";
import { SessionPnlHud } from "@/components/trading/SessionPnlHud";
import { TradeJournalPanel } from "@/components/trading/TradeJournalPanel";

const WINDOWS = [25, 50, 100, 500, 1000] as const;

export function DigitPulseWorkspace() {
  const { symbol, spot, pipSize, lastDigit, digitsHistory, wsStatus } = useTickStore();
  const user = useAuthStore((s) => s.user);
  const activeBalance = useAuthStore((s) => s.activeBalance);
  const live = useBotStore((s) => s.sessionsByBot["digit-pulse"]) ?? IDLE_BOT_LIVE;
  const addConsoleEntry = useConsoleStore((s) => s.addEntry);

  const [manualPnl, setManualPnl] = useState(0);
  const [execTab, setExecTab] = useState<"auto" | "instant">("auto");
  const [windowSize, setWindowSize] = useState<number>(100);
  const [barrier, setBarrier] = useState<number>(4);
  const [stake, setStake] = useState<string>("1.0");
  const [duration, setDuration] = useState<string>("1");
  const [confirmReal, setConfirmReal] = useState(false);
  const [busyContract, setBusyContract] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<string | null>(null);

  const sample = useMemo(
    () => digitsHistory.slice(-windowSize),
    [digitsHistory, windowSize]
  );

  const stats = useMemo(() => {
    const total = sample.length;
    const counts = new Array<number>(10).fill(0);
    let even = 0;
    let over = 0;
    let under = 0;
    for (const d of sample) {
      counts[d] += 1;
      if (d % 2 === 0) even += 1;
      if (d > barrier) over += 1;
      if (d < barrier) under += 1;
    }

    const pcts = counts.map((c) => (total > 0 ? (c / total) * 100 : 10));
    const maxPct = Math.max(...pcts);
    const minPct = Math.min(...pcts);
    const hotDigit = pcts.indexOf(maxPct);
    const coldDigit = pcts.indexOf(minPct);

    let streakLen = 0;
    let streakKind = "—";
    if (total > 0) {
      const targetEven = sample[total - 1] % 2 === 0;
      streakKind = targetEven ? "EVEN" : "ODD";
      for (let i = total - 1; i >= 0; i--) {
        if ((sample[i] % 2 === 0) === targetEven) streakLen += 1;
        else break;
      }
    }

    return {
      total,
      counts,
      pcts,
      hotDigit,
      coldDigit,
      evenPct: total > 0 ? (even / total) * 100 : 50,
      oddPct: total > 0 ? ((total - even) / total) * 100 : 50,
      overPct: total > 0 ? (over / total) * 100 : 50,
      underPct: total > 0 ? (under / total) * 100 : 50,
      streakLen,
      streakKind,
    };
  }, [sample, barrier]);

  const isReal = user?.active_account?.account_type === "real";

  async function runInstant(
    contractType: "DIGITOVER" | "DIGITUNDER" | "DIGITEVEN" | "DIGITODD" | "DIGITDIFF" | "DIGITMATCH",
    openConnectModal: () => void
  ) {
    if (!user) {
      openConnectModal();
      return;
    }
    setFeedback(null);
    const parsedStake = Number(stake);
    const parsedDur = Math.round(Number(duration) || 1);
    if (Number.isNaN(parsedStake) || parsedStake < 0.35) {
      setFeedback("Stake must be at least $0.35.");
      return;
    }
    if (parsedDur < 1 || parsedDur > 10) {
      setFeedback("Digit contracts require 1–10 Ticks.");
      return;
    }
    if (contractType === "DIGITOVER" && barrier >= 9) {
      setFeedback("Over 9 is invalid because no digit is strictly above 9. Pick 0–8.");
      return;
    }
    if (contractType === "DIGITUNDER" && barrier <= 0) {
      setFeedback("Under 0 is invalid because no digit is strictly below 0. Pick 1–9.");
      return;
    }
    if (isReal && !confirmReal) {
      setFeedback("Confirm real-account execution checkbox first.");
      return;
    }
    setBusyContract(contractType);
    try {
      const trade = await executeInstantTrade({
        market: symbol,
        contract_type: contractType,
        stake: parsedStake,
        duration: parsedDur,
        duration_unit: "t",
        barrier: ["DIGITOVER", "DIGITUNDER", "DIGITDIFF", "DIGITMATCH"].includes(contractType)
          ? String(barrier)
          : undefined,
        confirm_real: isReal ? confirmReal : false,
        bot_slug: "digit-pulse",
      });
      const won = trade.status === "won";
      setManualPnl((prev) => Math.round((prev + trade.profit) * 100) / 100);
      addConsoleEntry({
        level: won ? "success" : "warn",
        category: "trades",
        message: `Digit Pulse ${won ? "WON" : "LOST"} (${contractType} · ${parsedDur}t) · ${
          trade.profit >= 0 ? "+" : ""
        }${trade.profit.toFixed(2)}`,
      });
      setFeedback(
        `${won ? "WON" : "LOST"} #${trade.deriv_contract_id}: ${
          trade.profit >= 0 ? "+" : ""
        }$${trade.profit.toFixed(2)}`
      );
    } catch (err) {
      setFeedback(err instanceof Error ? err.message : "Trade execution failed");
    } finally {
      setBusyContract(null);
    }
  }

  return (
    <WorkspaceShell>
      {({ openConnectModal }) => (
        <div className="space-y-6">
          {/* Header */}
          <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex items-center gap-3">
              <Link
                href="/"
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border hover:border-[#FF5416]/45"
                style={{
                  borderColor: "var(--ti-border-subtle)",
                  backgroundColor: "var(--ti-bg-surface)",
                }}
              >
                <ArrowLeft className="h-4 w-4" />
              </Link>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <Radar className="h-5 w-5 text-[#FF5416]" />
                  <h1 className="text-xl font-extrabold tracking-tight">Digit Pulse</h1>
                  <span className="rounded-md bg-[#FF5416]/15 px-2 py-0.5 text-[10px] font-bold text-[#FF5416]">
                    ANALYZER + AUTO BOT
                  </span>
                  <HelpTipButton topic={BOT_HELP_TOPICS.digitPulse} label="How it works" />
                </div>
                <p className="text-xs text-[var(--ti-text-secondary)]">
                  Real-time 0–9 last-digit distribution, automated Martingale/Fixed runner, and 1-click execution.
                </p>
              </div>
            </div>

            <SessionPnlHud
              botSlug="digit-pulse"
              botTitle="Digit Pulse"
              sessionPnl={Math.round((manualPnl + live.netPnl) * 100) / 100}
              balance={activeBalance}
              connected={Boolean(user)}
              isAutoRunning={["running", "analyzing", "open_trade"].includes(live.status)}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Market & Window Controls */}
            <div className="flex flex-wrap items-center gap-2">
              <select
                value={symbol}
                onChange={(e) => publicMarketSocket.changeSymbol(e.target.value)}
                className="rounded-xl border px-3 py-2 text-xs font-bold outline-none"
                style={{
                  borderColor: "var(--ti-border-strong)",
                  backgroundColor: "var(--ti-bg-surface)",
                }}
              >
                {SUPPORTED_MARKETS.map((m) => (
                  <option key={m.symbol} value={m.symbol}>
                    {m.label}
                  </option>
                ))}
              </select>

              <div
                className="flex items-center rounded-xl border p-0.5 text-xs"
                style={{
                  borderColor: "var(--ti-border-subtle)",
                  backgroundColor: "var(--ti-bg-surface)",
                }}
              >
                {WINDOWS.map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => setWindowSize(w)}
                    className={`rounded-lg px-2.5 py-1 font-mono-num font-semibold transition ${
                      windowSize === w
                        ? "bg-[#FF5416]/18 text-[#FF5416]"
                        : "text-[var(--ti-text-secondary)]"
                    }`}
                  >
                    {w}
                  </button>
                ))}
              </div>
              <HelpTipButton topic={BOT_HELP_TOPICS.digitPulse} ariaLabel="Explain Tick Windows" />
            </div>
          </div>

          {/* Main Grid */}
          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            {/* Left 8 cols: 0-9 Frequency Histogram + Split Gauges */}
            <div
              className="space-y-5 rounded-2xl border p-5 xl:col-span-8"
              style={{
                backgroundColor: "var(--ti-bg-surface)",
                borderColor: "var(--ti-border-subtle)",
                boxShadow: "var(--ti-shadow-card)",
              }}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="font-mono-num text-2xl font-extrabold">
                    {spot !== null ? spot.toFixed(pipSize) : "—"}
                  </span>
                  {lastDigit !== null && (
                    <span className="rounded-xl bg-[#FF5416]/15 px-3 py-1 font-mono-num text-sm font-extrabold text-[#FF5416]">
                      Last Digit: {lastDigit}
                    </span>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 text-xs">
                  <span className="inline-flex items-center gap-1 rounded-lg bg-[#22C55E]/15 px-2.5 py-1 font-semibold text-[var(--ti-profit)]">
                    <Flame className="h-3.5 w-3.5" />
                    Hot: {stats.total > 0 ? `${stats.hotDigit} (${stats.pcts[stats.hotDigit].toFixed(1)}%)` : "—"}
                  </span>
                  <span className="rounded-lg bg-[#EF4444]/15 px-2.5 py-1 font-semibold text-[var(--ti-danger)]">
                    Cold: {stats.total > 0 ? `${stats.coldDigit} (${stats.pcts[stats.coldDigit].toFixed(1)}%)` : "—"}
                  </span>
                  <span
                    className="rounded-lg border px-2.5 py-1 font-mono-num text-[var(--ti-text-secondary)]"
                    style={{
                      borderColor: "var(--ti-border-subtle)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  >
                    {stats.streakLen}x {stats.streakKind}
                  </span>
                </div>
              </div>

              {/* 0-9 Bars */}
              <div
                className="rounded-xl border p-4"
                style={{
                  borderColor: "var(--ti-border-subtle)",
                  backgroundColor: "var(--ti-bg-elevated)",
                }}
              >
                <div className="grid grid-cols-10 gap-2">
                  {stats.pcts.map((pct, digit) => {
                    const isHot = digit === stats.hotDigit;
                    const isCold = digit === stats.coldDigit;
                    const isLatest = digit === lastDigit;
                    return (
                      <div key={digit} className="flex flex-col items-center gap-1.5">
                        <span className="font-mono-num text-[11px] font-bold text-[var(--ti-text-secondary)]">
                          {pct.toFixed(1)}%
                        </span>
                        <div
                          className={`flex h-36 w-full items-end overflow-hidden rounded-lg p-1 ${
                            isLatest
                              ? "bg-[#FF5416]/15 ring-1 ring-[#FF5416]"
                              : "bg-black/15"
                          }`}
                        >
                          <div
                            className={`w-full rounded-md transition-all duration-300 ${
                              isHot
                                ? "bg-[#22C55E]"
                                : isCold
                                ? "bg-[#EF4444]"
                                : isLatest
                                ? "bg-[#FF5416]"
                                : "bg-[#FF7A45]/60"
                            }`}
                            style={{ height: `${Math.min(100, Math.max(8, pct * 4.2))}%` }}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => setBarrier(digit)}
                          className={`flex h-8 w-8 items-center justify-center rounded-lg font-mono-num text-xs font-extrabold transition ${
                            barrier === digit
                              ? "bg-[#FF5416] text-white shadow-sm"
                              : "bg-black/15 text-[var(--ti-text-primary)] hover:bg-[#FF5416]/20"
                          }`}
                          title={`Set barrier to digit ${digit}`}
                        >
                          {digit}
                        </button>
                      </div>
                    );
                  })}
                </div>
                <p className="mt-3 text-center text-[11px] text-[var(--ti-text-muted)]">
                  Sample: {stats.total} ticks ({wsStatus.toUpperCase()}) &bull; Click any digit (0–9) to set Target Digit ({barrier})
                </p>
              </div>

              {/* Even/Odd & Over/Under Split */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div
                  className="rounded-xl border p-3.5"
                  style={{
                    borderColor: "var(--ti-border-subtle)",
                    backgroundColor: "var(--ti-bg-elevated)",
                  }}
                >
                  <div className="mb-2 flex justify-between text-xs font-bold">
                    <span className="text-[var(--ti-profit)]">EVEN {stats.evenPct.toFixed(1)}%</span>
                    <span className="text-[#FF6B35]">ODD {stats.oddPct.toFixed(1)}%</span>
                  </div>
                  <div className="flex h-2.5 overflow-hidden rounded-full bg-[#FF6B35]/25">
                    <div
                      className="bg-[#22C55E] transition-all duration-300"
                      style={{ width: `${stats.evenPct}%` }}
                    />
                  </div>
                </div>

                <div
                  className="rounded-xl border p-3.5"
                  style={{
                    borderColor: "var(--ti-border-subtle)",
                    backgroundColor: "var(--ti-bg-elevated)",
                  }}
                >
                  <div className="mb-2 flex justify-between text-xs font-bold">
                    <span className="text-[#3B82F6]">
                      OVER {barrier}: {stats.overPct.toFixed(1)}%
                    </span>
                    <span className="text-[var(--ti-danger)]">
                      UNDER {barrier}: {stats.underPct.toFixed(1)}%
                    </span>
                  </div>
                  <div className="flex h-2.5 overflow-hidden rounded-full bg-[#EF4444]/25">
                    <div
                      className="bg-[#3B82F6] transition-all duration-300"
                      style={{ width: `${stats.overPct}%` }}
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Right 4 cols: Dual-Tab Execution (Auto Bot Runner | 1-Click Instant) */}
            <div
              className="space-y-4 rounded-2xl border p-5 xl:col-span-4"
              style={{
                backgroundColor: "var(--ti-bg-surface)",
                borderColor: "var(--ti-border-subtle)",
                boxShadow: "var(--ti-shadow-card)",
              }}
            >
              {/* Mode Tabs */}
              <div
                className="grid grid-cols-2 gap-1 rounded-xl border p-1"
                style={{
                  borderColor: "var(--ti-border-subtle)",
                  backgroundColor: "var(--ti-bg-elevated)",
                }}
              >
                <button
                  type="button"
                  onClick={() => setExecTab("auto")}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold transition ${
                    execTab === "auto"
                      ? "bg-gradient-to-r from-[#FF5416] to-[#DC2626] text-white shadow-sm"
                      : "text-[var(--ti-text-secondary)] hover:text-[var(--ti-text-primary)]"
                  }`}
                >
                  <Bot className="h-3.5 w-3.5" />
                  <span>Auto Bot</span>
                </button>
                <button
                  type="button"
                  onClick={() => setExecTab("instant")}
                  className={`flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold transition ${
                    execTab === "instant"
                      ? "bg-gradient-to-r from-[#FF5416] to-[#DC2626] text-white shadow-sm"
                      : "text-[var(--ti-text-secondary)] hover:text-[var(--ti-text-primary)]"
                  }`}
                >
                  <Zap className="h-3.5 w-3.5" />
                  <span>Instant Click</span>
                </button>
              </div>

              {execTab === "auto" ? (
                <BotAutoRunnerPanel
                  botSlug="digit-pulse"
                  botTitle="Digit Pulse"
                  market={symbol}
                  barrier={barrier}
                  onBarrierChange={setBarrier}
                  defaultContract="CALL"
                  onOpenConnectModal={openConnectModal}
                />
              ) : (
                <div className="space-y-4">
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[var(--ti-text-secondary)]">
                        Stake ($)
                      </label>
                      <input
                        type="number"
                        min="0.35"
                        step="0.1"
                        value={stake}
                        onChange={(e) => setStake(e.target.value)}
                        className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold outline-none focus:border-[#FF5416]"
                        style={{
                          borderColor: "var(--ti-border-strong)",
                          backgroundColor: "var(--ti-bg-elevated)",
                        }}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[var(--ti-text-secondary)]">
                        Target Digit (0–9)
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="9"
                        value={barrier}
                        onChange={(e) =>
                          setBarrier(Math.max(0, Math.min(9, Number(e.target.value) || 0)))
                        }
                        className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold outline-none focus:border-[#FF5416]"
                        style={{
                          borderColor: "var(--ti-border-strong)",
                          backgroundColor: "var(--ti-bg-elevated)",
                        }}
                      />
                    </div>
                  </div>

                  {/* Duration (Digit contracts execute in Ticks 1-10t on Deriv) */}
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[var(--ti-text-secondary)]">
                        Duration Unit
                      </label>
                      <div
                        className="rounded-xl border px-3 py-2 font-bold text-[var(--ti-text-secondary)]"
                        style={{
                          borderColor: "var(--ti-border-subtle)",
                          backgroundColor: "var(--ti-bg-elevated)",
                        }}
                      >
                        Ticks (1–10t)
                      </div>
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[var(--ti-text-secondary)]">
                        Ticks
                      </label>
                      <input
                        type="number"
                        min="1"
                        max="10"
                        value={duration}
                        onChange={(e) => setDuration(e.target.value)}
                        className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold outline-none focus:border-[#FF5416]"
                        style={{
                          borderColor: "var(--ti-border-strong)",
                          backgroundColor: "var(--ti-bg-elevated)",
                        }}
                      />
                    </div>
                  </div>

                  {isReal && (
                    <label className="flex cursor-pointer items-start gap-2 rounded-xl border border-[#FF5416]/40 bg-[#FF5416]/10 p-2.5 text-[11px] text-[#FF6B35]">
                      <input
                        type="checkbox"
                        checked={confirmReal}
                        onChange={(e) => setConfirmReal(e.target.checked)}
                        className="mt-0.5 accent-[#FF5416]"
                      />
                      <span>Confirm real-money execution on {user?.active_account?.login_id}</span>
                    </label>
                  )}

                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    {(
                      [
                        {
                          type: "DIGITOVER",
                          label: barrier >= 9 ? "Over 9 (N/A)" : `Over ${barrier}`,
                          invalid: barrier >= 9,
                          cls: "bg-[#3B82F6]/15 text-[#3B82F6] border-[#3B82F6]/35 hover:bg-[#3B82F6]/25",
                        },
                        {
                          type: "DIGITUNDER",
                          label: barrier <= 0 ? "Under 0 (N/A)" : `Under ${barrier}`,
                          invalid: barrier <= 0,
                          cls: "bg-[#EF4444]/15 text-[var(--ti-danger)] border-[#EF4444]/35 hover:bg-[#EF4444]/25",
                        },
                        {
                          type: "DIGITEVEN",
                          label: "Even",
                          invalid: false,
                          cls: "bg-[#22C55E]/15 text-[var(--ti-profit)] border-[#22C55E]/35 hover:bg-[#22C55E]/25",
                        },
                        {
                          type: "DIGITODD",
                          label: "Odd",
                          invalid: false,
                          cls: "bg-[#F59E0B]/15 text-[#D97706] border-[#F59E0B]/35 hover:bg-[#F59E0B]/25",
                        },
                        {
                          type: "DIGITDIFF",
                          label: `Differs ${barrier}`,
                          invalid: false,
                          cls: "bg-gradient-to-r from-[#FF5416] to-[#DC2626] text-white border-[#FF5416] hover:brightness-110",
                        },
                        {
                          type: "DIGITMATCH",
                          label: `Matches ${barrier}`,
                          invalid: false,
                          cls: "border-[var(--ti-border-strong)] bg-[var(--ti-bg-elevated)] text-[var(--ti-text-primary)] hover:border-[#FF5416]/50",
                        },
                      ] as const
                    ).map((btn) => (
                      <button
                        key={btn.type}
                        type="button"
                        disabled={busyContract !== null || btn.invalid}
                        title={
                          btn.invalid
                            ? "Select barrier 0–8 for Over or 1–9 for Under"
                            : undefined
                        }
                        onClick={() => void runInstant(btn.type, openConnectModal)}
                        className={`flex items-center justify-center gap-1.5 rounded-xl border py-2.5 font-bold transition disabled:cursor-not-allowed disabled:opacity-45 ${btn.cls}`}
                      >
                        {busyContract === btn.type && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        <span>{btn.label}</span>
                      </button>
                    ))}
                  </div>

                  {feedback && (
                    <div
                      className="rounded-xl border p-3 font-mono-num text-xs"
                      style={{
                        borderColor: "var(--ti-border-strong)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      {feedback}
                    </div>
                  )}
                </div>
              )}
            </div>
          </div>

          <TradeJournalPanel botSlug="digit-pulse" botTitle="Digit Pulse" />
        </div>
      )}
    </WorkspaceShell>
  );
}
