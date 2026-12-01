import { analyzeStrategy } from './engine';
import { blackScholesPrice, impliedVolatility } from './black-scholes';
import { EngineInput } from './engine.types';

const base: Omit<EngineInput, 'legs'> = {
  spot: 22000,
  lotSize: 50,
  snapshotTime: '2026-01-05T10:00:00+05:30',
  expiry: '2026-01-29',
  riskFreeRate: 0.065,
};

describe('OptionLens pricing and payoff engine', () => {
  it('calculates the two iron condor breakevens and bounded risk', () => {
    const result = analyzeStrategy({
      ...base,
      legs: [
        { side: 'BUY', type: 'PE', strike: 21000, lots: 1, premium: 20 },
        { side: 'SELL', type: 'PE', strike: 21500, lots: 1, premium: 60 },
        { side: 'SELL', type: 'CE', strike: 22500, lots: 1, premium: 60 },
        { side: 'BUY', type: 'CE', strike: 23000, lots: 1, premium: 20 },
      ],
    });
    expect(result.payoff.maxProfit).toBe(4000);
    expect(result.payoff.maxLoss).toBe(-21000);
    expect(result.payoff.breakevens).toEqual([21420, 22580]);
  });

  it('marks the short straddle loss as unlimited', () => {
    const result = analyzeStrategy({
      ...base,
      legs: [
        { side: 'SELL', type: 'CE', strike: 22000, lots: 1, premium: 300 },
        { side: 'SELL', type: 'PE', strike: 22000, lots: 1, premium: 280 },
      ],
    });
    expect(result.payoff.maxProfit).toBe(29000);
    expect(result.payoff.maxLoss).toBe('Unlimited');
    expect(result.payoff.breakevens).toEqual([21420, 22580]);
  });

  it('recovers a known implied volatility with bisection', () => {
    const price = blackScholesPrice(22000, 22000, 30 / 365, 0.065, 0.24, 'CE');
    const solved = impliedVolatility(price, 22000, 22000, 30 / 365, 0.065, 'CE');
    expect(solved.status).toBe('solved');
    expect(solved.volatility).toBeCloseTo(0.24, 5);
  });

  it('satisfies put-call parity for options sharing the same inputs', () => {
    const spot = 21800;
    const strike = 22000;
    const time = 18 / 365;
    const rate = 0.065;
    const volatility = 0.21;
    const call = blackScholesPrice(spot, strike, time, rate, volatility, 'CE');
    const put = blackScholesPrice(spot, strike, time, rate, volatility, 'PE');
    expect(call - put).toBeCloseTo(spot - strike * Math.exp(-rate * time), 8);
  });

  it('uses the 15:30 India expiry cutoff and rejects snapshots at expiry', () => {
    expect(() =>
      analyzeStrategy({
        ...base,
        snapshotTime: '2026-01-29T15:30:00+05:30',
        expiry: '2026-01-29',
        legs: [{ side: 'BUY', type: 'CE', strike: 22000, lots: 1, premium: 100 }],
      }),
    ).toThrow(/before 15:30 IST/);
  });

  it('marks an unsolvable leg without returning partial today P&L or Greeks', () => {
    const result = analyzeStrategy({
      ...base,
      legs: [{ side: 'BUY', type: 'CE', strike: 22000, lots: 1, premium: 0 }],
    });
    expect(result.legs[0].iv).toBeNull();
    expect(result.legs[0].ivStatus).toBe('no-convergence');
    expect(result.netGreeks).toBeNull();
    expect(result.todayCurveStatus).toBe('unavailable-iv');
    expect(result.todayCurve).toEqual([]);
  });
});
