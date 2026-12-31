"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  Clock,
  Crosshair,
  Flame,
  Layers,
  RotateCcw,
  Shield,
  ShieldAlert,
  Square,
  Zap,
} from "lucide-react";
import { executeInstantTrade, type ContractKind } from "@/services/botApi";
import { publicMarketSocket } from "@/services/publicMarketSocket";
import {
  computeMaxFeasibleSteps,
  computeNextCumulativeRecoveryStake,
  getContractProfitFactor,
  getSuggestedMultiplier,
  MAX_DERIV_STAKE,
  MAX_RECOVERY_STEPS_UI,
} from "@/lib/recoveryMath";
import { useShallow } from "zustand/react/shallow";
import { useAuthStore } from "@/stores/authStore";
import { useConsoleStore } from "@/stores/consoleStore";
import { useTickStore } from "@/stores/tickStore";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { SessionPnlHud } from "@/components/trading/SessionPnlHud";
import { SmartRecoveryControl } from "@/components/trading/SmartRecoveryControl";
import { HelpTipButton } from "@/components/trading/BotHelpModal";
import { BOT_HELP_TOPICS } from "@/components/trading/botHelpTopics";
import { TradeJournalPanel } from "@/components/trading/TradeJournalPanel";

type SniperStrategyId =
  | "rf_rotation"
  | "rf_zigzag"
  | "eo_rotation"
  | "eo_zigzag"
  | "ou_rotation"
  | "ou_zigzag"
  | "diff_rotation";

type StageRotateRule = "always" | "if_win" | "if_loss";
type RecoveryStrategy = "fixed" | "martingale" | "anti_martingale";
type MaxLevelAction = "stop" | "reset";
type DurationUnit = "t" | "s" | "m";

interface StrategyMeta {
  id: SniperStrategyId;
  family: "UP / DOWN" | "DIGITS";
  name: string;
  engine: "rotation" | "zigzag";
  baseContract: ContractKind;
  desc: string;
}

const STRATEGIES: StrategyMeta[] = [
  {
    id: "rf_rotation",
    family: "UP / DOWN",
    name: "Rise / Fall · Sequence",
    engine: "rotation",
    baseContract: "CALL",
    desc: "3-stage multi-market Rise/Fall rotation with configurable win/loss stage shifting.",
  },
  {
    id: "rf_zigzag",
    family: "UP / DOWN",
    name: "Rise / Fall · Zigzag 7T",
    engine: "zigzag",
    baseContract: "CALL",
    desc: "Reads last 7 ticks for alternating micro-reversals before firing counter-momentum.",
  },
  {
    id: "eo_rotation",
    family: "DIGITS",
    name: "Even / Odd · Sequence",
    engine: "rotation",
    baseContract: "DIGITEVEN",
    desc: "3-stage Even/Odd/Random parity sequence across customizable synthetic indices.",
  },
  {
    id: "eo_zigzag",
    family: "DIGITS",
    name: "Even / Odd · Zigzag 7T",
    engine: "zigzag",
    baseContract: "DIGITEVEN",
    desc: "Tracks 7-tick parity clusters and fires opposite parity when imbalance peaks.",
  },
  {
    id: "ou_rotation",
    family: "DIGITS",
    name: "Over / Under · Sequence",
    engine: "rotation",
    baseContract: "DIGITOVER",
    desc: "3-stage barrier Over/Under rotation with per-stage digit prediction.",
  },
  {
    id: "ou_zigzag",
    family: "DIGITS",
    name: "Over / Under · Zigzag 7T",
    engine: "zigzag",
    baseContract: "DIGITOVER",
    desc: "7-tick high/low digit distribution trigger firing Over 3 or Under 6 automatically.",
  },
  {
    id: "diff_rotation",
    family: "DIGITS",
    name: "Digit Differs · Sequence",
    engine: "rotation",
    baseContract: "DIGITDIFF",
    desc: "High-accuracy 3-stage Digit Differs sequence rotating markets & avoided digits.",
  },
];

const SNIPER_MARKETS = [
  { symbol: "RANDOM", label: "Auto Random" },
  { symbol: "R_10", label: "Vol 10" },
  { symbol: "R_25", label: "Vol 25" },
  { symbol: "R_50", label: "Vol 50" },
  { symbol: "R_75", label: "Vol 75" },
  { symbol: "R_100", label: "Vol 100" },
  { symbol: "1HZ10V", label: "Vol 10 (1s)" },
  { symbol: "1HZ25V", label: "Vol 25 (1s)" },
  { symbol: "1HZ50V", label: "Vol 50 (1s)" },
  { symbol: "1HZ75V", label: "Vol 75 (1s)" },
  { symbol: "1HZ100V", label: "Vol 100 (1s)" },
  { symbol: "RDBEAR", label: "Bear Index" },
  { symbol: "RDBULL", label: "Bull Index" },
] as const;

const REAL_POOL_MARKETS = SNIPER_MARKETS.filter((m) => m.symbol !== "RANDOM");

interface SequenceStage {
  side: "PRIMARY" | "SECONDARY" | "RANDOM";
  market: string;
  duration: number;
  unit: DurationUnit;
  barrier: number;
}

interface PrecisionLogRow {
  id: number;
  time: string;
  text: string;
  tone: "info" | "win" | "loss" | "warn" | "virtual";
}

interface SettledOrderRow {
  id: number | string;
  time: string;
  stageLabel: string;
  market: string;
  contract: string;
  stake: number;
  profit: number;
  won: boolean;
}

function clampDurationForUnit(duration: number, unit: DurationUnit, isDigit: boolean): number {
  const safe = Math.round(Number(duration) || 1);
  if (isDigit || unit === "t") return Math.max(1, Math.min(10, safe));
  if (unit === "s") return Math.max(15, Math.min(300, safe));
  return Math.max(1, Math.min(60, safe));
}

function formatDurationClock(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

export function PrecisionStrikeWorkspace() {
  const user = useAuthStore((s) => s.user);
  const activeBalance = useAuthStore((s) => s.activeBalance);
  const addConsoleEntry = useConsoleStore((s) => s.addEntry);
  const { symbol, spot, pipSize, ticksHistory, digitsHistory, wsStatus } = useTickStore(
    useShallow((s) => ({
      symbol: s.symbol,
      spot: s.spot,
      pipSize: s.pipSize,
      ticksHistory: s.ticksHistory,
      digitsHistory: s.digitsHistory,
      wsStatus: s.wsStatus,
    }))
  );

  // Strategy & Sequence Configuration
  const [strategyId, setStrategyId] = useState<SniperStrategyId>("rf_rotation");
  const [stages, setStages] = useState<[SequenceStage, SequenceStage, SequenceStage]>([
    { side: "PRIMARY", market: "RANDOM", duration: 3, unit: "t", barrier: 4 },
    { side: "SECONDARY", market: "1HZ100V", duration: 3, unit: "t", barrier: 5 },
    { side: "RANDOM", market: "R_100", duration: 3, unit: "t", barrier: 3 },
  ]);
  const [rotateRule, setRotateRule] = useState<StageRotateRule>("always");

  // Zigzag Settings
  const [zigzagMarket, setZigzagMarket] = useState<string>(symbol || "1HZ100V");
  const [zigzagDuration, setZigzagDuration] = useState<number>(3);
  const [zigzagUnit, setZigzagUnit] = useState<DurationUnit>("t");

  // Risk & Timing
  const [stakeInput, setStakeInput] = useState<string>("1");
  const [tpInput, setTpInput] = useState<string>("10");
  const [slInput, setSlInput] = useState<string>("15");
  const [delayWinSec, setDelayWinSec] = useState<string>("0");
  const [delayLossSec, setDelayLossSec] = useState<string>("0");
  const [maxRuntimeMin, setMaxRuntimeMin] = useState<string>("60");

  // Virtual Hook Filter
  const [virtualHookEnabled, setVirtualHookEnabled] = useState<boolean>(false);
  const [virtualTriggerCount, setVirtualTriggerCount] = useState<number>(1);
  const [backToVirtualOnWin, setBackToVirtualOnWin] = useState<boolean>(true);
  const [virtualLossStreak, setVirtualLossStreak] = useState<number>(0);
  const [realArmedByHook, setRealArmedByHook] = useState<boolean>(false);

  // Smart Recovery
  const [recoveryStrategy, setRecoveryStrategy] = useState<RecoveryStrategy>("martingale");
  const [multInput, setMultInput] = useState<string>("2.18");
  const [autoMatchMult, setAutoMatchMult] = useState<boolean>(true);
  const [maxStepsInput, setMaxStepsInput] = useState<string>("4");
  const [onMaxLevel, setOnMaxLevel] = useState<MaxLevelAction>("stop");
  const [confirmReal, setConfirmReal] = useState<boolean>(false);

  // Runtime Telemetry
  const [running, setRunning] = useState<boolean>(false);
  const [activeStageIdx, setActiveStageIdx] = useState<number>(0);
  const [sessionPnl, setSessionPnl] = useState<number>(0);
  const [peakPnl, setPeakPnl] = useState<number>(0);
  const [maxDrawdown, setMaxDrawdown] = useState<number>(0);
  const [winsCount, setWinsCount] = useState<number>(0);
  const [lossesCount, setLossesCount] = useState<number>(0);
  const [currentStreak, setCurrentStreak] = useState<string>("-");
  const [currentStake, setCurrentStake] = useState<number>(1);
  const [recoveryStep, setRecoveryStep] = useState<number>(0);
  const [elapsedSec, setElapsedSec] = useState<number>(0);
  const [haltReason, setHaltReason] = useState<string | null>(null);

  const [consoleTab, setConsoleTab] = useState<"console" | "orders">("console");
  const [orders, setOrders] = useState<SettledOrderRow[]>([]);
  const [logs, setLogs] = useState<PrecisionLogRow[]>([
    {
      id: 1,
      time: "READY",
      text: "Precision Strike calibrated. Pick Sequence or Zigzag strategy & press Start Engine.",
      tone: "info",
    },
  ]);

  const openModalRef = useRef<(() => void) | null>(null);
  const inFlightRef = useRef<boolean>(false);
  const nextAllowedAtRef = useRef<number>(0);
  const elapsedSecRef = useRef<number>(0);
  const wasRunningRef = useRef<boolean>(false);
  const logSeqRef = useRef<number>(1);
  const stateRef = useRef({
    stageIdx: 0,
    sessionPnl: 0,
    peakPnl: 0,
    maxDrawdown: 0,
    wins: 0,
    losses: 0,
    cumLoss: 0,
    step: 0,
    currentStake: 1,
    virtualLosses: 0,
    realArmed: false,
    streakType: "" as "W" | "L" | "",
    streakCount: 0,
  });

  const activeStrategy = STRATEGIES.find((s) => s.id === strategyId) ?? STRATEGIES[0];
  const isReal = user?.active_account?.account_type === "real";

  const baseStake = Math.max(0.35, Math.round((Number(stakeInput) || 1) * 100) / 100);
  const targetProfit = Math.max(0.5, Number(tpInput) || 10);
  const stopLoss = Math.max(0.5, Number(slInput) || 15);
  const isDigitStrategy = activeStrategy.family === "DIGITS";
  const previewContractForCalc: ContractKind = (() => {
    if (strategyId === "ou_rotation") {
      return stages[0].side === "SECONDARY" ? "DIGITUNDER" : "DIGITOVER";
    }
    return activeStrategy.baseContract;
  })();
  const previewBarrierForCalc: number | undefined =
    strategyId === "ou_rotation"
      ? stages[0].barrier
      : strategyId === "ou_zigzag"
        ? 3
        : undefined;
  const profitFactor = getContractProfitFactor(previewContractForCalc, previewBarrierForCalc);
  const suggestedMult = getSuggestedMultiplier(profitFactor);
  const activeCustomMult = Math.max(1.0, Math.min(50, Number(multInput) || suggestedMult));
  const useExactRecovery =
    recoveryStrategy === "martingale" && (autoMatchMult || activeCustomMult >= suggestedMult - 0.05);
  const requestedMaxSteps = Math.max(
    1,
    Math.min(MAX_RECOVERY_STEPS_UI, Math.round(Number(maxStepsInput) || 4))
  );
  const maxFeasibleSteps = computeMaxFeasibleSteps(
    baseStake,
    activeCustomMult,
    profitFactor,
    useExactRecovery,
    MAX_DERIV_STAKE
  ).maxFeasibleSteps;
  const effectiveMaxSteps =
    recoveryStrategy === "martingale"
      ? Math.min(requestedMaxSteps, maxFeasibleSteps)
      : requestedMaxSteps;

  useEffect(() => {
    if (autoMatchMult) {
      setMultInput(suggestedMult.toFixed(2));
    }
  }, [autoMatchMult, suggestedMult]);

  useEffect(() => {
    if (wasRunningRef.current && !running) {
      setTpInput("10");
      setSlInput("15");
    }
    wasRunningRef.current = running;
  }, [running]);

  // Enforce Ticks-only duration whenever switching to a DIGITS strategy
  useEffect(() => {
    if (!isDigitStrategy) return;
    setZigzagUnit("t");
    setZigzagDuration((d) => clampDurationForUnit(d, "t", true));
    setStages((prev) =>
      prev.map((st) => ({
        ...st,
        unit: "t",
        duration: clampDurationForUnit(st.duration, "t", true),
        barrier:
          strategyId === "ou_rotation" && st.side === "PRIMARY" && st.barrier >= 9
            ? 8
            : strategyId === "ou_rotation" && st.side === "SECONDARY" && st.barrier <= 0
              ? 1
              : strategyId === "ou_rotation" && st.side === "RANDOM" && (st.barrier <= 0 || st.barrier >= 9)
                ? Math.max(1, Math.min(8, st.barrier))
                : st.barrier,
      })) as [SequenceStage, SequenceStage, SequenceStage]
    );
  }, [isDigitStrategy, strategyId]);

  useEffect(() => {
    if (stateRef.current.step === 0) {
      stateRef.current.currentStake = baseStake;
      setCurrentStake(baseStake);
    }
  }, [baseStake]);

  const stageZeroMarket = stages[0]?.market;
  useEffect(() => {
    const targetSym =
      activeStrategy.engine === "zigzag"
        ? zigzagMarket
          : stageZeroMarket && stageZeroMarket !== "RANDOM"
            ? stageZeroMarket
            : "1HZ100V";
    if (targetSym && useTickStore.getState().symbol !== targetSym) {
      publicMarketSocket.changeSymbol(targetSym);
    }
}, [activeStrategy.engine, zigzagMarket, stageZeroMarket]);

const handleMultiplierChange = useCallback((val: string, isAuto: boolean) => {
  setAutoMatchMult(isAuto);
  setMultInput(val);
}, []);

const pushLog = useCallback((text: string, tone: PrecisionLogRow["tone"] = "info") => {
  logSeqRef.current += 1;
  const nextId = logSeqRef.current;
  setLogs((prev) => [
    {
      id: nextId,
      time: new Date().toLocaleTimeString([], { hour12: false }),
      text,
      tone,
    },
    ...prev.slice(0, 79),
  ]);
}, []);

// Compute live 7-tick Zigzag pattern preview
const zigzagScan = useMemo(() => {
  const recentQuotes = ticksHistory.slice(-8);
  const recentDigits = digitsHistory.slice(-7);
  if (recentQuotes.length < 7) {
    return { ready: false, tape: [] as string[], biasLabel: "Syncing 7 ticks..." };
  }

  if (strategyId === "rf_zigzag") {
    const dirs: string[] = [];
    for (let i = 1; i < recentQuotes.length; i++) {
      dirs.push(recentQuotes[i].quote >= recentQuotes[i - 1].quote ? "U" : "D");
    }
    const last = dirs[dirs.length - 1];
    return {
      ready: true,
      tape: dirs.slice(-7),
      biasLabel: last === "U" ? "Counter -> FALL (PUT)" : "Counter -> RISE (CALL)",
    };
  }

  if (strategyId === "eo_zigzag") {
    const parities = recentDigits.map((d) => (d % 2 === 0 ? "E" : "O"));
    const evenCount = parities.filter((p) => p === "E").length;
    return {
      ready: true,
      tape: parities,
      biasLabel: evenCount >= 4 ? "Bias -> ODD" : "Bias -> EVEN",
    };
  }

  const hl = recentDigits.map((d) => (d >= 5 ? "H" : "L"));
  const highCount = hl.filter((x) => x === "H").length;
  return {
    ready: true,
    tape: hl,
    biasLabel: highCount >= 4 ? "Trigger -> UNDER 6" : "Trigger -> OVER 3",
  };
}, [ticksHistory, digitsHistory, strategyId]);

const sideLabels = useMemo(() => {
  if (strategyId === "ou_rotation") {
    return { primary: "Over", secondary: "Under" };
  }
  if (strategyId === "eo_rotation") {
    return { primary: "Even", secondary: "Odd" };
  }
  if (strategyId === "diff_rotation") {
    return { primary: "Differs", secondary: "Differs" };
  }
  return { primary: "Rise (CALL)", secondary: "Fall (PUT)" };
}, [strategyId]);

const resolveOrderSpec = useCallback((): {
  marketSymbol: string;
  contractType: ContractKind;
  duration: number;
  unit: DurationUnit;
  barrier?: string;
  stageTag: string;
} => {
  if (activeStrategy.engine === "zigzag") {
    const quotes = useTickStore.getState().ticksHistory.slice(-8);
    const digits = useTickStore.getState().digitsHistory.slice(-7);
    let contractType: ContractKind = activeStrategy.baseContract;
    let barrier: string | undefined;

    if (strategyId === "rf_zigzag") {
      const len = quotes.length;
      const lastUp = len >= 2 && quotes[len - 1].quote >= quotes[len - 2].quote;
      contractType = lastUp ? "PUT" : "CALL";
    } else if (strategyId === "eo_zigzag") {
      const evens = digits.filter((d) => d % 2 === 0).length;
      contractType = evens >= 4 ? "DIGITODD" : "DIGITEVEN";
    } else {
      const highs = digits.filter((d) => d >= 5).length;
      contractType = highs >= 4 ? "DIGITUNDER" : "DIGITOVER";
      barrier = highs >= 4 ? "6" : "3";
    }
    return {
      marketSymbol: zigzagMarket,
      contractType,
      duration: Math.max(1, zigzagDuration),
      unit: zigzagUnit,
      barrier,
      stageTag: "Zigzag 7T",
    };
  }

  const idx = stateRef.current.stageIdx % 3;
  const st = stages[idx];
  const resolvedMarket =
    st.market === "RANDOM"
      ? REAL_POOL_MARKETS[Math.floor(Math.random() * REAL_POOL_MARKETS.length)].symbol
      : st.market;

  let contractType: ContractKind = activeStrategy.baseContract;
  let barrier: string | undefined;
  const pickRandom = st.side === "RANDOM" ? Math.random() < 0.5 : st.side === "PRIMARY";

  if (strategyId === "rf_rotation") {
    contractType = pickRandom ? "CALL" : "PUT";
  } else if (strategyId === "eo_rotation") {
    contractType = pickRandom ? "DIGITEVEN" : "DIGITODD";
  } else if (strategyId === "ou_rotation") {
    contractType = pickRandom ? "DIGITOVER" : "DIGITUNDER";
    const safeBar =
      contractType === "DIGITOVER"
        ? Math.min(8, Math.max(0, st.barrier))
        : Math.min(9, Math.max(1, st.barrier));
    barrier = String(safeBar);
  } else {
    contractType = "DIGITDIFF";
    barrier = String(st.barrier);
  }

  const safeUnit: DurationUnit = isDigitStrategy ? "t" : st.unit;
  return {
    marketSymbol: resolvedMarket,
    contractType,
    duration: clampDurationForUnit(st.duration, safeUnit, isDigitStrategy),
    unit: safeUnit,
    barrier,
    stageTag: `Stage #${idx + 1}`,
  };
  }, [activeStrategy, strategyId, isDigitStrategy, zigzagMarket, zigzagDuration, zigzagUnit, stages]);

const runSingleCycle = useCallback(async () => {
  if (inFlightRef.current || !running || haltReason) return;
  if (Date.now() < nextAllowedAtRef.current) return;

  const maxMin = Number(maxRuntimeMin) || 0;
      if (maxMin > 0 && elapsedSecRef.current >= maxMin * 60) {
        setRunning(false);
        setHaltReason(`Max Runtime (${maxMin} min) reached`);
        pushLog(`Engine stopped cleanly after ${maxMin} minute runtime limit.`, "warn");
        return;
      }

      if (activeStrategy.engine === "zigzag") {
        const storeState = useTickStore.getState();
        if (storeState.ticksHistory.length < 7 || storeState.digitsHistory.length < 7) {
          return;
        }
      }

      const spec = resolveOrderSpec();

      // Virtual Hook Gate: Wait for N simulated losses before arming Real/Cash Execution
      if (virtualHookEnabled && !stateRef.current.realArmed) {
        inFlightRef.current = true;
        try {
          const barNum = spec.barrier !== undefined ? Number(spec.barrier) : 4;
          const simWinProb =
          spec.contractType === "DIGITDIFF"
            ? 0.9
            : spec.contractType === "DIGITMATCH"
              ? 0.1
              : spec.contractType === "DIGITOVER"
                ? Math.max(0.1, (9 - barNum) / 10)
                : spec.contractType === "DIGITUNDER"
                  ? Math.max(0.1, barNum / 10)
                  : spec.contractType === "DIGITEVEN" || spec.contractType === "DIGITODD"
                    ? 0.5
                    : 0.51;
          const simWon = Math.random() < simWinProb;
          if (simWon) {
            stateRef.current.virtualLosses = 0;
            setVirtualLossStreak(0);
            pushLog(
              `[VIRTUAL HOOK] ${spec.stageTag} · ${spec.marketSymbol} ${spec.contractType} -> Sim WIN (Streak reset 0/${virtualTriggerCount})`,
              "virtual"
            );
          } else {
            const nextVL = stateRef.current.virtualLosses + 1;
            stateRef.current.virtualLosses = nextVL;
            setVirtualLossStreak(nextVL);
            pushLog(
              `[VIRTUAL HOOK] ${spec.stageTag} · ${spec.marketSymbol} ${spec.contractType} -> Sim LOSS (${nextVL}/${virtualTriggerCount})`,
              "virtual"
            );
            if (nextVL >= virtualTriggerCount) {
              stateRef.current.realArmed = true;
              setRealArmedByHook(true);
              pushLog(
                `[VIRTUAL HOOK TRIGGERED] ${virtualTriggerCount} virtual loss(es) matched -> Next trade fires REAL!`,
                "warn"
              );
            }
          }
          nextAllowedAtRef.current = Date.now() + 1800;
        } finally {
          inFlightRef.current = false;
        }
        return;
      }

    const contractFactor = getContractProfitFactor(spec.contractType, spec.barrier);
      let stakeToUse = stateRef.current.currentStake;
      if (
        recoveryStrategy === "martingale" &&
        useExactRecovery &&
        stateRef.current.cumLoss > 0
      ) {
        stakeToUse = computeNextCumulativeRecoveryStake(
          baseStake,
          stateRef.current.cumLoss,
          contractFactor,
          MAX_DERIV_STAKE
        );
      }
      stakeToUse = Math.min(
        MAX_DERIV_STAKE,
      Math.max(0.35, Math.round(stakeToUse * 100) / 100)
      );

      inFlightRef.current = true;
      try {
        const trade = await executeInstantTrade({
          market: spec.marketSymbol,
          contract_type: spec.contractType,
          stake: stakeToUse,
          duration: spec.duration,
          duration_unit: spec.unit,
          barrier: spec.barrier,
          sim_payout_factor: contractFactor,
          confirm_real: isReal ? confirmReal : false,
          bot_slug: "precision-strike",
        });

        const won = trade.status === "won";
        const nextPnl = Math.round((stateRef.current.sessionPnl + trade.profit) * 100) / 100;
        const nextPeak = Math.max(stateRef.current.peakPnl, nextPnl);
        const nextDrawdown = Math.max(
          stateRef.current.maxDrawdown,
          Math.round((nextPeak - nextPnl) * 100) / 100
        );
        const nextWins = stateRef.current.wins + (won ? 1 : 0);
        const nextLosses = stateRef.current.losses + (won ? 0 : 1);
        const nextCumLoss = won ? 0 : Math.round((stateRef.current.cumLoss + stakeToUse) * 100) / 100;

        // Update Streak Label
        const kind = won ? "W" : "L";
        if (stateRef.current.streakType === kind) {
          stateRef.current.streakCount += 1;
        } else {
          stateRef.current.streakType = kind;
          stateRef.current.streakCount = 1;
        }
        setCurrentStreak(`${stateRef.current.streakCount}${kind}`);

        // Stage Rotation
        if (activeStrategy.engine === "rotation") {
          const shouldRotate =
            rotateRule === "always" ||
            (rotateRule === "if_win" && won) ||
            (rotateRule === "if_loss" && !won);
          if (shouldRotate) {
            stateRef.current.stageIdx = (stateRef.current.stageIdx + 1) % 3;
            setActiveStageIdx(stateRef.current.stageIdx);
          }
        }

        // Virtual Hook Reset on Real Win
        if (virtualHookEnabled && won && backToVirtualOnWin) {
          stateRef.current.realArmed = false;
          stateRef.current.virtualLosses = 0;
          setRealArmedByHook(false);
          setVirtualLossStreak(0);
        }

        // Recovery Step & Max Level Action
        let nextStep = stateRef.current.step;
        let hitMaxLevelStop = false;
        if (recoveryStrategy === "fixed") {
          nextStep = 0;
        } else if (recoveryStrategy === "martingale") {
          if (won) {
            nextStep = 0;
          } else {
            if (stateRef.current.step >= effectiveMaxSteps) {
              if (onMaxLevel === "stop") {
                hitMaxLevelStop = true;
              } else {
                nextStep = 0;
              }
            } else {
              nextStep = stateRef.current.step + 1;
            }
          }
        } else {
          nextStep = won ? Math.min(stateRef.current.step + 1, effectiveMaxSteps) : 0;
        }

        let nextStake = baseStake;
        if (nextStep > 0 && !hitMaxLevelStop) {
          if (recoveryStrategy === "martingale" && useExactRecovery) {
            nextStake = computeNextCumulativeRecoveryStake(
              baseStake,
              nextCumLoss,
              contractFactor,
              MAX_DERIV_STAKE
            );
          } else {
            nextStake = Math.min(
              MAX_DERIV_STAKE,
              Math.round(stakeToUse * activeCustomMult * 100) / 100
            );
          }
        }

        const finalStep = hitMaxLevelStop ? 0 : nextStep;
        stateRef.current = {
          ...stateRef.current,
          sessionPnl: nextPnl,
          peakPnl: nextPeak,
          maxDrawdown: nextDrawdown,
          wins: nextWins,
          losses: nextLosses,
          cumLoss: hitMaxLevelStop || finalStep === 0 ? 0 : nextCumLoss,
          step: finalStep,
          currentStake: nextStake,
        };

        setSessionPnl(nextPnl);
        setPeakPnl(nextPeak);
        setMaxDrawdown(nextDrawdown);
        setWinsCount(nextWins);
        setLossesCount(nextLosses);
        setRecoveryStep(finalStep);
        setCurrentStake(nextStake);

        setOrders((prev) => [
          {
            id: trade.id,
            time: new Date().toLocaleTimeString([], { hour12: false }),
            stageLabel: spec.stageTag,
            market: spec.marketSymbol,
            contract: `${spec.contractType}${spec.barrier ? ` ${spec.barrier}` : ""}`,
            stake: stakeToUse,
            profit: trade.profit,
            won,
          },
          ...prev.slice(0, 59),
        ]);

        pushLog(
          `[${spec.stageTag}] ${spec.marketSymbol} · ${spec.contractType} (${spec.duration}${spec.unit}) · $${stakeToUse.toFixed(
            2
          )} -> ${won ? "WIN" : "LOSS"} (${trade.profit >= 0 ? "+" : "-"}$${Math.abs(
            trade.profit
          ).toFixed(2)}) | Net ${nextPnl >= 0 ? "+" : ""}$${nextPnl.toFixed(2)}`,
          won ? "win" : "loss"
        );

        addConsoleEntry({
          level: won ? "success" : "warn",
          category: "trades",
          message: `[Precision Strike · ${spec.stageTag}] ${spec.marketSymbol} ${spec.contractType} -> ${won ? "WON" : "LOST"
            } (${trade.profit >= 0 ? "+" : ""}$${trade.profit.toFixed(2)})`,
        });

        if (hitMaxLevelStop) {
          setRunning(false);
          setHaltReason(`Max Recovery Level (${effectiveMaxSteps}) reached`);
          pushLog(`Max Recovery Level (${effectiveMaxSteps}) reached — Engine stopped safely.`, "warn");
        } else if (nextPnl >= targetProfit) {
          setRunning(false);
          setHaltReason(`Target Profit (+$${targetProfit.toFixed(2)}) reached`);
          pushLog(`Target Profit (+$${targetProfit.toFixed(2)}) achieved!`, "win");
        } else if (nextPnl <= -Math.abs(stopLoss)) {
          setRunning(false);
          setHaltReason(`Stop Loss (-$${stopLoss.toFixed(2)}) triggered`);
          pushLog(`Stop Loss (-$${stopLoss.toFixed(2)}) reached. Engine stopped.`, "warn");
        } else {
          const extraDelayMs = Math.max(
            0,
            (won ? Number(delayWinSec) || 0 : Number(delayLossSec) || 0) * 1000
          );
          nextAllowedAtRef.current = Date.now() + 2200 + extraDelayMs;
        }
      } catch (err) {
        setRunning(false);
        pushLog(err instanceof Error ? err.message : "Precision Strike execution error", "warn");
      } finally {
        inFlightRef.current = false;
      }
    }, [
      running,
      haltReason,
      maxRuntimeMin,
      resolveOrderSpec,
      virtualHookEnabled,
      virtualTriggerCount,
      isReal,
      confirmReal,
      activeStrategy.engine,
      rotateRule,
      backToVirtualOnWin,
      recoveryStrategy,
      effectiveMaxSteps,
      onMaxLevel,
      baseStake,
      useExactRecovery,
      activeCustomMult,
      targetProfit,
      stopLoss,
      delayWinSec,
      delayLossSec,
      pushLog,
      addConsoleEntry,
    ]);

const cycleRef = useRef<(() => void) | null>(null);
cycleRef.current = () => {
  void runSingleCycle();
};

useEffect(() => {
  if (!running) return;
  let lastClockTick = Date.now();
  const heartbeat = setInterval(() => {
      const now = Date.now();
      if (now - lastClockTick >= 1000) {
        const deltaSec = Math.floor((now - lastClockTick) / 1000);
        lastClockTick += deltaSec * 1000;
        elapsedSecRef.current += deltaSec;
        setElapsedSec(elapsedSecRef.current);
      }
      cycleRef.current?.();
    }, 550);
  return () => clearInterval(heartbeat);
}, [running]);

function handleStart(openConnectModal: () => void) {
  if (!user) {
    openConnectModal();
    return;
  }
  const parsedStake = Number(stakeInput);
  const parsedTp = Number(tpInput);
  const parsedSl = Number(slInput);
  if (Number.isNaN(parsedStake) || parsedStake < 0.35) {
    pushLog("Base Stake must be at least $0.35.", "warn");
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
    if (haltReason) {
      pushLog(`Engine halted (${haltReason}). Click Reset Session to start a fresh cycle.`, "warn");
      return;
    }
    nextAllowedAtRef.current = 0;
    setRunning(true);
    pushLog(`Started Precision Strike [${activeStrategy.name}] on $${baseStake.toFixed(2)} base.`, "info");
  }

  function handleResetSession() {
    setRunning(false);
    setHaltReason(null);
    elapsedSecRef.current = 0;
    nextAllowedAtRef.current = 0;
    stateRef.current = {
      stageIdx: 0,
      sessionPnl: 0,
      peakPnl: 0,
      maxDrawdown: 0,
      wins: 0,
      losses: 0,
      cumLoss: 0,
      step: 0,
      currentStake: baseStake,
      virtualLosses: 0,
      realArmed: false,
      streakType: "",
      streakCount: 0,
    };
    setActiveStageIdx(0);
    setSessionPnl(0);
    setPeakPnl(0);
    setMaxDrawdown(0);
    setWinsCount(0);
    setLossesCount(0);
    setCurrentStreak("-");
    setRecoveryStep(0);
    setCurrentStake(baseStake);
    setVirtualLossStreak(0);
    setRealArmedByHook(false);
    setElapsedSec(0);
    setOrders([]);
    pushLog("Precision Strike session reset to standby.", "info");
  }

  function updateStage(idx: number, patch: Partial<SequenceStage>) {
    setStages((prev) => {
      const copy = [...prev] as [SequenceStage, SequenceStage, SequenceStage];
      copy[idx] = { ...copy[idx], ...patch };
      return copy;
    });
  }

  const totalTrades = winsCount + lossesCount;
  const winRatePct = totalTrades > 0 ? Math.round((winsCount / totalTrades) * 1000) / 10 : 0;

  return (
    <WorkspaceShell>
      {({ openConnectModal }) => {
        openModalRef.current = openConnectModal;
        return (
          <div className="space-y-5">
            {/* Top Header + Luminous 3-Panel HUD */}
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
                    <Crosshair className="h-5 w-5 text-[var(--ti-accent-primary)]" />
                    <h1 className="text-xl font-extrabold tracking-tight">Precision Strike</h1>
                    <span
                      className="rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide"
                      style={{
                        backgroundColor: "var(--ti-accent-glow)",
                        color: "var(--ti-accent-primary)",
                      }}
                    >
                      MULTI-STAGE ROTATION &amp; VIRTUAL HOOK
                    </span>
                    <HelpTipButton topic={BOT_HELP_TOPICS.precisionStrike} label="How it works" />
                  </div>
                  <p className="text-xs text-[var(--ti-text-secondary)]">
                    3-stage market/contract rotation, Zigzag 7-tick momentum scanner, Virtual Hook gating, and Smart Recovery.
                  </p>
                </div>
              </div>

              <SessionPnlHud
                botSlug="precision-strike"
                botTitle="Precision Strike"
                sessionPnl={sessionPnl}
                balance={activeBalance}
                connected={Boolean(user)}
                isAutoRunning={running}
              />
            </div>

            {/* 6-Tile Precision Telemetry Ribbon */}
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
              <div
                className="rounded-2xl border p-3"
                style={{
                  borderColor: "var(--ti-border-subtle)",
                  backgroundColor: "var(--ti-bg-surface)",
                }}
              >
                <span className="block text-[9.5px] font-bold uppercase text-[var(--ti-text-muted)]">
                  Active Stage
                </span>
                <span className="font-mono-num mt-1 block text-sm font-black text-[var(--ti-accent-primary)]">
                  {activeStrategy.engine === "rotation"
                    ? `Stage #${activeStageIdx + 1} / 3`
                    : "Zigzag 7T"}
                </span>
                <span className="text-[10px] text-[var(--ti-text-muted)]">
                  {activeStrategy.engine === "rotation"
                    ? stages[activeStageIdx].market
                    : zigzagMarket}
                </span>
              </div>

              <div
                className="rounded-2xl border p-3"
                style={{
                  borderColor: "var(--ti-border-subtle)",
                  backgroundColor: "var(--ti-bg-surface)",
                }}
              >
                <span className="block text-[9.5px] font-bold uppercase text-[var(--ti-text-muted)]">
                  Execution Gate
                </span>
                <span
                  className="font-mono-num mt-1 block text-sm font-black"
                  style={{
                    color: virtualHookEnabled
                      ? realArmedByHook
                        ? "var(--ti-profit)"
                        : "#06B6D4"
                      : "var(--ti-text-primary)",
                  }}
                >
                  {virtualHookEnabled
                    ? realArmedByHook
                      ? "REAL ARMED"
                      : `VIRTUAL ${virtualLossStreak}/${virtualTriggerCount}`
                    : "DIRECT REAL"}
                </span>
                <span className="text-[10px] text-[var(--ti-text-muted)]">
                  {virtualHookEnabled ? "Virtual Hook Active" : "Instant Execution"}
                </span>
              </div>

              <div
                className="rounded-2xl border p-3"
                style={{
                  borderColor: "var(--ti-border-subtle)",
                  backgroundColor: "var(--ti-bg-surface)",
                }}
              >
                <span className="block text-[9.5px] font-bold uppercase text-[var(--ti-text-muted)]">
                  Wins / Losses
                </span>
                <span className="font-mono-num mt-1 block text-sm font-black">
                  <span style={{ color: "var(--ti-profit)" }}>{winsCount}W</span>
                  {" / "}
                  <span style={{ color: "var(--ti-danger)" }}>{lossesCount}L</span>
                </span>
                <span className="font-mono-num text-[10px] text-[var(--ti-text-muted)]">
                  {winRatePct}% Win Rate
                </span>
              </div>

              <div
                className="rounded-2xl border p-3"
                style={{
                  borderColor: "var(--ti-border-subtle)",
                  backgroundColor: "var(--ti-bg-surface)",
                }}
              >
                <span className="block text-[9.5px] font-bold uppercase text-[var(--ti-text-muted)]">
                  Next Trade Stake
                </span>
                <span className="font-mono-num mt-1 block text-sm font-black text-[var(--ti-text-primary)]">
                  ${currentStake.toFixed(2)}
                </span>
                <span className="font-mono-num text-[10px] text-[var(--ti-text-muted)]">
                  Step {recoveryStep}/{effectiveMaxSteps}
                </span>
              </div>

              <div
                className="rounded-2xl border p-3"
                style={{
                  borderColor: "var(--ti-border-subtle)",
                  backgroundColor: "var(--ti-bg-surface)",
                }}
              >
                <span className="block text-[9.5px] font-bold uppercase text-[var(--ti-text-muted)]">
                  Max Drawdown
                </span>
                <span
                  className="font-mono-num mt-1 block text-sm font-black"
                  style={{ color: maxDrawdown > 0 ? "var(--ti-danger)" : "var(--ti-text-primary)" }}
                >
                  -${maxDrawdown.toFixed(2)}
                </span>
                <span className="font-mono-num text-[10px] text-[var(--ti-text-muted)]">
                  Streak: {currentStreak} · Peak +${peakPnl.toFixed(2)}
                </span>
              </div>

              <div
                className="rounded-2xl border p-3"
                style={{
                  borderColor: "var(--ti-border-subtle)",
                  backgroundColor: "var(--ti-bg-surface)",
                }}
              >
                <span className="block text-[9.5px] font-bold uppercase text-[var(--ti-text-muted)]">
                  Session Clock
                </span>
                <span className="font-mono-num mt-1 block text-sm font-black">
                  {formatDurationClock(elapsedSec)}
                </span>
                <span className="text-[10px] text-[var(--ti-text-muted)]">
                  Feed:{" "}
                  <strong className={wsStatus === "live" ? "text-emerald-400" : "text-amber-400"}>
                    {wsStatus === "live" ? "LIVE" : "SYNC"}
                  </strong>
                </span>
              </div>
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
                  <span>{haltReason} — Reset Session to start a fresh cycle.</span>
                </div>
                <button
                  type="button"
                  onClick={handleResetSession}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#FF5416] px-3 py-1.5 text-white hover:brightness-110 cursor-pointer"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset Session</span>
                </button>
              </div>
            )}

            {/* Main 2-Column Workbench */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Left 7 Cols: Inline Strategy Engine Builder & Telemetry Console */}
              <div className="space-y-5 lg:col-span-7">
                {/* Inline Strategy & Sequence Card */}
                <div
                  className="rounded-2xl border p-4 space-y-4"
                  style={{
                    borderColor: "var(--ti-border-subtle)",
                    backgroundColor: "var(--ti-bg-surface)",
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Layers className="h-4 w-4 text-[var(--ti-accent-primary)]" />
                      <h2 className="text-sm font-extrabold">Strategy Engine Matrix</h2>
                    </div>
                    <span className="font-mono-num text-[11px] font-bold text-[var(--ti-text-muted)]">
                      Spot: {spot !== null ? spot.toFixed(pipSize) : "--.--"}
                    </span>
                  </div>

                  {/* 7 Tactile Strategy Selector Cards */}
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2 lg:grid-cols-3">
                    {STRATEGIES.map((st) => {
                      const active = strategyId === st.id;
                      return (
                        <button
                          key={st.id}
                          type="button"
                          disabled={running}
                          onClick={() => setStrategyId(st.id)}
                          className={`flex flex-col items-start rounded-xl border px-3 py-2 text-left transition cursor-pointer disabled:opacity-55 ${active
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
                          <span
                            className={`text-[9px] font-extrabold uppercase tracking-wider ${active ? "text-white/85" : "text-[var(--ti-text-muted)]"
                              }`}
                          >
                            {st.family}
                          </span>
                          <span className="mt-0.5 text-xs font-extrabold">{st.name}</span>
                        </button>
                      );
                    })}
                  </div>

                  <p className="text-[11px] text-[var(--ti-text-secondary)]">
                    {activeStrategy.desc}
                  </p>

                  {/* Strategy Body: 3-Stage Rotation Sequence OR Zigzag 7T */}
                  {activeStrategy.engine === "rotation" ? (
                    <div
                      className="space-y-3 rounded-xl border p-3.5"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      <div className="space-y-2">
                        {stages.map((st, idx) => {
                          const isCurrent = idx === activeStageIdx;
                          return (
                            <div
                              key={idx}
                              className="grid grid-cols-1 gap-2 rounded-xl border p-2.5 sm:grid-cols-12 sm:items-center text-xs"
                              style={{
                                borderColor: isCurrent
                                  ? "#FF5416"
                                  : "var(--ti-border-subtle)",
                                backgroundColor: "var(--ti-bg-surface)",
                              }}
                            >
                              <div className="flex items-center gap-2 sm:col-span-2">
                                <span
                                  className={`h-2 w-2 rounded-full ${isCurrent ? "animate-pulse bg-[#FF5416]" : "bg-[var(--ti-text-muted)]/40"
                                    }`}
                                />
                                <span className="font-mono-num font-extrabold text-[11px]">
                                  Stage #{idx + 1}
                                </span>
                              </div>

                              {/* Contract Direction */}
                              <div className="sm:col-span-3">
                                <select
                                  disabled={running || strategyId === "diff_rotation"}
                                  value={st.side}
                                  onChange={(e) =>
                                    updateStage(idx, {
                                      side: e.target.value as SequenceStage["side"],
                                    })
                                  }
                                  className="w-full rounded-lg border px-2 py-1.5 font-semibold outline-none disabled:opacity-60"
                                  style={{
                                    borderColor: "var(--ti-border-strong)",
                                    backgroundColor: "var(--ti-bg-elevated)",
                                  }}
                                >
                                  <option value="PRIMARY">{sideLabels.primary}</option>
                                  {strategyId !== "diff_rotation" && (
                                    <>
                                      <option value="SECONDARY">{sideLabels.secondary}</option>
                                      <option value="RANDOM">Random</option>
                                    </>
                                  )}
                                </select>
                              </div>

                              {/* Market */}
                              <div className="sm:col-span-3">
                                <select
                                  disabled={running}
                                  value={st.market}
                                  onChange={(e) => {
                                    const nextMkt = e.target.value;
                                    updateStage(idx, { market: nextMkt });
                                    if (nextMkt !== "RANDOM") {
                                      publicMarketSocket.changeSymbol(nextMkt);
                                    }
                                  }}
                                  className="w-full rounded-lg border px-2 py-1.5 font-semibold outline-none"
                                  style={{
                                    borderColor: "var(--ti-border-strong)",
                                    backgroundColor: "var(--ti-bg-elevated)",
                                  }}
                                >
                                  {SNIPER_MARKETS.map((m) => (
                                    <option key={m.symbol} value={m.symbol}>
                                      {m.label}
                                    </option>
                                  ))}
                                </select>
                              </div>

                              {/* Duration + Optional Barrier */}
                              <div
                                className={`flex items-center gap-1.5 ${strategyId === "ou_rotation" || strategyId === "diff_rotation"
                                    ? "sm:col-span-4"
                                    : "sm:col-span-4"
                                  }`}
                              >
                                <input
                                  type="number"
                                  min={st.unit === "s" ? 15 : 1}
                                  max={isDigitStrategy || st.unit === "t" ? 10 : st.unit === "s" ? 300 : 60}
                                  disabled={running}
                                  value={st.duration}
                                  onChange={(e) =>
                                    updateStage(idx, {
                                      duration: clampDurationForUnit(
                                        Number(e.target.value) || 1,
                                        st.unit,
                                        isDigitStrategy
                                      ),
                                    })
                                  }
                                  className="font-mono-num w-14 rounded-lg border px-2 py-1.5 text-center font-bold outline-none"
                                  style={{
                                    borderColor: "var(--ti-border-strong)",
                                    backgroundColor: "var(--ti-bg-elevated)",
                                  }}
                                />
                                <select
                                  disabled={running || isDigitStrategy}
                                  value={isDigitStrategy ? "t" : st.unit}
                                  onChange={(e) => {
                                    const nextUnit = e.target.value as DurationUnit;
                                    updateStage(idx, {
                                      unit: nextUnit,
                                      duration: clampDurationForUnit(st.duration, nextUnit, isDigitStrategy),
                                    });
                                  }}
                                  className="rounded-lg border px-2 py-1.5 font-semibold outline-none disabled:opacity-60"
                                  style={{
                                    borderColor: "var(--ti-border-strong)",
                                    backgroundColor: "var(--ti-bg-elevated)",
                                  }}
                                >
                                  <option value="t">Ticks</option>
                                  {!isDigitStrategy && <option value="s">Sec</option>}
                                  {!isDigitStrategy && <option value="m">Min</option>}
                                </select>

                                {(strategyId === "ou_rotation" || strategyId === "diff_rotation") && (
                                  <input
                                    type="number"
                                    min={strategyId === "ou_rotation" && st.side !== "PRIMARY" ? 1 : 0}
                                    max={strategyId === "ou_rotation" && st.side !== "SECONDARY" ? 8 : 9}
                                    disabled={running}
                                    value={st.barrier}
                                    onChange={(e) => {
                                      const raw = Math.round(Number(e.target.value) || 0);
                                      const minB = strategyId === "ou_rotation" && st.side !== "PRIMARY" ? 1 : 0;
                                      const maxB = strategyId === "ou_rotation" && st.side !== "SECONDARY" ? 8 : 9;
                                      updateStage(idx, {
                                        barrier: Math.max(minB, Math.min(maxB, raw)),
                                      });
                                    }}
                                    title="Digit Prediction"
                                    className="font-mono-num w-12 rounded-lg border px-2 py-1.5 text-center font-extrabold text-[#FF5416] outline-none"
                                    style={{
                                      borderColor: "var(--ti-border-strong)",
                                      backgroundColor: "var(--ti-bg-elevated)",
                                    }}
                                  />
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>

                      {/* Advance Rule */}
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                        <span className="text-[11px] font-bold text-[var(--ti-text-secondary)]">
                          Advance to Next Stage:
                        </span>
                        <div className="grid grid-cols-3 gap-1.5">
                          {(
                            [
                              { id: "always", label: "Every Trade" },
                              { id: "if_win", label: "On Win" },
                              { id: "if_loss", label: "On Loss" },
                            ] as const
                          ).map((rule) => {
                            const active = rotateRule === rule.id;
                            return (
                              <button
                                key={rule.id}
                                type="button"
                                disabled={running}
                                onClick={() => setRotateRule(rule.id)}
                                className={`rounded-lg border px-2.5 py-1 text-[11px] font-bold transition cursor-pointer disabled:opacity-50 ${active
                                    ? "border-[#FF5416] bg-[#FF5416] text-white"
                                    : "text-[var(--ti-text-secondary)]"
                                  }`}
                                style={
                                  active
                                    ? undefined
                                    : {
                                      borderColor: "var(--ti-border-strong)",
                                      backgroundColor: "var(--ti-bg-surface)",
                                    }
                                }
                              >
                                {rule.label}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* Zigzag 7-Tick Scanner Card */
                    <div
                      className="space-y-3 rounded-xl border p-3.5 text-xs"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                        <div>
                          <label className="mb-1 block text-[10.5px] font-semibold text-[var(--ti-text-secondary)]">
                            Zigzag Market
                          </label>
                          <select
                            disabled={running}
                            value={zigzagMarket}
                            onChange={(e) => setZigzagMarket(e.target.value)}
                            className="w-full rounded-xl border px-3 py-1.5 font-semibold outline-none"
                            style={{
                              borderColor: "var(--ti-border-strong)",
                              backgroundColor: "var(--ti-bg-surface)",
                            }}
                          >
                            {REAL_POOL_MARKETS.map((m) => (
                              <option key={m.symbol} value={m.symbol}>
                                {m.label}
                              </option>
                            ))}
                          </select>
                        </div>

                        <div>
                          <label className="mb-1 block text-[10.5px] font-semibold text-[var(--ti-text-secondary)]">
                            Duration
                          </label>
                          <input
                            type="number"
                            min={zigzagUnit === "s" ? 15 : 1}
                            max={isDigitStrategy || zigzagUnit === "t" ? 10 : zigzagUnit === "s" ? 300 : 60}
                            disabled={running}
                            value={zigzagDuration}
                            onChange={(e) =>
                              setZigzagDuration(
                                clampDurationForUnit(
                                  Number(e.target.value) || 1,
                                  zigzagUnit,
                                  isDigitStrategy
                                )
                              )
                            }
                            className="font-mono-num w-full rounded-xl border px-3 py-1.5 font-bold outline-none"
                            style={{
                              borderColor: "var(--ti-border-strong)",
                              backgroundColor: "var(--ti-bg-surface)",
                            }}
                          />
                        </div>

                        <div>
                          <label className="mb-1 block text-[10.5px] font-semibold text-[var(--ti-text-secondary)]">
                            Unit
                          </label>
                          <select
                            disabled={running || isDigitStrategy}
                            value={isDigitStrategy ? "t" : zigzagUnit}
                            onChange={(e) => {
                              const nextUnit = e.target.value as DurationUnit;
                              setZigzagUnit(nextUnit);
                              setZigzagDuration((d) =>
                                clampDurationForUnit(d, nextUnit, isDigitStrategy)
                              );
                            }}
                            className="w-full rounded-xl border px-3 py-1.5 font-semibold outline-none disabled:opacity-60"
                            style={{
                              borderColor: "var(--ti-border-strong)",
                              backgroundColor: "var(--ti-bg-surface)",
                            }}
                          >
                            <option value="t">Ticks</option>
                            {!isDigitStrategy && <option value="s">Seconds</option>}
                            {!isDigitStrategy && <option value="m">Minutes</option>}
                          </select>
                        </div>
                      </div>

                      <div
                        className="flex flex-wrap items-center justify-between gap-2 rounded-xl border px-3 py-2"
                        style={{
                          borderColor: "var(--ti-border-subtle)",
                          backgroundColor: "var(--ti-bg-surface)",
                        }}
                      >
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10.5px] font-bold text-[var(--ti-text-muted)]">
                            Last 7 Ticks:
                          </span>
                          {zigzagScan.ready ? (
                            zigzagScan.tape.map((tok, i) => (
                              <span
                                key={i}
                                className="inline-flex h-6 w-6 items-center justify-center rounded-md border font-mono-num text-[11px] font-black"
                                style={{
                                  borderColor: "var(--ti-border-strong)",
                                  backgroundColor: "var(--ti-bg-elevated)",
                                  color:
                                    tok === "U" || tok === "E" || tok === "H"
                                      ? "var(--ti-profit)"
                                      : "#FF5416",
                                }}
                              >
                                {tok}
                              </span>
                            ))
                          ) : (
                            <span className="text-[11px] text-[var(--ti-text-muted)]">
                              Collecting ticks...
                            </span>
                          )}
                        </div>
                        <span className="font-mono-num text-[11px] font-extrabold text-[var(--ti-accent-primary)]">
                          {zigzagScan.biasLabel}
                        </span>
                      </div>
                    </div>
                  )}
                </div>

                {/* Live Telemetry & Settled Orders Console */}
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
                      <span className="text-xs font-extrabold">Precision Telemetry Console</span>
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
                        onClick={() => setConsoleTab("console")}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${consoleTab === "console"
                            ? "bg-[var(--ti-accent-primary)] text-white"
                            : "text-[var(--ti-text-secondary)]"
                          }`}
                      >
                        Output Console
                      </button>
                      <button
                        type="button"
                        onClick={() => setConsoleTab("orders")}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${consoleTab === "orders"
                            ? "bg-[var(--ti-accent-primary)] text-white"
                            : "text-[var(--ti-text-secondary)]"
                          }`}
                      >
                        Settled ({orders.length})
                      </button>
                    </div>
                  </div>

                  <div className="max-h-[290px] min-h-[210px] overflow-y-auto p-3.5 text-xs">
                    {consoleTab === "console" ? (
                      <div className="space-y-1.5 font-mono-num text-[11px]">
                        {logs.map((row) => (
                          <div key={row.id} className="flex items-start gap-2 leading-relaxed">
                            <span className="shrink-0 text-[var(--ti-text-muted)]">
                              [{row.time}]
                            </span>
                            <span
                              style={{
                                color:
                                  row.tone === "win"
                                    ? "var(--ti-profit)"
                                    : row.tone === "loss"
                                      ? "var(--ti-danger)"
                                      : row.tone === "warn"
                                        ? "var(--ti-warning)"
                                        : row.tone === "virtual"
                                          ? "#22D3EE"
                                          : "var(--ti-text-primary)",
                              }}
                            >
                              {row.text}
                            </span>
                          </div>
                        ))}
                      </div>
                    ) : orders.length === 0 ? (
                      <div className="flex h-44 items-center justify-center text-xs text-[var(--ti-text-muted)]">
                        No cash orders executed yet. Press Start Precision Strike.
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {orders.map((o) => (
                          <div
                            key={o.id}
                            className="flex items-center justify-between rounded-xl border px-3 py-2 font-mono-num text-[11px]"
                            style={{
                              borderColor: "var(--ti-border-subtle)",
                              backgroundColor: "var(--ti-bg-elevated)",
                            }}
                          >
                            <div className="flex items-center gap-2">
                              <span className="text-[var(--ti-text-muted)]">{o.time}</span>
                              <span className="rounded bg-[var(--ti-bg-surface)] px-1.5 py-0.5 text-[10px] font-bold text-[#FF5416]">
                                {o.stageLabel}
                              </span>
                              <span className="font-extrabold">{o.market}</span>
                              <span className="text-[var(--ti-text-secondary)]">{o.contract}</span>
                              <span className="text-[var(--ti-text-muted)]">
                                ${o.stake.toFixed(2)}
                              </span>
                            </div>
                            <span
                              className="font-extrabold"
                              style={{ color: o.won ? "var(--ti-profit)" : "var(--ti-danger)" }}
                            >
                              {o.profit >= 0 ? "+" : "-"}${Math.abs(o.profit).toFixed(2)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Right 5 Cols: Risk, Virtual Hook, Cooldown, Smart Recovery & Launch */}
              <aside className="lg:col-span-5">
                <div
                  className="rounded-2xl border p-4 space-y-4"
                  style={{
                    borderColor: "var(--ti-border-subtle)",
                    backgroundColor: "var(--ti-bg-surface)",
                  }}
                >
                  {/* Stake, TP & SL */}
                  <div className="grid grid-cols-3 gap-2.5 text-xs">
                    <div>
                      <label className="mb-1 block text-[10.5px] font-semibold text-[var(--ti-text-secondary)]">
                        Base Stake ($)
                      </label>
                      <input
                        type="number"
                        min="0.35"
                        max="5000"
                        step="0.5"
                        disabled={running}
                        value={stakeInput}
                        onChange={(e) => setStakeInput(e.target.value)}
                        className="font-mono-num w-full rounded-xl border px-3 py-1.5 font-bold outline-none focus:border-[#FF5416] disabled:opacity-60"
                        style={{
                          borderColor: "var(--ti-border-strong)",
                          backgroundColor: "var(--ti-bg-elevated)",
                        }}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[10.5px] font-semibold text-[var(--ti-text-secondary)]">
                        Target ($)
                      </label>
                      <input
                        type="number"
                        min="0.5"
                        step="1"
                        disabled={running}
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
                        disabled={running}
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

                  {/* Virtual Hook Filter */}
                  <div
                    className="space-y-2.5 rounded-xl border p-3"
                    style={{
                      borderColor: virtualHookEnabled ? "#06B6D4" : "var(--ti-border-subtle)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Shield className="h-4 w-4 text-cyan-400" />
                        <div>
                          <div className="flex items-center gap-1.5">
                            <span className="block text-xs font-extrabold">
                              Virtual Hook Pre-Filter
                            </span>
                            <HelpTipButton
                              topic={BOT_HELP_TOPICS.precisionStrike}
                              ariaLabel="Explain Virtual Hook Pre-Filter"
                            />
                          </div>
                          <span className="text-[10px] text-[var(--ti-text-muted)]">
                            Wait for simulated loss streak before firing cash trades
                          </span>
                        </div>
                      </div>
                      <button
                        type="button"
                        disabled={running}
                        onClick={() => setVirtualHookEnabled((v) => !v)}
                        className={`rounded-full px-3 py-1 text-[10.5px] font-extrabold transition cursor-pointer disabled:opacity-50 ${virtualHookEnabled
                            ? "bg-cyan-500 text-slate-950"
                            : "bg-[var(--ti-bg-surface)] text-[var(--ti-text-muted)]"
                          }`}
                      >
                        {virtualHookEnabled ? "ON" : "OFF"}
                      </button>
                    </div>

                    {virtualHookEnabled && (
                      <div className="grid grid-cols-2 gap-2.5 border-t pt-2.5 text-xs" style={{ borderColor: "var(--ti-border-subtle)" }}>
                        <div>
                          <label className="mb-1 block text-[10px] font-semibold text-[var(--ti-text-secondary)]">
                            Virtual Losses Required
                          </label>
                          <input
                            type="number"
                            min="1"
                            max="5"
                            disabled={running}
                            value={virtualTriggerCount}
                            onChange={(e) =>
                              setVirtualTriggerCount(
                                Math.max(1, Math.min(5, Math.round(Number(e.target.value) || 1)))
                              )
                            }
                            className="font-mono-num w-full rounded-xl border px-2.5 py-1.5 font-bold outline-none"
                            style={{
                              borderColor: "var(--ti-border-strong)",
                              backgroundColor: "var(--ti-bg-surface)",
                            }}
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[10px] font-semibold text-[var(--ti-text-secondary)]">
                            After Real Win
                          </label>
                          <select
                            disabled={running}
                            value={backToVirtualOnWin ? "virtual" : "stay"}
                            onChange={(e) => setBackToVirtualOnWin(e.target.value === "virtual")}
                            className="w-full rounded-xl border px-2.5 py-1.5 font-semibold outline-none"
                            style={{
                              borderColor: "var(--ti-border-strong)",
                              backgroundColor: "var(--ti-bg-surface)",
                            }}
                          >
                            <option value="virtual">Return to Virtual</option>
                            <option value="stay">Stay Real</option>
                          </select>
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Money Management & Smart Cumulative Recovery */}
                  <div className="space-y-2.5">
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
                          disabled={running}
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
                      baseStake={baseStake}
                      profitFactor={profitFactor}
                      multiplierInput={multInput}
                      onMultiplierChange={handleMultiplierChange}
                      autoMatch={autoMatchMult}
                      maxStepsInput={maxStepsInput}
                      onMaxStepsChange={setMaxStepsInput}
                      disabled={running}
                    />

                    {recoveryStrategy === "martingale" && (
                      <div className="flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-[var(--ti-text-secondary)]">
                          When Max Steps Reached:
                        </span>
                        <div className="inline-flex gap-1.5">
                          {(
                            [
                              { id: "stop", label: "Stop Bot" },
                              { id: "reset", label: "Reset to Base" },
                            ] as const
                          ).map((opt) => (
                            <button
                              key={opt.id}
                              type="button"
                              disabled={running}
                              onClick={() => setOnMaxLevel(opt.id)}
                              className={`rounded-lg border px-2.5 py-1 font-bold transition cursor-pointer ${onMaxLevel === opt.id
                                  ? "border-[#FF5416] bg-[#FF5416] text-white"
                                  : "text-[var(--ti-text-muted)]"
                                }`}
                              style={
                                onMaxLevel === opt.id
                                  ? undefined
                                  : {
                                    borderColor: "var(--ti-border-subtle)",
                                    backgroundColor: "var(--ti-bg-elevated)",
                                  }
                              }
                            >
                              {opt.label}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Cooldowns & Runtime Cap */}
                  <div className="grid grid-cols-3 gap-2 text-xs">
                    <div>
                      <label className="mb-1 flex items-center gap-1 text-[10px] font-semibold text-[var(--ti-text-secondary)]">
                        <Clock className="h-3 w-3" />
                        <span>Win Delay (s)</span>
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="30"
                        disabled={running}
                        value={delayWinSec}
                        onChange={(e) => setDelayWinSec(e.target.value)}
                        className="font-mono-num w-full rounded-xl border px-2.5 py-1.5 font-bold outline-none"
                        style={{
                          borderColor: "var(--ti-border-strong)",
                          backgroundColor: "var(--ti-bg-elevated)",
                        }}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[10px] font-semibold text-[var(--ti-text-secondary)]">
                        Loss Delay (s)
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="30"
                        disabled={running}
                        value={delayLossSec}
                        onChange={(e) => setDelayLossSec(e.target.value)}
                        className="font-mono-num w-full rounded-xl border px-2.5 py-1.5 font-bold outline-none"
                        style={{
                          borderColor: "var(--ti-border-strong)",
                          backgroundColor: "var(--ti-bg-elevated)",
                        }}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[10px] font-semibold text-[var(--ti-text-secondary)]">
                        Auto Stop (m)
                      </label>
                      <input
                        type="number"
                        min="0"
                        max="360"
                        disabled={running}
                        value={maxRuntimeMin}
                        onChange={(e) => setMaxRuntimeMin(e.target.value)}
                        className="font-mono-num w-full rounded-xl border px-2.5 py-1.5 font-bold outline-none"
                        style={{
                          borderColor: "var(--ti-border-strong)",
                          backgroundColor: "var(--ti-bg-elevated)",
                        }}
                      />
                    </div>
                  </div>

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
                        disabled={running}
                        onChange={(e) => setConfirmReal(e.target.checked)}
                        className="mt-0.5 accent-[#FF5416]"
                      />
                      <span>
                        Confirm real-account execution on{" "}
                        <strong>{user?.active_account?.login_id}</strong>
                      </span>
                    </label>
                  )}

                  {/* Launch / Stop Controls */}
                  <div className="flex items-center gap-2">
                    {running ? (
                      <button
                        type="button"
                        onClick={() => {
                          setRunning(false);
                          pushLog("Precision Strike paused by operator.", "warn");
                        }}
                        className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border border-[var(--ti-danger)] bg-[var(--ti-danger-soft)] py-3 text-xs font-extrabold text-[var(--ti-danger)] transition hover:brightness-110 cursor-pointer"
                      >
                        <Square className="h-3.5 w-3.5 fill-current" />
                        <span>Stop Precision Strike</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleStart(openConnectModal)}
                        className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6B35] via-[#FF5416] to-[#DC2626] py-3 text-xs font-extrabold text-white shadow-[0_10px_24px_-8px_rgba(255,84,22,0.55)] transition hover:brightness-110 cursor-pointer"
                      >
                        {virtualHookEnabled ? (
                          <Zap className="h-4 w-4" />
                        ) : (
                          <Flame className="h-4 w-4" />
                        )}
                        <span>Start Precision Strike</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={handleResetSession}
                      title="Reset Session"
                      aria-label="Reset Session"
                      className="inline-flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border text-[var(--ti-text-secondary)] transition hover:border-[var(--ti-warning)] hover:text-[var(--ti-warning)] cursor-pointer"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      <RotateCcw className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </aside>
            </div>

            <TradeJournalPanel botSlug="precision-strike" botTitle="Precision Strike" />
          </div>
  );
}}
    </WorkspaceShell >
  );
}
