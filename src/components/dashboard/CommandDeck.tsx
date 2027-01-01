"use client";

import React, { useMemo, useState } from "react";
import {
  Activity,
  ArrowUpRight,
  ChevronDown,
  Flame,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
  Terminal,
  Trash2,
} from "lucide-react";
import { stopAiAutoTrader } from "@/services/botApi";
import { publicMarketSocket } from "@/services/publicMarketSocket";
import { useAuthStore } from "@/stores/authStore";
import { IDLE_BOT_LIVE, useBotStore } from "@/stores/botStore";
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
  const user = useAuthStore((s) => s.user);
  const live = useBotStore((s) => s.sessionsByBot["ai-auto-trader"]) ?? IDLE_BOT_LIVE;
  const { entries, clearEntries } = useConsoleStore();
  const {
    symbol,
    spot,
    pipSize,
    lastDigit,
    digitsHistory,
    ticksHistory,
    wsStatus,
  } = useTickStore();

  const [logFilter, setLogFilter] = useState<"all" | "trades" | "system">("all");
  const [radarWindow, setRadarWindow] = useState<10 | 50 | 100 | 500 | 1000>(100);
  const [stopping, setStopping] = useState(false);

  const isRunning =
    live.status === "running" ||
    live.status === "analyzing" ||
    live.status === "open_trade";
  const isPaused = live.status === "paused";
  const isActiveSession = isRunning || isPaused;

  const displayBaseStake =
    isActiveSession && live.baseStake > 0 ? live.baseStake : defaultStake;
  const activeStake =
    isActiveSession && live.currentStake > 0 ? live.currentStake : defaultStake;
  const displayTakeProfit =
    isActiveSession && live.takeProfit > 0 ? live.takeProfit : defaultTakeProfit;
  const displayStopLoss =
    isActiveSession && live.stopLoss > 0 ? live.stopLoss : defaultStopLoss;

  const winRate =
    live.tradesCount > 0
      ? ((live.winsCount / live.tradesCount) * 100).toFixed(1)
      : "--";

  const sampledDigits = useMemo(
    () => digitsHistory.slice(-radarWindow),
    [digitsHistory, radarWindow]
  );

  const digitStats = useMemo(() => {
    const counts = Array(10).fill(0);
    for (const d of sampledDigits) {
      if (d >= 0 && d <= 9) counts[d] += 1;
    }
    const total = sampledDigits.length || 1;
    const pcts = counts.map((c) => Math.round((c / total) * 100));
    const maxVal = Math.max(...counts);
    const minVal = Math.min(...counts);
    const hotDigit = sampledDigits.length > 0 ? counts.indexOf(maxVal) : -1;
    const coldDigit = sampledDigits.length > 0 ? counts.indexOf(minVal) : -1;
    return { pcts, hotDigit, coldDigit };
  }, [sampledDigits]);

  const sparklinePath = useMemo(() => {
    if (!ticksHistory || ticksHistory.length < 2) return "";
    const recent = ticksHistory.slice(-28).map((t) => t.quote);
    const min = Math.min(...recent);
    const max = Math.max(...recent);
    const range = max - min || 1;
    const w = 132;
    const h = 30;
    return recent
      .map((val, idx) => {
        const x = (idx / (recent.length - 1)) * w;
        const y = h - ((val - min) / range) * (h - 4) - 2;
        return `${idx === 0 ? "M" : "L"}${x.toFixed(1)},${y.toFixed(1)}`;
      })
      .join(" ");
  }, [ticksHistory]);

  const filteredLogs = useMemo(() => {
    if (logFilter === "all") return entries;
    return entries.filter((item) => {
      const cat = String(item.category ?? "").toLowerCase();
      if (logFilter === "trades") return cat === "trade" || cat === "trades";
      return cat !== "trade" && cat !== "trades";
    });
  }, [entries, logFilter]);

  async function handleStopBot() {
    if (!live.sessionId || stopping) return;
    setStopping(true);
    try {
      await stopAiAutoTrader(live.sessionId, "ai-auto-trader");
    } finally {
      setStopping(false);
    }
  }

  return (
    <section className="space-y-3.5">
      {/* Compact Dual-Theme Hero */}
      <div
        className="relative overflow-hidden rounded-2xl border p-4 sm:p-5 lg:px-6 lg:py-5"
        style={{
          background: "var(--ti-hero-bg)",
          borderColor: "var(--ti-hero-border)",
          boxShadow: "var(--ti-hero-shadow)",
        }}
      >
        {/* Diagonal Luminous Ember Candlestick & Glow Backdrop */}
        <div className="pointer-events-none absolute inset-0 overflow-hidden">
          <div
            className="absolute -left-24 -top-24 h-64 w-64 rounded-full blur-3xl"
            style={{
              background:
                "radial-gradient(circle, rgba(255,84,22,0.20) 0%, transparent 70%)",
            }}
          />
          <div
            className="absolute -bottom-24 right-1/4 h-72 w-72 rounded-full blur-3xl"
            style={{
              background:
                "radial-gradient(circle, rgba(220,38,38,0.16) 0%, transparent 72%)",
            }}
          />
          <svg
            viewBox="0 0 1200 420"
            preserveAspectRatio="none"
            className="h-full w-full"
            style={{ opacity: "var(--ti-hero-glow-opacity)" }}
            aria-hidden="true"
          >
            <defs>
              <linearGradient id="ti-ember-beam" x1="0%" y1="100%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#B91C1C" stopOpacity="0.15" />
                <stop offset="48%" stopColor="#FF5416" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#FF8A3D" stopOpacity="0.25" />
              </linearGradient>
              <filter id="ti-glow" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="4" result="blur" />
                <feMerge>
                  <feMergeNode in="blur" />
                  <feMergeNode in="SourceGraphic" />
                </feMerge>
              </filter>
            </defs>

            <path
              d="M 110 410 L 920 18"
              stroke="url(#ti-ember-beam)"
              strokeWidth="2.5"
              fill="none"
              filter="url(#ti-glow)"
            />
            <path
              d="M 480 420 L 1180 95"
              stroke="#FF5416"
              strokeOpacity="0.28"
              strokeWidth="1.2"
              fill="none"
            />

            {[
              { x: 260, y: 325, h: 30, wick: 48, o: 0.45 },
              { x: 325, y: 298, h: 40, wick: 62, o: 0.55 },
              { x: 390, y: 266, h: 34, wick: 56, o: 0.65 },
              { x: 455, y: 236, h: 52, wick: 74, o: 0.78 },
              { x: 520, y: 204, h: 32, wick: 54, o: 0.68 },
              { x: 585, y: 172, h: 58, wick: 84, o: 0.9 },
              { x: 650, y: 140, h: 38, wick: 62, o: 0.8 },
              { x: 715, y: 108, h: 50, wick: 76, o: 0.85 },
              { x: 780, y: 78, h: 36, wick: 58, o: 0.7 },
              { x: 845, y: 50, h: 42, wick: 66, o: 0.62 },
            ].map((c, idx) => (
              <g key={idx} opacity={c.o} filter="url(#ti-glow)">
                <line
                  x1={c.x}
                  y1={c.y - c.wick / 2}
                  x2={c.x}
                  y2={c.y + c.wick / 2}
                  stroke="#FF7038"
                  strokeWidth="2"
                />
                <rect
                  x={c.x - 7}
                  y={c.y - c.h / 2}
                  width="14"
                  height={c.h}
                  rx="2.5"
                  fill={idx % 3 === 0 ? "#DC2626" : "#FF5416"}
                />
              </g>
            ))}
          </svg>
        </div>

        {/* Hero Two-Column Layout */}
        <div className="relative z-10 grid grid-cols-1 items-center gap-5 lg:grid-cols-12">
          {/* Left Column: Headline, Compact Config & CTAs */}
          <div className="space-y-3.5 lg:col-span-6">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className="inline-flex items-center gap-1.5 rounded-full border border-[#FF5416]/35 px-2.5 py-0.5 text-[10.5px] font-semibold text-[var(--ti-text-primary)]"
                style={{ backgroundColor: "var(--ti-hero-badge-bg)" }}
              >
                <Sparkles className="h-3 w-3 text-[#FF5416]" />
                <span className="text-[var(--ti-hero-text-primary)]">AI Quantitative Trading Terminal</span>
              </span>
              <span
                className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10.5px] font-semibold text-[var(--ti-hero-text-secondary)]"
                style={{
                  borderColor: "var(--ti-hero-tile-border)",
                  backgroundColor: "var(--ti-hero-badge-bg)",
                }}
              >
                <ShieldCheck className="h-3 w-3 text-[var(--ti-hero-profit)]" />
                <span>Backend-Custody OAuth</span>
              </span>
            </div>

            <div>
              <h1 className="text-2xl font-extrabold leading-[1.12] tracking-tight text-[var(--ti-hero-text-primary)] sm:text-3xl xl:text-[34px]">
                Conquering Your{" "}
                <span className="bg-gradient-to-r from-[#FF7B3D] via-[#FF5416] to-[#DC2626] bg-clip-text text-transparent">
                  Trading Goals
                </span>
              </h1>
              <p className="mt-1.5 max-w-lg text-xs leading-relaxed text-[var(--ti-hero-text-secondary)] sm:text-[13px]">
                Stream live synthetic market digits via Tier-A sockets and run automated
                Rise/Fall, Matrix, or Accumulator bots through FastAPI&apos;s risk-guarded engine.
              </p>
            </div>

            {/* Compact Market & Risk Strip */}
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div
                className="rounded-xl border px-2.5 py-2 backdrop-blur-md"
                style={{
                  backgroundColor: "var(--ti-hero-tile-bg)",
                  borderColor: "var(--ti-hero-tile-border)",
                }}
              >
                <span className="block text-[9.5px] font-bold uppercase tracking-wider text-[var(--ti-hero-text-muted)]">
                  Market
                </span>
                <div className="relative mt-0.5">
                  <select
                    value={symbol}
                    onChange={(e) => publicMarketSocket.changeSymbol(e.target.value)}
                    aria-label="Select trading market"
                    className="w-full appearance-none bg-transparent pr-4 text-xs font-extrabold text-[var(--ti-hero-text-primary)] focus:outline-none cursor-pointer"
                  >
                    {SUPPORTED_MARKETS.map((m) => (
                      <option
                        key={m.symbol}
                        value={m.symbol}
                        style={{
                          backgroundColor: "var(--ti-bg-surface)",
                          color: "var(--ti-text-primary)",
                        }}
                      >
                        {m.label}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="pointer-events-none absolute right-0 top-0.5 h-3 w-3 text-[#FF5416]" />
                </div>
              </div>

              <div
                className="rounded-xl border px-2.5 py-2 backdrop-blur-md"
                style={{
                  backgroundColor: "var(--ti-hero-tile-bg)",
                  borderColor: "var(--ti-hero-tile-border)",
                }}
              >
                <span className="block text-[9.5px] font-bold uppercase tracking-wider text-[var(--ti-hero-text-muted)]">
                  Base Stake
                </span>
                <span className="mt-0.5 block font-mono text-xs font-extrabold text-[var(--ti-hero-text-primary)]">
                  ${displayBaseStake.toFixed(2)}
                </span>
              </div>

              <div
                className="rounded-xl border px-2.5 py-2 backdrop-blur-md"
                style={{
                  backgroundColor: "var(--ti-hero-tile-bg)",
                  borderColor: "var(--ti-hero-tile-border)",
                }}
              >
                <span className="block text-[9.5px] font-bold uppercase tracking-wider text-[var(--ti-hero-text-muted)]">
                  Take Profit
                </span>
                <span className="mt-0.5 block font-mono text-xs font-extrabold text-[var(--ti-hero-profit)]">
                  +${displayTakeProfit.toFixed(2)}
                </span>
              </div>

              <div
                className="rounded-xl border px-2.5 py-2 backdrop-blur-md"
                style={{
                  backgroundColor: "var(--ti-hero-tile-bg)",
                  borderColor: "var(--ti-hero-tile-border)",
                }}
              >
                <span className="block text-[9.5px] font-bold uppercase tracking-wider text-[var(--ti-hero-text-muted)]">
                  Stop Loss
                </span>
                <span className="mt-0.5 block font-mono text-xs font-extrabold text-[var(--ti-hero-danger)]">
                  -${displayStopLoss.toFixed(2)}
                </span>
              </div>
            </div>

            {/* Dual CTA Pair */}
            <div className="flex flex-wrap items-center gap-2.5 pt-0.5">
              {isRunning || isPaused ? (
                <button
                  type="button"
                  disabled={stopping}
                  onClick={() => void handleStopBot()}
                  className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition hover:opacity-90 disabled:opacity-60 cursor-pointer"
                  style={{
                    backgroundColor: "var(--ti-cta-primary-bg)",
                    color: "var(--ti-cta-primary-text)",
                    boxShadow: "var(--ti-cta-primary-shadow)",
                  }}
                >
                  <Pause className="h-3.5 w-3.5 text-[var(--ti-danger)]" />
                  <span>{stopping ? "Stopping Session..." : "Stop Auto Trader"}</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={onLaunchClick}
                  className="inline-flex items-center gap-2 rounded-xl px-4 py-2.5 text-xs font-extrabold transition hover:opacity-90 cursor-pointer"
                  style={{
                    backgroundColor: "var(--ti-cta-primary-bg)",
                    color: "var(--ti-cta-primary-text)",
                    boxShadow: "var(--ti-cta-primary-shadow)",
                  }}
                >
                  <Play className="h-3 w-3 fill-current" />
                  <span>{user ? "Start Auto Trader" : "Get Started"}</span>
                  <ArrowUpRight className="h-3.5 w-3.5" />
                </button>
              )}

              <a
                href="#tools-catalog"
                className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6B35] via-[#FF5416] to-[#DC2626] px-4 py-2.5 text-xs font-extrabold text-white shadow-[0_10px_26px_-6px_rgba(255,84,22,0.5)] transition hover:brightness-110"
              >
                <Flame className="h-3.5 w-3.5" />
                <span>Explore 12 Bots</span>
              </a>
            </div>
          </div>

          {/* Right Column: Compact Frosted Glass Telemetry Card */}
          <div className="lg:col-span-6">
            <div
              className="relative overflow-hidden rounded-2xl border p-4 backdrop-blur-xl"
              style={{
                background: "var(--ti-hero-card-bg)",
                borderColor: "var(--ti-hero-card-border)",
                boxShadow: "var(--ti-hero-card-shadow)",
              }}
            >
              {/* Top Crimson Rim Light */}
              <div
                className="pointer-events-none absolute inset-x-0 top-0 h-14 opacity-55"
                style={{
                  background:
                    "radial-gradient(ellipse at top, rgba(255,84,22,0.28), transparent 70%)",
                }}
              />

              {/* Header + P/L Combined Row */}
              <div
                className="relative flex flex-wrap items-center justify-between gap-3 border-b pb-3"
                style={{ borderColor: "var(--ti-hero-inner-border)" }}
              >
                <div className="flex items-center gap-2.5">
                  <div className="flex h-8 w-8 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF6B35] to-[#DC2626] text-white shadow-md">
                    <Activity className="h-4 w-4" />
                  </div>
                  <div>
                    <div className="text-xs font-extrabold text-[var(--ti-hero-text-primary)]">
                      {symbol} &bull; AI Auto Trader
                    </div>
                    <div className="text-[10.5px] text-[var(--ti-hero-text-secondary)]">
                      {user
                        ? `Custody Session: ${user.active_account?.login_id ?? "Demo"}`
                        : "Tier-A Market Telemetry"}
                    </div>
                  </div>
                </div>

                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider ${isRunning
                      ? "border-[#22C55E]/45 bg-[#22C55E]/20 text-[#4ADE80]"
                      : wsStatus === "live"
                        ? "border-[#FF5416]/45 bg-[#FF5416]/18 text-[#FF7A45]"
                        : "border-[var(--ti-hero-inner-border)] text-[var(--ti-hero-text-secondary)]"
                    }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${isRunning
                        ? "bg-[#22C55E] animate-pulse"
                        : wsStatus === "live"
                          ? "bg-[#FF5416] animate-pulse"
                          : "bg-[#8C8286]"
                      }`}
                  />
                  {isRunning ? "Running" : wsStatus === "live" ? "Live Stream" : "Standby"}
                </span>
              </div>

              {/* Session P/L + Sparkline */}
              <div className="relative mt-2.5 flex items-center justify-between gap-4">
                <div>
                  <span className="text-[9.5px] font-bold uppercase tracking-wider text-[var(--ti-hero-text-secondary)]">
                    Session Net P/L
                  </span>
                  <div
                    className={`font-mono text-2xl font-extrabold tracking-tight sm:text-[28px] ${live.netPnl > 0
                        ? "text-[var(--ti-hero-profit)]"
                        : live.netPnl < 0
                          ? "text-[var(--ti-hero-danger)]"
                          : "text-[var(--ti-hero-text-primary)]"
                      }`}
                  >
                    {live.netPnl >= 0 ? "+" : ""}
                    {live.netPnl.toFixed(2)}{" "}
                    <span className="text-xs font-semibold text-[var(--ti-hero-text-secondary)]">
                      USD
                    </span>
                  </div>
                </div>

                {sparklinePath && (
                  <svg
                    width="132"
                    height="30"
                    className="shrink-0 overflow-visible"
                    aria-hidden="true"
                  >
                    <path
                      d={sparklinePath}
                      fill="none"
                      stroke="#FF5416"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
              </div>

              {/* 4 Compact Stat Tiles in One Row */}
              <div className="relative mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-4">
                <div
                  className="rounded-xl border px-2.5 py-2"
                  style={{
                    backgroundColor: "var(--ti-hero-inner-bg)",
                    borderColor: "var(--ti-hero-inner-border)",
                  }}
                >
                  <div className="text-[9.5px] font-semibold uppercase tracking-wider text-[var(--ti-hero-text-secondary)]">
                    Live Spot
                  </div>
                  <div className="mt-0.5 flex items-baseline justify-between gap-1">
                    <span className="font-mono text-xs font-extrabold text-[var(--ti-hero-text-primary)]">
                      {spot !== null ? spot.toFixed(pipSize) : "--.--"}
                    </span>
                    <span className="font-mono text-[10px] font-bold text-[#FF5416]">
                      D:{lastDigit ?? "-"}
                    </span>
                  </div>
                </div>

                <div
                  className="rounded-xl border px-2.5 py-2"
                  style={{
                    backgroundColor: "var(--ti-hero-inner-bg)",
                    borderColor: "var(--ti-hero-inner-border)",
                  }}
                >
                  <div className="text-[9.5px] font-semibold uppercase tracking-wider text-[var(--ti-hero-text-secondary)]">
                    Win Rate
                  </div>
                  <div className="mt-0.5 font-mono text-xs font-extrabold text-[var(--ti-hero-profit)]">
                    {winRate === "--" ? "--" : `${winRate}%`}
                  </div>
                </div>

                <div
                  className="rounded-xl border px-2.5 py-2"
                  style={{
                    backgroundColor: "var(--ti-hero-inner-bg)",
                    borderColor: "var(--ti-hero-inner-border)",
                  }}
                >
                  <div className="text-[9.5px] font-semibold uppercase tracking-wider text-[var(--ti-hero-text-secondary)]">
                    Wins / Trades
                  </div>
                  <div className="mt-0.5 font-mono text-xs font-extrabold text-[var(--ti-hero-text-primary)]">
                    {live.winsCount} / {live.tradesCount}
                  </div>
                </div>

                <div
                  className="rounded-xl border px-2.5 py-2"
                  style={{
                    backgroundColor: "var(--ti-hero-inner-bg)",
                    borderColor: "var(--ti-hero-inner-border)",
                  }}
                >
                  <div className="text-[9.5px] font-semibold uppercase tracking-wider text-[var(--ti-hero-text-secondary)]">
                    Step / Stake
                  </div>
                  <div className="mt-0.5 font-mono text-xs font-extrabold text-[var(--ti-hero-text-primary)]">
                    ${activeStake.toFixed(2)}
                  </div>
                </div>
              </div>

              {/* Compact 0–9 Digit Radar Strip */}
              <div
                className="relative mt-2.5 rounded-xl border p-2.5"
                style={{
                  backgroundColor: "var(--ti-hero-inner-bg)",
                  borderColor: "var(--ti-hero-inner-border)",
                }}
              >
                <div className="mb-1.5 flex flex-wrap items-center justify-between gap-1.5 text-[9.5px] font-bold uppercase tracking-wider text-[var(--ti-hero-text-secondary)]">
                  <span>
                    Digit Frequency Radar (0–9)
                    <span className="ml-1.5 font-mono text-[9px] font-semibold text-[var(--ti-hero-text-muted)]">
                      ({sampledDigits.length})
                    </span>
                  </span>
                  <div
                    className="inline-flex items-center rounded-lg border p-0.5"
                    style={{
                      borderColor: "var(--ti-hero-inner-border)",
                      backgroundColor: "var(--ti-hero-inner-bg)",
                    }}
                    role="group"
                    aria-label="Digit radar tick window"
                  >
                    {([10, 50, 100, 500, 1000] as const).map((win) => {
                      const active = radarWindow === win;
                      return (
                        <button
                          key={win}
                          type="button"
                          onClick={() => setRadarWindow(win)}
                          aria-pressed={active}
                          className={`rounded-md px-1.5 py-0.5 font-mono text-[9px] font-bold transition cursor-pointer ${
                            active
                              ? "bg-[#FF5416] text-white shadow-sm"
                              : "text-[var(--ti-hero-text-secondary)] hover:text-[var(--ti-hero-text-primary)]"
                          }`}
                        >
                          {win}T
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="grid grid-cols-10 gap-1">
                  {Array.from({ length: 10 }, (_, d) => {
                    const isLatest = lastDigit === d;
                    const isHot = digitStats.hotDigit === d;
                    const isCold = digitStats.coldDigit === d;
                    const pct = digitStats.pcts[d] ?? 0;

                    return (
                      <div
                        key={d}
                        className={`flex flex-col items-center rounded-lg border py-1 transition ${isLatest
                            ? "border-[#FF5416] bg-[#FF5416]/25 text-[#FF7A45] shadow-[0_0_12px_rgba(255,84,22,0.38)]"
                            : isHot
                              ? "border-[#22C55E]/55 bg-[#22C55E]/18 text-[#4ADE80]"
                              : isCold
                                ? "border-[#EF4444]/50 bg-[#EF4444]/16 text-[#F87171]"
                                : "text-[var(--ti-hero-text-secondary)]"
                          }`}
                        style={
                          isLatest || isHot || isCold
                            ? undefined
                            : {
                              borderColor: "var(--ti-hero-inner-border)",
                              backgroundColor: "var(--ti-hero-inner-bg)",
                            }
                        }
                      >
                        <span className="font-mono text-[11px] font-extrabold">{d}</span>
                        <span className="text-[8.5px] opacity-85">{pct}%</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Live Execution Console */}
      <div
        id="execution-console"
        className="scroll-mt-20 overflow-hidden rounded-2xl border"
        style={{
          backgroundColor: "var(--ti-bg-console)",
          borderColor: "var(--ti-console-border)",
          boxShadow: "var(--ti-shadow-card)",
        }}
      >
        <div
          className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2"
          style={{ borderColor: "var(--ti-console-border)" }}
        >
          <div className="flex items-center gap-2">
            <Terminal className="h-3.5 w-3.5 text-[#FF5416]" />
            <span
              className="text-xs font-extrabold tracking-tight"
              style={{ color: "var(--ti-console-text)" }}
            >
              Execution Console
            </span>
            <span className="rounded-full bg-[#16A34A] px-2 py-0.5 text-[10px] font-bold text-white shadow-[0_0_10px_rgba(22,163,74,0.4)]">
              LIVE
            </span>
          </div>

          <div className="flex items-center gap-1.5">
            {(["all", "trades", "system"] as const).map((tab) => (
              <button
                key={tab}
                type="button"
                onClick={() => setLogFilter(tab)}
                className={`rounded-lg px-2.5 py-1 text-[11px] font-bold capitalize transition ${logFilter === tab
                    ? "bg-[#FF5416] text-white shadow-sm"
                    : "text-[var(--ti-console-muted)] hover:text-white"
                  }`}
              >
                {tab}
              </button>
            ))}

            <button
              type="button"
              onClick={clearEntries}
              className="ml-1 rounded-lg p-1.5 text-[var(--ti-console-muted)] transition hover:bg-white/10 hover:text-white"
              aria-label="Clear execution logs"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        <div
          className="max-h-28 overflow-y-auto px-4 py-2.5 font-mono text-xs space-y-1"
          style={{ backgroundColor: "var(--ti-console-body)" }}
        >
          {filteredLogs.length === 0 ? (
            <div style={{ color: "var(--ti-console-muted)" }}>
              No execution events recorded yet.
            </div>
          ) : (
            filteredLogs.map((entry) => {
              const lvl = String(entry.level ?? "info").toLowerCase();
              const tone =
                lvl === "success"
                  ? "text-[#4ADE80]"
                  : lvl === "error"
                    ? "text-[#F87171]"
                    : lvl === "warn" || lvl === "warning"
                      ? "text-[#FB923C]"
                      : "text-[var(--ti-console-text)]";

              return (
                <div key={entry.id} className="flex items-start gap-2.5 leading-relaxed">
                  <span
                    className="shrink-0 text-[11px]"
                    style={{ color: "var(--ti-console-muted)" }}
                  >
                    [{entry.timestamp}]
                  </span>
                  <span className={tone}>{entry.message}</span>
                </div>
              );
            })
          )}
        </div>
      </div>
    </section>
  );
}
