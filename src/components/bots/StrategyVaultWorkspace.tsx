"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  Check,
  Coins,
  Layers,
  Pause,
  Play,
  Receipt,
  RotateCcw,
  Settings,
  ShieldAlert,
  ShieldCheck,
  Sliders,
  Square,
  Target,
  TrendingUp,
  Wallet,
  X,
} from "lucide-react";
import { executeInstantTrade, type ContractKind } from "@/services/botApi";
import { publicMarketSocket } from "@/services/publicMarketSocket";
import { useAuthStore } from "@/stores/authStore";
import { useConsoleStore } from "@/stores/consoleStore";
import { useTickStore, type TickPoint } from "@/stores/tickStore";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { SessionPnlHud } from "@/components/trading/SessionPnlHud";
import { TradeJournalPanel } from "@/components/trading/TradeJournalPanel";

type VaultTradeMode =
  | "DIGITDIFF"
  | "DIGITOVER"
  | "DIGITUNDER"
  | "DIGITODD"
  | "DIGITEVEN"
  | "CALL"
  | "PUT";

type PatternFamily = "EO" | "LH" | "RF" | "DIFF";
type RecoveryMode = "martingale" | "fixed" | "anti_martingale";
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
  PatternFamily,
  {
    title: string;
    placeholder: string;
    presets: Array<{ label: string; value: string }>;
  }
> = {
  EO: {
    title: "Pattern (O=Odd, E=Even)",
    placeholder: "e.g. OOOOO or EOEO (blank = instant)",
    presets: [
      { label: "OOOOO", value: "OOOOO" },
      { label: "EEEEE", value: "EEEEE" },
      { label: "EOEO", value: "EOEO" },
      { label: "OOEE", value: "OOEE" },
      { label: "Instant", value: "" },
    ],
  },
  LH: {
    title: "Pattern (L=Low, H=High vs Barrier)",
    placeholder: "e.g. LLL or HHH (blank = instant)",
    presets: [
      { label: "LLL", value: "LLL" },
      { label: "LL", value: "LL" },
      { label: "HHH", value: "HHH" },
      { label: "HH", value: "HH" },
      { label: "Instant", value: "" },
    ],
  },
  RF: {
    title: "Pattern (R=Rise tick, F=Fall tick)",
    placeholder: "e.g. FFF or RRR (blank = instant)",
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
    title: "Pattern (DD=Any Repeat, or exact digits)",
    placeholder: "e.g. DD, DDD, 44, or blank = instant",
    presets: [
      { label: "DD (2x Repeat)", value: "DD" },
      { label: "DDD (3x Repeat)", value: "DDD" },
      { label: "00", value: "00" },
      { label: "99", value: "99" },
      { label: "Instant", value: "" },
    ],
  },
};

function getPatternFamily(mode: VaultTradeMode): PatternFamily {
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
  const family = getPatternFamily(mode);
  const up = raw.toUpperCase();
  if (family === "EO") return up.replace(/[^EO]/g, "").slice(0, 12);
  if (family === "LH") return up.replace(/[^LH]/g, "").slice(0, 12);
  if (family === "RF") return up.replace(/[^RF]/g, "").slice(0, 12);
  // Digit Differs supports either Repeat tokens (DD / DDD) OR exact digit sequences (e.g. 44, 7)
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
  const family = getPatternFamily(mode);
  if (family === "EO") {
    return digits.slice(-14).map((d) => (d % 2 === 0 ? "E" : "O"));
  }
  if (family === "LH") {
    return digits.slice(-14).map((d) => {
      const isLow = mode === "DIGITOVER" ? d <= barrier : d < barrier;
      return isLow ? "L" : "H";
    });
  }
  if (family === "RF") {
    const slice = ticks.slice(-15);
    const out: string[] = [];
    for (let i = 1; i < slice.length; i++) {
      if (slice[i].quote > slice[i - 1].quote) out.push("R");
      else if (slice[i].quote < slice[i - 1].quote) out.push("F");
      else out.push("=");
    }
    return out;
  }
  return digits.slice(-14).map(String);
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

  // Repeat mode for Digit Differs ("DD", "DDD", ...)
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

export function StrategyVaultWorkspace() {
  const { symbol, spot, pipSize, lastDigit, digitsHistory, ticksHistory, wsStatus } =
    useTickStore();
  const user = useAuthStore((s) => s.user);
  const activeBalance = useAuthStore((s) => s.activeBalance);
  const addConsoleEntry = useConsoleStore((s) => s.addEntry);

  // Saved strategy configuration
  const [tradeMode, setTradeMode] = useState<VaultTradeMode>("DIGITODD");
  const [pattern, setPattern] = useState<string>("OOOOO");
  const [barrier, setBarrier] = useState<number>(4);
  const [market, setMarket] = useState<string>(symbol || "R_100");
  const [tickDuration, setTickDuration] = useState<number>(1);
  const [startStake, setStartStake] = useState<number>(0.35);
  const [targetProfit, setTargetProfit] = useState<number>(35);
  const [stopLoss, setStopLoss] = useState<number>(10);
  const [recoveryMode, setRecoveryMode] = useState<RecoveryMode>("martingale");
  const [multiplier, setMultiplier] = useState<number>(2.1);
  const [maxSteps, setMaxSteps] = useState<number>(6);
  const [confirmReal, setConfirmReal] = useState(false);

  // Settings Modal Draft State
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [draftMode, setDraftMode] = useState<VaultTradeMode>(tradeMode);
  const [draftPattern, setDraftPattern] = useState<string>(pattern);
  const [draftBarrier, setDraftBarrier] = useState<number>(barrier);
  const [draftMarket, setDraftMarket] = useState<string>(market);
  const [draftTicks, setDraftTicks] = useState<number>(tickDuration);
  const [draftStake, setDraftStake] = useState<string>(String(startStake));
  const [draftTp, setDraftTp] = useState<string>(String(targetProfit));
  const [draftSl, setDraftSl] = useState<string>(String(stopLoss));
  const [draftRecovery, setDraftRecovery] = useState<RecoveryMode>(recoveryMode);
  const [draftMult, setDraftMult] = useState<string>(String(multiplier));
  const [draftMaxSteps, setDraftMaxSteps] = useState<string>(String(maxSteps));
  const [draftError, setDraftError] = useState<string | null>(null);

  // Live Runtime Engine State
  const [runStatus, setRunStatus] = useState<RunStatus>("standby");
  const [startBalance, setStartBalance] = useState<number | null>(null);
  const [sessionPnl, setSessionPnl] = useState<number>(0);
  const [lastReturn, setLastReturn] = useState<number>(0);
  const [peakStake, setPeakStake] = useState<number>(0.35);
  const [currentStake, setCurrentStake] = useState<number>(0.35);
  const [step, setStep] = useState<number>(0);
  const [winsCount, setWinsCount] = useState<number>(0);
  const [tradesCount, setTradesCount] = useState<number>(0);
  const [bottomTab, setBottomTab] = useState<"log" | "history">("log");
  const [activityLogs, setActivityLogs] = useState<ActivityEntry[]>([
    {
      id: 1,
      time: new Date().toLocaleTimeString([], { hour12: false }),
      text: "Strategy Vault ready. Pick any Mode & Custom Pattern in Settings or press Start Trade.",
      tone: "info",
    },
  ]);
  const [sessionTrades, setSessionTrades] = useState<SessionTradeRow[]>([]);
  const [inFlight, setInFlight] = useState(false);

  const lastTickTsRef = useRef<number>(0);
  const connectModalRef = useRef<(() => void) | null>(null);
  const executeRef = useRef<((triggerReason: string, overrideBarrier?: number) => Promise<void>) | null>(null);

  const isReal = user?.active_account?.account_type === "real";
  const family = getPatternFamily(tradeMode);
  const usesBarrier =
    tradeMode === "DIGITDIFF" || tradeMode === "DIGITOVER" || tradeMode === "DIGITUNDER";
  const activePattern = sanitizePattern(pattern, tradeMode);
  const isAutoRepeatDiff = tradeMode === "DIGITDIFF" && /^D+$/.test(activePattern);
  const isRunning = runStatus === "running";
  const isPaused = runStatus === "paused";

  useEffect(() => {
    if (market && symbol !== market) {
      publicMarketSocket.changeSymbol(market);
    }
  }, [market, symbol]);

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

  const signalEval = useMemo(
    () => evaluatePatternState(tradeMode, activePattern, digitsHistory, ticksHistory, barrier),
    [tradeMode, activePattern, digitsHistory, ticksHistory, barrier]
  );

  function pushLog(text: string, tone: ActivityEntry["tone"] = "info") {
    setActivityLogs((prev) => [
      {
        id: Date.now() + Math.floor(Math.random() * 1000),
        time: new Date().toLocaleTimeString([], { hour12: false }),
        text,
        tone,
      },
      ...prev.slice(0, 59),
    ]);
  }

  function openSettingsModal() {
    setDraftMode(tradeMode);
    setDraftPattern(pattern);
    setDraftBarrier(barrier);
    setDraftMarket(market);
    setDraftTicks(tickDuration);
    setDraftStake(String(startStake));
    setDraftTp(String(targetProfit));
    setDraftSl(String(stopLoss));
    setDraftRecovery(recoveryMode);
    setDraftMult(String(multiplier));
    setDraftMaxSteps(String(maxSteps));
    setDraftError(null);
    setSettingsOpen(true);
  }

  function handleDraftModeChange(nextMode: VaultTradeMode) {
    setDraftMode(nextMode);
    if (nextMode === "DIGITOVER" && draftBarrier > 8) setDraftBarrier(8);
    if (nextMode === "DIGITUNDER" && draftBarrier < 1) setDraftBarrier(1);
    setDraftPattern(getDefaultPattern(nextMode));
  }

  function handleSaveSettings(e: React.FormEvent) {
    e.preventDefault();
    const s = Number(draftStake);
    const tp = Number(draftTp);
    const sl = Number(draftSl);
    const m = Number(draftMult);
    const ms = Math.max(1, Math.min(10, Math.round(Number(draftMaxSteps) || 6)));
    const cleanedPat = sanitizePattern(draftPattern, draftMode);

    if (Number.isNaN(s) || s < 0.35) {
      setDraftError("Start Stake must be at least $0.35.");
      return;
    }
    if (Number.isNaN(tp) || tp <= 0 || Number.isNaN(sl) || sl < s) {
      setDraftError("Target Profit must be > 0 and Stop Loss must be >= Start Stake.");
      return;
    }
    if (draftRecovery !== "fixed" && (Number.isNaN(m) || m < 1.1 || m > 15)) {
      setDraftError("Multiplier must be between 1.1x and 15.0x.");
      return;
    }
    if (draftMode === "DIGITDIFF" && cleanedPat === "D") {
      setDraftError("For Repeat mode enter DD (2x repeat) or DDD (3x repeat), or pick a digit 0–9.");
      return;
    }

    setTradeMode(draftMode);
    setPattern(cleanedPat);
    setBarrier(draftBarrier);
    setMarket(draftMarket);
    setTickDuration(draftTicks);
    setStartStake(Math.round(s * 100) / 100);
    setTargetProfit(Math.round(tp * 100) / 100);
    setStopLoss(Math.round(sl * 100) / 100);
    setRecoveryMode(draftRecovery);
    setMultiplier(Math.round(m * 100) / 100);
    setMaxSteps(ms);

    if (runStatus !== "running") {
      setCurrentStake(Math.round(s * 100) / 100);
      setPeakStake(Math.round(s * 100) / 100);
    }

    setSettingsOpen(false);
    pushLog(
        cleanedPat ? ` [Pattern: ${cleanedPat}]` : " [Instant]"
      } · ${ getMarketLabel(draftMarket) } · ${ draftTicks } T · $${ s.toFixed(2) } `,
      "info"
    );
  }

  async function executeSingleTrade(triggerReason: string, overrideBarrier?: number) {
    if (inFlight || runStatus !== "running") return;
    if (!user) {
      setRunStatus("standby");
      connectModalRef.current?.();
      return;
    }
    if (isReal && !confirmReal) {
      setRunStatus("stopped_manual");
      pushLog("Paused: Confirm real-account execution checkbox first.", "warn");
      return;
    }

    const stakeToUse = Math.max(0.35, Math.round(currentStake * 100) / 100);
    const activeBarrierNum = overrideBarrier ?? barrier;
    setInFlight(true);
    setPeakStake((prev) => Math.max(prev, stakeToUse));
    pushLog(
      `${ triggerReason } -> Firing ${ MODE_LABELS[tradeMode] }${
    usesBarrier ? ` (${activeBarrierNum})` : ""
  } ($${ stakeToUse.toFixed(2) })`,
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
        confirm_real: isReal ? confirmReal : false,
        bot_slug: "strategy-vault",
      });

      const won = trade.status === "won";
      const nextPnl = Math.round((sessionPnl + trade.profit) * 100) / 100;
      const nextTrades = tradesCount + 1;
      const nextWins = winsCount + (won ? 1 : 0);

      let nextStep = step;
      if (recoveryMode === "fixed") {
        nextStep = 0;
      } else if (recoveryMode === "martingale") {
        nextStep = won ? 0 : Math.min(step + 1, maxSteps);
      } else {
        nextStep = won ? Math.min(step + 1, maxSteps) : 0;
      }

      const nextStake =
        nextStep === 0
          ? startStake
          : Math.min(500, Math.round(startStake * Math.pow(multiplier, nextStep) * 100) / 100);

      setSessionPnl(nextPnl);
      setLastReturn(trade.profit);
      setTradesCount(nextTrades);
      setWinsCount(nextWins);
      setStep(nextStep);
      setCurrentStake(nextStake);
      setPeakStake((prev) => Math.max(prev, stakeToUse));

      const detailText = activePattern
        ? overrideBarrier !== undefined
          ? `${ activePattern } -> D${ overrideBarrier } `
          : activePattern
        : usesBarrier
          ? `Digit ${ activeBarrierNum } `
          : `${ tickDuration } T`;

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
        message: `Strategy Vault ${ MODE_LABELS[tradeMode] } ${ won ? "WON" : "LOST" } (${ market }): ${
    trade.profit >= 0 ? "+" : ""
  }$${ trade.profit.toFixed(2) } · Session ${ nextPnl >= 0 ? "+" : "" }$${ nextPnl.toFixed(2) } `,
      });

      pushLog(
        `${ won ? "WON" : "LOST" } ${ MODE_LABELS[tradeMode] } · Stake $${ stakeToUse.toFixed(2) } -> ${
    trade.profit >= 0 ? "+" : ""
  }$${ trade.profit.toFixed(2) } (Session ${ nextPnl >= 0 ? "+" : "" }$${ nextPnl.toFixed(2) })`,
        won ? "win" : "loss"
      );

      if (nextPnl >= targetProfit) {
        setRunStatus("stopped_tp");
        pushLog(`Target Profit(+$${ targetProfit.toFixed(2) }) reached! Session completed.`, "win");
      } else if (nextPnl <= -Math.abs(stopLoss)) {
        setRunStatus("stopped_sl");
        pushLog(`Stop Loss(-$${ stopLoss.toFixed(2) }) reached.Engine halted safely.`, "warn");
      }
    } catch (err) {
      setRunStatus("stopped_manual");
      pushLog(err instanceof Error ? err.message : "Trade execution failed", "warn");
    } finally {
      setInFlight(false);
    }
  }

  executeRef.current = executeSingleTrade;

  // Live Pattern Matcher across ALL 4 strategy families (EO, LH, RF, DIFF)
  useEffect(() => {
    if (runStatus !== "running" || !activePattern) return;
    const latestTick = ticksHistory[ticksHistory.length - 1];
    if (!latestTick || latestTick.ts <= lastTickTsRef.current) return;
    lastTickTsRef.current = latestTick.ts;

    const check = evaluatePatternState(
      tradeMode,
      activePattern,
      digitsHistory,
      ticksHistory,
      barrier
    );
    if (check.matched) {
      const reason =
        check.dynamicBarrier !== undefined
          ? `Repeat[${ String(check.dynamicBarrier).repeat(check.targetLen) }]matched`
          : `Pattern[${ activePattern }]matched`;
      void executeRef.current?.(reason, check.dynamicBarrier);
    }
  }, [runStatus, activePattern, tradeMode, barrier, digitsHistory, ticksHistory]);

  // Continuous Instant Mode (when user selects "Instant" / blank pattern)
  useEffect(() => {
    if (runStatus !== "running" || activePattern) return;
    const timer = setInterval(() => {
      void executeRef.current?.(`Instant(${ MODE_LABELS[tradeMode]})`);
    }, 2200);
    return () => clearInterval(timer);
  }, [runStatus, activePattern, tradeMode]);

  function handleStartTrade(openConnectModal: () => void) {
    if (!user) {
      openConnectModal();
      return;
    }
    if (isReal && !confirmReal) {
      pushLog("Confirm real-account execution checkbox before starting.", "warn");
      return;
    }

    if (runStatus === "stopped_tp" || runStatus === "stopped_sl" || runStatus === "stopped_manual") {
      setStartBalance(activeBalance ?? effectiveCurBal);
      setSessionPnl(0);
      setLastReturn(0);
      setStep(0);
      setCurrentStake(startStake);
      setPeakStake(startStake);
      setWinsCount(0);
      setTradesCount(0);
    } else if (runStatus === "standby") {
      setStartBalance(activeBalance ?? effectiveCurBal);
      setCurrentStake(startStake);
      setPeakStake(startStake);
    }

    const latest = ticksHistory[ticksHistory.length - 1];
    lastTickTsRef.current = latest?.ts ?? Date.now();
    setRunStatus("running");
    pushLog(
      activePattern
        ? `Started Strategy Vault(${ MODE_LABELS[tradeMode]}) watching ${ market } for [${ activePattern }]...`
        : `Started Strategy Vault(${ MODE_LABELS[tradeMode]}) in Instant mode on ${ market } (${ tickDuration } T, $${ startStake.toFixed(2) })`,
      "info"
    );
  }

  function handleResetSession() {
    setRunStatus("standby");
    setStartBalance(activeBalance ?? 10000);
    setSessionPnl(0);
    setLastReturn(0);
    setStep(0);
    setCurrentStake(startStake);
    setPeakStake(startStake);
    setWinsCount(0);
    setTradesCount(0);
    setSessionTrades([]);
    pushLog("Session counters reset to standby.", "info");
  }

  const draftFamily = getPatternFamily(draftMode);
  const draftMeta = FAMILY_META[draftFamily];
  const draftCleanPattern = sanitizePattern(draftPattern, draftMode);

  return (
    <WorkspaceShell>
      {({ openConnectModal }) => {
        connectModalRef.current = openConnectModal;
        return (
          <div className="space-y-5">
            {/* Header + 3-Panel Rotating Luminous All-Time/Session HUD */}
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
                      UNIVERSAL PATTERN ENGINE
                    </span>
                  </div>
                  <p className="text-xs text-[var(--ti-text-secondary)]">
                    Custom live-tick pattern triggers for Differs, Over/Under, Odd/Even, and Rise/Fall with TP/SL &amp; recovery.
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

            {/* Live Connection, Market & Universal Pattern Progress Strip */}
            <div
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3"
              style={{
                backgroundColor: "var(--ti-bg-surface)",
                borderColor: "var(--ti-border-subtle)",
                boxShadow: "var(--ti-shadow-card)",
              }}
            >
              <div className="flex flex-wrap items-center gap-2.5 text-xs">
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
                        : wsStatus === "live"
                          ? {
                              borderColor: "var(--ti-profit)",
                              backgroundColor: "var(--ti-profit-soft)",
                              color: "var(--ti-profit)",
                            }
                          : {
                              borderColor: "var(--ti-border-subtle)",
                              backgroundColor: "var(--ti-bg-elevated)",
                              color: "var(--ti-text-secondary)",
                            }
                  }
                >
                  <span
                    className={`h - 2 w - 2 rounded - full ${ isRunning || wsStatus === "live" ? "animate-pulse" : "" } `}
                    style={{
                      backgroundColor:
                        isPaused
                          ? "var(--ti-warning)"
                          : isRunning || wsStatus === "live"
                            ? "var(--ti-profit)"
                            : "var(--ti-text-muted)",
                    }}
                  />
                  {isRunning ? "RUNNING" : isPaused ? "PAUSED" : wsStatus === "live" ? "CONNECTED" : wsStatus.toUpperCase()}
                </span>

                <span className="font-mono-num font-bold text-[var(--ti-text-primary)]">
                  {market}
                </span>
                <span className="text-[11px] text-[var(--ti-text-muted)]">
                  ({getMarketLabel(market)})
                </span>
                <span className="font-mono-num text-xs font-extrabold text-[var(--ti-text-secondary)]">
                  Spot: {spot !== null ? spot.toFixed(pipSize) : "--.--"}
                </span>
              </div>

              {/* Live Signal Stream & Match Counter (Adapts to EO / LH / RF / DIFF!) */}
              <div className="flex flex-wrap items-center gap-2">
                {activePattern && (
                  <span
                    className="rounded-lg border px-2 py-1 font-mono-num text-[11px] font-bold"
                    style={{
                      borderColor: signalEval.matched
                        ? "var(--ti-profit)"
                        : "var(--ti-border-strong)",
                      backgroundColor: signalEval.matched
                        ? "var(--ti-profit-soft)"
                        : "var(--ti-accent-glow)",
                      color: signalEval.matched
                        ? "var(--ti-profit)"
                        : "var(--ti-accent-primary)",
                    }}
                  >
                    Pattern {activePattern} ({signalEval.progress}/{signalEval.targetLen})
                  </span>
                )}

                <div className="hidden items-center gap-1 sm:flex">
                  {signalEval.tokens.slice(-9).map((tok, idx, arr) => {
                    const inMatch =
                      Boolean(activePattern) && idx >= arr.length - signalEval.progress;
                    const bullishTok = tok === "E" || tok === "R" || tok === "H";
                    const bearishTok = tok === "O" || tok === "F" || tok === "L";
                    return (
                      <span
                        key={idx}
                        className="flex h-6 w-6 items-center justify-center rounded-md border font-mono-num text-[10px] font-extrabold"
                        style={{
                          borderColor: inMatch
                            ? "var(--ti-accent-primary)"
                            : "var(--ti-border-subtle)",
                          backgroundColor: inMatch
                            ? "var(--ti-accent-glow)"
                            : "var(--ti-bg-elevated)",
                          color: bullishTok
                            ? "var(--ti-profit)"
                            : bearishTok
                              ? "var(--ti-accent-primary)"
                              : "var(--ti-text-primary)",
                        }}
                      >
                        {tok}
                      </span>
                    );
                  })}
                </div>

                <div className="flex items-center gap-1.5 text-xs">
                  <span className="font-semibold text-[var(--ti-text-muted)]">Last Digit:</span>
                  <span className="flex h-7 w-7 items-center justify-center rounded-lg bg-[#FF5416] font-mono-num text-sm font-black text-white shadow-sm">
                    {lastDigit ?? "–"}
                  </span>
                </div>
              </div>
            </div>

            {/* 8-Card Executive Telemetry Matrix (4 x 2 Grid) */}
            <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2 xl:grid-cols-4">
              {/* 1. Start Balance */}
              <div
                className="rounded-2xl border p-4 space-y-2.5"
                style={{
                  backgroundColor: "var(--ti-bg-surface)",
                  borderColor: "var(--ti-border-subtle)",
                  boxShadow: "var(--ti-shadow-card)",
                }}
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#3B82F6]/15 text-[#3B82F6]">
                  <Wallet className="h-4.5 w-4.5" />
                </div>
                <div>
                  <span className="block text-[10.5px] font-bold uppercase tracking-wider text-[var(--ti-text-muted)]">
                    Start Balance
                  </span>
                  <span className="font-mono-num mt-0.5 block text-2xl font-black tracking-tight">
                    ${effectiveStartBal.toFixed(2)}
                  </span>
                  <span className="text-[11px] text-[var(--ti-text-muted)]">
                    {user ? user.active_account?.login_id : "Sandbox Account"}
                  </span>
                </div>
              </div>

              {/* 2. Current Balance */}
              <div
                className="rounded-2xl border p-4 space-y-2.5"
                style={{
                  backgroundColor: "var(--ti-bg-surface)",
                  borderColor: "var(--ti-border-subtle)",
                  boxShadow: "var(--ti-shadow-card)",
                }}
              >
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#06B6D4]/15 text-[#06B6D4]">
                  <Coins className="h-4.5 w-4.5" />
                </div>
                <div>
                  <span className="block text-[10.5px] font-bold uppercase tracking-wider text-[var(--ti-text-muted)]">
                    Current Balance
                  </span>
                  <span className="font-mono-num mt-0.5 block text-2xl font-black tracking-tight">
                    ${effectiveCurBal.toFixed(2)}
                  </span>
                  <span className="font-mono-num text-[11px] text-[var(--ti-text-secondary)]">
                    Stake: ${currentStake.toFixed(2)}{" "}
                    {step > 0 ? `(Step #${ step })` : `(Base $${ startStake.toFixed(2) })`}
                  </span>
                </div>
              </div>

              {/* 3. Profit / Loss */}
              <div
                className="rounded-2xl border p-4 space-y-2.5"
                style={{
                  backgroundColor: "var(--ti-bg-surface)",
                  borderColor: "var(--ti-border-subtle)",
                  boxShadow: "var(--ti-shadow-card)",
                }}
              >
                <div
                  className="flex h-9 w-9 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor:
                      sessionPnl < 0 ? "var(--ti-danger-soft)" : "var(--ti-profit-soft)",
                    color: sessionPnl < 0 ? "var(--ti-danger)" : "var(--ti-profit)",
                  }}
                >
                  <TrendingUp className="h-4.5 w-4.5" />
                </div>
                <div>
                  <span className="block text-[10.5px] font-bold uppercase tracking-wider text-[var(--ti-text-muted)]">
                    Profit / Loss
                  </span>
                  <span
                    className="font-mono-num mt-0.5 block text-2xl font-black tracking-tight"
                    style={{
                      color:
                        sessionPnl > 0
                          ? "var(--ti-profit)"
                          : sessionPnl < 0
                            ? "var(--ti-danger)"
                            : "var(--ti-profit)",
                    }}
                  >
                    {sessionPnl >= 0 ? "+" : "-"}${Math.abs(sessionPnl).toFixed(2)}
                  </span>
                  <span className="font-mono-num text-[11px] text-[var(--ti-text-secondary)]">
                    ({sessionRoiPct >= 0 ? "+" : ""}
                    {sessionRoiPct.toFixed(2)}%) &middot; {winsCount}W/{tradesCount}T
                  </span>
                </div>
              </div>

              {/* 4. Last Return */}
              <div
                className="rounded-2xl border p-4 space-y-2.5"
                style={{
                  backgroundColor: "var(--ti-bg-surface)",
                  borderColor: "var(--ti-border-subtle)",
                  boxShadow: "var(--ti-shadow-card)",
                }}
              >
                <div
                  className="flex h-9 w-9 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: "var(--ti-bg-elevated)",
                    color: "var(--ti-text-secondary)",
                  }}
                >
                  <Receipt className="h-4.5 w-4.5" />
                </div>
                <div>
                  <span className="block text-[10.5px] font-bold uppercase tracking-wider text-[var(--ti-text-muted)]">
                    Last Return
                  </span>
                  <span
                    className="font-mono-num mt-0.5 block text-2xl font-black tracking-tight"
                    style={{
                      color:
                        lastReturn > 0
                          ? "var(--ti-profit)"
                          : lastReturn < 0
                            ? "var(--ti-danger)"
                            : "var(--ti-text-primary)",
                    }}
                  >
                    {lastReturn >= 0 ? "" : "-"}${Math.abs(lastReturn).toFixed(2)}
                  </span>
                  <span className="text-[11px] text-[var(--ti-text-muted)]">
                    Latest settled contract
                  </span>
                </div>
              </div>

              {/* 5. Target Profit */}
              <button
                type="button"
                onClick={openSettingsModal}
                className="rounded-2xl border p-4 space-y-2.5 text-left transition hover:border-[var(--ti-border-strong)] cursor-pointer"
                style={{
                  backgroundColor: "var(--ti-bg-surface)",
                  borderColor: "var(--ti-border-subtle)",
                  boxShadow: "var(--ti-shadow-card)",
                }}
              >
                <div
                  className="flex h-9 w-9 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: "var(--ti-warning-soft)",
                    color: "var(--ti-warning)",
                  }}
                >
                  <Target className="h-4.5 w-4.5" />
                </div>
                <div>
                  <span className="block text-[10.5px] font-bold uppercase tracking-wider text-[var(--ti-text-muted)]">
                    Target Profit
                  </span>
                  <span
                    className="font-mono-num mt-0.5 block text-2xl font-black tracking-tight"
                    style={{ color: "var(--ti-profit)" }}
                  >
                    ${targetProfit.toFixed(targetProfit % 1 === 0 ? 0 : 2)}
                  </span>
                </div>
              </button>

              {/* 6. Stop Loss */}
              <button
                type="button"
                onClick={openSettingsModal}
                className="rounded-2xl border p-4 space-y-2.5 text-left transition hover:border-[var(--ti-border-strong)] cursor-pointer"
                style={{
                  backgroundColor: "var(--ti-bg-surface)",
                  borderColor: "var(--ti-border-subtle)",
                  boxShadow: "var(--ti-shadow-card)",
                }}
              >
                <div
                  className="flex h-9 w-9 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: "var(--ti-danger-soft)",
                    color: "var(--ti-danger)",
                  }}
                >
                  <ShieldAlert className="h-4.5 w-4.5" />
                </div>
                <div>
                  <span className="block text-[10.5px] font-bold uppercase tracking-wider text-[var(--ti-text-muted)]">
                    Stop Loss
                  </span>
                  <span
                    className="font-mono-num mt-0.5 block text-2xl font-black tracking-tight"
                    style={{ color: "var(--ti-danger)" }}
                  >
                    ${stopLoss.toFixed(stopLoss % 1 === 0 ? 0 : 2)}
                  </span>
                </div>
              </button>

              {/* 7. Max Usage */}
              <div
                className="rounded-2xl border p-4 space-y-2.5"
                style={{
                  backgroundColor: "var(--ti-bg-surface)",
                  borderColor: "var(--ti-border-subtle)",
                  boxShadow: "var(--ti-shadow-card)",
                }}
              >
                <div
                  className="flex h-9 w-9 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: "var(--ti-bg-elevated)",
                    color: "var(--ti-text-secondary)",
                  }}
                >
                  <Layers className="h-4.5 w-4.5" />
                </div>
                <div>
                  <span className="block text-[10.5px] font-bold uppercase tracking-wider text-[var(--ti-text-muted)]">
                    Max Usage
                  </span>
                  <span className="font-mono-num mt-0.5 block text-2xl font-black tracking-tight">
                    ${peakStake.toFixed(2)}
                  </span>
                  <span className="text-[11px] text-[var(--ti-text-muted)]">
                    {recoveryMode === "fixed"
                      ? "Same Stake"
                      : `${ recoveryMode === "martingale" ? "Martingale" : "Anti-Mart." } ${ multiplier } x`}
                  </span>
                </div>
              </div>

              {/* 8. Trade Mode */}
              <button
                type="button"
                onClick={openSettingsModal}
                className="rounded-2xl border p-4 space-y-2.5 text-left transition hover:border-[var(--ti-border-strong)] cursor-pointer"
                style={{
                  backgroundColor: "var(--ti-bg-surface)",
                  borderColor: "var(--ti-border-subtle)",
                  boxShadow: "var(--ti-shadow-card)",
                }}
              >
                <div
                  className="flex h-9 w-9 items-center justify-center rounded-xl"
                  style={{
                    backgroundColor: "var(--ti-accent-glow)",
                    color: "var(--ti-accent-primary)",
                  }}
                >
                  <Sliders className="h-4.5 w-4.5" />
                </div>
                <div>
                  <span className="block text-[10.5px] font-bold uppercase tracking-wider text-[var(--ti-text-muted)]">
                    Trade Mode
                  </span>
                  <span className="mt-0.5 block text-lg font-black tracking-tight">
                    {MODE_LABELS[tradeMode]}
                  </span>
                  <span className="font-mono-num text-[11px] text-[var(--ti-text-secondary)]">
                    {market} &bull; {tickDuration}T
                    {activePattern
                      ? isAutoRepeatDiff
                        ? ` · ${ activePattern } (Auto Digit)`
                        : ` · Pattern ${ activePattern } `
                      : usesBarrier
                        ? ` · Digit ${ barrier } `
                        : " · Instant"}
                    {family === "LH" ? ` (B: ${ barrier })` : ""}
                  </span>
                </div>
              </button>
            </div>

            {isReal && (
              <label
                className="flex cursor-pointer items-center gap-2.5 rounded-xl border px-4 py-2.5 text-xs"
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
                  className="accent-[#FF5416]"
                />
                <span>
                  Confirm real-money automated execution on{" "}
                  <strong>{user?.active_account?.login_id}</strong>
                </span>
              </label>
            )}

            {/* Command Controls */}
            <div
              className="flex flex-wrap items-center justify-center gap-3 rounded-2xl border p-4"
              style={{
                backgroundColor: "var(--ti-bg-surface)",
                borderColor: "var(--ti-border-subtle)",
                boxShadow: "var(--ti-shadow-card)",
              }}
            >
              {isRunning ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      setRunStatus("paused");
                      pushLog("Engine paused cleanly.", "warn");
                    }}
                    className="inline-flex items-center gap-2 rounded-xl border px-5 py-2.5 text-xs font-extrabold transition cursor-pointer"
                    style={{
                      borderColor: "var(--ti-warning)",
                      backgroundColor: "var(--ti-warning-soft)",
                      color: "var(--ti-warning)",
                    }}
                  >
                    <Pause className="h-4 w-4" />
                    <span>Pause Engine</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRunStatus("stopped_manual");
                      pushLog("Engine stopped manually.", "warn");
                    }}
                    className="inline-flex items-center gap-2 rounded-xl border px-5 py-2.5 text-xs font-extrabold transition cursor-pointer"
                    style={{
                      borderColor: "var(--ti-danger)",
                      backgroundColor: "var(--ti-danger-soft)",
                      color: "var(--ti-danger)",
                    }}
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                    <span>Stop Trade</span>
                  </button>
                </>
              ) : isPaused ? (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      const latest = ticksHistory[ticksHistory.length - 1];
                      lastTickTsRef.current = latest?.ts ?? Date.now();
                      setRunStatus("running");
                      pushLog("Engine resumed.", "info");
                    }}
                    className="inline-flex items-center gap-2 rounded-xl px-6 py-2.5 text-xs font-extrabold text-white shadow-sm transition hover:brightness-110 cursor-pointer"
                    style={{ backgroundColor: "var(--ti-profit)" }}
                  >
                    <Play className="h-3.5 w-3.5 fill-current" />
                    <span>Resume Trade</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setRunStatus("stopped_manual");
                      pushLog("Engine stopped manually.", "warn");
                    }}
                    className="inline-flex items-center gap-2 rounded-xl border px-5 py-2.5 text-xs font-extrabold transition cursor-pointer"
                    style={{
                      borderColor: "var(--ti-danger)",
                      backgroundColor: "var(--ti-danger-soft)",
                      color: "var(--ti-danger)",
                    }}
                  >
                    <Square className="h-3.5 w-3.5 fill-current" />
                    <span>Stop Trade</span>
                  </button>
                </>
              ) : (
                <button
                  type="button"
                  onClick={() => handleStartTrade(openConnectModal)}
                  className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-[#22C55E] to-[#16A34A] px-6 py-2.5 text-xs font-extrabold text-white shadow-[0_8px_22px_-6px_rgba(34,197,94,0.55)] transition hover:brightness-110 cursor-pointer"
                >
                  <Play className="h-3.5 w-3.5 fill-current" />
                  <span>Start Trade</span>
                </button>
              )}

              <button
                type="button"
                onClick={openSettingsModal}
                className="inline-flex items-center gap-2 rounded-xl border px-5 py-2.5 text-xs font-extrabold transition hover:border-[var(--ti-accent-primary)] cursor-pointer"
                style={{
                  borderColor: "var(--ti-border-strong)",
                  backgroundColor: "var(--ti-bg-elevated)",
                  color: "var(--ti-text-primary)",
                }}
              >
                <Settings className="h-4 w-4 text-[var(--ti-accent-primary)]" />
                <span>Settings</span>
              </button>

              <button
                type="button"
                onClick={handleResetSession}
                className="inline-flex items-center gap-2 rounded-xl border px-5 py-2.5 text-xs font-extrabold transition hover:border-[var(--ti-warning)] cursor-pointer"
                style={{
                  borderColor: "var(--ti-border-subtle)",
                  backgroundColor: "var(--ti-bg-elevated)",
                  color: "var(--ti-warning)",
                }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Session</span>
              </button>
            </div>

            {/* Live Tabbed Activity Panel */}
            <div
              className="overflow-hidden rounded-2xl border"
              style={{
                backgroundColor: "var(--ti-bg-surface)",
                borderColor: "var(--ti-border-subtle)",
                boxShadow: "var(--ti-shadow-card)",
              }}
            >
              <div
                className="flex items-center justify-between border-b px-5 py-3"
                style={{ borderColor: "var(--ti-border-subtle)" }}
              >
                <div className="flex items-center gap-2">
                  <Activity className="h-4 w-4 text-[var(--ti-accent-primary)]" />
                  <h2 className="text-sm font-extrabold">Trade Activity</h2>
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
                    onClick={() => setBottomTab("log")}
                    className="rounded-lg px-3 py-1 transition cursor-pointer"
                    style={
                      bottomTab === "log"
                        ? {
                            backgroundColor: "var(--ti-bg-surface)",
                            color: "var(--ti-text-primary)",
                            boxShadow: "var(--ti-shadow-card)",
                          }
                        : { color: "var(--ti-text-secondary)" }
                    }
                  >
                    Activity Log
                  </button>
                  <button
                    type="button"
                    onClick={() => setBottomTab("history")}
                    className="rounded-lg px-3 py-1 transition cursor-pointer"
                    style={
                      bottomTab === "history"
                        ? {
                            backgroundColor: "var(--ti-bg-surface)",
                            color: "var(--ti-accent-primary)",
                            boxShadow: "var(--ti-shadow-card)",
                          }
                        : { color: "var(--ti-text-secondary)" }
                    }
                  >
                    P/L History ({sessionTrades.length})
                  </button>
                </div>
              </div>

              {bottomTab === "log" ? (
                <div
                  className="max-h-64 space-y-1.5 overflow-y-auto p-4 font-mono-num text-xs"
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
                <p className="p-8 text-center text-xs text-[var(--ti-text-muted)]">
                  No trades settled yet in this session. Press Start Trade above to begin.
                </p>
              ) : (
                <div className="max-h-64 overflow-y-auto overflow-x-auto p-4">
                  <table className="w-full text-left text-xs">
                    <thead>
                      <tr
                        className="border-b text-[10px] uppercase tracking-wider text-[var(--ti-text-muted)]"
                        style={{ borderColor: "var(--ti-border-subtle)" }}
                      >
                        <th className="pb-2 pr-3">Time</th>
                        <th className="pb-2 pr-3">Mode</th>
                        <th className="pb-2 pr-3">Market</th>
                        <th className="pb-2 pr-3">Trigger</th>
                        <th className="pb-2 pr-3 text-right">Stake</th>
                        <th className="pb-2 pr-3 text-right">Payout</th>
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
                          <td className="py-2 pr-3 text-[var(--ti-text-muted)]">{t.time}</td>
                          <td className="py-2 pr-3 font-sans font-semibold">{t.modeLabel}</td>
                          <td className="py-2 pr-3 font-sans font-semibold">{t.market}</td>
                          <td className="py-2 pr-3 text-[var(--ti-text-secondary)]">{t.detail}</td>
                          <td className="py-2 pr-3 text-right">${t.stake.toFixed(2)}</td>
                          <td className="py-2 pr-3 text-right">${t.payout.toFixed(2)}</td>
                          <td
                            className="py-2 text-right font-extrabold"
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
            </div>

            <TradeJournalPanel botSlug="strategy-vault" botTitle="Strategy Vault" />

            {/* Universal Pattern Trade Settings Modal */}
            {settingsOpen && (
              <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-xs">
                <div
                  className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-2xl border shadow-2xl"
                  style={{
                    backgroundColor: "var(--ti-bg-surface)",
                    borderColor: "var(--ti-border-strong)",
                  }}
                >
                  <div
                    className="flex items-center justify-between border-b px-5 py-4"
                    style={{ borderColor: "var(--ti-border-subtle)" }}
                  >
                    <div className="flex items-center gap-2">
                      <Sliders className="h-4 w-4 text-[var(--ti-accent-primary)]" />
                      <h2 className="text-sm font-extrabold">Trade Settings</h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => setSettingsOpen(false)}
                      className="rounded-lg p-1.5 text-[var(--ti-text-muted)] hover:bg-black/15 cursor-pointer"
                      aria-label="Close settings"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <form
                    onSubmit={handleSaveSettings}
                    className="flex-1 space-y-4 overflow-y-auto p-5 text-xs"
                  >
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-[var(--ti-text-secondary)]">
                        Trade Mode
                      </label>
                      <select
                        value={draftMode}
                        onChange={(e) => handleDraftModeChange(e.target.value as VaultTradeMode)}
                        className="w-full rounded-xl border px-3 py-2.5 font-semibold outline-none focus:border-[#FF5416]"
                        style={{
                          borderColor: "var(--ti-border-strong)",
                          backgroundColor: "var(--ti-bg-elevated)",
                        }}
                      >
                        <optgroup label="Digit Differs">
                          <option value="DIGITDIFF">Digit Differs</option>
                        </optgroup>
                        <optgroup label="Over/Under">
                          <option value="DIGITOVER">Digit Over</option>
                          <option value="DIGITUNDER">Digit Under</option>
                        </optgroup>
                        <optgroup label="Odd/Even">
                          <option value="DIGITODD">Digit ODD</option>
                          <option value="DIGITEVEN">Digit EVEN</option>
                        </optgroup>
                        <optgroup label="Rise/Fall">
                          <option value="CALL">Only Rise</option>
                          <option value="PUT">Only Fall</option>
                        </optgroup>
                      </select>
                    </div>

                    {/* Universal Custom Pattern Trigger (ALL 7 Modes!) */}
                    <div
                      className="space-y-2.5 rounded-xl border p-3.5"
                      style={{
                        borderColor: "var(--ti-border-strong)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <label className="text-[11px] font-bold text-[var(--ti-text-primary)]">
                          {draftMeta.title}
                        </label>
                        <span className="font-mono-num shrink-0 text-[10px] font-bold text-[var(--ti-accent-primary)]">
                          {draftCleanPattern
                            ? /^D+$/.test(draftCleanPattern) && draftMode === "DIGITDIFF"
                              ? `${ draftCleanPattern.length }x Repeat`
                              : `${ draftCleanPattern.length } ticks`
                            : "Instant"}
                        </span>
                      </div>

                      <input
                        type="text"
                        value={draftPattern}
                        onChange={(e) =>
                          setDraftPattern(sanitizePattern(e.target.value, draftMode))
                        }
                        placeholder={draftMeta.placeholder}
                        className="font-mono-num w-full rounded-xl border px-3 py-2 text-sm font-extrabold tracking-widest uppercase outline-none focus:border-[#FF5416]"
                        style={{
                          borderColor: "var(--ti-border-subtle)",
                          backgroundColor: "var(--ti-bg-surface)",
                        }}
                      />

                      {/* Mode-Specific Quick Pattern Token Builder */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        {draftFamily === "EO" && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setDraftPattern((p) => sanitizePattern(p + "O", draftMode))
                              }
                              className="rounded-lg border px-2.5 py-1 font-mono-num text-[11px] font-extrabold cursor-pointer"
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
                              onClick={() =>
                                setDraftPattern((p) => sanitizePattern(p + "E", draftMode))
                              }
                              className="rounded-lg border px-2.5 py-1 font-mono-num text-[11px] font-extrabold cursor-pointer"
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

                        {draftFamily === "LH" && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setDraftPattern((p) => sanitizePattern(p + "L", draftMode))
                              }
                              className="rounded-lg border px-2.5 py-1 font-mono-num text-[11px] font-extrabold cursor-pointer"
                              style={{
                                borderColor: "var(--ti-accent-primary)",
                                backgroundColor: "var(--ti-accent-glow)",
                                color: "var(--ti-accent-primary)",
                              }}
                            >
                              + L ({draftMode === "DIGITOVER" ? `≤${ draftBarrier } ` : ` < ${ draftBarrier } `})
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setDraftPattern((p) => sanitizePattern(p + "H", draftMode))
                              }
                              className="rounded-lg border px-2.5 py-1 font-mono-num text-[11px] font-extrabold cursor-pointer"
                              style={{
                                borderColor: "var(--ti-profit)",
                                backgroundColor: "var(--ti-profit-soft)",
                                color: "var(--ti-profit)",
                              }}
                            >
                              + H ({draftMode === "DIGITOVER" ? `> ${ draftBarrier } ` : `≥${ draftBarrier } `})
                            </button>
                          </>
                        )}

                        {draftFamily === "RF" && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setDraftPattern((p) => sanitizePattern(p + "R", draftMode))
                              }
                              className="rounded-lg border px-2.5 py-1 font-mono-num text-[11px] font-extrabold cursor-pointer"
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
                              onClick={() =>
                                setDraftPattern((p) => sanitizePattern(p + "F", draftMode))
                              }
                              className="rounded-lg border px-2.5 py-1 font-mono-num text-[11px] font-extrabold cursor-pointer"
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

                        {draftFamily === "DIFF" && (
                          <button
                            type="button"
                            onClick={() =>
                              setDraftPattern((p) =>
                                sanitizePattern((p.includes("D") ? p : "") + "D", draftMode)
                              )
                            }
                            className="rounded-lg border px-2.5 py-1 font-mono-num text-[11px] font-extrabold cursor-pointer"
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
                          onClick={() => setDraftPattern((p) => p.slice(0, -1))}
                          className="rounded-lg border px-2 py-1 text-[11px] font-bold text-[var(--ti-text-secondary)] cursor-pointer"
                          style={{
                            borderColor: "var(--ti-border-subtle)",
                            backgroundColor: "var(--ti-bg-surface)",
                          }}
                        >
                          Back
                        </button>
                        <button
                          type="button"
                          onClick={() => setDraftPattern("")}
                          className="rounded-lg border px-2 py-1 text-[11px] font-bold text-[var(--ti-text-muted)] cursor-pointer"
                          style={{
                            borderColor: "var(--ti-border-subtle)",
                            backgroundColor: "var(--ti-bg-surface)",
                          }}
                        >
                          Clear
                        </button>
                      </div>

                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {draftMeta.presets.map((preset) => {
                          const active = draftCleanPattern === preset.value;
                          return (
                            <button
                              key={preset.label}
                              type="button"
                              onClick={() => setDraftPattern(preset.value)}
                              className="rounded-md border px-2 py-0.5 font-mono-num text-[10px] font-bold cursor-pointer"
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
                    </div>

                    {/* Target Digit Barrier Picker (Differs / Over / Under) */}
                    {(draftMode === "DIGITDIFF" ||
                      draftMode === "DIGITOVER" ||
                      draftMode === "DIGITUNDER") && (
                      <div>
                        <label className="mb-1.5 block text-[11px] font-bold text-[var(--ti-text-secondary)]">
                          {draftMode === "DIGITDIFF" && /^D+$/.test(draftCleanPattern)
                            ? "Fallback Digit Barrier (auto-targets repeated digit)"
                            : `Target Digit Barrier(${ draftBarrier })`}
                        </label>
                        <div className="grid grid-cols-5 gap-1.5">
                          {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => {
                            const disabled =
                              (draftMode === "DIGITOVER" && d === 9) ||
                              (draftMode === "DIGITUNDER" && d === 0);
                            return (
                              <button
                                key={d}
                                type="button"
                                disabled={disabled}
                                onClick={() => setDraftBarrier(d)}
                                className="rounded-lg border py-1.5 font-mono-num text-xs font-extrabold transition cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                                style={
                                  draftBarrier === d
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

                    {/* Grouped Market Index Picker */}
                    <div>
                      <label className="mb-1 block text-[11px] font-bold text-[var(--ti-text-secondary)]">
                        Market Index
                      </label>
                      <select
                        value={draftMarket}
                        onChange={(e) => setDraftMarket(e.target.value)}
                        className="w-full rounded-xl border px-3 py-2.5 font-semibold outline-none focus:border-[#FF5416]"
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

                    {/* Tick Duration & Start Stake */}
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-[var(--ti-text-secondary)]">
                          Tick Duration
                        </label>
                        <select
                          value={draftTicks}
                          onChange={(e) => setDraftTicks(Number(e.target.value))}
                          className="w-full rounded-xl border px-3 py-2 font-semibold outline-none focus:border-[#FF5416]"
                          style={{
                            borderColor: "var(--ti-border-strong)",
                            backgroundColor: "var(--ti-bg-elevated)",
                          }}
                        >
                          {[1, 2, 3, 5, 7, 10].map((t) => (
                            <option key={t} value={t}>
                              {t} Tick{t === 1 ? "" : "s"}
                            </option>
                          ))}
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-[var(--ti-text-secondary)]">
                          Start Stake ($)
                        </label>
                        <input
                          type="number"
                          step="0.01"
                          min="0.35"
                          value={draftStake}
                          onChange={(e) => setDraftStake(e.target.value)}
                          className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold outline-none focus:border-[#FF5416]"
                          style={{
                            borderColor: "var(--ti-border-strong)",
                            backgroundColor: "var(--ti-bg-elevated)",
                          }}
                        />
                      </div>
                    </div>

                    {/* Target Profit & Stop Loss */}
                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-[var(--ti-text-secondary)]">
                          Target Profit ($)
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          min="0.5"
                          value={draftTp}
                          onChange={(e) => setDraftTp(e.target.value)}
                          className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold text-[var(--ti-profit)] outline-none focus:border-[#FF5416]"
                          style={{
                            borderColor: "var(--ti-border-strong)",
                            backgroundColor: "var(--ti-bg-elevated)",
                          }}
                        />
                      </div>

                      <div>
                        <label className="mb-1 block text-[11px] font-bold text-[var(--ti-text-secondary)]">
                          Stop Loss ($)
                        </label>
                        <input
                          type="number"
                          step="0.5"
                          min="0.5"
                          value={draftSl}
                          onChange={(e) => setDraftSl(e.target.value)}
                          className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold text-[var(--ti-danger)] outline-none focus:border-[#FF5416]"
                          style={{
                            borderColor: "var(--ti-border-strong)",
                            backgroundColor: "var(--ti-bg-elevated)",
                          }}
                        />
                      </div>
                    </div>

                    {/* Money Management */}
                    <div className="space-y-2.5">
                      <label className="block text-[11px] font-bold text-[var(--ti-text-secondary)]">
                        Money Management
                      </label>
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
                            onClick={() => setDraftRecovery(opt.id)}
                            className="rounded-xl border px-2.5 py-2 text-[11px] font-bold transition cursor-pointer"
                            style={
                              draftRecovery === opt.id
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

                      {draftRecovery !== "fixed" && (
                        <div className="grid grid-cols-2 gap-3 pt-1">
                          <div>
                            <label className="mb-1 block text-[11px] font-semibold text-[var(--ti-text-secondary)]">
                              Multiplier (x)
                            </label>
                            <input
                              type="number"
                              step="0.1"
                              min="1.1"
                              max="15"
                              value={draftMult}
                              onChange={(e) => setDraftMult(e.target.value)}
                              className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold outline-none focus:border-[#FF5416]"
                              style={{
                                borderColor: "var(--ti-border-strong)",
                                backgroundColor: "var(--ti-bg-elevated)",
                              }}
                            />
                          </div>
                          <div>
                            <label className="mb-1 block text-[11px] font-semibold text-[var(--ti-text-secondary)]">
                              Max Steps
                            </label>
                            <input
                              type="number"
                              min="1"
                              max="10"
                              value={draftMaxSteps}
                              onChange={(e) => setDraftMaxSteps(e.target.value)}
                              className="font-mono-num w-full rounded-xl border px-3 py-2 font-bold outline-none focus:border-[#FF5416]"
                              style={{
                                borderColor: "var(--ti-border-strong)",
                                backgroundColor: "var(--ti-bg-elevated)",
                              }}
                            />
                          </div>
                        </div>
                      )}
                    </div>

                    {draftError && (
                      <p
                        className="rounded-xl border px-3 py-2 font-semibold"
                        style={{
                          borderColor: "var(--ti-danger)",
                          backgroundColor: "var(--ti-danger-soft)",
                          color: "var(--ti-danger)",
                        }}
                      >
                        {draftError}
                      </p>
                    )}

                    <div
                      className="flex items-center justify-end gap-2.5 border-t pt-4"
                      style={{ borderColor: "var(--ti-border-subtle)" }}
                    >
                      <button
                        type="button"
                        onClick={() => setSettingsOpen(false)}
                        className="rounded-xl border px-4 py-2 font-bold text-[var(--ti-text-secondary)] cursor-pointer"
                        style={{
                          borderColor: "var(--ti-border-subtle)",
                          backgroundColor: "var(--ti-bg-elevated)",
                        }}
                      >
                        Cancel
                      </button>
                      <button
                        type="submit"
                        className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-[#FF6B35] via-[#FF5416] to-[#DC2626] px-5 py-2 font-extrabold text-white shadow-sm transition hover:brightness-110 cursor-pointer"
                      >
                        <Check className="h-4 w-4" />
                        <span>Save Settings</span>
                      </button>
                    </div>
                  </form>
                </div>
              </div>
            )}
          </div>
        );
      }}
    </WorkspaceShell>
  );
}
