"use client";

import {
  Activity,
  ArrowDown,
  ArrowUp,
  Bot,
  CheckSquare,
  Clock,
  Crosshair,
  Flame,
  GitFork,
  Grid3X3,
  Hand,
  Hash,
  Keyboard,
  Layers,
  MousePointerClick,
  Play,
  Radar,
  RefreshCw,
  Shield,
  ShieldCheck,
  Sparkles,
  Target,
  TrendingUp,
  Zap,
} from "lucide-react";

export type HelpVisualKey =
  | "digit-pulse"
  | "multi-strike"
  | "matrix-grid"
  | "quick-digit-pad"
  | "precision-strike"
  | "twin-execution"
  | "growth-engine"
  | "strategy-vault"
  | "precision-classic";

export function BotHelpDiagram({ visualKey }: { visualKey: HelpVisualKey }) {
  if (visualKey === "digit-pulse") {
    return <DigitPulseVisualDiagram />;
  }
  if (visualKey === "multi-strike") {
    return <MultiStrikeVisualDiagram />;
  }
  if (visualKey === "matrix-grid") {
    return <MatrixGridVisualDiagram />;
  }
  if (visualKey === "quick-digit-pad") {
    return <QuickDigitPadVisualDiagram />;
  }
  if (visualKey === "precision-strike") {
    return <PrecisionStrikeVisualDiagram />;
  }
  if (visualKey === "twin-execution") {
    return <TwinExecutionVisualDiagram />;
  }
  if (visualKey === "growth-engine") {
    return <GrowthEngineVisualDiagram />;
  }
  if (visualKey === "strategy-vault") {
    return <StrategyVaultVisualDiagram />;
  }
  if (visualKey === "precision-classic") {
    return <PrecisionClassicVisualDiagram />;
  }
  return null;
}

/**
 * Annotated screenshot-style UI map of the Digit Pulse workspace
 * so beginners can match every zone (1 to 5) directly to their screen.
 */
function DigitPulseVisualDiagram() {
  const sampleBars = [
    { d: 0, pct: 9, tone: "normal" as const },
    { d: 1, pct: 10, tone: "normal" as const },
    { d: 2, pct: 8, tone: "normal" as const },
    { d: 3, pct: 16, tone: "hot" as const },
    { d: 4, pct: 11, tone: "normal" as const },
    { d: 5, pct: 10, tone: "normal" as const },
    { d: 6, pct: 9, tone: "normal" as const },
    { d: 7, pct: 4, tone: "cold" as const },
    { d: 8, pct: 12, tone: "latest" as const },
    { d: 9, pct: 11, tone: "normal" as const },
  ];

  return (
    <div
      className="rounded-2xl border p-4 space-y-3"
      style={{
        borderColor: "var(--ti-border-strong)",
        backgroundColor: "var(--ti-bg-elevated)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Radar className="h-4 w-4 text-[#FF5416]" />
          <span className="text-xs font-extrabold text-[var(--ti-text-primary)]">
            Visual Map of the Digit Pulse Screen (Annotated Preview)
          </span>
        </div>
        <span className="rounded-md bg-[#FF5416]/15 px-2 py-0.5 text-[10px] font-bold text-[#FF5416]">
          Match Numbers ①–⑤ to Your Screen
        </span>
      </div>

      {/* Zone 1: Top Controls Strip */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-2.5 text-[10.5px]"
        style={{
          borderColor: "var(--ti-border-subtle)",
          backgroundColor: "var(--ti-bg-surface)",
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#FF5416] text-[10px] font-black text-white">
            1
          </span>
          <span
            className="rounded-lg border px-2 py-1 font-bold"
            style={{
              borderColor: "var(--ti-border-strong)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            Volatility 100 (1s) ▾
          </span>
          <div
            className="flex items-center gap-0.5 rounded-lg border p-0.5 font-mono-num font-bold"
            style={{ borderColor: "var(--ti-border-subtle)" }}
          >
            <span className="px-1.5 py-0.5 text-[var(--ti-text-muted)]">25</span>
            <span className="px-1.5 py-0.5 text-[var(--ti-text-muted)]">50</span>
            <span className="rounded bg-[#FF5416]/20 px-1.5 py-0.5 text-[#FF5416]">100</span>
            <span className="px-1.5 py-0.5 text-[var(--ti-text-muted)]">500</span>
            <span className="px-1.5 py-0.5 text-[var(--ti-text-muted)]">1000</span>
          </div>
        </div>
        <span className="text-[10px] text-[var(--ti-text-secondary)]">
          <strong>① Market &amp; Tick Memory:</strong> Choose market + how many past ticks to count
        </span>
      </div>

      {/* Main 2-column Visual Replica */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Left: Zones 2 & 3 */}
        <div
          className="space-y-3 rounded-xl border p-3 lg:col-span-7"
          style={{
            borderColor: "var(--ti-border-subtle)",
            backgroundColor: "var(--ti-bg-surface)",
          }}
        >
          {/* Spot + Badges */}
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
            <div className="flex items-center gap-2">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#FF5416] text-[10px] font-black text-white">
                2
              </span>
              <span className="font-mono-num text-sm font-black">2619.88</span>
              <span className="rounded-md bg-[#FF5416]/15 px-1.5 py-0.5 font-mono-num font-extrabold text-[#FF5416]">
                Last Digit: 8
              </span>
            </div>
            <div className="flex items-center gap-1.5 font-bold">
              <span className="inline-flex items-center gap-1 rounded bg-[#22C55E]/15 px-1.5 py-0.5 text-[var(--ti-profit)]">
                <Flame className="h-3 w-3" /> Hot: 3 (16%)
              </span>
              <span className="rounded bg-[#EF4444]/15 px-1.5 py-0.5 text-[var(--ti-danger)]">
                Cold: 7 (4%)
              </span>
            </div>
          </div>

          {/* Mini 0-9 Bars Illustration */}
          <div
            className="rounded-lg border p-2.5"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            <div className="grid grid-cols-10 gap-1">
              {sampleBars.map((b) => {
                const isTarget = b.d === 7;
                return (
                  <div key={b.d} className="flex flex-col items-center gap-1">
                    <span className="font-mono-num text-[9px] font-bold text-[var(--ti-text-muted)]">
                      {b.pct}%
                    </span>
                    <div
                      className={`flex h-16 w-full items-end rounded p-0.5 ${
                        b.tone === "latest"
                          ? "bg-[#FF5416]/15 ring-1 ring-[#FF5416]"
                          : "bg-black/15"
                      }`}
                    >
                      <div
                        className={`w-full rounded-sm ${
                          b.tone === "hot"
                            ? "bg-[#22C55E]"
                            : b.tone === "cold"
                              ? "bg-[#EF4444]"
                              : b.tone === "latest"
                                ? "bg-[#FF5416]"
                                : "bg-[#FF7A45]/60"
                        }`}
                        style={{ height: `${Math.min(100, b.pct * 5)}%` }}
                      />
                    </div>
                    <span
                      className={`flex h-5 w-5 items-center justify-center rounded font-mono-num text-[9.5px] font-extrabold ${
                        isTarget
                          ? "bg-[#FF5416] text-white"
                          : "bg-black/20 text-[var(--ti-text-secondary)]"
                      }`}
                    >
                      {b.d}
                    </span>
                  </div>
                );
              })}
            </div>
            <p className="mt-2 text-center text-[10px] text-[var(--ti-text-secondary)]">
              <strong>② 0–9 Bars:</strong>{" "}
              <span className="font-bold text-[var(--ti-profit)]">Green</span> = comes most often ·{" "}
              <span className="font-bold text-[var(--ti-danger)]">Red</span> = comes least often ·{" "}
              Click any <strong>0–9 box</strong> to pick your Target Digit!
            </p>
          </div>

          {/* Zone 3: Split Bars */}
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-[10px] text-[var(--ti-text-secondary)]">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#FF5416] text-[9px] font-black text-white">
                3
              </span>
              <strong>③ Balance Bars:</strong>
              <span>Shows who is winning right now (Even vs Odd &amp; Over vs Under)</span>
            </div>
            <div className="grid grid-cols-2 gap-2 text-[9.5px] font-bold">
              <div
                className="rounded-lg border p-2"
                style={{
                  borderColor: "var(--ti-border-subtle)",
                  backgroundColor: "var(--ti-bg-elevated)",
                }}
              >
                <div className="mb-1 flex justify-between">
                  <span className="text-[var(--ti-profit)]">EVEN 58%</span>
                  <span className="text-[#FF6B35]">ODD 42%</span>
                </div>
                <div className="flex h-1.5 overflow-hidden rounded-full bg-[#FF6B35]/30">
                  <div className="bg-[#22C55E]" style={{ width: "58%" }} />
                </div>
              </div>
              <div
                className="rounded-lg border p-2"
                style={{
                  borderColor: "var(--ti-border-subtle)",
                  backgroundColor: "var(--ti-bg-elevated)",
                }}
              >
                <div className="mb-1 flex justify-between">
                  <span className="text-[#3B82F6]">OVER 7: 23%</span>
                  <span className="text-[var(--ti-danger)]">UNDER 7: 66%</span>
                </div>
                <div className="flex h-1.5 overflow-hidden rounded-full bg-[#EF4444]/30">
                  <div className="bg-[#3B82F6]" style={{ width: "26%" }} />
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Zones 4 & 5 */}
        <div
          className="flex flex-col justify-between space-y-2.5 rounded-xl border p-3 lg:col-span-5"
          style={{
            borderColor: "var(--ti-border-subtle)",
            backgroundColor: "var(--ti-bg-surface)",
          }}
        >
          <div className="space-y-2">
            <div className="flex items-center gap-1.5 text-[10.5px]">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#FF5416] text-[10px] font-black text-white">
                4
              </span>
              <strong>④ Two Ways to Trade:</strong>
            </div>
            <div
              className="grid grid-cols-2 gap-1 rounded-lg border p-0.5 text-[10px] font-extrabold"
              style={{
                borderColor: "var(--ti-border-subtle)",
                backgroundColor: "var(--ti-bg-elevated)",
              }}
            >
              <div className="flex items-center justify-center gap-1 rounded py-1 text-[var(--ti-text-secondary)]">
                <Bot className="h-3 w-3" /> Auto Bot
              </div>
              <div className="flex items-center justify-center gap-1 rounded bg-gradient-to-r from-[#FF5416] to-[#DC2626] py-1 text-white">
                <Zap className="h-3 w-3" /> Instant Click
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 font-mono-num text-[9.5px] font-bold">
              <div
                className="rounded-lg border px-2 py-1"
                style={{
                  borderColor: "var(--ti-border-subtle)",
                  backgroundColor: "var(--ti-bg-elevated)",
                }}
              >
                Stake: <strong>$1.00</strong>
              </div>
              <div
                className="rounded-lg border px-2 py-1"
                style={{
                  borderColor: "var(--ti-border-subtle)",
                  backgroundColor: "var(--ti-bg-elevated)",
                }}
              >
                Target Digit: <strong className="text-[#FF5416]">7</strong>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-1.5 text-[10px] font-extrabold">
              <span className="rounded-lg border border-[#3B82F6]/40 bg-[#3B82F6]/15 py-1 text-center text-[#3B82F6]">
                Over 7
              </span>
              <span className="rounded-lg border border-[#EF4444]/40 bg-[#EF4444]/15 py-1 text-center text-[var(--ti-danger)]">
                Under 7
              </span>
              <span className="rounded-lg border border-[#22C55E]/40 bg-[#22C55E]/15 py-1 text-center text-[var(--ti-profit)]">
                Even
              </span>
              <span className="rounded-lg border border-[#F59E0B]/40 bg-[#F59E0B]/15 py-1 text-center text-[#D97706]">
                Odd
              </span>
              <span className="rounded-lg bg-gradient-to-r from-[#FF5416] to-[#DC2626] py-1 text-center text-white">
                Differs 7 ★
              </span>
              <span
                className="rounded-lg border py-1 text-center"
                style={{
                  borderColor: "var(--ti-border-strong)",
                  backgroundColor: "var(--ti-bg-elevated)",
                }}
              >
                Matches 7
              </span>
            </div>
          </div>

          <div
            className="rounded-lg border p-2 text-[10px] leading-snug text-[var(--ti-text-secondary)]"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            <div className="flex items-center gap-1.5 font-bold text-[var(--ti-text-primary)]">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#FF5416] text-[9px] font-black text-white">
                5
              </span>
              <MousePointerClick className="h-3 w-3 text-[#FF5416]" />
              <span>⑤ Instant vs Auto Bot</span>
            </div>
            <p className="mt-1">
              Use <strong>Instant Click</strong> to tap &amp; fire 1 trade yourself, or switch to{" "}
              <strong>Auto Bot</strong> to set Target Profit, Stop Loss, and let the bot trade automatically!
            </p>
            <p className="mt-1 flex items-center gap-1 text-[var(--ti-profit)] font-semibold">
              <ShieldCheck className="h-3 w-3 shrink-0" />
              Top HUD &amp; bottom Journal track every win/loss automatically.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Annotated screenshot-style UI map of the Multi-Market Strike workspace
 * showing the 10-market basket grid, Cycle Recovery card states, and Auto Run controls.
 */
function MultiStrikeVisualDiagram() {
  const sampleCards = [
    { name: "Vol 100 (1s)", state: "won" as const, stake: "$1.00", wl: "1W·0L" },
    { name: "Vol 75 (1s)", state: "recover" as const, stake: "$3.50", mult: "x3.5", wl: "0W·1L" },
    { name: "Vol 50 (1s)", state: "won" as const, stake: "$1.00", wl: "1W·0L" },
    { name: "Vol 25 (1s)", state: "won" as const, stake: "$1.00", wl: "1W·0L" },
    { name: "Vol 10 (1s)", state: "off" as const, stake: "$1.00", wl: "Off" },
  ];

  return (
    <div
      className="rounded-2xl border p-4 space-y-3"
      style={{
        borderColor: "var(--ti-border-strong)",
        backgroundColor: "var(--ti-bg-elevated)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Layers className="h-4 w-4 text-[#FF5416]" />
          <span className="text-xs font-extrabold text-[var(--ti-text-primary)]">
            Visual Map of the Multi-Market Strike Screen (Annotated Preview)
          </span>
        </div>
        <span className="rounded-md bg-[#FF5416]/15 px-2 py-0.5 text-[10px] font-bold text-[#FF5416]">
          Match Numbers ①–⑤ to Your Screen
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Left: Market Cards Grid + Cycle States */}
        <div
          className="space-y-3 rounded-xl border p-3 lg:col-span-7"
          style={{
            borderColor: "var(--ti-border-subtle)",
            backgroundColor: "var(--ti-bg-surface)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
            <div className="flex items-center gap-1.5">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#FF5416] text-[10px] font-black text-white">
                1
              </span>
              <strong>① 10-Market Basket Cards</strong>
              <span className="rounded border px-1.5 py-0.5 font-mono-num text-[9.5px] font-bold" style={{ borderColor: "var(--ti-border-subtle)" }}>
                9/10 Armed
              </span>
            </div>
            <span className="text-[10px] text-[var(--ti-text-secondary)]">
              Click any card to turn that market ON / OFF
            </span>
          </div>

          {/* Mini 5-card strip showing Won, Recovery, Unselected */}
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
            {sampleCards.map((c) => (
              <div
                key={c.name}
                className="flex flex-col justify-between gap-1 rounded-lg border p-2 text-[9.5px]"
                style={
                  c.state === "won"
                    ? {
                        borderColor: "var(--ti-profit)",
                        backgroundColor: "var(--ti-profit-soft)",
                      }
                    : c.state === "recover"
                      ? {
                          borderColor: "var(--ti-danger)",
                          backgroundColor: "var(--ti-danger-soft)",
                        }
                      : {
                          borderColor: "var(--ti-border-subtle)",
                          backgroundColor: "var(--ti-bg-elevated)",
                          opacity: 0.55,
                        }
                }
              >
                <div className="flex items-center gap-1 font-extrabold truncate">
                  <CheckSquare
                    className="h-3 w-3 shrink-0"
                    style={{
                      color:
                        c.state === "won"
                          ? "var(--ti-profit)"
                          : c.state === "recover"
                            ? "#FF5416"
                            : "var(--ti-text-muted)",
                    }}
                  />
                  <span className="truncate">{c.name}</span>
                </div>
                <div className="flex items-center justify-between font-mono-num font-bold pt-1">
                  {c.state === "won" ? (
                    <span className="text-[var(--ti-profit)]">&#10003; Won</span>
                  ) : (
                    <span className="flex items-center gap-0.5">
                      {c.stake}
                      {c.mult && (
                        <span
                          className="rounded px-1 text-[8px] font-black"
                          style={{
                            backgroundColor: "var(--ti-danger-soft)",
                            color: "var(--ti-danger)",
                          }}
                        >
                          {c.mult}
                        </span>
                      )}
                    </span>
                  )}
                  <span className="text-[var(--ti-text-muted)]">{c.wl}</span>
                </div>
              </div>
            ))}
          </div>

          <div
            className="rounded-lg border p-2.5 text-[10px] leading-snug space-y-1 text-[var(--ti-text-secondary)]"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            <div className="flex items-center gap-1.5 font-bold text-[var(--ti-text-primary)]">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#FF5416] text-[9px] font-black text-white">
                2
              </span>
              <span>② What Card Colors Mean in Cycle Recovery:</span>
            </div>
            <p>
              &bull; <strong className="text-[var(--ti-profit)]">Green (&#10003; Won):</strong> Already won in this round! It <strong>pauses &amp; skips Round 2</strong> so you keep its profit safe.
            </p>
            <p>
              &bull; <strong className="text-[var(--ti-danger)]">Red ($3.50 x3.5):</strong> Lost last round! Only red markets fire again in Round 2 with the exact stake needed to recover + win profit.
            </p>
          </div>
        </div>

        {/* Right: Basket Execution Controls */}
        <div
          className="space-y-2.5 rounded-xl border p-3 lg:col-span-5"
          style={{
            borderColor: "var(--ti-border-subtle)",
            backgroundColor: "var(--ti-bg-surface)",
          }}
        >
          <div className="flex items-center justify-between gap-2 text-[10.5px]">
            <div className="flex items-center gap-1.5">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#FF5416] text-[10px] font-black text-white">
                3
              </span>
              <strong>③ Manual vs Auto Run</strong>
            </div>
            <div
              className="inline-flex rounded-lg border p-0.5 text-[9.5px] font-bold"
              style={{
                borderColor: "var(--ti-border-subtle)",
                backgroundColor: "var(--ti-bg-elevated)",
              }}
            >
              <span className="px-2 py-0.5 text-[var(--ti-text-secondary)]">Manual</span>
              <span className="rounded bg-[#FF5416] px-2 py-0.5 text-white">Auto Run</span>
            </div>
          </div>

          <div
            className="rounded-lg border p-2 text-[10px] space-y-1.5"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            <div className="flex items-center justify-between font-bold">
              <span>Contract: Over &middot; Stake: $1</span>
              <span className="font-mono-num text-[#FF5416]">Over 2 · +40%</span>
            </div>
            <div className="grid grid-cols-5 gap-1 font-mono-num text-[9.5px] font-extrabold text-center">
              {[0, 1, 2, 3, 4].map((d) => (
                <span
                  key={d}
                  className={`rounded border py-0.5 ${
                    d === 2 ? "border-[#FF5416] bg-[#FF5416] text-white" : ""
                  }`}
                  style={
                    d === 2
                      ? undefined
                      : { borderColor: "var(--ti-border-subtle)", backgroundColor: "var(--ti-bg-surface)" }
                  }
                >
                  {d}
                </span>
              ))}
            </div>
          </div>

          <div
            className="rounded-lg border p-2 text-[10px] space-y-1"
            style={{
              borderColor: "var(--ti-accent-primary)",
              backgroundColor: "var(--ti-accent-glow)",
            }}
          >
            <div className="flex items-center gap-1.5 font-extrabold">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#FF5416] text-[9px] font-black text-white">
                4
              </span>
              <RefreshCw className="h-3 w-3 text-[#FF5416]" />
              <span>④ Cycle Recovery + Max Steps Cap</span>
            </div>
            <p className="text-[var(--ti-text-secondary)] leading-snug">
              When ON, lost markets automatically recover next round up to your <strong>Max Steps / Market</strong> safety cap.
            </p>
          </div>

          <div
            className="rounded-lg border p-2 text-[10px] space-y-1"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            <div className="flex items-center gap-1.5 font-extrabold">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#FF5416] text-[9px] font-black text-white">
                5
              </span>
              <Play className="h-3 w-3 text-[#FF5416]" />
              <span>⑤ Basket Cost &amp; Fire / Auto Start</span>
            </div>
            <p className="text-[var(--ti-text-secondary)] leading-snug">
              Shows exact total cost for ONLY the ready markets (e.g. 1 market × $3.50 = <strong>$3.50</strong>). Auto Run loops new cycles every 3s/5s/8s until Target Profit or Stop Loss!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Annotated screenshot-style UI map of the Matrix Grid workspace
 * highlighting Rise/Fall arrows, Digits Safe/High/Max, Recovery cards, and Auto-Fire.
 */
function MatrixGridVisualDiagram() {
  const gridCards = [
    { name: "Vol 10 (1s)", state: "won" as const, stake: "$2.00", wl: "1W · 0L", dir: "up" as const },
    { name: "Vol 25 (1s)", state: "recover" as const, stake: "$4.36", mult: "x2.2", wl: "0W · 1L", dir: "down" as const },
    { name: "Vol 50 (1s)", state: "won" as const, stake: "$2.00", wl: "1W · 0L", dir: "up" as const },
    { name: "Vol 75 (1s)", state: "ready" as const, stake: "$2.00", wl: "No trades", dir: "up" as const },
    { name: "Vol 100 (1s)", state: "off" as const, stake: "$2.00", wl: "Off", dir: "down" as const },
  ];

  return (
    <div
      className="rounded-2xl border p-4 space-y-3"
      style={{
        borderColor: "var(--ti-border-strong)",
        backgroundColor: "var(--ti-bg-elevated)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Grid3X3 className="h-4 w-4 text-[#FF5416]" />
          <span className="text-xs font-extrabold text-[var(--ti-text-primary)]">
            Visual Map of the Matrix Grid Screen (Annotated Preview)
          </span>
        </div>
        <span className="rounded-md bg-[#FF5416]/15 px-2 py-0.5 text-[10px] font-bold text-[#FF5416]">
          Match Numbers ①–⑤ to Your Screen
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Left: 5x2 Market Cards */}
        <div
          className="space-y-3 rounded-xl border p-3 lg:col-span-7"
          style={{
            borderColor: "var(--ti-border-subtle)",
            backgroundColor: "var(--ti-bg-surface)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
            <div className="flex items-center gap-1.5">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#FF5416] text-[10px] font-black text-white">
                1
              </span>
              <strong>① 10 Live Market Cards (All / None)</strong>
            </div>
            <span className="text-[10px] text-[var(--ti-text-secondary)]">
              Shows ▲/▼ arrows (Rise/Fall) OR 0–9 digits (Digits)
            </span>
          </div>

          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-5">
            {gridCards.map((c) => (
              <div
                key={c.name}
                className="flex flex-col justify-between gap-1.5 rounded-lg border p-2 text-[9.5px]"
                style={
                  c.state === "won"
                    ? {
                        borderColor: "var(--ti-profit)",
                        backgroundColor: "var(--ti-profit-soft)",
                      }
                    : c.state === "recover"
                      ? {
                          borderColor: "var(--ti-danger)",
                          backgroundColor: "var(--ti-danger-soft)",
                        }
                      : {
                          borderColor: "var(--ti-border-subtle)",
                          backgroundColor: "var(--ti-bg-elevated)",
                          opacity: c.state === "off" ? 0.55 : 1,
                        }
                }
              >
                <div className="flex items-center justify-between gap-1 font-extrabold">
                  <span className="truncate">{c.name}</span>
                  {c.dir === "up" ? (
                    <ArrowUp className="h-3 w-3 shrink-0 text-[var(--ti-profit)]" />
                  ) : (
                    <ArrowDown className="h-3 w-3 shrink-0 text-[var(--ti-danger)]" />
                  )}
                </div>
                <div className="flex items-center gap-1">
                  {c.mult && (
                    <span className="rounded-full bg-[#EF4444] px-1.5 py-0.5 font-mono-num text-[8px] font-black text-white">
                      {c.mult}
                    </span>
                  )}
                  <span className="font-mono-num text-[8.5px] text-[var(--ti-text-muted)]">
                    {c.wl}
                  </span>
                </div>
                <div className="border-t pt-1 font-mono-num font-extrabold" style={{ borderColor: "var(--ti-border-subtle)" }}>
                  {c.state === "won" ? (
                    <span className="text-[var(--ti-profit)]">&#10003; Won</span>
                  ) : (
                    <span>{c.stake}</span>
                  )}
                </div>
              </div>
            ))}
          </div>

          <div
            className="rounded-lg border p-2.5 text-[10px] leading-snug space-y-1 text-[var(--ti-text-secondary)]"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            <div className="flex items-center gap-1.5 font-bold text-[var(--ti-text-primary)]">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#FF5416] text-[9px] font-black text-white">
                2
              </span>
              <span>② Why Some Cards Turn Green &amp; Others Turn Red:</span>
            </div>
            <p>
              &bull; <strong className="text-[var(--ti-profit)]">Green (&#10003; Won):</strong> That market already won in this cycle! It sleeps safely until every other red card wins too.
            </p>
            <p>
              &bull; <strong className="text-[var(--ti-danger)]">Red ($4.36 · x2.2):</strong> That market lost! Next fire ONLY trades red cards with the exact recovery stake needed.
            </p>
          </div>
        </div>

        {/* Right: Clean Basket Control */}
        <div
          className="space-y-2.5 rounded-xl border p-3 lg:col-span-5"
          style={{
            borderColor: "var(--ti-border-subtle)",
            backgroundColor: "var(--ti-bg-surface)",
          }}
        >
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 text-[10.5px]">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#FF5416] text-[10px] font-black text-white">
                3
              </span>
              <strong>③ Trade Type + Direction + Mode</strong>
            </div>
            <div className="grid grid-cols-2 gap-1.5 text-[9.5px] font-extrabold">
              <div className="flex items-center justify-center gap-1 rounded-lg bg-[#FF5416] py-1 text-white">
                <TrendingUp className="h-3 w-3" /> Rise / Fall
              </div>
              <div
                className="flex items-center justify-center gap-1 rounded-lg border py-1 text-[var(--ti-text-secondary)]"
                style={{ borderColor: "var(--ti-border-subtle)", backgroundColor: "var(--ti-bg-elevated)" }}
              >
                <Hash className="h-3 w-3" /> Digits (Over/Under)
              </div>
            </div>
            <div className="grid grid-cols-3 gap-1 text-[9px] font-bold text-center">
              <div className="rounded bg-[#FF5416]/15 py-1 text-[#FF5416] flex items-center justify-center gap-1">
                <Shield className="h-2.5 w-2.5" /> Safe 90%
              </div>
              <div className="rounded border py-1 text-[var(--ti-text-secondary)]" style={{ borderColor: "var(--ti-border-subtle)" }}>
                High 80%
              </div>
              <div className="rounded border py-1 text-[var(--ti-text-secondary)]" style={{ borderColor: "var(--ti-border-subtle)" }}>
                Max 60%
              </div>
            </div>
          </div>

          <div
            className="rounded-lg border p-2 text-[10px] space-y-1"
            style={{
              borderColor: "var(--ti-accent-primary)",
              backgroundColor: "var(--ti-accent-glow)",
            }}
          >
            <div className="flex items-center gap-1.5 font-extrabold">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#FF5416] text-[9px] font-black text-white">
                4
              </span>
              <RefreshCw className="h-3 w-3 text-[#FF5416]" />
              <span>④ Stake + Automatic Recovery + Max Steps</span>
            </div>
            <p className="text-[var(--ti-text-secondary)] leading-snug">
              Just enter <strong>Stake Per Trade</strong> ($2). No manual multiplier or stop-loss clutter — Matrix Grid calculates exact recovery automatically (capped safely by Max Steps / Market).
            </p>
          </div>

          <div
            className="rounded-lg border p-2 text-[10px] space-y-1"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            <div className="flex items-center gap-1.5 font-extrabold">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#FF5416] text-[9px] font-black text-white">
                5
              </span>
              <Zap className="h-3 w-3 text-[#FF5416]" />
              <span>⑤ Auto-Fire vs Manual Fire CTA</span>
            </div>
            <p className="text-[var(--ti-text-secondary)] leading-snug">
              Turn <strong>Auto-Fire ON (3s / 5s / 8s)</strong> to finish the cycle hands-free, or click <strong>Fire</strong> yourself until all markets turn green!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Annotated screenshot-style UI map of the Quick Digit Pad workspace
 * showing Market Group switcher, Top Radar Picks, 13-col Heatmap Matrix, and Auto-Edge Bot.
 */
function QuickDigitPadVisualDiagram() {
  const sampleRows = [
    {
      mkt: "Vol 75",
      last: 4,
      cells: [11, 9, 10, 15, 11, 10, 9, 10, 4, 11],
      bestIdx: 8,
      hotIdx: 3,
      even: 52,
      odd: 48,
    },
    {
      mkt: "Vol 100 (1s)",
      last: 7,
      cells: [9, 12, 10, 11, 6, 10, 11, 14, 9, 8],
      bestIdx: 4,
      hotIdx: 7,
      even: 41,
      odd: 59,
    },
  ];

  return (
    <div
      className="rounded-2xl border p-4 space-y-3"
      style={{
        borderColor: "var(--ti-border-strong)",
        backgroundColor: "var(--ti-bg-elevated)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Keyboard className="h-4 w-4 text-[#FF5416]" />
          <span className="text-xs font-extrabold text-[var(--ti-text-primary)]">
            Visual Map of the Quick Digit Pad Screen (Annotated Preview)
          </span>
        </div>
        <span className="rounded-md bg-[#FF5416]/15 px-2 py-0.5 text-[10px] font-bold text-[#FF5416]">
          Match Numbers ①–⑤ to Your Screen
        </span>
      </div>

      {/* Zone 1: Scanner Strip + Top Picks */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-2.5 text-[10px]"
        style={{
          borderColor: "var(--ti-border-subtle)",
          backgroundColor: "var(--ti-bg-surface)",
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#FF5416] text-[10px] font-black text-white">
            1
          </span>
          <span className="rounded-md bg-[var(--ti-bg-elevated)] px-2 py-0.5 font-bold">
            Vol 10–100 (12) | Jump (5)
          </span>
          <span className="text-[var(--ti-profit)] font-bold">● 12/12 Live</span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="inline-flex items-center gap-1 font-bold text-[var(--ti-text-muted)]">
            <Crosshair className="h-3 w-3 text-[#FF5416]" /> ① Top Picks:
          </span>
          <span className="rounded border border-[var(--ti-profit)] bg-[var(--ti-bg-elevated)] px-2 py-0.5 font-bold">
            Vol 75 · Diff 8 <strong className="text-[var(--ti-profit)]">4%</strong>
          </span>
          <span className="rounded border border-cyan-500 bg-[var(--ti-bg-elevated)] px-2 py-0.5 font-bold">
            Vol 100 (1s) · ODD <strong className="text-cyan-400">59%</strong>
          </span>
        </div>
      </div>

      {/* Zone 2: Interactive 13-Col Probability Matrix */}
      <div
        className="rounded-xl border p-3 space-y-2"
        style={{
          borderColor: "var(--ti-border-subtle)",
          backgroundColor: "var(--ti-bg-surface)",
        }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
          <div className="flex items-center gap-1.5">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#FF5416] text-[10px] font-black text-white">
              2
            </span>
            <strong>② 12-Market Live Heatmap Table (Click ANY Cell!)</strong>
          </div>
          <span className="text-[10px] text-[var(--ti-text-secondary)]">
            Green = Lowest % (Best Differs) · Red = Highest % (Best Matches / Avoid Differs)
          </span>
        </div>

        <div className="overflow-x-auto">
          <div className="min-w-[560px] space-y-1 font-mono-num text-[9.5px]">
            <div className="grid grid-cols-[1.8fr_repeat(12,minmax(0,1fr))] gap-1 text-center font-extrabold text-[var(--ti-text-muted)] pb-0.5">
              <div className="text-left">Market</div>
              {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => (
                <div key={d}>{d}</div>
              ))}
              <div className="text-cyan-400">EVEN</div>
              <div className="text-amber-400">ODD</div>
            </div>
            {sampleRows.map((row) => (
              <div key={row.mkt} className="grid grid-cols-[1.8fr_repeat(12,minmax(0,1fr))] gap-1 items-center text-center font-bold">
                <div className="text-left font-sans font-extrabold truncate text-[10px]">
                  {row.mkt}
                </div>
                {row.cells.map((pct, d) => {
                  const isBest = d === row.bestIdx;
                  const isHot = d === row.hotIdx;
                  return (
                    <div
                      key={d}
                      className="rounded-md border py-1"
                      style={
                        isBest
                          ? {
                              borderColor: "var(--ti-profit)",
                              backgroundColor: "var(--ti-profit-soft)",
                              color: "var(--ti-profit)",
                            }
                          : isHot
                            ? {
                                borderColor: "var(--ti-danger)",
                                backgroundColor: "var(--ti-danger-soft)",
                                color: "var(--ti-danger)",
                              }
                            : {
                                borderColor: "var(--ti-border-subtle)",
                                backgroundColor: "var(--ti-bg-elevated)",
                              }
                      }
                    >
                      {pct}%
                    </div>
                  );
                })}
                <div
                  className="rounded-md border py-1"
                  style={{
                    borderColor: row.even >= 56 ? "#06B6D4" : "var(--ti-border-subtle)",
                    backgroundColor: "var(--ti-bg-elevated)",
                  }}
                >
                  {row.even}%
                </div>
                <div
                  className="rounded-md border py-1"
                  style={{
                    borderColor: row.odd >= 56 ? "#F59E0B" : "var(--ti-border-subtle)",
                    backgroundColor:
                      row.odd >= 56 ? "rgba(245, 158, 11, 0.14)" : "var(--ti-bg-elevated)",
                  }}
                >
                  {row.odd}%
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Zones 3, 4 & 5: Bottom Execution Deck */}
      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 text-[10px]">
        <div
          className="rounded-xl border p-2.5 space-y-1"
          style={{
            borderColor: "var(--ti-border-subtle)",
            backgroundColor: "var(--ti-bg-surface)",
          }}
        >
          <div className="flex items-center gap-1.5 font-extrabold text-[var(--ti-text-primary)]">
            <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#FF5416] text-[9px] font-black text-white">
              3
            </span>
            <Hand className="h-3 w-3 text-[#FF5416]" />
            <span>③ Manual Mode</span>
          </div>
          <p className="text-[var(--ti-text-secondary)] leading-snug">
            Pick <strong>Differs (+9.6%)</strong> or <strong>Matches (+800%)</strong>. Choose{" "}
            <strong>1-Tap Buy</strong> (fires instantly on cell click) or <strong>Select &amp; Confirm</strong>!
          </p>
        </div>

        <div
          className="rounded-xl border p-2.5 space-y-1"
          style={{
            borderColor: "var(--ti-accent-primary)",
            backgroundColor: "var(--ti-accent-glow)",
          }}
        >
          <div className="flex items-center gap-1.5 font-extrabold text-[var(--ti-text-primary)]">
            <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#FF5416] text-[9px] font-black text-white">
              4
            </span>
            <Zap className="h-3 w-3 text-[#FF5416]" />
            <span>④ Auto-Edge Bot</span>
          </div>
          <p className="text-[var(--ti-text-secondary)] leading-snug">
            Pick <strong>Best Differs</strong>, <strong>Even / Odd</strong>, or <strong>Hot Matches</strong> + speed (1.8s–4.0s). Bot snipes the strongest cell automatically!
          </p>
        </div>

        <div
          className="rounded-xl border p-2.5 space-y-1"
          style={{
            borderColor: "var(--ti-border-subtle)",
            backgroundColor: "var(--ti-bg-surface)",
          }}
        >
          <div className="flex items-center gap-1.5 font-extrabold text-[var(--ti-text-primary)]">
            <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#FF5416] text-[9px] font-black text-white">
              5
            </span>
            <ShieldCheck className="h-3 w-3 text-[var(--ti-profit)]" />
            <span>⑤ Recovery &amp; TP/SL</span>
          </div>
          <p className="text-[var(--ti-text-secondary)] leading-snug">
            Set <strong>TP / SL</strong> and <strong>Max Recovery Steps</strong>. Auto-adjusts multiplier to each contract (+9.6%, +95%, +800%) and resets safely if capped!
          </p>
        </div>
      </div>
    </div>
  );
}

/**
 * Annotated screenshot-style UI map of the Precision Strike workspace
 * showing the 6-tile Telemetry Ribbon, 7 Strategies, 3-Stage Rotation / Zigzag 7T, and Virtual Hook.
 */
function PrecisionStrikeVisualDiagram() {
  return (
    <div
      className="rounded-2xl border p-4 space-y-3"
      style={{
        borderColor: "var(--ti-border-strong)",
        backgroundColor: "var(--ti-bg-elevated)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Crosshair className="h-4 w-4 text-[#FF5416]" />
          <span className="text-xs font-extrabold text-[var(--ti-text-primary)]">
            Visual Map of the Precision Strike Screen (Annotated Preview)
          </span>
        </div>
        <span className="rounded-md bg-[#FF5416]/15 px-2 py-0.5 text-[10px] font-bold text-[#FF5416]">
          Match Numbers ①–⑤ to Your Screen
        </span>
      </div>

      {/* Zone 1: 6-Tile Telemetry Ribbon */}
      <div
        className="rounded-xl border p-2.5 space-y-2"
        style={{
          borderColor: "var(--ti-border-subtle)",
          backgroundColor: "var(--ti-bg-surface)",
        }}
      >
        <div className="flex items-center gap-1.5 text-[10.5px]">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#FF5416] text-[10px] font-black text-white">
            1
          </span>
          <strong>① Top Telemetry Ribbon (Watch Everything Live):</strong>
        </div>
        <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6 font-mono-num text-[9px]">
          {[
            { k: "Active Stage", v: "Stage #1 / 3", c: "text-[#FF5416]" },
            { k: "Execution Gate", v: "VIRTUAL 1/2", c: "text-cyan-400" },
            { k: "Wins / Losses", v: "4W / 1L", c: "text-[var(--ti-profit)]" },
            { k: "Next Stake", v: "$1.00 (0/4)", c: "text-[var(--ti-text-primary)]" },
            { k: "Max Drawdown", v: "-$1.00", c: "text-[var(--ti-danger)]" },
            { k: "Session Clock", v: "00:01:24", c: "text-[var(--ti-text-primary)]" },
          ].map((tile) => (
            <div
              key={tile.k}
              className="rounded-lg border p-1.5"
              style={{
                borderColor: "var(--ti-border-subtle)",
                backgroundColor: "var(--ti-bg-elevated)",
              }}
            >
              <span className="block text-[8px] font-sans uppercase text-[var(--ti-text-muted)]">
                {tile.k}
              </span>
              <span className={`font-black ${tile.c}`}>{tile.v}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Main 2 Columns: Zones 2 & 3 (Left) + Zones 4 & 5 (Right) */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        <div
          className="space-y-2.5 rounded-xl border p-3 lg:col-span-7"
          style={{
            borderColor: "var(--ti-border-subtle)",
            backgroundColor: "var(--ti-bg-surface)",
          }}
        >
          <div className="flex items-center gap-1.5 text-[10.5px]">
            <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#FF5416] text-[10px] font-black text-white">
              2
            </span>
            <strong>② 7 Strategies (Choose Rotation OR Zigzag 7T)</strong>
          </div>
          <div className="grid grid-cols-2 gap-1.5 text-[9.5px] font-bold">
            <div className="rounded-lg bg-gradient-to-r from-[#FF6B35] to-[#FF5416] px-2 py-1.5 text-white">
              Rise/Fall · Sequence (3 Stages)
            </div>
            <div
              className="rounded-lg border px-2 py-1.5 text-[var(--ti-text-secondary)]"
              style={{
                borderColor: "var(--ti-border-subtle)",
                backgroundColor: "var(--ti-bg-elevated)",
              }}
            >
              Rise/Fall · Zigzag 7T
            </div>
          </div>

          {/* Zone 3: Stage #1, #2, #3 */}
          <div
            className="rounded-lg border p-2.5 space-y-1.5 text-[9.5px]"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#FF5416] text-[9px] font-black text-white">
                  3
                </span>
                <Layers className="h-3 w-3 text-[#FF5416]" />
                <strong>③ 3-Stage Rotation Slots (or 7-Tick Zigzag)</strong>
              </div>
              <span className="text-[9px] text-[#FF5416] font-bold">Advance: Every Trade / Win / Loss</span>
            </div>
            <div className="space-y-1 font-mono-num">
              <div
                className="flex items-center justify-between rounded border px-2 py-1"
                style={{ borderColor: "#FF5416", backgroundColor: "var(--ti-bg-surface)" }}
              >
                <span className="font-bold">● Stage #1</span>
                <span>Rise · Auto Random · 3 Ticks</span>
              </div>
              <div
                className="flex items-center justify-between rounded border px-2 py-1 text-[var(--ti-text-secondary)]"
                style={{ borderColor: "var(--ti-border-subtle)", backgroundColor: "var(--ti-bg-surface)" }}
              >
                <span>○ Stage #2</span>
                <span>Fall · Vol 100 (1s) · 3 Ticks</span>
              </div>
              <div
                className="flex items-center justify-between rounded border px-2 py-1 text-[var(--ti-text-secondary)]"
                style={{ borderColor: "var(--ti-border-subtle)", backgroundColor: "var(--ti-bg-surface)" }}
              >
                <span>○ Stage #3</span>
                <span>Random · Vol 100 · 3 Ticks</span>
              </div>
            </div>
          </div>
        </div>

        <div
          className="space-y-2.5 rounded-xl border p-3 lg:col-span-5"
          style={{
            borderColor: "var(--ti-border-subtle)",
            backgroundColor: "var(--ti-bg-surface)",
          }}
        >
          <div
            className="rounded-lg border p-2.5 text-[10px] space-y-1"
            style={{
              borderColor: "#06B6D4",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-1.5 font-extrabold">
                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#FF5416] text-[9px] font-black text-white">
                  4
                </span>
                <Shield className="h-3 w-3 text-cyan-400" />
                <span>④ Virtual Hook Shield</span>
              </div>
              <span className="rounded-full bg-cyan-500 px-2 py-0.5 text-[9px] font-black text-slate-950">
                ON
              </span>
            </div>
            <p className="text-[var(--ti-text-secondary)] leading-snug">
              Tests fake shadow trades first ($0 risked!). Only sends a REAL trade after{" "}
              <strong>N Virtual Losses</strong> in a row!
            </p>
          </div>

          <div
            className="rounded-lg border p-2.5 text-[10px] space-y-1"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            <div className="flex items-center gap-1.5 font-extrabold">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#FF5416] text-[9px] font-black text-white">
                5
              </span>
              <Clock className="h-3 w-3 text-[#FF5416]" />
              <span>⑤ Smart Recovery, Delays &amp; Max Stop</span>
            </div>
            <p className="text-[var(--ti-text-secondary)] leading-snug">
              Pick Martingale / Fixed / Anti-Mart, <strong>Stop Bot vs Reset to Base</strong> on Max Steps, plus Win/Loss delays &amp; Auto Stop minutes!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Annotated screenshot-style UI map of the Twin Execution workspace
 * illustrating the Dual-Barrier Straddle Corridor, Compression badge, and Custom Twin Legs.
 */
function TwinExecutionVisualDiagram() {
  return (
    <div
      className="rounded-2xl border p-4 space-y-3"
      style={{
        borderColor: "var(--ti-border-strong)",
        backgroundColor: "var(--ti-bg-elevated)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <GitFork className="h-4 w-4 text-[#FF5416]" />
          <span className="text-xs font-extrabold text-[var(--ti-text-primary)]">
            Visual Map of the Twin Execution Screen (Annotated Preview)
          </span>
        </div>
        <span className="rounded-md bg-[#FF5416]/15 px-2 py-0.5 text-[10px] font-bold text-[#FF5416]">
          Match Numbers ①–⑤ to Your Screen
        </span>
      </div>

      {/* Zone 1: Mode + Market Bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border p-2.5 text-[10px]"
        style={{
          borderColor: "var(--ti-border-subtle)",
          backgroundColor: "var(--ti-bg-surface)",
        }}
      >
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#FF5416] text-[10px] font-black text-white">
            1
          </span>
          <span className="rounded-lg bg-gradient-to-r from-[#FF6B35] to-[#FF5416] px-2.5 py-1 font-extrabold text-white">
            Volatility Straddle (±Barrier)
          </span>
          <span className="rounded-lg border px-2.5 py-1 font-bold text-[var(--ti-text-secondary)]" style={{ borderColor: "var(--ti-border-subtle)" }}>
            Custom Twin Legs
          </span>
        </div>
        <span className="text-[var(--ti-text-secondary)]">
          <strong>① 2 Modes:</strong> Automatic Straddle Breakout OR 2 Custom Trades at once
        </span>
      </div>

      {/* Main 2 cols */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Left: Corridor SVG Diagram + 3 Payoff Cards */}
        <div
          className="space-y-2.5 rounded-xl border p-3 lg:col-span-7"
          style={{
            borderColor: "var(--ti-border-subtle)",
            backgroundColor: "var(--ti-bg-surface)",
          }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 text-[10.5px]">
            <div className="flex items-center gap-1.5">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#FF5416] text-[10px] font-black text-white">
                2
              </span>
              <strong>② Dual-Barrier Corridor &amp; Compression</strong>
            </div>
            <span
              className="rounded-lg border px-2 py-0.5 font-mono-num text-[9.5px] font-extrabold"
              style={{
                borderColor: "var(--ti-profit)",
                backgroundColor: "var(--ti-profit-soft)",
                color: "var(--ti-profit)",
              }}
            >
              ● COMPRESSED 78% · PRIME BREAKOUT
            </span>
          </div>

          <div
            className="rounded-lg border p-2"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            <svg viewBox="0 0 360 110" className="h-24 w-full">
              <rect x="8" y="24" width="344" height="62" fill="rgba(255,84,22,0.08)" />
              <line x1="8" y1="24" x2="352" y2="24" stroke="var(--ti-profit)" strokeWidth="1.4" strokeDasharray="4 3" />
              <text x="12" y="18" fill="var(--ti-profit)" fontSize="9" fontWeight="700">
                GREEN LINE: CALL +Offset (Price breaks UP = YOU WIN!)
              </text>
              <line x1="8" y1="86" x2="352" y2="86" stroke="var(--ti-danger)" strokeWidth="1.4" strokeDasharray="4 3" />
              <text x="12" y="100" fill="var(--ti-danger)" fontSize="9" fontWeight="700">
                RED LINE: PUT -Offset (Price breaks DOWN = YOU WIN!)
              </text>
              <path
                d="M12,56 L45,53 L78,58 L112,54 L145,57 L178,55 L212,54 L245,56 L278,42 L315,15"
                fill="none"
                stroke="#FF5416"
                strokeWidth="2.2"
              />
              <circle cx="315" cy="15" r="4" fill="#22C55E" stroke="#ffffff" strokeWidth="1.2" />
            </svg>
            <p className="mt-1 text-center text-[9.5px] text-[var(--ti-text-secondary)]">
              You don&apos;t need to guess UP or DOWN! You ONLY lose if price stays trapped inside the orange middle zone!
            </p>
          </div>

          <div className="grid grid-cols-3 gap-1.5 font-mono-num text-[9.5px]">
            <div className="rounded-lg border border-[var(--ti-profit)] bg-[var(--ti-bg-elevated)] p-1.5">
              <span className="block text-[8px] font-sans font-bold text-[var(--ti-profit)]">UPPER CALL</span>
              <strong>$2.20 (2.20×)</strong>
            </div>
            <div className="rounded-lg border border-[var(--ti-danger)] bg-[var(--ti-bg-elevated)] p-1.5">
              <span className="block text-[8px] font-sans font-bold text-[var(--ti-danger)]">LOWER PUT</span>
              <strong>$2.19 (2.19×)</strong>
            </div>
            <div className="rounded-lg border bg-[var(--ti-bg-elevated)] p-1.5" style={{ borderColor: "var(--ti-border-strong)" }}>
              <span className="block text-[8px] font-sans font-bold text-[var(--ti-text-muted)]">BREAKOUT NET</span>
              <strong className="text-[var(--ti-profit)]">+$0.19 on $2 Pair</strong>
            </div>
          </div>
        </div>

        {/* Right: Ticket Controls */}
        <div
          className="space-y-2 rounded-xl border p-3 lg:col-span-5 text-[10px]"
          style={{
            borderColor: "var(--ti-border-subtle)",
            backgroundColor: "var(--ti-bg-surface)",
          }}
        >
          <div
            className="rounded-lg border p-2 space-y-1"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            <div className="flex items-center gap-1.5 font-extrabold">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#FF5416] text-[9px] font-black text-white">
                3
              </span>
              <span>③ Risk Tier &amp; Pair Cost</span>
            </div>
            <p className="text-[var(--ti-text-secondary)] leading-snug">
              <strong>Low Risk (2.20×):</strong> Tight corridor, hits often. <strong>Balanced (2.65×)</strong> / <strong>Aggressive (3.30×):</strong> Wider corridor, bigger profit! Pair Cost = <strong>2 × Stake/Leg</strong>.
            </p>
          </div>

          <div
            className="rounded-lg border p-2 space-y-1"
            style={{
              borderColor: "var(--ti-accent-primary)",
              backgroundColor: "var(--ti-accent-glow)",
            }}
          >
            <div className="flex items-center gap-1.5 font-extrabold">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#FF5416] text-[9px] font-black text-white">
                4
              </span>
              <Flame className="h-3 w-3 text-[#FF5416]" />
              <span>④ Auto Straddle Rules</span>
            </div>
            <p className="text-[var(--ti-text-secondary)] leading-snug">
              <strong>Wait for Compression</strong> waits until price squeezes tightly before jumping in. <strong>Continuous</strong> fires every 3.5s.
            </p>
          </div>

          <div
            className="rounded-lg border p-2 space-y-1"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            <div className="flex items-center gap-1.5 font-extrabold">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#FF5416] text-[9px] font-black text-white">
                5
              </span>
              <ShieldCheck className="h-3 w-3 text-[var(--ti-profit)]" />
              <span>⑤ Pair Recovery &amp; TP/SL</span>
            </div>
            <p className="text-[var(--ti-text-secondary)] leading-snug">
              If trapped inside the corridor, Smart Recovery scales BOTH legs equally (up to Max Steps) + auto-stops at TP/SL!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Annotated screenshot-style UI map of the Growth Engine (Accumulator) workspace
 * showing Growth Rate 1%-5%, Ticks Needed, Real-Time Safe Corridor Chart, and Breach Streaks.
 */
function GrowthEngineVisualDiagram() {
  const streakSamples = [
    { len: 18, ok: true },
    { len: 2, ok: false },
    { len: 9, ok: true },
    { len: 14, ok: true },
    { len: 3, ok: false },
    { len: 22, ok: true },
    { len: 7, ok: true },
    { len: 11, ok: true },
  ];

  return (
    <div
      className="rounded-2xl border p-4 space-y-3"
      style={{
        borderColor: "var(--ti-border-strong)",
        backgroundColor: "var(--ti-bg-elevated)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-[#FF5416]" />
          <span className="text-xs font-extrabold text-[var(--ti-text-primary)]">
            Visual Map of the Growth Engine Screen (Annotated Preview)
          </span>
        </div>
        <span className="rounded-md bg-[#FF5416]/15 px-2 py-0.5 text-[10px] font-bold text-[#FF5416]">
          Match Numbers ①–⑤ to Your Screen
        </span>
      </div>

      {/* Main 2 Columns: Controls LEFT + Charts RIGHT (matches real layout) */}
      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Left: Ticket Controls */}
        <div
          className="space-y-2 rounded-xl border p-3 lg:col-span-5 text-[10px]"
          style={{
            borderColor: "var(--ti-border-subtle)",
            backgroundColor: "var(--ti-bg-surface)",
          }}
        >
          <div className="space-y-1">
            <div className="flex items-center gap-1.5 font-extrabold">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#FF5416] text-[10px] font-black text-white">
                1
              </span>
              <span>① Growth Rate (1%–5%) &amp; Take Profit</span>
            </div>
            <div className="grid grid-cols-5 gap-1 font-mono-num text-[9.5px] font-extrabold text-center">
              {[1, 2, 3, 4, 5].map((r) => (
                <span
                  key={r}
                  className={`rounded-md border py-1 ${
                    r === 3 ? "border-[#FF5416] bg-[#FF5416] text-white" : ""
                  }`}
                  style={
                    r === 3
                      ? undefined
                      : { borderColor: "var(--ti-border-subtle)", backgroundColor: "var(--ti-bg-elevated)" }
                  }
                >
                  {r}%
                </span>
              ))}
            </div>
            <p className="text-[var(--ti-text-secondary)] leading-snug">
              Smaller % (1–2%) = <strong>WIDER safe tunnel</strong>. Larger % (4–5%) = faster growth, narrower tunnel!
            </p>
          </div>

          <div
            className="rounded-lg border p-2 space-y-1"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            <div className="flex items-center gap-1.5 font-extrabold">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#FF5416] text-[9px] font-black text-white">
                2
              </span>
              <span>② Ticks Needed · Win Chance · Payout</span>
            </div>
            <div className="grid grid-cols-3 gap-1 font-mono-num text-center text-[9.5px] font-bold">
              <div className="rounded border py-1" style={{ borderColor: "var(--ti-border-subtle)" }}>
                Ticks: <strong>4</strong>
              </div>
              <div className="rounded border py-1 text-[var(--ti-profit)]" style={{ borderColor: "var(--ti-border-subtle)" }}>
                Win: <strong>90%</strong>
              </div>
              <div className="rounded border py-1" style={{ borderColor: "var(--ti-border-subtle)" }}>
                Pay: <strong>$1.13</strong>
              </div>
            </div>
            <p className="text-[var(--ti-text-secondary)] leading-snug">
              Automatically sells at your Take Profit / Ticks Needed on live Deriv!
            </p>
          </div>

          <div
            className="rounded-lg border p-2 space-y-1"
            style={{
              borderColor: "var(--ti-accent-primary)",
              backgroundColor: "var(--ti-accent-glow)",
            }}
          >
            <div className="flex items-center gap-1.5 font-extrabold">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#FF5416] text-[9px] font-black text-white">
                3
              </span>
              <Flame className="h-3 w-3 text-[#FF5416]" />
              <span>③ Auto Bot Entry Timing &amp; Recovery</span>
            </div>
            <p className="text-[var(--ti-text-secondary)] leading-snug">
              Choose <strong>Straight away</strong>, <strong>Right after a barrier breach</strong>, or <strong>After 3+ safe ticks</strong> — plus auto-suggested Martingale &amp; TP/SL!
            </p>
          </div>
        </div>

        {/* Right: Spot Corridor Chart + Streak Bars */}
        <div
          className="space-y-2.5 rounded-xl border p-3 lg:col-span-7 text-[10px]"
          style={{
            borderColor: "var(--ti-border-subtle)",
            backgroundColor: "var(--ti-bg-surface)",
          }}
        >
          <div className="space-y-1">
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-extrabold">
                <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#FF5416] text-[10px] font-black text-white">
                  4
                </span>
                <span>④ Real-Time Spot Corridor &amp; Breach Dots</span>
              </div>
              <span className="text-[var(--ti-text-muted)] font-mono-num">Blue Gate = Safe · Red Dot = Knockout</span>
            </div>
            <div
              className="rounded-lg border p-2"
              style={{
                borderColor: "var(--ti-border-subtle)",
                backgroundColor: "var(--ti-bg-elevated)",
              }}
            >
              <svg viewBox="0 0 360 95" className="h-20 w-full">
                {[30, 68, 106, 144, 182, 220, 258, 296].map((x, idx) => {
                  const isBreach = idx === 4;
                  const yBase = isBreach ? 48 : 50 + ((idx % 3) - 1) * 4;
                  return (
                    <g key={x}>
                      <line
                        x1={x}
                        y1={yBase - 18}
                        x2={x}
                        y2={yBase + 18}
                        stroke={isBreach ? "#EF4444" : "#38BDF8"}
                        strokeWidth={isBreach ? "2" : "1.3"}
                      />
                      <line x1={x - 3} y1={yBase - 18} x2={x + 3} y2={yBase - 18} stroke={isBreach ? "#EF4444" : "#38BDF8"} />
                      <line x1={x - 3} y1={yBase + 18} x2={x + 3} y2={yBase + 18} stroke={isBreach ? "#EF4444" : "#38BDF8"} />
                    </g>
                  );
                })}
                <path
                  d="M30,50 L68,46 L106,54 L144,48 L182,22 L220,44 L258,49 L296,51"
                  fill="none"
                  stroke="#FF5416"
                  strokeWidth="2.2"
                />
                <circle cx="182" cy="22" r="3.8" fill="#EF4444" stroke="#ffffff" strokeWidth="1.2" />
                <rect x="296" y="33" width="32" height="36" rx="3" fill="#FF5416" fillOpacity="0.14" stroke="#FF5416" strokeDasharray="3 2" />
                <circle cx="296" cy="51" r="4" fill="#FF5416" stroke="#ffffff" strokeWidth="1.2" />
              </svg>
              <p className="text-center text-[9.5px] text-[var(--ti-text-secondary)]">
                Every tick price stays INSIDE the blue vertical gate, your money grows by +3%! Touching outside = Red Breach dot (-stake).
              </p>
            </div>
          </div>

          <div
            className="rounded-lg border p-2 space-y-1.5"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 font-extrabold">
                <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#FF5416] text-[9px] font-black text-white">
                  5
                </span>
                <Activity className="h-3 w-3 text-[#FF5416]" />
                <span>⑤ Streaks Between Breaches (Enough for TP?)</span>
              </div>
              <span className="text-[9.5px] font-bold text-[var(--ti-profit)]">Green = Survived Long Enough!</span>
            </div>
            <div className="flex h-10 items-end gap-1 rounded border p-1.5" style={{ borderColor: "var(--ti-border-subtle)", backgroundColor: "var(--ti-bg-surface)" }}>
              {streakSamples.map((s, idx) => (
                <div
                  key={idx}
                  className="flex-1 rounded-t-sm"
                  style={{
                    height: `${Math.min(100, s.len * 4.5)}%`,
                    backgroundColor: s.ok ? "#22C55E" : "#EF4444",
                  }}
                />
              ))}
            </div>
            <p className="text-[var(--ti-text-secondary)] leading-snug">
              Lots of tall <strong>Green bars</strong> means the market usually survives longer than your <strong>Ticks Needed</strong> — great time to trade!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Annotated screenshot-style UI map of the Strategy Vault workspace
 * highlighting Target Pattern Lock slots, Live Stream tokens, 4 Strategy Tabs, and Fresh Reset vs Sliding Streak.
 */
function StrategyVaultVisualDiagram() {
  const lockSlots = [
    { tok: "E", locked: true },
    { tok: "E", locked: true },
    { tok: "E", locked: false },
  ];
  const liveTokens = ["O", "O", "O", "E", "O", "E", "E"];

  return (
    <div
      className="rounded-2xl border p-4 space-y-3"
      style={{
        borderColor: "var(--ti-border-strong)",
        backgroundColor: "var(--ti-bg-elevated)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Sparkles className="h-4 w-4 text-[#FF5416]" />
          <span className="text-xs font-extrabold text-[var(--ti-text-primary)]">
            Visual Map of the Strategy Vault Screen (Annotated Preview)
          </span>
        </div>
        <span className="rounded-md bg-[#FF5416]/15 px-2 py-0.5 text-[10px] font-bold text-[#FF5416]">
          Match Numbers ①–⑤ to Your Screen
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Left: Target Pattern Lock + Stream + Risk Gauge */}
        <div
          className="space-y-2.5 rounded-xl border p-3 lg:col-span-6 text-[10px]"
          style={{
            borderColor: "var(--ti-border-subtle)",
            backgroundColor: "var(--ti-bg-surface)",
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-extrabold">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#FF5416] text-[10px] font-black text-white">
                1
              </span>
              <Crosshair className="h-3.5 w-3.5 text-[#FF5416]" />
              <span>① Target Pattern Lock (2 / 3 Locked)</span>
            </div>
            <span className="rounded bg-[var(--ti-bg-elevated)] px-1.5 py-0.5 font-mono-num text-[9px] text-[var(--ti-profit)] font-bold">
              Fresh Reset
            </span>
          </div>

          <div
            className="rounded-lg border p-2.5 space-y-2"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            <div className="flex items-center gap-1.5 font-mono-num text-xs font-black">
              {lockSlots.map((s, i) => (
                <span
                  key={i}
                  className="flex h-7 w-7 items-center justify-center rounded-lg border"
                  style={
                    s.locked
                      ? {
                          borderColor: "var(--ti-profit)",
                          backgroundColor: "var(--ti-profit-soft)",
                          color: "var(--ti-profit)",
                        }
                      : {
                          borderColor: "var(--ti-border-subtle)",
                          backgroundColor: "var(--ti-bg-surface)",
                          color: "var(--ti-text-muted)",
                        }
                  }
                >
                  {s.tok}
                </span>
              ))}
              <span className="ml-2 text-[9.5px] font-sans text-[var(--ti-text-secondary)]">
                Needs 1 more <strong>E</strong> to fire!
              </span>
            </div>

            <div className="flex items-center gap-1 border-t pt-2 font-mono-num text-[9.5px] font-extrabold" style={{ borderColor: "var(--ti-border-subtle)" }}>
              <span className="mr-1 font-sans text-[9px] uppercase text-[var(--ti-text-muted)]">
                Stream:
              </span>
              {liveTokens.map((t, idx) => {
                const isMatched = idx >= liveTokens.length - 2;
                return (
                  <span
                    key={idx}
                    className="flex h-5 w-5 items-center justify-center rounded border"
                    style={
                      isMatched
                        ? {
                            borderColor: "var(--ti-profit)",
                            backgroundColor: "var(--ti-profit-soft)",
                            color: "var(--ti-profit)",
                          }
                        : {
                            borderColor: "var(--ti-border-subtle)",
                            backgroundColor: "var(--ti-bg-surface)",
                          }
                    }
                  >
                    {t}
                  </span>
                );
              })}
            </div>
          </div>

          <div
            className="rounded-lg border p-2 space-y-1"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            <div className="flex items-center gap-1.5 font-extrabold">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#FF5416] text-[9px] font-black text-white">
                2
              </span>
              <span>② Live KPIs, SL↔TP Gauge &amp; Scanner Log</span>
            </div>
            <p className="text-[var(--ti-text-secondary)] leading-snug">
              Shows <strong>Start → Current Balance</strong>, <strong>Next / Peak Stake</strong>,{" "}
              <strong>Win Rate</strong>, and every matched pattern trigger in the Scanner Log!
            </p>
          </div>
        </div>

        {/* Right: Strategy & Pattern Builder */}
        <div
          className="space-y-2 rounded-xl border p-3 lg:col-span-6 text-[10px]"
          style={{
            borderColor: "var(--ti-border-subtle)",
            backgroundColor: "var(--ti-bg-surface)",
          }}
        >
          <div className="space-y-1.5">
            <div className="flex items-center gap-1.5 font-extrabold">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#FF5416] text-[10px] font-black text-white">
                3
              </span>
              <span>③ 4 Strategy Families + Trade Side</span>
            </div>
            <div className="grid grid-cols-4 gap-1 text-[9px] font-bold text-center">
              <span className="rounded-md bg-[#FF5416] py-1 text-white">Odd / Even</span>
              <span className="rounded-md border py-1 text-[var(--ti-text-secondary)]" style={{ borderColor: "var(--ti-border-subtle)" }}>
                Over / Under
              </span>
              <span className="rounded-md border py-1 text-[var(--ti-text-secondary)]" style={{ borderColor: "var(--ti-border-subtle)" }}>
                Rise / Fall
              </span>
              <span className="rounded-md border py-1 text-[var(--ti-text-secondary)]" style={{ borderColor: "var(--ti-border-subtle)" }}>
                Differs
              </span>
            </div>
          </div>

          <div
            className="rounded-lg border p-2 space-y-1"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            <div className="flex items-center gap-1.5 font-extrabold">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#FF5416] text-[9px] font-black text-white">
                4
              </span>
              <span>④ Custom Pattern Box + Presets + Fresh/Sliding</span>
            </div>
            <p className="text-[var(--ti-text-secondary)] leading-snug">
              Tap buttons like <strong>+ O (Odd)</strong> / <strong>+ E (Even)</strong> or presets (<strong>OOOOO</strong>, <strong>LLL</strong>, <strong>DD</strong>). Clear the box for <strong>Instant</strong> mode (fires every 2.2s)!
            </p>
          </div>

          <div
            className="rounded-lg border p-2 space-y-1"
            style={{
              borderColor: "var(--ti-accent-primary)",
              backgroundColor: "var(--ti-accent-glow)",
            }}
          >
            <div className="flex items-center gap-1.5 font-extrabold">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#FF5416] text-[9px] font-black text-white">
                5
              </span>
              <ShieldCheck className="h-3 w-3 text-[var(--ti-profit)]" />
              <span>⑤ Smart Recovery + Pause / Stop / TP-SL</span>
            </div>
            <p className="text-[var(--ti-text-secondary)] leading-snug">
              Supports <strong>Martingale / Same Stake / Anti-Mart</strong> with $5k Step Cap, plus{" "}
              <strong>Pause / Resume</strong> anytime!
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * Annotated screenshot-style UI map of the Precision Classic workspace
 * showcasing the 9 pre-built Strategy Profile recipes and Bot Execution Console.
 */
function PrecisionClassicVisualDiagram() {
  const sampleProfiles = [
    { name: "1. Differs Shield", risk: "LOW", tag: "DIGITDIFF 4 · fixed", active: false },
    { name: "2. Even/Odd Flow", risk: "MED", tag: "DIGITEVEN · martingale", active: false },
    { name: "3. Over 2 Steady", risk: "LOW", tag: "DIGITOVER 2 · martingale", active: true },
    { name: "4. Under 7 Steady", risk: "LOW", tag: "DIGITUNDER 7 · martingale", active: false },
    { name: "5. Rise Trend Rider", risk: "MED", tag: "CALL · anti_mart (1.8×)", active: false },
    { name: "8. Match Sniper", risk: "HIGH", tag: "DIGITMATCH 7 · fixed", active: false },
  ];

  return (
    <div
      className="rounded-2xl border p-4 space-y-3"
      style={{
        borderColor: "var(--ti-border-strong)",
        backgroundColor: "var(--ti-bg-elevated)",
      }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <Target className="h-4 w-4 text-[#FF5416]" />
          <span className="text-xs font-extrabold text-[var(--ti-text-primary)]">
            Visual Map of the Precision Classic Screen (Annotated Preview)
          </span>
        </div>
        <span className="rounded-md bg-[#FF5416]/15 px-2 py-0.5 text-[10px] font-bold text-[#FF5416]">
          Match Numbers ①–⑤ to Your Screen
        </span>
      </div>

      <div className="grid grid-cols-1 gap-3 lg:grid-cols-12">
        {/* Left: 9 Pre-Built Strategy Recipes */}
        <div
          className="space-y-2.5 rounded-xl border p-3 lg:col-span-7 text-[10px]"
          style={{
            borderColor: "var(--ti-border-subtle)",
            backgroundColor: "var(--ti-bg-surface)",
          }}
        >
          <div className="flex items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 font-extrabold">
              <span className="inline-flex h-5 w-5 items-center justify-center rounded-full bg-[#FF5416] text-[10px] font-black text-white">
                1
              </span>
              <span>① 9 Ready-Made Strategy Profiles (Low / Medium / High)</span>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {sampleProfiles.map((p) => (
              <div
                key={p.name}
                className="rounded-lg border p-2 space-y-1"
                style={
                  p.active
                    ? {
                        borderColor: "#FF5416",
                        backgroundColor: "var(--ti-accent-glow)",
                      }
                    : {
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }
                }
              >
                <div className="flex items-center justify-between gap-1 font-extrabold">
                  <span className="truncate">{p.name}</span>
                  <span
                    className={`rounded px-1 text-[8px] font-bold ${
                      p.risk === "LOW"
                        ? "bg-[#22C55E]/15 text-[var(--ti-profit)]"
                        : p.risk === "HIGH"
                          ? "bg-[#EF4444]/15 text-[var(--ti-danger)]"
                          : "bg-[#F59E0B]/15 text-[#D97706]"
                    }`}
                  >
                    {p.risk}
                  </span>
                </div>
                <span className="block font-mono-num text-[8.5px] font-semibold text-[#FF5416] truncate">
                  {p.tag}
                </span>
              </div>
            ))}
          </div>

          <div
            className="rounded-lg border p-2 text-[10px] leading-snug text-[var(--ti-text-secondary)]"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            <div className="flex items-center gap-1.5 font-bold text-[var(--ti-text-primary)]">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#FF5416] text-[9px] font-black text-white">
                2
              </span>
              <span>② Instant Recipe Loader (Locks While Bot Runs):</span>
            </div>
            <p className="mt-0.5">
              Clicking any profile automatically fills Contract, Barrier, Recovery style, and Max Steps on the right! Cards lock safely while running.
            </p>
          </div>
        </div>

        {/* Right: Bot Execution & Risk Console */}
        <div
          className="space-y-2 rounded-xl border p-3 lg:col-span-5 text-[10px]"
          style={{
            borderColor: "var(--ti-border-subtle)",
            backgroundColor: "var(--ti-bg-surface)",
          }}
        >
          <div
            className="rounded-lg border p-2 space-y-1"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            <div className="flex items-center gap-1.5 font-extrabold">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#FF5416] text-[9px] font-black text-white">
                3
              </span>
              <span>③ Market, Strategy &amp; Target Digit (Editable!)</span>
            </div>
            <p className="text-[var(--ti-text-secondary)] leading-snug">
              Pick Market + Strategy, or freely edit <strong>Target Digit (0–9)</strong> &amp; Ticks (auto-enforces 1–10t for Digits).
            </p>
          </div>

          <div
            className="rounded-lg border p-2 space-y-1"
            style={{
              borderColor: "var(--ti-border-subtle)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            <div className="flex items-center gap-1.5 font-extrabold">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#FF5416] text-[9px] font-black text-white">
                4
              </span>
              <span>④ Stake, TP/SL ($10 Auto-Reset) &amp; Money Mgmt</span>
            </div>
            <p className="text-[var(--ti-text-secondary)] leading-snug">
              Choose <strong>Same Stake</strong>, <strong>Martingale</strong> (with Auto-Match &amp; $5k Step Cap), or <strong>Anti-Mart</strong> (keeps 1.8× trend multiplier!).
            </p>
          </div>

          <div
            className="rounded-lg border p-2 space-y-1"
            style={{
              borderColor: "var(--ti-accent-primary)",
              backgroundColor: "var(--ti-accent-glow)",
            }}
          >
            <div className="flex items-center gap-1.5 font-extrabold">
              <span className="inline-flex h-4 w-4 items-center justify-center rounded-full bg-[#FF5416] text-[9px] font-black text-white">
                5
              </span>
              <Play className="h-3 w-3 text-[#FF5416]" />
              <span>⑤ Run / Pause / Stop Bot</span>
            </div>
            <p className="text-[var(--ti-text-secondary)] leading-snug">
              Press <strong>Run Precision Classic Bot</strong>! Watch live progress toward Target Profit, and Pause or Stop anytime.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}








