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
    if (live.status === "analyzing") return { label: "Analyzing", cls: "bg-[#F0B90B]/15 text-[#F0B90B] border-[#F0B90B]/30", dot: "bg-[#F0B90B] animate-pulse" };
    if (live.status === "open_trade") return { label: "Open Trade", cls: "bg-[#0ECB81]/20 text-[#0ECB81] border-[#0ECB81]/35", dot: "bg-[#0ECB81] animate-ping" };
    if (live.status === "running") return { label: "Running", cls: "bg-[#0ECB81]/20 text-[#0ECB81] border-[#0ECB81]/35", dot: "bg-[#0ECB81]" };
    if (live.status === "stopped_tp") return { label: "TP Reached", cls: "bg-[#0ECB81]/20 text-[#0ECB81] border-[#0ECB81]/35", dot: "bg-[#0ECB81]" };
    if (live.status === "stopped_sl") return { label: "Stop Loss", cls: "bg-[#F6465D]/20 text-[#F6465D] border-[#F6465D]/35", dot: "bg-[#F6465D]" };
    if (live.status === "stopped_manual") return { label: "Stopped", cls: "bg-[#F0B90B]/15 text-[#F0B90B] border-[#F0B90B]/30", dot: "bg-[#F0B90B]" };
    return { label: user ? "Ready" : "Idle", cls: "bg-white/[0.06] text-[#848E9C] border-white/10", dot: "bg-[#848E9C]" };
  })();

  return (
    <section className="space-y-4">
        {/* Pro Exchange Obsidian & Gold Hero Card */}
        <div className="relative overflow-hidden rounded-2xl border border-[#2B3139] bg-gradient-to-br from-[#161920] via-[#181B22] to-[#111419] p-6 text-[#EAECEF] shadow-[0_20px_50px_-24px_rgba(0,0,0,0.8)] sm:p-7">
          {/* Subtle Champagne Gold radial ambient glow */}
          <div
            className="pointer-events-none absolute -left-16 -top-24 h-72 w-72 rounded-full opacity-18 blur-3xl"
            style={{ background: "radial-gradient(circle, #F0B90B 0%, transparent 70%)" }}
          />
          <div
            className="pointer-events-none absolute -bottom-24 right-10 h-64 w-64 rounded-full opacity-12 blur-3xl"
            style={{ background: "radial-gradient(circle, #0ECB81 0%, transparent 70%)" }}
          />

          <div className="relative grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
            {/* Left: Headline & Primary CTAs */}
            <div className="space-y-4 lg:col-span-5">
                <span className="inline-flex items-center gap-1.5 rounded-full border border-[#F0B90B]/30 bg-[#F0B90B]/10 px-3 py-1 text-[10.5px] font-bold uppercase tracking-[0.14em] text-[#F0B90B]">
                  <Sparkles className="h-3 w-3" />
                  Deriv Automated Exchange Suite
                </span>

                <h1 className="text-2xl font-extrabold tracking-tight sm:text-3xl lg:text-[32px] lg:leading-[1.15]">
                  Trade Smarter.
                    <span className="block bg-gradient-to-r from-[#F0B90B] via-[#FCD535] to-[#0ECB81] bg-clip-text text-transparent">
                      Automate Every Edge.
                    </span>
                </h1>

                  <p className="max-w-md text-xs leading-relaxed text-[#848E9C] sm:text-sm">
                    Real-time digit intelligence, strict risk guardrails, and automated bots ready for your
                    Deriv Demo or Real account.
                  </p>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    {isRunning ? (
                      <button
                        type="button"
                        disabled={stopping}
                        onClick={() => void handleStop()}
                        className="inline-flex items-center gap-2 rounded-xl bg-[#F6465D] px-5 py-2.5 text-xs font-extrabold text-white shadow-lg transition hover:bg-[#ff5b70] disabled:opacity-60"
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
                        className="inline-flex items-center gap-2 rounded-xl bg-[#F0B90B] px-5 py-2.5 text-xs font-extrabold text-[#0B0E11] shadow-[0_8px_24px_-6px_rgba(240,185,11,0.65)] transition hover:bg-[#FCD535] active:scale-[0.98]"
                      >
                        <Play className="h-3.5 w-3.5 fill-current" />
                        <span>{user ? "Start Auto Trader" : "Start Trading"}</span>
                      </button>
                    )}

                    <a
                      href="#tools-catalog"
                      className="inline-flex items-center gap-2 rounded-xl border border-[#2B3139] bg-[#1E2329] px-4 py-2.5 text-xs font-semibold text-[#EAECEF] transition hover:border-[#F0B90B]/45"
                    >
                      <LayoutGrid className="h-3.5 w-3.5 text-[#F0B90B]" />
                      <span>Explore Tools</span>
                    </a>
                  </div>
                </div>

                {/* Center: Live Market Pulse & Digit Radar */}
                  <div className="rounded-2xl border border-[#2B3139] bg-[#0B0E11]/70 p-4 lg:col-span-4">
                    <div className="flex items-center justify-between gap-2">
                      <select
                        value={symbol}
                        onChange={(e) => publicMarketSocket.changeSymbol(e.target.value)}
                        className="rounded-lg border border-[#2B3139] bg-[#181A20] px-2.5 py-1 text-xs font-bold text-[#EAECEF] outline-none cursor-pointer"
                        aria-label="Select synthetic market"
                      >
                        {SUPPORTED_MARKETS.map((m) => (
                  <option key={m.symbol} value={m.symbol} className="bg-[#181A20] text-[#EAECEF]">
                    {m.label}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-2 font-mono-num text-xs">
                <span className="font-bold text-[#EAECEF]">
                  {spot !== null ? spot.toFixed(pipSize) : "Syncing..."}
                </span>
                <span
                  className={`rounded px-1.5 py-0.5 text-[10px] font-bold ${
                    wsStatus === "live"
                      ? "bg-[#0ECB81]/15 text-[#0ECB81]"
                      : "bg-[#F0B90B]/15 text-[#F0B90B]"
                  }`}
                >
                  {wsStatus === "live" && lastDigit !== null ? `D:${lastDigit}` : "LIVE"}
                </span>
              </div>
            </div>

                    {/* Live Tick Sparkline */}
                      <div className="mt-2.5 h-12 w-full overflow-hidden rounded-lg bg-[#12151B] px-1">
                        {sparkPath ? (
                          <svg viewBox="0 0 240 48" className="h-full w-full" preserveAspectRatio="none">
                            <defs>
                                <linearGradient id="heroGoldSpark" x1="0" y1="0" x2="0" y2="1">
                                  <stop offset="0%" stopColor="#F0B90B" stopOpacity="0.35" />
                                  <stop offset="100%" stopColor="#F0B90B" stopOpacity="0" />
                                </linearGradient>
                            </defs>
                            <path d={sparkPath.area} fill="url(#heroGoldSpark)" />
                            <path d={sparkPath.line} fill="none" stroke="#F0B90B" strokeWidth="2" />
                          </svg>
                        ) : (
                            <div className="flex h-full items-center justify-center text-[11px] text-[#848E9C]">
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
                                    ? "bg-[#F0B90B] text-[#0B0E11] font-extrabold"
                                    : b.isHot
                                      ? "bg-[#0ECB81]/20 text-[#0ECB81]"
                                      : b.isCold
                        ? "bg-[#F6465D]/20 text-[#F6465D]"
                                : "bg-[#181A20] text-[#848E9C]"
                    }`}
                  >
                    <div className="text-[10px] font-extrabold">{b.digit}</div>
                    <div className="text-[8.5px] opacity-85">{b.pct.toFixed(0)}%</div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: AI Auto Trader Session Card */}
          <div className="rounded-2xl border border-[#2B3139] bg-[#0B0E11]/70 p-4 lg:col-span-3">
            <div className="flex items-start justify-between gap-2">
              <div>
                <p className="text-xs font-extrabold text-[#EAECEF]">AI Auto Trader</p>
                <p className="text-[10.5px] text-[#848E9C]">
                  Martingale &bull; ${(isRunning ? live.currentStake : defaultStake).toFixed(2)}
                </p>
              </div>
              <span
                className={`inline - flex items - center gap - 1.5 rounded - full border px - 2.5 py - 0.5 text - [10.5px] font - semibold ${ statusPill.cls }`}
              >
                <span className={`h - 1.5 w - 1.5 rounded - full ${ statusPill.dot }`} />
                {statusPill.label}
              </span>
            </div>

            <div className="mt-4 rounded-xl bg-[#181A20] px-3.5 py-3">
              <span className="text-[10px] font-semibold uppercase tracking-wider text-[#848E9C]">
                Session P/L
              </span>
              <p
                className={`font - mono - num mt - 0.5 text - 2xl font - extrabold ${
                            live.netPnl > 0
                              ? "text-[#0ECB81]"
                              : live.netPnl < 0
                                ? "text-[#F6465D]"
                                : "text-[#EAECEF]"
                          }`}
              >
                {live.netPnl > 0 ? "+" : ""}
                {live.netPnl.toFixed(2)}{" "}
                <span className="text-xs font-semibold text-[#848E9C]">
                  {user?.active_account?.currency ?? "USD"}
                </span>
              </p>
            </div>

            <div className="mt-3 grid grid-cols-3 gap-1.5 text-center font-mono-num text-[11px]">
              <div className="rounded-lg bg-[#181A20] py-1.5">
                <div className="text-[9px] uppercase text-[#848E9C]">TP / SL</div>
                <div className="font-bold text-[#EAECEF]">
                  ${defaultTakeProfit.toFixed(0)}/${defaultStopLoss.toFixed(0)}
                </div>
              </div>
              <div className="rounded-lg bg-[#181A20] py-1.5">
                <div className="text-[9px] uppercase text-[#848E9C]">Trades</div>
                <div className="font-bold text-[#EAECEF]">
                  {live.winsCount}/{live.tradesCount}
                </div>
              </div>
              <div className="rounded-lg bg-[#181A20] py-1.5">
                <div className="text-[9px] uppercase text-[#848E9C]">Win %</div>
                <div className="font-bold text-[#0ECB81]">
                  {winRate === "—" ? "—" : `${ winRate } % `}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Sleek Execution Console Strip */}
      <div
        id="execution-console"
        className="scroll-mt-20 overflow-hidden rounded-2xl border shadow-sm"
        style={{
          backgroundColor: "var(--ti-bg-console)",
          borderColor: "var(--ti-border-subtle)",
        }}
      >
        <div className="flex items-center justify-between border-b border-white/10 px-4 py-2">
          <div className="flex items-center gap-2 text-[11px] font-bold uppercase tracking-wider text-[#EAECEF]">
            <span className="h-2 w-2 rounded-full bg-[#0ECB81]" />
            <Terminal className="h-3.5 w-3.5 text-[#F0B90B]" />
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
                              ? "bg-[#F0B90B]/20 text-[#F0B90B]"
                              : "text-[#848E9C] hover:text-white"
                            }`}
                >
                          {tab}
                        </button>
              ))}
                      </div>
                      <button
                        type="button"
                        onClick={clearEntries}
                        className="rounded-md p-1 text-[#5E6673] hover:bg-white/10 hover:text-[#EAECEF]"
                        title="Clear console"
                        aria-label="Clear console"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                    <div className="font-mono-num max-h-[135px] min-h-[100px] space-y-1.5 overflow-y-auto px-4 py-3 text-xs leading-relaxed text-[#EAECEF]">
                      {filteredLogs.length === 0 ? (
            <p className="text-[#5E6673]">No activity logs yet.</p>
                      ) : (
                        filteredLogs.map((row) => {
                          const tone =
                            row.level === "success"
                                ? "text-[#0ECB81]"
                                : row.level === "warn"
                  ? "text-[#F0B90B]"
                          : row.level === "error"
                            ? "text-[#F6465D]"
                            : "text-[#848E9C]";
                      return (
                      <div key={row.id} className="flex gap-3">
                        <span className="shrink-0 text-[#5E6673]">{row.timestamp}</span>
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
