import { EngineInput, PayoffSummary } from './engine.types';
import { intrinsicValue } from './black-scholes';

export function payoffAt(input: EngineInput, spot: number): number {
  return input.legs.reduce((total, leg) => {
    const direction = leg.side === 'BUY' ? 1 : -1;
    const quantity = direction * leg.lots * input.lotSize;
    return total + quantity * (intrinsicValue(spot, leg.strike, leg.type) - leg.premium);
  }, 0);
}

export function calculatePayoff(input: EngineInput): PayoffSummary {
  const strikes = [...new Set(input.legs.map((leg) => leg.strike))].sort((a, b) => a - b);
  const knots = [...new Set([0, ...strikes])].sort((a, b) => a - b);
  const points = knots.map((spot) => ({ spot, pnl: payoffAt(input, spot) }));
  const roots: number[] = [];

  for (let index = 0; index < points.length - 1; index += 1) {
    const left = points[index];
    const right = points[index + 1];
    if (Math.abs(left.pnl) < 1e-8) roots.push(left.spot);
    if (left.pnl * right.pnl < 0) {
      roots.push(left.spot + (-left.pnl * (right.spot - left.spot)) / (right.pnl - left.pnl));
    }
  }
  if (points.length && Math.abs(points[points.length - 1].pnl) < 1e-8)
    roots.push(points[points.length - 1].spot);

  const rightSlope = input.legs.reduce((total, leg) => {
    const sign = leg.side === 'BUY' ? 1 : -1;
    if (leg.type !== 'CE') return total;
    return total + sign * leg.lots * input.lotSize;
  }, 0);
  if (points.length) {
    const last = points[points.length - 1];
    if (Math.abs(rightSlope) > 1e-9 && Math.abs(last.pnl) > 1e-8) {
      const tailRoot = last.spot - last.pnl / rightSlope;
      if (tailRoot > last.spot) roots.push(tailRoot);
    }
  }

  const finiteValues = points.map((point) => point.pnl);
  return {
    maxProfit: rightSlope > 1e-9 ? 'Unlimited' : Math.max(...finiteValues),
    maxLoss: rightSlope < -1e-9 ? 'Unlimited' : Math.min(...finiteValues),
    breakevens: [...new Set(roots.filter((root) => root >= -1e-8).map((root) => Math.max(0, root)))].sort(
      (a, b) => a - b,
    ),
    points,
  };
}
