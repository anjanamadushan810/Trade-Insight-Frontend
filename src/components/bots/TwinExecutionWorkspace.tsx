"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  Flame,
  GitFork,
  Hand,
  Loader2,
  Minus,
  Plus,
  RotateCcw,
  ShieldAlert,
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
import { useShallow } from "zustand/react/shallow";
import { useAuthStore } from "@/stores/authStore";
import { useConsoleStore } from "@/stores/consoleStore";
import { SUPPORTED_MARKETS, useTickStore } from "@/stores/tickStore";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { SessionPnlHud } from "@/components/trading/SessionPnlHud";
import { SmartRecoveryControl } from "@/components/trading/SmartRecoveryControl";
import { HelpTipButton } from "@/components/trading/BotHelpModal";
import { BOT_HELP_TOPICS } from "@/components/trading/botHelpTopics";
import { TradeJournalPanel } from "@/components/trading/TradeJournalPanel";

type TwinStrategyTab = "straddle" | "custom";
type MarketSpeedTab = "1s" | "2s";
type StraddleExecTab = "manual" | "auto";
type RiskTier = "low" | "balanced" | "high";
type AutoEntryRule = "compression" | "continuous";
type RecoveryStrategy = "fixed" | "martingale" | "anti_martingale";

interface RiskProfileMeta {
  id: RiskTier;
  label: string;
  subLabel: string;
  offsetPct: number;
  callMult: number;
  putMult: number;
  baseBreakoutChance: number;
}

const RISK_PROFILES: Record<RiskTier, RiskProfileMeta> = {
  low: {
    id: "low",
    label: "Low Risk",
    subLabel: "Tight Corridor · High Hit",
    offsetPct: 0.00035,
    callMult: 2.2,
    putMult: 2.19,
    baseBreakoutChance: 0.85,
  },
  balanced: {
    id: "balanced",
    label: "Balanced",
    subLabel: "Medium Wing · +32% ROI",
    offsetPct: 0.00065,
    callMult: 2.65,
    putMult: 2.63,
    baseBreakoutChance: 0.72,
  },
  high: {
    id: "high",
    label: "Aggressive",
    subLabel: "Wide Breakout · +65% ROI",
    offsetPct: 0.00105,
    callMult: 3.3,
    putMult: 3.28,
    baseBreakoutChance: 0.58,
  },
};

const MARKET_BUTTONS: Record<
  MarketSpeedTab,
  Array<{ symbol: string; shortLabel: string }>
> = {
  "1s": [
    { symbol: "1HZ10V", shortLabel: "Vol 10 (1s)" },
    { symbol: "1HZ25V", shortLabel: "Vol 25 (1s)" },
    { symbol: "1HZ50V", shortLabel: "Vol 50 (1s)" },
    { symbol: "1HZ75V", shortLabel: "Vol 75 (1s)" },
    { symbol: "1HZ100V", shortLabel: "Vol 100 (1s)" },
  ],
  "2s": [
    { symbol: "R_10", shortLabel: "Vol 10" },
    { symbol: "R_25", shortLabel: "Vol 25" },
    { symbol: "R_50", shortLabel: "Vol 50" },
    { symbol: "R_75", shortLabel: "Vol 75" },
    { symbol: "R_100", shortLabel: "Vol 100" },
  ],
};

interface LegConfig {
  market: string;
  contract_type: ContractKind;
  barrier: string;
  stake: string;
  duration: string;
}

interface SettledPairRow {
  id: number;
  time: string;
  market: string;
  summary: string;
  pairCost: number;
  netProfit: number;
  outcome: "CALL_WIN" | "PUT_WIN" | "TRAPPED_LOSS" | "CUSTOM";
}

interface ActivityEntry {
  id: number;
  time: string;
  text: string;
  tone: "info" | "win" | "loss" | "warn";
}

const BARRIER_TYPES = new Set<ContractKind>([
  "DIGITOVER",
  "DIGITUNDER",
  "DIGITDIFF",
  "DIGITMATCH",
]);

export function TwinExecutionWorkspace() {
  const user = useAuthStore((s) => s.user);
  const activeBalance = useAuthStore((s) => s.activeBalance);
  const addConsoleEntry = useConsoleStore((s) => s.addEntry);
  const { symbol, spot, pipSize, ticksHistory, wsStatus } = useTickStore(
    useShallow((s) => ({
      symbol: s.symbol,
      spot: s.spot,
      pipSize: s.pipSize,
      ticksHistory: s.ticksHistory,
      wsStatus: s.wsStatus,
    }))
  );

  // Workspace Mode & Market
  const [strategyTab, setStrategyTab] = useState<TwinStrategyTab>("straddle");
  const [marketSpeed, setMarketSpeed] = useState<MarketSpeedTab>("1s");
  const [market, setMarket] = useState<string>(symbol || "1HZ100V");

  // Straddle Config
  const [execTab, setExecTab] = useState<StraddleExecTab>("manual");
  const [riskTier, setRiskTier] = useState<RiskTier>("low");
  const [legStakeInput, setLegStakeInput] = useState<string>("1");
  const [durationTicks, setDurationTicks] = useState<number>(5);
  const [tpInput, setTpInput] = useState<string>("10");
  const [slInput, setSlInput] = useState<string>("20");
  const [autoEntryRule, setAutoEntryRule] = useState<AutoEntryRule>("compression");

  // Smart Recovery
  const [recoveryStrategy, setRecoveryStrategy] = useState<RecoveryStrategy>("martingale");
  const [multInput, setMultInput] = useState<string>("11.00");
  const [autoMatchMult, setAutoMatchMult] = useState<boolean>(true);
  const [maxStepsInput, setMaxStepsInput] = useState<string>("3");

  // Custom Dual-Leg State (Mode 2)
  const [legA, setLegA] = useState<LegConfig>({
    market: "1HZ100V",
    contract_type: "DIGITOVER",
    barrier: "3",
    stake: "1.0",
    duration: "1",
  });
  const [legB, setLegB] = useState<LegConfig>({
    market: "1HZ100V",
    contract_type: "DIGITUNDER",
    barrier: "6",
    stake: "1.0",
    duration: "1",
  });

  // Live Runtime State
  const [confirmReal, setConfirmReal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [autoRunning, setAutoRunning] = useState(false);
  const [haltReason, setHaltReason] = useState<string | null>(null);
  const [sessionPnl, setSessionPnl] = useState(0);
  const [currentLegStake, setCurrentLegStake] = useState<number>(1);
  const [cumPairLoss, setCumPairLoss] = useState<number>(0);
  const [recoveryStep, setRecoveryStep] = useState<number>(0);

  const [consoleTab, setConsoleTab] = useState<"activity" | "pairs">("activity");
  const [settledPairs, setSettledPairs] = useState<SettledPairRow[]>([]);
  const [activityLogs, setActivityLogs] = useState<ActivityEntry[]>([
    {
      id: 1,
      time: "READY",
      text: "Twin Straddle Engine armed. Analyzing live tick compression & breakout corridors.",
      tone: "info",
    },
  ]);

  const openModalRef = useRef<(() => void) | null>(null);
  const inFlightRef = useRef<boolean>(false);
  const lastAutoFireTsRef = useRef<number>(0);
  const wasAutoRunningRef = useRef<boolean>(false);
  const seqRef = useRef<number>(1);
  const runtimeRef = useRef<{
    sessionPnl: number;
    currentLegStake: number;
    cumPairLoss: number;
    step: number;
  }>({
    sessionPnl: 0,
    currentLegStake: 1,
    cumPairLoss: 0,
    step: 0,
  });

  const isReal = user?.active_account?.account_type === "real";
  const profile = RISK_PROFILES[riskTier];

  const baseLegStake = Math.max(
    0.35,
    Math.min(2500, Math.round((Number(legStakeInput) || 1) * 100) / 100)
  );
  const basePairCost = Math.round(baseLegStake * 2 * 100) / 100;
  const activePairCost = Math.round(currentLegStake * 2 * 100) / 100;

  // Net profit ratio per full pair cost (using conservative min payout leg)
  const minWinnerMult = Math.min(profile.callMult, profile.putMult);
  const netPairProfitFactor = Math.max(0.05, Math.round((minWinnerMult / 2 - 1) * 1000) / 1000);
  const suggestedMult = useMemo(
    () => Math.min(50, Math.ceil((1 + 1 / netPairProfitFactor) * 100) / 100),
    [netPairProfitFactor]
  );

  const targetProfit = Math.max(0.5, Number(tpInput) || 10);
  const stopLoss = Math.max(0.5, Number(slInput) || 20);
  const activeCustomMult = Math.max(1.0, Math.min(50, Number(multInput) || suggestedMult));
  const useExactRecovery =
    recoveryStrategy === "martingale" && (autoMatchMult || activeCustomMult >= suggestedMult - 0.05);

  const requestedMaxSteps = Math.max(
    1,
    Math.min(MAX_RECOVERY_STEPS_UI, Math.round(Number(maxStepsInput) || 3))
  );
  const maxFeasiblePairSteps = computeMaxFeasibleSteps(
    basePairCost,
    activeCustomMult,
    netPairProfitFactor,
    useExactRecovery,
    MAX_DERIV_STAKE * 2
  ).maxFeasibleSteps;
  const effectiveMaxSteps =
    recoveryStrategy === "martingale"
      ? Math.min(requestedMaxSteps, maxFeasiblePairSteps)
      : requestedMaxSteps;

  useEffect(() => {
    if (market && useTickStore.getState().symbol !== market) {
      publicMarketSocket.changeSymbol(market);
    }
  }, [market]);

  useEffect(() => {
    if (autoMatchMult) {
      setMultInput(suggestedMult.toFixed(2));
    }
  }, [autoMatchMult, suggestedMult]);

  useEffect(() => {
    if (wasAutoRunningRef.current && !autoRunning) {
      setTpInput("10");
      setSlInput("20");
    }
    wasAutoRunningRef.current = autoRunning;
  }, [autoRunning]);

  useEffect(() => {
    if (runtimeRef.current.step === 0 || runtimeRef.current.cumPairLoss === 0) {
      runtimeRef.current.currentLegStake = baseLegStake;
      setCurrentLegStake(baseLegStake);
    } else if (useExactRecovery) {
      const nextPairNeeded = computeNextCumulativeRecoveryStake(
        basePairCost,
        runtimeRef.current.cumPairLoss,
        netPairProfitFactor,
        MAX_DERIV_STAKE * 2
      );
      const syncedLeg = Math.min(
        MAX_DERIV_STAKE,
        Math.max(baseLegStake, Math.ceil((nextPairNeeded / 2) * 100) / 100)
      );
      runtimeRef.current.currentLegStake = syncedLeg;
      setCurrentLegStake(syncedLeg);
    }
  }, [baseLegStake, basePairCost, useExactRecovery, netPairProfitFactor]);

  const pushLog = useCallback((text: string, tone: ActivityEntry["tone"] = "info") => {
    seqRef.current += 1;
    const nextId = seqRef.current;
    setActivityLogs((prev) => [
      {
        id: nextId,
        time: new Date().toLocaleTimeString([], { hour12: false }),
        text,
        tone,
      },
      ...prev.slice(0, 59),
    ]);
  }, []);

  // Live Volatility Compression & Dual-Barrier Corridor Geometry
  const telemetry = useMemo(() => {
    const quotes = ticksHistory.slice(-45).map((t) => t.quote);
    const currentSpot = quotes[quotes.length - 1] ?? spot ?? 100;
    const rawOffset = Math.max(Math.pow(10, -pipSize), currentSpot * profile.offsetPct);
    const barrierOffset = Number(rawOffset.toFixed(Math.max(2, pipSize)));

    if (quotes.length < 15) {
      return {
        readyCount: quotes.length,
        compressionPct: 50,
        regime: "WARMING" as const,
        barrierOffset,
        upperBarrier: currentSpot + barrierOffset,
        lowerBarrier: currentSpot - barrierOffset,
        points: [] as Array<{ x: number; y: number }>,
        upperY: 42,
        lowerY: 138,
        spotY: 90,
      };
    }

    const deltas: number[] = [];
    for (let i = 1; i < quotes.length; i++) {
      deltas.push(Math.abs(quotes[i] - quotes[i - 1]));
    }
    const avgBaseline =
      deltas.reduce((a, b) => a + b, 0) / Math.max(1, deltas.length);
    const recentSlice = deltas.slice(-8);
    const avgRecent =
      recentSlice.reduce((a, b) => a + b, 0) / Math.max(1, recentSlice.length);

    // Compression score: 100 = super tight squeeze, 0 = extreme expansion
    const ratio = avgBaseline > 0 ? avgRecent / avgBaseline : 1;
    const compressionPct = Math.max(5, Math.min(98, Math.round((1.5 - ratio) * 75)));
    const regime =
      compressionPct >= 62
        ? ("COMPRESSED" as const)
        : compressionPct <= 35
          ? ("EXPANDING" as const)
          : ("NEUTRAL" as const);

    const upperBarrier = currentSpot + barrierOffset;
    const lowerBarrier = currentSpot - barrierOffset;
    const minVal = Math.min(...quotes, lowerBarrier) - barrierOffset * 0.25;
    const maxVal = Math.max(...quotes, upperBarrier) + barrierOffset * 0.25;
    const span = Math.max(barrierOffset * 2, maxVal - minVal);

    const W = 540;
    const H = 180;
    const toY = (v: number) => 16 + ((maxVal - v) / span) * (H - 32);

    const points = quotes.map((q, idx) => ({
      x: (idx / Math.max(1, quotes.length - 1)) * (W - 24) + 12,
      y: toY(q),
    }));

    return {
      readyCount: quotes.length,
      compressionPct,
      regime,
      barrierOffset,
      upperBarrier,
      lowerBarrier,
      points,
      upperY: toY(upperBarrier),
      lowerY: toY(lowerBarrier),
      spotY: toY(currentSpot),
    };
  }, [ticksHistory, spot, pipSize, profile.offsetPct]);

  const executeStraddlePair = useCallback(async () => {
    if (inFlightRef.current) return;
    if (!user) {
      setAutoRunning(false);
      openModalRef.current?.();
      return;
    }
    const parsedLeg = Number(legStakeInput);
    if (Number.isNaN(parsedLeg) || parsedLeg < 0.35 || parsedLeg > 2500) {
      setAutoRunning(false);
      pushLog("Stake / Leg must be between $0.35 and $2,500.", "warn");
      return;
    }
    if (spot === null && telemetry.readyCount < 2) {
      pushLog(`Waiting for live spot price on ${market} before straddle barrier calc...`, "info");
      return;
    }
    if (isReal && !confirmReal) {
      setAutoRunning(false);
      pushLog("Paused: Confirm real-account execution checkbox first.", "warn");
      return;
    }
    if (haltReason) {
      setAutoRunning(false);
      return;
    }

    const legStakeToUse = Math.min(
      MAX_DERIV_STAKE,
      Math.max(0.35, Math.round(runtimeRef.current.currentLegStake * 100) / 100)
    );
    const pairCostToUse = Math.round(legStakeToUse * 2 * 100) / 100;

    // Mutual-exclusive breakout vs middle-trap probabilities for realistic sandbox simulation
    const boost = telemetry.regime === "COMPRESSED" ? 0.04 : 0;
    const breakoutChance = Math.min(0.92, profile.baseBreakoutChance + boost);
    const roll = Math.random();
    const callWonSim = roll < breakoutChance / 2;
    const putWonSim = !callWonSim && roll < breakoutChance;

    const upperBarrierStr = `+${telemetry.barrierOffset}`;
    const lowerBarrierStr = `-${telemetry.barrierOffset}`;

    inFlightRef.current = true;
    setBusy(true);
    try {
      const res = await executeBatchTrades(
        [
          {
            market,
            contract_type: "CALL",
            stake: legStakeToUse,
            duration: durationTicks,
            duration_unit: "t",
            barrier: upperBarrierStr,
            confirm_real: isReal ? confirmReal : false,
            bot_slug: "twin-execution",
            sim_win_prob: callWonSim ? 1 : 0,
            sim_payout_factor: Math.round((profile.callMult - 1) * 1000) / 1000,
          },
          {
            market,
            contract_type: "PUT",
            stake: legStakeToUse,
            duration: durationTicks,
            duration_unit: "t",
            barrier: lowerBarrierStr,
            confirm_real: isReal ? confirmReal : false,
            bot_slug: "twin-execution",
            sim_win_prob: putWonSim ? 1 : 0,
            sim_payout_factor: Math.round((profile.putMult - 1) * 1000) / 1000,
          },
        ],
        isReal ? confirmReal : false,
        "twin-execution"
      );

      const pairNetProfit = Math.round(res.total_profit * 100) / 100;
      const pairWon = pairNetProfit > 0;
      const nextPnl = Math.round((runtimeRef.current.sessionPnl + pairNetProfit) * 100) / 100;
      let nextStep = runtimeRef.current.step;
      let nextCumLoss = pairWon
        ? 0
        : Math.round((runtimeRef.current.cumPairLoss + Math.abs(pairNetProfit)) * 100) / 100;
      let nextLegStake = baseLegStake;
      let hitCapReset = false;

      if (recoveryStrategy === "fixed") {
        nextStep = 0;
        nextCumLoss = 0;
      } else if (recoveryStrategy === "martingale") {
        if (pairWon) {
          nextStep = 0;
          nextCumLoss = 0;
        } else if (nextStep + 1 > effectiveMaxSteps) {
          nextStep = 0;
          nextCumLoss = 0;
          nextLegStake = baseLegStake;
          hitCapReset = true;
        } else {
          nextStep += 1;
          if (useExactRecovery) {
            const nextPairNeeded = computeNextCumulativeRecoveryStake(
              basePairCost,
              nextCumLoss,
              netPairProfitFactor,
              MAX_DERIV_STAKE * 2
            );
            nextLegStake = Math.min(
              MAX_DERIV_STAKE,
              Math.max(baseLegStake, Math.ceil((nextPairNeeded / 2) * 100) / 100)
            );
          } else {
            nextLegStake = Math.min(
              MAX_DERIV_STAKE,
              Math.round(legStakeToUse * activeCustomMult * 100) / 100
            );
          }
        }
      } else {
        if (!pairWon || nextStep + 1 > effectiveMaxSteps) {
          nextStep = 0;
          nextCumLoss = 0;
        } else {
          nextStep += 1;
          nextLegStake = Math.min(
            MAX_DERIV_STAKE,
            Math.round(legStakeToUse * activeCustomMult * 100) / 100
          );
        }
      }
      if (hitCapReset) {
        addConsoleEntry({
          level: "warn",
          category: "trades",
          message: `Twin Execution reached Max Recovery Steps (${effectiveMaxSteps}) — leg stake reset safely to $${baseLegStake.toFixed(2)}.`,
        });
      }

      runtimeRef.current = {
        sessionPnl: nextPnl,
        cumPairLoss: nextCumLoss,
        step: nextStep,
        currentLegStake: nextLegStake,
      };
      setSessionPnl(nextPnl);
      setCumPairLoss(nextCumLoss);
      setRecoveryStep(nextStep);
      setCurrentLegStake(nextLegStake);

      const leg0Won = res.trades[0]?.status === "won";
      const leg1Won = res.trades[1]?.status === "won";
      const outcome: SettledPairRow["outcome"] = leg0Won
        ? "CALL_WIN"
        : leg1Won
          ? "PUT_WIN"
          : "TRAPPED_LOSS";
      const outcomeLabel = leg0Won
        ? `CALL (${upperBarrierStr}) Breakout`
        : leg1Won
          ? `PUT (${lowerBarrierStr}) Breakout`
          : "Corridor Trap (Both Expired)";

      seqRef.current += 1;
      const pairRowId = seqRef.current;
      setSettledPairs((prev) => [
        {
          id: pairRowId,
          time: new Date().toLocaleTimeString([], { hour12: false }),
          market,
          summary: outcomeLabel,
          pairCost: pairCostToUse,
          netProfit: pairNetProfit,
          outcome,
        },
        ...prev.slice(0, 49),
      ]);

      pushLog(
        `${pairWon ? "BREAKOUT WIN" : "CORRIDOR LOSS"} · ${market} · ${outcomeLabel} · Cost $${pairCostToUse.toFixed(
          2
        )} -> Net ${pairNetProfit >= 0 ? "+" : "-"}$${Math.abs(pairNetProfit).toFixed(2)}`,
        pairWon ? "win" : "loss"
      );

      addConsoleEntry({
        level: pairWon ? "success" : "warn",
        category: "trades",
        message: `[Twin Execution] ${market} Straddle -> ${outcomeLabel} (${
          pairNetProfit >= 0 ? "+" : ""
        }$${pairNetProfit.toFixed(2)})`,
      });

      if (nextPnl >= targetProfit) {
        setAutoRunning(false);
        setHaltReason(`Target Profit (+$${targetProfit.toFixed(2)}) reached`);
        pushLog(`Target Profit (+$${targetProfit.toFixed(2)}) reached! Straddle paused.`, "win");
      } else if (nextPnl <= -Math.abs(stopLoss)) {
        setAutoRunning(false);
        setHaltReason(`Stop Loss (-$${stopLoss.toFixed(2)}) triggered`);
        pushLog(`Stop Loss (-$${stopLoss.toFixed(2)}) reached. Engine halted safely.`, "warn");
      }
    } catch (err) {
      setAutoRunning(false);
      pushLog(err instanceof Error ? err.message : "Straddle execution failed", "warn");
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  }, [
    user,
    isReal,
    confirmReal,
    haltReason,
    legStakeInput,
    spot,
    telemetry.readyCount,
    telemetry.regime,
    telemetry.barrierOffset,
    profile,
    market,
    durationTicks,
    recoveryStrategy,
    effectiveMaxSteps,
    baseLegStake,
    basePairCost,
    useExactRecovery,
    netPairProfitFactor,
    activeCustomMult,
    targetProfit,
    stopLoss,
    pushLog,
    addConsoleEntry,
  ]);

  // Auto Straddle Loop
  const autoFnRef = useRef<(() => void) | null>(null);
  autoFnRef.current = () => {
    if (!autoRunning || haltReason || strategyTab !== "straddle" || inFlightRef.current) return;
    const now = Date.now();
    if (now - lastAutoFireTsRef.current < 3200) return;

    if (autoEntryRule === "compression") {
      if (telemetry.regime === "COMPRESSED") {
        lastAutoFireTsRef.current = now;
        void executeStraddlePair();
      }
    } else {
      lastAutoFireTsRef.current = now;
      void executeStraddlePair();
    }
  };

  useEffect(() => {
    if (!autoRunning) return;
    const timer = setInterval(() => {
      autoFnRef.current?.();
    }, 1000);
    return () => clearInterval(timer);
  }, [autoRunning]);

  async function fireCustomTwin(openConnectModal: () => void) {
    if (busy || inFlightRef.current) return;
    if (!user) {
      openConnectModal();
      return;
    }
    const sA = Number(legA.stake);
    const sB = Number(legB.stake);
    if (Number.isNaN(sA) || sA < 0.35 || Number.isNaN(sB) || sB < 0.35) {
      pushLog("Both custom legs require stake >= $0.35.", "warn");
      return;
    }
    for (const [label, leg] of [["Leg A", legA], ["Leg B", legB]] as const) {
      const dur = Math.round(Number(leg.duration) || 1);
      if (dur < 1 || dur > 10) {
        pushLog(`${label}: Tick duration must be between 1 and 10 ticks.`, "warn");
        return;
      }
      if (BARRIER_TYPES.has(leg.contract_type)) {
        const b = Math.round(Number(leg.barrier));
        if (Number.isNaN(b) || b < 0 || b > 9) {
          pushLog(`${label}: Digit barrier must be between 0 and 9.`, "warn");
          return;
        }
        if (leg.contract_type === "DIGITOVER" && b >= 9) {
          pushLog(`${label}: Digit Over requires barrier 0–8.`, "warn");
          return;
        }
        if (leg.contract_type === "DIGITUNDER" && b <= 0) {
          pushLog(`${label}: Digit Under requires barrier 1–9.`, "warn");
          return;
        }
      }
    }
    if (isReal && !confirmReal) {
      pushLog("Confirm real-account execution checkbox first.", "warn");
      return;
    }

    inFlightRef.current = true;
    setBusy(true);
    try {
      const res = await executeBatchTrades(
        [legA, legB].map((leg) => ({
          market: leg.market,
          contract_type: leg.contract_type,
          stake: Math.round(Number(leg.stake) * 100) / 100,
          duration: Math.max(1, Math.min(10, Math.round(Number(leg.duration) || 1))),
          duration_unit: "t",
          barrier: BARRIER_TYPES.has(leg.contract_type)
            ? String(Math.round(Number(leg.barrier) || 0))
            : undefined,
          confirm_real: isReal ? confirmReal : false,
          bot_slug: "twin-execution",
        })),
        isReal ? confirmReal : false,
        "twin-execution"
      );
      const nextPnl = Math.round((runtimeRef.current.sessionPnl + res.total_profit) * 100) / 100;
      runtimeRef.current.sessionPnl = nextPnl;
      setSessionPnl(nextPnl);

      seqRef.current += 1;
      const customPairId = seqRef.current;
      setSettledPairs((prev) => [
        {
          id: customPairId,
          time: new Date().toLocaleTimeString([], { hour12: false }),
          market: `${legA.market}+${legB.market}`,
          summary: `Custom Pair (${res.wins}/2 Won)`,
          pairCost: Math.round((sA + sB) * 100) / 100,
          netProfit: res.total_profit,
          outcome: "CUSTOM",
        },
        ...prev.slice(0, 49),
      ]);

      pushLog(
        `Custom Twin settled: ${res.wins}/2 won · Net ${res.total_profit >= 0 ? "+" : "-"}$${Math.abs(
          res.total_profit
        ).toFixed(2)}`,
        res.total_profit >= 0 ? "win" : "loss"
      );

      addConsoleEntry({
        level: res.total_profit >= 0 ? "success" : "warn",
        category: "trades",
        message: `Twin Execution Custom Pair: ${res.wins}/2 won · Net ${
          res.total_profit >= 0 ? "+" : ""
        }$${res.total_profit.toFixed(2)}`,
      });
    } catch (err) {
      pushLog(err instanceof Error ? err.message : "Custom twin execution failed", "warn");
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  }

  function handleResetSession() {
    setAutoRunning(false);
    setHaltReason(null);
    runtimeRef.current = {
      sessionPnl: 0,
      currentLegStake: baseLegStake,
      cumPairLoss: 0,
      step: 0,
    };
    setSessionPnl(0);
    setCumPairLoss(0);
    setRecoveryStep(0);
    setCurrentLegStake(baseLegStake);
    setSettledPairs([]);
    pushLog("Twin Execution session reset.", "info");
  }

  const callPayout = Math.round(currentLegStake * profile.callMult * 100) / 100;
  const putPayout = Math.round(currentLegStake * profile.putMult * 100) / 100;
  const estMinNet = Math.round((Math.min(callPayout, putPayout) - activePairCost) * 100) / 100;

  const polylinePath =
    telemetry.points.length > 1
      ? telemetry.points.map((p, idx) => `${idx === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`).join(" ")
      : "";

  const renderCustomLegCard = (
    title: string,
    accentClass: string,
    leg: LegConfig,
    setLeg: (next: LegConfig) => void
  ) => (
    <div
      className="space-y-4 rounded-2xl border p-5"
      style={{ backgroundColor: "var(--ti-bg-surface)", borderColor: "var(--ti-border-subtle)" }}
    >
      <div className="flex items-center justify-between">
        <h2 className="text-sm font-extrabold">{title}</h2>
        <span className={`rounded-md px-2 py-0.5 text-[10px] font-bold ${accentClass}`}>
          SIMULTANEOUS
        </span>
      </div>

      <div className="grid grid-cols-2 gap-3 text-xs">
        <div>
          <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">Market</label>
          <select
            value={leg.market}
            onChange={(e) => setLeg({ ...leg, market: e.target.value })}
            className="w-full rounded-xl border px-3 py-2 font-semibold outline-none"
            style={{
              borderColor: "var(--ti-border-strong)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            {SUPPORTED_MARKETS.map((m) => (
              <option key={m.symbol} value={m.symbol}>
                {m.label}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">Contract</label>
          <select
            value={leg.contract_type}
            onChange={(e) => setLeg({ ...leg, contract_type: e.target.value as ContractKind })}
            className="w-full rounded-xl border px-3 py-2 font-semibold outline-none"
            style={{
              borderColor: "var(--ti-border-strong)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          >
            <option value="DIGITOVER">Digit Over</option>
            <option value="DIGITUNDER">Digit Under</option>
            <option value="DIGITDIFF">Digit Differs</option>
            <option value="DIGITMATCH">Digit Matches</option>
            <option value="DIGITEVEN">Digit Even</option>
            <option value="DIGITODD">Digit Odd</option>
            <option value="CALL">Rise (CALL)</option>
            <option value="PUT">Fall (PUT)</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-3 gap-2.5 text-xs">
        <div>
          <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">Stake ($)</label>
          <input
            type="number"
            min="0.35"
            step="0.1"
            value={leg.stake}
            onChange={(e) => setLeg({ ...leg, stake: e.target.value })}
            className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold outline-none"
            style={{
              borderColor: "var(--ti-border-strong)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">Ticks (1–10)</label>
          <input
            type="number"
            min="1"
            max="10"
            value={leg.duration}
            onChange={(e) => setLeg({ ...leg, duration: e.target.value })}
            className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold outline-none"
            style={{
              borderColor: "var(--ti-border-strong)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] text-[var(--ti-text-secondary)]">
            Barrier (0–9)
          </label>
          <input
            type="number"
            min="0"
            max="9"
            disabled={!BARRIER_TYPES.has(leg.contract_type)}
            value={leg.barrier}
            onChange={(e) => setLeg({ ...leg, barrier: e.target.value })}
            className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold outline-none disabled:opacity-40"
            style={{
              borderColor: "var(--ti-border-strong)",
              backgroundColor: "var(--ti-bg-elevated)",
            }}
          />
        </div>
      </div>
    </div>
  );

  return (
    <WorkspaceShell>
      {({ openConnectModal }) => {
        openModalRef.current = openConnectModal;
        return (
          <div className="space-y-5">
            {/* Top Header + Luminous HUD */}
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
                    <GitFork className="h-5 w-5 text-[var(--ti-accent-primary)]" />
                    <h1 className="text-xl font-extrabold tracking-tight">Twin Execution</h1>
                    <span
                      className="rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide"
                      style={{
                        backgroundColor: "var(--ti-accent-glow)",
                        color: "var(--ti-accent-primary)",
                      }}
                    >
                      STRADDLE BREAKOUT ENGINE
                    </span>
                    <HelpTipButton topic={BOT_HELP_TOPICS.twinExecution} label="How it works" />
                  </div>
                  <p className="text-xs text-[var(--ti-text-secondary)]">
                    Dual-barrier CALL/PUT volatility compression straddle and synchronized twin-leg execution.
                  </p>
                </div>
              </div>

              <SessionPnlHud
                botSlug="twin-execution"
                botTitle="Twin Execution"
                sessionPnl={sessionPnl}
                balance={activeBalance}
                connected={Boolean(user)}
                isAutoRunning={autoRunning}
              />
            </div>

            {/* Strategy Selector + Market Bar */}
            <div
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-3.5 py-2.5 shadow-sm"
              style={{
                borderColor: "var(--ti-border-subtle)",
                backgroundColor: "var(--ti-bg-surface)",
              }}
            >
              <div className="flex flex-wrap items-center gap-2">
                <div
                  className="inline-flex rounded-xl border p-0.5"
                  style={{
                    borderColor: "var(--ti-border-subtle)",
                    backgroundColor: "var(--ti-bg-elevated)",
                  }}
                >
                  {(
                    [
                      { id: "straddle", label: "Volatility Straddle (±Barrier)" },
                      { id: "custom", label: "Custom Twin Legs" },
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      disabled={autoRunning}
                      onClick={() => setStrategyTab(t.id)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-extrabold transition cursor-pointer disabled:opacity-50 ${
                        strategyTab === t.id
                          ? "bg-gradient-to-r from-[#FF6B35] to-[#FF5416] text-white shadow-sm"
                          : "text-[var(--ti-text-secondary)] hover:text-[var(--ti-text-primary)]"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>

                {strategyTab === "straddle" && (
                  <div
                    className="inline-flex rounded-xl border p-0.5"
                    style={{
                      borderColor: "var(--ti-border-subtle)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  >
                    {(["1s", "2s"] as const).map((sp) => (
                      <button
                        key={sp}
                        type="button"
                        disabled={autoRunning}
                        onClick={() => {
                          setMarketSpeed(sp);
                          setMarket(MARKET_BUTTONS[sp][4].symbol);
                        }}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-extrabold transition cursor-pointer disabled:opacity-50 ${
                          marketSpeed === sp
                            ? "bg-[var(--ti-accent-primary)] text-white"
                            : "text-[var(--ti-text-muted)] hover:text-[var(--ti-text-primary)]"
                        }`}
                      >
                        Vol {sp}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {strategyTab === "straddle" && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {MARKET_BUTTONS[marketSpeed].map((m) => (
                    <button
                      key={m.symbol}
                      type="button"
                      disabled={autoRunning}
                      onClick={() => setMarket(m.symbol)}
                      className={`rounded-xl border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer disabled:opacity-50 ${
                        market === m.symbol
                          ? "border-[#FF5416] bg-[#FF5416] text-white shadow-sm"
                          : "text-[var(--ti-text-secondary)] hover:border-[#FF5416]/60"
                      }`}
                      style={
                        market === m.symbol
                          ? undefined
                          : {
                              borderColor: "var(--ti-border-strong)",
                              backgroundColor: "var(--ti-bg-elevated)",
                            }
                      }
                    >
                      {m.shortLabel}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {haltReason && (
              <div
                className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs font-bold"
                style={{
                  borderColor: "var(--ti-warning)",
                  backgroundColor: "var(--ti-warning-soft)",
                  color: "var(--ti-warning)",
                }}
              >
                <div className="flex items-center gap-2">
                  <ShieldAlert className="h-4 w-4 shrink-0" />
                  <span>{haltReason} — Reset Session to re-arm Straddle Engine.</span>
                </div>
                <button
                  type="button"
                  onClick={handleResetSession}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5416] px-3 py-1.5 text-white hover:brightness-110 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Start New Session</span>
                </button>
              </div>
            )}

            {strategyTab === "straddle" ? (
              <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
                {/* Left 7 Cols: Dual-Barrier Corridor SVG + Compression Gauge + Leg Breakdown */}
                <div className="space-y-5 lg:col-span-7">
                  {/* Live Dual-Barrier Corridor Telemetry */}
                  <div
                    className="rounded-2xl border p-4 space-y-3"
                    style={{
                      borderColor: "var(--ti-border-subtle)",
                      backgroundColor: "var(--ti-bg-surface)",
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="font-mono-num text-base font-black text-[var(--ti-text-primary)]">
                            {spot !== null ? spot.toFixed(pipSize) : "--.--"}
                          </span>
                          <span
                            className="rounded-md px-2 py-0.5 font-mono-num text-[10px] font-extrabold"
                            style={{
                              backgroundColor: "var(--ti-bg-elevated)",
                              color: "var(--ti-text-secondary)",
                            }}
                          >
                            {market} &middot; {durationTicks}T Straddle
                          </span>
                        </div>
                        <span className="text-[11px] text-[var(--ti-text-muted)]">
                          Dual-Barrier Breakout Corridor (±{telemetry.barrierOffset} offset)
                        </span>
                      </div>

                      {/* Compression State Badge */}
                      <div className="flex items-center gap-2">
                        <span
                          className="inline-flex items-center gap-1.5 rounded-xl border px-3 py-1 font-mono-num text-[11px] font-extrabold"
                          style={{
                            borderColor:
                              telemetry.regime === "COMPRESSED"
                                ? "var(--ti-profit)"
                                : telemetry.regime === "EXPANDING"
                                  ? "#FF5416"
                                  : "var(--ti-border-strong)",
                            backgroundColor:
                              telemetry.regime === "COMPRESSED"
                                ? "var(--ti-profit-soft)"
                                : telemetry.regime === "EXPANDING"
                                  ? "var(--ti-accent-glow)"
                                  : "var(--ti-bg-elevated)",
                            color:
                              telemetry.regime === "COMPRESSED"
                                ? "var(--ti-profit)"
                                : telemetry.regime === "EXPANDING"
                                  ? "#FF5416"
                                  : "var(--ti-text-secondary)",
                          }}
                        >
                          <span
                            className={`h-2 w-2 rounded-full ${
                              wsStatus === "live" ? "animate-pulse" : ""
                            }`}
                            style={{
                              backgroundColor:
                                telemetry.regime === "COMPRESSED"
                                  ? "var(--ti-profit)"
                                  : telemetry.regime === "EXPANDING"
                                    ? "#FF5416"
                                    : "#F59E0B",
                            }}
                          />
                          <span>
                            {telemetry.regime === "COMPRESSED"
                              ? `COMPRESSED ${telemetry.compressionPct}% · PRIME BREAKOUT`
                              : telemetry.regime === "EXPANDING"
                                ? `EXPANDING ${telemetry.compressionPct}% · IMPULSE`
                                : `NEUTRAL ${telemetry.compressionPct}% · WATCHING`}
                          </span>
                        </span>
                      </div>
                    </div>

                    {/* SVG Straddle Corridor Plot */}
                    <div
                      className="relative overflow-hidden rounded-xl border p-2"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      {telemetry.points.length >= 2 ? (
                        <svg viewBox="0 0 540 180" className="h-44 w-full">
                          {/* Neutral Trap Zone Fill between +Barrier and -Barrier */}
                          <rect
                            x="12"
                            y={Math.min(telemetry.upperY, telemetry.lowerY)}
                            width="516"
                            height={Math.max(4, Math.abs(telemetry.lowerY - telemetry.upperY))}
                            fill="rgba(255, 84, 22, 0.08)"
                          />

                          {/* Upper CALL Barrier Line */}
                          <line
                            x1="12"
                            y1={telemetry.upperY}
                            x2="528"
                            y2={telemetry.upperY}
                            stroke="var(--ti-profit)"
                            strokeWidth="1.5"
                            strokeDasharray="5 4"
                          />
                          <text
                            x="18"
                            y={Math.max(12, telemetry.upperY - 4)}
                            fill="var(--ti-profit)"
                            fontSize="10"
                            fontWeight="700"
                          >
                            CALL +{telemetry.barrierOffset} ({telemetry.upperBarrier.toFixed(pipSize)})
                          </text>

                          {/* Lower PUT Barrier Line */}
                          <line
                            x1="12"
                            y1={telemetry.lowerY}
                            x2="528"
                            y2={telemetry.lowerY}
                            stroke="var(--ti-danger)"
                            strokeWidth="1.5"
                            strokeDasharray="5 4"
                          />
                          <text
                            x="18"
                            y={Math.min(175, telemetry.lowerY + 12)}
                            fill="var(--ti-danger)"
                            fontSize="10"
                            fontWeight="700"
                          >
                            PUT -{telemetry.barrierOffset} ({telemetry.lowerBarrier.toFixed(pipSize)})
                          </text>

                          {/* Live Price Path */}
                          <path
                            d={polylinePath}
                            fill="none"
                            stroke="#FF5416"
                            strokeWidth="2.2"
                            strokeLinejoin="round"
                            strokeLinecap="round"
                          />

                          {/* Latest Spot Dot */}
                          {telemetry.points[telemetry.points.length - 1] && (
                            <circle
                              cx={telemetry.points[telemetry.points.length - 1].x}
                              cy={telemetry.points[telemetry.points.length - 1].y}
                              r="4.5"
                              fill="#FF5416"
                              stroke="#ffffff"
                              strokeWidth="1.5"
                            />
                          )}
                        </svg>
                      ) : (
                        <div className="flex h-44 items-center justify-center text-xs text-[var(--ti-text-muted)]">
                          Syncing live tick history for {market}... ({telemetry.readyCount}/15)
                        </div>
                      )}
                    </div>

                    {/* 3-Card Dual-Leg Payoff Blueprint */}
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 text-xs">
                      <div
                        className="rounded-xl border p-3"
                        style={{
                          borderColor: "var(--ti-profit)",
                          backgroundColor: "var(--ti-bg-elevated)",
                        }}
                      >
                        <span className="block text-[10px] font-extrabold uppercase text-[var(--ti-profit)]">
                          Upper Leg · CALL
                        </span>
                        <div className="mt-1 flex items-baseline justify-between font-mono-num">
                          <span className="text-[var(--ti-text-secondary)]">
                            +{telemetry.barrierOffset}
                          </span>
                          <strong className="text-sm font-black text-[var(--ti-text-primary)]">
                            ${callPayout.toFixed(2)} ({profile.callMult.toFixed(2)}×)
                          </strong>
                        </div>
                      </div>

                      <div
                        className="rounded-xl border p-3"
                        style={{
                          borderColor: "var(--ti-danger)",
                          backgroundColor: "var(--ti-bg-elevated)",
                        }}
                      >
                        <span className="block text-[10px] font-extrabold uppercase text-[var(--ti-danger)]">
                          Lower Leg · PUT
                        </span>
                        <div className="mt-1 flex items-baseline justify-between font-mono-num">
                          <span className="text-[var(--ti-text-secondary)]">
                            -{telemetry.barrierOffset}
                          </span>
                          <strong className="text-sm font-black text-[var(--ti-text-primary)]">
                            ${putPayout.toFixed(2)} ({profile.putMult.toFixed(2)}×)
                          </strong>
                        </div>
                      </div>

                      <div
                        className="rounded-xl border p-3"
                        style={{
                          borderColor: "var(--ti-border-strong)",
                          backgroundColor: "var(--ti-bg-elevated)",
                        }}
                      >
                        <span className="block text-[10px] font-extrabold uppercase text-[var(--ti-text-muted)]">
                          Breakout Net Profit
                        </span>
                        <div className="mt-1 flex items-baseline justify-between font-mono-num">
                          <span className="text-[var(--ti-text-secondary)]">
                            Cost ${activePairCost.toFixed(2)}
                          </span>
                          <strong
                            className="text-sm font-black"
                            style={{ color: "var(--ti-profit)" }}
                          >
                            +${estMinNet.toFixed(2)}
                          </strong>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Activity Log & Settled Straddles Ledger */}
                  <div
                    className="rounded-2xl border overflow-hidden"
                    style={{
                      borderColor: "var(--ti-border-subtle)",
                      backgroundColor: "var(--ti-bg-surface)",
                    }}
                  >
                    <div
                      className="flex items-center justify-between border-b px-4 py-2.5"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      <div className="flex items-center gap-2">
                        <Activity className="h-4 w-4 text-[var(--ti-accent-primary)]" />
                        <span className="text-xs font-extrabold">Straddle Execution Feed</span>
                      </div>
                      <div
                        className="inline-flex rounded-xl border p-0.5"
                        style={{
                          borderColor: "var(--ti-border-subtle)",
                          backgroundColor: "var(--ti-bg-surface)",
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => setConsoleTab("activity")}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                            consoleTab === "activity"
                              ? "bg-[var(--ti-accent-primary)] text-white"
                              : "text-[var(--ti-text-secondary)]"
                          }`}
                        >
                          Activity Log
                        </button>
                        <button
                          type="button"
                          onClick={() => setConsoleTab("pairs")}
                          className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${
                            consoleTab === "pairs"
                              ? "bg-[var(--ti-accent-primary)] text-white"
                              : "text-[var(--ti-text-secondary)]"
                          }`}
                        >
                          Settled Pairs ({settledPairs.length})
                        </button>
                      </div>
                    </div>

                    <div className="max-h-[260px] min-h-[190px] overflow-y-auto p-3.5 text-xs">
                      {consoleTab === "activity" ? (
                        <div className="space-y-1.5 font-mono-num text-[11px]">
                          {activityLogs.map((entry) => (
                            <div key={entry.id} className="flex items-start gap-2 leading-relaxed">
                              <span className="shrink-0 text-[var(--ti-text-muted)]">
                                [{entry.time}]
                              </span>
                              <span
                                style={{
                                  color:
                                    entry.tone === "win"
                                      ? "var(--ti-profit)"
                                      : entry.tone === "loss"
                                        ? "var(--ti-danger)"
                                        : entry.tone === "warn"
                                          ? "var(--ti-warning)"
                                          : "var(--ti-text-primary)",
                                }}
                              >
                                {entry.text}
                              </span>
                            </div>
                          ))}
                        </div>
                      ) : settledPairs.length === 0 ? (
                        <div className="flex h-40 items-center justify-center text-xs text-[var(--ti-text-muted)]">
                          No straddle pairs settled yet. Execute Manual or start Auto Straddle.
                        </div>
                      ) : (
                        <div className="space-y-1.5">
                          {settledPairs.map((pair) => (
                            <div
                              key={pair.id}
                              className="flex items-center justify-between rounded-xl border px-3 py-2 font-mono-num text-[11px]"
                              style={{
                                borderColor: "var(--ti-border-subtle)",
                                backgroundColor: "var(--ti-bg-elevated)",
                              }}
                            >
                              <div className="flex items-center gap-2.5">
                                <span className="text-[var(--ti-text-muted)]">{pair.time}</span>
                                <span className="font-extrabold text-[var(--ti-text-primary)]">
                                  {pair.market}
                                </span>
                                <span className="rounded bg-[var(--ti-bg-surface)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--ti-text-secondary)]">
                                  {pair.summary}
                                </span>
                              </div>
                              <span
                                className="font-extrabold"
                                style={{
                                  color:
                                    pair.netProfit >= 0 ? "var(--ti-profit)" : "var(--ti-danger)",
                                }}
                              >
                                {pair.netProfit >= 0 ? "+" : "-"}$
                                {Math.abs(pair.netProfit).toFixed(2)}
                              </span>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Right 5 Cols: Execution Ticket, Risk Tier & Smart Recovery */}
                <aside className="lg:col-span-5">
                  <div
                    className="rounded-2xl border p-4 space-y-3.5"
                    style={{
                      borderColor: "var(--ti-border-subtle)",
                      backgroundColor: "var(--ti-bg-surface)",
                    }}
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <TrendingUp className="h-4 w-4 text-[var(--ti-accent-primary)]" />
                        <h2 className="text-sm font-extrabold">Straddle Ticket &amp; Risk Guard</h2>
                        <HelpTipButton
                          topic={BOT_HELP_TOPICS.twinExecution}
                          ariaLabel="Explain Straddle Ticket & Risk Guard"
                        />
                      </div>
                      <button
                        type="button"
                        onClick={handleResetSession}
                        className="inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-[10.5px] font-bold text-[var(--ti-text-secondary)] hover:border-[var(--ti-warning)] hover:text-[var(--ti-warning)] cursor-pointer"
                        style={{
                          borderColor: "var(--ti-border-subtle)",
                          backgroundColor: "var(--ti-bg-elevated)",
                        }}
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Reset</span>
                      </button>
                    </div>

                    {/* Manual vs Auto Straddle */}
                    <div
                      className="grid grid-cols-2 gap-1 rounded-xl border p-1"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      <button
                        type="button"
                        disabled={autoRunning}
                        onClick={() => setExecTab("manual")}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold transition cursor-pointer disabled:opacity-50 ${
                          execTab === "manual"
                            ? "bg-gradient-to-r from-[#FF6B35] to-[#FF5416] text-white shadow-sm"
                            : "text-[var(--ti-text-secondary)]"
                        }`}
                      >
                        <Hand className="h-3.5 w-3.5" />
                        <span>Manual</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setExecTab("auto")}
                        className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold transition cursor-pointer ${
                          execTab === "auto"
                            ? "bg-gradient-to-r from-[#FF6B35] to-[#FF5416] text-white shadow-sm"
                            : "text-[var(--ti-text-secondary)]"
                        }`}
                      >
                        <Flame className="h-3.5 w-3.5" />
                        <span>Auto Straddle</span>
                      </button>
                    </div>

                    {/* Risk Level Cards */}
                    <div>
                      <label className="mb-1 block text-[10.5px] font-semibold text-[var(--ti-text-secondary)]">
                        Breakout Corridor Risk Tier
                      </label>
                      <div className="grid grid-cols-3 gap-2">
                        {(["low", "balanced", "high"] as const).map((tier) => {
                          const meta = RISK_PROFILES[tier];
                          const active = riskTier === tier;
                          return (
                            <button
                              key={tier}
                              type="button"
                              disabled={autoRunning}
                              onClick={() => setRiskTier(tier)}
                              className={`flex flex-col items-center justify-center rounded-xl border px-2 py-2 text-center transition cursor-pointer disabled:opacity-50 ${
                                active
                                  ? "border-[#FF5416] bg-gradient-to-r from-[#FF6B35] to-[#FF5416] text-white shadow-sm"
                                  : "hover:border-[#FF5416]/60 text-[var(--ti-text-secondary)] hover:text-[var(--ti-text-primary)]"
                              }`}
                              style={
                                active
                                  ? undefined
                                  : {
                                      borderColor: "var(--ti-border-strong)",
                                      backgroundColor: "var(--ti-bg-elevated)",
                                    }
                              }
                            >
                              <span className="text-[11px] font-extrabold">{meta.label}</span>
                              <span
                                className={`font-mono-num mt-0.5 text-[9.5px] font-bold ${
                                  active ? "text-white/90" : "text-[var(--ti-text-muted)]"
                                }`}
                              >
                                {meta.callMult.toFixed(2)}×
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {/* Stake Per Leg & Duration */}
                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      <div>
                        <div className="mb-1 flex items-center justify-between">
                          <label className="text-[10.5px] font-semibold text-[var(--ti-text-secondary)]">
                            Stake / Leg ($)
                          </label>
                          <span className="font-mono-num text-[9.5px] font-bold text-[var(--ti-text-muted)]">
                            Pair: ${basePairCost.toFixed(2)}
                          </span>
                        </div>
                        <div
                          className="flex items-center justify-between rounded-xl border px-1.5 py-1"
                          style={{
                            borderColor: "var(--ti-border-strong)",
                            backgroundColor: "var(--ti-bg-elevated)",
                          }}
                        >
                          <button
                            type="button"
                            disabled={autoRunning}
                            onClick={() =>
                              setLegStakeInput(
                                String(Math.max(0.35, Math.round((baseLegStake - 0.5) * 100) / 100))
                              )
                            }
                            className="rounded-md p-1 text-[var(--ti-text-secondary)] cursor-pointer disabled:opacity-40"
                            aria-label="Decrease leg stake"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <input
                            type="number"
                            min="0.35"
                            max="2500"
                            step="0.5"
                            disabled={autoRunning}
                            value={legStakeInput}
                            onChange={(e) => setLegStakeInput(e.target.value)}
                            className="font-mono-num w-14 bg-transparent text-center font-extrabold outline-none"
                          />
                          <button
                            type="button"
                            disabled={autoRunning}
                            onClick={() =>
                              setLegStakeInput(
                                String(Math.min(2500, Math.round((baseLegStake + 0.5) * 100) / 100))
                              )
                            }
                            className="rounded-md p-1 text-[var(--ti-text-secondary)] cursor-pointer disabled:opacity-40"
                            aria-label="Increase leg stake"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-[10.5px] font-semibold text-[var(--ti-text-secondary)]">
                          Expiry Ticks
                        </label>
                        <div
                          className="grid grid-cols-3 gap-1 rounded-xl border p-1"
                          style={{
                            borderColor: "var(--ti-border-subtle)",
                            backgroundColor: "var(--ti-bg-elevated)",
                          }}
                        >
                          {[5, 7, 10].map((t) => (
                            <button
                              key={t}
                              type="button"
                              disabled={autoRunning}
                              onClick={() => setDurationTicks(t)}
                              className={`rounded-lg py-1 font-mono-num text-[11px] font-bold transition cursor-pointer disabled:opacity-50 ${
                                durationTicks === t
                                  ? "bg-[var(--ti-accent-primary)] text-white"
                                  : "text-[var(--ti-text-secondary)]"
                              }`}
                            >
                              {t}T
                            </button>
                          ))}
                        </div>
                      </div>
                    </div>

                    {/* TP & SL */}
                    <div className="grid grid-cols-2 gap-2.5 text-xs">
                      <div>
                        <label className="mb-1 block text-[10.5px] font-semibold text-[var(--ti-text-secondary)]">
                          Target Profit ($)
                        </label>
                        <input
                          type="number"
                          min="0.5"
                          step="1"
                          disabled={autoRunning}
                          value={tpInput}
                          onChange={(e) => setTpInput(e.target.value)}
                          className="font-mono-num w-full rounded-xl border px-3 py-1.5 font-bold text-[var(--ti-profit)] outline-none"
                          style={{
                            borderColor: "var(--ti-border-strong)",
                            backgroundColor: "var(--ti-bg-elevated)",
                          }}
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[10.5px] font-semibold text-[var(--ti-text-secondary)]">
                          Stop Loss ($)
                        </label>
                        <input
                          type="number"
                          min="0.5"
                          step="1"
                          disabled={autoRunning}
                          value={slInput}
                          onChange={(e) => setSlInput(e.target.value)}
                          className="font-mono-num w-full rounded-xl border px-3 py-1.5 font-bold text-[var(--ti-danger)] outline-none"
                          style={{
                            borderColor: "var(--ti-border-strong)",
                            backgroundColor: "var(--ti-bg-elevated)",
                          }}
                        />
                      </div>
                    </div>

                    {execTab === "auto" && (
                      <div>
                        <label className="mb-1 block text-[10.5px] font-semibold text-[var(--ti-text-secondary)]">
                          Auto Firing Rule
                        </label>
                        <div className="grid grid-cols-2 gap-2">
                          {(
                            [
                              { id: "compression", label: "Wait for Compression" },
                              { id: "continuous", label: "Continuous (Every 3.5s)" },
                            ] as const
                          ).map((rule) => {
                            const active = autoEntryRule === rule.id;
                            return (
                              <button
                                key={rule.id}
                                type="button"
                                disabled={autoRunning}
                                onClick={() => setAutoEntryRule(rule.id)}
                                className={`rounded-xl border px-2 py-2 text-[11px] font-extrabold transition cursor-pointer disabled:opacity-50 ${
                                  active
                                    ? "border-[#FF5416] bg-gradient-to-r from-[#FF6B35] to-[#FF5416] text-white shadow-sm"
                                    : "hover:border-[#FF5416]/60 text-[var(--ti-text-secondary)]"
                                }`}
                                style={
                                  active
                                    ? undefined
                                    : {
                                        borderColor: "var(--ti-border-strong)",
                                        backgroundColor: "var(--ti-bg-elevated)",
                                      }
                                }
                              >
                                {rule.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}

                    {/* Recovery Strategy Toggle */}
                    <div className="grid grid-cols-3 gap-1.5">
                      {(
                        [
                          { id: "martingale", label: "Martingale" },
                          { id: "fixed", label: "Fixed" },
                          { id: "anti_martingale", label: "Anti-Mart" },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={autoRunning}
                          onClick={() => setRecoveryStrategy(opt.id)}
                          className="rounded-xl border py-1.5 text-[11px] font-bold transition cursor-pointer disabled:opacity-50"
                          style={
                            recoveryStrategy === opt.id
                              ? {
                                  borderColor: "#FF5416",
                                  backgroundColor: "var(--ti-accent-glow)",
                                  color: "var(--ti-accent-primary)",
                                }
                              : {
                                  borderColor: "var(--ti-border-subtle)",
                                  backgroundColor: "var(--ti-bg-elevated)",
                                  color: "var(--ti-text-secondary)",
                                }
                          }
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>

                    <SmartRecoveryControl
                      strategy={recoveryStrategy}
                      baseStake={basePairCost}
                      profitFactor={netPairProfitFactor}
                      multiplierInput={multInput}
                      onMultiplierChange={(val, isAuto) => {
                        setAutoMatchMult(isAuto);
                        setMultInput(val);
                      }}
                      autoMatch={autoMatchMult}
                      maxStepsInput={maxStepsInput}
                      onMaxStepsChange={setMaxStepsInput}
                      disabled={autoRunning}
                    />

                    {recoveryStep > 0 && (
                      <div
                        className="flex items-center justify-between rounded-xl border px-3 py-2 font-mono-num text-[11px] font-bold"
                        style={{
                          borderColor: "var(--ti-warning)",
                          backgroundColor: "var(--ti-warning-soft)",
                          color: "var(--ti-warning)",
                        }}
                      >
                        <span>
                          Recovery Step {recoveryStep} &middot; Loss Pool ${cumPairLoss.toFixed(2)}
                        </span>
                        <span>Next: ${activePairCost.toFixed(2)}</span>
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
                          disabled={autoRunning}
                          onChange={(e) => setConfirmReal(e.target.checked)}
                          className="mt-0.5 accent-[#FF5416]"
                        />
                        <span>
                          Confirm real-money dual execution on{" "}
                          <strong>{user?.active_account?.login_id}</strong>
                        </span>
                      </label>
                    )}

                    {execTab === "manual" ? (
                      <button
                        type="button"
                        disabled={busy || Boolean(haltReason)}
                        onClick={() => void executeStraddlePair()}
                        className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6B35] via-[#FF5416] to-[#DC2626] py-3 text-xs font-extrabold text-white shadow-[0_10px_24px_-8px_rgba(255,84,22,0.55)] transition hover:brightness-110 cursor-pointer disabled:opacity-50"
                      >
                        {busy ? (
                          <Loader2 className="h-4 w-4 animate-spin" />
                        ) : (
                          <Zap className="h-4 w-4" />
                        )}
                        <span>
                          Execute Twin Straddle (${activePairCost.toFixed(2)} Pair)
                        </span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          if (autoRunning) {
                            setAutoRunning(false);
                            return;
                          }
                          if (!user) {
                            openConnectModal();
                            return;
                          }
                          if (haltReason) {
                            pushLog(`Engine halted (${haltReason}). Reset session first.`, "warn");
                            return;
                          }
                          const parsedLeg = Number(legStakeInput);
                          const parsedTp = Number(tpInput);
                          const parsedSl = Number(slInput);
                          if (Number.isNaN(parsedLeg) || parsedLeg < 0.35 || parsedLeg > 2500) {
                            pushLog("Stake / Leg must be between $0.35 and $2,500.", "warn");
                            return;
                          }
                          if (Number.isNaN(parsedTp) || parsedTp < 0.5 || Number.isNaN(parsedSl) || parsedSl < 0.5) {
                            pushLog("Target Profit and Stop Loss must be at least $0.50.", "warn");
                            return;
                          }
                          if (isReal && !confirmReal) {
                            pushLog("Confirm real-account execution checkbox first.", "warn");
                            return;
                          }
                          lastAutoFireTsRef.current = 0;
                          setAutoRunning(true);
                        }}
                        className={`inline-flex w-full items-center justify-center gap-2 rounded-xl py-3 text-xs font-extrabold transition cursor-pointer ${
                          autoRunning
                            ? "border border-[var(--ti-danger)] bg-[var(--ti-danger-soft)] text-[var(--ti-danger)]"
                            : "bg-gradient-to-r from-[#FF6B35] via-[#FF5416] to-[#DC2626] text-white shadow-[0_10px_24px_-8px_rgba(255,84,22,0.55)] hover:brightness-110"
                        }`}
                      >
                        {autoRunning ? (
                          <>
                            <Loader2 className="h-4 w-4 animate-spin" />
                            <span>
                              Stop Auto Straddle (
                              {autoEntryRule === "compression"
                                ? telemetry.regime === "COMPRESSED"
                                  ? "Firing Compression"
                                  : "Scanning Compression..."
                                : "Continuous"}
                              )
                            </span>
                          </>
                        ) : (
                          <>
                            <Flame className="h-4 w-4" />
                            <span>Start Auto Straddle</span>
                          </>
                        )}
                      </button>
                    )}
                  </div>
                </aside>
              </div>
            ) : (
              /* Custom Twin Pair Mode (Paired Independent Legs) */
              <div className="space-y-4">
                <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
                  {renderCustomLegCard(
                    "Leg A — Primary Setup",
                    "bg-emerald-500/15 text-emerald-400",
                    legA,
                    setLegA
                  )}
                  {renderCustomLegCard(
                    "Leg B — Paired Setup",
                    "bg-sky-500/15 text-sky-400",
                    legB,
                    setLegB
                  )}
                </div>

                <div
                  className="flex flex-col gap-3 rounded-2xl border p-5 sm:flex-row sm:items-center sm:justify-between"
                  style={{
                    backgroundColor: "var(--ti-bg-surface)",
                    borderColor: "var(--ti-border-subtle)",
                  }}
                >
                  <div className="space-y-1.5">
                    <p className="text-xs font-semibold text-[var(--ti-text-secondary)]">
                      Combined Pair Exposure:{" "}
                      <strong className="font-mono-num text-[var(--ti-text-primary)]">
                        ${((Number(legA.stake) || 0) + (Number(legB.stake) || 0)).toFixed(2)}
                      </strong>
                    </p>
                    {isReal && (
                      <label className="flex cursor-pointer items-center gap-2 text-[11px] text-[var(--ti-warning)]">
                        <input
                          type="checkbox"
                          checked={confirmReal}
                          onChange={(e) => setConfirmReal(e.target.checked)}
                          className="accent-[#FF5416]"
                        />
                        <span>
                          Confirm real-money dual execution on {user?.active_account?.login_id}
                        </span>
                      </label>
                    )}
                  </div>

                  <button
                    type="button"
                    disabled={busy}
                    onClick={() => void fireCustomTwin(openConnectModal)}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6B35] via-[#FF5416] to-[#DC2626] px-6 py-3 text-sm font-extrabold text-white shadow-[0_10px_24px_-8px_rgba(255,84,22,0.55)] transition hover:brightness-110 cursor-pointer disabled:opacity-50"
                  >
                    {busy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Zap className="h-4 w-4" />
                    )}
                    <span>Fire Custom Twin Legs</span>
                  </button>
                </div>
              </div>
            )}

            <TradeJournalPanel botSlug="twin-execution" botTitle="Twin Execution" />
          </div>
        );
      }}
    </WorkspaceShell>
  );
}
