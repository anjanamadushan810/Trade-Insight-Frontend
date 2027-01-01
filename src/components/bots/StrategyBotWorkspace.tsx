"use client";

import { useState } from "react";
import Link from "next/link";
import { ArrowLeft, Crosshair, ShieldCheck, Target } from "lucide-react";
import { publicMarketSocket } from "@/services/publicMarketSocket";
import { type ContractKind } from "@/services/botApi";
import { useAuthStore } from "@/stores/authStore";
import { IDLE_BOT_LIVE, useBotStore } from "@/stores/botStore";
import { useTickStore } from "@/stores/tickStore";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { PatternVaultWorkspace } from "@/components/bots/PatternVaultWorkspace";
import { BotAutoRunnerPanel, type RecoveryStrategy } from "@/components/trading/BotAutoRunnerPanel";
import { HelpTipButton } from "@/components/trading/BotHelpModal";
import { BOT_HELP_TOPICS } from "@/components/trading/botHelpTopics";
import { SessionPnlHud } from "@/components/trading/SessionPnlHud";
import { TradeJournalPanel } from "@/components/trading/TradeJournalPanel";

type BotMode = "strategy-vault" | "precision-strike" | "precision-classic";

interface StrategyPreset {
  id: string;
  name: string;
  risk: "low" | "medium" | "high";
  contract: ContractKind;
  barrier?: string;
  strategy: RecoveryStrategy;
  multiplier: number;
  maxSteps: number;
  duration: number;
  summary: string;
}

const VAULT_STRATEGIES: StrategyPreset[] = [
  { id: "diff-shield", name: "1. Differs Shield", risk: "low", contract: "DIGITDIFF", barrier: "4", strategy: "fixed", multiplier: 1.5, maxSteps: 2, duration: 1, summary: "High win-rate Digit Differs without aggressive martingale." },
  { id: "even-odd-flow", name: "2. Even/Odd Flow", risk: "medium", contract: "DIGITEVEN", strategy: "martingale", multiplier: 2.1, maxSteps: 5, duration: 1, summary: "Balanced parity runner with step-capped recovery." },
  { id: "over2-safe", name: "3. Over 2 Steady", risk: "low", contract: "DIGITOVER", barrier: "2", strategy: "martingale", multiplier: 2.4, maxSteps: 4, duration: 1, summary: "70% base probability Over 2 setup." },
  { id: "under7-safe", name: "4. Under 7 Steady", risk: "low", contract: "DIGITUNDER", barrier: "7", strategy: "martingale", multiplier: 2.4, maxSteps: 4, duration: 1, summary: "70% base probability Under 7 setup." },
  { id: "rise-trend", name: "5. Rise Trend Rider", risk: "medium", contract: "CALL", strategy: "anti_martingale", multiplier: 1.8, maxSteps: 4, duration: 5, summary: "Compounds winning streaks on 5-tick Rise contracts." },
  { id: "fall-trend", name: "6. Fall Trend Rider", risk: "medium", contract: "PUT", strategy: "anti_martingale", multiplier: 1.8, maxSteps: 4, duration: 5, summary: "Compounds winning streaks on 5-tick Fall contracts." },
  { id: "over4-balanced", name: "7. Over 4 Balanced", risk: "medium", contract: "DIGITOVER", barrier: "4", strategy: "martingale", multiplier: 2.1, maxSteps: 5, duration: 1, summary: "50/50 payout profile with standard martingale." },
  { id: "match-sniper", name: "8. Match Sniper", risk: "high", contract: "DIGITMATCH", barrier: "7", strategy: "fixed", multiplier: 1.2, maxSteps: 6, duration: 1, summary: "High-payout (~9.8x) targeted digit match hunting." },
  { id: "odd-scalper", name: "9. Odd Scalper Pro", risk: "high", contract: "DIGITODD", strategy: "martingale", multiplier: 2.2, maxSteps: 6, duration: 1, summary: "Rapid 1-tick Odd execution with 6-step cap." },
];

const MODE_INFO: Record<
  BotMode,
  { title: string; badge: string; subtitle: string; icon: React.ComponentType<{ className?: string }> }
> = {
  "strategy-vault": {
    title: "Strategy Vault",
    badge: "9 BUILT-IN MODES",
    subtitle: "Pick from 9 curated digit and price-action strategies inside one unified runner.",
    icon: ShieldCheck,
  },
  "precision-strike": {
    title: "Precision Strike",
    badge: "PRO SNIPER",
    subtitle: "High-precision automated digit bot with configurable martingale cap and TP/SL.",
    icon: Crosshair,
  },
  "precision-classic": {
    title: "Precision Classic",
    badge: "CLASSIC",
    subtitle: "Streamlined classic digit recovery bot engineered for steady session targets.",
    icon: Target,
  },
};

export function StrategyBotWorkspace({ mode }: { mode: BotMode }) {
  if (mode === "strategy-vault") {
    return <PatternVaultWorkspace />;
  }

  return <PrecisionStrategyInner mode={mode} />;
}

function PrecisionStrategyInner({ mode }: { mode: Exclude<BotMode, "strategy-vault"> }) {
  const info = MODE_INFO[mode];
  const Icon = info.icon;
  const user = useAuthStore((s) => s.user);
  const activeBalance = useAuthStore((s) => s.activeBalance);
  const live = useBotStore((s) => s.sessionsByBot[mode]) ?? IDLE_BOT_LIVE;
  const globalSymbol = useTickStore((s) => s.symbol);

  const initialPreset =
    mode === "precision-strike"
      ? VAULT_STRATEGIES[7]
      : mode === "precision-classic"
      ? VAULT_STRATEGIES[2]
      : VAULT_STRATEGIES[0];

  const [selectedPreset, setSelectedPreset] = useState<StrategyPreset>(initialPreset);
  const [market, setMarket] = useState(globalSymbol || "1HZ100V");
  const [barrier, setBarrier] = useState<number>(
    initialPreset.barrier !== undefined ? Number(initialPreset.barrier) : 4
  );
  const isActive = ["running", "analyzing", "open_trade", "paused"].includes(live.status);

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
                  <Icon className="h-5 w-5 text-[#FF5416]" />
                  <h1 className="text-xl font-extrabold tracking-tight">{info.title}</h1>
                  <span className="rounded-md bg-[#FF5416]/15 px-2 py-0.5 text-[10px] font-bold text-[#FF5416]">
                    {info.badge}
                  </span>
                  <HelpTipButton topic={BOT_HELP_TOPICS.precisionClassic} label="How it works" />
                </div>
                <p className="text-xs text-[var(--ti-text-secondary)]">{info.subtitle}</p>
              </div>
            </div>

            <SessionPnlHud
              botSlug={mode}
              botTitle={info.title}
              sessionPnl={live.netPnl}
              balance={activeBalance}
              connected={Boolean(user)}
              isAutoRunning={["running", "analyzing", "open_trade"].includes(live.status)}
            />
          </div>

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            {/* Strategy Presets Grid */}
            <div className="space-y-3 xl:col-span-7">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-extrabold">Strategy Profiles</h2>
                {isActive && (
                  <span
                    className="rounded-md px-2 py-0.5 text-[10px] font-bold uppercase"
                    style={{
                      backgroundColor: "var(--ti-warning-soft)",
                      color: "var(--ti-warning)",
                    }}
                  >
                    Locked While Running
                  </span>
                )}
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                {VAULT_STRATEGIES.map((p) => {
                  const active = selectedPreset.id === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      disabled={isActive}
                      onClick={() => {
                        setSelectedPreset(p);
                        setBarrier(p.barrier !== undefined ? Number(p.barrier) : 4);
                      }}
                      className={`flex flex-col justify-between gap-2 rounded-2xl border p-3.5 text-left transition disabled:cursor-not-allowed disabled:opacity-60 ${
                        active
                          ? "border-[#FF5416] bg-[#FF5416]/10"
                          : "hover:border-[#FF5416]/40"
                      }`}
                      style={
                        active
                          ? undefined
                          : { borderColor: "var(--ti-border-subtle)", backgroundColor: "var(--ti-bg-surface)" }
                      }
                    >
                      <div className="flex items-start justify-between gap-2">
                        <span className="text-xs font-extrabold">{p.name}</span>
                        <span
                          className={`rounded px-1.5 py-0.5 text-[9px] font-bold uppercase ${
                            p.risk === "low"
                              ? "bg-[#22C55E]/15 text-[var(--ti-profit)]"
                              : p.risk === "high"
                              ? "bg-[#EF4444]/15 text-[var(--ti-danger)]"
                              : "bg-[#F59E0B]/15 text-[#D97706]"
                          }`}
                        >
                          {p.risk}
                        </span>
                      </div>
                      <p className="text-[11px] leading-snug text-[var(--ti-text-secondary)]">
                        {p.summary}
                      </p>
                      <span className="font-mono-num text-[10px] font-semibold text-[#FF5416]">
                        {p.contract} {p.barrier ?? ""} &bull; {p.strategy}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Unified Runner Controls */}
            <div
              className="space-y-4 rounded-2xl border p-5 xl:col-span-5"
              style={{
                backgroundColor: "var(--ti-bg-surface)",
                borderColor: "var(--ti-border-subtle)",
                boxShadow: "var(--ti-shadow-card)",
              }}
            >
              <h2 className="text-sm font-extrabold">Bot Execution &amp; Risk Console</h2>
              <BotAutoRunnerPanel
                key={`${mode}-${selectedPreset.id}`}
                botSlug={mode}
                botTitle={info.title}
                market={market}
                onMarketChange={(nextMkt) => {
                  setMarket(nextMkt);
                  publicMarketSocket.changeSymbol(nextMkt);
                }}
                showMarketPicker
                defaultContract={selectedPreset.contract}
                defaultStrategy={selectedPreset.strategy}
                defaultDuration={selectedPreset.duration}
                defaultMultiplier={selectedPreset.multiplier}
                defaultMaxSteps={selectedPreset.maxSteps}
                barrier={barrier}
                onBarrierChange={setBarrier}
                onOpenConnectModal={openConnectModal}
              />
            </div>
          </div>

          <TradeJournalPanel botSlug={mode} botTitle={info.title} />
        </div>
      )}
    </WorkspaceShell>
  );
}
