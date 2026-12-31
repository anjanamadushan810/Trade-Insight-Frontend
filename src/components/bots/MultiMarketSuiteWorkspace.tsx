"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  CheckSquare,
  Grid3X3,
  History,
  Keyboard,
  Layers,
  Loader2,
  Minus,
  Play,
  Plus,
  RefreshCw,
  Square,
  Zap,
} from "lucide-react";
import { executeBatchTrades, type ContractKind } from "@/services/botApi";
import { publicMarketSocket } from "@/services/publicMarketSocket";
import {
  computeMaxFeasibleSteps,
  computeNextCumulativeRecoveryStake,
  getContractProfitFactor,
  MAX_DERIV_STAKE,
  MAX_RECOVERY_STEPS_UI,
} from "@/lib/recoveryMath";
import { useAuthStore } from "@/stores/authStore";
import { useConsoleStore } from "@/stores/consoleStore";
import { SUPPORTED_MARKETS, useTickStore } from "@/stores/tickStore";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { MatrixGridWorkspace } from "@/components/bots/MatrixGridWorkspace";
import { HelpTipButton } from "@/components/trading/BotHelpModal";
import { BOT_HELP_TOPICS } from "@/components/trading/botHelpTopics";
import { SessionPnlHud } from "@/components/trading/SessionPnlHud";
import { TradeJournalPanel } from "@/components/trading/TradeJournalPanel";

type SuiteMode = "multi-strike" | "matrix-grid" | "digit-pad";
type DigitContractType = "DIGITOVER" | "DIGITUNDER" | "DIGITDIFF" | "DIGITMATCH";
type RunMode = "manual" | "auto";

interface MarketCycleTrack {
  wins: number;
  losses: number;
  recoveryStep: number;
  cumLoss: number;
  wonInCycle: boolean;
  nextStake: number;
}

interface BasketHistoryRow {
  index: number;
  id: number;
  time: string;
  contractLabel: string;
  wins: number;
  total: number;
  staked: number;
  netProfit: number;
}

const MODE_META: Record<
  SuiteMode,
  {
    title: string;
    badge: string;
    subtitle: string;
    defaultContract: DigitContractType;
    icon: React.ComponentType<{ className?: string }>;
  }
> = {
  "multi-strike": {
    title: "Multi-Market Strike",
    badge: "MANUAL + AUTO RUN",
    subtitle:
      "Execute synchronized 1-tick digit baskets across 10 markets manually or with Auto Run & Recovery.",
    defaultContract: "DIGITOVER",
    icon: Layers,
  },
  "matrix-grid": {
    title: "Matrix Grid",
    badge: "HEATMAP + EXECUTION",
    subtitle:
      "Monitor live 0–9 digit prints across 10 markets and execute Matches/Differs in parallel.",
    defaultContract: "DIGITDIFF",
    icon: Grid3X3,
  },
  "digit-pad": {
    title: "Quick Digit Pad",
    badge: "RAPID SNIPER",
    subtitle: "Tap any digit (0–9) to immediately fire across all armed synthetic markets.",
    defaultContract: "DIGITDIFF",
    icon: Keyboard,
  },
};

function getDigitPayoutFactor(contractType: DigitContractType, barrier: number): number {
  return getContractProfitFactor(contractType as ContractKind, barrier);
}

function formatContractShort(contractType: DigitContractType, barrier: number): string {
  switch (contractType) {
    case "DIGITOVER":
      return `Over ${barrier}`;
    case "DIGITUNDER":
      return `Under ${barrier}`;
    case "DIGITDIFF":
      return `Differs ${barrier}`;
    case "DIGITMATCH":
      return `Matches ${barrier}`;
  }
}

export function MultiMarketSuiteWorkspace({ mode }: { mode: SuiteMode }) {
  if (mode === "matrix-grid") {
    return <MatrixGridWorkspace />;
  }

  return <MultiMarketStrikeInner mode={mode} />;
}

function MultiMarketStrikeInner({ mode }: { mode: Exclude<SuiteMode, "matrix-grid"> }) {
  const isMultiStrike = mode === "multi-strike";
  const meta = MODE_META[mode];
  const Icon = meta.icon;

  const marketSnapshots = useTickStore((s) => s.marketSnapshots);
  const wsStatus = useTickStore((s) => s.wsStatus);
  const user = useAuthStore((s) => s.user);
  const activeBalance = useAuthStore((s) => s.activeBalance);
  const addConsoleEntry = useConsoleStore((s) => s.addEntry);

  const [selectedMarkets, setSelectedMarkets] = useState<string[]>(() =>
    isMultiStrike
      ? SUPPORTED_MARKETS.map((m) => m.symbol)
      : SUPPORTED_MARKETS.slice(0, 6).map((m) => m.symbol)
  );
  const [contractType, setContractType] = useState<DigitContractType>(meta.defaultContract);
  const [barrier, setBarrier] = useState<number>(isMultiStrike ? 3 : 4);
  const [stakePerMarket, setStakePerMarket] = useState<string>("1");
  const [confirmReal, setConfirmReal] = useState(false);

  // Multi-Market Strike Manual / Auto Run + Cycle Recovery state
  const [runMode, setRunMode] = useState<RunMode>("manual");
  const [autoRunning, setAutoRunning] = useState(false);
  const [autoIntervalSec, setAutoIntervalSec] = useState<3 | 5 | 8>(5);
  const [cycleRecovery, setCycleRecovery] = useState(isMultiStrike);
  const [maxRecoverySteps, setMaxRecoverySteps] = useState<string>("5");
  const [riskGuardEnabled, setRiskGuardEnabled] = useState(true);
  const [targetProfit, setTargetProfit] = useState<string>("25");
  const [stopLoss, setStopLoss] = useState<string>("40");

  // Live session & cycle state
  const [marketTracks, setMarketTracks] = useState<Record<string, MarketCycleTrack>>({});
  const [cyclePnl, setCyclePnl] = useState(0);
  const [cycleBaskets, setCycleBaskets] = useState(0);
  const [sessionPnl, setSessionPnl] = useState(0);
  const [autoRunPnl, setAutoRunPnl] = useState(0);
  const [basketHistory, setBasketHistory] = useState<BasketHistoryRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState<{ text: string; tone: "neutral" | "profit" | "danger" } | null>(null);

  const fireBasketRef = useRef<(() => Promise<void>) | null>(null);
  const connectModalRef = useRef<(() => void) | null>(null);
  const autoRunningRef = useRef(false);
  const inFlightRef = useRef(false);
  const wasAutoRunningRef = useRef(false);
  const basketSeqRef = useRef(0);

  useEffect(() => {
    autoRunningRef.current = autoRunning;
    if (wasAutoRunningRef.current && !autoRunning) {
      setTargetProfit("25");
      setStopLoss("40");
    }
    wasAutoRunningRef.current = autoRunning;
  }, [autoRunning]);

  useEffect(() => {
    publicMarketSocket.subscribeMultiMarkets(SUPPORTED_MARKETS.map((m) => m.symbol));
  }, []);

  const isReal = user?.active_account?.account_type === "real";
  const baseStake = Math.max(0.35, Number(stakePerMarket) || 1);
  const payoutFactor = useMemo(
    () => getDigitPayoutFactor(contractType, barrier),
    [contractType, barrier]
  );
  const stepCapInfo = useMemo(
    () =>
      computeMaxFeasibleSteps(
        baseStake,
        1 + 1 / Math.max(0.01, payoutFactor),
        payoutFactor,
        true,
        MAX_DERIV_STAKE
      ),
    [baseStake, payoutFactor]
  );
  const parsedMaxSteps = Math.max(
    1,
    Math.min(
      MAX_RECOVERY_STEPS_UI,
      stepCapInfo.maxFeasibleSteps || 1,
      Math.round(Number(maxRecoverySteps) || 5)
    )
  );
  const contractLabel = formatContractShort(contractType, barrier);

  // Active targets for the next round
  const activeRoundMarkets = useMemo(() => {
    if (!isMultiStrike || !cycleRecovery) return selectedMarkets;
    return selectedMarkets.filter((m) => !marketTracks[m]?.wonInCycle);
  }, [isMultiStrike, cycleRecovery, selectedMarkets, marketTracks]);

  const cycleWonCount = useMemo(
    () => selectedMarkets.filter((m) => marketTracks[m]?.wonInCycle).length,
    [selectedMarkets, marketTracks]
  );

  const isCycleDone =
    isMultiStrike &&
    cycleRecovery &&
    selectedMarkets.length > 0 &&
    cycleBaskets > 0 &&
    activeRoundMarkets.length === 0;

  const basketCost = useMemo(() => {
    const sum = activeRoundMarkets.reduce((acc, mkt) => {
      const tr = marketTracks[mkt];
      const legStake =
        isMultiStrike && cycleRecovery && tr && !tr.wonInCycle && tr.cumLoss > 0
          ? tr.nextStake
          : baseStake;
      return acc + legStake;
    }, 0);
    return Math.round(sum * 100) / 100;
  }, [activeRoundMarkets, isMultiStrike, cycleRecovery, marketTracks, baseStake]);

  const eachWinPays = Math.round(baseStake * payoutFactor * 100) / 100;

  function stepStake(delta: number) {
    if (autoRunning) return;
    const cur = Number(stakePerMarket) || 1;
    const next = Math.max(0.35, Math.round((cur + delta) * 100) / 100);
    setStakePerMarket(Number.isInteger(next) ? String(next) : next.toFixed(2));
    if (cycleBaskets > 0) resetCycle();
  }

  function handleContractChange(nextContract: DigitContractType) {
    if (autoRunning) return;
    setContractType(nextContract);
    if (nextContract === "DIGITOVER" && barrier > 8) setBarrier(8);
    if (nextContract === "DIGITUNDER" && barrier < 1) setBarrier(1);
    if (cycleBaskets > 0) resetCycle();
  }

  function resetCycle() {
    setMarketTracks({});
    setCyclePnl(0);
    setCycleBaskets(0);
    setStatusMsg(null);
  }

  function toggleMarket(sym: string) {
    setSelectedMarkets((prev) =>
      prev.includes(sym) ? prev.filter((s) => s !== sym) : [...prev, sym]
    );
  }

  function isBarrierDisabled(digit: number): boolean {
    if (contractType === "DIGITOVER") return digit === 9;
    if (contractType === "DIGITUNDER") return digit === 0;
    return false;
  }

  async function fireBasket(
    overrideDigit: number | null,
    openConnectModal?: () => void,
    options?: { forceFreshCycle?: boolean; autoRunPnlOverride?: number }
  ) {
    if (busy || inFlightRef.current) return;
    setStatusMsg(null);

    if (!user) {
      setAutoRunning(false);
      openConnectModal?.();
      return;
    }

    if (selectedMarkets.length === 0) {
      setAutoRunning(false);
      setStatusMsg({ text: "Select at least 1 market first.", tone: "danger" });
      return;
    }

    const forceFreshCycle = Boolean(options?.forceFreshCycle);
    const activeTracksSnapshot = forceFreshCycle ? {} : marketTracks;

    if (!forceFreshCycle && isCycleDone) {
      if (autoRunningRef.current) {
        setMarketTracks({});
        setCyclePnl(0);
        setCycleBaskets(0);
      } else {
        resetCycle();
        return;
      }
    }

    const stakeVal = Number(stakePerMarket);
    if (Number.isNaN(stakeVal) || stakeVal < 0.35) {
      setAutoRunning(false);
      setStatusMsg({ text: "Stake per market must be at least $0.35.", tone: "danger" });
      return;
    }

    const activeDigit = overrideDigit ?? barrier;
    if (contractType === "DIGITOVER" && activeDigit >= 9) {
      setAutoRunning(false);
      setStatusMsg({ text: "Over 9 is invalid (select Target Digit 0–8).", tone: "danger" });
      return;
    }
    if (contractType === "DIGITUNDER" && activeDigit <= 0) {
      setAutoRunning(false);
      setStatusMsg({ text: "Under 0 is invalid (select Target Digit 1–9).", tone: "danger" });
      return;
    }

    if (isReal && !confirmReal) {
      setAutoRunning(false);
      setStatusMsg({ text: "Confirm real-account execution checkbox first.", tone: "danger" });
      return;
    }

    const activePayout = getDigitPayoutFactor(contractType, activeDigit);
    const activeLabel = formatContractShort(contractType, activeDigit);
    const roundTargets = forceFreshCycle
      ? [...selectedMarkets]
      : isMultiStrike && cycleRecovery
        ? selectedMarkets.filter((m) => !activeTracksSnapshot[m]?.wonInCycle)
        : [...selectedMarkets];
    if (roundTargets.length === 0) return;

    const legsPayload = roundTargets.map((mkt) => {
      const tr = activeTracksSnapshot[mkt];
      const legStake =
        isMultiStrike && cycleRecovery && tr && !tr.wonInCycle && tr.cumLoss > 0
          ? Math.min(MAX_DERIV_STAKE, Math.max(0.35, tr.nextStake))
          : stakeVal;
      return {
        market: mkt,
        contract_type: contractType as ContractKind,
        stake: legStake,
        duration: 1,
        duration_unit: "t" as const,
        barrier: String(activeDigit),
        confirm_real: isReal ? confirmReal : false,
        bot_slug: mode,
      };
    });

    const roundStaked =
      Math.round(legsPayload.reduce((acc, l) => acc + l.stake, 0) * 100) / 100;

    inFlightRef.current = true;
    setBusy(true);
    try {
      const res = await executeBatchTrades(
        legsPayload,
        isReal ? confirmReal : false,
        mode
      );

      let nextTracks: Record<string, MarketCycleTrack> = { ...activeTracksSnapshot };
      let stepCapHitMarkets = 0;

      res.trades.forEach((tr, idx) => {
        const mkt = tr.market || roundTargets[idx];
        const legStake = legsPayload[idx]?.stake ?? stakeVal;
        const prev = nextTracks[mkt] ?? {
          wins: 0,
          losses: 0,
          recoveryStep: 0,
          cumLoss: 0,
          wonInCycle: false,
          nextStake: stakeVal,
        };
        const won = tr.status === "won";

        if (won) {
          nextTracks[mkt] = {
            wins: prev.wins + 1,
            losses: prev.losses,
            recoveryStep: 0,
            cumLoss: 0,
            wonInCycle: isMultiStrike && cycleRecovery,
            nextStake: stakeVal,
          };
        } else {
          const nextRecoveryStep = prev.recoveryStep + 1;
          const nextCumLoss = Math.round((prev.cumLoss + legStake) * 100) / 100;
          const exceededMaxSteps = isMultiStrike && cycleRecovery && nextRecoveryStep > parsedMaxSteps;
          if (exceededMaxSteps) {
            stepCapHitMarkets += 1;
          }
          const exactRecovery = computeNextCumulativeRecoveryStake(
            stakeVal,
            nextCumLoss,
            activePayout,
            MAX_DERIV_STAKE
          );
          nextTracks[mkt] = {
            wins: prev.wins,
            losses: prev.losses + 1,
            recoveryStep: exceededMaxSteps ? 0 : nextRecoveryStep,
            cumLoss: exceededMaxSteps ? 0 : nextCumLoss,
            wonInCycle: false,
            nextStake:
              isMultiStrike && cycleRecovery && !exceededMaxSteps
                ? exactRecovery
                : stakeVal,
          };
        }
      });

      const baseCyclePnl = forceFreshCycle ? 0 : cyclePnl;
      const baseCycleBaskets = forceFreshCycle ? 0 : cycleBaskets;
      let nextCyclePnl = Math.round((baseCyclePnl + res.total_profit) * 100) / 100;
      let nextCycleBaskets = baseCycleBaskets + 1;
      const nextSessionPnl = Math.round((sessionPnl + res.total_profit) * 100) / 100;
      const priorAutoPnl = options?.autoRunPnlOverride ?? autoRunPnl;
      const nextAutoRunPnl = autoRunningRef.current
        ? Math.round((priorAutoPnl + res.total_profit) * 100) / 100
        : priorAutoPnl;

      basketSeqRef.current += 1;
      const nextRow: BasketHistoryRow = {
        index: basketSeqRef.current,
        id: basketSeqRef.current,
        time: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
        contractLabel: activeLabel,
        wins: res.wins,
        total: res.total,
        staked: roundStaked,
        netProfit: res.total_profit,
      };
      setBasketHistory((prev) => [nextRow, ...prev].slice(0, 20));
      setSessionPnl(nextSessionPnl);
      if (autoRunningRef.current) {
        setAutoRunPnl(nextAutoRunPnl);
      }

      let stopReason: string | null = null;
      let cycleCompletedMsg: string | null = null;
      if (isMultiStrike && cycleRecovery) {
        const remainingLost = selectedMarkets.filter((m) => !nextTracks[m]?.wonInCycle);
        if (remainingLost.length === 0) {
          if (autoRunningRef.current) {
            // In Auto Run, complete this cycle and reset cleanly for the next continuous cycle!
            cycleCompletedMsg = `Cycle won (${nextCyclePnl >= 0 ? "+" : ""}$${nextCyclePnl.toFixed(
              2
            )}) — starting fresh cycle.`;
            nextTracks = {};
            nextCyclePnl = 0;
            nextCycleBaskets = 0;
          } else {
            setAutoRunning(false);
            stopReason = `Cycle completed — all ${selectedMarkets.length} markets won (${
              nextCyclePnl >= 0 ? "+" : ""
            }$${nextCyclePnl.toFixed(2)}).`;
          }
        }
      }

      setMarketTracks(nextTracks);
      setCyclePnl(nextCyclePnl);
      setCycleBaskets(nextCycleBaskets);

      if (autoRunningRef.current && riskGuardEnabled) {
        const tpVal = Math.max(0.5, Number(targetProfit) || 25);
        const slVal = Math.max(0.5, Number(stopLoss) || 40);
        if (nextAutoRunPnl >= tpVal) {
          setAutoRunning(false);
          stopReason = `Auto Run stopped: Target Profit (+$${tpVal.toFixed(2)}) reached at +$${nextAutoRunPnl.toFixed(2)}.`;
        } else if (nextAutoRunPnl <= -slVal) {
          setAutoRunning(false);
          stopReason = `Auto Run stopped: Stop Loss (-$${slVal.toFixed(2)}) triggered at $${nextAutoRunPnl.toFixed(2)}.`;
        }
      }

      addConsoleEntry({
        level: res.total_profit >= 0 ? "success" : "warn",
        category: "trades",
        message: `${meta.title} (${activeLabel}): ${res.wins}/${res.total} won · Staked $${roundStaked.toFixed(
          2
        )} · Net ${res.total_profit >= 0 ? "+" : ""}$${res.total_profit.toFixed(2)}${
          stepCapHitMarkets > 0
            ? ` · ${stepCapHitMarkets} market(s) hit Max Steps (${parsedMaxSteps}), reset to $${stakeVal.toFixed(2)}`
            : ""
        }`,
      });

      setStatusMsg({
        text:
          stopReason ??
          cycleCompletedMsg ??
          `Basket #${nextRow.index} (${activeLabel}): ${res.wins}/${res.total} won · Net ${
            res.total_profit >= 0 ? "+" : ""
          }$${res.total_profit.toFixed(2)}`,
        tone: res.total_profit >= 0 ? "profit" : "danger",
      });
    } catch (err) {
      setAutoRunning(false);
      setStatusMsg({
        text: err instanceof Error ? err.message : "Batch execution failed",
        tone: "danger",
      });
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  }

  fireBasketRef.current = () => fireBasket(null, connectModalRef.current ?? undefined);

  useEffect(() => {
    if (!autoRunning) return;
    const timer = setInterval(() => {
      void fireBasketRef.current?.();
    }, autoIntervalSec * 1000);
    return () => clearInterval(timer);
  }, [autoRunning, autoIntervalSec]);

  const historyWinRate = useMemo(() => {
    if (basketHistory.length === 0) return 0;
    const totalLegs = basketHistory.reduce((a, r) => a + r.total, 0);
    const totalWins = basketHistory.reduce((a, r) => a + r.wins, 0);
    return totalLegs > 0 ? Math.round((totalWins / totalLegs) * 100) : 0;
  }, [basketHistory]);

  const lastBasket = basketHistory[0] ?? null;

  return (
    <WorkspaceShell>
      {({ openConnectModal }) => {
        connectModalRef.current = openConnectModal;
        return (
          <div className="space-y-5">
            {/* Header + Session KPIs */}
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <div className="flex items-center gap-3">
                <Link
                  href="/"
                  className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition hover:border-[var(--ti-accent-primary)]"
                  style={{
                    borderColor: "var(--ti-border-subtle)",
                    backgroundColor: "var(--ti-bg-surface)",
                  }}
                  aria-label="Back to dashboard"
                >
                  <ArrowLeft className="h-4 w-4" />
                </Link>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Icon className="h-5 w-5 text-[var(--ti-accent-primary)]" />
                    <h1 className="text-xl font-extrabold tracking-tight">{meta.title}</h1>
                    <HelpTipButton topic={BOT_HELP_TOPICS.multiStrike} label="How it works" />
                    <span
                      className="rounded-md border px-2 py-0.5 text-[10px] font-bold"
                      style={{
                        borderColor: "var(--ti-border-strong)",
                        backgroundColor: "var(--ti-bg-elevated)",
                        color: "var(--ti-accent-primary)",
                      }}
                    >
                      {meta.badge}
                    </span>
                    <span
                      className="inline-flex items-center gap-1 rounded-md border px-2 py-0.5 font-mono-num text-[10px] font-bold"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-elevated)",
                        color:
                          wsStatus === "live"
                            ? "var(--ti-profit)"
                            : wsStatus === "offline"
                              ? "var(--ti-danger)"
                              : "var(--ti-warning)",
                      }}
                    >
                      <span
                        className="h-1.5 w-1.5 rounded-full"
                        style={{
                          backgroundColor:
                            wsStatus === "live"
                              ? "var(--ti-profit)"
                              : wsStatus === "offline"
                                ? "var(--ti-danger)"
                                : "var(--ti-warning)",
                        }}
                      />
                      {wsStatus === "live" ? "Live Feed" : wsStatus}
                    </span>
                  </div>
                  <p className="text-xs text-[var(--ti-text-secondary)]">{meta.subtitle}</p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <SessionPnlHud
                  botSlug={mode}
                  botTitle={meta.title}
                  sessionPnl={sessionPnl}
                  balance={activeBalance}
                  connected={Boolean(user)}
                  isAutoRunning={isMultiStrike && autoRunning}
                />

                {isMultiStrike && autoRunning && (
                  <button
                    type="button"
                    onClick={() => setAutoRunning(false)}
                    className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-2 text-xs font-extrabold cursor-pointer"
                    style={{
                      borderColor: "var(--ti-danger)",
                      backgroundColor: "var(--ti-danger-soft)",
                      color: "var(--ti-danger)",
                    }}
                  >
                    <Square className="h-3 w-3 fill-current" />
                    <span>Stop Auto Run ({autoIntervalSec}s)</span>
                  </button>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
              {/* Left Column: 10 Market Cards + Basket History */}
              <div className="space-y-4 xl:col-span-8">
                <div
                  className="rounded-2xl border p-4 space-y-3"
                  style={{
                    backgroundColor: "var(--ti-bg-surface)",
                    borderColor: "var(--ti-border-subtle)",
                    boxShadow: "var(--ti-shadow-card)",
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--ti-text-secondary)]">
                        Markets
                      </span>
                      <span
                        className="rounded-md border px-2 py-0.5 font-mono-num text-[11px] font-bold"
                        style={{
                          borderColor: "var(--ti-border-subtle)",
                          backgroundColor: "var(--ti-bg-elevated)",
                        }}
                      >
                        {selectedMarkets.length}/10
                      </span>
                      {isMultiStrike && cycleRecovery && cycleBaskets > 0 && (
                        <span
                          className="rounded-md px-2 py-0.5 font-mono-num text-[10.5px] font-bold"
                          style={{
                            backgroundColor: isCycleDone
                              ? "var(--ti-profit-soft)"
                              : "var(--ti-accent-glow)",
                            color: isCycleDone
                              ? "var(--ti-profit)"
                              : "var(--ti-accent-primary)",
                          }}
                        >
                          {cycleWonCount}/{selectedMarkets.length} Won
                        </span>
                      )}
                    </div>

                    <div className="flex items-center gap-1.5 text-xs">
                      <button
                        type="button"
                        disabled={autoRunning}
                        onClick={() => setSelectedMarkets(SUPPORTED_MARKETS.map((m) => m.symbol))}
                        className="rounded-lg border px-2.5 py-1 text-[11px] font-bold transition hover:border-[var(--ti-border-strong)] disabled:opacity-45 cursor-pointer"
                        style={{
                          borderColor: "var(--ti-border-subtle)",
                          backgroundColor: "var(--ti-bg-elevated)",
                        }}
                      >
                        All 10
                      </button>
                      <button
                        type="button"
                        disabled={autoRunning}
                        onClick={() => setSelectedMarkets([])}
                        className="rounded-lg border px-2.5 py-1 text-[11px] font-bold transition hover:border-[var(--ti-danger)] disabled:opacity-45 cursor-pointer"
                        style={{
                          borderColor: "var(--ti-border-subtle)",
                          backgroundColor: "var(--ti-bg-elevated)",
                        }}
                      >
                        Clear
                      </button>
                    </div>
                  </div>

                  {/* 5x2 / 2x5 Clean Market Grid */}
                  <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
                    {SUPPORTED_MARKETS.map((mkt) => {
                      const armed = selectedMarkets.includes(mkt.symbol);
                      const snap = marketSnapshots[mkt.symbol];
                      const recent = snap?.digits.slice(-5) ?? [];
                      const track = marketTracks[mkt.symbol];
                      const wonPaused = Boolean(
                        isMultiStrike && armed && cycleRecovery && track?.wonInCycle
                      );
                      const needsRecovery = Boolean(
                        isMultiStrike &&
                          armed &&
                          cycleRecovery &&
                          track &&
                          !track.wonInCycle &&
                          track.cumLoss > 0
                      );
                      const cardStake = needsRecovery && track ? track.nextStake : baseStake;
                      const recoveryMult =
                        baseStake > 0 ? Math.round((cardStake / baseStake) * 10) / 10 : 1;

                      return (
                        <button
                          key={mkt.symbol}
                          type="button"
                          disabled={autoRunning}
                          onClick={() => toggleMarket(mkt.symbol)}
                          className={`flex flex-col justify-between gap-2 rounded-xl border p-3 text-left transition cursor-pointer disabled:cursor-not-allowed ${
                            armed ? "" : "opacity-55 hover:opacity-85"
                          }`}
                          style={
                            wonPaused
                              ? {
                                  borderColor: "var(--ti-profit)",
                                  backgroundColor: "var(--ti-profit-soft)",
                                }
                              : needsRecovery
                                ? {
                                    borderColor: "var(--ti-danger)",
                                    backgroundColor: "var(--ti-danger-soft)",
                                  }
                                : armed
                                  ? {
                                      borderColor: "var(--ti-accent-primary)",
                                      backgroundColor: "var(--ti-bg-elevated)",
                                    }
                                  : {
                                      borderColor: "var(--ti-border-subtle)",
                                      backgroundColor: "var(--ti-bg-surface)",
                                    }
                          }
                        >
                          <div className="flex items-center justify-between gap-1">
                            <div className="flex min-w-0 items-center gap-1.5">
                              <CheckSquare
                                className="h-3.5 w-3.5 shrink-0"
                                style={{
                                  color: wonPaused
                                    ? "var(--ti-profit)"
                                    : armed
                                      ? "var(--ti-accent-primary)"
                                      : "var(--ti-text-muted)",
                                }}
                              />
                              <span className="truncate text-[11.5px] font-extrabold">
                                {mkt.label.replace("Volatility ", "Vol ")}
                              </span>
                            </div>
                            {snap && (
                              <span
                                className="font-mono-num text-[11px] font-black"
                                style={{ color: "var(--ti-accent-primary)" }}
                              >
                                {snap.digit}
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1 font-mono-num">
                            {recent.length === 0 ? (
                              <span className="text-[10px] text-[var(--ti-text-muted)]">
                                Syncing...
                              </span>
                            ) : (
                              recent.map((d, idx) => (
                                <span
                                  key={idx}
                                  className={`flex h-5 w-5 items-center justify-center rounded text-[10px] font-bold ${
                                    idx === recent.length - 1
                                      ? "bg-[#FF5416] text-white"
                                      : "border text-[var(--ti-text-secondary)]"
                                  }`}
                                  style={
                                    idx === recent.length - 1
                                      ? undefined
                                      : {
                                          borderColor: "var(--ti-border-subtle)",
                                          backgroundColor: "var(--ti-bg-surface)",
                                        }
                                  }
                                >
                                  {d}
                                </span>
                              ))
                            )}
                          </div>

                          <div
                            className="flex items-center justify-between border-t pt-1.5 font-mono-num text-[10.5px]"
                            style={{ borderColor: "var(--ti-border-subtle)" }}
                          >
                            {wonPaused ? (
                              <span className="font-extrabold text-[var(--ti-profit)]">
                                &#10003; Won
                              </span>
                            ) : (
                              <span className="flex items-center gap-1 font-bold">
                                ${cardStake.toFixed(2)}
                                {needsRecovery && recoveryMult > 1 && (
                                  <span
                                    className="rounded px-1 text-[9px] font-extrabold"
                                    style={{
                                      backgroundColor: "var(--ti-danger-soft)",
                                      color: "var(--ti-danger)",
                                    }}
                                  >
                                    x{recoveryMult}
                                  </span>
                                )}
                              </span>
                            )}
                            <span className="text-[var(--ti-text-muted)]">
                              {track ? `${track.wins}W·${track.losses}L` : "Ready"}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Basket History Card */}
                {isMultiStrike && (
                  <div
                    className="rounded-2xl border p-4"
                    style={{
                      backgroundColor: "var(--ti-bg-surface)",
                      borderColor: "var(--ti-border-subtle)",
                      boxShadow: "var(--ti-shadow-card)",
                    }}
                  >
                    <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <History className="h-4 w-4 text-[var(--ti-accent-primary)]" />
                        <h3 className="text-xs font-extrabold uppercase tracking-wider text-[var(--ti-text-secondary)]">
                          Basket History
                        </h3>
                      </div>
                      <span className="font-mono-num text-[11px] font-semibold text-[var(--ti-text-muted)]">
                        {basketHistory.length} basket{basketHistory.length === 1 ? "" : "s"} &middot;{" "}
                        {historyWinRate}% won
                      </span>
                    </div>

                    {basketHistory.length === 0 ? (
                      <p className="py-6 text-center text-xs text-[var(--ti-text-muted)]">
                        No baskets yet this session — use Manual Fire or Auto Run on the right.
                      </p>
                    ) : (
                      <div className="max-h-56 overflow-y-auto overflow-x-auto">
                        <table className="w-full text-left text-xs">
                          <thead>
                            <tr
                              className="border-b text-[10px] uppercase tracking-wider text-[var(--ti-text-muted)]"
                              style={{ borderColor: "var(--ti-border-subtle)" }}
                            >
                              <th className="pb-2 pr-3">#</th>
                              <th className="pb-2 pr-3">Time</th>
                              <th className="pb-2 pr-3">Contract</th>
                              <th className="pb-2 pr-3 text-center">W–L</th>
                              <th className="pb-2 pr-3 text-right">Staked</th>
                              <th className="pb-2 text-right">P/L</th>
                            </tr>
                          </thead>
                          <tbody className="font-mono-num">
                            {basketHistory.map((row) => (
                              <tr
                                key={row.id}
                                className="border-t"
                                style={{ borderColor: "var(--ti-border-subtle)" }}
                              >
                                <td className="py-2 pr-3 text-[var(--ti-text-muted)]">{row.index}</td>
                                <td className="py-2 pr-3 text-[var(--ti-text-secondary)]">
                                  {row.time}
                                </td>
                                <td className="py-2 pr-3 font-sans font-semibold">
                                  {row.contractLabel}
                                </td>
                                <td className="py-2 pr-3 text-center font-bold">
                                  {row.wins}–{row.total - row.wins}
                                </td>
                                <td className="py-2 pr-3 text-right">${row.staked.toFixed(2)}</td>
                                <td
                                  className="py-2 text-right font-extrabold"
                                  style={{
                                    color:
                                      row.netProfit >= 0
                                        ? "var(--ti-profit)"
                                        : "var(--ti-danger)",
                                  }}
                                >
                                  {row.netProfit >= 0 ? "+" : ""}${row.netProfit.toFixed(2)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Right Column: Execution Ticket (Manual / Auto Run + Recovery) + Last Basket */}
              <aside className="space-y-4 xl:col-span-4">
                <div
                  className="space-y-4 rounded-2xl border p-5"
                  style={{
                    backgroundColor: "var(--ti-bg-surface)",
                    borderColor: "var(--ti-border-subtle)",
                    boxShadow: "var(--ti-shadow-card)",
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <h2 className="text-sm font-extrabold">Basket Execution</h2>

                    {/* Mode Switcher: Manual vs Auto Run */}
                    {isMultiStrike && (
                      <div
                        className="inline-flex rounded-xl border p-0.5 text-[11px] font-bold"
                        style={{
                          borderColor: "var(--ti-border-subtle)",
                          backgroundColor: "var(--ti-bg-elevated)",
                        }}
                        role="tablist"
                        aria-label="Execution mode"
                      >
                        <button
                          type="button"
                          role="tab"
                          aria-selected={runMode === "manual"}
                          onClick={() => {
                            setRunMode("manual");
                            setAutoRunning(false);
                          }}
                          className="rounded-lg px-2.5 py-1 transition cursor-pointer"
                          style={
                            runMode === "manual"
                              ? {
                                  backgroundColor: "var(--ti-bg-surface)",
                                  color: "var(--ti-text-primary)",
                                  boxShadow: "var(--ti-shadow-card)",
                                }
                              : { color: "var(--ti-text-secondary)" }
                          }
                        >
                          Manual
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={runMode === "auto"}
                          onClick={() => setRunMode("auto")}
                          className="rounded-lg px-2.5 py-1 transition cursor-pointer"
                          style={
                            runMode === "auto"
                              ? {
                                  backgroundColor: "#FF5416",
                                  color: "#ffffff",
                                }
                              : { color: "var(--ti-text-secondary)" }
                          }
                        >
                          Auto Run
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Contract Type Selector */}
                  <div className="grid grid-cols-2 gap-3 text-xs">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[var(--ti-text-secondary)]">
                        Contract
                      </label>
                      <select
                        value={contractType}
                        disabled={autoRunning}
                        onChange={(e) => handleContractChange(e.target.value as DigitContractType)}
                        className="w-full rounded-xl border px-3 py-2 font-bold outline-none focus:border-[#FF5416] disabled:opacity-50"
                        style={{
                          borderColor: "var(--ti-border-strong)",
                          backgroundColor: "var(--ti-bg-elevated)",
                        }}
                      >
                        <option value="DIGITOVER">Over</option>
                        <option value="DIGITUNDER">Under</option>
                        <option value="DIGITDIFF">Differs</option>
                        <option value="DIGITMATCH">Matches</option>
                      </select>
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[var(--ti-text-secondary)]">
                        Stake / Trade ($)
                      </label>
                      <div
                        className="flex items-center rounded-xl border px-1.5 py-1"
                        style={{
                          borderColor: "var(--ti-border-strong)",
                          backgroundColor: "var(--ti-bg-elevated)",
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => stepStake(-0.5)}
                          className="rounded-lg p-1 text-[var(--ti-text-secondary)] hover:text-[var(--ti-text-primary)] cursor-pointer"
                          aria-label="Decrease stake"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="number"
                          min="0.35"
                          step="0.1"
                          disabled={autoRunning}
                          value={stakePerMarket}
                          onChange={(e) => {
                            setStakePerMarket(e.target.value);
                            if (cycleBaskets > 0) resetCycle();
                          }}
                          className="font-mono-num w-full bg-transparent text-center text-xs font-extrabold outline-none disabled:opacity-50"
                        />
                        <button
                          type="button"
                          onClick={() => stepStake(0.5)}
                          className="rounded-lg p-1 text-[var(--ti-text-secondary)] hover:text-[var(--ti-text-primary)] cursor-pointer"
                          aria-label="Increase stake"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* 0-9 Barrier Keypad */}
                  <div>
                    <div className="mb-2 flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-[var(--ti-text-secondary)]">
                        {mode === "digit-pad"
                          ? "Tap Any Digit to Fire Across Armed Markets"
                          : `Target Digit Barrier (${barrier})`}
                      </span>
                      <span className="font-mono-num font-bold text-[var(--ti-accent-primary)]">
                        {contractLabel} &middot; +{Math.round(payoutFactor * 100)}%
                      </span>
                    </div>
                    <div className="grid grid-cols-5 gap-2">
                      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => {
                        const disabled = isBarrierDisabled(d);
                        return (
                          <button
                            key={d}
                            type="button"
                            disabled={busy || autoRunning || disabled}
                            onClick={() => {
                              setBarrier(d);
                              if (cycleBaskets > 0) resetCycle();
                              if (mode === "digit-pad") {
                                void fireBasket(d, openConnectModal);
                              }
                            }}
                            className={`rounded-xl border py-2 font-mono-num text-sm font-extrabold transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed ${
                              barrier === d
                                ? "border-[#FF5416] bg-[#FF5416] text-white"
                                : "hover:border-[var(--ti-border-strong)]"
                            }`}
                            style={
                              barrier === d
                                ? undefined
                                : {
                                    borderColor: "var(--ti-border-subtle)",
                                    backgroundColor: "var(--ti-bg-elevated)",
                                  }
                            }
                          >
                            {d}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Basket Cost & Each Win Pays */}
                  <div
                    className="grid grid-cols-2 divide-x rounded-xl border text-center"
                    style={{
                      borderColor: "var(--ti-border-subtle)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  >
                    <div className="p-2.5">
                      <span className="block text-[10px] font-bold uppercase text-[var(--ti-text-muted)]">
                        Basket Cost
                      </span>
                      <span className="font-mono-num mt-0.5 block text-sm font-extrabold">
                        {isCycleDone ? "—" : `$${basketCost.toFixed(2)}`}
                      </span>
                      <span className="text-[10px] text-[var(--ti-text-muted)]">
                        {activeRoundMarkets.length} trade{activeRoundMarkets.length === 1 ? "" : "s"}
                      </span>
                    </div>
                    <div className="p-2.5" style={{ borderColor: "var(--ti-border-subtle)" }}>
                      <span className="block text-[10px] font-bold uppercase text-[var(--ti-text-muted)]">
                        Each Win Pays
                      </span>
                      <span
                        className="font-mono-num mt-0.5 block text-sm font-extrabold"
                        style={{ color: "var(--ti-profit)" }}
                      >
                        +${eachWinPays.toFixed(2)}
                      </span>
                      <span className="text-[10px] text-[var(--ti-text-muted)]">
                        {Math.round(payoutFactor * 100)}% payout
                      </span>
                    </div>
                  </div>

                  {/* Multi-Market Strike Recovery Switch */}
                  {isMultiStrike && (
                    <div
                      className="rounded-xl border px-3.5 py-3 space-y-2"
                      style={{
                        borderColor: cycleRecovery
                          ? "var(--ti-accent-primary)"
                          : "var(--ti-border-subtle)",
                        backgroundColor: cycleRecovery
                          ? "var(--ti-accent-glow)"
                          : "var(--ti-bg-elevated)",
                      }}
                    >
                      <div className="flex items-start justify-between gap-2.5">
                        <div>
                          <div className="flex items-center gap-1.5 text-xs font-extrabold">
                            <RefreshCw className="h-3.5 w-3.5 text-[var(--ti-accent-primary)]" />
                            <span>Cycle Recovery</span>
                            <HelpTipButton topic={BOT_HELP_TOPICS.multiStrike} ariaLabel="Explain Cycle Recovery" />
                          </div>
                          <p className="mt-0.5 text-[10.5px] leading-snug text-[var(--ti-text-secondary)]">
                            Lost markets auto-retrade with exact break-even recovery stake until all
                            markets win.
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={cycleRecovery}
                          disabled={autoRunning}
                          onClick={() => {
                            const next = !cycleRecovery;
                            setCycleRecovery(next);
                            if (!next) resetCycle();
                          }}
                          className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition disabled:opacity-50 cursor-pointer ${
                            cycleRecovery ? "bg-[#FF5416]" : "bg-black/30"
                          }`}
                        >
                          <span
                            className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition ${
                              cycleRecovery ? "translate-x-4.5" : "translate-x-1"
                            }`}
                          />
                        </button>
                      </div>

                      {cycleRecovery && (
                        <div
                          className="space-y-2 border-t pt-2 font-mono-num text-[11px]"
                          style={{ borderColor: "var(--ti-border-subtle)" }}
                        >
                          <div className="flex items-center justify-between gap-2 font-sans">
                            <span className="text-[10.5px] font-bold text-[var(--ti-text-secondary)]">
                              Max Steps / Market{" "}
                              <span className="font-mono-num text-[10px] text-[var(--ti-text-muted)]">
                                ($5k max: {stepCapInfo.maxFeasibleSteps})
                              </span>
                            </span>
                            <input
                              type="number"
                              min="1"
                              max={Math.max(1, stepCapInfo.maxFeasibleSteps)}
                              disabled={autoRunning}
                              value={maxRecoverySteps}
                              onChange={(e) => setMaxRecoverySteps(e.target.value)}
                              className="font-mono-num w-14 rounded-lg border px-2 py-0.5 text-center text-[11px] font-extrabold outline-none disabled:opacity-50"
                              style={{
                                borderColor: "var(--ti-border-strong)",
                                backgroundColor: "var(--ti-bg-surface)",
                              }}
                            />
                          </div>

                          <div className="flex items-center justify-between">
                            <span
                              className="font-bold"
                              style={{
                                color: isCycleDone
                                  ? "var(--ti-profit)"
                                  : cyclePnl < 0
                                    ? "var(--ti-danger)"
                                    : "var(--ti-text-secondary)",
                              }}
                            >
                              {isCycleDone
                                ? `All ${selectedMarkets.length} won (${cyclePnl >= 0 ? "+" : ""}$${cyclePnl.toFixed(2)})`
                                : `${cycleWonCount}/${selectedMarkets.length} won · ${
                                    cyclePnl >= 0 ? "+" : ""
                                  }$${cyclePnl.toFixed(2)}`}
                            </span>
                            {cycleBaskets > 0 && !isCycleDone && !autoRunning && (
                              <button
                                type="button"
                                onClick={resetCycle}
                                className="font-sans text-[10.5px] font-bold text-[var(--ti-accent-primary)] hover:underline cursor-pointer"
                              >
                                Reset
                              </button>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Auto Run Controls (when Auto Run mode is active) */}
                  {isMultiStrike && runMode === "auto" && (
                    <div
                      className="rounded-xl border p-3.5 space-y-3"
                      style={{
                        borderColor: autoRunning
                          ? "var(--ti-accent-primary)"
                          : "var(--ti-border-subtle)",
                        backgroundColor: autoRunning
                          ? "var(--ti-accent-glow)"
                          : "var(--ti-bg-elevated)",
                      }}
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-extrabold">Auto-Fire Interval</span>
                        <div className="flex items-center gap-1">
                          {([3, 5, 8] as const).map((sec) => (
                            <button
                              key={sec}
                              type="button"
                              onClick={() => setAutoIntervalSec(sec)}
                              className="rounded-md border px-2 py-0.5 font-mono-num text-[10.5px] font-bold cursor-pointer"
                              style={{
                                borderColor:
                                  autoIntervalSec === sec
                                    ? "var(--ti-accent-primary)"
                                    : "var(--ti-border-subtle)",
                                backgroundColor:
                                  autoIntervalSec === sec ? "#FF5416" : "var(--ti-bg-surface)",
                                color:
                                  autoIntervalSec === sec
                                    ? "#ffffff"
                                    : "var(--ti-text-secondary)",
                              }}
                            >
                              {sec}s
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="space-y-2 border-t pt-2.5" style={{ borderColor: "var(--ti-border-subtle)" }}>
                        <label className="flex items-center justify-between text-[11px] font-bold cursor-pointer">
                          <span className="text-[var(--ti-text-secondary)]">
                            Auto-Stop on Target / Stop Loss
                          </span>
                          <input
                            type="checkbox"
                            checked={riskGuardEnabled}
                            onChange={(e) => setRiskGuardEnabled(e.target.checked)}
                            className="accent-[#FF5416]"
                          />
                        </label>

                        {riskGuardEnabled && (
                          <div className="grid grid-cols-2 gap-2 text-xs">
                            <div>
                              <span className="block text-[10px] font-semibold text-[var(--ti-text-muted)]">
                                Target Profit ($)
                              </span>
                              <input
                                type="number"
                                min="0.5"
                                step="1"
                                value={targetProfit}
                                onChange={(e) => setTargetProfit(e.target.value)}
                                className="font-mono-num mt-0.5 w-full rounded-lg border px-2.5 py-1.5 font-bold text-[var(--ti-profit)] outline-none"
                                style={{
                                  borderColor: "var(--ti-border-subtle)",
                                  backgroundColor: "var(--ti-bg-surface)",
                                }}
                              />
                            </div>
                            <div>
                              <span className="block text-[10px] font-semibold text-[var(--ti-text-muted)]">
                                Stop Loss ($)
                              </span>
                              <input
                                type="number"
                                min="0.5"
                                step="1"
                                value={stopLoss}
                                onChange={(e) => setStopLoss(e.target.value)}
                                className="font-mono-num mt-0.5 w-full rounded-lg border px-2.5 py-1.5 font-bold text-[var(--ti-danger)] outline-none"
                                style={{
                                  borderColor: "var(--ti-border-subtle)",
                                  backgroundColor: "var(--ti-bg-surface)",
                                }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    </div>
                  )}

                  {isReal && (
                    <label
                      className="flex cursor-pointer items-start gap-2 rounded-xl border p-2.5 text-[11px]"
                      style={{
                        borderColor: "var(--ti-warning)",
                        backgroundColor: "var(--ti-warning-soft)",
                        color: "var(--ti-warning)",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={confirmReal}
                        onChange={(e) => setConfirmReal(e.target.checked)}
                        className="mt-0.5 accent-[#FF5416]"
                      />
                      <span>
                        Confirm real-money batch execution on {user?.active_account?.login_id}
                      </span>
                    </label>
                  )}

                  {/* Primary Execution CTA */}
                  {isMultiStrike && runMode === "auto" ? (
                    autoRunning ? (
                      <button
                        type="button"
                        onClick={() => setAutoRunning(false)}
                        className="flex w-full items-center justify-center gap-2 rounded-xl border py-3 text-sm font-extrabold transition cursor-pointer"
                        style={{
                          borderColor: "var(--ti-danger)",
                          backgroundColor: "var(--ti-danger-soft)",
                          color: "var(--ti-danger)",
                        }}
                      >
                        <Square className="h-4 w-4 fill-current" />
                        <span>Stop Auto Run (Running every {autoIntervalSec}s)</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={selectedMarkets.length === 0}
                        onClick={() => {
                          if (!user) {
                            openConnectModal();
                            return;
                          }
                          if (riskGuardEnabled) {
                            const tpVal = Number(targetProfit);
                            const slVal = Number(stopLoss);
                            if (Number.isNaN(tpVal) || tpVal < 0.5 || Number.isNaN(slVal) || slVal < 0.5) {
                              setStatusMsg({
                                text: "Target Profit and Stop Loss must be at least $0.50.",
                                tone: "danger",
                              });
                              return;
                            }
                          }
                          const freshNeeded = isCycleDone;
                          if (freshNeeded) resetCycle();
                          setAutoRunPnl(0);
                          autoRunningRef.current = true;
                          setAutoRunning(true);
                          void fireBasket(null, openConnectModal, {
                            forceFreshCycle: freshNeeded,
                            autoRunPnlOverride: 0,
                          });
                        }}
                        className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6B35] via-[#FF5416] to-[#DC2626] py-3 text-sm font-extrabold text-white shadow-sm transition hover:brightness-110 disabled:opacity-50 cursor-pointer"
                      >
                        <Play className="h-4 w-4 fill-current" />
                        <span>
                          Start Auto Run ({activeRoundMarkets.length} × {contractLabel} · every{" "}
                          {autoIntervalSec}s)
                        </span>
                      </button>
                    )
                  ) : (
                    <button
                      type="button"
                      disabled={busy || selectedMarkets.length === 0}
                      onClick={() => void fireBasket(null, openConnectModal)}
                      className={`flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-extrabold text-white shadow-sm transition hover:brightness-110 disabled:opacity-50 cursor-pointer ${
                        isCycleDone
                          ? "bg-[#22C55E]"
                          : "bg-gradient-to-r from-[#FF6B35] via-[#FF5416] to-[#DC2626]"
                      }`}
                    >
                      {busy ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : isCycleDone ? (
                        <RefreshCw className="h-4 w-4" />
                      ) : (
                        <Zap className="h-4 w-4" />
                      )}
                      <span>
                        {isCycleDone
                          ? "All markets won · Start new cycle"
                          : `Fire ${activeRoundMarkets.length} × ${contractLabel} · $${basketCost.toFixed(
                              2
                            )}`}
                      </span>
                    </button>
                  )}

                  {statusMsg && (
                    <div
                      className="rounded-xl border p-2.5 font-mono-num text-[11px] font-semibold"
                      style={{
                        borderColor:
                          statusMsg.tone === "profit"
                            ? "var(--ti-profit)"
                            : statusMsg.tone === "danger"
                              ? "var(--ti-danger)"
                              : "var(--ti-border-strong)",
                        backgroundColor:
                          statusMsg.tone === "profit"
                            ? "var(--ti-profit-soft)"
                            : statusMsg.tone === "danger"
                              ? "var(--ti-danger-soft)"
                              : "var(--ti-bg-elevated)",
                        color:
                          statusMsg.tone === "profit"
                            ? "var(--ti-profit)"
                            : statusMsg.tone === "danger"
                              ? "var(--ti-danger)"
                              : "var(--ti-text-primary)",
                      }}
                    >
                      {statusMsg.text}
                    </div>
                  )}
                </div>

                {/* Last Basket Summary Card */}
                {isMultiStrike && (
                  <div
                    className="rounded-2xl border p-4 space-y-2"
                    style={{
                      backgroundColor: "var(--ti-bg-surface)",
                      borderColor: "var(--ti-border-subtle)",
                      boxShadow: "var(--ti-shadow-card)",
                    }}
                  >
                    <div className="flex items-center justify-between text-[11px] font-bold uppercase text-[var(--ti-text-muted)]">
                      <span>Last Basket</span>
                      {lastBasket && (
                        <span className="font-mono-num">
                          #{lastBasket.index} &bull; {lastBasket.time}
                        </span>
                      )}
                    </div>

                    {lastBasket ? (
                      <>
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className="font-mono-num text-2xl font-black"
                            style={{
                              color:
                                lastBasket.netProfit >= 0
                                  ? "var(--ti-profit)"
                                  : "var(--ti-danger)",
                            }}
                          >
                            {lastBasket.netProfit >= 0 ? "+" : ""}$
                            {lastBasket.netProfit.toFixed(2)} USD
                          </span>
                          <div className="flex items-center gap-1.5 font-mono-num text-xs font-extrabold">
                            <span
                              className="rounded-md px-2 py-0.5"
                              style={{
                                backgroundColor: "var(--ti-profit-soft)",
                                color: "var(--ti-profit)",
                              }}
                            >
                              &#10003; {lastBasket.wins}
                            </span>
                            <span
                              className="rounded-md px-2 py-0.5"
                              style={{
                                backgroundColor: "var(--ti-danger-soft)",
                                color: "var(--ti-danger)",
                              }}
                            >
                              &#10005; {lastBasket.total - lastBasket.wins}
                            </span>
                          </div>
                        </div>
                        <p className="font-mono-num text-[11px] text-[var(--ti-text-secondary)]">
                          {lastBasket.contractLabel} &middot; {lastBasket.total} market
                          {lastBasket.total === 1 ? "" : "s"} &middot; staked $
                          {lastBasket.staked.toFixed(2)} USD
                        </p>
                      </>
                    ) : (
                      <p className="text-xs text-[var(--ti-text-muted)]">
                        No executed baskets yet in this session.
                      </p>
                    )}
                  </div>
                )}
              </aside>
            </div>

            <TradeJournalPanel botSlug={mode} botTitle={meta.title} />
          </div>
        );
      }}
    </WorkspaceShell>
  );
}
