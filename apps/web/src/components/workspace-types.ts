export type OptionType = 'CE' | 'PE';
export type Side = 'BUY' | 'SELL';
export type ChainRow = {
  symbol: string;
  expiry: string;
  strike: number;
  type: OptionType;
  ltp: number;
  bid: number;
  ask: number;
  oi: number;
};
export type Chain = {
  id: string;
  symbol: string;
  expiry: string;
  spot: number;
  lotSize: number;
  snapshotTime: string;
  rows: ChainRow[];
};
export type Leg = { side: Side; type: OptionType; strike: number; lots: number };
export type Greeks = { delta: number; gamma: number; theta: number; vega: number };
export type Analysis = {
  id: string;
  timeToExpiryYears: number;
  legs: Array<Leg & { premium: number; iv: number | null; ivStatus: string; greeks: Greeks | null }>;
  netGreeks: Greeks | null;
  payoff: {
    maxProfit: number | 'Unlimited';
    maxLoss: number | 'Unlimited';
    breakevens: number[];
    points: Array<{ spot: number; pnl: number }>;
  };
  todayCurve: Array<{ spot: number; pnl: number }>;
  todayCurveStatus: 'available' | 'unavailable-iv';
};
export type UserSession = { id: string; email: string; token: string };
export type SavedStrategy = {
  id: string;
  name: string;
  chainId?: string | null;
  legs: Array<{
    side: Side;
    type: OptionType;
    strike: number;
    lots: number;
    expiry?: string;
  }>;
};
