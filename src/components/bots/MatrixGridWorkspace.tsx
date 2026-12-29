"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Bot,
  CheckSquare,
  Clock,
  Crosshair,
  Flame,
  Grid3X3,
  History,
  Info,
  Loader2,
  Lock,
  Minus,
  Plus,
  RefreshCw,
  Snowflake,
  TrendingDown,
  TrendingUp,
  Zap,
} from "lucide-react";
import { executeBatchTrades, type ContractKind } from "@/services/botApi";
import { publicMarketSocket } from "@/services/publicMarketSocket";
import { useAuthStore } from "@/stores/authStore";
import { useBotStore } from "@/stores/botStore";
import { useConsoleStore } from "@/stores/consoleStore";
import { SUPPORTED_MARKETS, useTickStore } from "@/stores/tickStore";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import {
  BotAutoRunnerPanel,
  type BotContractOption,
  type DurationUnit,
} from "@/components/trading/BotAutoRunnerPanel";
import { TradeJournalPanel } from "@/components/trading/TradeJournalPanel";

type SampleWindow = 25 | 50 | 100 | 500 | 1000;
type ExecTab = "auto" | "basket";
type ManualContractKind =
  | "DIGITDIFF"
  | "DIGITMATCH"
  | "DIGITOVER"
  | "DIGITUNDER"
  | "CALL"
  | "PUT";

const SAMPLE_WINDOWS: SampleWindow[] = [25, 50, 100, 500, 1000];
const DIGITS = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9] as const;
const ACTIVE_BOT_STATUSES = new Set(["running", "analyzing", "open_trade", "paused"]);

const MATRIX_AUTO_CONTRACT_OPTIONS: BotContractOption[] = [
  { value: "DIGITDIFF", label: "Digit Differs" },
  { value: "DIGITMATCH", label: "Digit Matches" },
  { value: "DIGITOVER", label: "Digit Over" },
  { value: "DIGITUNDER", label: "Digit Under" },
  { value: "DIGITEVEN", label: "Digit Even" },
  { value: "DIGITODD", label: "Digit Odd" },
  { value: "CALL", label: "Rise (CALL)" },
  { value: "PUT", label: "Fall (PUT)" },
];

const MANUAL_CONTRACT_OPTIONS: Array<{
  value: ManualContractKind;
  label: string;
  payoutLabel: string;
  payoutFactor: number;
  recoveryFactor: number;
  needsBarrier: boolean;
  describe: (digit: number) => string;
}> = [
    {
      value: "DIGITDIFF",
      label: "Digit Differs",
      payoutLabel: "+9.6%",
      payoutFactor: 0.096,
      recoveryFactor: 11.2,
      needsBarrier: true,
      describe: (d) =>
        `Differs ${d} wins if the next tick's last digit is anything except ${d} (~90% win chance).`,
    },
    {
      value: "DIGITMATCH",
      label: "Digit Matches",
      payoutLabel: "+800%",
      payoutFactor: 8.0,
      recoveryFactor: 1.2,
      needsBarrier: true,
      describe: (d) =>
        `Matches ${d} wins only if the next tick ends with digit ${d} (~8x payout on hit).`,
    },
    {
      value: "DIGITOVER",
      label: "Digit Over",
      payoutLabel: "+95%",
      payoutFactor: 0.95,
      recoveryFactor: 2.1,
      needsBarrier: true,
      describe: (d) =>
        `Over ${d} wins when the next tick's last digit is strictly greater than ${d}.`,
    },
    {
      value: "DIGITUNDER",
      label: "Digit Under",
      payoutLabel: "+95%",
      payoutFactor: 0.95,
      recoveryFactor: 2.1,
      needsBarrier: true,
      describe: (d) =>
        `Under ${d} wins when the next tick's last digit is strictly less than ${d}.`,
    },
    {
      value: "CALL",
      label: "Rise (CALL)",
      payoutLabel: "+95%",
      payoutFactor: 0.95,
      recoveryFactor: 2.1,
      needsBarrier: false,
      describe: () =>
        `Rise wins when the exit spot at expiry is strictly higher than your entry spot.`,
    },
    {
      value: "PUT",
      label: "Fall (PUT)",
      payoutLabel: "+95%",
      payoutFactor: 0.95,
      recoveryFactor: 2.1,
      needsBarrier: false,
      describe: () =>
        `Fall wins when the exit spot at expiry is strictly lower than your entry spot.`,
    },
  ];

interface BasketHistoryRow {
  id: number;
  time: string;
  contractLabel: string;
  wins: number;
  total: number;
  staked: number;
  netProfit: number;
}

const MANUAL_DURATION_PRESETS: Record<
  DurationUnit,
  { label: string; shortLabel: string; min: number; max: number; values: number[] }
> = {
  t: { label: "Ticks", shortLabel: "t", min: 1, max: 10, values: [1, 2, 3, 5, 10] },
  s: { label: "Seconds", shortLabel: "s", min: 15, max: 300, values: [15, 30, 60, 120] },
  m: { label: "Minutes", shortLabel: "m", min: 1, max: 60, values: [1, 2, 5, 15] },
};

interface DigitMatrixStats {
  total: number;
  counts: number[];
  pcts: number[];
  gaps: Array<number | null>;
  hotDigit: number | null;
  coldDigit: number | null;
  longestGapDigit: number | null;
  latestDigit: number | null;
  repeatStreak: number;
  parityStreak: number;
  parityLabel: string;
  streakLabel: string;
  maxPct: number;
}

function computeDigitMatrixStats(sample: number[]): DigitMatrixStats {
  const total = sample.length;
  const counts = Array<number>(10).fill(0);

  if (total === 0) {
    return {
      total: 0,
      counts,
      pcts: Array<number>(10).fill(10),
      gaps: Array<number | null>(10).fill(null),
      hotDigit: null,
      coldDigit: null,
      longestGapDigit: null,
      latestDigit: null,
      repeatStreak: 0,
      parityStreak: 0,
      parityLabel: "—",
      streakLabel: "Waiting for ticks",
      maxPct: 10,
    };
  }

  for (const d of sample) {
    if (d >= 0 && d <= 9) {
      counts[d] += 1;
    }
  }

  const pcts = counts.map((c) => (c / total) * 100);
  const maxPct = Math.max(10, ...pcts);

  const gaps: Array<number | null> = Array<number | null>(10).fill(null);
  for (let d = 0; d <= 9; d++) {
    let foundIdx = -1;
    for (let i = total - 1; i >= 0; i--) {
      if (sample[i] === d) {
        foundIdx = i;
        break;
      }
    }
    gaps[d] = foundIdx === -1 ? null : total - 1 - foundIdx;
  }

  let hotDigit: number | null = null;
  let coldDigit: number | null = null;
  if (total >= 10) {
    let bestHot = 0;
    let bestCold = 0;
    for (let d = 1; d <= 9; d++) {
      if (pcts[d] > pcts[bestHot]) bestHot = d;
      if (pcts[d] < pcts[bestCold]) bestCold = d;
    }
    hotDigit = bestHot;
    coldDigit = bestCold;
  }

  let longestGapDigit = 0;
  for (let d = 0; d <= 9; d++) {
    const curGap = gaps[d];
    const bestGap = gaps[longestGapDigit];
    if (curGap === null && bestGap !== null) {
      longestGapDigit = d;
    } else if (curGap !== null && bestGap !== null && curGap > bestGap) {
      longestGapDigit = d;
    }
  }

  const latestDigit = sample[total - 1];
  let repeatStreak = 0;
  for (let i = total - 1; i >= 0; i--) {
    if (sample[i] === latestDigit) repeatStreak += 1;
    else break;
  }

  const latestIsEven = latestDigit % 2 === 0;
  let parityStreak = 0;
  for (let i = total - 1; i >= 0; i--) {
    if ((sample[i] % 2 === 0) === latestIsEven) parityStreak += 1;
    else break;
  }

  const parityLabel = latestIsEven ? "Even" : "Odd";
  const streakLabel =
    repeatStreak > 1
      ? `${repeatStreak}x Digit ${latestDigit} · ${parityStreak}x ${parityLabel}`
      : `${parityStreak}x ${parityLabel}`;

  return {
    total,
    counts,
    pcts,
    gaps,
    hotDigit,
    coldDigit,
    longestGapDigit,
    latestDigit,
    repeatStreak,
    parityStreak,
    parityLabel,
    streakLabel,
    maxPct,
  };
}

export function MatrixGridWorkspace() {
  const storeSymbol = useTickStore((s) => s.symbol);
  const digitsHistory = useTickStore((s) => s.digitsHistory);
  const marketSnapshots = useTickStore((s) => s.marketSnapshots);
  const wsStatus = useTickStore((s) => s.wsStatus);

  const user = useAuthStore((s) => s.user);
  const live = useBotStore((s) => s.live);
  const addConsoleEntry = useConsoleStore((s) => s.addEntry);

  const [focusedMarket, setFocusedMarket] = useState<string>(
    () => useTickStore.getState().symbol || "1HZ100V"
  );
  const [targetDigit, setTargetDigit] = useState<number>(4);
  const [sampleWindow, setSampleWindow] = useState<SampleWindow>(100);
  const [selectedMarkets, setSelectedMarkets] = useState<string[]>(() =>
    SUPPORTED_MARKETS.slice(0, 6).map((m) => m.symbol)
  );
  const [execTab, setExecTab] = useState<ExecTab>("auto");

  // Manual Basket state
  const [manualContract, setManualContract] = useState<ManualContractKind>("DIGITDIFF");
  const [durationUnit, setDurationUnit] = useState<DurationUnit>("t");
  const [duration, setDuration] = useState<string>("1");
  const [stakePerMarket, setStakePerMarket] = useState<string>("1.0");
  const [cycleRecovery, setCycleRecovery] = useState(false);
  const [autoFire, setAutoFire] = useState(false);
  const [autoFireSec, setAutoFireSec] = useState<3 | 5 | 8>(5);
  const [marketStakes, setMarketStakes] = useState<Record<string, number>>({});
  const [marketResults, setMarketResults] = useState<
    Record<string, { status: "won" | "lost"; profit: number }>
  >({});
  const [cycleWonCount, setCycleWonCount] = useState(0);
  const [cycleTargetCount, setCycleTargetCount] = useState(0);
  const [basketHistory, setBasketHistory] = useState<BasketHistoryRow[]>([]);
  const [sessionBasketPnl, setSessionBasketPnl] = useState(0);
  const [tickDirs, setTickDirs] = useState<Record<string, Array<"up" | "down">>>({});
  const prevSpotsRef = useRef<Record<string, number>>({});
  const fireBasketRef = useRef<(() => Promise<void>) | null>(null);
  const [confirmReal, setConfirmReal] = useState(false);
  const [busy, setBusy] = useState(false);
  const [lastResult, setLastResult] = useState<{
    tone: "profit" | "danger" | "info";
    text: string;
  } | null>(null);

  useEffect(() => {
    publicMarketSocket.subscribeMultiMarkets(SUPPORTED_MARKETS.map((m) => m.symbol));
  }, []);

  useEffect(() => {
    const updates: Record<string, Array<"up" | "down">> = {};
    let changed = false;
    for (const m of SUPPORTED_MARKETS) {
      const snap = marketSnapshots[m.symbol];
      if (!snap) continue;
      const prev = prevSpotsRef.current[m.symbol];
      if (prev !== undefined && prev !== snap.spot) {
        const dir: "up" | "down" = snap.spot > prev ? "up" : "down";
        updates[m.symbol] = [...(tickDirs[m.symbol] ?? []), dir].slice(-6);
        changed = true;
      }
      prevSpotsRef.current[m.symbol] = snap.spot;
    }
    if (changed) {
      setTickDirs((prev) => ({ ...prev, ...updates }));
    }
  }, [marketSnapshots]);

  const isBotPhaseActive = ACTIVE_BOT_STATUSES.has(live.status);
  const isMatrixBotActive = live.botSlug === "matrix-grid" && isBotPhaseActive;
  const isOtherBotActive = live.botSlug !== "matrix-grid" && isBotPhaseActive;
  const isReal = user?.active_account?.account_type === "real";

  function handleFocusMarket(nextMarket: string) {
    if (isMatrixBotActive) return;
    setFocusedMarket(nextMarket);
    publicMarketSocket.changeSymbol(nextMarket);
  }

  function handleTargetDigitSelect(digit: number) {
    if (isMatrixBotActive) return;
    setTargetDigit(Math.max(0, Math.min(9, digit)));
  }

  function toggleMarket(sym: string) {
    setSelectedMarkets((prev) =>
      prev.includes(sym) ? prev.filter((s) => s !== sym) : [...prev, sym]
    );
  }

  function handleManualContractChange(next: ManualContractKind) {
    setManualContract(next);
    if (next.startsWith("DIGIT") && durationUnit !== "t") {
      setDurationUnit("t");
      const cur = Number(duration);
      if (Number.isNaN(cur) || cur < 1 || cur > 10) {
        setDuration("1");
      }
    }
  }

  function handleManualDurationUnitSwitch(unit: DurationUnit) {
    if (manualContract.startsWith("DIGIT") && unit !== "t") {
      return;
    }
    setDurationUnit(unit);
    const preset = MANUAL_DURATION_PRESETS[unit];
    const cur = Number(duration);
    if (Number.isNaN(cur) || cur < preset.min || cur > preset.max) {
      setDuration(String(preset.values[0]));
    }
  }

  const focusedSample = useMemo(() => {
    if (storeSymbol === focusedMarket && digitsHistory.length > 0) {
      return digitsHistory.slice(-sampleWindow);
    }
    return (marketSnapshots[focusedMarket]?.digits ?? []).slice(-sampleWindow);
  }, [storeSymbol, focusedMarket, digitsHistory, marketSnapshots, sampleWindow]);

  const matrixStats = useMemo(() => computeDigitMatrixStats(focusedSample), [focusedSample]);
  const recent20 = useMemo(() => focusedSample.slice(-20), [focusedSample]);

  const focusedMarketMeta = useMemo(
    () => SUPPORTED_MARKETS.find((m) => m.symbol === focusedMarket) ?? SUPPORTED_MARKETS[0],
    [focusedMarket]
  );
  const focusedSnap = marketSnapshots[focusedMarket];

  const manualContractMeta = useMemo(
    () =>
      MANUAL_CONTRACT_OPTIONS.find((c) => c.value === manualContract) ?? MANUAL_CONTRACT_OPTIONS[0],
    [manualContract]
  );
  const isManualDigitContract = manualContract.startsWith("DIGIT");
  const durationBounds = MANUAL_DURATION_PRESETS[durationUnit];

  const parsedStake = Math.max(0, Number(stakePerMarket) || 0);
  const totalBasketRisk = useMemo(() => {
    const sum = selectedMarkets.reduce((acc, mkt) => {
      const legStake = cycleRecovery ? marketStakes[mkt] ?? parsedStake : parsedStake;
      return acc + legStake;
    }, 0);
    return Math.round(sum * 100) / 100;
  }, [selectedMarkets, cycleRecovery, marketStakes, parsedStake]);
  const estWinPerLeg = Math.round(parsedStake * manualContractMeta.payoutFactor * 100) / 100;

    function stepStake(delta: number) {
      const cur = Number(stakePerMarket) || 1;
      const next = Math.max(0.35, Math.round((cur + delta) * 100) / 100);
      setStakePerMarket(next.toFixed(2));
    }

    function resetCycleState() {
      setMarketStakes({});
      setMarketResults({});
      setCycleWonCount(0);
      setCycleTargetCount(0);
    }

    async function fireManualBasket(openConnectModal?: () => void) {
      if (busy) return;
      if (!user) {
        setAutoFire(false);
        openConnectModal?.();
        return;
      }
      setLastResult(null);

      if (selectedMarkets.length === 0) {
        setAutoFire(false);
        setLastResult({ tone: "danger", text: "Arm at least 1 market before firing." });
        return;
      }

      const stakeVal = Number(stakePerMarket);
      if (Number.isNaN(stakeVal) || stakeVal < 0.35) {
        setAutoFire(false);
        setLastResult({ tone: "danger", text: "Stake per market must be at least $0.35." });
        return;
      }

      const durVal = Math.floor(Number(duration));
      if (Number.isNaN(durVal) || durVal < durationBounds.min || durVal > durationBounds.max) {
        setAutoFire(false);
        setLastResult({
          tone: "danger",
          text: `Duration for ${durationBounds.label} must be between ${durationBounds.min} and ${durationBounds.max}.`,
        });
        return;
      }

      if (isManualDigitContract && durationUnit !== "t") {
        setAutoFire(false);
        setLastResult({
          tone: "danger",
          text: "Digit contracts execute in Ticks (1–10t). Switch contract to Rise/Fall for Seconds/Minutes.",
        });
        return;
      }

      if (isReal && !confirmReal) {
        setAutoFire(false);
        setLastResult({
          tone: "danger",
          text: "Confirm the real-account execution checkbox first.",
        });
        return;
      }

      const roundTargets = [...selectedMarkets];
      const targetBaseline = cycleTargetCount > 0 ? cycleTargetCount : roundTargets.length;
      if (cycleTargetCount === 0) setCycleTargetCount(roundTargets.length);

      setBusy(true);
      try {
            const legsPayload = roundTargets.map((mkt) => {
              const legStake = cycleRecovery
                ? Math.min(250, Math.max(0.35, marketStakes[mkt] ?? stakeVal))
                : stakeVal;
              return {
                market: mkt,
                contract_type: manualContract as ContractKind,
                stake: legStake,
                duration: durVal,
                duration_unit: durationUnit,
                barrier: manualContractMeta.needsBarrier ? String(targetDigit) : undefined,
                confirm_real: isReal ? confirmReal : false,
        };
    });

    const roundStaked =
      Math.round(legsPayload.reduce((acc, l) => acc + l.stake, 0) * 100) / 100;

    const res = await executeBatchTrades(legsPayload, isReal ? confirmReal : false);

    const nextResults: Record<string, { status: "won" | "lost"; profit: number }> = {
      ...marketResults,
    };
    const nextStakes: Record<string, number> = { ...marketStakes };
    const lostMarkets: string[] = [];

    res.trades.forEach((tr, idx) => {
      const mkt = tr.market || roundTargets[idx];
      const won = tr.status === "won";
      nextResults[mkt] = { status: won ? "won" : "lost", profit: tr.profit };
      if (won) {
        nextStakes[mkt] = stakeVal;
      } else {
        lostMarkets.push(mkt);
        const prevLeg = legsPayload[idx]?.stake ?? stakeVal;
        nextStakes[mkt] = Math.min(
          250,
          Math.round(prevLeg * manualContractMeta.recoveryFactor * 100) / 100
        );
      }
    });

    setMarketResults(nextResults);
    setMarketStakes(nextStakes);
    setSessionBasketPnl((prev) => Math.round((prev + res.total_profit) * 100) / 100);

    const contractTag = `${manualContract}${manualContractMeta.needsBarrier ? ` ${targetDigit}` : ""
      } · ${durVal}${durationUnit}`;

    setBasketHistory((prev) =>
      [
        {
          id: Date.now(),
          time: new Date().toLocaleTimeString([], {
            hour12: false,
            hour: "2-digit",
            minute: "2-digit",
            second: "2-digit",
          }),
          contractLabel: contractTag,
          wins: res.wins,
          total: res.total,
          staked: roundStaked,
          netProfit: res.total_profit,
        },
        ...prev,
      ].slice(0, 8)
    );

    if (cycleRecovery) {
      if (lostMarkets.length === 0) {
        extraNote = " · Cycle recovered! All markets won.";
        setCycleWonCount(targetBaseline);
        setAutoFire(false);
      } else {
        const recoveredNow = Math.max(0, targetBaseline - lostMarkets.length);
        setCycleWonCount(recoveredNow);
        setSelectedMarkets(lostMarkets);
        extraNote = ` · ${lostMarkets.length} lost market(s) armed for recovery.`;
      }
    }

    const summaryText = `Executed ${res.total} legs (${contractTag}): ${res.wins}/${res.total} won · Net ${res.total_profit >= 0 ? "+" : ""
  }$${ res.total_profit.toFixed(2) }${ extraNote } `;

      addConsoleEntry({
        level: res.total_profit >= 0 ? "success" : "warn",
        category: "trades",
        message: `Matrix Grid Basket: ${ summaryText } `,
      });

      setLastResult({
        tone: res.total_profit >= 0 ? "profit" : "danger",
        text: summaryText,
      });
    } catch (err) {
      setAutoFire(false);
      setLastResult({
        tone: "danger",
        text: err instanceof Error ? err.message : "Batch execution failed",
      });
    } finally {
      setBusy(false);
    }
  }

  fireBasketRef.current = () => fireManualBasket();

  useEffect(() => {
    if (!autoFire || execTab !== "basket") return;
    const timer = setInterval(() => {
      void fireBasketRef.current?.();
    }, autoFireSec * 1000);
    return () => clearInterval(timer);
  }, [autoFire, execTab, autoFireSec]);

  return (
    <WorkspaceShell>
      {({ openConnectModal }) => (
        <div className="space-y-5">
          {/* Header */}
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
                  <span
                    className="rounded-md px-2 py-0.5 text-[10px] font-extrabold tracking-wide"
                    style={{
                      backgroundColor: "var(--ti-accent-glow)",
                      color: "var(--ti-accent-primary)",
                    }}
                  >
                    HEATMAP + MATRIX AUTO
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
                  0–9 Last-Digit Matrix heatmap, absence-gap telemetry, parallel 10-market basket &amp;
                  automated Matches/Differs execution.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 text-xs">
              <div
                className="flex items-center gap-2 rounded-xl border px-3 py-1.5 font-mono-num"
                style={{
                  borderColor: "var(--ti-border-subtle)",
                  backgroundColor: "var(--ti-bg-surface)",
                }}
              >
                <span className="text-[10.5px] font-semibold uppercase text-[var(--ti-text-muted)]">
                  Basket P/L:
                </span>
                <span
                  className="font-extrabold"
                  style={{
                    color:
                      sessionBasketPnl > 0
                        ? "var(--ti-profit)"
                        : sessionBasketPnl < 0
                          ? "var(--ti-danger)"
                          : "var(--ti-text-primary)",
                  }}
                >
                  {sessionBasketPnl >= 0 ? "+" : ""}${sessionBasketPnl.toFixed(2)}
                </span>
              </div>

              <div className="flex items-center gap-1.5">
                <label
                  htmlFor="matrix-focus-market"
                  className="text-[11px] font-semibold text-[var(--ti-text-secondary)]"
                >
                  Focus:
                </label>
                <select
                  id="matrix-focus-market"
                  value={focusedMarket}
                  disabled={isMatrixBotActive}
                  onChange={(e) => handleFocusMarket(e.target.value)}
                  className="rounded-xl border px-3 py-1.5 text-xs font-bold outline-none disabled:cursor-not-allowed disabled:opacity-55"
                  style={{
                    borderColor: "var(--ti-border-strong)",
                    backgroundColor: "var(--ti-bg-surface)",
                    color: "var(--ti-text-primary)",
                  }}
                >
                  {SUPPORTED_MARKETS.map((m) => (
                    <option key={m.symbol} value={m.symbol}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="button"
                onClick={() => {
                  resetCycleState();
                  setSelectedMarkets(SUPPORTED_MARKETS.map((m) => m.symbol));
                }}
                className="rounded-xl border px-3 py-1.5 font-semibold transition hover:border-[var(--ti-accent-primary)]"
                style={{
                  borderColor: "var(--ti-border-subtle)",
                  backgroundColor: "var(--ti-bg-surface)",
                }}
              >
                Arm All 10
              </button>
              <button
                type="button"
                onClick={() => {
                  setAutoFire(false);
                  setSelectedMarkets([]);
                }}
                className="rounded-xl border px-3 py-1.5 font-semibold transition hover:border-[var(--ti-danger)]"
                style={{
                  borderColor: "var(--ti-border-subtle)",
                  backgroundColor: "var(--ti-bg-surface)",
                }}
              >
                Clear
              </button>
            </div>
          </div>

          {/* Session Coordination Banners */}
          {isMatrixBotActive && (
            <div
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-2.5 text-xs"
              style={{
                borderColor: "var(--ti-border-strong)",
                backgroundColor: "var(--ti-accent-glow)",
                color: "var(--ti-text-primary)",
              }}
            >
              <div className="flex items-center gap-2 font-semibold">
                <Lock className="h-4 w-4 text-[var(--ti-accent-primary)]" />
                <span>
                  Matrix Grid Auto Bot is active on{" "}
                  <strong className="font-mono-num">{live.market}</strong> (Target Digit{" "}
                  <strong className="font-mono-num">{targetDigit}</strong>). Pause/Stop Auto Bot to
                  change market or digit.
                </span>
              </div>
              <span
                className="font-mono-num rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase"
                style={{
                  backgroundColor: "var(--ti-bg-surface)",
                  color: "var(--ti-accent-primary)",
                }}
              >
                {live.status}
              </span>
            </div>
          )}

          {isOtherBotActive && (
            <div
              className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border px-4 py-2.5 text-xs"
              style={{
                borderColor: "var(--ti-warning)",
                backgroundColor: "var(--ti-warning-soft)",
                color: "var(--ti-warning)",
              }}
            >
              <div className="flex items-center gap-2 font-semibold">
                <AlertTriangle className="h-4 w-4 shrink-0" />
                <span>
                  Another bot (<strong className="font-mono-num">{live.botSlug}</strong>) currently
                  holds the active Auto Bot runner session on{" "}
                  <strong className="font-mono-num">{live.market}</strong>. Manual Basket remains
                  available.
                </span>
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
            {/* Left / Center Telemetry + 10-Market Matrix */}
            <div className="space-y-5 xl:col-span-8">
              {/* Top Card: Focused Market 0–9 LDP Matrix Telemetry */}
              <section
                className="rounded-2xl border p-5 space-y-4"
                style={{
                  backgroundColor: "var(--ti-bg-surface)",
                  borderColor: "var(--ti-border-subtle)",
                  boxShadow: "var(--ti-shadow-card)",
                }}
              >
                <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <Crosshair className="h-4 w-4 text-[var(--ti-accent-primary)]" />
                      <h2 className="text-sm font-extrabold tracking-tight">
                        {focusedMarketMeta.label} &bull; 0–9 Digit Matrix
                      </h2>
                      <span
                        className="font-mono-num rounded-md px-2 py-0.5 text-[11px] font-bold"
                        style={{
                          backgroundColor: "var(--ti-bg-elevated)",
                          color: "var(--ti-text-primary)",
                        }}
                      >
                        {focusedSnap
                          ? focusedSnap.spot.toFixed(focusedSnap.pipSize)
                          : "Syncing..."}
                      </span>
                    </div>
                    <p className="mt-1 text-[11px] text-[var(--ti-text-secondary)]">
                      Click any digit cell (0–9) to sync Target Digit across Matrix, Auto Bot &amp;
                      Manual Basket.
                    </p>
                  </div>

                  {/* Sample Window Selector */}
                  <div
                    className="flex flex-wrap items-center gap-1 rounded-xl border p-1"
                    style={{
                      borderColor: "var(--ti-border-subtle)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  >
                    <span className="px-2 text-[10px] font-bold uppercase text-[var(--ti-text-muted)]">
                      Sample
                    </span>
                    {SAMPLE_WINDOWS.map((win) => {
                      const active = sampleWindow === win;
                      return (
                        <button
                          key={win}
                          type="button"
                          onClick={() => setSampleWindow(win)}
                          className={`rounded - lg px - 2.5 py - 1 font - mono - num text - [11px] font - bold transition ${
    active
      ? "bg-[#FF5416] text-white"
      : "text-[var(--ti-text-secondary)] hover:text-[var(--ti-text-primary)]"
  } `}
                        >
                          {win}t
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Summary Strip */}
                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div
                    className="rounded-xl border px-3 py-2"
                    style={{
                      borderColor: "var(--ti-border-subtle)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  >
                    <div className="text-[10px] font-semibold uppercase text-[var(--ti-text-muted)]">
                      Target Digit
                    </div>
                    <div className="mt-0.5 flex items-center justify-between font-mono-num">
                      <span className="text-base font-extrabold text-[var(--ti-accent-primary)]">
                        {targetDigit}
                      </span>
                      <span className="text-[11px] font-bold text-[var(--ti-text-secondary)]">
                        {matrixStats.pcts[targetDigit].toFixed(1)}% ({matrixStats.counts[targetDigit]}x)
                      </span>
                    </div>
                  </div>

                  <div
                    className="rounded-xl border px-3 py-2"
                    style={{
                      borderColor: "var(--ti-border-subtle)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  >
                    <div className="flex items-center gap-1 text-[10px] font-semibold uppercase text-[var(--ti-text-muted)]">
                      <Flame className="h-3 w-3 text-[var(--ti-profit)]" />
                      <span>Hot / Cold</span>
                    </div>
                    <div className="mt-0.5 font-mono-num text-xs font-extrabold">
                      {matrixStats.total >= 10 &&
                      matrixStats.hotDigit !== null &&
                      matrixStats.coldDigit !== null ? (
                        <>
                          <span className="text-[var(--ti-profit)]">
                            H:{matrixStats.hotDigit} ({matrixStats.pcts[matrixStats.hotDigit].toFixed(1)}%)
                          </span>
                          <span className="mx-1 text-[var(--ti-text-muted)]">/</span>
                          <span className="text-[var(--ti-danger)]">
                            C:{matrixStats.coldDigit} ({matrixStats.pcts[matrixStats.coldDigit].toFixed(1)}%)
                          </span>
                        </>
                      ) : (
                        <span className="text-[var(--ti-text-secondary)]">
                          Warming ({matrixStats.total}/10t)
                        </span>
                      )}
                    </div>
                  </div>

                  <div
                    className="rounded-xl border px-3 py-2"
                    style={{
                      borderColor: "var(--ti-border-subtle)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  >
                    <div className="flex items-center gap-1 text-[10px] font-semibold uppercase text-[var(--ti-text-muted)]">
                      <Snowflake className="h-3 w-3 text-[var(--ti-warning)]" />
                      <span>Overdue Gap</span>
                    </div>
                    <div className="mt-0.5 font-mono-num text-xs font-extrabold">
                      {matrixStats.longestGapDigit !== null ? (
                        <>
                          <span className="text-[var(--ti-text-primary)]">
                            D:{matrixStats.longestGapDigit}
                          </span>{" "}
                          <span className="text-[var(--ti-warning)]">
                            (
                            {matrixStats.gaps[matrixStats.longestGapDigit] === null
                              ? "Unseen"
                              : `${ matrixStats.gaps[matrixStats.longestGapDigit] } t`}
                            )
                          </span>
                        </>
                      ) : (
                        <span className="text-[var(--ti-text-muted)]">—</span>
                      )}
                    </div>
                  </div>

                  <div
                    className="rounded-xl border px-3 py-2"
                    style={{
                      borderColor: "var(--ti-border-subtle)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  >
                    <div className="flex items-center gap-1 text-[10px] font-semibold uppercase text-[var(--ti-text-muted)]">
                      <Activity className="h-3 w-3 text-[var(--ti-accent-primary)]" />
                      <span>Live Streak</span>
                    </div>
                    <div className="mt-0.5 truncate font-mono-num text-xs font-extrabold text-[var(--ti-text-primary)]">
                      {matrixStats.streakLabel}
                    </div>
                  </div>
                </div>

                {/* 0-9 Clickable Matrix Grid */}
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-5 lg:grid-cols-10">
                  {DIGITS.map((d) => {
                    const isTarget = targetDigit === d;
                    const isHot = matrixStats.hotDigit === d;
                    const isCold = matrixStats.coldDigit === d;
                    const isLatest = matrixStats.latestDigit === d;
                    const gap = matrixStats.gaps[d];
                    const pct = matrixStats.pcts[d];
                    const count = matrixStats.counts[d];
                    const barWidth =
                      matrixStats.total === 0
                        ? 35
                        : Math.max(8, Math.min(100, (pct / Math.max(1, matrixStats.maxPct)) * 100));

                    const gapLabel =
                      matrixStats.total === 0
                        ? "—"
                        : gap === null
                          ? "Unseen"
                          : gap === 0
                            ? "Now"
                            : `${ gap } t`;

                    return (
                      <button
                        key={d}
                        type="button"
                        disabled={isMatrixBotActive}
                        onClick={() => handleTargetDigitSelect(d)}
                        title={
                          isMatrixBotActive
                            ? "Pause/Stop Auto Bot to change market or digit"
                            : `Select digit ${ d } as Target Digit`
                        }
                        className={`relative flex flex - col justify - between rounded - xl border p - 2.5 text - left transition ${
    isMatrixBotActive ? "cursor-not-allowed opacity-80" : "cursor-pointer"
  } ${ isTarget ? "ring-1 ring-[#FF5416]" : "hover:border-[var(--ti-accent-primary)]" } `}
                        style={{
                          borderColor: isTarget
                            ? "var(--ti-accent-primary)"
                            : "var(--ti-border-subtle)",
                          backgroundColor: isTarget
                            ? "var(--ti-accent-glow)"
                            : "var(--ti-bg-elevated)",
                        }}
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span
                            className={`font - mono - num text - base font - black ${
    isTarget
      ? "text-[var(--ti-accent-primary)]"
      : "text-[var(--ti-text-primary)]"
  } `}
                          >
                            {d}
                          </span>
                          <div className="flex items-center gap-1">
                            {isLatest && (
                              <span
                                className="h-2 w-2 rounded-full animate-pulse"
                                style={{ backgroundColor: "var(--ti-accent-primary)" }}
                                title="Latest tick digit"
                              />
                            )}
                            {isHot && (
                              <span
                                className="rounded px-1 py-0.5 text-[8.5px] font-black uppercase"
                                style={{
                                  backgroundColor: "var(--ti-profit-soft)",
                                  color: "var(--ti-profit)",
                                }}
                              >
                                HOT
                              </span>
                            )}
                            {isCold && !isHot && (
                              <span
                                className="rounded px-1 py-0.5 text-[8.5px] font-black uppercase"
                                style={{
                                  backgroundColor: "var(--ti-danger-soft)",
                                  color: "var(--ti-danger)",
                                }}
                              >
                                COLD
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="mt-1.5 space-y-1">
                          <div className="font-mono-num text-xs font-extrabold text-[var(--ti-text-primary)]">
                            {pct.toFixed(1)}%
                          </div>
                          <div
                            className="h-1.5 w-full overflow-hidden rounded-full"
                            style={{ backgroundColor: "var(--ti-bg-surface)" }}
                          >
                            <div
                              className="h-full rounded-full transition-all duration-300"
                              style={{
                                width: `${ barWidth }% `,
                                backgroundColor: isTarget
                                  ? "var(--ti-accent-primary)"
                                  : isHot
                                    ? "var(--ti-profit)"
                                    : isCold
                                      ? "var(--ti-danger)"
                                      : "var(--ti-text-secondary)",
                              }}
                            />
                          </div>
                        </div>

                        <div className="mt-1.5 flex items-center justify-between font-mono-num text-[10px] text-[var(--ti-text-secondary)]">
                          <span>{count}x</span>
                          <span
                            style={{
                              color:
                                gap === 0
                                  ? "var(--ti-accent-primary)"
                                  : gap === null && matrixStats.total > 0
                                    ? "var(--ti-warning)"
                                    : "var(--ti-text-muted)",
                            }}
                          >
                            {gapLabel}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>

                {/* Recent 20-Tick Tape */}
                <div
                  className="flex flex-col gap-2 rounded-xl border px-3 py-2.5 sm:flex-row sm:items-center sm:justify-between"
                  style={{
                    borderColor: "var(--ti-border-subtle)",
                    backgroundColor: "var(--ti-bg-elevated)",
                  }}
                >
                  <span className="shrink-0 text-[10.5px] font-bold uppercase tracking-wide text-[var(--ti-text-muted)]">
                    Last 20 Ticks ({matrixStats.total}t sample)
                  </span>
                  <div className="flex flex-wrap items-center gap-1 font-mono-num">
                    {recent20.length === 0 ? (
                      <span className="text-[11px] text-[var(--ti-text-muted)]">
                        Waiting for live tick stream...
                      </span>
                    ) : (
                      recent20.map((d, idx) => {
                        const isLast = idx === recent20.length - 1;
                        const isMatchTarget = d === targetDigit;
                        return (
                          <span
                            key={idx}
                            className={`flex h - 6 w - 6 items - center justify - center rounded - md border text - [11px] font - extrabold ${
    isLast ? "ring-1 ring-[#FF5416]" : ""
  } `}
                            style={{
                              borderColor: isMatchTarget
                                ? "var(--ti-accent-primary)"
                                : "var(--ti-border-subtle)",
                              backgroundColor: isLast
                                ? "#FF5416"
                                : isMatchTarget
                                  ? "var(--ti-accent-glow)"
                                  : "var(--ti-bg-surface)",
                              color: isLast
                                ? "#ffffff"
                                : isMatchTarget
                                  ? "var(--ti-accent-primary)"
                                  : "var(--ti-text-secondary)",
                            }}
                          >
                            {d}
                          </span>
                        );
                      })
                    )}
                  </div>
                </div>
              </section>

              {/* Bottom Grid: 10-Market Parallel Matrix */}
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {SUPPORTED_MARKETS.map((mkt) => {
                  const armed = selectedMarkets.includes(mkt.symbol);
                  const isFocused = focusedMarket === mkt.symbol;
                  const snap = marketSnapshots[mkt.symbol];
                  const snapDigits = snap?.digits ?? [];
                  const recent10 = snapDigits.slice(-10);
                  const microStats =
                    snapDigits.length >= 10 ? computeDigitMatrixStats(snapDigits) : null;

                  return (
                    <div
                      key={mkt.symbol}
                      className="flex flex-col gap-2.5 rounded-2xl border p-4 transition"
                      style={{
                        borderColor: isFocused
                          ? "var(--ti-accent-primary)"
                          : armed
                            ? "var(--ti-border-strong)"
                            : "var(--ti-border-subtle)",
                        backgroundColor: armed
                          ? "var(--ti-bg-elevated)"
                          : "var(--ti-bg-surface)",
                        boxShadow: "var(--ti-shadow-card)",
                      }}
                    >
                      {/* Top Row: Arm Toggle Button + Spot + Focus Button (no nested buttons) */}
                      <div className="flex items-center justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => toggleMarket(mkt.symbol)}
                          className="flex min-w-0 items-center gap-2 text-left cursor-pointer"
                        >
                          <CheckSquare
                            className="h-4 w-4 shrink-0"
                            style={{
                              color: armed
                                ? "var(--ti-accent-primary)"
                                : "var(--ti-text-muted)",
                            }}
                          />
                          <span className="truncate text-xs font-extrabold text-[var(--ti-text-primary)]">
                            {mkt.label}
                          </span>
                        </button>

                        <div className="flex shrink-0 items-center gap-2">
                          <span className="font-mono-num text-xs font-bold text-[var(--ti-text-primary)]">
                            {snap ? snap.spot.toFixed(snap.pipSize) : "Syncing..."}
                          </span>
                          <button
                            type="button"
                            disabled={isMatrixBotActive && !isFocused}
                            onClick={() => handleFocusMarket(mkt.symbol)}
                            title={
                              isMatrixBotActive && !isFocused
                                ? "Pause/Stop Auto Bot to change market or digit"
                                : `Inspect ${ mkt.label } in 0–9 Matrix`
                            }
                            className="rounded-lg border px-2 py-0.5 text-[10px] font-extrabold uppercase transition disabled:cursor-not-allowed disabled:opacity-45 cursor-pointer"
                            style={{
                              borderColor: isFocused
                                ? "var(--ti-accent-primary)"
                                : "var(--ti-border-subtle)",
                              backgroundColor: isFocused
                                ? "#FF5416"
                                : "var(--ti-bg-surface)",
                              color: isFocused ? "#ffffff" : "var(--ti-text-secondary)",
                            }}
                          >
                            {isFocused ? "Focused" : "Focus"}
                          </button>
                        </div>
                      </div>

                      {/* Middle Row: 10-tick Digit Tape + D:x Badge */}
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex flex-wrap gap-1 font-mono-num">
                          {recent10.length === 0 ? (
                            <span className="text-[11px] text-[var(--ti-text-muted)]">
                              Waiting for ticks...
                            </span>
                          ) : (
                            recent10.map((d, idx) => {
                              const isLatest = idx === recent10.length - 1;
                              const isTarget = d === targetDigit;
                              return (
                                <span
                                  key={idx}
                                  className="flex h-6 w-6 items-center justify-center rounded border text-[11px] font-bold"
                                  style={{
                                    borderColor: isTarget
                                      ? "var(--ti-accent-primary)"
                                      : "var(--ti-border-subtle)",
                                    backgroundColor: isLatest
                                      ? "#FF5416"
                                      : isTarget
                                        ? "var(--ti-accent-glow)"
                                        : "var(--ti-bg-surface)",
                                    color: isLatest
                                      ? "#ffffff"
                                      : isTarget
                                        ? "var(--ti-accent-primary)"
                                        : "var(--ti-text-secondary)",
                                  }}
                                >
                                  {d}
                                </span>
                              );
                            })
                          )}
                        </div>
                        {snap && (
                          <span
                            className="shrink-0 rounded-md px-2 py-0.5 font-mono-num text-[11px] font-extrabold"
                            style={{
                              backgroundColor: "var(--ti-accent-glow)",
                              color: "var(--ti-accent-primary)",
                            }}
                          >
                            D:{snap.digit}
                          </span>
                        )}
                      </div>

                      {/* Bottom Row: Micro-telemetry, Per-Market Stake & Outcome */}
                      <div className="flex flex-wrap items-center justify-between gap-2 border-t pt-2 text-[10.5px] font-mono-num" style={{ borderColor: "var(--ti-border-subtle)" }}>
                        <div className="flex items-center gap-1.5">
                          <span className="font-bold text-[var(--ti-text-primary)]">
                            ${(cycleRecovery ? marketStakes[mkt.symbol] ?? parsedStake : parsedStake).toFixed(2)}
                          </span>
                          {(tickDirs[mkt.symbol]?.length ?? 0) > 0 && (
                            <span className="inline-flex items-center gap-0.5" title="Recent spot ticks direction">
                              {(tickDirs[mkt.symbol] ?? []).map((dir, i) =>
                                dir === "up" ? (
                                  <TrendingUp key={i} className="h-3 w-3 text-[var(--ti-profit)]" />
                                ) : (
                                  <TrendingDown key={i} className="h-3 w-3 text-[var(--ti-danger)]" />
                                )
                              )}
                            </span>
                          )}
                        </div>

                        <div className="flex items-center gap-2">
                          {marketResults[mkt.symbol] ? (
                            <span
                              className="rounded px-1.5 py-0.5 text-[10px] font-extrabold"
                              style={{
                                backgroundColor:
                                  marketResults[mkt.symbol].status === "won"
                                    ? "var(--ti-profit-soft)"
                                    : "var(--ti-danger-soft)",
                                color:
                                  marketResults[mkt.symbol].status === "won"
                                    ? "var(--ti-profit)"
                                    : "var(--ti-danger)",
                              }}
                            >
                              {marketResults[mkt.symbol].status === "won" ? "WON " : "LOST "}
                              {marketResults[mkt.symbol].profit >= 0 ? "+" : ""}$
                              {marketResults[mkt.symbol].profit.toFixed(2)}
                            </span>
                          ) : microStats &&
                            microStats.hotDigit !== null &&
                            microStats.coldDigit !== null ? (
                            <span className="text-[var(--ti-text-secondary)]">
                              H:<strong className="text-[var(--ti-profit)]">{microStats.hotDigit}</strong>{" "}
                              C:<strong className="text-[var(--ti-danger)]">{microStats.coldDigit}</strong>
                            </span>
                          ) : (
                            <span className="text-[var(--ti-text-muted)]">No trades</span>
                          )}
                          <span
                            className="font-sans text-[10px] font-bold uppercase"
                            style={{
                              color: armed
                                ? "var(--ti-profit)"
                                : "var(--ti-text-muted)",
                            }}
                          >
                            {armed ? "Armed" : "Standby"}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Compact Basket Cycle History */}
              <section
                className="rounded-2xl border p-4 space-y-2.5"
                style={{
                  backgroundColor: "var(--ti-bg-surface)",
                  borderColor: "var(--ti-border-subtle)",
                  boxShadow: "var(--ti-shadow-card)",
                }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2 text-xs font-extrabold">
                    <History className="h-4 w-4 text-[var(--ti-accent-primary)]" />
                    <span>Basket Round History</span>
                  </div>
                  <span className="font-mono-num text-[11px] text-[var(--ti-text-muted)]">
                    {basketHistory.length} round(s) this session
                  </span>
                </div>

                {basketHistory.length === 0 ? (
                  <p className="py-2 text-center text-xs text-[var(--ti-text-muted)]">
                    No baskets fired yet this session — click Fire Markets on the right to execute.
                  </p>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full text-left text-[11px] font-mono-num">
                      <thead>
                        <tr className="border-b text-[10px] uppercase text-[var(--ti-text-muted)]" style={{ borderColor: "var(--ti-border-subtle)" }}>
                          <th className="py-1.5 pr-3">Time</th>
                          <th className="py-1.5 pr-3">Contract</th>
                          <th className="py-1.5 pr-3">W–L</th>
                          <th className="py-1.5 pr-3">Staked</th>
                          <th className="py-1.5 text-right">Net P/L</th>
                        </tr>
                      </thead>
                      <tbody>
                        {basketHistory.map((row) => (
                          <tr
                            key={row.id}
                            className="border-b last:border-b-0"
                            style={{ borderColor: "var(--ti-border-subtle)" }}
                          >
                            <td className="py-1.5 pr-3 text-[var(--ti-text-muted)]">{row.time}</td>
                            <td className="py-1.5 pr-3 font-bold text-[var(--ti-text-primary)]">{row.contractLabel}</td>
                            <td className="py-1.5 pr-3">
                              {row.wins}W / {row.total - row.wins}L
                            </td>
                            <td className="py-1.5 pr-3">${row.staked.toFixed(2)}</td>
                            <td
                              className="py-1.5 text-right font-extrabold"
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

            {/* Right Execution Panel (Dual Tabs: Auto Bot | Manual Basket) */}
            <aside
              className="space-y-4 rounded-2xl border p-5 xl:col-span-4 xl:self-start"
              style={{
                backgroundColor: "var(--ti-bg-surface)",
                borderColor: "var(--ti-border-subtle)",
                boxShadow: "var(--ti-shadow-card)",
              }}
            >
              {/* Tab Switcher */}
              <div
                className="grid grid-cols-2 gap-1 rounded-xl border p-1"
                style={{
                  borderColor: "var(--ti-border-subtle)",
                  backgroundColor: "var(--ti-bg-elevated)",
                }}
              >
                <button
                  type="button"
                  onClick={() => setExecTab("auto")}
                  className={`flex items - center justify - center gap - 1.5 rounded - lg py - 2 text - xs font - extrabold transition cursor - pointer ${
    execTab === "auto"
      ? "bg-gradient-to-r from-[#FF6B35] via-[#FF5416] to-[#DC2626] text-white shadow-sm"
      : "text-[var(--ti-text-secondary)] hover:text-[var(--ti-text-primary)]"
  } `}
                >
                  <Bot className="h-3.5 w-3.5" />
                  <span>Auto Bot</span>
                </button>
                <button
                  type="button"
                  onClick={() => setExecTab("basket")}
                  className={`flex items - center justify - center gap - 1.5 rounded - lg py - 2 text - xs font - extrabold transition cursor - pointer ${
    execTab === "basket"
      ? "bg-gradient-to-r from-[#FF6B35] via-[#FF5416] to-[#DC2626] text-white shadow-sm"
      : "text-[var(--ti-text-secondary)] hover:text-[var(--ti-text-primary)]"
  } `}
                >
                  <Zap className="h-3.5 w-3.5" />
                  <span>Manual Basket</span>
                </button>
              </div>

              {execTab === "auto" ? (
                <div className="space-y-3">
                  <div
                    className="flex items-center justify-between rounded-xl border px-3 py-2 text-[11px]"
                    style={{
                      borderColor: "var(--ti-border-subtle)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  >
                    <span className="text-[var(--ti-text-secondary)]">Synced Matrix Focus</span>
                    <span className="font-mono-num font-extrabold text-[var(--ti-accent-primary)]">
                      {focusedMarket} &bull; Digit {targetDigit}
                    </span>
                  </div>

                  <BotAutoRunnerPanel
                    botSlug="matrix-grid"
                    botTitle="Matrix Grid"
                    market={focusedMarket}
                    onMarketChange={handleFocusMarket}
                    showMarketPicker
                    defaultContract="DIGITDIFF"
                    barrier={targetDigit}
                    onBarrierChange={handleTargetDigitSelect}
                    contractOptions={MATRIX_AUTO_CONTRACT_OPTIONS}
                    onOpenConnectModal={openConnectModal}
                  />
                </div>
              ) : (
                <div className="space-y-4 text-xs">
                  <div className="flex items-center justify-between">
                    <h2 className="text-sm font-extrabold">Parallel Basket Execution</h2>
                    <span
                      className="rounded-md px-2 py-0.5 font-mono-num text-[11px] font-bold"
                      style={{
                        backgroundColor: "var(--ti-accent-glow)",
                        color: "var(--ti-accent-primary)",
                      }}
                    >
                      {selectedMarkets.length} Armed
                    </span>
                  </div>

                  {/* Contract & Stake Stepper */}
                  <div className="space-y-2.5">
                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[var(--ti-text-secondary)]">
                        Trade Contract
                      </label>
                      <select
                        value={manualContract}
                        onChange={(e) =>
                          handleManualContractChange(e.target.value as ManualContractKind)
                        }
                        className="w-full rounded-xl border px-3 py-2 font-semibold outline-none"
                        style={{
                          borderColor: "var(--ti-border-strong)",
                          backgroundColor: "var(--ti-bg-elevated)",
                          color: "var(--ti-text-primary)",
                        }}
                      >
                        {MANUAL_CONTRACT_OPTIONS.map((c) => (
                          <option key={c.value} value={c.value}>
                            {c.label}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Plain-English Contract Rule Explainer */}
                    <div
                      className="flex items-start gap-2 rounded-xl border px-3 py-2 text-[11px] leading-snug"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-elevated)",
                        color: "var(--ti-text-secondary)",
                      }}
                    >
                      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[var(--ti-accent-primary)]" />
                      <span>{manualContractMeta.describe(targetDigit)}</span>
                    </div>

                    <div>
                      <label className="mb-1 block text-[11px] font-semibold text-[var(--ti-text-secondary)]">
                        Stake / Trade ($)
                      </label>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => stepStake(-0.5)}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition hover:border-[var(--ti-accent-primary)] cursor-pointer"
                          style={{
                            borderColor: "var(--ti-border-subtle)",
                            backgroundColor: "var(--ti-bg-elevated)",
                          }}
                          aria-label="Decrease stake"
                        >
                          <Minus className="h-3.5 w-3.5" />
                        </button>
                        <input
                          type="number"
                          min="0.35"
                          step="0.1"
                          value={stakePerMarket}
                          onChange={(e) => setStakePerMarket(e.target.value)}
                          className="font-mono-num h-9 w-full rounded-xl border px-3 text-center font-bold outline-none"
                          style={{
                            borderColor: "var(--ti-border-strong)",
                            backgroundColor: "var(--ti-bg-elevated)",
                            color: "var(--ti-text-primary)",
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => stepStake(0.5)}
                          className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border transition hover:border-[var(--ti-accent-primary)] cursor-pointer"
                          style={{
                            borderColor: "var(--ti-border-subtle)",
                            backgroundColor: "var(--ti-bg-elevated)",
                          }}
                          aria-label="Increase stake"
                        >
                          <Plus className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Duration Unit & Value */}
                  <div
                    className="space-y-2 rounded-xl border p-3"
                    style={{
                      borderColor: "var(--ti-border-subtle)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 text-[11px] font-bold text-[var(--ti-text-primary)]">
                        <Clock className="h-3.5 w-3.5 text-[var(--ti-accent-primary)]" />
                        <span>Duration</span>
                      </span>

                      <div
                        className="flex items-center rounded-lg border p-0.5"
                        style={{
                          borderColor: "var(--ti-border-subtle)",
                          backgroundColor: "var(--ti-bg-surface)",
                        }}
                      >
                        {(["t", "s", "m"] as const).map((unit) => {
                          const disabledUnit = isManualDigitContract && unit !== "t";
                          const active = durationUnit === unit;
                          return (
                            <button
                              key={unit}
                              type="button"
                              disabled={disabledUnit}
                              onClick={() => handleManualDurationUnitSwitch(unit)}
                              title={
                                disabledUnit
                                  ? "Digit contracts execute in Ticks (1–10t)"
                                  : MANUAL_DURATION_PRESETS[unit].label
                              }
                              className={`rounded - md px - 2 py - 1 text - [10.5px] font - bold transition ${
    active
      ? "bg-[#FF5416] text-white"
      : "text-[var(--ti-text-secondary)] hover:text-[var(--ti-text-primary)]"
  } ${ disabledUnit ? "cursor-not-allowed opacity-40" : "cursor-pointer" } `}
                            >
                              {MANUAL_DURATION_PRESETS[unit].label}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min={durationBounds.min}
                        max={durationBounds.max}
                        value={duration}
                        onChange={(e) => setDuration(e.target.value)}
                        className="font-mono-num w-20 rounded-lg border px-2.5 py-1.5 text-xs font-bold outline-none"
                        style={{
                          borderColor: "var(--ti-border-strong)",
                          backgroundColor: "var(--ti-bg-surface)",
                          color: "var(--ti-text-primary)",
                        }}
                      />
                      <div className="flex flex-wrap gap-1">
                        {durationBounds.values.map((v) => {
                          const selected = Number(duration) === v;
                          return (
                            <button
                              key={v}
                              type="button"
                              onClick={() => setDuration(String(v))}
                              className="rounded-lg border px-2 py-1 font-mono-num text-[10.5px] font-bold transition cursor-pointer"
                              style={{
                                borderColor: selected
                                  ? "var(--ti-accent-primary)"
                                  : "var(--ti-border-subtle)",
                                backgroundColor: selected
                                  ? "var(--ti-accent-glow)"
                                  : "var(--ti-bg-surface)",
                                color: selected
                                  ? "var(--ti-accent-primary)"
                                  : "var(--ti-text-secondary)",
                              }}
                            >
                              {v}
                              {durationUnit}
                            </button>
                          );
                        })}
                      </div>
                    </div>

                    {isManualDigitContract && (
                      <p className="text-[10px] leading-snug text-[var(--ti-text-muted)]">
                        Digit contracts execute in Ticks (1–10t). Select Rise/Fall for Seconds or
                        Minutes expiry.
                      </p>
                    )}
                  </div>

                  {/* 0-9 Target Digit Keypad */}
                  {manualContractMeta.needsBarrier && (
                    <div>
                      <div className="mb-2 flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-[var(--ti-text-secondary)]">
                          Target Digit ({targetDigit})
                        </span>
                        {isMatrixBotActive && (
                          <span className="font-semibold text-[var(--ti-warning)]">
                            Locked while Auto Bot active
                          </span>
                        )}
                      </div>
                      <div className="grid grid-cols-5 gap-2">
                        {DIGITS.map((d) => {
                          const selected = targetDigit === d;
                          return (
                            <button
                              key={d}
                              type="button"
                              disabled={busy || isMatrixBotActive}
                              onClick={() => handleTargetDigitSelect(d)}
                              className={`rounded - xl border py - 2 font - mono - num text - sm font - extrabold transition ${
    selected
      ? "bg-[#FF5416] text-white"
      : "hover:border-[var(--ti-accent-primary)]"
  } disabled: cursor - not - allowed disabled: opacity - 55`}
                              style={{
                                borderColor: selected
                                  ? "var(--ti-accent-primary)"
                                  : "var(--ti-border-subtle)",
                                backgroundColor: selected ? "#FF5416" : "var(--ti-bg-elevated)",
                                color: selected ? "#ffffff" : "var(--ti-text-primary)",
                              }}
                            >
                              {d}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* 2-Cell Cost vs Win Payout Preview */}
                  <div className="grid grid-cols-2 gap-2.5 text-xs">
                    <div
                      className="rounded-xl border px-3 py-2.5"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      <div className="text-[10px] font-bold uppercase text-[var(--ti-text-muted)]">
                        Basket Cost
                      </div>
                      <div className="mt-0.5 font-mono-num text-sm font-extrabold text-[var(--ti-text-primary)]">
                        ${totalBasketRisk.toFixed(2)}{" "}
                        <span className="text-[10.5px] font-semibold text-[var(--ti-text-secondary)]">
                          ({selectedMarkets.length} trades)
                        </span>
                      </div>
                    </div>

                    <div
                      className="rounded-xl border px-3 py-2.5"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      <div className="text-[10px] font-bold uppercase text-[var(--ti-text-muted)]">
                        Each Win Pays
                      </div>
                      <div className="mt-0.5 font-mono-num text-sm font-extrabold text-[var(--ti-profit)]">
                        +${estWinPerLeg.toFixed(2)}{" "}
                        <span className="text-[10.5px] font-semibold">
                          ({manualContractMeta.payoutLabel})
                        </span>
                      </div>
                    </div>
                  </div>

                  {/* Per-Market Cycle Recovery & Auto-Fire Toggles */}
                  <div className="space-y-2">
                    <div
                      className="rounded-xl border px-3 py-2.5"
                      style={{
                        borderColor: cycleRecovery
                          ? "var(--ti-accent-primary)"
                          : "var(--ti-border-subtle)",
                        backgroundColor: cycleRecovery
                          ? "var(--ti-accent-glow)"
                          : "var(--ti-bg-elevated)",
                      }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div>
                          <div className="flex items-center gap-1.5 text-xs font-extrabold text-[var(--ti-text-primary)]">
                            <RefreshCw className="h-3.5 w-3.5 text-[var(--ti-accent-primary)]" />
                            <span>Cycle Recovery</span>
                          </div>
                          <p className="mt-0.5 text-[10.5px] leading-snug text-[var(--ti-text-secondary)]">
                            Re-arms lost markets with scaled recovery stake until each wins its cycle.
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={cycleRecovery}
                          onClick={() => {
                            const next = !cycleRecovery;
                            setCycleRecovery(next);
                            if (!next) resetCycleState();
                          }}
                          className={`relative inline - flex h - 5 w - 9 shrink - 0 items - center rounded - full transition cursor - pointer ${
    cycleRecovery ? "bg-[#FF5416]" : "bg-black/30"
  } `}
                        >
                          <span
                            className={`inline - block h - 3.5 w - 3.5 transform rounded - full bg - white transition ${
    cycleRecovery ? "translate-x-4.5" : "translate-x-1"
  } `}
                          />
                        </button>
                      </div>

                      {cycleRecovery && (
                        <div className="mt-2 flex items-center justify-between border-t pt-1.5 font-mono-num text-[10.5px]" style={{ borderColor: "var(--ti-border-subtle)" }}>
                          <span className="text-[var(--ti-text-secondary)]">
                            {cycleWonCount}/{cycleTargetCount || selectedMarkets.length} markets won this cycle
                          </span>
                          <button
                            type="button"
                            onClick={() => {
                              resetCycleState();
                              setSelectedMarkets(SUPPORTED_MARKETS.slice(0, 6).map((m) => m.symbol));
                            }}
                            className="font-sans font-bold text-[var(--ti-accent-primary)] hover:underline cursor-pointer"
                          >
                            Reset Cycle
                          </button>
                        </div>
                      )}
                    </div>

                    <div
                      className="rounded-xl border px-3 py-2.5"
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
                            <span>Auto-Fire Basket</span>
                          </div>
                          <p className="mt-0.5 text-[10.5px] text-[var(--ti-text-secondary)]">
                            {autoFire
                              ? `Firing armed markets every ${ autoFireSec }s automatically`
                              : "Off — press Fire manually below"}
                          </p>
                        </div>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={autoFire}
                          onClick={() => setAutoFire((v) => !v)}
                          className={`relative inline - flex h - 5 w - 9 shrink - 0 items - center rounded - full transition cursor - pointer ${
    autoFire ? "bg-[#FF5416]" : "bg-black/30"
  } `}
                        >
                          <span
                            className={`inline - block h - 3.5 w - 3.5 transform rounded - full bg - white transition ${
    autoFire ? "translate-x-4.5" : "translate-x-1"
  } `}
                          />
                        </button>
                      </div>

                      {autoFire && (
                        <div className="mt-2 flex items-center gap-1.5 border-t pt-1.5" style={{ borderColor: "var(--ti-border-subtle)" }}>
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
                                  autoFireSec === sec
                                    ? "#FF5416"
                                    : "var(--ti-bg-surface)",
                                color: autoFireSec === sec ? "#ffffff" : "var(--ti-text-secondary)",
                              }}
                            >
                              {sec}s
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Real Account Confirmation */}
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

                  {/* Primary Ember CTA */}
                  <button
                    type="button"
                    disabled={busy || selectedMarkets.length === 0}
                    onClick={() => void fireManualBasket(openConnectModal)}
                    className="flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6B35] via-[#FF5416] to-[#DC2626] py-3 text-sm font-extrabold text-white shadow-[0_10px_28px_-6px_rgba(255,84,22,0.55)] transition hover:brightness-110 disabled:opacity-50 cursor-pointer"
                  >
                    {busy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Zap className="h-4 w-4" />
                    )}
                    <span>
                      Fire {selectedMarkets.length} &times; {manualContractMeta.label} &middot; $
                      {totalBasketRisk.toFixed(2)}
                    </span>
                  </button>

                  {basketHistory[0] && (
                    <div
                      className="rounded-xl border p-3 text-[11px]"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      <div className="flex items-center justify-between font-bold text-[var(--ti-text-muted)] uppercase text-[10px]">
                        <span>Last Basket ({basketHistory[0].time})</span>
                        <span>
                          {basketHistory[0].wins}/{basketHistory[0].total} Won
                        </span>
                      </div>
                      <div className="mt-1 flex items-center justify-between font-mono-num font-extrabold">
                        <span className="text-[var(--ti-text-primary)]">
                          {basketHistory[0].contractLabel}
                        </span>
                        <span
                          style={{
                            color:
                              basketHistory[0].netProfit >= 0
                                ? "var(--ti-profit)"
                                : "var(--ti-danger)",
                          }}
                        >
                          {basketHistory[0].netProfit >= 0 ? "+" : ""}$
                          {basketHistory[0].netProfit.toFixed(2)}
                        </span>
                      </div>
                    </div>
                  )}

                  {lastResult && (
                    <div
                      className="rounded-xl border p-3 font-mono-num text-xs font-semibold"
                      style={{
                        borderColor:
                          lastResult.tone === "profit"
                            ? "var(--ti-profit)"
                            : lastResult.tone === "danger"
                              ? "var(--ti-danger)"
                              : "var(--ti-border-strong)",
                        backgroundColor:
                          lastResult.tone === "profit"
                            ? "var(--ti-profit-soft)"
                            : lastResult.tone === "danger"
                              ? "var(--ti-danger-soft)"
                              : "var(--ti-bg-elevated)",
                        color:
                          lastResult.tone === "profit"
                            ? "var(--ti-profit)"
                            : lastResult.tone === "danger"
                              ? "var(--ti-danger)"
                              : "var(--ti-text-primary)",
                      }}
                    >
                      {lastResult.text}
                    </div>
                  )}
                </div>
              )}
            </aside>
          </div>

          <TradeJournalPanel />
        </div>
      )}
    </WorkspaceShell>
  );
}
