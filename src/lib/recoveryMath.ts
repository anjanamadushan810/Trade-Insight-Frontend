import type { ContractKind } from "@/services/botApi";

export const MAX_DERIV_STAKE = 5000;
export const MAX_RECOVERY_STEPS_UI = 100;

const OVER_FACTORS: Record<number, number> = {
  0: 0.07,
  1: 0.22,
  2: 0.4,
  3: 0.6,
  4: 0.95,
  5: 1.4,
  6: 2.15,
  7: 3.7,
  8: 8.5,
};

const UNDER_FACTORS: Record<number, number> = {
  1: 8.5,
  2: 3.7,
  3: 2.15,
  4: 1.4,
  5: 0.95,
  6: 0.6,
  7: 0.4,
  8: 0.22,
  9: 0.07,
};

/**
 * Returns the approximate net payout multiplier (profit / stake) for a winning contract.
 */
export function getContractProfitFactor(
  contractType: ContractKind,
  barrier?: number | string | null,
  growthRate = 0.03,
  ticksNeeded = 4
): number {
  const b = barrier !== undefined && barrier !== null ? Number(barrier) : 4;
  switch (contractType) {
    case "DIGITDIFF":
      return 0.096;
    case "DIGITMATCH":
      return 8.0;
    case "DIGITEVEN":
    case "DIGITODD":
      return 0.95;
    case "DIGITOVER": {
      if (b in OVER_FACTORS) return OVER_FACTORS[b];
      const prob = Math.max(0.1, (9 - b) / 10);
      return Math.max(0.07, Math.round((0.95 / prob - 1) * 100) / 100);
    }
    case "DIGITUNDER": {
      if (b in UNDER_FACTORS) return UNDER_FACTORS[b];
      const prob = Math.max(0.1, b / 10);
      return Math.max(0.07, Math.round((0.95 / prob - 1) * 100) / 100);
    }
    case "ACCU":
      return Math.max(0.03, Math.pow(1 + growthRate, Math.max(1, ticksNeeded)) - 1);
    case "CALL":
    case "PUT":
    default:
      return 0.85;
  }
}

/**
 * Minimum Martingale multiplier needed to recover 1 loss + base profit in a single win:
 * M* = 1 + 1 / profitFactor
 */
export function getSuggestedMultiplier(profitFactor: number): number {
  const safe = Math.max(0.01, profitFactor);
  return Math.min(50, Math.ceil((1 + 1 / safe) * 100) / 100);
}

/**
 * Exact cumulative break-even + target base profit stake after consecutive losses,
 * capped at Deriv's $5,000 per-trade ceiling.
 */
export function computeNextCumulativeRecoveryStake(
  baseStake: number,
  cumLoss: number,
  profitFactor: number,
  maxStake = MAX_DERIV_STAKE
): number {
  const safe = Math.max(0.01, profitFactor);
  const targetBaseProfit = baseStake * safe;
  const exactNext = Math.ceil(((cumLoss + targetBaseProfit) / safe) * 100) / 100;
  return Math.min(maxStake, Math.max(baseStake, exactNext));
}

/**
 * Computes how many Martingale recovery steps fit inside Deriv's max stake ($5,000)
 * given the base stake, multiplier/mode, and contract payout factor.
 */
export function computeMaxFeasibleSteps(
  baseStake: number,
  multiplier: number,
  profitFactor: number,
  useExactCumulative: boolean,
  maxDerivStake = MAX_DERIV_STAKE
): {
  maxFeasibleSteps: number;
  firstExceedingStake: number | null;
  stakesUpToCap: number[];
  totalExposureAtCap: number;
} {
  const safeBase = Number.isFinite(baseStake) ? Math.max(0.35, baseStake) : 0.35;
  const safeFactor = Number.isFinite(profitFactor) ? Math.max(0.01, profitFactor) : 0.01;
  const safeMult = Number.isFinite(multiplier) ? Math.max(1.0, multiplier) : 1.0;

  const stakesUpToCap: number[] = [];
  let cumLoss = safeBase;
  let prevStake = safeBase;
  let firstExceedingStake: number | null = null;

  for (let i = 0; i < MAX_RECOVERY_STEPS_UI; i++) {
    const rawNext = useExactCumulative
      ? Math.ceil(((cumLoss + safeBase * safeFactor) / safeFactor) * 100) / 100
      : Math.round(prevStake * safeMult * 100) / 100;

    if (rawNext > maxDerivStake) {
      firstExceedingStake = rawNext;
      break;
    }

    stakesUpToCap.push(rawNext);
    prevStake = rawNext;
    cumLoss = Math.round((cumLoss + rawNext) * 100) / 100;
  }

  return {
    maxFeasibleSteps: stakesUpToCap.length,
    firstExceedingStake,
    stakesUpToCap,
    totalExposureAtCap: cumLoss,
  };
}

/**
 * Computes recovery ladder up to stepsCount, cumulative exposure, and 1st-loss coverage stats.
 */
export function computeRecoveryLadder(
  baseStake: number,
  multiplier: number,
  profitFactor: number,
  useExactCumulative: boolean,
  stepsCount = 3,
  maxDerivStake = MAX_DERIV_STAKE
): {
  stakes: number[];
  step1Stake: number;
  step1WinProfit: number;
  step1Shortfall: number;
  finalStepStake: number;
  totalExposure: number;
} {
  const safeBase = Number.isFinite(baseStake) ? Math.max(0.35, baseStake) : 0.35;
  const safeFactor = Number.isFinite(profitFactor) ? Math.max(0.01, profitFactor) : 0.01;
  const safeMult = Number.isFinite(multiplier) ? Math.max(1.0, multiplier) : 1.0;
  const stakes: number[] = [];
  let cumLoss = safeBase;
  let prevStake = safeBase;

  for (let i = 0; i < stepsCount; i++) {
    const rawNext = useExactCumulative
      ? Math.ceil(((cumLoss + safeBase * safeFactor) / safeFactor) * 100) / 100
      : Math.round(prevStake * safeMult * 100) / 100;
    const clamped = Math.min(maxDerivStake, Math.max(safeBase, rawNext));
    stakes.push(clamped);
    prevStake = clamped;
    cumLoss = Math.round((cumLoss + clamped) * 100) / 100;
  }

  const step1Stake = stakes[0] ?? safeBase;
  const step1WinProfit = Math.round(step1Stake * safeFactor * 100) / 100;
  const step1Shortfall = Math.max(0, Math.round((safeBase - step1WinProfit) * 100) / 100);
  const finalStepStake = stakes[stakes.length - 1] ?? safeBase;

  return {
    stakes,
    step1Stake,
    step1WinProfit,
    step1Shortfall,
    finalStepStake,
    totalExposure: cumLoss,
  };
}
