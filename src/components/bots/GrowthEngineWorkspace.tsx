"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Flame,
  Loader2,
  Lock,
  Minus,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Square,
  TrendingUp,
  Zap,
} from "lucide-react";
import { executeInstantTrade } from "@/services/botApi";
import { publicMarketSocket } from "@/services/publicMarketSocket";
import {
  computeMaxFeasibleSteps,
  computeNextCumulativeRecoveryStake,
  computeRecoveryLadder,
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
import { HelpTipButton } from "@/components/trading/BotHelpModal";
import { BOT_HELP_TOPICS } from "@/components/trading/botHelpTopics";
import { TradeJournalPanel } from "@/components/trading/TradeJournalPanel";

type VolBase = "10" | "25" | "50" | "75" | "100";
type MarketSeries = "1s" | "2s" | "jump";
type AccuTab = "manual" | "auto";
type EntryTiming = "straight" | "after_breach" | "streak_3";
type LossAction = "fixed" | "recovery";

const VOL_BASES: Array<{
  id: VolBase;
  volLabel: string;
  jumpLabel: string;
  sym1s: string;
  sym2s: string;
  symJump: string;
}> = [
    { id: "10", volLabel: "Vol 10", jumpLabel: "Jump 10", sym1s: "1HZ10V", sym2s: "R_10", symJump: "JD10" },
    { id: "25", volLabel: "Vol 25", jumpLabel: "Jump 25", sym1s: "1HZ25V", sym2s: "R_25", symJump: "JD25" },
    { id: "50", volLabel: "Vol 50", jumpLabel: "Jump 50", sym1s: "1HZ50V", sym2s: "R_50", symJump: "JD50" },
    { id: "75", volLabel: "Vol 75", jumpLabel: "Jump 75", sym1s: "1HZ75V", sym2s: "R_75", symJump: "JD75" },
    { id: "100", volLabel: "Vol 100", jumpLabel: "Jump 100", sym1s: "1HZ100V", sym2s: "R_100", symJump: "JD100" },
  ];

const GROWTH_RATES = [0.01, 0.02, 0.03, 0.04, 0.05] as const;

const TARGET_SURVIVAL_BY_RATE: Record<number, number> = {
  0.01: 0.988,
  0.02: 0.981,
  0.03: 0.9735,
  0.04: 0.964,
  0.05: 0.954,
};

function resolveVolSelection(symbol: string): { series: MarketSeries; base: VolBase } {
  for (const item of VOL_BASES) {
    if (symbol === item.sym1s) return { series: "1s", base: item.id };
    if (symbol === item.sym2s) return { series: "2s", base: item.id };
    if (symbol === item.symJump) return { series: "jump", base: item.id };
  }
  return { series: "1s", base: "100" };
}

function getSymbolForVol(series: MarketSeries, base: VolBase): string {
  const item = VOL_BASES.find((v) => v.id === base) ?? VOL_BASES[4];
  if (series === "1s") return item.sym1s;
  if (series === "jump") return item.symJump;
  return item.sym2s;
}

interface SessionAccuTrade {
  id: number;
  time: string;
  market: string;
  stake: number;
  ticks: number;
  profit: number;
  won: boolean;
}

interface ActivityLogRow {
  id: number;
  time: string;
  text: string;
  tone: "info" | "win" | "loss" | "warn";
}

export function GrowthEngineWorkspace() {
  const { symbol, spot, pipSize, ticksHistory, wsStatus } = useTickStore(
    useShallow((s) => ({
      symbol: s.symbol,
      spot: s.spot,
      pipSize: s.pipSize,
      ticksHistory: s.ticksHistory,
      wsStatus: s.wsStatus,
    }))
  );
  const user = useAuthStore((s) => s.user);
  const activeBalance = useAuthStore((s) => s.activeBalance);
  const addConsoleEntry = useConsoleStore((s) => s.addEntry);

  const initialVol = resolveVolSelection(symbol);
  const [marketSeries, setMarketSeries] = useState<MarketSeries>(initialVol.series);
  const [volBase, setVolBase] = useState<VolBase>(initialVol.base);

  // Ticket Configuration
  const [execTab, setExecTab] = useState<AccuTab>("manual");
  const [stakeInput, setStakeInput] = useState<string>("1");
  const [growthRate, setGrowthRate] = useState<number>(0.03);
  const [tpPerTradeInput, setTpPerTradeInput] = useState<string>("0.1");
  const [sessionTpInput, setSessionTpInput] = useState<string>("5");
  const [sessionSlInput, setSessionSlInput] = useState<string>("20");
  const [entryTiming, setEntryTiming] = useState<EntryTiming>("straight");
  const [lossAction, setLossAction] = useState<LossAction>("recovery");
  const [autoMatchMult, setAutoMatchMult] = useState<boolean>(true);
  const [multInput, setMultInput] = useState<string>("8.97");
  const [warnDismissed, setWarnDismissed] = useState<boolean>(false);
  const [maxConsecLosses, setMaxConsecLosses] = useState<number>(4);
  const [confirmReal, setConfirmReal] = useState(false);

  // Live Execution & Session Ledger
  const [sessionPnl, setSessionPnl] = useState<number>(0);
  const [sessionTrades, setSessionTrades] = useState<SessionAccuTrade[]>([]);
  const [ledgerTab, setLedgerTab] = useState<"trades" | "activity">("trades");
  const [activityLogs, setActivityLogs] = useState<ActivityLogRow[]>([
    {
      id: 1,
      time: "READY",
      text: "Growth Engine calibrated. Select Growth Rate (1%–5%) & Take Profit per trade.",
      tone: "info",
    },
  ]);

  const [autoRunning, setAutoRunning] = useState(false);
  const [busy, setBusy] = useState(false);
  const [nextAutoStake, setNextAutoStake] = useState<number>(1);
  const [autoConsecLosses, setAutoConsecLosses] = useState<number>(0);
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const inFlightRef = useRef(false);
  const wasAutoRunningRef = useRef(false);
  const logSeqRef = useRef(1);
  const autoStateRef = useRef({
    running: false,
    currentStake: 1,
    cumLoss: 0,
    consecLosses: 0,
    sessionPnl: 0,
    autoRunPnl: 0,
  });
  const lastProcessedTickTsRef = useRef<number>(0);
  const executeRef = useRef<((isAuto: boolean) => Promise<void>) | null>(null);
  const connectModalRef = useRef<(() => void) | null>(null);

  const activeSymbol = getSymbolForVol(marketSeries, volBase);
  const isReal = user?.active_account?.account_type === "real";

  useEffect(() => {
    if (useTickStore.getState().symbol !== activeSymbol) {
      publicMarketSocket.changeSymbol(activeSymbol);
    }
  }, [activeSymbol]);

  const baseStake = Math.max(0.35, Number(stakeInput) || 1);
  const tpPerTrade = Math.max(0.01, Number(tpPerTradeInput) || 0.1);
  const sessionTp = Math.max(0.5, Number(sessionTpInput) || 5);
  const sessionSl = Math.max(0.5, Number(sessionSlInput) || 20);

  // Exact Compounding Math: Ticks Needed & Expected Payout
  const ticksNeeded = useMemo(() => {
    const ratio = 1 + tpPerTrade / baseStake;
    if (ratio <= 1) return 1;
    return Math.max(1, Math.ceil(Math.log(ratio) / Math.log(1 + growthRate)));
  }, [tpPerTrade, baseStake, growthRate]);

  const targetPayout = useMemo(
    () => Math.round(baseStake * Math.pow(1 + growthRate, ticksNeeded) * 100) / 100,
    [baseStake, growthRate, ticksNeeded]
  );

  // Exact net payout ratio per winning trade & break-even + profit recovery multiplier
  const exactProfitFactor = useMemo(
    () => Math.max(0.01, Math.pow(1 + growthRate, ticksNeeded) - 1),
    [growthRate, ticksNeeded]
  );

  const recommendedMult = useMemo(
    () => getSuggestedMultiplier(exactProfitFactor),
    [exactProfitFactor]
  );

  // Auto-update recovery multiplier whenever Growth Rate, Stake, or TP per trade changes (unless user manually overrode it)
  useEffect(() => {
    if (autoMatchMult) {
      setMultInput(recommendedMult.toFixed(2));
    }
  }, [autoMatchMult, recommendedMult]);

  useEffect(() => {
    if (wasAutoRunningRef.current && !autoRunning) {
      setSessionTpInput("5");
      setSessionSlInput("20");
    }
    wasAutoRunningRef.current = autoRunning;
  }, [autoRunning]);

  useEffect(() => {
    if (autoStateRef.current.consecLosses === 0 && !autoStateRef.current.running) {
      autoStateRef.current.currentStake = baseStake;
      setNextAutoStake(baseStake);
    }
  }, [baseStake]);

  const activeRecoveryMult = Math.max(1.0, Math.min(50, Number(multInput) || recommendedMult));
  const useExactCumulative = autoMatchMult || activeRecoveryMult >= recommendedMult - 0.05;
  const isUnderCovered =
    lossAction === "recovery" && activeRecoveryMult < recommendedMult - 0.05;
  const accuFeasibility = useMemo(
    () =>
      computeMaxFeasibleSteps(
        baseStake,
        activeRecoveryMult,
        exactProfitFactor,
        useExactCumulative,
        MAX_DERIV_STAKE
      ),
    [baseStake, activeRecoveryMult, exactProfitFactor, useExactCumulative]
  );
  const accuHasZeroHeadroom = accuFeasibility.maxFeasibleSteps === 0;
  const accuDynamicMax = Math.max(1, accuFeasibility.maxFeasibleSteps);

  useEffect(() => {
    if (lossAction === "recovery" && maxConsecLosses > accuDynamicMax) {
      setMaxConsecLosses(accuDynamicMax);
    }
  }, [lossAction, maxConsecLosses, accuDynamicMax]);

  const safeMaxSteps = accuHasZeroHeadroom
    ? 0
    : Math.max(1, Math.min(accuDynamicMax, Math.round(maxConsecLosses || 4)));
  const step1CustomStake = Math.round(baseStake * activeRecoveryMult * 100) / 100;
  const step1CustomProfit = Math.round(step1CustomStake * exactProfitFactor * 100) / 100;
  const step1Shortfall = Math.max(0, Math.round((baseStake - step1CustomProfit) * 100) / 100);
  const accuLadder = useMemo(
    () =>
      computeRecoveryLadder(
        baseStake,
        activeRecoveryMult,
        exactProfitFactor,
        useExactCumulative,
        Math.max(1, safeMaxSteps),
        MAX_DERIV_STAKE
      ),
    [baseStake, activeRecoveryMult, exactProfitFactor, useExactCumulative, safeMaxSteps]
  );

  // Live Accumulator Barrier Calibration & Breach Streak Analytics from Real Ticks
  const analytics = useMemo(() => {
    const fallbackHold = TARGET_SURVIVAL_BY_RATE[growthRate] ?? 0.9735;
    if (ticksHistory.length < 10) {
      return {
        barrierPct: 0.05,
        holdPerTickPct: Math.round(fallbackHold * 10000) / 100,
        winChancePct: Math.round(Math.pow(fallbackHold, ticksNeeded) * 100),
        currentStreak: 0,
        medianStreak: 20,
        longEnoughCount: 0,
        totalStreaks: 0,
        lastMoveRatioPct: 0,
        justBreached: false,
        moveBars: [] as Array<{ ratioPct: number; breached: boolean }>,
        streakBars: [] as Array<{ len: number; enough: boolean }>,
        chartPoints: [] as Array<{
          x: number;
          y: number;
          quote: number;
          upperY: number;
          lowerY: number;
          breached: boolean;
        }>,
        svgSpotTop: 0,
        svgSpotBottom: 0,
        latestY: 110,
        upperNextY: 75,
        lowerNextY: 145,
        spotDelta: 0,
      };
    }

    const quotes = ticksHistory.map((t) => t.quote);
    const absMovesPct: number[] = [];
    for (let i = 1; i < quotes.length; i++) {
      const prev = quotes[i - 1] || 1;
      absMovesPct.push((Math.abs(quotes[i] - prev) / prev) * 100);
    }

    const sorted = [...absMovesPct].sort((a, b) => a - b);
    const quantileIdx = Math.min(
      sorted.length - 1,
      Math.max(0, Math.floor(sorted.length * fallbackHold))
    );
    const barrierPct = Math.max(0.005, sorted[quantileIdx] || 0.045);

    // Evaluate breach per tick across recent sample (last 350 moves)
    const evalSample = absMovesPct.slice(-350);
    let holds = 0;
    const completedStreaks: number[] = [];
    let runningStreak = 0;
    for (const m of evalSample) {
      if (m <= barrierPct) {
        holds += 1;
        runningStreak += 1;
      } else {
        completedStreaks.push(runningStreak);
        runningStreak = 0;
      }
    }

    const holdProb = evalSample.length > 0 ? holds / evalSample.length : fallbackHold;
    const holdPerTickPct = Math.round(holdProb * 10000) / 100;
    const winChancePct = Math.max(
      1,
      Math.min(99, Math.round(Math.pow(holdProb, ticksNeeded) * 100))
    );

    const allStreaksForMedian = [...completedStreaks, runningStreak].filter((s) => s > 0);
    const sortedStreaks = [...allStreaksForMedian].sort((a, b) => a - b);
    const medianStreak =
      sortedStreaks.length > 0 ? sortedStreaks[Math.floor(sortedStreaks.length / 2)] : runningStreak;

    const streakBars = completedStreaks.slice(-38).map((len) => ({
      len,
      enough: len >= ticksNeeded,
    }));
    const longEnoughCount = streakBars.filter((b) => b.enough).length;

    const moveBars = evalSample.slice(-36).map((m) => ({
      ratioPct: Math.min(160, Math.round((m / barrierPct) * 100)),
      breached: m > barrierPct,
    }));
    const lastMove = evalSample[evalSample.length - 1] ?? 0;
    const lastMoveRatioPct = Math.round((lastMove / barrierPct) * 100);
    const justBreached = lastMove > barrierPct;

    // Build SVG Coordinates for last 46 ticks
    const chartWindow = quotes.slice(-46);
    const width = 720;
    const height = 220;
    const padX = 16;
    const rightCorridorPad = 62;
    const padY = 18;
    const plotW = width - padX - rightCorridorPad;

    let minVal = Math.min(...chartWindow);
    let maxVal = Math.max(...chartWindow);
    for (const q of chartWindow) {
      const band = q * (barrierPct / 100);
      minVal = Math.min(minVal, q - band);
      maxVal = Math.max(maxVal, q + band);
    }
    const span = maxVal - minVal || 0.0001;
    const toY = (val: number) =>
      height - padY - ((val - minVal) / span) * (height - padY * 2);

    const chartPoints = chartWindow.map((q, idx) => {
      const x = padX + (idx / Math.max(1, chartWindow.length - 1)) * plotW;
      const prev = idx > 0 ? chartWindow[idx - 1] : q;
      const band = prev * (barrierPct / 100);
      const breached = idx > 0 && Math.abs(q - prev) > band;
      return {
        x,
        y: toY(q),
        quote: q,
        upperY: toY(prev + band),
        lowerY: toY(prev - band),
        breached,
      };
    });

    const latestQuote = chartWindow[chartWindow.length - 1] ?? 0;
    const latestBand = latestQuote * (barrierPct / 100);
    const spotDelta =
      chartWindow.length >= 2 ? latestQuote - chartWindow[chartWindow.length - 2] : 0;

    return {
      barrierPct,
      holdPerTickPct,
      winChancePct,
      currentStreak: runningStreak,
      medianStreak,
      longEnoughCount,
      totalStreaks: streakBars.length,
      lastMoveRatioPct,
      justBreached,
      moveBars,
      streakBars,
      chartPoints,
      svgSpotTop: maxVal,
      svgSpotBottom: minVal,
      latestY: toY(latestQuote),
      upperNextY: toY(latestQuote + latestBand),
      lowerNextY: toY(latestQuote - latestBand),
      spotDelta,
    };
  }, [ticksHistory, growthRate, ticksNeeded]);

  function pushLog(text: string, tone: ActivityLogRow["tone"] = "info") {
    logSeqRef.current += 1;
    const nextId = logSeqRef.current;
    setActivityLogs((prev) => [
      {
        id: nextId,
        time: new Date().toLocaleTimeString([], { hour12: false }),
        text,
        tone,
      },
      ...prev.slice(0, 49),
    ]);
  }

  function stepStake(delta: number) {
    const next = Math.max(0.35, Math.round((baseStake + delta) * 100) / 100);
    setStakeInput(Number.isInteger(next) ? String(next) : next.toFixed(2));
  }

  function applyTpRatio(pct: number) {
    const val = Math.max(0.01, Math.round(baseStake * pct * 100) / 100);
    setTpPerTradeInput(val.toFixed(2));
  }

  async function executeAccuContract(isAuto: boolean) {
    if (inFlightRef.current) return;
    if (!user) {
      setAutoRunning(false);
      autoStateRef.current.running = false;
      connectModalRef.current?.();
      return;
    }
    const parsedStake = Number(stakeInput);
    const parsedPerTradeTp = Number(tpPerTradeInput);
    if (Number.isNaN(parsedStake) || parsedStake < 0.35 || parsedStake > MAX_DERIV_STAKE) {
      setAutoRunning(false);
      autoStateRef.current.running = false;
      setStatusBanner("Stake must be between $0.35 and $5,000.");
      return;
    }
    if (Number.isNaN(parsedPerTradeTp) || parsedPerTradeTp < 0.01) {
      setAutoRunning(false);
      autoStateRef.current.running = false;
      setStatusBanner("Take Profit per trade must be at least $0.01.");
      return;
    }
    if (isReal && !confirmReal) {
      setAutoRunning(false);
      autoStateRef.current.running = false;
      setStatusBanner("Confirm real-account execution checkbox first.");
      return;
    }

    const stakeToUse = isAuto
      ? Math.min(MAX_DERIV_STAKE, Math.max(0.35, autoStateRef.current.currentStake))
      : baseStake;
    const expectedFactor = Math.max(0.03, Math.round(exactProfitFactor * 1000) / 1000);
    const targetProfitForLeg = Math.max(
      0.01,
      Math.round(stakeToUse * expectedFactor * 100) / 100
    );
    const expectedWinProb = Math.min(0.98, Math.max(0.05, analytics.winChancePct / 100));

    inFlightRef.current = true;
    setBusy(true);
    setStatusBanner(null);
    try {
      const trade = await executeInstantTrade({
        market: activeSymbol,
        contract_type: "ACCU",
        stake: stakeToUse,
        growth_rate: growthRate,
        accu_target_profit: targetProfitForLeg,
        accu_target_ticks: ticksNeeded,
        confirm_real: isReal ? confirmReal : false,
        bot_slug: "growth-engine",
        sim_win_prob: expectedWinProb,
        sim_payout_factor: expectedFactor,
      });

      const won = trade.status === "won";
      const nextPnl = Math.round((autoStateRef.current.sessionPnl + trade.profit) * 100) / 100;
      autoStateRef.current.sessionPnl = nextPnl;
      if (isAuto) {
        autoStateRef.current.autoRunPnl =
          Math.round((autoStateRef.current.autoRunPnl + trade.profit) * 100) / 100;
      }
      setSessionPnl(nextPnl);

      if (won) {
        autoStateRef.current.consecLosses = 0;
        autoStateRef.current.cumLoss = 0;
        autoStateRef.current.currentStake = baseStake;
      } else {
        const nextLosses = autoStateRef.current.consecLosses + 1;
        const nextCumLoss = Math.round((autoStateRef.current.cumLoss + stakeToUse) * 100) / 100;
        autoStateRef.current.consecLosses = nextLosses;
        autoStateRef.current.cumLoss = nextCumLoss;

        if (isAuto && lossAction === "recovery") {
          if (useExactCumulative) {
            autoStateRef.current.currentStake = computeNextCumulativeRecoveryStake(
              baseStake,
              nextCumLoss,
              exactProfitFactor
            );
          } else {
            autoStateRef.current.currentStake = Math.min(
              MAX_DERIV_STAKE,
              Math.round(autoStateRef.current.currentStake * activeRecoveryMult * 100) / 100
            );
          }
        } else {
          autoStateRef.current.currentStake = baseStake;
        }
      }
      setNextAutoStake(autoStateRef.current.currentStake);
      setAutoConsecLosses(autoStateRef.current.consecLosses);

      const row: SessionAccuTrade = {
        id: trade.id,
        time: new Date().toLocaleTimeString([], { hour12: false }),
        market: activeSymbol,
        stake: stakeToUse,
        ticks: won ? ticksNeeded : Math.max(1, ticksNeeded - 1),
        profit: trade.profit,
        won,
      };
      setSessionTrades((prev) => [row, ...prev.slice(0, 49)]);

      addConsoleEntry({
        level: won ? "success" : "warn",
        category: "trades",
        message: `Growth Engine ACCU (${Math.round(growthRate * 100)}% · ${activeSymbol}) ${won ? "WON" : "LOST"
          }: ${trade.profit >= 0 ? "+" : ""}$${trade.profit.toFixed(2)}`,
      });

      pushLog(
        `${won ? "WON" : "LOST"} ${activeSymbol} (${Math.round(growthRate * 100)}%) · Stake $${stakeToUse.toFixed(
          2
        )} -> ${trade.profit >= 0 ? "+" : "-"}$${Math.abs(trade.profit).toFixed(2)}`,
        won ? "win" : "loss"
      );

      setStatusBanner(
        `${won ? "WON" : "LOST"} #${trade.deriv_contract_id}: ${trade.profit >= 0 ? "+" : ""
        }$${trade.profit.toFixed(2)}`
      );

      if (isAuto && autoStateRef.current.running) {
        const autoPnl = autoStateRef.current.autoRunPnl;
        if (autoPnl >= sessionTp) {
          setAutoRunning(false);
          autoStateRef.current.running = false;
          pushLog(`Auto Bot stopped: Target Profit (+$${sessionTp.toFixed(2)}) reached.`, "win");
        } else if (autoPnl <= -sessionSl) {
          setAutoRunning(false);
          autoStateRef.current.running = false;
          pushLog(`Auto Bot stopped: Stop Loss (-$${sessionSl.toFixed(2)}) triggered.`, "warn");
        } else if (lossAction === "recovery" && autoStateRef.current.consecLosses >= safeMaxSteps) {
          setAutoRunning(false);
          autoStateRef.current.running = false;
          autoStateRef.current.cumLoss = 0;
          autoStateRef.current.currentStake = baseStake;
          setNextAutoStake(baseStake);
          pushLog(
            `Auto Bot stopped safely after ${safeMaxSteps} recovery step(s) — stake reset to $${baseStake.toFixed(2)}.`,
            "warn"
          );
        }
      }
    } catch (err) {
      setAutoRunning(false);
      autoStateRef.current.running = false;
      const errText = err instanceof Error ? err.message : "Accumulator trade failed";
      setStatusBanner(errText);
      pushLog(errText, "warn");
    } finally {
      inFlightRef.current = false;
      setBusy(false);
    }
  }

  executeRef.current = executeAccuContract;

  // 1. Continuous Auto Bot loop ("straight" mode) — NEVER tears down on incoming live ticks
  useEffect(() => {
    if (!autoRunning || entryTiming !== "straight") return;
    const timer = setInterval(() => {
      if (!autoStateRef.current.running) return;
      void executeRef.current?.(true);
    }, 2200);
    return () => clearInterval(timer);
  }, [autoRunning, entryTiming]);

  // 2. Tick-conditioned Auto Bot triggers ("after_breach" / "streak_3")
  useEffect(() => {
    if (!autoRunning || entryTiming === "straight") return;
    const latestTick = ticksHistory[ticksHistory.length - 1];
    if (!latestTick || latestTick.ts <= lastProcessedTickTsRef.current) return;
    lastProcessedTickTsRef.current = latestTick.ts;

    if (entryTiming === "after_breach" && analytics.justBreached) {
      void executeRef.current?.(true);
    } else if (entryTiming === "streak_3" && analytics.currentStreak >= 3) {
      void executeRef.current?.(true);
    }
  }, [autoRunning, entryTiming, ticksHistory, analytics.justBreached, analytics.currentStreak]);

  function handleStartAuto(openConnectModal: () => void) {
    if (!user) {
      openConnectModal();
      return;
    }
    const parsedStake = Number(stakeInput);
    const parsedPerTradeTp = Number(tpPerTradeInput);
    const parsedSessionTp = Number(sessionTpInput);
    const parsedSessionSl = Number(sessionSlInput);
    if (Number.isNaN(parsedStake) || parsedStake < 0.35 || parsedStake > MAX_DERIV_STAKE) {
      setStatusBanner("Base Stake must be between $0.35 and $5,000.");
      return;
    }
    if (Number.isNaN(parsedPerTradeTp) || parsedPerTradeTp < 0.01) {
      setStatusBanner("Take Profit per trade must be at least $0.01.");
      return;
    }
    if (
      Number.isNaN(parsedSessionTp) ||
      parsedSessionTp < 0.5 ||
      Number.isNaN(parsedSessionSl) ||
      parsedSessionSl < 0.5
    ) {
      setStatusBanner("Target Profit and Stop Loss must be at least $0.50.");
      return;
    }
    if (lossAction === "recovery" && accuHasZeroHeadroom) {
      setStatusBanner(
        "Deriv $5,000 limit active: lower Base Stake or switch After a Loss to Fixed before running Recovery."
      );
      return;
    }
    if (isReal && !confirmReal) {
      setStatusBanner("Confirm real-account execution checkbox first.");
      return;
    }
    autoStateRef.current = {
      running: true,
      currentStake: baseStake,
      cumLoss: 0,
      consecLosses: 0,
      sessionPnl: autoStateRef.current.sessionPnl,
      autoRunPnl: 0,
    };
    setNextAutoStake(baseStake);
    setAutoConsecLosses(0);
    const latest = ticksHistory[ticksHistory.length - 1];
    lastProcessedTickTsRef.current = latest?.ts ?? 0;
    setAutoRunning(true);
    pushLog(
      `Auto Growth Engine started (${activeSymbol} · ${Math.round(growthRate * 100)}% · ${entryTiming})`,
      "info"
    );
    if (entryTiming === "straight") {
      void executeAccuContract(true);
    }
  }

  function handleStopAuto() {
    autoStateRef.current.running = false;
    setAutoRunning(false);
    pushLog("Auto Growth Engine stopped manually.", "warn");
  }

  function handleResetSession() {
    handleStopAuto();
    autoStateRef.current.sessionPnl = 0;
    autoStateRef.current.autoRunPnl = 0;
    autoStateRef.current.cumLoss = 0;
    autoStateRef.current.consecLosses = 0;
    autoStateRef.current.currentStake = baseStake;
    setNextAutoStake(baseStake);
    setAutoConsecLosses(0);
    setSessionPnl(0);
    setSessionTrades([]);
    setStatusBanner(null);
    pushLog("Session counters cleared.", "info");
  }

  const winsTotal = sessionTrades.filter((t) => t.won).length;
  const sessionWinRate =
    sessionTrades.length > 0 ? Math.round((winsTotal / sessionTrades.length) * 100) : 0;

  const lineSvgPath = analytics.chartPoints
    .map((p, idx) => `${idx === 0 ? "M" : "L"}${p.x.toFixed(1)},${p.y.toFixed(1)}`)
    .join(" ");
  const areaSvgPath =
    analytics.chartPoints.length >= 2
      ? `${lineSvgPath} L${analytics.chartPoints[analytics.chartPoints.length - 1].x.toFixed(
        1
      )},202 L${analytics.chartPoints[0].x.toFixed(1)},202 Z`
      : "";
  const latestPt = analytics.chartPoints[analytics.chartPoints.length - 1];

  return (
    <WorkspaceShell>
      {({ openConnectModal }) => {
        connectModalRef.current = openConnectModal;
        return (
          <div className="space-y-5">
            {/* Top Brand Header + All-Time & Rotating Luminous Session HUD */}
            <div className="flex flex-col gap-3 2xl:flex-row 2xl:items-center 2xl:justify-between">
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
                    <TrendingUp className="h-5 w-5 text-[var(--ti-accent-primary)]" />
                    <h1 className="text-xl font-extrabold tracking-tight">Growth Engine</h1>
                    <HelpTipButton topic={BOT_HELP_TOPICS.growthEngine} label="How it works" />
                    <span
                      className="rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide"
                      style={{
                        backgroundColor: "var(--ti-accent-glow)",
                        color: "var(--ti-accent-primary)",
                      }}
                    >
                      ACCUMULATOR CORRIDOR
                    </span>
                  </div>
                  <p className="text-xs text-[var(--ti-text-secondary)]">
                    Real-time barrier gate telemetry, breach streak survival analytics, and 1%–5% compounding execution.
                  </p>
                </div>
              </div>

              <SessionPnlHud
                botSlug="growth-engine"
                botTitle="Growth Engine"
                sessionPnl={sessionPnl}
                balance={activeBalance}
                connected={Boolean(user)}
                isAutoRunning={autoRunning}
              />
            </div>

            {/* Market & Tick Speed Toolbar (1s / 2s + Vol 10–100) */}
            <div
              className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-2.5"
              style={{
                backgroundColor: "var(--ti-bg-surface)",
                borderColor: "var(--ti-border-subtle)",
                boxShadow: "var(--ti-shadow-card)",
              }}
            >
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--ti-text-muted)]">
                  Markets
                </span>
                <div
                  className="inline-flex rounded-xl border p-0.5 text-[11px] font-extrabold"
                  style={{
                    borderColor: "var(--ti-border-subtle)",
                    backgroundColor: "var(--ti-bg-elevated)",
                  }}
                >
                  {(
                    [
                      { id: "1s", label: "Vol 1s" },
                      { id: "2s", label: "Vol 2s" },
                      { id: "jump", label: "Jump" },
                    ] as const
                  ).map((sp) => (
                    <button
                      key={sp.id}
                      type="button"
                      disabled={autoRunning}
                      onClick={() => setMarketSeries(sp.id)}
                      className="rounded-lg px-2.5 py-1 transition cursor-pointer disabled:opacity-60"
                      style={
                        marketSeries === sp.id
                          ? { backgroundColor: "#FF5416", color: "#ffffff" }
                          : { color: "var(--ti-text-secondary)" }
                      }
                    >
                      {sp.label}
                    </button>
                  ))}
                </div>

                <div className="h-5 w-px mx-1 hidden sm:block" style={{ backgroundColor: "var(--ti-border-subtle)" }} />

                <div className="flex flex-wrap items-center gap-1.5">
                  {VOL_BASES.map((v) => {
                    const active = volBase === v.id;
                    return (
                      <button
                        key={v.id}
                        type="button"
                        disabled={autoRunning}
                        onClick={() => setVolBase(v.id)}
                        className="rounded-xl border px-3 py-1.5 text-xs font-extrabold transition cursor-pointer disabled:opacity-60"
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
                        {marketSeries === "jump" ? v.jumpLabel : v.volLabel}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 font-mono-num text-[11px] font-bold">
                <span
                  className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1"
                  style={{
                    borderColor: "var(--ti-border-subtle)",
                    backgroundColor: "var(--ti-bg-elevated)",
                    color: wsStatus === "live" ? "var(--ti-profit)" : "var(--ti-warning)",
                  }}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${wsStatus === "live" ? "animate-pulse" : ""}`}
                    style={{
                      backgroundColor:
                        wsStatus === "live" ? "var(--ti-profit)" : "var(--ti-warning)",
                    }}
                  />
                  {wsStatus === "live" ? "Live Stream" : wsStatus}
                </span>
                <span
                  className="rounded-lg border px-2.5 py-1"
                  style={{
                    borderColor: "var(--ti-border-subtle)",
                    backgroundColor: "var(--ti-bg-elevated)",
                  }}
                >
                  Barrier ±{analytics.barrierPct.toFixed(4)}%
                </span>
                <span
                  className="rounded-lg border px-2.5 py-1"
                  style={{
                    borderColor: "var(--ti-border-strong)",
                    backgroundColor: "var(--ti-accent-glow)",
                    color: "var(--ti-accent-primary)",
                  }}
                >
                  Streak {analytics.currentStreak} ticks
                </span>
              </div>
            </div>

            {/* Asymmetric 12-Col Trade Insight Cockpit (Controls LEFT 4 cols | Live Quant Charts RIGHT 8 cols) */}
            <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
              {/* LEFT: Trade Ticket + Session Ledger */}
              <div className="space-y-4 xl:col-span-4">
                <section
                  className="space-y-4 rounded-2xl border p-5"
                  style={{
                    backgroundColor: "var(--ti-bg-surface)",
                    borderColor: "var(--ti-border-subtle)",
                    boxShadow: "var(--ti-shadow-card)",
                  }}
                >
                  {/* Manual vs Auto Bot Switcher */}
                  <div
                    className="grid grid-cols-2 gap-1 rounded-xl border p-1 text-xs font-extrabold"
                    style={{
                      borderColor: "var(--ti-border-subtle)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  >
                    <button
                      type="button"
                      disabled={autoRunning}
                      onClick={() => setExecTab("manual")}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg py-2 transition cursor-pointer disabled:opacity-60"
                      style={
                        execTab === "manual"
                          ? {
                            backgroundColor: "var(--ti-bg-surface)",
                            color: "var(--ti-text-primary)",
                            boxShadow: "var(--ti-shadow-card)",
                          }
                          : { color: "var(--ti-text-secondary)" }
                      }
                    >
                      <Zap className="h-3.5 w-3.5 text-[var(--ti-accent-primary)]" />
                      <span>Manual</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setExecTab("auto")}
                      className="inline-flex items-center justify-center gap-1.5 rounded-lg py-2 transition cursor-pointer"
                      style={
                        execTab === "auto"
                          ? { backgroundColor: "#FF5416", color: "#ffffff" }
                          : { color: "var(--ti-text-secondary)" }
                      }
                    >
                      <Flame className="h-3.5 w-3.5" />
                      <span>Auto Bot</span>
                    </button>
                  </div>

                  {/* Stake Stepper */}
                  <div>
                    <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-[var(--ti-text-secondary)]">
                      Stake
                    </label>
                    <div
                      className="flex items-center rounded-xl border px-2 py-1"
                      style={{
                        borderColor: "var(--ti-border-strong)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      <button
                        type="button"
                        disabled={autoRunning}
                        onClick={() => stepStake(-0.5)}
                        className="rounded-lg p-1.5 text-[var(--ti-text-secondary)] hover:text-[var(--ti-text-primary)] cursor-pointer disabled:opacity-50"
                        aria-label="Decrease stake"
                      >
                        <Minus className="h-4 w-4" />
                      </button>
                      <input
                        type="number"
                        min="0.35"
                        step="0.5"
                        disabled={autoRunning}
                        value={stakeInput}
                        onChange={(e) => setStakeInput(e.target.value)}
                        className="font-mono-num w-full bg-transparent text-center text-sm font-black outline-none disabled:opacity-60"
                      />
                      <span className="pr-1 text-[10px] font-bold text-[var(--ti-text-muted)]">
                        USD
                      </span>
                      <button
                        type="button"
                        disabled={autoRunning}
                        onClick={() => stepStake(0.5)}
                        className="rounded-lg p-1.5 text-[var(--ti-text-secondary)] hover:text-[var(--ti-text-primary)] cursor-pointer disabled:opacity-50"
                        aria-label="Increase stake"
                      >
                        <Plus className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Growth Rate 1%-5% */}
                  <div>
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[var(--ti-text-secondary)]">
                        Growth Rate
                      </label>
                      <HelpTipButton
                        topic={BOT_HELP_TOPICS.growthEngine}
                        ariaLabel="Explain Growth Rate compounding"
                      />
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {GROWTH_RATES.map((rate) => {
                        const active = growthRate === rate;
                        return (
                          <button
                            key={rate}
                            type="button"
                            disabled={autoRunning}
                            onClick={() => setGrowthRate(rate)}
                            className="rounded-xl border py-2 font-mono-num text-xs font-extrabold transition cursor-pointer disabled:opacity-60"
                            style={
                              active
                                ? {
                                  borderColor: "#FF5416",
                                  backgroundColor: "#FF5416",
                                  color: "#ffffff",
                                }
                                : {
                                  borderColor: "var(--ti-border-subtle)",
                                  backgroundColor: "var(--ti-bg-elevated)",
                                  color: "var(--ti-text-secondary)",
                                }
                            }
                          >
                            {Math.round(rate * 100)}%
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Take Profit per trade */}
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold uppercase tracking-wider text-[var(--ti-text-secondary)]">
                        Take Profit <span className="lowercase opacity-75">per trade</span>
                      </span>
                    </div>
                    <div
                      className="flex items-center rounded-xl border px-3 py-1.5"
                      style={{
                        borderColor: "var(--ti-border-strong)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      <input
                        type="number"
                        min="0.01"
                        step="0.05"
                        disabled={autoRunning}
                        value={tpPerTradeInput}
                        onChange={(e) => setTpPerTradeInput(e.target.value)}
                        className="font-mono-num w-full bg-transparent text-sm font-black outline-none disabled:opacity-60"
                      />
                      <span className="text-[10px] font-bold text-[var(--ti-text-muted)]">USD</span>
                    </div>
                    <div className="grid grid-cols-5 gap-1.5">
                      {[0.05, 0.1, 0.25, 0.5, 1].map((ratio) => (
                        <button
                          key={ratio}
                          type="button"
                          disabled={autoRunning}
                          onClick={() => applyTpRatio(ratio)}
                          className="rounded-lg border py-1 font-mono-num text-[10.5px] font-bold transition hover:border-[var(--ti-accent-primary)] cursor-pointer disabled:opacity-60"
                          style={{
                            borderColor: "var(--ti-border-subtle)",
                            backgroundColor: "var(--ti-bg-elevated)",
                            color: "var(--ti-text-secondary)",
                          }}
                        >
                          {Math.round(ratio * 100)}%
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Compounding Readout Strip */}
                  <div
                    className="grid grid-cols-3 divide-x rounded-xl border py-2.5 text-center"
                    style={{
                      borderColor: "var(--ti-border-subtle)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  >
                    <div>
                      <span className="block text-[9.5px] font-bold uppercase text-[var(--ti-text-muted)]">
                        Ticks Needed
                      </span>
                      <span className="font-mono-num mt-0.5 block text-sm font-black">
                        {ticksNeeded}
                      </span>
                    </div>
                    <div style={{ borderColor: "var(--ti-border-subtle)" }}>
                      <span className="block text-[9.5px] font-bold uppercase text-[var(--ti-text-muted)]">
                        Win Chance
                      </span>
                      <span
                        className="font-mono-num mt-0.5 block text-sm font-black"
                        style={{ color: "var(--ti-profit)" }}
                      >
                        {analytics.winChancePct}%
                      </span>
                    </div>
                    <div style={{ borderColor: "var(--ti-border-subtle)" }}>
                      <span className="block text-[9.5px] font-bold uppercase text-[var(--ti-text-muted)]">
                        Payout
                      </span>
                      <span className="font-mono-num mt-0.5 block text-sm font-black">
                        ${targetPayout.toFixed(2)}
                      </span>
                    </div>
                  </div>

                  {/* Auto Bot Risk & Entry Settings */}
                  {execTab === "auto" && (
                    <div className="space-y-3 border-t pt-3 text-xs" style={{ borderColor: "var(--ti-border-subtle)" }}>
                      <div className="grid grid-cols-2 gap-2.5">
                        <div>
                          <label className="mb-1 block text-[10.5px] font-bold text-[var(--ti-text-secondary)]">
                            Target Profit ($)
                          </label>
                          <input
                            type="number"
                            min="0.5"
                            step="0.5"
                            disabled={autoRunning}
                            value={sessionTpInput}
                            onChange={(e) => setSessionTpInput(e.target.value)}
                            className="font-mono-num w-full rounded-xl border px-3 py-1.5 font-bold text-[var(--ti-profit)] outline-none"
                            style={{
                              borderColor: "var(--ti-border-strong)",
                              backgroundColor: "var(--ti-bg-elevated)",
                            }}
                          />
                        </div>
                        <div>
                          <label className="mb-1 block text-[10.5px] font-bold text-[var(--ti-text-secondary)]">
                            Stop Loss ($)
                          </label>
                          <input
                            type="number"
                            min="0.5"
                            step="1"
                            disabled={autoRunning}
                            value={sessionSlInput}
                            onChange={(e) => setSessionSlInput(e.target.value)}
                            className="font-mono-num w-full rounded-xl border px-3 py-1.5 font-bold text-[var(--ti-danger)] outline-none"
                            style={{
                              borderColor: "var(--ti-border-strong)",
                              backgroundColor: "var(--ti-bg-elevated)",
                            }}
                          />
                        </div>
                      </div>

                      <div>
                        <label className="mb-1 block text-[10.5px] font-bold text-[var(--ti-text-secondary)]">
                          Entry Condition
                        </label>
                        <select
                          disabled={autoRunning}
                          value={entryTiming}
                          onChange={(e) => setEntryTiming(e.target.value as EntryTiming)}
                          className="w-full rounded-xl border px-3 py-2 font-semibold outline-none"
                          style={{
                            borderColor: "var(--ti-border-strong)",
                            backgroundColor: "var(--ti-bg-elevated)",
                          }}
                        >
                          <option value="straight">Straight away (Continuous)</option>
                          <option value="after_breach">Right after a barrier breach</option>
                          <option value="streak_3">After 3+ safe ticks in streak</option>
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-[10.5px] font-bold text-[var(--ti-text-secondary)]">
                          After a Loss
                        </label>
                        <select
                          disabled={autoRunning}
                          value={lossAction}
                          onChange={(e) => setLossAction(e.target.value as LossAction)}
                          className="w-full rounded-xl border px-3 py-2 font-semibold outline-none"
                          style={{
                            borderColor: "var(--ti-border-strong)",
                            backgroundColor: "var(--ti-bg-elevated)",
                          }}
                        >
                          <option value="recovery">Recovery: Raise stake on loss</option>
                          <option value="fixed">Fixed: Keep same stake</option>
                        </select>
                      </div>

                      {lossAction === "recovery" && (
                        <div
                              className="space-y-2.5 rounded-xl border p-3"
                              style={{
                                borderColor: isUnderCovered
                                  ? "var(--ti-warning)"
                                  : "var(--ti-border-subtle)",
                                backgroundColor: "var(--ti-bg-elevated)",
                              }}
                            >
                              <div className="flex items-center justify-between gap-2">
                                <span className="inline-flex items-center gap-1 text-[10.5px] font-bold text-[var(--ti-text-secondary)]">
                                  <Sparkles className="h-3 w-3 text-[var(--ti-accent-primary)]" />
                                  <span>
                                    Suggested for +{Math.round(exactProfitFactor * 1000) / 10}%:{" "}
                                    <strong className="font-mono-num text-[var(--ti-profit)]">
                                      ×{recommendedMult.toFixed(2)}
                                    </strong>
                                  </span>
                                </span>
                                {!autoMatchMult && (
                                  <button
                                    type="button"
                                    disabled={autoRunning}
                                    onClick={() => {
                                      setAutoMatchMult(true);
                                      setMultInput(recommendedMult.toFixed(2));
                                      setWarnDismissed(false);
                                    }}
                                    className="rounded-md border px-2 py-0.5 font-mono-num text-[10px] font-extrabold text-[var(--ti-accent-primary)] hover:brightness-110 cursor-pointer disabled:opacity-50"
                                    style={{
                                      borderColor: "var(--ti-accent-primary)",
                                      backgroundColor: "var(--ti-accent-glow)",
                                    }}
                                  >
                                    Auto-Match ×{recommendedMult.toFixed(2)}
                                  </button>
                                )}
                              </div>

                              <div className="grid grid-cols-2 gap-2.5">
                                <div>
                                  <label className="mb-1 block text-[10.5px] font-semibold text-[var(--ti-text-secondary)]">
                                    Raise Stake By (×)
                                  </label>
                                  <input
                                    type="number"
                                    step="0.1"
                                    min="1.0"
                                    max="50"
                                    disabled={autoRunning}
                                    value={multInput}
                                    onChange={(e) => {
                                      setAutoMatchMult(false);
                                      setWarnDismissed(false);
                                      setMultInput(e.target.value);
                                    }}
                                    className="font-mono-num w-full rounded-xl border px-3 py-1.5 font-bold outline-none focus:border-[#FF5416] disabled:opacity-60"
                                    style={{
                                      borderColor: isUnderCovered
                                        ? "var(--ti-warning)"
                                        : "var(--ti-border-strong)",
                                      backgroundColor: "var(--ti-bg-surface)",
                                    }}
                                  />
                                </div>
                                <div>
                                  <div className="mb-1 flex items-center justify-between gap-1">
                                    <label className="text-[10.5px] font-semibold text-[var(--ti-text-secondary)]">
                                      Max Steps
                                    </label>
                                    <button
                                      type="button"
                                      disabled={autoRunning || accuHasZeroHeadroom}
                                      onClick={() => setMaxConsecLosses(accuDynamicMax)}
                                      title={`Hard limit under Deriv $${MAX_DERIV_STAKE.toLocaleString()} max stake from $${baseStake.toFixed(2)}`}
                                      className="font-mono-num text-[9.5px] font-extrabold text-[var(--ti-accent-primary)] hover:underline cursor-pointer disabled:opacity-50"
                                    >
                                      $5k Max: {accuFeasibility.maxFeasibleSteps}st
                                    </button>
                                  </div>
                                  <input
                                    type="number"
                                    min="1"
                                    max={accuDynamicMax}
                                    disabled={autoRunning || accuHasZeroHeadroom}
                                    value={maxConsecLosses}
                                    onChange={(e) => {
                                      const val = Math.max(
                                        1,
                                        Math.min(accuDynamicMax, Math.round(Number(e.target.value) || 1))
                                      );
                                      setMaxConsecLosses(val);
                                    }}
                                    className="font-mono-num w-full rounded-xl border px-3 py-1.5 font-bold outline-none focus:border-[#FF5416] disabled:opacity-60"
                                    style={{
                                      borderColor:
                                        accuHasZeroHeadroom || safeMaxSteps > 10
                                          ? "var(--ti-warning)"
                                          : "var(--ti-border-strong)",
                                      backgroundColor: "var(--ti-bg-surface)",
                                    }}
                                  />
                                </div>
                              </div>

                              {!accuHasZeroHeadroom && (
                                <div className="space-y-1">
                                  <div className="font-mono-num text-[10.5px] text-[var(--ti-text-muted)]">
                                    Loss 1 stake:{" "}
                                    <strong className="text-[var(--ti-text-primary)]">
                                      ${step1CustomStake.toFixed(2)}
                                    </strong>{" "}
                                    &rarr;{" "}
                                    <strong
                                      style={{
                                        color: isUnderCovered ? "var(--ti-warning)" : "var(--ti-profit)",
                                      }}
                                    >
                                      +${step1CustomProfit.toFixed(2)}
                                    </strong>{" "}
                                    &middot; {safeMaxSteps}-step risk:{" "}
                                    <strong className="text-[var(--ti-text-primary)]">
                                      ${accuLadder.totalExposure.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                                    </strong>
                                  </div>
                                  <div className="font-mono-num text-[10px] font-bold text-[#FF5416]">
                                    Ladder ({useExactCumulative ? "Cumulative Cover" : "Custom ×"}): Base $
                                    {baseStake.toFixed(2)} &rarr;{" "}
                                    {accuLadder.stakes
                                      .slice(0, 3)
                                      .map((s, idx) => `L${idx + 1}: $${s.toFixed(2)}`)
                                      .join(" → ")}
                                    {accuLadder.stakes.length > 4
                                      ? ` → ... → L${accuLadder.stakes.length}: $${accuLadder.finalStepStake.toLocaleString(undefined, { maximumFractionDigits: 2 })}`
                                      : accuLadder.stakes.length === 4
                                        ? ` → L4: $${accuLadder.stakes[3].toFixed(2)}`
                                        : ""}
                                  </div>
                                </div>
                              )}

                              {accuHasZeroHeadroom && (
                                <div
                                  role="alert"
                                  className="flex items-start gap-2 rounded-xl border p-2.5 text-[11px]"
                                  style={{
                                    borderColor: "var(--ti-danger)",
                                    backgroundColor: "var(--ti-danger-soft)",
                                    color: "var(--ti-danger)",
                                  }}
                                >
                                  <Lock className="h-4 w-4 shrink-0 mt-0.5" />
                                  <div className="leading-snug">
                                    <strong>Deriv $5,000 Limit Active:</strong> From Base ${baseStake.toFixed(2)}, even Step 1 needs{" "}
                                    <span className="font-mono-num font-bold">
                                      ${(accuFeasibility.firstExceedingStake ?? 5000).toLocaleString()}
                                    </span>{" "}
                                    (&gt; $5,000). Lower Base Stake to enable recovery steps.
                                  </div>
                                </div>
                              )}

                              {!accuHasZeroHeadroom &&
                                safeMaxSteps >= accuDynamicMax &&
                                accuFeasibility.firstExceedingStake !== null && (
                                  <div
                                    className="flex items-start gap-2 rounded-xl border px-2.5 py-2 text-[10.5px]"
                                    style={{
                                      borderColor: "var(--ti-border-subtle)",
                                      backgroundColor: "var(--ti-bg-surface)",
                                      color: "var(--ti-text-secondary)",
                                    }}
                                  >
                                    <Lock className="h-3.5 w-3.5 shrink-0 mt-0.5 text-[var(--ti-accent-primary)]" />
                                    <div className="leading-snug">
                                      <strong>Max {accuDynamicMax} Steps Reached:</strong> Hard-capped at Deriv&apos;s $5,000 limit (Step {accuDynamicMax + 1} needs{" "}
                                      <span className="font-mono-num font-bold text-[var(--ti-text-primary)]">
                                        ${accuFeasibility.firstExceedingStake.toLocaleString()}
                                      </span>
                                      ).
                                    </div>
                                  </div>
                                )}

                              {/* High Depth Alert (> 10 Steps) */}
                              {safeMaxSteps > 10 && (
                                <div
                                  role="alert"
                                  className="flex items-start gap-2 rounded-xl border p-2.5 text-[11px]"
                                  style={{
                                    borderColor: "var(--ti-warning)",
                                    backgroundColor: "var(--ti-warning-soft)",
                                    color: "var(--ti-warning)",
                                  }}
                                >
                                  <ShieldAlert className="h-4 w-4 shrink-0 mt-0.5" />
                                  <div className="leading-snug">
                                    <strong>High Depth Alert (&gt;10 Steps):</strong> {safeMaxSteps}{" "}
                                    recovery steps exposes up to{" "}
                                    <span className="font-mono-num font-bold">
                                      ${accuLadder.totalExposure.toLocaleString(undefined, { maximumFractionDigits: 2 })}
                                    </span>{" "}
                                    total balance. Verify your Stop-Loss.
                                  </div>
                                </div>
                              )}

                                {/* Lightweight Warning Pop-up when Multiplier < Exact Coverage */}
                                {isUnderCovered && !warnDismissed && (
                                  <div
                                    role="alert"
                                    className="rounded-xl border p-2.5 text-[11px] space-y-2 shadow-sm"
                                    style={{
                                      borderColor: "var(--ti-warning)",
                                      backgroundColor: "var(--ti-warning-soft)",
                                      color: "var(--ti-warning)",
                                    }}
                                  >
                            <div className="flex items-start gap-2">
                              <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                              <div className="leading-snug">
                                <strong>Loss Not Fully Covered:</strong> At{" "}
                                <span className="font-mono-num font-bold">
                                  ×{activeRecoveryMult.toFixed(2)}
                                </span>
                                , winning{" "}
                                <span className="font-mono-num font-bold">
                                  +${step1CustomProfit.toFixed(2)}
                                </span>{" "}
                                leaves{" "}
                                <span className="font-mono-num font-bold">
                                  -${step1Shortfall.toFixed(2)}
                                </span>{" "}
                                uncovered. Need{" "}
                                <span className="font-mono-num font-bold">
                                  ×{recommendedMult.toFixed(2)}
                                </span>{" "}
                                for 1-win recovery.
                              </div>
                            </div>
                            <div className="flex items-center justify-end gap-2">
                              <button
                                type="button"
                                onClick={() => setWarnDismissed(true)}
                                className="rounded-lg border px-2 py-1 text-[10px] font-bold opacity-85 hover:opacity-100 cursor-pointer"
                                style={{ borderColor: "var(--ti-warning)" }}
                              >
                                Keep ×{activeRecoveryMult} anyway
                              </button>
                              <button
                                type="button"
                                disabled={autoRunning}
                                onClick={() => {
                                  setAutoMatchMult(true);
                                  setMultInput(recommendedMult.toFixed(2));
                                  setWarnDismissed(false);
                                }}
                                className="rounded-lg bg-[#FF5416] px-2.5 py-1 text-[10px] font-extrabold text-white cursor-pointer disabled:opacity-50"
                              >
                                Use Exact ×{recommendedMult.toFixed(2)}
                              </button>
                            </div>
                          </div>
                          )}
                        </div>
                      )}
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
                        Confirm real-money execution on{" "}
                        <strong>{user?.active_account?.login_id}</strong>
                      </span>
                    </label>
                  )}

                  {/* Primary Execution Action */}
                  {execTab === "manual" ? (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => void executeAccuContract(false)}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6B35] via-[#FF5416] to-[#DC2626] py-3 text-sm font-extrabold text-white shadow-[0_10px_26px_-6px_rgba(255,84,22,0.55)] transition hover:brightness-110 disabled:opacity-50 cursor-pointer"
                    >
                      {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
                      <span>
                        {user
                          ? `Buy Accumulator ($${baseStake.toFixed(2)})`
                          : "Connect Deriv to Trade"}
                      </span>
                    </button>
                  ) : autoRunning ? (
                    <div className="space-y-2">
                      <button
                        type="button"
                        onClick={handleStopAuto}
                        className="flex w-full items-center justify-center gap-2 rounded-xl border py-3 text-sm font-extrabold cursor-pointer"
                        style={{
                          borderColor: "var(--ti-danger)",
                          backgroundColor: "var(--ti-danger-soft)",
                          color: "var(--ti-danger)",
                        }}
                      >
                        <Square className="h-4 w-4 fill-current" />
                        <span>Stop Auto Accumulator</span>
                      </button>
                      <div
                        className="flex items-center justify-between rounded-lg border px-3 py-1.5 font-mono-num text-[10.5px] font-bold"
                        style={{
                          borderColor: "var(--ti-border-subtle)",
                          backgroundColor: "var(--ti-bg-elevated)",
                        }}
                      >
                        <span className="text-[var(--ti-profit)]">
                          ● Next Stake: ${nextAutoStake.toFixed(2)}
                        </span>
                        <span className="text-[var(--ti-text-secondary)]">
                          Loss Streak: {autoConsecLosses}/{maxConsecLosses}
                        </span>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => handleStartAuto(openConnectModal)}
                      className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6B35] via-[#FF5416] to-[#DC2626] py-3 text-sm font-extrabold text-white shadow-[0_10px_26px_-6px_rgba(255,84,22,0.55)] transition hover:brightness-110 cursor-pointer"
                    >
                      <Flame className="h-4 w-4" />
                      <span>
                        {user ? "Launch Auto Growth Engine" : "Connect Deriv to Run Bot"}
                      </span>
                    </button>
                  )}

                  {statusBanner && (
                    <div
                      className="rounded-xl border px-3 py-2 font-mono-num text-xs font-semibold"
                      style={{
                        borderColor: "var(--ti-border-strong)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      {statusBanner}
                    </div>
                  )}
                </section>

                {/* Session Mini-Ledger Card */}
                <section
                  className="space-y-3 rounded-2xl border p-4"
                  style={{
                    backgroundColor: "var(--ti-bg-surface)",
                    borderColor: "var(--ti-border-subtle)",
                    boxShadow: "var(--ti-shadow-card)",
                  }}
                >
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-extrabold uppercase tracking-wider text-[var(--ti-text-secondary)]">
                      Session Ledger
                    </span>
                    <button
                      type="button"
                      onClick={handleResetSession}
                      className="inline-flex items-center gap-1 text-[11px] font-bold text-[var(--ti-accent-primary)] hover:underline cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Reset</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-3 gap-2">
                    <div
                      className="rounded-xl border px-2.5 py-2"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      <span className="block text-[9.5px] font-bold uppercase text-[var(--ti-text-muted)]">
                        Trades
                      </span>
                      <span className="font-mono-num text-sm font-black">
                        {sessionTrades.length}
                      </span>
                    </div>
                    <div
                      className="rounded-xl border px-2.5 py-2"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      <span className="block text-[9.5px] font-bold uppercase text-[var(--ti-text-muted)]">
                        Win Rate
                      </span>
                      <span
                        className="font-mono-num text-sm font-black"
                        style={{ color: "var(--ti-profit)" }}
                      >
                        {sessionTrades.length > 0 ? `${sessionWinRate}%` : "—"}
                      </span>
                    </div>
                    <div
                      className="rounded-xl border px-2.5 py-2"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      <span className="block text-[9.5px] font-bold uppercase text-[var(--ti-text-muted)]">
                        Net P/L
                      </span>
                      <span
                        className="font-mono-num text-sm font-black"
                        style={{
                          color:
                            sessionPnl > 0
                              ? "var(--ti-profit)"
                              : sessionPnl < 0
                                ? "var(--ti-danger)"
                                : "var(--ti-text-primary)",
                        }}
                      >
                        {sessionPnl >= 0 ? "+" : "-"}${Math.abs(sessionPnl).toFixed(2)}
                      </span>
                    </div>
                  </div>

                  {/* Trades / Activity Switch */}
                  <div
                    className="grid grid-cols-2 gap-1 rounded-xl border p-0.5 text-[11px] font-bold"
                    style={{
                      borderColor: "var(--ti-border-subtle)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  >
                    <button
                      type="button"
                      onClick={() => setLedgerTab("trades")}
                      className="rounded-lg py-1 transition cursor-pointer"
                      style={
                        ledgerTab === "trades"
                          ? {
                            backgroundColor: "var(--ti-bg-surface)",
                            color: "var(--ti-text-primary)",
                            boxShadow: "var(--ti-shadow-card)",
                          }
                          : { color: "var(--ti-text-secondary)" }
                      }
                    >
                      Trades
                    </button>
                    <button
                      type="button"
                      onClick={() => setLedgerTab("activity")}
                      className="rounded-lg py-1 transition cursor-pointer"
                      style={
                        ledgerTab === "activity"
                          ? {
                            backgroundColor: "var(--ti-bg-surface)",
                            color: "var(--ti-accent-primary)",
                            boxShadow: "var(--ti-shadow-card)",
                          }
                          : { color: "var(--ti-text-secondary)" }
                      }
                    >
                      Activity
                    </button>
                  </div>

                  {ledgerTab === "trades" ? (
                    sessionTrades.length === 0 ? (
                      <p className="py-4 text-center text-xs text-[var(--ti-text-muted)]">
                        No trades yet this session.
                      </p>
                    ) : (
                      <div className="max-h-44 space-y-1.5 overflow-y-auto font-mono-num text-[11px]">
                        {sessionTrades.map((t) => (
                          <div
                            key={t.id}
                            className="flex items-center justify-between rounded-lg border px-2.5 py-1.5"
                            style={{
                              borderColor: "var(--ti-border-subtle)",
                              backgroundColor: "var(--ti-bg-elevated)",
                            }}
                          >
                            <span className="text-[var(--ti-text-muted)]">{t.time}</span>
                            <span className="font-sans font-bold">{t.market}</span>
                            <span>${t.stake.toFixed(2)}</span>
                            <span>{t.ticks}T</span>
                            <span
                              className="font-extrabold"
                              style={{ color: t.won ? "var(--ti-profit)" : "var(--ti-danger)" }}
                            >
                              {t.profit >= 0 ? "+" : "-"}${Math.abs(t.profit).toFixed(2)}
                            </span>
                          </div>
                        ))}
                      </div>
                    )
                  ) : (
                    <div
                      className="max-h-44 space-y-1 overflow-y-auto rounded-xl p-2.5 font-mono-num text-[11px]"
                      style={{ backgroundColor: "var(--ti-console-body)" }}
                    >
                      {activityLogs.map((a) => (
                        <div
                          key={a.id}
                          style={{
                            color:
                              a.tone === "win"
                                ? "var(--ti-profit)"
                                : a.tone === "loss"
                                  ? "var(--ti-danger)"
                                  : a.tone === "warn"
                                    ? "var(--ti-warning)"
                                    : "var(--ti-console-text)",
                          }}
                        >
                          <span className="opacity-60">[{a.time}] </span>
                          <span>{a.text}</span>
                        </div>
                      ))}
                    </div>
                  )}
                </section>
              </div>

              {/* RIGHT: Live Barrier Corridor SVG Chart + Streak Consistency Analyzer */}
              <div className="space-y-4 xl:col-span-8">
                {/* Chart 1: Live Spot Corridor & Barrier Gate */}
                <section
                  className="rounded-2xl border p-5 space-y-4"
                  style={{
                    backgroundColor: "var(--ti-bg-surface)",
                    borderColor: "var(--ti-border-subtle)",
                    boxShadow: "var(--ti-shadow-card)",
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-[var(--ti-text-muted)]">
                        {activeSymbol} &bull; Real-Time Spot Corridor
                      </span>
                      <div className="mt-0.5 flex items-baseline gap-2.5">
                        <span className="font-mono-num text-3xl font-black tracking-tight">
                          {spot !== null ? spot.toFixed(pipSize) : "--.--"}
                        </span>
                        <span
                          className="rounded-md px-2 py-0.5 font-mono-num text-xs font-extrabold"
                          style={{
                            backgroundColor:
                              analytics.spotDelta >= 0
                                ? "var(--ti-profit-soft)"
                                : "var(--ti-danger-soft)",
                            color:
                              analytics.spotDelta >= 0 ? "var(--ti-profit)" : "var(--ti-danger)",
                          }}
                        >
                          {analytics.spotDelta >= 0 ? "▲" : "▼"}{" "}
                          {Math.abs(analytics.spotDelta).toFixed(pipSize)}
                        </span>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2 text-[11px] font-bold text-[var(--ti-text-muted)]">
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-sm border border-[#FF5416]/50 bg-[#FF5416]/15" />
                        Barrier Gate / Tick
                      </span>
                      <span className="inline-flex items-center gap-1.5">
                        <span className="h-2.5 w-2.5 rounded-full bg-[#EF4444]" />
                        Breach
                      </span>
                    </div>
                  </div>

                  {/* Barrier Gate Line SVG */}
                  <div
                    className="overflow-hidden rounded-xl border p-2"
                    style={{
                      borderColor: "var(--ti-border-subtle)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  >
                    {analytics.chartPoints.length < 2 ? (
                      <div className="flex h-52 items-center justify-center text-xs text-[var(--ti-text-muted)]">
                        Syncing live tick history for {activeSymbol}...
                      </div>
                    ) : (
                      <svg viewBox="0 0 720 220" className="h-56 w-full overflow-visible">
                        <defs>
                          <linearGradient id="ti-accu-fill" x1="0" y1="0" x2="0" y2="1">
                            <stop offset="0%" stopColor="#FF5416" stopOpacity="0.22" />
                            <stop offset="100%" stopColor="#FF5416" stopOpacity="0.01" />
                          </linearGradient>
                        </defs>

                        {/* Horizontal Price Grid */}
                        {[0.2, 0.5, 0.8].map((frac) => {
                          const yPos = 18 + frac * 184;
                          const val =
                            analytics.svgSpotTop -
                            frac * (analytics.svgSpotTop - analytics.svgSpotBottom);
                          return (
                            <g key={frac}>
                              <line
                                x1="16"
                                y1={yPos}
                                x2="670"
                                y2={yPos}
                                stroke="currentColor"
                                strokeOpacity="0.08"
                                strokeDasharray="3 4"
                              />
                              <text
                                x="676"
                                y={yPos + 3}
                                fontSize="9.5"
                                fill="currentColor"
                                opacity="0.5"
                                className="font-mono-num"
                              >
                                {val.toFixed(pipSize)}
                              </text>
                            </g>
                          );
                        })}

                        {/* Per-Tick Barrier Gate Vertical Ranges */}
                        {analytics.chartPoints.map((pt, idx) => (
                          <g key={idx}>
                            <line
                              x1={pt.x}
                              y1={pt.upperY}
                              x2={pt.x}
                              y2={pt.lowerY}
                              stroke={pt.breached ? "#EF4444" : "#38BDF8"}
                              strokeOpacity={pt.breached ? 0.85 : 0.35}
                              strokeWidth={pt.breached ? 1.8 : 1.1}
                            />
                            <line
                              x1={pt.x - 3}
                              y1={pt.upperY}
                              x2={pt.x + 3}
                              y2={pt.upperY}
                              stroke={pt.breached ? "#EF4444" : "#38BDF8"}
                              strokeOpacity={pt.breached ? 0.85 : 0.35}
                              strokeWidth="1"
                            />
                            <line
                              x1={pt.x - 3}
                              y1={pt.lowerY}
                              x2={pt.x + 3}
                              y2={pt.lowerY}
                              stroke={pt.breached ? "#EF4444" : "#38BDF8"}
                              strokeOpacity={pt.breached ? 0.85 : 0.35}
                              strokeWidth="1"
                            />
                          </g>
                        ))}

                        {/* Area & Spot Curve */}
                        {areaSvgPath && <path d={areaSvgPath} fill="url(#ti-accu-fill)" />}
                        <path
                          d={lineSvgPath}
                          fill="none"
                          stroke="#FF5416"
                          strokeWidth="2.2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />

                        {/* Breach Dots */}
                        {analytics.chartPoints.map(
                          (pt, idx) =>
                            pt.breached && (
                              <circle
                                key={`b-${idx}`}
                                cx={pt.x}
                                cy={pt.y}
                                r="3.6"
                                fill="#EF4444"
                                stroke="#ffffff"
                                strokeWidth="1"
                              />
                            )
                        )}

                        {/* Projected Next-Tick Safe Corridor Zone */}
                        {latestPt && (
                          <g>
                            <rect
                              x={latestPt.x}
                              y={Math.min(analytics.upperNextY, analytics.lowerNextY)}
                              width="38"
                              height={Math.max(
                                8,
                                Math.abs(analytics.lowerNextY - analytics.upperNextY)
                              )}
                              rx="4"
                              fill="#FF5416"
                              fillOpacity="0.12"
                              stroke="#FF5416"
                              strokeDasharray="3 3"
                              strokeWidth="1.3"
                            />
                            <circle
                              cx={latestPt.x}
                              cy={latestPt.y}
                              r="4.5"
                              fill="#FF5416"
                              stroke="#ffffff"
                              strokeWidth="1.5"
                            />
                          </g>
                        )}
                      </svg>
                    )}
                  </div>

                  {/* Tick Move Stress vs Barrier Meter */}
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-bold text-[var(--ti-text-secondary)]">
                        Tick Stress vs Barrier:{" "}
                        <span
                          className="font-mono-num font-black"
                          style={{
                            color: analytics.justBreached
                              ? "var(--ti-danger)"
                              : "var(--ti-accent-primary)",
                          }}
                        >
                          {analytics.lastMoveRatioPct}% of barrier
                        </span>
                      </span>
                      <span className="font-mono-num text-[10px] font-bold text-[var(--ti-text-muted)]">
                        100% = Breach Line
                      </span>
                    </div>
                    <div className="relative flex h-11 items-end gap-1 rounded-xl border p-2" style={{ borderColor: "var(--ti-border-subtle)", backgroundColor: "var(--ti-bg-elevated)" }}>
                      <div
                        className="pointer-events-none absolute inset-x-2 border-t border-dashed"
                        style={{ top: "36%", borderColor: "var(--ti-danger)" }}
                      />
                      {analytics.moveBars.map((bar, idx) => (
                        <div
                          key={idx}
                          className="flex-1 rounded-t-sm transition-all"
                          style={{
                            height: `${Math.max(12, Math.min(100, Math.round(bar.ratioPct * 0.65)))}%`,
                            backgroundColor: bar.breached
                              ? "#EF4444"
                              : bar.ratioPct >= 70
                                ? "#F59E0B"
                                : "#38BDF8",
                          }}
                        />
                      ))}
                    </div>
                  </div>
                </section>

                {/* Chart 2: Streaks Between Breaches & Survival Stats */}
                <section
                  className="rounded-2xl border p-5 space-y-4"
                  style={{
                    backgroundColor: "var(--ti-bg-surface)",
                    borderColor: "var(--ti-border-subtle)",
                    boxShadow: "var(--ti-shadow-card)",
                  }}
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <Activity className="h-4 w-4 text-[var(--ti-accent-primary)]" />
                      <h2 className="text-sm font-extrabold">Streaks Between Breaches</h2>
                    </div>
                    <span className="font-mono-num text-[11px] font-semibold text-[var(--ti-text-muted)]">
                      TP needs {ticksNeeded} ticks &bull; {Math.round(growthRate * 100)}% &bull;{" "}
                      {activeSymbol}
                    </span>
                  </div>

                  {/* Streaks Histogram */}
                  <div
                    className="relative flex h-28 items-end gap-1 rounded-xl border px-3 pb-2 pt-4"
                    style={{
                      borderColor: "var(--ti-border-subtle)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  >
                    {analytics.streakBars.length === 0 ? (
                      <div className="flex h-full w-full items-center justify-center text-xs text-[var(--ti-text-muted)]">
                        Accumulating streak runs...
                      </div>
                    ) : (
                      analytics.streakBars.map((sb, idx) => {
                        const maxStreak = Math.max(
                          ticksNeeded * 2,
                          ...analytics.streakBars.map((x) => x.len)
                        );
                        const hPct = Math.max(10, Math.round((sb.len / maxStreak) * 100));
                        return (
                          <div
                            key={idx}
                            title={`${sb.len} safe ticks (${sb.enough ? "Hit TP" : "Early breach"})`}
                            className="flex-1 rounded-t-sm transition-all"
                            style={{
                              height: `${hPct}%`,
                              backgroundColor: sb.enough ? "#22C55E" : "#EF4444",
                            }}
                          />
                        );
                      })
                    )}
                  </div>

                  {/* 4 Streak Readiness KPIs */}
                  <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                    <div
                      className="rounded-xl border px-3 py-2.5"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      <span className="block text-[10px] font-bold uppercase text-[var(--ti-text-muted)]">
                        Current Streak
                      </span>
                      <span className="font-mono-num mt-0.5 block text-lg font-black">
                        {analytics.currentStreak}
                      </span>
                    </div>

                    <div
                      className="rounded-xl border px-3 py-2.5"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      <span className="block text-[10px] font-bold uppercase text-[var(--ti-text-muted)]">
                        Median Streak
                      </span>
                      <span className="font-mono-num mt-0.5 block text-lg font-black">
                        {analytics.medianStreak}
                      </span>
                    </div>

                    <div
                      className="rounded-xl border px-3 py-2.5"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      <span className="block text-[10px] font-bold uppercase text-[var(--ti-text-muted)]">
                        Hold / Tick
                      </span>
                      <span
                        className="font-mono-num mt-0.5 block text-lg font-black"
                        style={{ color: "var(--ti-profit)" }}
                      >
                        {analytics.holdPerTickPct.toFixed(2)}%
                      </span>
                    </div>

                    <div
                      className="rounded-xl border px-3 py-2.5"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      <span className="block text-[10px] font-bold uppercase text-[var(--ti-text-muted)]">
                        Enough for TP
                      </span>
                      <span className="font-mono-num mt-0.5 block text-lg font-black">
                        {analytics.longEnoughCount} of {analytics.totalStreaks}
                      </span>
                    </div>
                  </div>
                </section>
              </div>
            </div>

            <TradeJournalPanel botSlug="growth-engine" botTitle="Growth Engine" />
          </div>
        );
      }}
    </WorkspaceShell>
  );
}
