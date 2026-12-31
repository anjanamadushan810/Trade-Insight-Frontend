"use client";

import { Bot, Flame, MousePointerClick, Radar, ShieldCheck, Zap } from "lucide-react";

export type HelpVisualKey = "digit-pulse";

export function BotHelpDiagram({ visualKey }: { visualKey: HelpVisualKey }) {
  if (visualKey === "digit-pulse") {
    return <DigitPulseVisualDiagram />;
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
