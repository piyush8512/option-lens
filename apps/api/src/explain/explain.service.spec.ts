import { MockExplainService, validateLlmExplanation } from './explain.service';

describe('strategy explanations', () => {
  it('describes zero theta and vega as neutral', async () => {
    const provider = new MockExplainService();
    const result = await provider.explain({
      legs: [{ side: 'BUY', type: 'CE', strike: 100, lots: 1 }],
      payoff: { maxProfit: 'Unlimited', maxLoss: -500, breakevens: [105] },
      netGreeks: { theta: 0, vega: 0 },
    });

    expect(result.explanation).toContain('Time sensitivity is neutral');
    expect(result.explanation).toContain('Volatility sensitivity is neutral');
  });

  it('rejects numerical claims absent from the supplied result', () => {
    expect(() => validateLlmExplanation('Maximum profit is ₹101.', { payoff: { maxProfit: 100 } })).toThrow(
      'number not present',
    );
  });

  it('rejects unsupported quantities written as words', () => {
    expect(() =>
      validateLlmExplanation('The maximum profit is one hundred.', { payoff: { maxProfit: 10 } }),
    ).toThrow('number not present');
  });

  it('rejects explicit investment recommendations', () => {
    expect(() => validateLlmExplanation('You should buy this position.', { legs: [] })).toThrow(
      'investment advice',
    );
  });

  it('rejects indirect trade recommendations', () => {
    expect(() => validateLlmExplanation('Consider buying this position.', { legs: [] })).toThrow(
      'investment advice',
    );
  });

  it('accepts exact supplied numbers with thousands separators', () => {
    expect(() =>
      validateLlmExplanation('Maximum profit is ₹22,000.', { payoff: { maxProfit: 22000 } }),
    ).not.toThrow();
  });
});
