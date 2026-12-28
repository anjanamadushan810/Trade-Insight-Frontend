"use client";

import { useMemo, useState } from "react";
import {
  LayoutGrid,
  Loader2,
  Play,
  Sparkles,
  Square,
  Terminal,
  Trash2,
} from "lucide-react";
import { stopAiAutoTrader } from "@/services/botApi";
import { publicMarketSocket } from "@/services/publicMarketSocket";
import { useAuthStore } from "@/stores/authStore";
import { useBotStore } from "@/stores/botStore";
import { useConsoleStore } from "@/stores/consoleStore";
import { SUPPORTED_MARKETS, useTickStore } from "@/stores/tickStore";

interface CommandDeckProps {
  defaultStake: number;
  defaultTakeProfit: number;
  defaultStopLoss: number;
  onLaunchClick: () => void;
}

export function CommandDeck({
  defaultStake,
  defaultTakeProfit,
  defaultStopLoss,
  onLaunchClick,
}: CommandDeckProps) {
  const [logFilter, setLogFilter] = useState<"all" | "trades" | "system">("all");
  const [stopping, setStopping] = useState(false);

  const { symbol, spot, pipSize, lastDigit, digitsHistory, ticksHistory, wsStatus } = useTickStore();
  const { entries, clearEntries } = useConsoleStore();
  const user = useAuthStore((s) => s.user);
  const { live } = useBotStore();

  const isRunning = ["running", "analyzing", "open_trade"].includes(live.status);
  const winRate =
    live.tradesCount > 0 ? ((live.winsCount / live.tradesCount) * 100).toFixed(1) : "—";

  const digitStats = useMemo(() => {
    const recent = digitsHistory.slice(-100);
    const total = recent.length;
    const counts = new Array<number>(10).fill(0);
      for (const d of recent) {
        if (d >= 0 && d <= 9) counts[d] += 1;
      }
      const pcts = counts.map((c) => (total > 0 ? (c / total) * 100 : 10));
      const maxPct = Math.max(...pcts);
      const minPct = Math.min(...pcts);
      return pcts.map((pct, digit) => ({
        digit,
        pct,
        isHot: total >= 10 && pct === maxPct,
        isCold: total >= 10 && pct === minPct,
      }));
    }, [digitsHistory]);

  const sparkPath = useMemo(() => {
    const pts = ticksHistory.slice(-28);
    if (pts.length < 2) return null;
    const quotes = pts.map((p) => p.quote);
    const min = Math.min(...quotes);
    const max = Math.max(...quotes);
    const span = max - min || 0.001;
    const w = 240;
    const h = 48;
    const coords = quotes.map((q, i) => {
      const x = (i / (quotes.length - 1)) * w;
      const y = h - 4 - ((q - min) / span) * (h - 8);
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    });
    return {
      line: `M ${coords.join(" L ")}`,
      area: `M ${coords.join(" L ")} L ${w},${h} L 0,${h} Z`,
    };
  }, [ticksHistory]);

  const filteredLogs = useMemo(() => {
    if (logFilter === "all") return entries;
    return entries.filter((e) => e.category === logFilter);
  }, [entries, logFilter]);

  async function handleStop() {
    if (!live.sessionId || stopping) return;
    setStopping(true);
    try {
      await stopAiAutoTrader(live.sessionId);
    } finally {
      setStopping(false);
    }
  }

  const statusPill = (() => {
    if (live.status === "analyzing") return { label: "Analyzing", cls: "bg-sky-500/20 text-sky-300 border-sky-400/30", dot: "bg-sky-400 animate-pulse" };
    if (live.status === "open_trade") return { label: "Open Trade", cls: "bg-emerald-500/20 text-emerald-300 border-emerald-400/30", dot: "bg-emerald-400 animate-ping" };
    if (live.status === "running") return { label: "Running", cls: "bg-emerald-500/20 text-emerald-300 border-emerald-400/30", dot: "bg-emerald-400" };
    if (live.status === "stopped_tp") return { label: "TP Reached", cls: "bg-emerald-500/20 text-emerald-300 border-emerald-400/30", dot: "bg-emerald-400" };
    if (live.status === "stopped_sl") return { label: "Stop Loss", cls: "bg-rose-500/20 text-rose-300 border-rose-400/30", dot: "bg-rose-400" };
    if (live.status === "stopped_manual") return { label: "Stopped", cls: "bg-amber-500/20 text-amber-300 border-amber-400/30", dot: "bg-amber-400" };
    return { label: user ? "Ready" : "Idle", cls: "bg-white/10 text-slate-300 border-white/15", dot: "bg-slate-400" };
  })();

  return (
        <section className="space-y-4">
          {/* Architectural Carbon-Indigo Hero Card */}
          <div className="relative overflow-hidden rounded-2xl border border-indigo-500/20 bg-gradient-to-br from-[#121521] via-[#15192B] to-[#0F131F] p-6 text-white shadow-[0_20px_50px_-24px_rgba(15,23,42,0.75)] sm:p-7">
            {/* Decorative subtle indigo & cyan radial glows */}
            <div
              className="pointer-events-none absolute -left-20 -top-24 h-72 w-72 rounded-full opacity-25 blur-3xl"
              style={{ background: "radial-gradient(circle, #6366F1 0%, transparent 70%)" }}
            />
            <div
              className="pointer-events-none absolute -bottom-24 right-10 h-64 w-64 rounded-full opacity-20 blur-3xl"
              style={{ background: "radial-gradient(circle, #22D3EE 0%, transparent 70%)" }}
            />

            <div className="relative grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
              {/* Left: Headline & Primary CTAs */}
              <div className="space-y-4 lg:col-span-5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-400/30 bg-indigo-500/15 px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.14em] text-indigo-300">
                  <Sparkles className="h-3 w-3" />
                  Quantitative Deriv Suite
                </span>

                <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl lg:text-[32px] lg:leading-[1.15]">
                  Trade Smarter.
                  <span className="block bg-gradient-to-r from-indigo-300 via-cyan-300 to-emerald-300 bg-clip-text text-transparent">
                    Automate Every Edge.
                  </span>
                </h1>

                      <p className="max-w-md text-xs leading-relaxed text-slate-300/85 sm:text-sm">
                        Real-time digit intelligence, smart risk guardrails, and automated bots ready for your
                        Deriv Demo or Real account.
                      </p>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    {isRunning ? (
                      <button
                        type="button"
                        disabled={stopping}
                        onClick={() => void handleStop()}
                        className="inline-flex items-center gap-2 rounded-xl bg-rose-500 px-5 py-2.5 text-xs font-bold text-white shadow-lg transition hover:bg-rose-400 disabled:opacity-60"
                      >
                        {stopping ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Square className="h-4 w-4 fill-current" />
                        )}
                        <span>Stop Auto Trader</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={onLaunchClick}
                        className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-indigo-600 px-5 py-2.5 text-xs font-bold text-white shadow-[0_8px_24px_-6px_rgba(99,102,241,0.8)] transition hover:from-indigo-400 hover:to-indigo-500 active:scale-[0.98]"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>{user ? "Start Auto Trader" : "Start Trading"}</span>
                      </button>
                    )}

                      <a
                href="#tools-catalog"
                      className="inline-flex items-center gap-2 rounded-xl border border-white/15 bg-white/[0.06] px-4 py-2.5 text-xs font-semibold text-slate-200 transition hover:bg-white/10"
                    >
                      <LayoutGrid className="h-3.5 w-3.5 text-cyan-300" />
                      <span>Explore Tools</span>
                    </a>
                  </div>
                </div>

                          {/* Center: Live Market Pulse & Digit Radar */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-xs lg:col-span-4">
                          <div className="flex items-center justify-between gap-2">
                            <select
                              value={symbol}
                              onChange={(e) => publicMarketSocket.changeSymbol(e.target.value)}
                              className="rounded-lg border border-white/10 bg-white/[0.06] px-2.5 py-1 text-xs font-bold text-white outline-none cursor-pointer"
                              aria-label="Select synthetic market"
                            >
                              {SUPPORTED_MARKETS.map((m) => (
                                <option key={m.symbol} value={m.symbol} className="bg-slate-900 text-white">
                                  {m.label}
                                </option>
                              ))}
                            </select>

                            <div className="flex items-center gap-2 font-mono-num text-xs">
                              <span className="font-bold text-white">
                                {spot !== null ? spot.toFixed(pipSize) : "Syncing..."}
                              </span>
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${wsStatus === "live"
                                    ? "bg-emerald-500/20 text-emerald-300"
                                    : "bg-amber-500/20 text-amber-300"
                                  }`}
                              >
                                {wsStatus === "live" && lastDigit !== null ? `D:${lastDigit}` : "LIVE"}
                              </span>
                            </div>
                          </div>

                          {/* Live Tick Sparkline */}
                          <div className="mt-2.5 h-12 w-full overflow-hidden rounded-lg bg-black/25 px-1">
                            {sparkPath ? (
                              <svg viewBox="0 0 240 48" className="h-full w-full" preserveAspectRatio="none">
                                <defs>
                                  <linearGradient id="heroSparkGrad" x1="0" y1="0" x2="0" y2="1">
                                    <stop offset="0%" stopColor="#22D3EE" stopOpacity="0.35" />
                                    <stop offset="100%" stopColor="#22D3EE" stopOpacity="0" />
                                  </linearGradient>
                                </defs>
                                <path d={sparkPath.area} fill="url(#heroSparkGrad)" />
                                <path d={sparkPath.line} fill="none" stroke="#22D3EE" strokeWidth="2" />
                              </svg>
                            ) : (
                              <div className="flex h-full items-center justify-center text-[11px] text-slate-400">
                                Streaming live ticks...
                              </div>
                            )}
                          </div>

                          {/* Compact 0-9 Digit Distribution Strip */}
                          <div className="mt-3 grid grid-cols-10 gap-1 text-center font-mono-num">
                            {digitStats.map((b) => {
                              const isLatest = lastDigit === b.digit;
                              return (
                                <div
                                  key={b.digit}
                                  className={`rounded-md py-1 transition ${isLatest
                                      ? "bg-indigo-500 text-white ring-1 ring-cyan-300"
                                      : b.isHot
                                        ? "bg-emerald-500/20 text-emerald-300"
                                        : b.isCold
                                          ? "bg-amber-500/20 text-amber-300"
                                          : "bg-white/[0.05] text-slate-300"
                                    }`}
                                >
                                  <div className="text-[10px] font-extrabold">{b.digit}</div>
                                  <div className="text-[8.5px] opacity-80">{b.pct.toFixed(0)}%</div>
                                </div>
                              );
                            })}
                          </div>
                        </div>

                        {/* Right: AI Auto Trader Session Card */}
                        <div className="rounded-2xl border border-white/10 bg-white/[0.05] p-4 backdrop-blur-xs lg:col-span-3">
                          <div className="flex items-start justify-between gap-2">
                            <div>
                              <p className="text-xs font-extrabold text-white">AI Auto Trader</p>
                              <p className="text-[10.5px] text-slate-400">
                                Martingale &bull; ${(isRunning ? live.currentStake : defaultStake).toFixed(2)}
                              </p>
                            </div>
                            <span
                              className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold ${statusPill.cls}`}
                            >
                              <span className={`h-1.5 w-1.5 rounded-full ${statusPill.dot}`} />
                              {statusPill.label}
                            </span>
                          </div>

                        <div className="mt-4 rounded-xl bg-black/25 px-3.5 py-3">
                          <span className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                            Session P/L
                          </span>
                          <p
                            className={`font-mono-num mt-0.5 text-2xl font-extrabold ${live.netPnl > 0
                                ? "text-emerald-400"
                                : live.netPnl < 0
                                  ? "text-rose-400"
                                  : "text-white"
                              }`}
                          >
                            {live.netPnl > 0 ? "+" : ""}
                            {live.netPnl.toFixed(2)}{" "}
                            <span className="text-xs font-semibold text-slate-400">
                              {user?.active_account?.currency ?? "USD"}
                            </span>
                          </p>
                        </div>

                              <div className="mt-3 grid grid-cols-3 gap-1.5 text-center font-mono-num text-[11px]">
                                <div className="rounded-lg bg-white/[0.04] py-1.5">
                                  <div className="text-[9px] uppercase text-slate-400">TP / SL</div>
                                  <div className="font-bold text-slate-200">
                                    ${defaultTakeProfit.toFixed(0)}/${defaultStopLoss.toFixed(0)}
                                  </div>
                                </div>
                                <div className="rounded-lg bg-white/[0.04] py-1.5">
                                  <div className="text-[9px] uppercase text-slate-400">Trades</div>
                                  <div className="font-bold text-slate-200">
                                    {live.winsCount}/{live.tradesCount}
                                  </div>
                                </div>
                                <div className="rounded-lg bg-white/[0.04] py-1.5">
                                  <div className="text-[9px] uppercase text-slate-400">Win %</div>
                                  <div className="font-bold text-emerald-400">
                                    {winRate === "—" ? "—" : `${winRate}%`}
                                  </div>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>

                          {/* Sleek Execution Console Strip */}
                          <div
                            id="execution-console"
                            className="overflow-hidden rounded-2xl border shadow-sm"
                            style={{
                              backgroundColor: "var(--ti-bg-console)",
                              borderColor: "var(--ti-border-subtle)",
                            }}
                          >
                            <div className="flex items-center justify-between border-b border-white/10 px-4 py-2">
                              <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-slate-300">
                                <span className="h-2 w-2 rounded-full bg-emerald-400" />
                                <Terminal className="h-3.5 w-3.5 text-indigo-400" />
                                <span>Activity Log</span>
                              </div>

                              <div className="flex items-center gap-2">
                                <div className="flex items-center gap-1 rounded-lg bg-white/5 p-0.5 text-[11px]">
                                  {(["all", "trades", "system"] as const).map((tab) => (
                                    <button
                                      key={tab}
                                      type="button"
                                      onClick={() => setLogFilter(tab)}
                                      className={`rounded-md px-2 py-0.5 font-semibold capitalize transition ${logFilter === tab
                                          ? "bg-indigo-500/30 text-indigo-200"
                                          : "text-slate-400 hover:text-white"
                                        }`}
                                    >
                                      {tab}
                                    </button>
                                  ))}
                                </div>
                                <button
                                  type="button"
                                  onClick={clearEntries}
                                  className="rounded-md p-1 text-slate-500 hover:bg-white/10 hover:text-slate-200"
                                  title="Clear console"
                                  aria-label="Clear console"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </div>

                            <div className="font-mono-num max-h-[135px] min-h-[100px] space-y-1.5 overflow-y-auto px-4 py-3 text-xs leading-relaxed text-slate-300">
                              {filteredLogs.length === 0 ? (
                                <p className="text-slate-500">No activity logs yet.</p>
                              ) : (
                                filteredLogs.map((row) => {
                                  const tone =
                                    row.level === "success"
                                      ? "text-emerald-400"
                                      : row.level === "warn"
                                        ? "text-amber-400"
                                        : row.level === "error"
                                          ? "text-rose-400"
                                          : "text-cyan-300";
                                  return (
                                    <div key={row.id} className="flex gap-3">
                                      <span className="shrink-0 text-slate-500">{row.timestamp}</span>
                                      <span className={tone}>{row.message}</span>
                                    </div>
                                  );
                                })
                              )}
                            </div>
                          </div>
                        </section>
                        );
}
