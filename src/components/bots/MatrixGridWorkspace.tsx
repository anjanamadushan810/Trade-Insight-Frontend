"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  Check,
  CheckSquare,
  Flame,
  Grid3X3,
  Hash,
  History,
  Loader2,
  Minus,
  Plus,
  RefreshCw,
  Shield,
  Square,
  TrendingDown,
  TrendingUp,
  Zap,
} from "lucide-react";
import { executeBatchTrades, type ContractKind } from "@/services/botApi";
import { publicMarketSocket } from "@/services/publicMarketSocket";
import {
  computeMaxFeasibleSteps,
  computeNextCumulativeRecoveryStake,
  MAX_DERIV_STAKE,
  MAX_RECOVERY_STEPS_UI,
} from "@/lib/recoveryMath";
import { useAuthStore } from "@/stores/authStore";
import { useConsoleStore } from "@/stores/consoleStore";
import { SUPPORTED_MARKETS, useTickStore } from "@/stores/tickStore";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { SessionPnlHud } from "@/components/trading/SessionPnlHud";
import { HelpTipButton } from "@/components/trading/BotHelpModal";
import { BOT_HELP_TOPICS } from "@/components/trading/botHelpTopics";
import { TradeJournalPanel } from "@/components/trading/TradeJournalPanel";

type TradeFamily = "rise_fall" | "digits";
type RiseFallDir = "CALL" | "PUT";
type DigitDir = "DIGITOVER" | "DIGITUNDER";
type DigitMode = "safe" | "high" | "max";

interface DigitTierSpec {
  id: DigitMode;
  label: string;
  winPct: number;
  payoutFactor: number;
  payoutPctLabel: string;
  overBarrier: number;
  underBarrier: number;
}

const DIGIT_TIERS: DigitTierSpec[] = [
  {
    id: "safe",
    label: "Safe",
    winPct: 90,
    payoutFactor: 0.07,
    payoutPctLabel: "7%",
    overBarrier: 0,
    underBarrier: 9,
  },
  {
    id: "high",
    label: "High",
    winPct: 80,
    payoutFactor: 0.22,
    payoutPctLabel: "22%",
    overBarrier: 1,
    underBarrier: 8,
  },
  {
    id: "max",
    label: "Max",
    winPct: 60,
    payoutFactor: 0.6,
    payoutPctLabel: "60%",
    overBarrier: 3,
    underBarrier: 6,
  },
];

const RISE_FALL_PAYOUT_FACTOR = 0.85;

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

export function MatrixGridWorkspace() {
  const marketSnapshots = useTickStore((s) => s.marketSnapshots);
  const wsStatus = useTickStore((s) => s.wsStatus);

  const user = useAuthStore((s) => s.user);
  const activeBalance = useAuthStore((s) => s.activeBalance);
  const addConsoleEntry = useConsoleStore((s) => s.addEntry);

  // Market arming (all 10 armed by default)
  const [selectedMarkets, setSelectedMarkets] = useState<string[]>(() =>
    SUPPORTED_MARKETS.map((m) => m.symbol)
  );

  // Simplified Trade Configuration: ONLY Rise/Fall OR Digits (Over/Under Safe/High/Max) + Stake
  const [tradeFamily, setTradeFamily] = useState<TradeFamily>("rise_fall");
  const [riseFallDir, setRiseFallDir] = useState<RiseFallDir>("CALL");
  const [digitDir, setDigitDir] = useState<DigitDir>("DIGITUNDER");
  const [digitMode, setDigitMode] = useState<DigitMode>("safe");
  const [stakePerTrade, setStakePerTrade] = useState<string>("2");

  // Cycle Recovery (automatic martingale recovery per lost market) + Auto-Fire
  const [cycleRecovery, setCycleRecovery] = useState(true);
  const [maxRecoverySteps, setMaxRecoverySteps] = useState<string>("4");
  const [autoFire, setAutoFire] = useState(false);
  const [autoFireSec, setAutoFireSec] = useState<3 | 5 | 8>(5);
  const [confirmReal, setConfirmReal] = useState(false);

  // Live Tracking State
  const [marketTracks, setMarketTracks] = useState<Record<string, MarketCycleTrack>>({});
  const [cyclePnl, setCyclePnl] = useState(0);
  const [cycleBaskets, setCycleBaskets] = useState(0);
  const [sessionPnl, setSessionPnl] = useState(0);
  const [basketHistory, setBasketHistory] = useState<BasketHistoryRow[]>([]);
  const [busy, setBusy] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Spot directional micro-history (last 6 ticks ▲/▼) per market
  const [tickDirs, setTickDirs] = useState<Record<string, Array<"up" | "down">>>({});
  const prevSpotsRef = useRef<Record<string, number>>({});
  const fireBasketRef = useRef<(() => Promise<void>) | null>(null);
  const connectModalRef = useRef<(() => void) | null>(null);
  const inFlightRef = useRef(false);
  const basketSeqRef = useRef(0);

  useEffect(() => {
    publicMarketSocket.subscribeMultiMarkets(SUPPORTED_MARKETS.map((m) => m.symbol));
  }, []);

  useEffect(() => {
    const newDirs: Record<string, "up" | "down"> = {};
    for (const m of SUPPORTED_MARKETS) {
      const snap = marketSnapshots[m.symbol];
      if (!snap) continue;
      const prev = prevSpotsRef.current[m.symbol];
      if (prev !== undefined && prev !== snap.spot) {
        newDirs[m.symbol] = snap.spot > prev ? "up" : "down";
      }
      prevSpotsRef.current[m.symbol] = snap.spot;
    }
    if (Object.keys(newDirs).length > 0) {
      setTickDirs((prev) => {
        const next = { ...prev };
        for (const [mkt, dir] of Object.entries(newDirs)) {
          next[mkt] = [...(prev[mkt] ?? []), dir].slice(-6);
        }
        return next;
      });
    }
  }, [marketSnapshots]);

  const isReal = user?.active_account?.account_type === "real";
  const baseStake = Math.max(0.35, Number(stakePerTrade) || 2);

  // Resolve active contract, barrier, payout factor, rule text, and short label
  const activeContract = useMemo(() => {
    if (tradeFamily === "rise_fall") {
      const isRise = riseFallDir === "CALL";
      return {
        contractType: riseFallDir as ContractKind,
        barrier: undefined as string | undefined,
        payoutFactor: RISE_FALL_PAYOUT_FACTOR,
        payoutPctLabel: `${Math.round(RISE_FALL_PAYOUT_FACTOR * 100)}%`,
        shortLabel: isRise ? "Rise" : "Fall",
        ruleText: isRise
          ? "Rise wins when the next tick is higher than the entry tick."
          : "Fall wins when the next tick is lower than the entry tick.",
      };
    }

    const tier = DIGIT_TIERS.find((t) => t.id === digitMode) ?? DIGIT_TIERS[0];
    const isOver = digitDir === "DIGITOVER";
    const barrierNum = isOver ? tier.overBarrier : tier.underBarrier;
    const ruleText = isOver
      ? `Over ${barrierNum} wins when the last digit is ${barrierNum + 1}–9 (${tier.winPct}% chance).`
      : `Under ${barrierNum} wins when the last digit is 0–${barrierNum - 1} (${tier.winPct}% chance).`;

    return {
      contractType: digitDir as ContractKind,
      barrier: String(barrierNum),
      payoutFactor: tier.payoutFactor,
      payoutPctLabel: tier.payoutPctLabel,
      shortLabel: `${isOver ? "Over" : "Under"} ${barrierNum}`,
      ruleText,
    };
  }, [tradeFamily, riseFallDir, digitDir, digitMode]);

  // Active markets for the next fire (when Cycle Recovery is ON, skip already-won markets in this cycle)
  const activeRoundMarkets = useMemo(() => {
    if (!cycleRecovery) return selectedMarkets;
    return selectedMarkets.filter((m) => !marketTracks[m]?.wonInCycle);
  }, [selectedMarkets, cycleRecovery, marketTracks]);

  const cycleWonCount = useMemo(
    () => selectedMarkets.filter((m) => marketTracks[m]?.wonInCycle).length,
    [selectedMarkets, marketTracks]
  );

  const isCycleDone =
    cycleRecovery &&
    selectedMarkets.length > 0 &&
    cycleBaskets > 0 &&
    activeRoundMarkets.length === 0;

  // Total Basket Cost = sum of stakes across all active markets (each baseStake on round 1, or recovery stake on lost markets)
  const basketCost = useMemo(() => {
    const sum = activeRoundMarkets.reduce((acc, mkt) => {
      const tr = marketTracks[mkt];
      const legStake =
        cycleRecovery && tr && !tr.wonInCycle && tr.cumLoss > 0 ? tr.nextStake : baseStake;
      return acc + legStake;
    }, 0);
    return Math.round(sum * 100) / 100;
  }, [activeRoundMarkets, cycleRecovery, marketTracks, baseStake]);

  const eachWinPays = Math.round(baseStake * activeContract.payoutFactor * 100) / 100;

  const stepCapInfo = useMemo(
    () =>
      computeMaxFeasibleSteps(
        baseStake,
        1 + 1 / Math.max(0.01, activeContract.payoutFactor),
        activeContract.payoutFactor,
        true,
        MAX_DERIV_STAKE
      ),
    [baseStake, activeContract.payoutFactor]
  );
  const parsedMaxSteps = Math.max(
    1,
    Math.min(
      MAX_RECOVERY_STEPS_UI,
      stepCapInfo.maxFeasibleSteps || 1,
      Math.round(Number(maxRecoverySteps) || 4)
    )
  );

  function stepStake(delta: number) {
    if (autoFire) return;
    const cur = Number(stakePerTrade) || 2;
    const next = Math.max(0.35, Math.round((cur + delta) * 100) / 100);
    setStakePerTrade(Number.isInteger(next) ? String(next) : next.toFixed(2));
    if (cycleBaskets > 0) resetCycle();
  }

  function resetCycle() {
    setMarketTracks({});
    setCyclePnl(0);
    setCycleBaskets(0);
    setErrorMsg(null);
  }

  function toggleMarket(sym: string) {
    if (autoFire) return;
    setSelectedMarkets((prev) =>
      prev.includes(sym) ? prev.filter((s) => s !== sym) : [...prev, sym]
    );
  }

  async function handleFireBasket(
    openConnectModal?: () => void,
    options?: { forceFreshCycle?: boolean }
  ) {
    if (busy || inFlightRef.current) return;
    setErrorMsg(null);

    if (!user) {
      setAutoFire(false);
      openConnectModal?.();
      return;
    }

    if (selectedMarkets.length === 0) {
      setAutoFire(false);
      setErrorMsg("Select at least 1 market from the grid first.");
      return;
    }

    const forceFreshCycle = Boolean(options?.forceFreshCycle);
    const activeTracksSnapshot = forceFreshCycle ? {} : marketTracks;

    if (!forceFreshCycle && isCycleDone) {
      resetCycle();
      return;
    }

    const stakeVal = Number(stakePerTrade);
    if (Number.isNaN(stakeVal) || stakeVal < 0.35) {
      setAutoFire(false);
      setErrorMsg("Stake per trade must be at least $0.35.");
      return;
    }

    if (isReal && !confirmReal) {
      setAutoFire(false);
      setErrorMsg("Confirm real-account execution checkbox first.");
      return;
    }

    const roundTargets = forceFreshCycle
      ? [...selectedMarkets]
      : cycleRecovery
        ? selectedMarkets.filter((m) => !activeTracksSnapshot[m]?.wonInCycle)
        : [...selectedMarkets];
    if (roundTargets.length === 0) return;

    inFlightRef.current = true;
    setBusy(true);
    try {
      const legsPayload = roundTargets.map((mkt) => {
        const tr = activeTracksSnapshot[mkt];
        const legStake =
          cycleRecovery && tr && !tr.wonInCycle && tr.cumLoss > 0
            ? Math.min(MAX_DERIV_STAKE, Math.max(0.35, tr.nextStake))
            : stakeVal;
        return {
          market: mkt,
          contract_type: activeContract.contractType,
          stake: legStake,
          duration: 1,
          duration_unit: "t" as const,
          barrier: activeContract.barrier,
          confirm_real: isReal ? confirmReal : false,
          bot_slug: "matrix-grid",
        };
      });

      const roundStaked =
        Math.round(legsPayload.reduce((acc, l) => acc + l.stake, 0) * 100) / 100;

      const res = await executeBatchTrades(
        legsPayload,
        isReal ? confirmReal : false,
        "matrix-grid"
      );

      const nextTracks: Record<string, MarketCycleTrack> = { ...activeTracksSnapshot };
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
            wonInCycle: cycleRecovery,
            nextStake: stakeVal,
          };
        } else {
          const nextRecoveryStep = prev.recoveryStep + 1;
          const nextCumLoss = Math.round((prev.cumLoss + legStake) * 100) / 100;
          const exceededMaxSteps = cycleRecovery && nextRecoveryStep > parsedMaxSteps;
          if (exceededMaxSteps) {
            stepCapHitMarkets += 1;
          }
          const exactRecovery = computeNextCumulativeRecoveryStake(
            stakeVal,
            nextCumLoss,
            activeContract.payoutFactor,
            MAX_DERIV_STAKE
          );
          nextTracks[mkt] = {
            wins: prev.wins,
            losses: prev.losses + 1,
            recoveryStep: exceededMaxSteps ? 0 : nextRecoveryStep,
            cumLoss: exceededMaxSteps ? 0 : nextCumLoss,
            wonInCycle: false,
            nextStake: cycleRecovery && !exceededMaxSteps ? exactRecovery : stakeVal,
          };
        }
      });

      setMarketTracks(nextTracks);
      const nextCyclePnl = Math.round(((forceFreshCycle ? 0 : cyclePnl) + res.total_profit) * 100) / 100;
      const nextCycleBaskets = (forceFreshCycle ? 0 : cycleBaskets) + 1;
      setCyclePnl(nextCyclePnl);
      setCycleBaskets(nextCycleBaskets);
      setSessionPnl((prev) => Math.round((prev + res.total_profit) * 100) / 100);

      basketSeqRef.current += 1;
      const nextRow: BasketHistoryRow = {
        index: basketSeqRef.current,
        id: basketSeqRef.current,
        time: new Date().toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit",
        }),
        contractLabel: activeContract.shortLabel,
        wins: res.wins,
        total: res.total,
        staked: roundStaked,
        netProfit: res.total_profit,
      };
      setBasketHistory((prev) => [nextRow, ...prev].slice(0, 20));

      if (cycleRecovery) {
        const remainingLost = selectedMarkets.filter((m) => !nextTracks[m]?.wonInCycle);
        if (remainingLost.length === 0) {
          setAutoFire(false);
        }
      }

      addConsoleEntry({
        level: res.total_profit >= 0 ? "success" : "warn",
        category: "trades",
        message: `Matrix Grid (${activeContract.shortLabel}): ${res.wins}/${res.total} won · Staked $${roundStaked.toFixed(2)} · Net ${res.total_profit >= 0 ? "+" : ""}$${res.total_profit.toFixed(2)}${
          stepCapHitMarkets > 0
            ? ` · ${stepCapHitMarkets} market(s) hit Max Steps (${parsedMaxSteps}), reset to $${stakeVal.toFixed(2)}`
            : ""
        }`,
      });
    } catch (err) {
      setAutoFire(false);
      setErrorMsg(err instanceof Error ? err.message : "Basket execution failed");
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  }

  fireBasketRef.current = () => handleFireBasket(connectModalRef.current ?? undefined);

  useEffect(() => {
    if (!autoFire) return;
    const timer = setInterval(() => {
      void fireBasketRef.current?.();
    }, autoFireSec * 1000);
    return () => clearInterval(timer);
  }, [autoFire, autoFireSec]);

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
          {/* Header + Clean Session KPIs */}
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
                  <Grid3X3 className="h-5 w-5 text-[var(--ti-accent-primary)]" />
                  <h1 className="text-xl font-extrabold tracking-tight">Matrix Grid</h1>
                  <HelpTipButton topic={BOT_HELP_TOPICS.matrixGrid} label="How it works" />
                  <span
                    className="rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide"
                    style={{
                      backgroundColor: "var(--ti-accent-glow)",
                      color: "var(--ti-accent-primary)",
                    }}
                  >
                    10-Market Parallel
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
                    {wsStatus.toUpperCase()}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-[var(--ti-text-secondary)]">
                  Trade Rise/Fall or Over/Under Digits across up to 10 synthetic markets with automatic cycle recovery.
                </p>
              </div>
            </div>

              {/* Highlighted Session P/L & Balance HUD */}
              <div className="flex flex-wrap items-center gap-2.5">
                <SessionPnlHud
                  botSlug="matrix-grid"
                  botTitle="Matrix Grid"
                  sessionPnl={sessionPnl}
                  balance={activeBalance}
                  connected={Boolean(user)}
                  isAutoRunning={autoFire}
                />
              </div>
            </div>

            {/* Main 12-Column Grid */}
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
              {/* Left 8 Cols: 10-Market Matrix (5x2 Grid) + Basket History */}
              <div className="space-y-5 xl:col-span-8">
                <section
                  className="rounded-2xl border p-4 sm:p-5 space-y-4"
                  style={{
                    backgroundColor: "var(--ti-bg-surface)",
                    borderColor: "var(--ti-border-subtle)",
                    boxShadow: "var(--ti-shadow-card)",
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Grid3X3 className="h-4 w-4 text-[var(--ti-accent-primary)]" />
                      <h2 className="text-xs font-extrabold uppercase tracking-wider text-[var(--ti-text-primary)]">
                        Markets
                      </h2>
                      <span className="font-mono-num text-xs font-bold text-[var(--ti-text-muted)]">
                        {selectedMarkets.length}/{SUPPORTED_MARKETS.length}
                      </span>
                    </div>

                    <div className="flex items-center gap-1.5 text-xs">
                      <button
                        type="button"
                        disabled={autoFire}
                        onClick={() => {
                          resetCycle();
                          setSelectedMarkets(SUPPORTED_MARKETS.map((m) => m.symbol));
                        }}
                        className="rounded-lg border px-2.5 py-1 font-bold transition hover:border-[var(--ti-accent-primary)] disabled:opacity-45 cursor-pointer"
                        style={{
                          borderColor: "var(--ti-border-subtle)",
                          backgroundColor: "var(--ti-bg-elevated)",
                        }}
                      >
                        All
                      </button>
                      <button
                        type="button"
                        disabled={autoFire}
                        onClick={() => {
                          setAutoFire(false);
                          setSelectedMarkets([]);
                        }}
                        className="rounded-lg border px-2.5 py-1 font-bold transition hover:border-[var(--ti-danger)] disabled:opacity-45 cursor-pointer"
                        style={{
                          borderColor: "var(--ti-border-subtle)",
                          backgroundColor: "var(--ti-bg-elevated)",
                        }}
                      >
                        None
                      </button>
                    </div>
                  </div>

                  {/* 5x2 Market Cards Grid */}
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-5">
                    {SUPPORTED_MARKETS.map((mkt) => {
                      const armed = selectedMarkets.includes(mkt.symbol);
                      const snap = marketSnapshots[mkt.symbol];
                      const recentDigits = (snap?.digits ?? []).slice(-5);
                      const dirs = tickDirs[mkt.symbol] ?? [];
                      const lastDir = dirs[dirs.length - 1] ?? "up";
                      const tr = marketTracks[mkt.symbol];

                      const isWonCard = armed && cycleRecovery && Boolean(tr?.wonInCycle);
                      const isRecovering =
                        armed && cycleRecovery && Boolean(tr && !tr.wonInCycle && tr.cumLoss > 0);

                      const cardStake = isRecovering && tr ? tr.nextStake : baseStake;
                      const multRatio =
                        isRecovering && baseStake > 0
                          ? Math.round((cardStake / baseStake) * 10) / 10
                          : null;

                      const shortName = mkt.label.replace("Volatility ", "Vol ");

                      return (
                        <button
                          key={mkt.symbol}
                          type="button"
                          disabled={autoFire}
                          onClick={() => toggleMarket(mkt.symbol)}
                          className="flex flex-col justify-between gap-2.5 rounded-xl border p-3 text-left transition hover:-translate-y-0.5 disabled:cursor-not-allowed cursor-pointer"
                          style={{
                            borderColor: isWonCard
                              ? "var(--ti-profit)"
                              : isRecovering
                                ? "var(--ti-danger)"
                                : armed
                                  ? "var(--ti-border-strong)"
                                  : "var(--ti-border-subtle)",
                            backgroundColor: isWonCard
                              ? "var(--ti-profit-soft)"
                              : isRecovering
                                ? "var(--ti-danger-soft)"
                                : armed
                                  ? "var(--ti-bg-elevated)"
                                  : "var(--ti-bg-surface)",
                            opacity: armed ? 1 : 0.6,
                          }}
                        >
                          {/* Card Top: Checkbox + Short Label + Live Green Dot */}
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="flex min-w-0 items-center gap-1.5">
                              {armed ? (
                                <CheckSquare
                                  className="h-3.5 w-3.5 shrink-0"
                                  style={{ color: "var(--ti-accent-primary)" }}
                                />
                              ) : (
                                <Square className="h-3.5 w-3.5 shrink-0 text-[var(--ti-text-muted)]" />
                              )}
                              <span className="truncate text-[11.5px] font-extrabold text-[var(--ti-text-primary)]">
                                {shortName}
                              </span>
                            </span>
                            <span
                              className="h-2 w-2 shrink-0 rounded-full"
                              style={{
                                backgroundColor: snap ? "var(--ti-profit)" : "var(--ti-text-muted)",
                              }}
                            />
                          </div>

                          {/* Card Center: Adapts to Digits vs Rise/Fall */}
                          {tradeFamily === "digits" ? (
                            <div className="space-y-1.5">
                              <div className="flex items-center gap-2">
                                <span
                                  className="font-mono-num text-xl font-black leading-none"
                                  style={{
                                    color:
                                      snap && activeContract.barrier !== undefined
                                        ? (digitDir === "DIGITOVER"
                                          ? snap.digit > Number(activeContract.barrier)
                                          : snap.digit < Number(activeContract.barrier))
                                          ? "var(--ti-profit)"
                                          : "var(--ti-danger)"
                                        : "var(--ti-accent-primary)",
                                  }}
                                >
                                  {snap ? snap.digit : "—"}
                                </span>
                                {multRatio && multRatio > 1 && (
                                  <span
                                    className="rounded-full px-1.5 py-0.5 font-mono-num text-[9.5px] font-black text-white"
                                    style={{ backgroundColor: "var(--ti-danger)" }}
                                  >
                                    x{multRatio}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-1 font-mono-num text-[10.5px]">
                                {recentDigits.length === 0 ? (
                                  <span className="text-[var(--ti-text-muted)]">Syncing...</span>
                                ) : (
                                  recentDigits.map((d, idx) => {
                                    const barrier = Number(activeContract.barrier ?? 0);
                                    const matchesCondition =
                                      digitDir === "DIGITOVER" ? d > barrier : d < barrier;
                                    return (
                                      <span
                                        key={idx}
                                        className="font-bold"
                                        style={{
                                          color: matchesCondition
                                            ? "var(--ti-text-secondary)"
                                            : "var(--ti-danger)",
                                        }}
                                      >
                                        {d}
                                      </span>
                                    );
                                  })
                                )}
                              </div>
                            </div>
                          ) : (
                            <div className="space-y-1.5">
                              <div className="flex items-center gap-2">
                                {lastDir === "up" ? (
                                  <TrendingUp className="h-5 w-5 text-[var(--ti-profit)]" />
                                ) : (
                                  <TrendingDown className="h-5 w-5 text-[var(--ti-danger)]" />
                                )}
                                {multRatio && multRatio > 1 && (
                                  <span
                                    className="rounded-full px-1.5 py-0.5 font-mono-num text-[9.5px] font-black text-white"
                                    style={{ backgroundColor: "var(--ti-danger)" }}
                                  >
                                    x{multRatio}
                                  </span>
                                )}
                              </div>

                              <div className="flex items-center gap-0.5">
                                {dirs.length === 0 ? (
                                  <span className="font-mono-num text-[10px] text-[var(--ti-text-muted)]">
                                    Syncing...
                                  </span>
                                ) : (
                                  dirs.map((d, idx) =>
                                    d === "up" ? (
                                      <ArrowUp
                                        key={idx}
                                        className="h-3 w-3 text-[var(--ti-profit)]"
                                      />
                                    ) : (
                                      <ArrowDown
                                        key={idx}
                                        className="h-3 w-3 text-[var(--ti-danger)]"
                                      />
                                    )
                                  )
                                )}
                              </div>
                            </div>
                          )}

                          {/* Card Footer: Stake / Won status & W · L count */}
                          <div className="flex items-center justify-between gap-1 border-t pt-1.5 font-mono-num text-[10.5px]" style={{ borderColor: "var(--ti-border-subtle)" }}>
                            {isWonCard ? (
                              <span className="inline-flex items-center gap-1 font-extrabold text-[var(--ti-profit)]">
                                <Check className="h-3 w-3" />
                                <span>Won</span>
                              </span>
                            ) : (
                              <span
                                className="font-extrabold"
                                style={{
                                  color: isRecovering
                                    ? "var(--ti-danger)"
                                    : "var(--ti-text-primary)",
                                }}
                              >
                                ${cardStake.toFixed(2)}
                              </span>
                            )}

                            <span className="text-[10px] text-[var(--ti-text-muted)]">
                              {tr && (tr.wins > 0 || tr.losses > 0)
                                ? `${tr.wins}W · ${tr.losses}L`
                                : "No trades"}
                            </span>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </section>

                {/* Basket History Table */}
                <section
                  className="rounded-2xl border p-4 sm:p-5 space-y-3"
                  style={{
                    backgroundColor: "var(--ti-bg-surface)",
                    borderColor: "var(--ti-border-subtle)",
                    boxShadow: "var(--ti-shadow-card)",
                  }}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider">
                      <History className="h-4 w-4 text-[var(--ti-accent-primary)]" />
                      <span>History</span>
                    </div>
                    <span className="font-mono-num text-[11px] text-[var(--ti-text-muted)]">
                      {basketHistory.length} basket{basketHistory.length === 1 ? "" : "s"} &bull;{" "}
                      {historyWinRate}% won
                    </span>
                  </div>

                  {isCycleDone && (
                    <div
                      className="flex items-center justify-end gap-2 rounded-xl border px-3 py-2 text-xs font-bold"
                      style={{
                        borderColor: "var(--ti-profit)",
                        backgroundColor: "var(--ti-profit-soft)",
                        color: "var(--ti-profit)",
                      }}
                    >
                      <Check className="h-4 w-4" />
                      <span>
                        All {selectedMarkets.length} markets won in {cycleBaskets} basket
                        {cycleBaskets === 1 ? "" : "s"} &middot; cycle{" "}
                        {cyclePnl >= 0 ? "+" : ""}${cyclePnl.toFixed(2)} USD
                      </span>
                    </div>
                  )}

                  {basketHistory.length === 0 ? (
                    <p className="py-5 text-center text-xs text-[var(--ti-text-muted)]">
                      No baskets yet this session — click Fire on the right to start.
                    </p>
                  ) : (
                    <div className="max-h-60 overflow-y-auto overflow-x-auto">
                      <table className="w-full text-left font-mono-num text-xs">
                        <thead>
                          <tr
                            className="border-b text-[10px] uppercase text-[var(--ti-text-muted)]"
                            style={{ borderColor: "var(--ti-border-subtle)" }}
                          >
                            <th className="py-2 pr-3">#</th>
                            <th className="py-2 pr-3">Time</th>
                            <th className="py-2 pr-3">Contract</th>
                            <th className="py-2 pr-3">W–L</th>
                            <th className="py-2 pr-3">Staked</th>
                            <th className="py-2 text-right">P/L</th>
                          </tr>
                        </thead>
                        <tbody>
                          {basketHistory.map((row) => (
                            <tr
                              key={row.id}
                              className="border-b last:border-b-0"
                              style={{ borderColor: "var(--ti-border-subtle)" }}
                            >
                              <td className="py-2 pr-3 text-[var(--ti-text-muted)]">{row.index}</td>
                              <td className="py-2 pr-3 text-[var(--ti-text-secondary)]">{row.time}</td>
                              <td className="py-2 pr-3 font-sans font-bold text-[var(--ti-text-primary)]">
                                {row.contractLabel}
                              </td>
                              <td className="py-2 pr-3">
                                {row.wins}–{row.total - row.wins}
                              </td>
                              <td className="py-2 pr-3">${row.staked.toFixed(2)}</td>
                              <td
                                className="py-2 text-right font-extrabold"
                                style={{
                                  color:
                                    row.netProfit >= 0 ? "var(--ti-profit)" : "var(--ti-danger)",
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
                </section>
              </div>

              {/* Right 4 Cols: Clean Basket Controller (No Stop Loss / No Multiplier clutter) */}
              <aside className="space-y-4 xl:col-span-4">
                <div
                  className="space-y-4 rounded-2xl border p-5"
                  style={{
                    backgroundColor: "var(--ti-bg-surface)",
                    borderColor: "var(--ti-border-subtle)",
                    boxShadow: "var(--ti-shadow-card)",
                  }}
                >
                  <div className="flex items-center justify-between">
                    <h2 className="text-xs font-extrabold uppercase tracking-wider text-[var(--ti-text-primary)]">
                      Basket Control
                    </h2>
                    <span
                      className="rounded-md px-2 py-0.5 font-mono-num text-[11px] font-bold"
                      style={{
                        backgroundColor: "var(--ti-accent-glow)",
                        color: "var(--ti-accent-primary)",
                      }}
                    >
                      {activeRoundMarkets.length} Ready
                    </span>
                  </div>

                  {/* 1. Trade Type + Direction */}
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div>
                      <label className="mb-1.5 block text-[10.5px] font-bold uppercase text-[var(--ti-text-muted)]">
                        Trade Type
                      </label>
                      <div
                        className="grid grid-cols-2 gap-1 rounded-xl border p-1"
                        style={{
                          borderColor: "var(--ti-border-subtle)",
                          backgroundColor: "var(--ti-bg-elevated)",
                        }}
                      >
                        <button
                          type="button"
                          disabled={autoFire}
                          onClick={() => {
                            setTradeFamily("rise_fall");
                            if (cycleBaskets > 0) resetCycle();
                          }}
                          className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-extrabold transition disabled:opacity-50 cursor-pointer ${tradeFamily === "rise_fall"
                            ? "bg-[#FF5416] text-white shadow-sm"
                            : "text-[var(--ti-text-secondary)] hover:text-[var(--ti-text-primary)]"
                            }`}
                        >
                          <TrendingUp className="h-3 w-3" />
                          <span>Rise/Fall</span>
                        </button>
                        <button
                          type="button"
                          disabled={autoFire}
                          onClick={() => {
                            setTradeFamily("digits");
                            if (cycleBaskets > 0) resetCycle();
                          }}
                          className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-extrabold transition disabled:opacity-50 cursor-pointer ${tradeFamily === "digits"
                            ? "bg-[#FF5416] text-white shadow-sm"
                            : "text-[var(--ti-text-secondary)] hover:text-[var(--ti-text-primary)]"
                            }`}
                        >
                          <Hash className="h-3 w-3" />
                          <span>Digits</span>
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-[10.5px] font-bold uppercase text-[var(--ti-text-muted)]">
                        Direction
                      </label>
                      {tradeFamily === "rise_fall" ? (
                        <div
                          className="grid grid-cols-2 gap-1 rounded-xl border p-1"
                          style={{
                            borderColor: "var(--ti-border-subtle)",
                            backgroundColor: "var(--ti-bg-elevated)",
                          }}
                        >
                          <button
                            type="button"
                            disabled={autoFire}
                            onClick={() => {
                              setRiseFallDir("CALL");
                              if (cycleBaskets > 0) resetCycle();
                            }}
                            className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-extrabold transition disabled:opacity-50 cursor-pointer ${riseFallDir === "CALL"
                              ? "bg-[#22C55E] text-white shadow-sm"
                              : "text-[var(--ti-text-secondary)] hover:text-[var(--ti-text-primary)]"
                              }`}
                          >
                            <ArrowUp className="h-3 w-3" />
                            <span>Rise</span>
                          </button>
                          <button
                            type="button"
                            disabled={autoFire}
                            onClick={() => {
                              setRiseFallDir("PUT");
                              if (cycleBaskets > 0) resetCycle();
                            }}
                            className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-extrabold transition disabled:opacity-50 cursor-pointer ${riseFallDir === "PUT"
                              ? "bg-[#EF4444] text-white shadow-sm"
                              : "text-[var(--ti-text-secondary)] hover:text-[var(--ti-text-primary)]"
                              }`}
                          >
                            <ArrowDown className="h-3 w-3" />
                            <span>Fall</span>
                          </button>
                        </div>
                      ) : (
                        <div
                          className="grid grid-cols-2 gap-1 rounded-xl border p-1"
                          style={{
                            borderColor: "var(--ti-border-subtle)",
                            backgroundColor: "var(--ti-bg-elevated)",
                          }}
                        >
                          <button
                            type="button"
                            disabled={autoFire}
                            onClick={() => {
                              setDigitDir("DIGITOVER");
                              if (cycleBaskets > 0) resetCycle();
                            }}
                            className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-extrabold transition disabled:opacity-50 cursor-pointer ${digitDir === "DIGITOVER"
                              ? "bg-[#FF5416] text-white shadow-sm"
                              : "text-[var(--ti-text-secondary)] hover:text-[var(--ti-text-primary)]"
                              }`}
                          >
                            <ArrowUp className="h-3 w-3" />
                            <span>Over</span>
                          </button>
                          <button
                            type="button"
                            disabled={autoFire}
                            onClick={() => {
                              setDigitDir("DIGITUNDER");
                              if (cycleBaskets > 0) resetCycle();
                            }}
                            className={`flex items-center justify-center gap-1 rounded-lg py-1.5 text-[11px] font-extrabold transition disabled:opacity-50 cursor-pointer ${digitDir === "DIGITUNDER"
                              ? "bg-[#FF5416] text-white shadow-sm"
                              : "text-[var(--ti-text-secondary)] hover:text-[var(--ti-text-primary)]"
                              }`}
                          >
                            <ArrowDown className="h-3 w-3" />
                            <span>Under</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* 2. Digit Risk Mode (Only shown when Digits is active: Safe / High / Max) */}
                  {tradeFamily === "digits" && (
                    <div>
                      <label className="mb-1.5 block text-[10.5px] font-bold uppercase text-[var(--ti-text-muted)]">
                        Mode
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        {DIGIT_TIERS.map((tier) => {
                          const active = digitMode === tier.id;
                          const barrierVal =
                            digitDir === "DIGITOVER" ? tier.overBarrier : tier.underBarrier;
                          const dirWord = digitDir === "DIGITOVER" ? "Over" : "Under";
                          return (
                            <button
                              key={tier.id}
                              type="button"
                              disabled={autoFire}
                              onClick={() => {
                                setDigitMode(tier.id);
                                if (cycleBaskets > 0) resetCycle();
                              }}
                              className="rounded-xl border px-2 py-2 text-center transition disabled:opacity-50 cursor-pointer"
                              style={{
                                borderColor: active
                                  ? "var(--ti-accent-primary)"
                                  : "var(--ti-border-subtle)",
                                backgroundColor: active
                                  ? "#FF5416"
                                  : "var(--ti-bg-elevated)",
                                color: active ? "#ffffff" : "var(--ti-text-primary)",
                              }}
                            >
                              <div className="flex items-center justify-center gap-1 text-xs font-extrabold">
                                {tier.id === "safe" ? (
                                  <Shield className="h-3 w-3" />
                                ) : tier.id === "high" ? (
                                  <Zap className="h-3 w-3" />
                                ) : (
                                  <Flame className="h-3 w-3" />
                                )}
                                <span>{tier.label}</span>
                              </div>
                              <div
                                className="mt-0.5 font-mono-num text-[10px]"
                                style={{
                                  opacity: active ? 0.92 : 0.72,
                                }}
                              >
                                {dirWord} {barrierVal} &middot; {tier.winPct}%
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* 3. Stake per Trade Stepper (Only Stake input — zero Stop Loss inputs) */}
                  <div>
                    <label className="mb-1.5 block text-[10.5px] font-bold uppercase text-[var(--ti-text-muted)]">
                      Stake Per Trade
                    </label>
                    <div className="flex items-center gap-1.5">
                      <button
                        type="button"
                        disabled={autoFire}
                        onClick={() => stepStake(-0.5)}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition hover:border-[var(--ti-accent-primary)] disabled:opacity-45 cursor-pointer"
                        style={{
                          borderColor: "var(--ti-border-subtle)",
                          backgroundColor: "var(--ti-bg-elevated)",
                        }}
                        aria-label="Decrease stake"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <div className="relative flex-1">
                        <input
                          type="number"
                          min="0.35"
                          step="0.1"
                          disabled={autoFire}
                          value={stakePerTrade}
                          onChange={(e) => {
                            setStakePerTrade(e.target.value);
                            if (cycleBaskets > 0) resetCycle();
                          }}
                          className="font-mono-num h-10 w-full rounded-xl border px-3 pr-11 text-center text-sm font-extrabold outline-none disabled:opacity-50"
                          style={{
                            borderColor: "var(--ti-border-strong)",
                            backgroundColor: "var(--ti-bg-elevated)",
                            color: "var(--ti-text-primary)",
                          }}
                        />
                        <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-bold text-[var(--ti-text-muted)]">
                          USD
                        </span>
                      </div>
                      <button
                        type="button"
                        disabled={autoFire}
                        onClick={() => stepStake(0.5)}
                        className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border transition hover:border-[var(--ti-accent-primary)] disabled:opacity-45 cursor-pointer"
                        style={{
                          borderColor: "var(--ti-border-subtle)",
                          backgroundColor: "var(--ti-bg-elevated)",
                        }}
                        aria-label="Increase stake"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                    <p className="mt-2 text-[11.5px] leading-snug text-[var(--ti-text-secondary)]">
                      {activeContract.ruleText}
                    </p>
                  </div>

                  {/* 4. Basket Cost | Each Win Pays */}
                  <div className="grid grid-cols-2 gap-2.5">
                    <div
                      className="rounded-xl border px-3 py-2.5 text-center"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      <div className="text-[10px] font-bold uppercase text-[var(--ti-text-muted)]">
                        Basket Cost
                      </div>
                      <div className="mt-1 font-mono-num text-sm font-extrabold text-[var(--ti-text-primary)]">
                        {isCycleDone ? (
                          "—"
                        ) : (
                          <>
                            ${basketCost.toFixed(2)}{" "}
                            <span className="text-[10.5px] font-medium text-[var(--ti-text-muted)]">
                              {activeRoundMarkets.length} trades
                            </span>
                          </>
                        )}
                      </div>
                    </div>

                    <div
                      className="rounded-xl border px-3 py-2.5 text-center"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      <div className="text-[10px] font-bold uppercase text-[var(--ti-text-muted)]">
                        Each Win Pays
                      </div>
                      <div className="mt-1 font-mono-num text-sm font-extrabold text-[var(--ti-profit)]">
                        {isCycleDone ? (
                          "—"
                        ) : (
                          <>
                            +${eachWinPays.toFixed(2)}{" "}
                            <span className="text-[10.5px] font-medium opacity-85">
                              {activeContract.payoutPctLabel}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  {/* 5. Automatic Cycle Recovery Toggle (Zero manual multiplier clutter) */}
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
                        <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--ti-text-primary)]">
                          <RefreshCw className="h-3.5 w-3.5 text-[var(--ti-accent-primary)]" />
                          <span>Recovery</span>
                          <HelpTipButton
                            topic={BOT_HELP_TOPICS.matrixGrid}
                            ariaLabel="Explain Matrix Grid cycle recovery"
                          />
                        </div>
                        <p className="mt-0.5 text-[11px] leading-snug text-[var(--ti-text-secondary)]">
                          A lost market trades again at a stake that wins its loss back, until each one wins.
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={cycleRecovery}
                        disabled={autoFire}
                        onClick={() => {
                          const next = !cycleRecovery;
                          setCycleRecovery(next);
                          if (!next) resetCycle();
                        }}
                        className={`relative mt-0.5 inline-flex h-5 w-9 shrink-0 items-center rounded-full transition disabled:opacity-50 cursor-pointer ${cycleRecovery ? "bg-[#FF5416]" : "bg-black/30"
                          }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition ${cycleRecovery ? "translate-x-4.5" : "translate-x-1"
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
                            disabled={autoFire}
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
                            {isCycleDone ? (
                              <>
                                &#10003; All {selectedMarkets.length} markets won &middot;{" "}
                                {cyclePnl >= 0 ? "+" : ""}${cyclePnl.toFixed(2)} USD
                              </>
                            ) : (
                              <>
                                {cycleWonCount}/{selectedMarkets.length} markets won this cycle &middot;{" "}
                                {cyclePnl >= 0 ? "+" : ""}${cyclePnl.toFixed(2)} USD
                              </>
                            )}
                          </span>
                          {cycleBaskets > 0 && !isCycleDone && !autoFire && (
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

                  {/* 6. Auto-Fire Switch */}
                  <div
                    className="rounded-xl border px-3.5 py-2.5"
                    style={{
                      borderColor: autoFire
                        ? "var(--ti-accent-primary)"
                        : "var(--ti-border-subtle)",
                      backgroundColor: autoFire
                        ? "var(--ti-accent-glow)"
                        : "var(--ti-bg-elevated)",
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--ti-text-primary)]">
                          <Zap className="h-3.5 w-3.5 text-[var(--ti-accent-primary)]" />
                          <span>Auto-Fire</span>
                        </div>
                        <p className="mt-0.5 text-[10.5px] text-[var(--ti-text-secondary)]">
                          {autoFire
                            ? `Firing automatically every ${autoFireSec}s`
                            : "Off — press Fire manually below."}
                        </p>
                      </div>
                      <button
                        type="button"
                        role="switch"
                        aria-checked={autoFire}
                        onClick={() => {
                          if (autoFire) {
                            setAutoFire(false);
                            return;
                          }
                          if (!user) {
                            openConnectModal();
                            return;
                          }
                          const freshNeeded = isCycleDone;
                          if (freshNeeded) resetCycle();
                          setAutoFire(true);
                          void handleFireBasket(openConnectModal, { forceFreshCycle: freshNeeded });
                        }}
                        className={`relative inline-flex h-5 w-9 shrink-0 items-center rounded-full transition cursor-pointer ${autoFire ? "bg-[#FF5416]" : "bg-black/30"
                          }`}
                      >
                        <span
                          className={`inline-block h-3.5 w-3.5 transform rounded-full bg-white transition ${autoFire ? "translate-x-4.5" : "translate-x-1"
                            }`}
                        />
                      </button>
                    </div>

                    {autoFire && (
                      <div
                        className="mt-2 flex items-center gap-1.5 border-t pt-2"
                        style={{ borderColor: "var(--ti-border-subtle)" }}
                      >
                        <span className="text-[10px] font-semibold text-[var(--ti-text-muted)]">
                          Interval:
                        </span>
                        {([3, 5, 8] as const).map((sec) => (
                          <button
                            key={sec}
                            type="button"
                            onClick={() => setAutoFireSec(sec)}
                            className="rounded-md border px-2 py-0.5 font-mono-num text-[10px] font-bold cursor-pointer"
                            style={{
                              borderColor:
                                autoFireSec === sec
                                  ? "var(--ti-accent-primary)"
                                  : "var(--ti-border-subtle)",
                              backgroundColor:
                                autoFireSec === sec ? "#FF5416" : "var(--ti-bg-surface)",
                              color: autoFireSec === sec ? "#ffffff" : "var(--ti-text-secondary)",
                            }}
                          >
                            {sec}s
                          </button>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Real Account Guardrail */}
                  {isReal && (
                    <label
                      className="flex cursor-pointer items-start gap-2 rounded-xl border p-2.5 text-[11px]"
                      style={{
                        borderColor: "var(--ti-accent-primary)",
                        backgroundColor: "var(--ti-accent-glow)",
                        color: "var(--ti-accent-primary)",
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={confirmReal}
                        onChange={(e) => setConfirmReal(e.target.checked)}
                        className="mt-0.5 accent-[#FF5416]"
                      />
                      <span>
                        Confirm real-money batch execution on{" "}
                        <strong>{user?.active_account?.login_id}</strong>
                      </span>
                    </label>
                  )}

                  {errorMsg && (
                    <div
                      className="rounded-xl border p-2.5 text-xs font-semibold"
                      style={{
                        borderColor: "var(--ti-danger)",
                        backgroundColor: "var(--ti-danger-soft)",
                        color: "var(--ti-danger)",
                      }}
                    >
                      {errorMsg}
                    </div>
                  )}

                  {/* 7. Primary Fire / Start New Cycle CTA */}
                  <button
                    type="button"
                    disabled={busy || selectedMarkets.length === 0}
                    onClick={() => void handleFireBasket(openConnectModal)}
                    className={`flex w-full items-center justify-center gap-2 rounded-xl py-3 text-sm font-extrabold text-white transition hover:brightness-110 disabled:opacity-50 cursor-pointer ${isCycleDone
                      ? "bg-[#22C55E] shadow-[0_10px_28px_-6px_rgba(34,197,94,0.5)]"
                      : "bg-gradient-to-r from-[#FF6B35] via-[#FF5416] to-[#DC2626] shadow-[0_10px_28px_-6px_rgba(255,84,22,0.55)]"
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
                        : `Fire ${activeRoundMarkets.length} × ${activeContract.shortLabel} · ${basketCost.toFixed(2)} USD`}
                    </span>
                  </button>
                </div>

                {/* Last Basket Card */}
                <div
                  className="rounded-2xl border p-4 space-y-2.5"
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
              </aside>
            </div>

            <TradeJournalPanel botSlug="matrix-grid" botTitle="Matrix Grid" />
          </div>
        );
      }}
    </WorkspaceShell>
  );
}
