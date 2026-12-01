export type OptionType = 'CE' | 'PE';
export type LegSide = 'BUY' | 'SELL';

export interface StrategyLegInput {
  side: LegSide;
  type: OptionType;
  strike: number;
  lots: number;
  premium: number;
  symbol?: string;
}

export interface EngineInput {
  spot: number;
  lotSize: number;
  snapshotTime: string;
  expiry: string;
  riskFreeRate?: number;
  legs: StrategyLegInput[];
}

export interface Greeks {
  delta: number;
  gamma: number;
  theta: number;
  vega: number;
}

export interface LegResult {
  side: LegSide;
  type: OptionType;
  strike: number;
  lots: number;
  premium: number;
  iv: number | null;
  ivStatus: 'solved' | 'below-intrinsic' | 'no-convergence';
  greeks: Greeks | null;
}

export interface PayoffSummary {
  maxProfit: number | 'Unlimited';
  maxLoss: number | 'Unlimited';
  breakevens: number[];
  points: Array<{ spot: number; pnl: number }>;
}

export interface EngineResult {
  timeToExpiryYears: number;
  legs: LegResult[];
  netGreeks: Greeks | null;
  payoff: PayoffSummary;
  todayCurve: Array<{ spot: number; pnl: number }>;
  todayCurveStatus: 'available' | 'unavailable-iv';
}
