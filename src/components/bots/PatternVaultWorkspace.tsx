"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  Crosshair,
  Flame,
  HelpCircle,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Square,
  TrendingDown,
  TrendingUp,
  X,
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
import { useTickStore, type TickPoint } from "@/stores/tickStore";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { SessionPnlHud } from "@/components/trading/SessionPnlHud";
import { HelpTipButton } from "@/components/trading/BotHelpModal";
import { BOT_HELP_TOPICS } from "@/components/trading/botHelpTopics";
import { SmartRecoveryControl } from "@/components/trading/SmartRecoveryControl";
import { TradeJournalPanel } from "@/components/trading/TradeJournalPanel";

type VaultTradeMode =
  | "DIGITDIFF"
  | "DIGITOVER"
  | "DIGITUNDER"
  | "DIGITODD"
  | "DIGITEVEN"
  | "CALL"
  | "PUT";

type StrategyTab = "EO" | "LH" | "RF" | "DIFF";
type RecoveryMode = "martingale" | "fixed" | "anti_martingale";
type PatternMatchMode = "fresh" | "sliding";
type RunStatus = "standby" | "running" | "paused" | "stopped_tp" | "stopped_sl" | "stopped_manual";

interface VaultMarketOption {
  symbol: string;
  label: string;
}

const VAULT_MARKET_GROUPS: Array<{ group: string; items: VaultMarketOption[] }> = [
  {
    group: "Volatility (1s) Index",
    items: [
      { symbol: "1HZ10V", label: "Volatility 10 (1s) Index" },
      { symbol: "1HZ25V", label: "Volatility 25 (1s) Index" },
      { symbol: "1HZ50V", label: "Volatility 50 (1s) Index" },
      { symbol: "1HZ75V", label: "Volatility 75 (1s) Index" },
      { symbol: "1HZ100V", label: "Volatility 100 (1s) Index" },
    ],
  },
  {
    group: "Jump Index",
    items: [
      { symbol: "JD10", label: "Jump 10 Index" },
      { symbol: "JD25", label: "Jump 25 Index" },
      { symbol: "JD50", label: "Jump 50 Index" },
      { symbol: "JD75", label: "Jump 75 Index" },
      { symbol: "JD100", label: "Jump 100 Index" },
    ],
  },
  {
    group: "Volatility Index",
    items: [
      { symbol: "R_10", label: "Volatility 10 Index" },
      { symbol: "R_25", label: "Volatility 25 Index" },
      { symbol: "R_50", label: "Volatility 50 Index" },
      { symbol: "R_75", label: "Volatility 75 Index" },
      { symbol: "R_100", label: "Volatility 100 Index" },
    ],
  },
];

const STRATEGY_TABS: Array<{ id: StrategyTab; label: string; modes: VaultTradeMode[] }> = [
  { id: "EO", label: "Odd / Even", modes: ["DIGITODD", "DIGITEVEN"] },
  { id: "LH", label: "Over / Under", modes: ["DIGITOVER", "DIGITUNDER"] },
  { id: "RF", label: "Rise / Fall", modes: ["CALL", "PUT"] },
  { id: "DIFF", label: "Differs", modes: ["DIGITDIFF"] },
];

const MODE_LABELS: Record<VaultTradeMode, string> = {
  DIGITDIFF: "Digit Differs",
  DIGITOVER: "Digit Over",
  DIGITUNDER: "Digit Under",
  DIGITODD: "Digit ODD",
  DIGITEVEN: "Digit EVEN",
  CALL: "Only Rise",
  PUT: "Only Fall",
};

const FAMILY_META: Record<
  StrategyTab,
  {
    title: string;
    placeholder: string;
    hint: string;
    presets: Array<{ label: string; value: string }>;
  }
> = {
  EO: {
    title: "Parity Trigger Pattern (O = Odd, E = Even)",
    placeholder: "e.g. OOOOO or EOEO (blank = instant)",
    hint: "Fires automatically once consecutive live digits match your O/E sequence.",
    presets: [
      { label: "OOOOO", value: "OOOOO" },
      { label: "EEEEE", value: "EEEEE" },
      { label: "EOEO", value: "EOEO" },
      { label: "OOEE", value: "OOEE" },
      { label: "Instant", value: "" },
    ],
  },
  LH: {
    title: "Barrier Trigger Pattern (L = Low, H = High)",
    placeholder: "e.g. LLL or HHH (blank = instant)",
    hint: "Tracks ticks Low/High relative to your target barrier before firing.",
    presets: [
      { label: "LLL", value: "LLL" },
      { label: "LL", value: "LL" },
      { label: "HHH", value: "HHH" },
      { label: "HH", value: "HH" },
      { label: "Instant", value: "" },
    ],
  },
  RF: {
    title: "Spot Momentum Pattern (R = Rise, F = Fall)",
    placeholder: "e.g. FFF or RRR (blank = instant)",
    hint: "Captures tick-to-tick reversals or continuation streaks automatically.",
    presets: [
      { label: "FFF", value: "FFF" },
      { label: "RRR", value: "RRR" },
      { label: "FF", value: "FF" },
      { label: "RR", value: "RR" },
      { label: "RFR", value: "RFR" },
      { label: "Instant", value: "" },
    ],
  },
  DIFF: {
    title: "Differs Trigger (DD = Auto Repeat, or exact digits)",
    placeholder: "e.g. DD, DDD, 44, or blank = instant",
    hint: "DD auto-targets any repeated digit (e.g. 4->4 fires Differs 4 instantly).",
    presets: [
      { label: "DD (2x Repeat)", value: "DD" },
      { label: "DDD (3x Repeat)", value: "DDD" },
      { label: "00", value: "00" },
      { label: "99", value: "99" },
      { label: "Instant", value: "" },
    ],
  },
};

function getStrategyTab(mode: VaultTradeMode): StrategyTab {
  if (mode === "DIGITODD" || mode === "DIGITEVEN") return "EO";
  if (mode === "DIGITOVER" || mode === "DIGITUNDER") return "LH";
  if (mode === "CALL" || mode === "PUT") return "RF";
  return "DIFF";
}

function getDefaultPattern(mode: VaultTradeMode): string {
  switch (mode) {
    case "DIGITODD":
      return "OOOOO";
    case "DIGITEVEN":
      return "EEEEE";
    case "DIGITOVER":
      return "LLL";
    case "DIGITUNDER":
      return "HHH";
    case "CALL":
      return "FFF";
    case "PUT":
      return "RRR";
    case "DIGITDIFF":
      return "DD";
  }
}

function sanitizePattern(raw: string, mode: VaultTradeMode): string {
  const tab = getStrategyTab(mode);
  const up = raw.toUpperCase();
  if (tab === "EO") return up.replace(/[^EO]/g, "").slice(0, 12);
  if (tab === "LH") return up.replace(/[^LH]/g, "").slice(0, 12);
  if (tab === "RF") return up.replace(/[^RF]/g, "").slice(0, 12);
  if (up.includes("D")) {
    return "D".repeat(Math.min(5, up.replace(/[^D]/g, "").length));
  }
  return up.replace(/[^0-9]/g, "").slice(0, 6);
}

function getMarketLabel(sym: string): string {
  for (const g of VAULT_MARKET_GROUPS) {
    const found = g.items.find((i) => i.symbol === sym);
    if (found) return found.label;
  }
  return sym;
}

function buildSignalTokens(
  mode: VaultTradeMode,
  digits: number[],
  ticks: TickPoint[],
  barrier: number
): string[] {
  const tab = getStrategyTab(mode);
  if (tab === "EO") {
    return digits.slice(-16).map((d) => (d % 2 === 0 ? "E" : "O"));
  }
  if (tab === "LH") {
    return digits.slice(-16).map((d) => {
      const isLow = mode === "DIGITOVER" ? d <= barrier : d < barrier;
      return isLow ? "L" : "H";
    });
  }
  if (tab === "RF") {
    const slice = ticks.slice(-17);
    const out: string[] = [];
    for (let i = 1; i < slice.length; i++) {
      if (slice[i].quote > slice[i - 1].quote) out.push("R");
      else if (slice[i].quote < slice[i - 1].quote) out.push("F");
      else out.push("=");
    }
    return out;
  }
  return digits.slice(-16).map(String);
}

function longestSuffixPrefixMatch(stream: string[], pattern: string): number {
  if (!pattern || stream.length === 0) return 0;
  for (let len = Math.min(pattern.length, stream.length); len >= 1; len--) {
    if (stream.slice(-len).join("") === pattern.slice(0, len)) {
      return len;
    }
  }
  return 0;
}

function evaluatePatternState(
  mode: VaultTradeMode,
  pattern: string,
  digits: number[],
  ticks: TickPoint[],
  barrier: number
): {
  matched: boolean;
  progress: number;
  targetLen: number;
  tokens: string[];
  dynamicBarrier?: number;
} {
  const clean = sanitizePattern(pattern, mode);
  const tokens = buildSignalTokens(mode, digits, ticks, barrier);

  if (!clean) {
    return { matched: false, progress: 0, targetLen: 0, tokens };
  }

  if (mode === "DIGITDIFF" && /^D+$/.test(clean)) {
    const need = Math.max(2, clean.length);
    if (digits.length === 0) {
      return { matched: false, progress: 0, targetLen: need, tokens };
    }
    const last = digits[digits.length - 1];
    let run = 0;
    for (let i = digits.length - 1; i >= 0 && run < need; i--) {
      if (digits[i] === last) run += 1;
      else break;
    }
    return {
      matched: run >= need,
      progress: Math.min(need, run),
      targetLen: need,
      tokens,
      dynamicBarrier: run >= need ? last : undefined,
    };
  }

  const progress = longestSuffixPrefixMatch(tokens, clean);
  return {
    matched: progress === clean.length && tokens.length >= clean.length,
    progress,
    targetLen: clean.length,
    tokens,
  };
}

interface ActivityEntry {
  id: number;
  time: string;
  text: string;
  tone: "info" | "match" | "win" | "loss" | "warn";
}

interface SessionTradeRow {
  id: number;
  time: string;
  modeLabel: string;
  market: string;
  detail: string;
  stake: number;
  payout: number;
  profit: number;
  won: boolean;
}

export function PatternVaultWorkspace() {
  const { symbol, spot, pipSize, lastDigit, digitsHistory, ticksHistory, wsStatus } =
    useTickStore(
      useShallow((s) => ({
        symbol: s.symbol,
        spot: s.spot,
        pipSize: s.pipSize,
        lastDigit: s.lastDigit,
        digitsHistory: s.digitsHistory,
        ticksHistory: s.ticksHistory,
        wsStatus: s.wsStatus,
      }))
    );
  const user = useAuthStore((s) => s.user);
  const activeBalance = useAuthStore((s) => s.activeBalance);
  const addConsoleEntry = useConsoleStore((s) => s.addEntry);

  const [tradeMode, setTradeMode] = useState<VaultTradeMode>("DIGITODD");
  const [pattern, setPattern] = useState<string>("OOOOO");
  const [patternMatchMode, setPatternMatchMode] = useState<PatternMatchMode>("fresh");
  const [barrier, setBarrier] = useState<number>(4);
  const [market, setMarket] = useState<string>(symbol || "1HZ100V");
  const [tickDuration, setTickDuration] = useState<number>(1);
  const [stakeInput, setStakeInput] = useState<string>("0.35");
  const [tpInput, setTpInput] = useState<string>("35");
  const [slInput, setSlInput] = useState<string>("10");
  const [recoveryMode, setRecoveryMode] = useState<RecoveryMode>("martingale");
  const [multInput, setMultInput] = useState<string>("2.05");
  const [autoMatchMult, setAutoMatchMult] = useState<boolean>(true);
  const [stepsInput, setStepsInput] = useState<string>("6");
  const [confirmReal, setConfirmReal] = useState(false);

  const [runStatus, setRunStatus] = useState<RunStatus>("standby");
  const [startBalance, setStartBalance] = useState<number | null>(null);
  const [sessionPnl, setSessionPnl] = useState<number>(0);
  const [lastReturn, setLastReturn] = useState<number>(0);
  const [peakStake, setPeakStake] = useState<number>(0.35);
  const [currentStake, setCurrentStake] = useState<number>(0.35);
  const [step, setStep] = useState<number>(0);
  const [cumLoss, setCumLoss] = useState<number>(0);
  const [winsCount, setWinsCount] = useState<number>(0);
  const [tradesCount, setTradesCount] = useState<number>(0);
  const [consoleTab, setConsoleTab] = useState<"scanner" | "contracts">("scanner");
  const [activityLogs, setActivityLogs] = useState<ActivityEntry[]>([
    {
      id: 1,
      time: "READY",
      text: "Pattern Engine initialized. Choose any Mode, custom Pattern, or press Launch Engine.",
      tone: "info",
    },
  ]);
  const [sessionTrades, setSessionTrades] = useState<SessionTradeRow[]>([]);
  const [inFlight, setInFlight] = useState(false);
  const [configError, setConfigError] = useState<string | null>(null);
  const [freshAfterTs, setFreshAfterTs] = useState<number>(0);
  const [showPatternModeInfo, setShowPatternModeInfo] = useState<boolean>(false);

  const lastTickTsRef = useRef<number>(0);
  const freshAfterTsRef = useRef<number>(0);
  const inFlightRef = useRef<boolean>(false);
  const runStatusRef = useRef<RunStatus>("standby");
  const wasLockedRef = useRef<boolean>(false);
  const logSeqRef = useRef<number>(1);
  const runtimeRef = useRef({
    sessionPnl: 0,
    tradesCount: 0,
    winsCount: 0,
    step: 0,
    cumLoss: 0,
    currentStake: 0.35,
    peakStake: 0.35,
  });
  const connectModalRef = useRef<(() => void) | null>(null);
  const executeRef = useRef<
    ((triggerReason: string, overrideBarrier?: number) => Promise<void>) | null
  >(null);

  runStatusRef.current = runStatus;

  const isReal = user?.active_account?.account_type === "real";
  const activeTab = getStrategyTab(tradeMode);
  const activeMeta = FAMILY_META[activeTab];
  const usesBarrier =
    tradeMode === "DIGITDIFF" || tradeMode === "DIGITOVER" || tradeMode === "DIGITUNDER";
  const activePattern = sanitizePattern(pattern, tradeMode);
  const isAutoRepeatDiff = tradeMode === "DIGITDIFF" && /^D+$/.test(activePattern);
  const isRunning = runStatus === "running";
  const isPaused = runStatus === "paused";
  const isLocked = isRunning || isPaused;

  const baseStake = Math.max(0.35, Number(stakeInput) || 0.35);
  const targetProfit = Math.max(0.5, Number(tpInput) || 35);
  const stopLoss = Math.max(0.35, Number(slInput) || 10);
  const profitFactor = getContractProfitFactor(
    tradeMode as ContractKind,
    usesBarrier ? barrier : undefined
  );
  const suggestedMult = getSuggestedMultiplier(profitFactor);
  const multiplier = Math.max(1.0, Math.min(50, Number(multInput) || suggestedMult));
  const useExactCumulative =
    recoveryMode === "martingale" && multiplier >= suggestedMult - 0.05;
  const requestedMaxSteps = Math.max(
    1,
    Math.min(MAX_RECOVERY_STEPS_UI, Math.round(Number(stepsInput) || 6))
  );
  const maxSteps =
    recoveryMode === "martingale"
      ? Math.min(
          requestedMaxSteps,
          computeMaxFeasibleSteps(
            baseStake,
            multiplier,
            profitFactor,
            useExactCumulative,
            MAX_DERIV_STAKE
          ).maxFeasibleSteps
        )
      : requestedMaxSteps;

  useEffect(() => {
    if (autoMatchMult) {
      setMultInput(suggestedMult.toFixed(2));
    }
  }, [autoMatchMult, suggestedMult]);

  useEffect(() => {
    if (wasLockedRef.current && !isLocked) {
      setTpInput("35");
      setSlInput("10");
    }
    wasLockedRef.current = isLocked;
  }, [isLocked]);

  useEffect(() => {
    if (!isLocked && runtimeRef.current.step === 0) {
      runtimeRef.current.currentStake = baseStake;
      runtimeRef.current.peakStake = baseStake;
      setCurrentStake(baseStake);
      setPeakStake(baseStake);
    }
  }, [baseStake, isLocked]);

  useEffect(() => {
    if (market && useTickStore.getState().symbol !== market) {
      publicMarketSocket.changeSymbol(market);
    }
  }, [market]);

  useEffect(() => {
    if (activeBalance !== null && startBalance === null) {
      setStartBalance(activeBalance);
    }
  }, [activeBalance, startBalance]);

  const effectiveStartBal = startBalance ?? activeBalance ?? 10000;
  const effectiveCurBal =
    activeBalance ?? Math.round((effectiveStartBal + sessionPnl) * 100) / 100;
  const sessionRoiPct =
    effectiveStartBal > 0 ? Math.round((sessionPnl / effectiveStartBal) * 10000) / 100 : 0;

  const signalEval = useMemo(() => {
    if (patternMatchMode === "fresh" && freshAfterTs > 0 && activePattern) {
      const freshTicks = ticksHistory.filter((t) => t.ts > freshAfterTs);
      if (freshTicks.length === 0) {
        return {
          matched: false,
          progress: 0,
          targetLen: activePattern.length,
          tokens: buildSignalTokens(tradeMode, digitsHistory, ticksHistory, barrier),
        };
      }
      const freshDigits = digitsHistory.slice(-freshTicks.length);
      const rfTicks =
        getStrategyTab(tradeMode) === "RF"
          ? ticksHistory.slice(-(freshTicks.length + 1))
          : freshTicks;
      const scoped = evaluatePatternState(
        tradeMode,
        activePattern,
        freshDigits,
        rfTicks,
        barrier
      );
      return {
        ...scoped,
        tokens: buildSignalTokens(tradeMode, digitsHistory, ticksHistory, barrier),
      };
    }
    return evaluatePatternState(tradeMode, activePattern, digitsHistory, ticksHistory, barrier);
  }, [patternMatchMode, freshAfterTs, tradeMode, activePattern, digitsHistory, ticksHistory, barrier]);

  const riskGaugeRatio = useMemo(() => {
    if (sessionPnl >= 0) {
      return Math.min(100, 50 + (sessionPnl / targetProfit) * 50);
    }
    return Math.max(0, 50 - (Math.abs(sessionPnl) / stopLoss) * 50);
  }, [sessionPnl, targetProfit, stopLoss]);

  function pushLog(text: string, tone: ActivityEntry["tone"] = "info") {
    logSeqRef.current += 1;
    const nextId = logSeqRef.current;
    setActivityLogs((prev) => [
      {
        id: nextId,
        time: new Date().toLocaleTimeString([], { hour12: false }),
        text,
        tone,
      },
      ...prev.slice(0, 59),
    ]);
  }

  function selectStrategyTab(tabId: StrategyTab) {
    if (isLocked) return;
    const found = STRATEGY_TABS.find((t) => t.id === tabId);
    if (!found) return;
    const nextMode = found.modes[0];
    setTradeMode(nextMode);
    setPattern(getDefaultPattern(nextMode));
    if (nextMode === "DIGITOVER" && barrier > 8) setBarrier(8);
    if (nextMode === "DIGITUNDER" && barrier < 1) setBarrier(1);
    setConfigError(null);
  }

  function selectSubMode(nextMode: VaultTradeMode) {
    if (isLocked) return;
    setTradeMode(nextMode);
    setPattern(getDefaultPattern(nextMode));
    if (nextMode === "DIGITOVER" && barrier > 8) setBarrier(8);
    if (nextMode === "DIGITUNDER" && barrier < 1) setBarrier(1);
    setConfigError(null);
  }

  async function executeSingleTrade(triggerReason: string, overrideBarrier?: number) {
    if (inFlightRef.current || runStatusRef.current !== "running") return;
    if (!user) {
      setRunStatus("standby");
      runStatusRef.current = "standby";
      connectModalRef.current?.();
      return;
    }
    if (isReal && !confirmReal) {
      setRunStatus("stopped_manual");
      runStatusRef.current = "stopped_manual";
      pushLog("Paused: Confirm real-account execution checkbox first.", "warn");
      return;
    }

    inFlightRef.current = true;
    setInFlight(true);
    const cur = runtimeRef.current;
    const stakeToUse = Math.max(0.35, Math.round(cur.currentStake * 100) / 100);
    const activeBarrierNum = overrideBarrier ?? barrier;
    const nextPeak = Math.max(cur.peakStake, stakeToUse);
    runtimeRef.current.peakStake = nextPeak;
    setPeakStake(nextPeak);
    pushLog(
      `${triggerReason} -> Firing ${MODE_LABELS[tradeMode]}${
        usesBarrier ? ` (${activeBarrierNum})` : ""
      } ($${stakeToUse.toFixed(2)})`,
      "match"
    );

    try {
      const trade = await executeInstantTrade({
        market,
        contract_type: tradeMode as ContractKind,
        stake: stakeToUse,
        duration: tickDuration,
        duration_unit: "t",
        barrier: usesBarrier ? String(activeBarrierNum) : undefined,
        sim_payout_factor: profitFactor,
        confirm_real: isReal ? confirmReal : false,
        bot_slug: "strategy-vault",
      });

      const won = trade.status === "won";
      const nextPnl = Math.round((cur.sessionPnl + trade.profit) * 100) / 100;
      const nextTrades = cur.tradesCount + 1;
      const nextWins = cur.winsCount + (won ? 1 : 0);

      let nextStep = 0;
      let nextCumLoss = 0;
      let nextStake = baseStake;
      let hitStepCapReset = false;

      if (recoveryMode === "fixed") {
        nextStep = 0;
        nextCumLoss = 0;
        nextStake = baseStake;
      } else if (recoveryMode === "martingale") {
        if (won) {
          nextStep = 0;
          nextCumLoss = 0;
          nextStake = baseStake;
        } else {
          const candidateStep = cur.step + 1;
          if (candidateStep > maxSteps) {
            // Reset cleanly back to base stake when Max Recovery Steps limit is reached
            nextStep = 0;
            nextCumLoss = 0;
            nextStake = baseStake;
            hitStepCapReset = true;
          } else {
            nextStep = candidateStep;
            nextCumLoss = Math.round((cur.cumLoss + stakeToUse) * 100) / 100;
            nextStake = useExactCumulative
              ? computeNextCumulativeRecoveryStake(baseStake, nextCumLoss, profitFactor)
              : Math.min(
                  MAX_DERIV_STAKE,
                  Math.round(baseStake * Math.pow(multiplier, nextStep) * 100) / 100
                );
          }
        }
      } else {
        // anti_martingale
        if (!won || cur.step + 1 > maxSteps) {
          nextStep = 0;
          nextCumLoss = 0;
          nextStake = baseStake;
        } else {
          nextStep = cur.step + 1;
          nextCumLoss = 0;
          nextStake = Math.min(
            MAX_DERIV_STAKE,
            Math.round(baseStake * Math.pow(multiplier, nextStep) * 100) / 100
          );
        }
      }

      runtimeRef.current = {
        sessionPnl: nextPnl,
        tradesCount: nextTrades,
        winsCount: nextWins,
        step: nextStep,
        cumLoss: nextCumLoss,
        currentStake: nextStake,
        peakStake: nextPeak,
      };

      setSessionPnl(nextPnl);
      setLastReturn(trade.profit);
      setTradesCount(nextTrades);
      setWinsCount(nextWins);
      setStep(nextStep);
      setCumLoss(nextCumLoss);
      setCurrentStake(nextStake);

      const detailText = activePattern
        ? overrideBarrier !== undefined
          ? `${activePattern}->D${overrideBarrier}`
          : activePattern
        : usesBarrier
          ? `Digit ${activeBarrierNum}`
          : `${tickDuration}T`;

      setSessionTrades((prev) => [
        {
          id: trade.id,
          time: new Date().toLocaleTimeString([], { hour12: false }),
          modeLabel: MODE_LABELS[tradeMode],
          market,
          detail: detailText,
          stake: stakeToUse,
          payout: trade.payout,
          profit: trade.profit,
          won,
        },
        ...prev.slice(0, 49),
      ]);

      addConsoleEntry({
        level: won ? "success" : "warn",
        category: "trades",
        message: `Strategy Vault ${MODE_LABELS[tradeMode]} ${won ? "WON" : "LOST"} (${market}): ${
          trade.profit >= 0 ? "+" : ""
        }$${trade.profit.toFixed(2)} · Session ${nextPnl >= 0 ? "+" : ""}$${nextPnl.toFixed(2)}`,
      });

      pushLog(
        `${won ? "WON" : "LOST"} ${MODE_LABELS[tradeMode]} · Stake $${stakeToUse.toFixed(2)} -> ${
          trade.profit >= 0 ? "+" : ""
        }$${trade.profit.toFixed(2)} (Session ${nextPnl >= 0 ? "+" : ""}$${nextPnl.toFixed(2)})`,
        won ? "win" : "loss"
      );

      if (hitStepCapReset) {
        pushLog(
          `Max Recovery Step (${maxSteps}) reached — stake reset safely to Base $${baseStake.toFixed(2)}.`,
          "warn"
        );
      }

      if (nextPnl >= targetProfit) {
        setRunStatus("stopped_tp");
        runStatusRef.current = "stopped_tp";
        pushLog(`Target Profit (+$${targetProfit.toFixed(2)}) reached! Engine stopped.`, "win");
      } else if (nextPnl <= -Math.abs(stopLoss)) {
        setRunStatus("stopped_sl");
        runStatusRef.current = "stopped_sl";
        pushLog(`Stop Loss (-$${stopLoss.toFixed(2)}) reached. Engine halted safely.`, "warn");
      }
    } catch (err) {
      setRunStatus("stopped_manual");
      runStatusRef.current = "stopped_manual";
      pushLog(err instanceof Error ? err.message : "Trade execution failed", "warn");
    } finally {
      const latestSettledTs =
        useTickStore.getState().ticksHistory[useTickStore.getState().ticksHistory.length - 1]?.ts ??
        Date.now();
      lastTickTsRef.current = latestSettledTs;
      freshAfterTsRef.current = latestSettledTs;
      setFreshAfterTs(latestSettledTs);
      inFlightRef.current = false;
      setInFlight(false);
    }
  }

  executeRef.current = executeSingleTrade;

  useEffect(() => {
    if (runStatus !== "running" || !activePattern || inFlightRef.current) return;
    const latestTick = ticksHistory[ticksHistory.length - 1];
    if (!latestTick || latestTick.ts <= lastTickTsRef.current) return;
    lastTickTsRef.current = latestTick.ts;

    let check;
    if (patternMatchMode === "fresh") {
      const freshTicks = ticksHistory.filter((t) => t.ts > freshAfterTsRef.current);
      if (freshTicks.length === 0) return;
      const freshDigits = digitsHistory.slice(-freshTicks.length);
      const rfTicks =
        getStrategyTab(tradeMode) === "RF"
          ? ticksHistory.slice(-(freshTicks.length + 1))
          : freshTicks;
      check = evaluatePatternState(tradeMode, activePattern, freshDigits, rfTicks, barrier);
    } else {
      check = evaluatePatternState(tradeMode, activePattern, digitsHistory, ticksHistory, barrier);
    }

    if (check.matched) {
      const reason =
        check.dynamicBarrier !== undefined
          ? `Repeat [${String(check.dynamicBarrier).repeat(check.targetLen)}] matched`
          : `Pattern [${activePattern}] matched`;
      void executeRef.current?.(reason, check.dynamicBarrier);
    }
  }, [runStatus, activePattern, patternMatchMode, tradeMode, barrier, digitsHistory, ticksHistory]);

  useEffect(() => {
    if (runStatus !== "running" || activePattern) return;
    const timer = setInterval(() => {
      void executeRef.current?.(`Instant (${MODE_LABELS[tradeMode]})`);
    }, 2200);
    return () => clearInterval(timer);
  }, [runStatus, activePattern, tradeMode]);

  function handleLaunch(openConnectModal: () => void) {
    setConfigError(null);
    if (!user) {
      openConnectModal();
      return;
    }

    const s = Number(stakeInput);
    const tp = Number(tpInput);
    const sl = Number(slInput);
    if (Number.isNaN(s) || s < 0.35) {
      setConfigError("Base stake must be at least $0.35.");
      return;
    }
    if (Number.isNaN(tp) || tp <= 0 || Number.isNaN(sl) || sl < s) {
      setConfigError("Target must be > 0 and Stop Loss must be >= Base Stake.");
      return;
    }
    if (recoveryMode === "martingale" && maxSteps === 0) {
      setConfigError(
        "Deriv $5,000 limit active: lower Base Stake or switch to Same Stake before launching."
      );
      return;
    }
    if (tradeMode === "DIGITDIFF" && activePattern === "D") {
      setConfigError("Use DD or DDD for auto-repeat, or pick a specific digit.");
      return;
    }
    if (isReal && !confirmReal) {
      setConfigError("Confirm real-account execution checkbox first.");
      return;
    }

    const roundedBase = Math.round(s * 100) / 100;
    if (runStatus === "stopped_tp" || runStatus === "stopped_sl" || runStatus === "stopped_manual") {
      setStartBalance(activeBalance ?? effectiveCurBal);
      setSessionPnl(0);
      setLastReturn(0);
      setStep(0);
      setCumLoss(0);
      setCurrentStake(roundedBase);
      setPeakStake(roundedBase);
      setWinsCount(0);
      setTradesCount(0);
      setSessionTrades([]);
      runtimeRef.current = {
        sessionPnl: 0,
        tradesCount: 0,
        winsCount: 0,
        step: 0,
        cumLoss: 0,
        currentStake: roundedBase,
        peakStake: roundedBase,
      };
    } else if (runStatus === "standby") {
      setStartBalance(activeBalance ?? effectiveCurBal);
      setCumLoss(0);
      setCurrentStake(roundedBase);
      setPeakStake(roundedBase);
      runtimeRef.current = {
        ...runtimeRef.current,
        step: 0,
        cumLoss: 0,
        currentStake: roundedBase,
        peakStake: roundedBase,
      };
    }

    const latest = ticksHistory[ticksHistory.length - 1];
    const anchorTs = latest?.ts ?? 0;
    lastTickTsRef.current = anchorTs;
    freshAfterTsRef.current = anchorTs;
    setFreshAfterTs(anchorTs);
    inFlightRef.current = false;
    setInFlight(false);
    setRunStatus("running");
    runStatusRef.current = "running";
    pushLog(
      activePattern
        ? `Armed ${MODE_LABELS[tradeMode]} on ${market} (${
            patternMatchMode === "fresh" ? "Fresh Reset" : "Sliding Streak"
          }) — scanning for [${activePattern}]...`
        : `Launched ${MODE_LABELS[tradeMode]} Instant runner on ${market} ($${s.toFixed(2)})`,
      "info"
    );
  }

  function handleResetSession() {
    setRunStatus("standby");
    runStatusRef.current = "standby";
    inFlightRef.current = false;
    setInFlight(false);
    setTpInput("35");
    setSlInput("10");
    setStartBalance(activeBalance ?? 10000);
    setSessionPnl(0);
    setLastReturn(0);
    setStep(0);
    setCumLoss(0);
    setCurrentStake(baseStake);
    setPeakStake(baseStake);
    setWinsCount(0);
    setTradesCount(0);
    setSessionTrades([]);
    setConfigError(null);
    const anchorTs = ticksHistory[ticksHistory.length - 1]?.ts ?? Date.now();
    lastTickTsRef.current = anchorTs;
    freshAfterTsRef.current = anchorTs;
    setFreshAfterTs(anchorTs);
    runtimeRef.current = {
      sessionPnl: 0,
      tradesCount: 0,
      winsCount: 0,
      step: 0,
      cumLoss: 0,
      currentStake: baseStake,
      peakStake: baseStake,
    };
    pushLog("Workbench reset to standby.", "info");
  }

  const slotTargets = activePattern ? activePattern.split("") : [];
  const winRate =
    tradesCount > 0 ? Math.round((winsCount / tradesCount) * 1000) / 10 : 0;

  return (
    <WorkspaceShell>
      {({ openConnectModal }) => {
        connectModalRef.current = openConnectModal;
        return (
          <div className="space-y-5">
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
                    <ShieldCheck className="h-5 w-5 text-[var(--ti-accent-primary)]" />
                    <h1 className="text-xl font-extrabold tracking-tight">Strategy Vault</h1>
                    <span
                      className="rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide"
                      style={{
                        backgroundColor: "var(--ti-accent-glow)",
                        color: "var(--ti-accent-primary)",
                      }}
                    >
                      PATTERN TRIGGER WORKBENCH
                    </span>
                    <HelpTipButton topic={BOT_HELP_TOPICS.patternFamilies} label="How it works" />
                  </div>
                  <p className="text-xs text-[var(--ti-text-secondary)]">
                    Build custom live-tick trigger patterns across Parity, Barriers, Momentum, and Auto-Repeat Differs.
                  </p>
                </div>
              </div>

              <SessionPnlHud
                botSlug="strategy-vault"
                botTitle="Strategy Vault"
                sessionPnl={sessionPnl}
                balance={activeBalance}
                connected={Boolean(user)}
                isAutoRunning={isRunning}
              />
            </div>

            <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
              <div className="space-y-4 xl:col-span-7">
                <section
                  className="rounded-2xl border p-5 space-y-4"
                  style={{
                    backgroundColor: "var(--ti-bg-surface)",
                    borderColor: "var(--ti-border-subtle)",
                    boxShadow: "var(--ti-shadow-card)",
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="flex items-center gap-2.5">
                      <span
                        className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 font-mono-num text-[11px] font-extrabold uppercase"
                        style={
                          isRunning
                            ? {
                                borderColor: "var(--ti-profit)",
                                backgroundColor: "var(--ti-profit-soft)",
                                color: "var(--ti-profit)",
                              }
                            : isPaused
                              ? {
                                  borderColor: "var(--ti-warning)",
                                  backgroundColor: "var(--ti-warning-soft)",
                                  color: "var(--ti-warning)",
                                }
                              : {
                                  borderColor: "var(--ti-border-subtle)",
                                  backgroundColor: "var(--ti-bg-elevated)",
                                  color: "var(--ti-text-secondary)",
                                }
                        }
                      >
                        <span
                          className={`h-2 w-2 rounded-full ${
                            isRunning || wsStatus === "live" ? "animate-pulse" : ""
                          }`}
                          style={{
                            backgroundColor: isPaused
                              ? "var(--ti-warning)"
                              : isRunning || wsStatus === "live"
                                ? "var(--ti-profit)"
                                : "var(--ti-text-muted)",
                          }}
                        />
                        {isRunning
                          ? "SCANNING LIVE"
                          : isPaused
                            ? "PAUSED"
                            : wsStatus === "live"
                              ? "STREAM READY"
                              : wsStatus.toUpperCase()}
                      </span>

                      <div>
                        <div className="text-xs font-extrabold">{getMarketLabel(market)}</div>
                        <div className="font-mono-num text-[11px] text-[var(--ti-text-muted)]">
                          Spot {spot !== null ? spot.toFixed(pipSize) : "--.--"} &bull;{" "}
                          {MODE_LABELS[tradeMode]} ({tickDuration}T)
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold uppercase text-[var(--ti-text-muted)]">
                        Last Digit
                      </span>
                      <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br from-[#FF6B35] to-[#DC2626] font-mono-num text-lg font-black text-white shadow-md">
                        {lastDigit ?? "–"}
                      </div>
                    </div>
                  </div>

                  <div
                    className="rounded-xl border p-3.5 space-y-3"
                    style={{
                      borderColor: "var(--ti-border-subtle)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="inline-flex items-center gap-1.5 font-extrabold uppercase tracking-wider text-[var(--ti-text-secondary)]">
                        <Crosshair className="h-3.5 w-3.5 text-[var(--ti-accent-primary)]" />
                        <span>
                          {activePattern
                            ? isAutoRepeatDiff
                              ? `Auto-Repeat Lock (${activePattern})`
                              : "Target Pattern Lock"
                            : "Instant Continuous Trigger"}
                        </span>
                      </span>

                      {activePattern ? (
                        <div className="flex items-center gap-1.5">
                          <span
                            className="rounded-md border px-1.5 py-0.5 font-mono-num text-[9.5px] font-bold uppercase"
                            style={{
                              borderColor: "var(--ti-border-subtle)",
                              backgroundColor: "var(--ti-bg-surface)",
                              color: "var(--ti-text-muted)",
                            }}
                          >
                            {patternMatchMode === "fresh" ? "Fresh Reset" : "Sliding"}
                          </span>
                          <span
                            className="rounded-md px-2 py-0.5 font-mono-num text-[10.5px] font-extrabold"
                          style={{
                            backgroundColor: signalEval.matched
                              ? "var(--ti-profit-soft)"
                              : "var(--ti-accent-glow)",
                            color: signalEval.matched
                              ? "var(--ti-profit)"
                              : "var(--ti-accent-primary)",
                          }}
                        >
                            {signalEval.matched
                              ? "TRIGGER MATCHED!"
                              : `${signalEval.progress} / ${signalEval.targetLen} Locked`}
                          </span>
                        </div>
                      ) : (
                        <span className="font-mono-num text-[10.5px] font-bold text-[var(--ti-profit)]">
                          Fires Every 2.2s
                        </span>
                      )}
                    </div>

                    {slotTargets.length > 0 && (
                      <div className="flex flex-wrap items-center gap-1.5">
                        {slotTargets.map((tok, idx) => {
                          const locked = idx < signalEval.progress;
                          return (
                            <div
                              key={idx}
                              className="flex h-9 min-w-[34px] items-center justify-center rounded-lg border px-2 font-mono-num text-xs font-black transition-all"
                              style={
                                locked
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
                              {tok}
                            </div>
                          );
                        })}
                      </div>
                    )}

                    <div
                      className="flex flex-wrap items-center gap-1 border-t pt-2.5"
                      style={{ borderColor: "var(--ti-border-subtle)" }}
                    >
                      <span className="mr-1 text-[10px] font-bold uppercase text-[var(--ti-text-muted)]">
                        Stream:
                      </span>
                      {signalEval.tokens.length === 0 ? (
                        <span className="text-[11px] text-[var(--ti-text-muted)]">
                          Waiting for live market ticks...
                        </span>
                      ) : (
                        signalEval.tokens.slice(-12).map((tok, idx, arr) => {
                          const isTrailingMatch =
                            Boolean(activePattern) && idx >= arr.length - signalEval.progress;
                          const isLatest = idx === arr.length - 1;
                          return (
                            <span
                              key={idx}
                              className="flex h-6 w-6 items-center justify-center rounded-md border font-mono-num text-[10.5px] font-extrabold"
                              style={
                                isTrailingMatch
                                  ? {
                                      borderColor: "var(--ti-profit)",
                                      backgroundColor: "var(--ti-profit-soft)",
                                      color: "var(--ti-profit)",
                                    }
                                  : isLatest
                                    ? {
                                        borderColor: "#FF5416",
                                        backgroundColor: "#FF5416",
                                        color: "#ffffff",
                                      }
                                    : {
                                        borderColor: "var(--ti-border-subtle)",
                                        backgroundColor: "var(--ti-bg-surface)",
                                        color: "var(--ti-text-secondary)",
                                      }
                              }
                            >
                              {tok}
                            </span>
                          );
                        })
                      )}
                    </div>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <div
                      className="rounded-xl border px-3 py-2"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      <span className="block text-[9.5px] font-bold uppercase text-[var(--ti-text-muted)]">
                        Start &rarr; Current
                      </span>
                      <span className="font-mono-num mt-0.5 block text-xs font-extrabold">
                        ${effectiveStartBal.toFixed(0)} &rarr; ${effectiveCurBal.toFixed(2)}
                      </span>
                    </div>

                    <div
                      className="rounded-xl border px-3 py-2"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      <span className="block text-[9.5px] font-bold uppercase text-[var(--ti-text-muted)]">
                        Next / Peak Stake
                      </span>
                      <span className="font-mono-num mt-0.5 block text-xs font-extrabold">
                        ${currentStake.toFixed(2)}{" "}
                        <span className="text-[10.5px] font-semibold text-[var(--ti-text-muted)]">
                          / ${peakStake.toFixed(2)}
                        </span>
                      </span>
                    </div>

                    <div
                      className="rounded-xl border px-3 py-2"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      <span className="block text-[9.5px] font-bold uppercase text-[var(--ti-text-muted)]">
                        Win Rate ({tradesCount}T)
                      </span>
                      <span
                        className="font-mono-num mt-0.5 block text-xs font-extrabold"
                        style={{ color: "var(--ti-profit)" }}
                      >
                        {winsCount}W &middot; {winRate.toFixed(1)}%
                      </span>
                    </div>

                    <div
                      className="rounded-xl border px-3 py-2"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      <span className="block text-[9.5px] font-bold uppercase text-[var(--ti-text-muted)]">
                        Last Trade / ROI
                      </span>
                      <span
                        className="font-mono-num mt-0.5 block text-xs font-extrabold"
                        style={{
                          color:
                            lastReturn > 0
                              ? "var(--ti-profit)"
                              : lastReturn < 0
                                ? "var(--ti-danger)"
                                : "var(--ti-text-primary)",
                        }}
                      >
                        {lastReturn >= 0 ? "+" : "-"}${Math.abs(lastReturn).toFixed(2)} (
                        {sessionRoiPct >= 0 ? "+" : ""}
                        {sessionRoiPct.toFixed(2)}%)
                      </span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between font-mono-num text-[10.5px] font-bold">
                      <span
                        className="inline-flex items-center gap-1"
                        style={{ color: "var(--ti-danger)" }}
                      >
                        <TrendingDown className="h-3 w-3" />
                        SL -${stopLoss.toFixed(2)}
                      </span>
                      <span
                        className="font-extrabold"
                        style={{
                          color:
                            sessionPnl > 0
                              ? "var(--ti-profit)"
                              : sessionPnl < 0
                                ? "var(--ti-danger)"
                                : "var(--ti-text-secondary)",
                        }}
                      >
                        Net {sessionPnl >= 0 ? "+" : "-"}${Math.abs(sessionPnl).toFixed(2)}
                      </span>
                      <span
                        className="inline-flex items-center gap-1"
                        style={{ color: "var(--ti-profit)" }}
                      >
                        TP +${targetProfit.toFixed(2)}
                        <TrendingUp className="h-3 w-3" />
                      </span>
                    </div>
                    <div
                      className="relative h-2 overflow-hidden rounded-full border"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      <div className="absolute inset-y-0 left-1/2 w-px bg-white/25" />
                      <div
                        className="absolute inset-y-0 w-3 -translate-x-1/2 rounded-full transition-all duration-300"
                        style={{
                          left: `${riskGaugeRatio}%`,
                          backgroundColor:
                            sessionPnl >= 0 ? "var(--ti-profit)" : "var(--ti-danger)",
                        }}
                      />
                    </div>
                  </div>
                </section>

                <section
                  className="overflow-hidden rounded-2xl border"
                  style={{
                    backgroundColor: "var(--ti-bg-surface)",
                    borderColor: "var(--ti-border-subtle)",
                    boxShadow: "var(--ti-shadow-card)",
                  }}
                >
                  <div
                    className="flex items-center justify-between border-b px-4 py-2.5"
                    style={{ borderColor: "var(--ti-border-subtle)" }}
                  >
                    <div className="flex items-center gap-2">
                      <Activity className="h-4 w-4 text-[var(--ti-accent-primary)]" />
                      <h2 className="text-xs font-extrabold uppercase tracking-wider">
                        Execution Feed
                      </h2>
                    </div>

                    <div
                      className="inline-flex rounded-xl border p-0.5 text-[11px] font-bold"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => setConsoleTab("scanner")}
                        className="rounded-lg px-2.5 py-1 transition cursor-pointer"
                        style={
                          consoleTab === "scanner"
                            ? {
                                backgroundColor: "var(--ti-bg-surface)",
                                color: "var(--ti-text-primary)",
                                boxShadow: "var(--ti-shadow-card)",
                              }
                            : { color: "var(--ti-text-secondary)" }
                        }
                      >
                        Scanner Log
                      </button>
                      <button
                        type="button"
                        onClick={() => setConsoleTab("contracts")}
                        className="rounded-lg px-2.5 py-1 transition cursor-pointer"
                        style={
                          consoleTab === "contracts"
                            ? {
                                backgroundColor: "var(--ti-bg-surface)",
                                color: "var(--ti-accent-primary)",
                                boxShadow: "var(--ti-shadow-card)",
                              }
                            : { color: "var(--ti-text-secondary)" }
                        }
                      >
                        Settled ({sessionTrades.length})
                      </button>
                    </div>
                  </div>

                  {consoleTab === "scanner" ? (
                    <div
                      className="max-h-56 space-y-1.5 overflow-y-auto p-3.5 font-mono-num text-[11.5px]"
                      style={{ backgroundColor: "var(--ti-console-body)" }}
                    >
                      {activityLogs.map((entry) => (
                        <div
                          key={entry.id}
                          className="flex gap-2"
                          style={{
                            color:
                              entry.tone === "win"
                                ? "var(--ti-profit)"
                                : entry.tone === "loss"
                                  ? "var(--ti-danger)"
                                  : entry.tone === "match"
                                    ? "var(--ti-accent-primary)"
                                    : entry.tone === "warn"
                                      ? "var(--ti-warning)"
                                      : "var(--ti-console-text)",
                          }}
                        >
                          <span className="shrink-0 opacity-60">[{entry.time}]</span>
                          <span>{entry.text}</span>
                        </div>
                      ))}
                    </div>
                  ) : sessionTrades.length === 0 ? (
                    <p className="p-6 text-center text-xs text-[var(--ti-text-muted)]">
                      No contracts settled in this run yet. Configure your pattern on the right and press Launch Engine.
                    </p>
                  ) : (
                    <div className="max-h-56 overflow-y-auto overflow-x-auto p-3.5">
                      <table className="w-full text-left text-xs">
                        <thead>
                          <tr
                            className="border-b text-[10px] uppercase tracking-wider text-[var(--ti-text-muted)]"
                            style={{ borderColor: "var(--ti-border-subtle)" }}
                          >
                            <th className="pb-2 pr-2">Time</th>
                            <th className="pb-2 pr-2">Mode</th>
                            <th className="pb-2 pr-2">Trigger</th>
                            <th className="pb-2 pr-2 text-right">Stake</th>
                            <th className="pb-2 text-right">P/L</th>
                          </tr>
                        </thead>
                        <tbody className="font-mono-num">
                          {sessionTrades.map((t) => (
                            <tr
                              key={t.id}
                              className="border-t"
                              style={{ borderColor: "var(--ti-border-subtle)" }}
                            >
                              <td className="py-1.5 pr-2 text-[var(--ti-text-muted)]">{t.time}</td>
                              <td className="py-1.5 pr-2 font-sans font-semibold">{t.modeLabel}</td>
                              <td className="py-1.5 pr-2 text-[var(--ti-text-secondary)]">
                                {t.detail}
                              </td>
                              <td className="py-1.5 pr-2 text-right">${t.stake.toFixed(2)}</td>
                              <td
                                className="py-1.5 text-right font-extrabold"
                                style={{
                                  color: t.won ? "var(--ti-profit)" : "var(--ti-danger)",
                                }}
                              >
                                {t.profit >= 0 ? "+" : "-"}${Math.abs(t.profit).toFixed(2)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </section>
              </div>

              <aside className="xl:col-span-5">
                <div
                  className="space-y-4 rounded-2xl border p-5"
                  style={{
                    backgroundColor: "var(--ti-bg-surface)",
                    borderColor: "var(--ti-border-subtle)",
                    boxShadow: "var(--ti-shadow-card)",
                  }}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <Sparkles className="h-4 w-4 text-[var(--ti-accent-primary)]" />
                      <h2 className="text-sm font-extrabold">Strategy &amp; Pattern Builder</h2>
                      <HelpTipButton topic={BOT_HELP_TOPICS.patternFamilies} ariaLabel="Explain Strategy Families" />
                    </div>
                    {isLocked && (
                      <span
                        className="rounded-md px-2 py-0.5 text-[10px] font-bold uppercase"
                        style={{
                          backgroundColor: "var(--ti-warning-soft)",
                          color: "var(--ti-warning)",
                        }}
                      >
                        Locked While Active
                      </span>
                    )}
                  </div>

                  <div
                    className="grid grid-cols-4 gap-1 rounded-xl border p-1 text-[11px] font-bold"
                    style={{
                      borderColor: "var(--ti-border-subtle)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  >
                    {STRATEGY_TABS.map((t) => {
                      const active = activeTab === t.id;
                      return (
                        <button
                          key={t.id}
                          type="button"
                          disabled={isLocked}
                          onClick={() => selectStrategyTab(t.id)}
                          className="rounded-lg py-1.5 transition cursor-pointer disabled:cursor-not-allowed"
                          style={
                            active
                              ? {
                                  backgroundColor: "#FF5416",
                                  color: "#ffffff",
                                }
                              : { color: "var(--ti-text-secondary)" }
                          }
                        >
                          {t.label}
                        </button>
                      );
                    })}
                  </div>

                  {activeTab !== "DIFF" && (
                    <div className="grid grid-cols-2 gap-2 text-xs">
                      {STRATEGY_TABS.find((t) => t.id === activeTab)?.modes.map((m) => {
                        const active = tradeMode === m;
                        return (
                          <button
                            key={m}
                            type="button"
                            disabled={isLocked}
                            onClick={() => selectSubMode(m)}
                            className="rounded-xl border py-2 font-extrabold transition cursor-pointer disabled:opacity-60"
                            style={
                              active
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
                            {MODE_LABELS[m]}
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {usesBarrier && (
                    <div>
                      <label className="mb-1.5 block text-[11px] font-bold text-[var(--ti-text-secondary)]">
                        {isAutoRepeatDiff
                          ? "Fallback Digit (auto-targets repeated digit)"
                          : `Target Digit Barrier (${barrier})`}
                      </label>
                      <div className="grid grid-cols-5 gap-1.5">
                        {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => {
                          const disabled =
                            isLocked ||
                            (tradeMode === "DIGITOVER" && d === 9) ||
                            (tradeMode === "DIGITUNDER" && d === 0);
                          return (
                            <button
                              key={d}
                              type="button"
                              disabled={disabled}
                              onClick={() => setBarrier(d)}
                              className="rounded-lg border py-1.5 font-mono-num text-xs font-extrabold transition cursor-pointer disabled:opacity-35 disabled:cursor-not-allowed"
                              style={
                                barrier === d
                                  ? {
                                      borderColor: "#FF5416",
                                      backgroundColor: "#FF5416",
                                      color: "#ffffff",
                                    }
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
                  )}

                  <div
                    className="space-y-2.5 rounded-xl border p-3.5"
                    style={{
                      borderColor: "var(--ti-border-strong)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span className="font-extrabold">{activeMeta.title}</span>
                      <span className="font-mono-num shrink-0 font-bold text-[var(--ti-accent-primary)]">
                        {activePattern
                          ? isAutoRepeatDiff
                            ? `${activePattern.length}x Repeat`
                            : `${activePattern.length} ticks`
                          : "Instant"}
                      </span>
                    </div>

                    <input
                      type="text"
                      disabled={isLocked}
                      value={pattern}
                      onChange={(e) => setPattern(sanitizePattern(e.target.value, tradeMode))}
                      placeholder={activeMeta.placeholder}
                      className="font-mono-num w-full rounded-xl border px-3 py-2 text-sm font-black tracking-widest uppercase outline-none focus:border-[#FF5416] disabled:opacity-60"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-surface)",
                      }}
                    />

                    <div className="flex flex-wrap items-center gap-1.5">
                      {activeTab === "EO" && (
                        <>
                          <button
                            type="button"
                            disabled={isLocked}
                            onClick={() => setPattern((p) => sanitizePattern(p + "O", tradeMode))}
                            className="rounded-lg border px-2.5 py-1 font-mono-num text-[11px] font-extrabold cursor-pointer disabled:opacity-50"
                            style={{
                              borderColor: "var(--ti-accent-primary)",
                              backgroundColor: "var(--ti-accent-glow)",
                              color: "var(--ti-accent-primary)",
                            }}
                          >
                            + O (Odd)
                          </button>
                          <button
                            type="button"
                            disabled={isLocked}
                            onClick={() => setPattern((p) => sanitizePattern(p + "E", tradeMode))}
                            className="rounded-lg border px-2.5 py-1 font-mono-num text-[11px] font-extrabold cursor-pointer disabled:opacity-50"
                            style={{
                              borderColor: "var(--ti-profit)",
                              backgroundColor: "var(--ti-profit-soft)",
                              color: "var(--ti-profit)",
                            }}
                          >
                            + E (Even)
                          </button>
                        </>
                      )}

                      {activeTab === "LH" && (
                        <>
                          <button
                            type="button"
                            disabled={isLocked}
                            onClick={() => setPattern((p) => sanitizePattern(p + "L", tradeMode))}
                            className="rounded-lg border px-2.5 py-1 font-mono-num text-[11px] font-extrabold cursor-pointer disabled:opacity-50"
                            style={{
                              borderColor: "var(--ti-accent-primary)",
                              backgroundColor: "var(--ti-accent-glow)",
                              color: "var(--ti-accent-primary)",
                            }}
                          >
                            + L ({tradeMode === "DIGITOVER" ? `≤${barrier}` : `<${barrier}`})
                          </button>
                          <button
                            type="button"
                            disabled={isLocked}
                            onClick={() => setPattern((p) => sanitizePattern(p + "H", tradeMode))}
                            className="rounded-lg border px-2.5 py-1 font-mono-num text-[11px] font-extrabold cursor-pointer disabled:opacity-50"
                            style={{
                              borderColor: "var(--ti-profit)",
                              backgroundColor: "var(--ti-profit-soft)",
                              color: "var(--ti-profit)",
                            }}
                          >
                            + H ({tradeMode === "DIGITOVER" ? `>${barrier}` : `≥${barrier}`})
                          </button>
                        </>
                      )}

                      {activeTab === "RF" && (
                        <>
                          <button
                            type="button"
                            disabled={isLocked}
                            onClick={() => setPattern((p) => sanitizePattern(p + "R", tradeMode))}
                            className="rounded-lg border px-2.5 py-1 font-mono-num text-[11px] font-extrabold cursor-pointer disabled:opacity-50"
                            style={{
                              borderColor: "var(--ti-profit)",
                              backgroundColor: "var(--ti-profit-soft)",
                              color: "var(--ti-profit)",
                            }}
                          >
                            + R (Rise)
                          </button>
                          <button
                            type="button"
                            disabled={isLocked}
                            onClick={() => setPattern((p) => sanitizePattern(p + "F", tradeMode))}
                            className="rounded-lg border px-2.5 py-1 font-mono-num text-[11px] font-extrabold cursor-pointer disabled:opacity-50"
                            style={{
                              borderColor: "var(--ti-danger)",
                              backgroundColor: "var(--ti-danger-soft)",
                              color: "var(--ti-danger)",
                            }}
                          >
                            + F (Fall)
                          </button>
                        </>
                      )}

                      {activeTab === "DIFF" && (
                        <button
                          type="button"
                          disabled={isLocked}
                          onClick={() =>
                            setPattern((p) =>
                              sanitizePattern((p.includes("D") ? p : "") + "D", tradeMode)
                            )
                          }
                          className="rounded-lg border px-2.5 py-1 font-mono-num text-[11px] font-extrabold cursor-pointer disabled:opacity-50"
                          style={{
                            borderColor: "var(--ti-accent-primary)",
                            backgroundColor: "var(--ti-accent-glow)",
                            color: "var(--ti-accent-primary)",
                          }}
                        >
                          + D (Repeat)
                        </button>
                      )}

                      <button
                        type="button"
                        disabled={isLocked}
                        onClick={() => setPattern((p) => p.slice(0, -1))}
                        className="rounded-lg border px-2 py-1 text-[11px] font-bold text-[var(--ti-text-secondary)] cursor-pointer disabled:opacity-50"
                        style={{
                          borderColor: "var(--ti-border-subtle)",
                          backgroundColor: "var(--ti-bg-surface)",
                        }}
                      >
                        Back
                      </button>
                      <button
                        type="button"
                        disabled={isLocked}
                        onClick={() => setPattern("")}
                        className="rounded-lg border px-2 py-1 text-[11px] font-bold text-[var(--ti-text-muted)] cursor-pointer disabled:opacity-50"
                        style={{
                          borderColor: "var(--ti-border-subtle)",
                          backgroundColor: "var(--ti-bg-surface)",
                        }}
                      >
                        Clear
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-1.5">
                      {activeMeta.presets.map((preset) => {
                        const active = activePattern === preset.value;
                        return (
                          <button
                            key={preset.label}
                            type="button"
                            disabled={isLocked}
                            onClick={() => setPattern(preset.value)}
                            className="rounded-md border px-2 py-0.5 font-mono-num text-[10px] font-bold cursor-pointer disabled:opacity-50"
                            style={{
                              borderColor: active
                                ? "var(--ti-accent-primary)"
                                : "var(--ti-border-subtle)",
                              backgroundColor: active ? "#FF5416" : "var(--ti-bg-surface)",
                              color: active ? "#ffffff" : "var(--ti-text-secondary)",
                            }}
                          >
                            {preset.label}
                          </button>
                        );
                      })}
                    </div>

                    <p className="text-[10.5px] leading-snug text-[var(--ti-text-muted)]">
                      {activeMeta.hint}
                    </p>

                    {activePattern && (
                      <div
                        className="border-t pt-2.5 space-y-1.5"
                        style={{ borderColor: "var(--ti-border-subtle)" }}
                      >
                        <div className="flex items-center justify-between gap-2 text-[10.5px]">
                          <span className="font-bold text-[var(--ti-text-secondary)]">
                            Pattern Trigger Mode
                          </span>
                          <div className="flex items-center gap-1.5">
                            <span className="text-[10px] text-[var(--ti-text-muted)]">
                              {patternMatchMode === "fresh"
                                ? "Starts 0/N fresh after each trade"
                                : "Overlapping trailing ticks on streaks"}
                            </span>
                            <button
                              type="button"
                              onClick={() => setShowPatternModeInfo(true)}
                              title="How Fresh Reset vs Sliding Streak works"
                              aria-label="Explain Pattern Trigger Modes"
                              className="inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full border text-[var(--ti-text-secondary)] transition hover:border-[var(--ti-accent-primary)] hover:text-[var(--ti-accent-primary)] cursor-pointer"
                              style={{
                                borderColor: "var(--ti-border-strong)",
                                backgroundColor: "var(--ti-bg-surface)",
                              }}
                            >
                              <HelpCircle className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </div>
                        <div
                          className="grid grid-cols-2 gap-1 rounded-xl border p-0.5 text-[11px] font-bold"
                          style={{
                            borderColor: "var(--ti-border-subtle)",
                            backgroundColor: "var(--ti-bg-surface)",
                          }}
                        >
                          <button
                            type="button"
                            disabled={isLocked}
                            onClick={() => setPatternMatchMode("fresh")}
                            className="rounded-lg py-1.5 transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
                            style={
                              patternMatchMode === "fresh"
                                ? {
                                    backgroundColor: "var(--ti-profit)",
                                    color: "#ffffff",
                                  }
                                : { color: "var(--ti-text-secondary)" }
                            }
                          >
                            Fresh Reset (Safe)
                          </button>
                          <button
                            type="button"
                            disabled={isLocked}
                            onClick={() => setPatternMatchMode("sliding")}
                            className="rounded-lg py-1.5 transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-60"
                            style={
                              patternMatchMode === "sliding"
                                ? {
                                    backgroundColor: "#FF5416",
                                    color: "#ffffff",
                                  }
                                : { color: "var(--ti-text-secondary)" }
                            }
                          >
                            Sliding Streak
                          </button>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 text-xs">
                    <div className="sm:col-span-7">
                      <label className="mb-1 block text-[11px] font-bold text-[var(--ti-text-secondary)]">
                        Market Index
                      </label>
                      <select
                        disabled={isLocked}
                        value={market}
                        onChange={(e) => setMarket(e.target.value)}
                        className="w-full rounded-xl border px-3 py-2 font-semibold outline-none focus:border-[#FF5416] disabled:opacity-60"
                        style={{
                          borderColor: "var(--ti-border-strong)",
                          backgroundColor: "var(--ti-bg-elevated)",
                        }}
                      >
                        {VAULT_MARKET_GROUPS.map((g) => (
                          <optgroup key={g.group} label={g.group}>
                            {g.items.map((m) => (
                              <option key={m.symbol} value={m.symbol}>
                                {m.label}
                              </option>
                            ))}
                          </optgroup>
                        ))}
                      </select>
                    </div>

                    <div className="sm:col-span-5">
                      <label className="mb-1 block text-[11px] font-bold text-[var(--ti-text-secondary)]">
                        Tick Duration
                      </label>
                      <div className="grid grid-cols-4 gap-1">
                        {[1, 2, 3, 5].map((t) => (
                          <button
                            key={t}
                            type="button"
                            disabled={isLocked}
                            onClick={() => setTickDuration(t)}
                            className="rounded-lg border py-2 font-mono-num text-[11px] font-bold cursor-pointer disabled:opacity-60"
                            style={
                              tickDuration === t
                                ? {
                                    borderColor: "#FF5416",
                                    backgroundColor: "#FF5416",
                                    color: "#ffffff",
                                  }
                                : {
                                    borderColor: "var(--ti-border-subtle)",
                                    backgroundColor: "var(--ti-bg-elevated)",
                                  }
                            }
                          >
                            {t}T
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2.5 text-xs">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[var(--ti-text-secondary)]">
                        Base Stake ($)
                      </label>
                      <input
                        type="number"
                        step="0.01"
                        min="0.35"
                        disabled={isLocked}
                        value={stakeInput}
                        onChange={(e) => setStakeInput(e.target.value)}
                        className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold outline-none focus:border-[#FF5416] disabled:opacity-60"
                        style={{
                          borderColor: "var(--ti-border-strong)",
                          backgroundColor: "var(--ti-bg-elevated)",
                        }}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[var(--ti-text-secondary)]">
                        Target ($)
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min="0.5"
                        disabled={isLocked}
                        value={tpInput}
                        onChange={(e) => setTpInput(e.target.value)}
                        className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold text-[var(--ti-profit)] outline-none focus:border-[#FF5416] disabled:opacity-60"
                        style={{
                          borderColor: "var(--ti-border-strong)",
                          backgroundColor: "var(--ti-bg-elevated)",
                        }}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[var(--ti-text-secondary)]">
                        Stop Loss ($)
                      </label>
                      <input
                        type="number"
                        step="0.5"
                        min="0.35"
                        disabled={isLocked}
                        value={slInput}
                        onChange={(e) => setSlInput(e.target.value)}
                        className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold text-[var(--ti-danger)] outline-none focus:border-[#FF5416] disabled:opacity-60"
                        style={{
                          borderColor: "var(--ti-border-strong)",
                          backgroundColor: "var(--ti-bg-elevated)",
                        }}
                      />
                    </div>
                  </div>

                  <div className="space-y-2 text-xs">
                    <div className="grid grid-cols-3 gap-2">
                      {(
                        [
                          { id: "martingale", label: "Martingale" },
                          { id: "fixed", label: "Same Stake" },
                          { id: "anti_martingale", label: "Anti-Mart." },
                        ] as const
                      ).map((opt) => (
                        <button
                          key={opt.id}
                          type="button"
                          disabled={isLocked}
                          onClick={() => setRecoveryMode(opt.id)}
                          className="rounded-xl border py-2 text-[11px] font-bold transition cursor-pointer disabled:opacity-60"
                          style={
                            recoveryMode === opt.id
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
                      strategy={recoveryMode}
                      baseStake={baseStake}
                      profitFactor={profitFactor}
                      multiplierInput={multInput}
                      onMultiplierChange={(val, isAuto) => {
                        setAutoMatchMult(isAuto);
                        setMultInput(val);
                      }}
                      autoMatch={autoMatchMult}
                      maxStepsInput={stepsInput}
                      onMaxStepsChange={setStepsInput}
                      disabled={isLocked}
                    />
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
                        disabled={isLocked}
                        onChange={(e) => setConfirmReal(e.target.checked)}
                        className="mt-0.5 accent-[#FF5416]"
                      />
                      <span>
                        Confirm real-money pattern execution on{" "}
                        <strong>{user?.active_account?.login_id}</strong>
                      </span>
                    </label>
                  )}

                  {configError && (
                    <p
                      className="rounded-xl border px-3 py-2 text-xs font-semibold"
                      style={{
                        borderColor: "var(--ti-danger)",
                        backgroundColor: "var(--ti-danger-soft)",
                        color: "var(--ti-danger)",
                      }}
                    >
                      {configError}
                    </p>
                  )}

                  <div className="flex flex-wrap items-center gap-2 pt-1">
                    {isRunning ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setRunStatus("paused");
                            runStatusRef.current = "paused";
                            pushLog("Scanner paused.", "warn");
                          }}
                          className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border py-3 text-xs font-extrabold cursor-pointer"
                          style={{
                            borderColor: "var(--ti-warning)",
                            backgroundColor: "var(--ti-warning-soft)",
                            color: "var(--ti-warning)",
                          }}
                        >
                          <Pause className="h-4 w-4" />
                          <span>Pause</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRunStatus("stopped_manual");
                            runStatusRef.current = "stopped_manual";
                            pushLog("Pattern engine stopped manually.", "warn");
                          }}
                          className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border py-3 text-xs font-extrabold cursor-pointer"
                          style={{
                            borderColor: "var(--ti-danger)",
                            backgroundColor: "var(--ti-danger-soft)",
                            color: "var(--ti-danger)",
                          }}
                        >
                          <Square className="h-3.5 w-3.5 fill-current" />
                          <span>Stop</span>
                        </button>
                      </>
                    ) : isPaused ? (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            const latest = ticksHistory[ticksHistory.length - 1];
                            const anchorTs = latest?.ts ?? Date.now();
                            lastTickTsRef.current = anchorTs;
                            freshAfterTsRef.current = anchorTs;
                            setFreshAfterTs(anchorTs);
                            setRunStatus("running");
                            runStatusRef.current = "running";
                            pushLog("Resumed scanning.", "info");
                          }}
                          className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl py-3 text-xs font-extrabold text-white cursor-pointer"
                          style={{ backgroundColor: "var(--ti-profit)" }}
                        >
                          <Play className="h-3.5 w-3.5 fill-current" />
                          <span>Resume</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setRunStatus("stopped_manual");
                            runStatusRef.current = "stopped_manual";
                            pushLog("Pattern engine stopped.", "warn");
                          }}
                          className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl border py-3 text-xs font-extrabold cursor-pointer"
                          style={{
                            borderColor: "var(--ti-danger)",
                            backgroundColor: "var(--ti-danger-soft)",
                            color: "var(--ti-danger)",
                          }}
                        >
                          <Square className="h-3.5 w-3.5 fill-current" />
                          <span>Stop</span>
                        </button>
                      </>
                    ) : (
                      <button
                        type="button"
                        onClick={() => handleLaunch(openConnectModal)}
                        className="inline-flex flex-1 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6B35] via-[#FF5416] to-[#DC2626] py-3 text-sm font-extrabold text-white shadow-[0_10px_26px_-6px_rgba(255,84,22,0.55)] transition hover:brightness-110 cursor-pointer"
                      >
                        <Flame className="h-4 w-4" />
                        <span>
                          Launch {MODE_LABELS[tradeMode]}
                          {activePattern ? ` (${activePattern})` : " (Instant)"}
                        </span>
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

            <TradeJournalPanel botSlug="strategy-vault" botTitle="Strategy Vault" />

            {showPatternModeInfo && (
              <div
                className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm"
                onClick={() => setShowPatternModeInfo(false)}
                role="dialog"
                aria-modal="true"
                aria-label="Pattern Trigger Modes Guide"
              >
                <div
                  className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border p-5 space-y-4 shadow-2xl"
                  style={{
                    backgroundColor: "var(--ti-bg-surface)",
                    borderColor: "var(--ti-border-strong)",
                  }}
                  onClick={(e) => e.stopPropagation()}
                >
                  <div
                    className="flex items-start justify-between gap-3 border-b pb-3"
                    style={{ borderColor: "var(--ti-border-subtle)" }}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className="flex h-8 w-8 items-center justify-center rounded-xl"
                        style={{
                          backgroundColor: "var(--ti-accent-glow)",
                          color: "var(--ti-accent-primary)",
                        }}
                      >
                        <HelpCircle className="h-4 w-4" />
                      </span>
                      <div>
                        <h3 className="text-sm font-extrabold">
                          Pattern Trigger Mode Guide
                        </h3>
                        <p className="text-[11px] text-[var(--ti-text-secondary)]">
                          Compare how <strong>Fresh Reset</strong> vs{" "}
                          <strong>Sliding Streak</strong> reacts on a long streak.
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => setShowPatternModeInfo(false)}
                      aria-label="Close guide"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-xl border text-[var(--ti-text-secondary)] hover:border-[var(--ti-accent-primary)] cursor-pointer"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div
                    className="rounded-xl border p-3 space-y-2"
                    style={{
                      borderColor: "var(--ti-border-subtle)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                      <span className="font-bold text-[var(--ti-text-secondary)]">
                        Example Stream (Pattern: <code className="font-mono-num text-[var(--ti-accent-primary)]">EEE</code> &rarr; Trade <strong>Digit ODD</strong> &middot; $1.00 Base, &times;2.06)
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5 font-mono-num text-[11px] font-black">
                      {["E1", "E2", "E3", "E4", "E5", "E6"].map((tok) => (
                        <span
                          key={tok}
                          className="rounded-lg border px-2 py-1"
                          style={{
                            borderColor: "var(--ti-border-subtle)",
                            backgroundColor: "var(--ti-bg-surface)",
                            color: "var(--ti-text-primary)",
                          }}
                        >
                          {tok}
                        </span>
                      ))}
                      <span className="text-[var(--ti-text-muted)]">&rarr;</span>
                      <span
                        className="rounded-lg border px-2 py-1"
                        style={{
                          borderColor: "var(--ti-profit)",
                          backgroundColor: "var(--ti-profit-soft)",
                          color: "var(--ti-profit)",
                        }}
                      >
                        O7
                      </span>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                    <div
                      className="rounded-xl border p-3.5 space-y-2.5"
                      style={{
                        borderColor: "var(--ti-profit)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className="text-xs font-extrabold"
                          style={{ color: "var(--ti-profit)" }}
                        >
                          1. Fresh Reset (Safe)
                        </span>
                        <span
                          className="rounded-md px-2 py-0.5 text-[9.5px] font-extrabold uppercase"
                          style={{
                            backgroundColor: "var(--ti-profit-soft)",
                            color: "var(--ti-profit)",
                          }}
                        >
                          Recommended
                        </span>
                      </div>
                      <ul className="space-y-1.5 font-mono-num text-[11px] text-[var(--ti-text-secondary)]">
                        <li>
                          &bull; <strong>E1 E2 E3</strong> &rarr; Fire $1.00 &rarr; <strong>E4</strong>{" "}
                          <span style={{ color: "var(--ti-danger)" }}>LOST (-$1.00)</span>
                        </li>
                        <li>
                          &bull; Resets immediately to <strong>0 / 3</strong> after E4.
                        </li>
                        <li>
                          &bull; <strong>E5 E6 O7</strong> has only 2 Es &rarr; <strong>Skips</strong> (no panic recovery inside same streak).
                        </li>
                        <li>
                          &bull; Waits for a fresh <strong>EEE</strong> elsewhere &rarr; Fires{" "}
                          <strong>$2.06</strong> &rarr; <span style={{ color: "var(--ti-profit)" }}>WON (+$1.96)</span>
                        </li>
                      </ul>
                      <p className="border-t pt-2 text-[11px] leading-relaxed text-[var(--ti-text-muted)]" style={{ borderColor: "var(--ti-border-subtle)" }}>
                        <strong>Peak Stake: $2.06</strong> &middot; On a 10-Even streak, only 2 trades fire instead of 7, protecting your balance from Martingale blowups.
                      </p>
                    </div>

                    <div
                      className="rounded-xl border p-3.5 space-y-2.5"
                      style={{
                        borderColor: "#FF5416",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-extrabold text-[var(--ti-accent-primary)]">
                          2. Sliding Streak
                        </span>
                        <span
                          className="rounded-md px-2 py-0.5 text-[9.5px] font-extrabold uppercase"
                          style={{
                            backgroundColor: "var(--ti-accent-glow)",
                            color: "var(--ti-accent-primary)",
                          }}
                        >
                          Aggressive
                        </span>
                      </div>
                      <ul className="space-y-1.5 font-mono-num text-[11px] text-[var(--ti-text-secondary)]">
                        <li>
                          &bull; <strong>E1 E2 E3</strong> &rarr; E4:{" "}
                          <span style={{ color: "var(--ti-danger)" }}>LOST (-$1.00)</span>
                        </li>
                        <li>
                          &bull; <strong>E2 E3 E4</strong> &rarr; E5:{" "}
                          <span style={{ color: "var(--ti-danger)" }}>LOST (-$2.06)</span>
                        </li>
                        <li>
                          &bull; <strong>E3 E4 E5</strong> &rarr; E6:{" "}
                          <span style={{ color: "var(--ti-danger)" }}>LOST (-$4.23)</span>
                        </li>
                        <li>
                          &bull; <strong>E4 E5 E6</strong> &rarr; O7: Stake <strong>$8.68</strong>{" "}
                          <span style={{ color: "var(--ti-profit)" }}>WON (+$8.25)</span>
                        </li>
                      </ul>
                      <p className="border-t pt-2 text-[11px] leading-relaxed text-[var(--ti-text-muted)]" style={{ borderColor: "var(--ti-border-subtle)" }}>
                        <strong>Peak Stake: $8.68</strong> &middot; Recovers faster the instant <strong>O7</strong> lands, but long 8–12 Even streaks escalate stake rapidly every tick.
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-end gap-2 pt-1">
                    {!isLocked && (
                      <>
                        <button
                          type="button"
                          onClick={() => {
                            setPatternMatchMode("fresh");
                            setShowPatternModeInfo(false);
                          }}
                          className="rounded-xl px-3.5 py-2 text-xs font-extrabold text-white cursor-pointer"
                          style={{ backgroundColor: "var(--ti-profit)" }}
                        >
                          Use Fresh Reset (Safe)
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setPatternMatchMode("sliding");
                            setShowPatternModeInfo(false);
                          }}
                          className="rounded-xl border px-3.5 py-2 text-xs font-extrabold cursor-pointer"
                          style={{
                            borderColor: "#FF5416",
                            backgroundColor: "var(--ti-accent-glow)",
                            color: "var(--ti-accent-primary)",
                          }}
                        >
                          Use Sliding Streak
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      onClick={() => setShowPatternModeInfo(false)}
                      className="rounded-xl border px-4 py-2 text-xs font-bold text-[var(--ti-text-secondary)] cursor-pointer"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      Close
                    </button>
                  </div>
                </div>
              </div>
            )}
          </div>
        );
      }}
    </WorkspaceShell>
  );
}
