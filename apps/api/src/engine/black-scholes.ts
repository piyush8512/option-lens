import { OptionType } from './engine.types';

const SQRT_TWO_PI = Math.sqrt(2 * Math.PI);

export function normalPdf(value: number): number {
  return Math.exp(-0.5 * value * value) / SQRT_TWO_PI;
}

export function normalCdf(value: number): number {
  const x = Math.abs(value);
  const t = 1 / (1 + 0.2316419 * x);
  const polynomial =
    0.31938153 * t -
    0.356563782 * t ** 2 +
    1.781477937 * t ** 3 -
    1.821255978 * t ** 4 +
    1.330274429 * t ** 5;
  const tail = normalPdf(x) * polynomial;
  return value >= 0 ? 1 - tail : tail;
}

export function intrinsicValue(spot: number, strike: number, type: OptionType): number {
  return type === 'CE' ? Math.max(spot - strike, 0) : Math.max(strike - spot, 0);
}

export function blackScholesPrice(
  spot: number,
  strike: number,
  time: number,
  rate: number,
  volatility: number,
  type: OptionType,
): number {
  if (time <= 0) return intrinsicValue(spot, strike, type);
  if (spot <= 0 || strike <= 0 || volatility <= 0)
    throw new RangeError('Spot, strike and volatility must be positive');

  const sigmaRootTime = volatility * Math.sqrt(time);
  const d1 = (Math.log(spot / strike) + (rate + 0.5 * volatility ** 2) * time) / sigmaRootTime;
  const d2 = d1 - sigmaRootTime;
  return type === 'CE'
    ? spot * normalCdf(d1) - strike * Math.exp(-rate * time) * normalCdf(d2)
    : strike * Math.exp(-rate * time) * normalCdf(-d2) - spot * normalCdf(-d1);
}

export function impliedVolatility(
  marketPrice: number,
  spot: number,
  strike: number,
  time: number,
  rate: number,
  type: OptionType,
): { volatility: number | null; status: 'solved' | 'below-intrinsic' | 'no-convergence' } {
  const intrinsic = intrinsicValue(spot, strike, type);
  if (marketPrice + 1e-9 < intrinsic) return { volatility: null, status: 'below-intrinsic' };
  if (time <= 0 || marketPrice <= intrinsic + 1e-8) return { volatility: null, status: 'no-convergence' };

  let low = 1e-6;
  let high = 5;
  const upperPrice = blackScholesPrice(spot, strike, time, rate, high, type);
  if (marketPrice > upperPrice + 1e-6) return { volatility: null, status: 'no-convergence' };

  for (let iteration = 0; iteration < 100; iteration += 1) {
    const middle = (low + high) / 2;
    const modelPrice = blackScholesPrice(spot, strike, time, rate, middle, type);
    if (Math.abs(modelPrice - marketPrice) < 1e-8) return { volatility: middle, status: 'solved' };
    if (modelPrice > marketPrice) high = middle;
    else low = middle;
  }
  return { volatility: (low + high) / 2, status: 'solved' };
}

export function blackScholesGreeks(
  spot: number,
  strike: number,
  time: number,
  rate: number,
  volatility: number,
  type: OptionType,
): { delta: number; gamma: number; theta: number; vega: number } {
  if (time <= 0)
    return {
      delta: type === 'CE' ? (spot > strike ? 1 : 0) : spot < strike ? -1 : 0,
      gamma: 0,
      theta: 0,
      vega: 0,
    };
  const rootTime = Math.sqrt(time);
  const d1 = (Math.log(spot / strike) + (rate + 0.5 * volatility ** 2) * time) / (volatility * rootTime);
  const d2 = d1 - volatility * rootTime;
  const discount = Math.exp(-rate * time);
  const pdf = normalPdf(d1);
  const gamma = pdf / (spot * volatility * rootTime);
  const vega = spot * pdf * rootTime * 0.01;
  const sharedTheta = -(spot * pdf * volatility) / (2 * rootTime);

  if (type === 'CE') {
    return {
      delta: normalCdf(d1),
      gamma,
      theta: (sharedTheta - rate * strike * discount * normalCdf(d2)) / 365,
      vega,
    };
  }
  return {
    delta: normalCdf(d1) - 1,
    gamma,
    theta: (sharedTheta + rate * strike * discount * normalCdf(-d2)) / 365,
    vega,
  };
}
