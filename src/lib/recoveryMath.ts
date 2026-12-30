import type { ContractKind } from "@/services/botApi";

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
 * Exact cumulative break-even + target base profit stake after consecutive losses.
 */
export function computeNextCumulativeRecoveryStake(
  baseStake: number,
  cumLoss: number,
  profitFactor: number
): number {
  const safe = Math.max(0.01, profitFactor);
  const targetBaseProfit = baseStake * safe;
  const exactNext = Math.ceil(((cumLoss + targetBaseProfit) / safe) * 100) / 100;
  return Math.min(500, Math.max(baseStake, exactNext));
}

/**
 * Computes L1..LN preview stakes plus 1st-loss recovery win return & shortfall.
 */
export function computeRecoveryLadder(
  baseStake: number,
  multiplier: number,
  profitFactor: number,
  useExactCumulative: boolean,
  stepsCount = 3
): {
  stakes: number[];
  step1Stake: number;
  step1WinProfit: number;
  step1Shortfall: number;
} {
  const stakes: number[] = [];
  let cumLoss = baseStake;
  let prevStake = baseStake;

  for (let i = 0; i < stepsCount; i++) {
    const nextStake = useExactCumulative
      ? computeNextCumulativeRecoveryStake(baseStake, cumLoss, profitFactor)
      : Math.min(500, Math.round(prevStake * multiplier * 100) / 100);
    stakes.push(nextStake);
    prevStake = nextStake;
    cumLoss = Math.round((cumLoss + nextStake) * 100) / 100;
  }

  const step1Stake = stakes[0] ?? baseStake;
  const step1WinProfit = Math.round(step1Stake * profitFactor * 100) / 100;
  const step1Shortfall = Math.max(0, Math.round((baseStake - step1WinProfit) * 100) / 100);

  return { stakes, step1Stake, step1WinProfit, step1Shortfall };
}
