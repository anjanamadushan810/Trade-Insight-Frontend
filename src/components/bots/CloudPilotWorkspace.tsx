"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Cloud, Server } from "lucide-react";
import { useAuthStore } from "@/stores/authStore";
import { IDLE_BOT_LIVE, useBotStore } from "@/stores/botStore";
import { useTickStore } from "@/stores/tickStore";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { BotAutoRunnerPanel } from "@/components/trading/BotAutoRunnerPanel";
import { SessionPnlHud } from "@/components/trading/SessionPnlHud";
import { TradeJournalPanel } from "@/components/trading/TradeJournalPanel";

export function CloudPilotWorkspace() {
  const user = useAuthStore((s) => s.user);
  const activeBalance = useAuthStore((s) => s.activeBalance);
  const live = useBotStore((s) => s.sessionsByBot["cloud-pilot"]) ?? IDLE_BOT_LIVE;
  const globalSymbol = useTickStore((s) => s.symbol);
  const [market, setMarket] = useState(globalSymbol || "1HZ100V");

  const isRunning = ["running", "analyzing", "open_trade"].includes(live.status);
  const isPaused = live.status === "paused";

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
                  <Cloud className="h-5 w-5 text-[#FF5416]" />
                  <h1 className="text-xl font-extrabold tracking-tight">Cloud Pilot</h1>
                  <span className="rounded-md bg-[#3B82F6]/15 px-2 py-0.5 text-[10px] font-bold text-[#3B82F6]">
                    SERVER-SIDE 24/7
                  </span>
                </div>
                <p className="text-xs text-[var(--ti-text-secondary)]">
                  Runs persistently on FastAPI so trading continues even after you close this browser tab.
                </p>
              </div>
            </div>

            <SessionPnlHud
              botSlug="cloud-pilot"
              botTitle="Cloud Pilot"
              sessionPnl={live.netPnl}
              balance={activeBalance}
              connected={Boolean(user)}
              isAutoRunning={isRunning}
            />
          </div>

          <div className="flex items-center gap-2.5 rounded-xl border border-[#3B82F6]/30 bg-[#3B82F6]/10 px-4 py-2.5 text-xs text-[#60A5FA]">
            <Server className="h-4 w-4 shrink-0" />
            <span>
              Cloud Pilot enforces atomic Take-Profit, Stop-Loss, Duration (Ticks/Seconds/Minutes), and Martingale Recovery Caps on the server.
            </span>
          </div>

          <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
            {/* Cloud Pilot Config */}
            <div
              className="space-y-4 rounded-2xl border p-6 lg:col-span-7"
              style={{
                backgroundColor: "var(--ti-bg-surface)",
                borderColor: "var(--ti-border-subtle)",
                boxShadow: "var(--ti-shadow-card)",
              }}
            >
              <BotAutoRunnerPanel
                botSlug="cloud-pilot"
                botTitle="Cloud Pilot"
                mode="cloud_pilot"
                market={market}
                onMarketChange={setMarket}
                showMarketPicker
                defaultContract="CALL"
                defaultDurationUnit="t"
                defaultDuration={5}
                onOpenConnectModal={openConnectModal}
              />
            </div>

            {/* Live Cloud Monitor */}
            <div
              className="flex flex-col justify-between rounded-2xl border p-6 lg:col-span-5"
              style={{
                backgroundColor: "var(--ti-bg-surface)",
                borderColor: "var(--ti-border-subtle)",
                boxShadow: "var(--ti-shadow-card)",
              }}
            >
              <div>
                <div className="flex items-center justify-between">
                  <h2 className="text-sm font-extrabold">Cloud Run Monitor</h2>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                      isPaused
                        ? "bg-[#F59E0B]/15 text-[#F59E0B]"
                        : isRunning
                        ? "bg-[#22C55E]/15 text-[var(--ti-profit)]"
                        : "bg-black/15 text-[var(--ti-text-secondary)]"
                    }`}
                  >
                    {live.status}
                  </span>
                </div>
                <p
                  className={`font-mono-num mt-6 text-4xl font-extrabold ${
                    live.netPnl > 0 ? "text-[var(--ti-profit)]" : live.netPnl < 0 ? "text-[var(--ti-danger)]" : ""
                  }`}
                >
                  {live.netPnl >= 0 ? "+" : ""}
                  {live.netPnl.toFixed(2)} USD
                </p>
                <p className="mt-1 text-xs text-[var(--ti-text-secondary)]">
                  Target: +${live.takeProfit.toFixed(2)} &bull; Stop Limit: -${live.stopLoss.toFixed(2)}
                </p>
              </div>

              <div
                className="mt-6 grid grid-cols-3 gap-2 border-t pt-4 text-center"
                style={{ borderColor: "var(--ti-border-subtle)" }}
              >
                <div>
                  <p className="text-[10px] uppercase text-[var(--ti-text-muted)]">Step</p>
                  <p className="font-mono-num mt-0.5 text-xs font-bold">#{live.step + 1}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-[var(--ti-text-muted)]">Trades</p>
                  <p className="font-mono-num mt-0.5 text-xs font-bold">{live.tradesCount}</p>
                </div>
                <div>
                  <p className="text-[10px] uppercase text-[var(--ti-text-muted)]">Wins</p>
                  <p className="font-mono-num mt-0.5 text-xs font-bold text-[var(--ti-profit)]">
                    {live.winsCount}
                  </p>
                </div>
              </div>
            </div>
          </div>

          <TradeJournalPanel botSlug="cloud-pilot" botTitle="Cloud Pilot" />
        </div>
      )}
    </WorkspaceShell>
  );
}
