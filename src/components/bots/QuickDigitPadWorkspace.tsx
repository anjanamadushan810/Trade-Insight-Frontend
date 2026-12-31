"use client";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import {
  Activity,
  ArrowLeft,
  Crosshair,
  Hand,
  Keyboard,
  Loader2,
  Minus,
  Plus,
  RotateCcw,
  ShieldAlert,
  Sparkles,
  Square,
  Zap,
} from "lucide-react";
import { executeInstantTrade, type ContractKind } from "@/services/botApi";
import {
  computeMaxFeasibleSteps,
  computeNextCumulativeRecoveryStake,
  getContractProfitFactor,
  getSuggestedMultiplier,
  MAX_DERIV_STAKE,
  MAX_RECOVERY_STEPS_UI,
} from "@/lib/recoveryMath";
import { useAuthStore } from "@/stores/authStore";
import { useConsoleStore } from "@/stores/consoleStore";
import { extractLastDigit } from "@/stores/tickStore";
import { WorkspaceShell } from "@/components/layout/WorkspaceShell";
import { SessionPnlHud } from "@/components/trading/SessionPnlHud";
import { SmartRecoveryControl } from "@/components/trading/SmartRecoveryControl";
import { HelpTipButton } from "@/components/trading/BotHelpModal";
import { BOT_HELP_TOPICS } from "@/components/trading/botHelpTopics";
import { TradeJournalPanel } from "@/components/trading/TradeJournalPanel";

const DERIV_PUBLIC_WS_URL =
  process.env.NEXT_PUBLIC_DERIV_WS_URL ||
  "wss://api.derivws.com/trading/v1/options/ws/public?l=en&brand=deriv";

type MarketGroup = "core12" | "jump";
type PadClickMode = "DIGITDIFF" | "DIGITMATCH";
type PadExecTab = "manual" | "auto";
type ManualTapBehavior = "instant" | "arm";
type AutoTargetMode = "DIGITDIFF" | "PARITY" | "DIGITMATCH";
type RecoveryStrategy = "fixed" | "martingale" | "anti_martingale";
type SampleWindow = 50 | 100 | 250;

interface ArmedMatrixSelection {
  symbol: string;
  shortName: string;
  contractType: ContractKind;
  barrier?: number;
  metricText?: string;
}

interface PadMarketMeta {
  symbol: string;
  shortName: string;
  fullName: string;
  tag: "VOL 2s" | "VOL 1s" | "DAILY" | "JUMP";
}

const CORE_12_MARKETS: PadMarketMeta[] = [
  { symbol: "R_10", shortName: "Vol 10", fullName: "Volatility 10 Index", tag: "VOL 2s" },
  { symbol: "R_25", shortName: "Vol 25", fullName: "Volatility 25 Index", tag: "VOL 2s" },
  { symbol: "R_50", shortName: "Vol 50", fullName: "Volatility 50 Index", tag: "VOL 2s" },
  { symbol: "R_75", shortName: "Vol 75", fullName: "Volatility 75 Index", tag: "VOL 2s" },
  { symbol: "R_100", shortName: "Vol 100", fullName: "Volatility 100 Index", tag: "VOL 2s" },
  { symbol: "1HZ10V", shortName: "Vol 10 (1s)", fullName: "Volatility 10 (1s) Index", tag: "VOL 1s" },
  { symbol: "1HZ25V", shortName: "Vol 25 (1s)", fullName: "Volatility 25 (1s) Index", tag: "VOL 1s" },
  { symbol: "1HZ50V", shortName: "Vol 50 (1s)", fullName: "Volatility 50 (1s) Index", tag: "VOL 1s" },
  { symbol: "1HZ75V", shortName: "Vol 75 (1s)", fullName: "Volatility 75 (1s) Index", tag: "VOL 1s" },
  { symbol: "1HZ100V", shortName: "Vol 100 (1s)", fullName: "Volatility 100 (1s) Index", tag: "VOL 1s" },
  { symbol: "RDBEAR", shortName: "Bear Index", fullName: "Bear Market Index", tag: "DAILY" },
  { symbol: "RDBULL", shortName: "Bull Index", fullName: "Bull Market Index", tag: "DAILY" },
];

const JUMP_MARKETS: PadMarketMeta[] = [
  { symbol: "JD10", shortName: "Jump 10", fullName: "Jump 10 Index", tag: "JUMP" },
  { symbol: "JD25", shortName: "Jump 25", fullName: "Jump 25 Index", tag: "JUMP" },
  { symbol: "JD50", shortName: "Jump 50", fullName: "Jump 50 Index", tag: "JUMP" },
  { symbol: "JD75", shortName: "Jump 75", fullName: "Jump 75 Index", tag: "JUMP" },
  { symbol: "JD100", shortName: "Jump 100", fullName: "Jump 100 Index", tag: "JUMP" },
];

interface LiveMarketBuffer {
  spot: number | null;
  pipSize: number;
  digits: number[];
  lastDigit: number | null;
  lastTickAt: number;
  hydrated: boolean;
}

interface PadTradeLog {
  id: string | number;
  time: string;
  market: string;
  shortMarket: string;
  contractLabel: string;
  stake: number;
  payout: number;
  profit: number;
  won: boolean;
}

interface PadActivityEntry {
  id: number;
  time: string;
  text: string;
  tone: "info" | "win" | "loss" | "warn";
}

export function QuickDigitPadWorkspace() {
  const user = useAuthStore((s) => s.user);
  const activeBalance = useAuthStore((s) => s.activeBalance);
  const addConsoleEntry = useConsoleStore((s) => s.addEntry);

  const [marketGroup, setMarketGroup] = useState<MarketGroup>("core12");
  const [execTab, setExecTab] = useState<PadExecTab>("manual");
  const [manualTapBehavior, setManualTapBehavior] = useState<ManualTapBehavior>("instant");
  const [armedTile, setArmedTile] = useState<ArmedMatrixSelection | null>(null);
  const [autoTargetMode, setAutoTargetMode] = useState<AutoTargetMode>("DIGITDIFF");
  const [autoIntervalMs, setAutoIntervalMs] = useState<number>(2400);
  const [clickMode, setClickMode] = useState<PadClickMode>("DIGITDIFF");
  const [sampleWindow, setSampleWindow] = useState<SampleWindow>(100);
  const [durationTicks, setDurationTicks] = useState<number>(1);
  const [stakeInput, setStakeInput] = useState<string>("1");
  const [tpInput, setTpInput] = useState<string>("25");
  const [slInput, setSlInput] = useState<string>("25");

  const [strategy, setStrategy] = useState<RecoveryStrategy>("martingale");
  const [multInput, setMultInput] = useState<string>("11.42");
  const [autoMatchMult, setAutoMatchMult] = useState<boolean>(true);
  const [maxStepsInput, setMaxStepsInput] = useState<string>("4");
  const [confirmReal, setConfirmReal] = useState<boolean>(false);

  const [buffers, setBuffers] = useState<Record<string, LiveMarketBuffer>>({});
  const [wsConnected, setWsConnected] = useState<boolean>(false);
  const [sessionPnl, setSessionPnl] = useState<number>(0);
  const [cumLoss, setCumLoss] = useState<number>(0);
  const [recoveryStep, setRecoveryStep] = useState<number>(0);
  const [currentStake, setCurrentStake] = useState<number>(1);
  const [autoSniping, setAutoSniping] = useState<boolean>(false);
  const [haltReason, setHaltReason] = useState<string | null>(null);
  const [executingKey, setExecutingKey] = useState<string | null>(null);
  const [hoverCell, setHoverCell] = useState<{ symbol: string; col: string } | null>(null);

  const [rightTab, setRightTab] = useState<"activity" | "trades">("activity");
  const [recentTrades, setRecentTrades] = useState<PadTradeLog[]>([]);
  const [activityLogs, setActivityLogs] = useState<PadActivityEntry[]>([
    {
      id: 1,
      time: "READY",
      text: "Staggered multi-market stream initialized. Tap any 0–9 or Even/Odd tile to execute.",
      tone: "info",
    },
  ]);

  const openModalRef = useRef<(() => void) | null>(null);
  const inFlightRef = useRef<boolean>(false);
  const wasAutoSnipingRef = useRef<boolean>(false);
  const logSeqRef = useRef<number>(1);
  const stakeStateRef = useRef<{
    currentStake: number;
    cumLoss: number;
    step: number;
    sessionPnl: number;
  }>({
    currentStake: 1,
    cumLoss: 0,
    step: 0,
    sessionPnl: 0,
  });

  const activeMarkets = marketGroup === "core12" ? CORE_12_MARKETS : JUMP_MARKETS;
  const isReal = user?.active_account?.account_type === "real";

  const baseStake = Math.max(0.35, Math.round((Number(stakeInput) || 1) * 100) / 100);
  const targetProfit = Math.max(0.5, Number(tpInput) || 25);
  const stopLoss = Math.max(0.35, Number(slInput) || 25);
  const activeContractForCalc: ContractKind =
    execTab === "auto"
      ? autoTargetMode === "PARITY"
        ? "DIGITEVEN"
        : autoTargetMode
      : armedTile?.contractType ?? clickMode;
  const profitFactor = getContractProfitFactor(activeContractForCalc);
  const suggestedMult = getSuggestedMultiplier(profitFactor);
  const activeCustomMult = Math.max(1.0, Math.min(50, Number(multInput) || suggestedMult));
  const activeUseExact =
    strategy === "martingale" && (autoMatchMult || activeCustomMult >= suggestedMult - 0.05);
  const requestedMaxSteps = Math.max(
    1,
    Math.min(MAX_RECOVERY_STEPS_UI, Math.round(Number(maxStepsInput) || 4))
  );
  const maxSteps =
    strategy === "martingale"
      ? Math.min(
        requestedMaxSteps,
        computeMaxFeasibleSteps(
          baseStake,
          activeCustomMult,
          profitFactor,
          activeUseExact,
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
    if (wasAutoSnipingRef.current && !autoSniping) {
      setTpInput("25");
      setSlInput("25");
    }
    wasAutoSnipingRef.current = autoSniping;
  }, [autoSniping]);

  // Keep active currentStake synced when baseStake or contract changes cleanly
  useEffect(() => {
    if (stakeStateRef.current.step === 0 || stakeStateRef.current.cumLoss === 0) {
      stakeStateRef.current.currentStake = baseStake;
      setCurrentStake(baseStake);
    } else if (activeUseExact) {
      const synced = computeNextCumulativeRecoveryStake(
        baseStake,
        stakeStateRef.current.cumLoss,
        profitFactor,
        MAX_DERIV_STAKE
      );
      stakeStateRef.current.currentStake = synced;
      setCurrentStake(synced);
    }
  }, [baseStake, activeUseExact, profitFactor]);

  const pushLog = useCallback((text: string, tone: PadActivityEntry["tone"] = "info") => {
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
  }, []);

  // Dedicated staggered Deriv public WS multiplexer (prevents ticks_history_expensive rate limits)
  useEffect(() => {
    let cancelled = false;
    let ws: WebSocket | null = null;
    let queueTimer: ReturnType<typeof setTimeout> | null = null;
    let pingTimer: ReturnType<typeof setInterval> | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;

    const symbols = activeMarkets.map((m) => m.symbol);
    let pendingQueue = [...symbols];
    let awaitingHistoryAck = false;

    const sendNextHistory = () => {
      if (cancelled || !ws || ws.readyState !== WebSocket.OPEN) return;
      if (pendingQueue.length === 0) return;
      const nextSym = pendingQueue[0];
      awaitingHistoryAck = true;
      ws.send(
        JSON.stringify({
          ticks_history: nextSym,
          adjust_start_time: 1,
          count: 250,
          end: "latest",
          style: "ticks",
          subscribe: 1,
        })
      );
    };

    const scheduleNext = (delayMs: number) => {
      if (queueTimer) clearTimeout(queueTimer);
      queueTimer = setTimeout(() => {
        sendNextHistory();
      }, delayMs);
    };

    const connect = () => {
      if (cancelled) return;
      pendingQueue = [...symbols];
      ws = new WebSocket(DERIV_PUBLIC_WS_URL);

      ws.onopen = () => {
        if (cancelled) return;
        setWsConnected(true);
        pushLog(`Streaming ${symbols.length} synthetic markets with staggered rate-safe hydration.`, "info");
        scheduleNext(80);
        pingTimer = setInterval(() => {
          if (ws?.readyState === WebSocket.OPEN) {
            ws.send(JSON.stringify({ ping: 1 }));
          }
        }, 25000);
      };

      ws.onmessage = (evt) => {
        if (cancelled) return;
        try {
          const msg = JSON.parse(evt.data);
          if (msg.error) {
            const reqSym = msg.echo_req?.ticks_history as string | undefined;
            if (reqSym && msg.error.code === "RateLimit") {
              awaitingHistoryAck = false;
              scheduleNext(1400);
              return;
            }
            if (reqSym) {
              if (pendingQueue[0] === reqSym) pendingQueue.shift();
              awaitingHistoryAck = false;
              scheduleNext(300);
            }
            return;
          }

          if (msg.msg_type === "history" && msg.history?.prices && msg.echo_req?.ticks_history) {
            const sym = String(msg.echo_req.ticks_history);
            const pipSize = Number(msg.pip_size ?? 2);
            const prices: number[] = msg.history.prices.map((p: string | number) => Number(p));
            const digits = prices.map((q) => extractLastDigit(q, pipSize));
            const lastSpot = prices[prices.length - 1] ?? null;
            const lastDigit = digits[digits.length - 1] ?? null;

            setBuffers((prev) => ({
              ...prev,
              [sym]: {
                spot: lastSpot,
                pipSize,
                digits: digits.slice(-500),
                lastDigit,
                lastTickAt: Date.now(),
                hydrated: true,
              },
            }));

            if (pendingQueue[0] === sym) {
              pendingQueue.shift();
            }
            awaitingHistoryAck = false;
            if (pendingQueue.length > 0) {
              scheduleNext(260);
            }
            return;
          }

          if (msg.msg_type === "tick" && msg.tick?.symbol) {
            const sym = String(msg.tick.symbol);
            const quote = Number(msg.tick.quote);
            const pipSize = Number(msg.tick.pip_size ?? 2);
            const digit = extractLastDigit(quote, pipSize);

            setBuffers((prev) => {
              const cur = prev[sym];
              const nextDigits = cur ? [...cur.digits.slice(-499), digit] : [digit];
              return {
                ...prev,
                [sym]: {
                  spot: quote,
                  pipSize,
                  digits: nextDigits,
                  lastDigit: digit,
                  lastTickAt: Date.now(),
                  hydrated: cur?.hydrated ?? nextDigits.length >= 20,
                },
              };
            });

            if (awaitingHistoryAck && pendingQueue[0] === sym) {
              pendingQueue.shift();
              awaitingHistoryAck = false;
              if (pendingQueue.length > 0) scheduleNext(260);
            }
          }
        } catch {
          // ignore malformed frames
        }
      };

      ws.onclose = () => {
        if (cancelled) return;
        setWsConnected(false);
        if (pingTimer) clearInterval(pingTimer);
        if (queueTimer) clearTimeout(queueTimer);
        reconnectTimer = setTimeout(connect, 2200);
      };
    };

    connect();

    return () => {
      cancelled = true;
      setWsConnected(false);
      if (pingTimer) clearInterval(pingTimer);
      if (queueTimer) clearTimeout(queueTimer);
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (ws) {
        ws.onclose = null;
        ws.close();
      }
    };
  }, [activeMarkets, pushLog]);

  // Compute heatmap rows across active markets for current sample window
  const heatmapRows = useMemo(() => {
    return activeMarkets.map((meta) => {
      const buf = buffers[meta.symbol];
      const windowDigits = (buf?.digits ?? []).slice(-sampleWindow);
      const count = windowDigits.length;

      const counts = Array.from({ length: 10 }, () => 0);
      let evenCount = 0;
      for (const d of windowDigits) {
        if (d >= 0 && d <= 9) counts[d] += 1;
        if (d % 2 === 0) evenCount += 1;
      }

      const pcts = counts.map((c) => (count > 0 ? Math.round((c / count) * 100) : null));
      const validPcts = pcts.filter((v): v is number => v !== null);
      const minPct = validPcts.length > 0 ? Math.min(...validPcts) : 0;
      const maxPct = validPcts.length > 0 ? Math.max(...validPcts) : 0;
      const evenPct = count > 0 ? Math.round((evenCount / count) * 100) : null;
      const oddPct = evenPct !== null ? 100 - evenPct : null;

      return {
        meta,
        spot: buf?.spot ?? null,
        pipSize: buf?.pipSize ?? 2,
        lastDigit: buf?.lastDigit ?? null,
        sampleCount: count,
        pcts,
        minPct,
        maxPct,
        evenPct,
        oddPct,
      };
    });
  }, [activeMarkets, buffers, sampleWindow]);

  const syncedCount = heatmapRows.filter((r) => r.sampleCount >= 20).length;

  // Smart "Top Edge Radar" picks across all live markets
  const topRadarPicks = useMemo(() => {
    const picks: Array<{
      id: string;
      symbol: string;
      shortName: string;
      contractType: ContractKind;
      barrier?: number;
      label: string;
      metricText: string;
      score: number;
      tone: "emerald" | "flame" | "cyan";
    }> = [];

    let bestDiff: (typeof picks)[number] | null = null;
    let bestMatch: (typeof picks)[number] | null = null;
    let bestParity: (typeof picks)[number] | null = null;

    for (const row of heatmapRows) {
      if (row.sampleCount < 25) continue;
      row.pcts.forEach((pct, digit) => {
        if (pct === null) return;
        const diffScore = 20 - pct;
        if (!bestDiff || diffScore > bestDiff.score) {
          bestDiff = {
            id: `diff-${row.meta.symbol}-${digit}`,
            symbol: row.meta.symbol,
            shortName: row.meta.shortName,
            contractType: "DIGITDIFF",
            barrier: digit,
            label: `${row.meta.shortName} · Diff ${digit}`,
            metricText: `${pct}% freq`,
            score: diffScore,
            tone: "emerald",
          };
        }
        if (!bestMatch || pct > bestMatch.score) {
          bestMatch = {
            id: `match-${row.meta.symbol}-${digit}`,
            symbol: row.meta.symbol,
            shortName: row.meta.shortName,
            contractType: "DIGITMATCH",
            barrier: digit,
            label: `${row.meta.shortName} · Match ${digit}`,
            metricText: `${pct}% hot`,
            score: pct,
            tone: "flame",
          };
        }
      });

      if (row.evenPct !== null && row.oddPct !== null) {
        const dominantType: ContractKind = row.evenPct >= row.oddPct ? "DIGITEVEN" : "DIGITODD";
        const dominantPct = Math.max(row.evenPct, row.oddPct);
        if (!bestParity || dominantPct > bestParity.score) {
          bestParity = {
            id: `parity-${row.meta.symbol}`,
            symbol: row.meta.symbol,
            shortName: row.meta.shortName,
            contractType: dominantType,
            label: `${row.meta.shortName} · ${dominantType === "DIGITEVEN" ? "EVEN" : "ODD"}`,
            metricText: `${dominantPct}% bias`,
            score: dominantPct,
            tone: "cyan",
          };
        }
      }
    }

    if (bestDiff) picks.push(bestDiff);
    if (bestParity) picks.push(bestParity);
    if (bestMatch) picks.push(bestMatch);
    return picks;
  }, [heatmapRows]);

  const executeTileTrade = useCallback(
    async (
      symbol: string,
      shortName: string,
      contractType: ContractKind,
      barrier?: number,
      cellMetric?: string
    ) => {
      if (inFlightRef.current) return;
      if (!user) {
        setAutoSniping(false);
        openModalRef.current?.();
        return;
      }
      const parsedStakeInput = Number(stakeInput);
      if (Number.isNaN(parsedStakeInput) || parsedStakeInput < 0.35) {
        setAutoSniping(false);
        pushLog("Base Stake must be at least $0.35.", "warn");
        return;
      }
      if (isReal && !confirmReal) {
        setAutoSniping(false);
        pushLog("Confirm real-account execution checkbox in Risk Guard first.", "warn");
        return;
      }
      if (haltReason) {
        setAutoSniping(false);
        pushLog(`Session halted (${haltReason}). Reset Session to continue trading.`, "warn");
        return;
      }

      const factor = getContractProfitFactor(contractType, barrier);
      const tileSuggestedMult = getSuggestedMultiplier(factor);
      const customMult = Math.max(1.0, Math.min(50, Number(multInput) || tileSuggestedMult));
      const useExact =
        strategy === "martingale" && (autoMatchMult || customMult >= tileSuggestedMult - 0.05);

      let stakeToUse = stakeStateRef.current.currentStake;
      if (strategy === "martingale" && stakeStateRef.current.cumLoss > 0 && useExact) {
        stakeToUse = computeNextCumulativeRecoveryStake(
          baseStake,
          stakeStateRef.current.cumLoss,
          factor
        );
      }
      stakeToUse = Math.min(
        MAX_DERIV_STAKE,
        Math.max(0.35, Math.round(stakeToUse * 100) / 100)
      );

      const key = `${symbol}:${contractType}:${barrier ?? "parity"}`;
      inFlightRef.current = true;
      setExecutingKey(key);

      const contractLabel =
        contractType === "DIGITDIFF"
          ? `Differs ${barrier}`
          : contractType === "DIGITMATCH"
            ? `Matches ${barrier}`
            : contractType === "DIGITEVEN"
              ? "Even"
              : "Odd";

      try {
        const trade = await executeInstantTrade({
          market: symbol,
          contract_type: contractType,
          stake: stakeToUse,
          duration: durationTicks,
          duration_unit: "t",
          barrier: barrier !== undefined ? String(barrier) : undefined,
          sim_payout_factor: factor,
          confirm_real: isReal ? confirmReal : false,
          bot_slug: "digit-pad",
        });

        const won = trade.status === "won";
        const nextPnl = Math.round((stakeStateRef.current.sessionPnl + trade.profit) * 100) / 100;
        let nextCumLoss = won
          ? 0
          : Math.round((stakeStateRef.current.cumLoss + stakeToUse) * 100) / 100;

        let nextStep = stakeStateRef.current.step;
        let nextStake = baseStake;
        if (strategy === "fixed") {
          nextStep = 0;
          nextCumLoss = 0;
        } else if (strategy === "martingale") {
          if (won) {
            nextStep = 0;
            nextCumLoss = 0;
          } else if (nextStep + 1 > maxSteps) {
            nextStep = 0;
            nextCumLoss = 0;
            nextStake = baseStake;
            pushLog(
              `Max Recovery Step (${maxSteps}) reached — stake reset safely to Base $${baseStake.toFixed(2)}.`,
              "warn"
            );
          } else {
            nextStep += 1;
            if (useExact) {
              nextStake = computeNextCumulativeRecoveryStake(
                baseStake,
                nextCumLoss,
                factor,
                MAX_DERIV_STAKE
              );
            } else {
              nextStake = Math.min(
                MAX_DERIV_STAKE,
                Math.round(stakeToUse * customMult * 100) / 100
              );
            }
          }
        } else {
          if (!won || nextStep + 1 > maxSteps) {
            nextStep = 0;
            nextCumLoss = 0;
          } else {
            nextStep += 1;
            nextStake = Math.min(
              MAX_DERIV_STAKE,
              Math.round(stakeToUse * customMult * 100) / 100
            );
          }
        }

        stakeStateRef.current = {
          sessionPnl: nextPnl,
          cumLoss: nextCumLoss,
          step: nextStep,
          currentStake: nextStake,
        };

        setSessionPnl(nextPnl);
        setCumLoss(nextCumLoss);
        setRecoveryStep(nextStep);
        setCurrentStake(nextStake);

        setRecentTrades((prev) => [
          {
            id: trade.id,
            time: new Date().toLocaleTimeString([], { hour12: false }),
            market: symbol,
            shortMarket: shortName,
            contractLabel,
            stake: stakeToUse,
            payout: trade.payout,
            profit: trade.profit,
            won,
          },
          ...prev.slice(0, 49),
        ]);

        const tagNote = cellMetric ? ` (${cellMetric})` : "";
        pushLog(
          `${won ? "WON" : "LOST"} ${shortName} · ${contractLabel}${tagNote} · $${stakeToUse.toFixed(
            2
          )} -> ${trade.profit >= 0 ? "+" : "-"}$${Math.abs(trade.profit).toFixed(2)}`,
          won ? "win" : "loss"
        );

        addConsoleEntry({
          level: won ? "success" : "warn",
          category: "trades",
          message: `[Quick Digit Pad] ${shortName} ${contractLabel} -> ${won ? "WON" : "LOST"
            } (${trade.profit >= 0 ? "+" : ""}$${trade.profit.toFixed(2)})`,
        });

        if (nextPnl >= targetProfit) {
          setAutoSniping(false);
          setHaltReason(`Target Profit (+$${targetProfit.toFixed(2)}) reached`);
          pushLog(`Target Profit (+$${targetProfit.toFixed(2)}) reached! Pad paused.`, "win");
        } else if (nextPnl <= -Math.abs(stopLoss)) {
          setAutoSniping(false);
          setHaltReason(`Stop Loss (-$${stopLoss.toFixed(2)}) triggered`);
          pushLog(`Stop Loss (-$${stopLoss.toFixed(2)}) reached. Pad halted safely.`, "warn");
        }
      } catch (err) {
        setAutoSniping(false);
        pushLog(err instanceof Error ? err.message : "Quick Digit Pad execution error", "warn");
      } finally {
        inFlightRef.current = false;
        setExecutingKey(null);
      }
    },
    [
      user,
      isReal,
      confirmReal,
      haltReason,
      stakeInput,
      multInput,
      strategy,
      autoMatchMult,
      baseStake,
      durationTicks,
      maxSteps,
      targetProfit,
      stopLoss,
      pushLog,
      addConsoleEntry,
    ]
  );

  // Optional hands-free Auto Best-Edge Sniper
  const autoSnipeRef = useRef<(() => void) | null>(null);
  autoSnipeRef.current = () => {
    if (!autoSniping || haltReason) return;
    const pick =
      autoTargetMode === "PARITY"
        ? topRadarPicks.find(
          (p) => p.contractType === "DIGITEVEN" || p.contractType === "DIGITODD"
        )
        : topRadarPicks.find((p) => p.contractType === autoTargetMode);
    if (!pick) return;
    void executeTileTrade(
      pick.symbol,
      pick.shortName,
      pick.contractType,
      pick.barrier,
      pick.metricText
    );
  };

  useEffect(() => {
    if (!autoSniping) return;
    autoSnipeRef.current?.();
    const timer = setInterval(() => {
      autoSnipeRef.current?.();
    }, autoIntervalMs);
    return () => clearInterval(timer);
  }, [autoSniping, autoIntervalMs]);

  function handleMatrixCellClick(selection: ArmedMatrixSelection) {
    setArmedTile(selection);
    if (execTab === "manual" && manualTapBehavior === "arm") {
      return;
    }
    void executeTileTrade(
      selection.symbol,
      selection.shortName,
      selection.contractType,
      selection.barrier,
      selection.metricText
    );
  }

  function handleResetSession() {
    setAutoSniping(false);
    setHaltReason(null);
    stakeStateRef.current = {
      sessionPnl: 0,
      cumLoss: 0,
      step: 0,
      currentStake: baseStake,
    };
    setSessionPnl(0);
    setCumLoss(0);
    setRecoveryStep(0);
    setCurrentStake(baseStake);
    setRecentTrades([]);
    pushLog("Session reset. Stake returned to base $" + baseStake.toFixed(2), "info");
  }

  function handleResetRecoveryOnly() {
    stakeStateRef.current = {
      ...stakeStateRef.current,
      cumLoss: 0,
      step: 0,
      currentStake: baseStake,
    };
    setCumLoss(0);
    setRecoveryStep(0);
    setCurrentStake(baseStake);
    pushLog("Recovery cycle cleared -> Next stake $" + baseStake.toFixed(2), "info");
  }

  return (
    <WorkspaceShell>
      {({ openConnectModal }) => {
        openModalRef.current = openConnectModal;
        return (
          <div className="space-y-5">
            {/* Top Bot Header + Luminous Session HUD */}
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
                    <Keyboard className="h-5 w-5 text-[var(--ti-accent-primary)]" />
                    <h1 className="text-xl font-extrabold tracking-tight">Quick Digit Pad</h1>
                    <HelpTipButton topic={BOT_HELP_TOPICS.quickDigitPad} label="How it works" />
                    <span
                      className="rounded-md px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide"
                      style={{
                        backgroundColor: "var(--ti-accent-glow)",
                        color: "var(--ti-accent-primary)",
                      }}
                    >
                      MULTI-MARKET PROBABILITY MATRIX
                    </span>
                  </div>
                  <p className="text-xs text-[var(--ti-text-secondary)]">
                    Live {activeMarkets.length}-market 0–9 &amp; Even/Odd heatmap. Click any cell to fire instantly or run Auto-Edge Sniper.
                  </p>
                </div>
              </div>

              <SessionPnlHud
                botSlug="digit-pad"
                botTitle="Quick Digit Pad"
                sessionPnl={sessionPnl}
                balance={activeBalance}
                connected={Boolean(user)}
                isAutoRunning={autoSniping}
              />
            </div>

            {/* Slim Matrix Scanner Strip (Markets · Live Status · Top Radar Picks) */}
            <div
              className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border px-3.5 py-2.5 shadow-sm text-[11px]"
              style={{
                borderColor: "var(--ti-border-subtle)",
                backgroundColor: "var(--ti-bg-surface)",
              }}
            >
              <div className="flex flex-wrap items-center gap-3">
                <div
                  className="inline-flex rounded-xl border p-0.5"
                  style={{
                    borderColor: "var(--ti-border-subtle)",
                    backgroundColor: "var(--ti-bg-elevated)",
                  }}
                >
                  {(
                    [
                      { id: "core12", label: "Vol 10–100 & Bear/Bull (12)" },
                      { id: "jump", label: "Jump Indices (5)" },
                    ] as const
                  ).map((g) => (
                    <button
                      key={g.id}
                      type="button"
                      disabled={autoSniping}
                      onClick={() => {
                        setArmedTile(null);
                        setMarketGroup(g.id);
                      }}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition cursor-pointer disabled:opacity-50 ${marketGroup === g.id
                        ? "bg-[var(--ti-bg-surface)] text-[var(--ti-text-primary)] shadow-sm"
                        : "text-[var(--ti-text-muted)] hover:text-[var(--ti-text-primary)]"
                        }`}
                    >
                      {g.label}
                    </button>
                  ))}
                </div>

                <span className="inline-flex items-center gap-1.5 font-mono-num font-bold">
                  <span
                    className={`h-2 w-2 rounded-full ${wsConnected ? "animate-pulse bg-emerald-400" : "bg-amber-400"
                      }`}
                  />
                  <span className="text-[var(--ti-text-secondary)]">
                    {syncedCount}/{activeMarkets.length} Live
                  </span>
                </span>

                <span className="inline-flex items-center gap-1.5 text-[var(--ti-text-secondary)]">
                  <span className="h-2.5 w-2.5 rounded-sm border border-emerald-400 bg-emerald-500/25" />
                  <span>
                    {clickMode === "DIGITDIFF" ? "Coldest (Best Differs)" : "Coldest (Low Match)"}
                  </span>
                </span>

                <span className="inline-flex items-center gap-1.5 text-[var(--ti-text-secondary)]">
                  <span className="h-2.5 w-2.5 rounded-sm border border-[#FF5416] bg-[#FF5416]/25" />
                  <span>
                    {clickMode === "DIGITDIFF"
                      ? "Hottest (Avoid Differs)"
                      : "Hottest (Best Match)"}
                  </span>
                </span>

                <span
                  className="inline-flex items-center gap-1.5 rounded-lg border px-2 py-0.5 font-mono-num font-extrabold"
                  style={{
                    borderColor:
                      recoveryStep > 0 ? "var(--ti-warning)" : "var(--ti-border-subtle)",
                    backgroundColor:
                      recoveryStep > 0 ? "var(--ti-warning-soft)" : "var(--ti-bg-elevated)",
                    color: recoveryStep > 0 ? "var(--ti-warning)" : "var(--ti-text-primary)",
                  }}
                >
                  <span>
                    {clickMode === "DIGITDIFF" ? "Differs" : "Matches"} &middot;{" "}
                    {sampleWindow}T &middot; ${currentStake.toFixed(2)}
                  </span>
                  {recoveryStep > 0 && (
                    <button
                      type="button"
                      onClick={handleResetRecoveryOnly}
                      className="underline hover:opacity-80 cursor-pointer"
                    >
                      Reset
                    </button>
                  )}
                </span>
              </div>

              {/* Top 1-Click Radar Picks */}
              {topRadarPicks.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  <span className="inline-flex items-center gap-1 text-[10px] font-bold uppercase text-[var(--ti-text-muted)]">
                    <Crosshair className="h-3 w-3 text-[var(--ti-accent-primary)]" />
                    <span>Top Picks:</span>
                  </span>
                  {topRadarPicks.map((pick) => (
                    <button
                      key={pick.id}
                      type="button"
                      disabled={Boolean(executingKey) || autoSniping}
                      onClick={() =>
                        handleMatrixCellClick({
                          symbol: pick.symbol,
                          shortName: pick.shortName,
                          contractType: pick.contractType,
                          barrier: pick.barrier,
                          metricText: pick.metricText,
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-[10.5px] font-bold transition hover:-translate-y-0.5 disabled:opacity-50 cursor-pointer"
                      style={{
                        borderColor:
                          pick.tone === "emerald"
                            ? "var(--ti-profit)"
                            : pick.tone === "flame"
                              ? "#FF5416"
                              : "#06B6D4",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      <span className="text-[var(--ti-text-primary)]">{pick.label}</span>
                      <span
                        className="font-mono-num font-extrabold"
                        style={{
                          color:
                            pick.tone === "emerald"
                              ? "var(--ti-profit)"
                              : pick.tone === "flame"
                                ? "#FF5416"
                                : "#06B6D4",
                        }}
                      >
                        {pick.metricText}
                      </span>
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
                  <span>
                    {haltReason} — Clicks are locked safely until you reset the session.
                  </span>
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

            {/* Main Interactive 13-Column Heatmap Matrix */}
            <div
              className="overflow-hidden rounded-2xl border shadow-sm"
              style={{
                borderColor: "var(--ti-border-subtle)",
                backgroundColor: "var(--ti-bg-surface)",
              }}
            >
              <div className="overflow-x-auto">
                <table className="w-full min-w-[920px] border-collapse text-center">
                  <thead>
                    <tr
                      className="border-b text-[11px] font-extrabold uppercase tracking-wider"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-elevated)",
                        color: "var(--ti-text-secondary)",
                      }}
                    >
                      <th className="px-3 py-2.5 text-left w-[195px]">
                        Market &middot; Live Tick
                      </th>
                      {[0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map((d) => {
                        const isColHovered = hoverCell?.col === String(d);
                        return (
                          <th
                            key={d}
                            className={`px-1 py-2.5 font-mono-num text-xs transition ${isColHovered ? "text-[#FF5416] bg-[#FF5416]/10" : ""
                              }`}
                          >
                            {d}
                          </th>
                        );
                      })}
                      <th
                        className={`px-2 py-2.5 text-xs transition ${hoverCell?.col === "EVEN" ? "text-cyan-400 bg-cyan-500/10" : "text-cyan-400"
                          }`}
                      >
                        EVEN %
                      </th>
                      <th
                        className={`px-2 py-2.5 text-xs transition ${hoverCell?.col === "ODD" ? "text-amber-400 bg-amber-500/10" : "text-amber-400"
                          }`}
                      >
                        ODD %
                      </th>
                    </tr>
                  </thead>

                  <tbody className="divide-y" style={{ borderColor: "var(--ti-border-subtle)" }}>
                    {heatmapRows.map((row) => {
                      const isRowHovered = hoverCell?.symbol === row.meta.symbol;
                      const isReady = row.sampleCount >= 20;

                      return (
                        <tr
                          key={row.meta.symbol}
                          className={`transition ${isRowHovered ? "bg-[var(--ti-bg-elevated)]/60" : ""
                            }`}
                        >
                          {/* Market Identity + Live Spot & Last Digit */}
                          <td className="px-3 py-2 text-left">
                            <div className="flex items-center justify-between gap-2">
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <span className="truncate text-xs font-extrabold text-[var(--ti-text-primary)]">
                                    {row.meta.shortName}
                                  </span>
                                  <span
                                    className="rounded px-1 py-0.5 text-[8.5px] font-bold uppercase text-[var(--ti-text-muted)]"
                                    style={{ backgroundColor: "var(--ti-bg-elevated)" }}
                                  >
                                    {row.meta.tag}
                                  </span>
                                </div>
                                <div className="font-mono-num mt-0.5 text-[10px] text-[var(--ti-text-muted)]">
                                  {row.spot !== null
                                    ? row.spot.toFixed(row.pipSize)
                                    : "Syncing..."}
                                </div>
                              </div>

                              <span
                                className="font-mono-num inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg border text-xs font-black"
                                style={{
                                  borderColor: "var(--ti-border-strong)",
                                  backgroundColor: "var(--ti-bg-elevated)",
                                  color: "var(--ti-accent-primary)",
                                }}
                                title="Latest live last digit"
                              >
                                {row.lastDigit !== null ? row.lastDigit : "·"}
                              </span>
                            </div>
                          </td>

                          {/* 0-9 Interactive Probability Cells */}
                          {row.pcts.map((pct, digit) => {
                            const cellKey = `${row.meta.symbol}:${clickMode}:${digit}`;
                            const isFiring = executingKey === cellKey;
                            const isMin = isReady && pct !== null && pct === row.minPct;
                            const isMax = isReady && pct !== null && pct === row.maxPct;
                            const isBestEdge =
                              clickMode === "DIGITDIFF" ? isMin : isMax;
                            const isDangerEdge =
                              clickMode === "DIGITDIFF" ? isMax : isMin;
                            const isLastPrinted = row.lastDigit === digit;

                            return (
                              <td key={digit} className="p-1">
                                <button
                                  type="button"
                                  disabled={!isReady || Boolean(executingKey)}
                                  onMouseEnter={() =>
                                    setHoverCell({
                                      symbol: row.meta.symbol,
                                      col: String(digit),
                                    })
                                  }
                                  onMouseLeave={() => setHoverCell(null)}
                                  onClick={() =>
                                    handleMatrixCellClick({
                                      symbol: row.meta.symbol,
                                      shortName: row.meta.shortName,
                                      contractType: clickMode,
                                      barrier: digit,
                                      metricText: pct !== null ? `${pct}%` : undefined,
                                    })
                                  }
                                  title={
                                    isReady
                                      ? `${execTab === "manual" && manualTapBehavior === "arm"
                                        ? "Select"
                                        : "Fire"
                                      } ${row.meta.shortName} · ${clickMode === "DIGITDIFF" ? "Differs" : "Matches"
                                      } ${digit} (${pct}%) @ $${currentStake.toFixed(2)}`
                                      : "Loading tick history..."
                                  }
                                  className={`relative flex h-9 w-full items-center justify-center rounded-xl border font-mono-num text-xs font-extrabold transition cursor-pointer disabled:cursor-wait disabled:opacity-45 ${armedTile?.symbol === row.meta.symbol &&
                                    armedTile.contractType === clickMode &&
                                    armedTile.barrier === digit
                                    ? "ring-2 ring-[#FF5416] ring-offset-1 ring-offset-transparent"
                                    : hoverCell?.col === String(digit) && !isBestEdge && !isDangerEdge
                                      ? "border-[#FF5416]/50"
                                      : ""
                                    }`}
                                  style={
                                    isBestEdge
                                      ? {
                                        borderColor:
                                          clickMode === "DIGITDIFF"
                                            ? "var(--ti-profit)"
                                            : "#FF5416",
                                        backgroundColor:
                                          clickMode === "DIGITDIFF"
                                            ? "var(--ti-profit-soft)"
                                            : "var(--ti-accent-glow)",
                                        color:
                                          clickMode === "DIGITDIFF"
                                            ? "var(--ti-profit)"
                                            : "#FF5416",
                                      }
                                      : isDangerEdge
                                        ? {
                                          borderColor: "var(--ti-danger)",
                                          backgroundColor: "var(--ti-danger-soft)",
                                          color: "var(--ti-danger)",
                                        }
                                        : {
                                          borderColor: "var(--ti-border-subtle)",
                                          backgroundColor: "var(--ti-bg-elevated)",
                                          color: "var(--ti-text-primary)",
                                        }
                                  }
                                >
                                  {isFiring ? (
                                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                  ) : pct !== null ? (
                                    <span>{pct}%</span>
                                  ) : (
                                    <span className="text-[var(--ti-text-muted)]">·</span>
                                  )}

                                  {isLastPrinted && (
                                    <span
                                      className="absolute bottom-0.5 left-1/2 h-1 w-3 -translate-x-1/2 rounded-full bg-[var(--ti-accent-primary)]"
                                      title="Current last digit"
                                    />
                                  )}
                                  {isBestEdge && (
                                    <span
                                      className="absolute right-1 top-1 h-1.5 w-1.5 rounded-full"
                                      style={{
                                        backgroundColor:
                                          clickMode === "DIGITDIFF"
                                            ? "var(--ti-profit)"
                                            : "#FF5416",
                                      }}
                                    />
                                  )}
                                </button>
                              </td>
                            );
                          })}

                          {/* EVEN % Cell (Clickable DIGITEVEN trigger) */}
                          <td className="p-1">
                            <button
                              type="button"
                              disabled={!isReady || Boolean(executingKey)}
                              onMouseEnter={() =>
                                setHoverCell({ symbol: row.meta.symbol, col: "EVEN" })
                              }
                              onMouseLeave={() => setHoverCell(null)}
                              onClick={() =>
                                handleMatrixCellClick({
                                  symbol: row.meta.symbol,
                                  shortName: row.meta.shortName,
                                  contractType: "DIGITEVEN",
                                  metricText:
                                    row.evenPct !== null ? `Even ${row.evenPct}%` : undefined,
                                })
                              }
                              title={`${execTab === "manual" && manualTapBehavior === "arm"
                                ? "Select"
                                : "Fire"
                                } ${row.meta.shortName} · EVEN (${row.evenPct ?? "--"}%)`}
                              className={`relative flex h-9 w-full flex-col items-center justify-center overflow-hidden rounded-xl border font-mono-num text-xs font-extrabold transition cursor-pointer disabled:opacity-45 ${armedTile?.symbol === row.meta.symbol &&
                                armedTile.contractType === "DIGITEVEN"
                                ? "ring-2 ring-cyan-400"
                                : ""
                                }`}
                              style={{
                                borderColor:
                                  row.evenPct !== null && row.evenPct >= 56
                                    ? "#06B6D4"
                                    : "var(--ti-border-subtle)",
                                backgroundColor:
                                  row.evenPct !== null && row.evenPct >= 56
                                    ? "rgba(6, 182, 212, 0.14)"
                                    : "var(--ti-bg-elevated)",
                                color:
                                  row.evenPct !== null && row.evenPct >= 56
                                    ? "#22D3EE"
                                    : "var(--ti-text-primary)",
                              }}
                            >
                              {executingKey === `${row.meta.symbol}:DIGITEVEN:parity` ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <span>{row.evenPct !== null ? `${row.evenPct}%` : "·"}</span>
                              )}
                              {row.evenPct !== null && (
                                <span
                                  className="absolute bottom-0 left-0 h-0.5 bg-cyan-400/75"
                                  style={{ width: `${row.evenPct}%` }}
                                />
                              )}
                            </button>
                          </td>

                          {/* ODD % Cell (Clickable DIGITODD trigger) */}
                          <td className="p-1">
                            <button
                              type="button"
                              disabled={!isReady || Boolean(executingKey)}
                              onMouseEnter={() =>
                                setHoverCell({ symbol: row.meta.symbol, col: "ODD" })
                              }
                              onMouseLeave={() => setHoverCell(null)}
                              onClick={() =>
                                handleMatrixCellClick({
                                  symbol: row.meta.symbol,
                                  shortName: row.meta.shortName,
                                  contractType: "DIGITODD",
                                  metricText:
                                    row.oddPct !== null ? `Odd ${row.oddPct}%` : undefined,
                                })
                              }
                              title={`${execTab === "manual" && manualTapBehavior === "arm"
                                ? "Select"
                                : "Fire"
                                } ${row.meta.shortName} · ODD (${row.oddPct ?? "--"}%)`}
                              className={`relative flex h-9 w-full flex-col items-center justify-center overflow-hidden rounded-xl border font-mono-num text-xs font-extrabold transition cursor-pointer disabled:opacity-45 ${armedTile?.symbol === row.meta.symbol &&
                                armedTile.contractType === "DIGITODD"
                                ? "ring-2 ring-amber-400"
                                : ""
                                }`}
                              style={{
                                borderColor:
                                  row.oddPct !== null && row.oddPct >= 56
                                    ? "#F59E0B"
                                    : "var(--ti-border-subtle)",
                                backgroundColor:
                                  row.oddPct !== null && row.oddPct >= 56
                                    ? "rgba(245, 158, 11, 0.14)"
                                    : "var(--ti-bg-elevated)",
                                color:
                                  row.oddPct !== null && row.oddPct >= 56
                                    ? "#FBBF24"
                                    : "var(--ti-text-primary)",
                              }}
                            >
                              {executingKey === `${row.meta.symbol}:DIGITODD:parity` ? (
                                <Loader2 className="h-3.5 w-3.5 animate-spin" />
                              ) : (
                                <span>{row.oddPct !== null ? `${row.oddPct}%` : "·"}</span>
                              )}
                              {row.oddPct !== null && (
                                <span
                                  className="absolute bottom-0 left-0 h-0.5 bg-amber-400/75"
                                  style={{ width: `${row.oddPct}%` }}
                                />
                              )}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            {/* Bottom 2-Column Operations Deck: Risk & Smart Recovery + Live Signal Console */}
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
              {/* Left 5 Cols: Unified Execution Controls & Smart Recovery */}
              <div
                className="rounded-2xl border p-4 space-y-3.5 lg:col-span-5"
                style={{
                  borderColor: "var(--ti-border-subtle)",
                  backgroundColor: "var(--ti-bg-surface)",
                }}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-[var(--ti-accent-primary)]" />
                    <h2 className="text-sm font-extrabold">Execution Mode &amp; Smart Recovery</h2>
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
                    <span>Reset Session</span>
                  </button>
                </div>

                {/* Manual vs Auto Bot Mode Switch */}
                <div
                  className="grid grid-cols-2 gap-1 rounded-xl border p-1"
                  style={{
                    borderColor: "var(--ti-border-subtle)",
                    backgroundColor: "var(--ti-bg-elevated)",
                  }}
                >
                  <button
                    type="button"
                    disabled={autoSniping}
                    onClick={() => setExecTab("manual")}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold transition cursor-pointer disabled:opacity-60 ${execTab === "manual"
                      ? "bg-gradient-to-r from-[#FF6B35] to-[#FF5416] text-white shadow-sm"
                      : "text-[var(--ti-text-secondary)] hover:text-[var(--ti-text-primary)]"
                      }`}
                  >
                    <Hand className="h-3.5 w-3.5" />
                    <span>Manual Mode</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setExecTab("auto")}
                    className={`inline-flex items-center justify-center gap-1.5 rounded-lg py-2 text-xs font-extrabold transition cursor-pointer ${execTab === "auto"
                      ? "bg-gradient-to-r from-[#FF6B35] to-[#FF5416] text-white shadow-sm"
                      : "text-[var(--ti-text-secondary)] hover:text-[var(--ti-text-primary)]"
                      }`}
                  >
                    <Zap className="h-3.5 w-3.5" />
                    <span>Auto Bot</span>
                  </button>
                </div>

                {execTab === "manual" ? (
                  <div className="space-y-3">
                    {/* Click Contract Mode */}
                    <div>
                      <label className="mb-1 block text-[10.5px] font-semibold text-[var(--ti-text-secondary)]">
                        Matrix Digit Click Contract (0–9 Tiles)
                      </label>
                        <div className="grid grid-cols-2 gap-2">
                          {(
                            [
                              { id: "DIGITDIFF", label: "Digit Differs", payout: "+9.6%" },
                              { id: "DIGITMATCH", label: "Digit Matches", payout: "+800%" },
                            ] as const
                        ).map((m) => {
                                  const active = clickMode === m.id;
                                  return (
                                    <button
                                      key={m.id}
                                      type="button"
                                      onClick={() => setClickMode(m.id)}
                                      className={`flex items-center justify-between rounded-xl border px-3 py-2 text-xs font-extrabold transition cursor-pointer ${active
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
                          <span>{m.label}</span>
                          <span
                            className={`font-mono-num rounded px-1.5 py-0.5 text-[10px] font-bold ${active
                                ? "bg-white/20 text-white"
                                : "bg-[var(--ti-bg-surface)] text-[var(--ti-text-muted)]"
                              }`}
                          >
                            {m.payout}
                          </span>
                        </button>
                        );
                        })}
                      </div>
                    </div>

                    {/* Instant Tap vs Select & Confirm */}
                    <div>
                      <label className="mb-1 block text-[10.5px] font-semibold text-[var(--ti-text-secondary)]">
                        Manual Tap Behavior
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
                          onClick={() => setManualTapBehavior("instant")}
                          className={`rounded-lg py-1.5 text-[11px] font-bold transition cursor-pointer ${manualTapBehavior === "instant"
                            ? "bg-[var(--ti-accent-primary)] text-white"
                            : "text-[var(--ti-text-secondary)]"
                            }`}
                        >
                          Instant 1-Tap Buy
                        </button>
                        <button
                          type="button"
                          onClick={() => setManualTapBehavior("arm")}
                          className={`rounded-lg py-1.5 text-[11px] font-bold transition cursor-pointer ${manualTapBehavior === "arm"
                            ? "bg-[var(--ti-accent-primary)] text-white"
                            : "text-[var(--ti-text-secondary)]"
                            }`}
                        >
                          Select &amp; Confirm Buy
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="space-y-3">
                    <div>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <label className="block text-[10.5px] font-semibold text-[var(--ti-text-secondary)]">
                          Auto Sniper Target Strategy
                        </label>
                        <HelpTipButton
                          topic={BOT_HELP_TOPICS.quickDigitPad}
                          ariaLabel="Explain Auto Sniper Target Strategy"
                        />
                      </div>
                        <div className="grid grid-cols-3 gap-2">
                          {(
                            [
                              { id: "DIGITDIFF", label: "Best Differs", payout: "+9.6%" },
                              { id: "PARITY", label: "Even / Odd", payout: "+95%" },
                              { id: "DIGITMATCH", label: "Hot Matches", payout: "+800%" },
                            ] as const
                        ).map((opt) => {
                                  const active = autoTargetMode === opt.id;
                                  return (
                                    <button
                                      key={opt.id}
                                      type="button"
                                      disabled={autoSniping}
                                      onClick={() => {
                                        setAutoTargetMode(opt.id);
                                        if (opt.id !== "PARITY") setClickMode(opt.id);
                                      }}
                                      className={`flex flex-col items-center justify-center rounded-xl border px-2 py-2 transition cursor-pointer disabled:opacity-50 ${active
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
                          <span className="text-[11px] font-extrabold leading-tight">
                            {opt.label}
                          </span>
                          <span
                            className={`font-mono-num mt-0.5 text-[9.5px] font-bold ${active ? "text-white/90" : "text-[var(--ti-text-muted)]"
                              }`}
                          >
                            {opt.payout}
                          </span>
                        </button>
                        );
                        })}
                      </div>
                    </div>

                    <div>
                      <label className="mb-1 block text-[10.5px] font-semibold text-[var(--ti-text-secondary)]">
                        Auto Execution Speed
                      </label>
                      <div
                        className="grid grid-cols-3 gap-1 rounded-xl border p-1"
                        style={{
                          borderColor: "var(--ti-border-subtle)",
                          backgroundColor: "var(--ti-bg-elevated)",
                        }}
                      >
                        {[
                          { ms: 1800, label: "Fast 1.8s" },
                          { ms: 2400, label: "Normal 2.4s" },
                          { ms: 4000, label: "Safe 4.0s" },
                        ].map((sp) => (
                          <button
                            key={sp.ms}
                            type="button"
                            disabled={autoSniping}
                            onClick={() => setAutoIntervalMs(sp.ms)}
                            className={`rounded-lg py-1 font-mono-num text-[11px] font-bold transition cursor-pointer disabled:opacity-50 ${autoIntervalMs === sp.ms
                              ? "bg-[var(--ti-accent-primary)] text-white"
                              : "text-[var(--ti-text-secondary)]"
                              }`}
                          >
                            {sp.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {/* Base Stake + Ticks Window + Duration */}
                <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 text-xs">
                  <div>
                    <label className="mb-1 block text-[10.5px] font-semibold text-[var(--ti-text-secondary)]">
                      Base Stake ($)
                    </label>
                    <div
                      className="flex items-center justify-between rounded-xl border px-1.5 py-1"
                      style={{
                        borderColor: "var(--ti-border-strong)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      <button
                        type="button"
                        disabled={autoSniping}
                        onClick={() =>
                          setStakeInput(
                            String(Math.max(0.35, Math.round((baseStake - 0.5) * 100) / 100))
                          )
                        }
                        className="rounded-md p-1 text-[var(--ti-text-secondary)] hover:text-[var(--ti-text-primary)] cursor-pointer disabled:opacity-40"
                        aria-label="Decrease stake"
                      >
                        <Minus className="h-3 w-3" />
                      </button>
                      <input
                        type="number"
                        min="0.35"
                        max="500"
                        step="0.5"
                        disabled={autoSniping}
                        value={stakeInput}
                        onChange={(e) => setStakeInput(e.target.value)}
                        className="font-mono-num w-14 bg-transparent text-center font-extrabold outline-none"
                      />
                      <button
                        type="button"
                        disabled={autoSniping}
                        onClick={() =>
                          setStakeInput(
                            String(Math.min(500, Math.round((baseStake + 0.5) * 100) / 100))
                          )
                        }
                        className="rounded-md p-1 text-[var(--ti-text-secondary)] hover:text-[var(--ti-text-primary)] cursor-pointer disabled:opacity-40"
                        aria-label="Increase stake"
                      >
                        <Plus className="h-3 w-3" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-[10.5px] font-semibold text-[var(--ti-text-secondary)]">
                      Analysis Window
                    </label>
                    <div
                      className="grid grid-cols-3 gap-0.5 rounded-xl border p-1"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      {([50, 100, 250] as const).map((win) => (
                        <button
                          key={win}
                          type="button"
                          onClick={() => setSampleWindow(win)}
                          className={`rounded-lg py-1 font-mono-num text-[11px] font-bold transition cursor-pointer ${sampleWindow === win
                            ? "bg-[var(--ti-accent-primary)] text-white"
                            : "text-[var(--ti-text-secondary)]"
                            }`}
                        >
                          {win}T
                        </button>
                      ))}
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-[10.5px] font-semibold text-[var(--ti-text-secondary)]">
                      Trade Duration
                    </label>
                    <div
                      className="grid grid-cols-3 gap-0.5 rounded-xl border p-1"
                      style={{
                        borderColor: "var(--ti-border-subtle)",
                        backgroundColor: "var(--ti-bg-elevated)",
                      }}
                    >
                      {[1, 2, 3].map((d) => (
                        <button
                          key={d}
                          type="button"
                          disabled={autoSniping}
                          onClick={() => setDurationTicks(d)}
                          className={`rounded-lg py-1 font-mono-num text-[11px] font-bold transition cursor-pointer disabled:opacity-50 ${durationTicks === d
                            ? "bg-[var(--ti-bg-surface)] text-[var(--ti-text-primary)] shadow-sm"
                            : "text-[var(--ti-text-muted)]"
                            }`}
                        >
                          {d}T
                        </button>
                      ))}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-2.5 text-xs">
                  <div>
                    <label className="mb-1 block text-[10.5px] font-semibold text-[var(--ti-text-secondary)]">
                      Target Profit ($)
                    </label>
                    <input
                      type="number"
                      min="0.5"
                      step="1"
                      disabled={autoSniping}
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
                      disabled={autoSniping}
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

                {/* Recovery Mode Selector */}
                <div className="grid grid-cols-3 gap-1.5">
                  {(
                    [
                      { id: "martingale", label: "Martingale" },
                      { id: "fixed", label: "Fixed Stake" },
                      { id: "anti_martingale", label: "Anti-Mart" },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      disabled={autoSniping}
                      onClick={() => setStrategy(opt.id)}
                      className="rounded-xl border py-1.5 text-[11px] font-bold transition cursor-pointer disabled:opacity-50"
                      style={
                        strategy === opt.id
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
                  strategy={strategy}
                  baseStake={baseStake}
                  profitFactor={profitFactor}
                  multiplierInput={multInput}
                  onMultiplierChange={(val, isAuto) => {
                    setAutoMatchMult(isAuto);
                    setMultInput(val);
                  }}
                  autoMatch={autoMatchMult}
                  maxStepsInput={maxStepsInput}
                  onMaxStepsChange={setMaxStepsInput}
                  disabled={autoSniping}
                />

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
                      disabled={autoSniping}
                      onChange={(e) => setConfirmReal(e.target.checked)}
                      className="mt-0.5 accent-[#FF5416]"
                    />
                    <span>
                      Confirm real-money executions on{" "}
                      <strong>{user?.active_account?.login_id}</strong>
                    </span>
                  </label>
                )}

                {/* Primary Execution Trigger: Manual Buy Ticket OR Auto Bot Toggle */}
                {execTab === "manual" ? (
                  <div
                    className="space-y-2 rounded-xl border p-2.5"
                    style={{
                      borderColor: "var(--ti-border-subtle)",
                      backgroundColor: "var(--ti-bg-elevated)",
                    }}
                  >
                    <div className="flex items-center justify-between text-[11px]">
                      <span className="font-semibold text-[var(--ti-text-secondary)]">
                        {armedTile ? "Selected Matrix Target:" : "Manual Quick Target:"}
                      </span>
                      <span className="font-mono-num font-extrabold text-[var(--ti-accent-primary)]">
                        {armedTile
                          ? `${armedTile.shortName} · ${armedTile.contractType === "DIGITDIFF"
                            ? `Differs ${armedTile.barrier}`
                            : armedTile.contractType === "DIGITMATCH"
                              ? `Matches ${armedTile.barrier}`
                              : armedTile.contractType === "DIGITEVEN"
                                ? "EVEN"
                                : "ODD"
                          }${armedTile.metricText ? ` (${armedTile.metricText})` : ""}`
                          : topRadarPicks[0]
                            ? `${topRadarPicks[0].label} (${topRadarPicks[0].metricText})`
                            : "Tap any cell above"}
                      </span>
                    </div>

                    <button
                      type="button"
                      disabled={Boolean(executingKey) || (!armedTile && !topRadarPicks[0])}
                      onClick={() => {
                        const target =
                          armedTile ??
                          (topRadarPicks[0]
                            ? {
                              symbol: topRadarPicks[0].symbol,
                              shortName: topRadarPicks[0].shortName,
                              contractType: topRadarPicks[0].contractType,
                              barrier: topRadarPicks[0].barrier,
                              metricText: topRadarPicks[0].metricText,
                            }
                            : null);
                        if (!target) return;
                        void executeTileTrade(
                          target.symbol,
                          target.shortName,
                          target.contractType,
                          target.barrier,
                          target.metricText
                        );
                      }}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#FF6B35] via-[#FF5416] to-[#DC2626] py-2.5 text-xs font-extrabold text-white shadow-[0_10px_24px_-8px_rgba(255,84,22,0.55)] transition hover:brightness-110 cursor-pointer disabled:opacity-50"
                    >
                      <Hand className="h-3.5 w-3.5" />
                      <span>
                        {executingKey
                          ? "Executing Manual Order..."
                          : `Buy Manual Trade ($${currentStake.toFixed(2)})`}
                      </span>
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      if (autoSniping) {
                        setAutoSniping(false);
                        return;
                      }
                      if (!user) {
                        openConnectModal();
                        return;
                      }
                      if (haltReason) {
                        pushLog(`Session halted (${haltReason}). Reset Session first.`, "warn");
                        return;
                      }
                      const parsedStake = Number(stakeInput);
                      const parsedTp = Number(tpInput);
                      const parsedSl = Number(slInput);
                      if (Number.isNaN(parsedStake) || parsedStake < 0.35) {
                        pushLog("Base Stake must be at least $0.35.", "warn");
                        return;
                      }
                      if (Number.isNaN(parsedTp) || parsedTp < 0.5 || Number.isNaN(parsedSl) || parsedSl < 0.35) {
                        pushLog("Target Profit must be >= $0.50 and Stop Loss >= $0.35.", "warn");
                        return;
                      }
                      if (isReal && !confirmReal) {
                        pushLog("Confirm real-account execution checkbox in Risk Guard first.", "warn");
                        return;
                      }
                      setAutoSniping(true);
                    }}
                    className={`inline-flex w-full items-center justify-center gap-2 rounded-xl py-2.5 text-xs font-extrabold transition cursor-pointer ${autoSniping
                      ? "border border-[var(--ti-danger)] bg-[var(--ti-danger-soft)] text-[var(--ti-danger)]"
                      : "bg-gradient-to-r from-[#FF6B35] via-[#FF5416] to-[#DC2626] text-white shadow-[0_10px_24px_-8px_rgba(255,84,22,0.55)] hover:brightness-110"
                      }`}
                  >
                    {autoSniping ? (
                      <>
                        <Square className="h-3.5 w-3.5 fill-current" />
                        <span>Stop Auto Bot</span>
                      </>
                    ) : (
                      <>
                        <Zap className="h-3.5 w-3.5" />
                        <span>Start Auto-Edge Bot</span>
                      </>
                    )}
                  </button>
                )}
              </div>

              {/* Right 7 Cols: Live Telemetry & Quick Snipe History */}
              <div
                className="flex flex-col rounded-2xl border overflow-hidden lg:col-span-7"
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
                    <span className="text-xs font-extrabold">Pad Execution Telemetry</span>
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
                      onClick={() => setRightTab("activity")}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${rightTab === "activity"
                        ? "bg-[var(--ti-accent-primary)] text-white"
                        : "text-[var(--ti-text-secondary)]"
                        }`}
                    >
                      Activity Log
                    </button>
                    <button
                      type="button"
                      onClick={() => setRightTab("trades")}
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition cursor-pointer ${rightTab === "trades"
                        ? "bg-[var(--ti-accent-primary)] text-white"
                        : "text-[var(--ti-text-secondary)]"
                        }`}
                    >
                      Quick Snipes ({recentTrades.length})
                    </button>
                  </div>
                </div>

                <div className="max-h-[300px] min-h-[220px] overflow-y-auto p-3.5 text-xs">
                  {rightTab === "activity" ? (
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
                  ) : recentTrades.length === 0 ? (
                    <div className="flex h-44 items-center justify-center text-xs text-[var(--ti-text-muted)]">
                      Tap any cell on the matrix above to fire your first snipe trade.
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      {recentTrades.map((t) => (
                        <div
                          key={t.id}
                          className="flex items-center justify-between rounded-xl border px-3 py-2 font-mono-num text-[11px]"
                          style={{
                            borderColor: "var(--ti-border-subtle)",
                            backgroundColor: "var(--ti-bg-elevated)",
                          }}
                        >
                          <div className="flex items-center gap-2.5">
                            <span className="text-[var(--ti-text-muted)]">{t.time}</span>
                            <span className="font-extrabold text-[var(--ti-text-primary)]">
                              {t.shortMarket}
                            </span>
                            <span className="rounded bg-[var(--ti-bg-surface)] px-1.5 py-0.5 font-bold text-[var(--ti-text-secondary)]">
                              {t.contractLabel}
                            </span>
                            <span className="text-[var(--ti-text-muted)]">
                              ${t.stake.toFixed(2)}
                            </span>
                          </div>
                          <span
                            className="font-extrabold"
                            style={{ color: t.won ? "var(--ti-profit)" : "var(--ti-danger)" }}
                          >
                            {t.profit >= 0 ? "+" : "-"}${Math.abs(t.profit).toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            </div>

            <TradeJournalPanel botSlug="digit-pad" botTitle="Quick Digit Pad" />
          </div>
        );
      }}
    </WorkspaceShell>
  );
}
