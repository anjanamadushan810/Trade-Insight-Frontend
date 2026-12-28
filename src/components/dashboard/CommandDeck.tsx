"use client";

import { useState } from "react";
import { ArrowUpRight, Play, ShieldCheck, SlidersHorizontal, Sparkles, Terminal } from "lucide-react";

interface CommandDeckProps {
  defaultStake: number;
  defaultTakeProfit: number;
  defaultStopLoss: number;
  onLaunchClick: () => void;
}

const SAMPLE_DIGIT_BARS = [
  { digit: 0, pct: 9.2 },
  { digit: 1, pct: 10.4 },
  { digit: 2, pct: 8.1 },
  { digit: 3, pct: 11.8 },
  { digit: 4, pct: 9.7 },
  { digit: 5, pct: 12.6 },
  { digit: 6, pct: 10.1 },
  { digit: 7, pct: 8.9 },
  { digit: 8, pct: 10.5 },
  { digit: 9, pct: 8.7 },
];

export function CommandDeck({
  defaultStake,
  defaultTakeProfit,
  defaultStopLoss,
  onLaunchClick,
}: CommandDeckProps) {
  const [logFilter, setLogFilter] = useState<"all" | "trades" | "system">("all");

  const consoleRows = [
    {
      time: "13:05:01",
      type: "system",
      msg: "Trade Insight Terminal initialized (Obsidian Emerald Quant v1.0)",
      tone: "text-emerald-400",
    },
    {
      time: "13:05:02",
      type: "system",
      msg: "Two-tier WebSocket architecture armed: Public Market Feed + FastAPI Auth Gateway",
      tone: "text-sky-400",
    },
    {
      time: "13:05:03",
      type: "trades",
      msg: "Connect your Deriv account via OAuth PKCE to activate live Demo / Real execution.",
      tone: "text-amber-400",
    },
  ].filter((row) => logFilter === "all" || row.type === logFilter);

  return (
    <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
      {/* Left 7 cols: Asymmetric Quant Hero + Quick Strategy Config */}
      <div
        className="relative overflow-hidden rounded-2xl border p-6 sm:p-7 xl:col-span-7"
        style={{
          backgroundColor: "var(--ti-bg-surface)",
          borderColor: "var(--ti-border-subtle)",
          boxShadow: "var(--ti-shadow-card)",
        }}
      >
        {/* Subtle emerald radial glow */}
        <div
          className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full opacity-25 blur-3xl"
          style={{ background: "radial-gradient(circle, #10B981 0%, transparent 70%)" }}
        />

        <div className="relative flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-500/30 bg-emerald-500/10 px-3 py-1 text-[11px] font-bold uppercase tracking-wider text-emerald-500">
            <Sparkles className="h-3.5 w-3.5" />
            AI Quantitative Trading Desk
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full border border-amber-500/25 bg-amber-500/10 px-2.5 py-1 text-[11px] font-semibold text-amber-500">
            <ShieldCheck className="h-3.5 w-3.5" />
            Backend-Custody OAuth
          </span>
        </div>

        <h1 className="relative mt-4 text-2xl font-extrabold tracking-tight sm:text-3xl lg:text-[34px] lg:leading-[1.15]">
          Precision Automation.
          <span className="block text-emerald-500">Built for Trade Insight.</span>
        </h1>

        <p className="relative mt-3 max-w-xl text-sm leading-relaxed text-[var(--ti-text-secondary)]">
          Execute rule-based Rise/Fall, Last-Digit Matrix, and Cloud Pilot strategies on Deriv
          synthetic indices with real-time telemetry and server-enforced risk limits.
        </p>

        {/* Quick Strategy Parameter Preview Chips */}
        <div className="relative mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          <div
            className="rounded-xl border px-3 py-2"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ti-text-muted)]">
              Market
            </span>
            <p className="mt-0.5 text-xs font-bold">V100 (1s)</p>
          </div>
          <div
            className="rounded-xl border px-3 py-2"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ti-text-muted)]">
              Base Stake
            </span>
            <p className="font-mono-num mt-0.5 text-xs font-bold">${defaultStake.toFixed(2)}</p>
          </div>
          <div
            className="rounded-xl border px-3 py-2"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ti-text-muted)]">
              Take Profit
            </span>
            <p className="font-mono-num mt-0.5 text-xs font-bold text-emerald-500">
              +${defaultTakeProfit.toFixed(2)}
            </p>
          </div>
          <div
            className="rounded-xl border px-3 py-2"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            <span className="text-[10px] font-semibold uppercase tracking-wider text-[var(--ti-text-muted)]">
              Stop Loss
            </span>
            <p className="font-mono-num mt-0.5 text-xs font-bold text-rose-500">
              -${defaultStopLoss.toFixed(2)}
            </p>
          </div>
        </div>

        {/* Live 0-9 Digit Radar Preview Bar (Replaces BinaryBot Cartoon Mascot) */}
        <div
          className="relative mt-5 rounded-xl border p-3.5"
          style={{
            borderColor: "var(--ti-border-subtle)",
            backgroundColor: "var(--ti-bg-canvas)",
          }}
        >
          <div className="mb-2 flex items-center justify-between text-[11px]">
            <span className="font-semibold text-[var(--ti-text-secondary)]">
              Digit Radar Preview (0–9 Distribution)
            </span>
            <span className="font-mono-num text-[10px] text-emerald-500">
              Phase 1 Live Feed Ready
            </span>
          </div>
          <div className="grid grid-cols-10 gap-1.5">
            {SAMPLE_DIGIT_BARS.map((b) => {
              const hot = b.pct >= 11.5;
              return (
                <div key={b.digit} className="flex flex-col items-center gap-1">
                  <div className="flex h-11 w-full items-end overflow-hidden rounded-md bg-white/5 p-0.5">
                    <div
                      className={`w-full rounded-sm transition-all ${
                        hot ? "bg-emerald-500" : "bg-slate-500/50"
                      }`}
                      style={{ height: `${Math.min(100, b.pct * 6.5)}%` }}
                    />
                  </div>
                  <span className="font-mono-num text-[10px] font-bold text-[var(--ti-text-secondary)]">
                    {b.digit}
                  </span>
                </div>
              );
            })}
          </div>
        </div>

        {/* Action Buttons */}
        <div className="relative mt-5 flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={onLaunchClick}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-500 px-5 py-2.5 text-sm font-bold text-slate-950 shadow-[0_0_28px_-6px_rgba(16,185,129,0.75)] transition hover:bg-emerald-400 active:scale-[0.98]"
          >
            <Play className="h-4 w-4 fill-current" />
            <span>Start AI Auto Trader</span>
          </button>

          <a
            href="#tools-catalog"
            className="inline-flex items-center gap-2 rounded-xl border px-4 py-2.5 text-sm font-semibold transition hover:border-emerald-500/40"
            style={{
              borderColor: "var(--ti-border-strong)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            <SlidersHorizontal className="h-4 w-4 text-emerald-500" />
            <span>Explore 12 Tools</span>
            <ArrowUpRight className="h-4 w-4 text-[var(--ti-text-muted)]" />
          </a>
        </div>
      </div>

      {/* Right 5 cols: Session Telemetry + Live Execution Console */}
      <div className="flex flex-col gap-4 xl:col-span-5">
        {/* Session P/L Telemetry Card */}
        <div
          className="rounded-2xl border p-5"
          style={{
            backgroundColor: "var(--ti-bg-surface)",
            borderColor: "var(--ti-border-subtle)",
            boxShadow: "var(--ti-shadow-card)",
          }}
        >
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-[var(--ti-text-muted)]">
                AI Auto Trader • Session P/L
              </p>
              <p className="font-mono-num mt-1 text-3xl font-extrabold tracking-tight">
                0.00 <span className="text-base font-semibold text-[var(--ti-text-secondary)]">USD</span>
              </p>
            </div>
            <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-600/40 bg-slate-500/10 px-3 py-1 text-xs font-semibold text-[var(--ti-text-secondary)]">
              <span className="h-2 w-2 rounded-full bg-slate-400" />
              Standby
            </span>
          </div>

          <div className="mt-4 grid grid-cols-3 gap-2 border-t pt-3.5 text-center" style={{ borderColor: "var(--ti-border-subtle)" }}>
            <div>
              <p className="text-[10px] font-semibold uppercase text-[var(--ti-text-muted)]">Strategy</p>
              <p className="mt-0.5 text-xs font-bold">Martingale</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase text-[var(--ti-text-muted)]">Trades</p>
              <p className="font-mono-num mt-0.5 text-xs font-bold">0 / 0</p>
            </div>
            <div>
              <p className="text-[10px] font-semibold uppercase text-[var(--ti-text-muted)]">Win Rate</p>
              <p className="font-mono-num mt-0.5 text-xs font-bold text-emerald-500">—</p>
            </div>
          </div>
        </div>

        {/* Execution Console */}
        <div
          id="execution-console"
          className="flex flex-1 flex-col overflow-hidden rounded-2xl border"
          style={{
            backgroundColor: "var(--ti-bg-console)",
            borderColor: "var(--ti-border-subtle)",
          }}
        >
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-2.5">
            <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-300">
              <Terminal className="h-3.5 w-3.5 text-emerald-400" />
              <span>Execution Console</span>
            </div>
            <div className="flex items-center gap-1 rounded-lg bg-white/5 p-0.5 text-[11px]">
              {(["all", "trades", "system"] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setLogFilter(tab)}
                  className={`rounded-md px-2 py-0.5 font-semibold capitalize transition ${
                    logFilter === tab
                      ? "bg-emerald-500/20 text-emerald-300"
                      : "text-slate-400 hover:text-white"
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>
          </div>

          <div className="font-mono-num flex-1 space-y-2 overflow-y-auto p-4 text-xs leading-relaxed text-slate-300 min-h-[175px]">
            {consoleRows.map((row, idx) => (
              <div key={idx} className="flex gap-2.5">
                <span className="shrink-0 text-slate-500">{row.time}</span>
                <span className={row.tone}>{row.msg}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
