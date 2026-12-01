import { blackScholesGreeks, blackScholesPrice, impliedVolatility } from './black-scholes';
import { calculatePayoff } from './payoff';
import { EngineInput, EngineResult, Greeks, LegResult } from './engine.types';

const emptyGreeks = (): Greeks => ({ delta: 0, gamma: 0, theta: 0, vega: 0 });

export function timeToExpiryYears(snapshotTime: string, expiry: string): number {
  const snapshot = new Date(snapshotTime);
  if (Number.isNaN(snapshot.getTime())) throw new RangeError('Snapshot time is invalid');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(expiry)) throw new RangeError('Expiry must use YYYY-MM-DD');
  const expiryAt = new Date(`${expiry}T15:30:00+05:30`);
  if (Number.isNaN(expiryAt.getTime()) || expiryAt.toISOString().slice(0, 10) !== expiry)
    throw new RangeError('Expiry date is invalid');
  const milliseconds = expiryAt.getTime() - snapshot.getTime();
  if (milliseconds <= 0) throw new RangeError('Snapshot must be before 15:30 IST on expiry day');
  return milliseconds / 86_400_000 / 365;
}

function validate(input: EngineInput): void {
  if (!Number.isFinite(input.spot) || input.spot <= 0) throw new RangeError('Spot must be positive');
  if (!Number.isInteger(input.lotSize) || input.lotSize <= 0)
    throw new RangeError('Lot size must be a positive integer');
  if (
    input.riskFreeRate !== undefined &&
    (!Number.isFinite(input.riskFreeRate) || input.riskFreeRate < -1 || input.riskFreeRate > 1)
  ) {
    throw new RangeError('Risk-free rate must be a decimal between -1 and 1');
  }
  if (input.legs.length < 1 || input.legs.length > 4)
    throw new RangeError('A strategy must contain 1 to 4 legs');
  for (const [index, leg] of input.legs.entries()) {
    if (!Number.isFinite(leg.strike) || leg.strike <= 0 || !Number.isFinite(leg.premium) || leg.premium < 0) {
      throw new RangeError(`Leg ${index + 1} has an invalid strike or premium`);
    }
    if (!Number.isInteger(leg.lots) || leg.lots < 1 || leg.lots > 100)
      throw new RangeError(`Leg ${index + 1} lots must be between 1 and 100`);
  }
}

function signedGreeks(base: Greeks, multiplier: number, direction: number): Greeks {
  return {
    delta: base.delta * multiplier * direction,
    gamma: base.gamma * multiplier * direction,
    theta: base.theta * multiplier * direction,
    vega: base.vega * multiplier * direction,
  };
}

export function analyzeStrategy(input: EngineInput): EngineResult {
  validate(input);
  const time = timeToExpiryYears(input.snapshotTime, input.expiry);
  const rate = input.riskFreeRate ?? 0.065;
  const netGreeks = emptyGreeks();
  const legs: LegResult[] = input.legs.map((leg) => {
    const ivResult = impliedVolatility(leg.premium, input.spot, leg.strike, time, rate, leg.type);
    const direction = leg.side === 'BUY' ? 1 : -1;
    if (ivResult.volatility === null) return { ...leg, iv: null, ivStatus: ivResult.status, greeks: null };
    const base = blackScholesGreeks(input.spot, leg.strike, time, rate, ivResult.volatility, leg.type);
    const greeks = signedGreeks(base, leg.lots * input.lotSize, direction);
    netGreeks.delta += greeks.delta;
    netGreeks.gamma += greeks.gamma;
    netGreeks.theta += greeks.theta;
    netGreeks.vega += greeks.vega;
    return { ...leg, iv: ivResult.volatility, ivStatus: ivResult.status, greeks };
  });

  const payoff = calculatePayoff(input);
  const range = input.spot * 0.3;
  const curveCount = 61;
  const todayCurveStatus = legs.every((leg) => leg.iv !== null)
    ? ('available' as const)
    : ('unavailable-iv' as const);
  const todayCurve =
    todayCurveStatus === 'available'
      ? Array.from({ length: curveCount }, (_, index) => {
          const spot = Math.max(0.01, input.spot - range + ((2 * range) / (curveCount - 1)) * index);
          const pnl = input.legs.reduce((total, leg, legIndex) => {
            const result = legs[legIndex];
            if (result.iv === null) return total;
            const value = blackScholesPrice(spot, leg.strike, time, rate, result.iv, leg.type);
            const sign = leg.side === 'BUY' ? 1 : -1;
            return total + sign * (value - leg.premium) * leg.lots * input.lotSize;
          }, 0);
          return { spot, pnl };
        })
      : [];

  return {
    timeToExpiryYears: time,
    legs,
    netGreeks: legs.every((leg) => leg.greeks !== null) ? netGreeks : null,
    payoff,
    todayCurve,
    todayCurveStatus,
  };
}
