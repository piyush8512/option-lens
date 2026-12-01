import { BadGatewayException, Injectable, ServiceUnavailableException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { buildExplainPrompt, EXPLAIN_SYSTEM_PROMPT } from './explain.prompt';

const numericTokenPattern = /(?<![\p{L}\d])[-+]?\d[\d,]*(?:\.\d+)?%?/gu;
const numberWords = new Map<string, number>([
  ...['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'].map(
    (word, value) => [word, value] as const,
  ),
  ...[
    'ten',
    'eleven',
    'twelve',
    'thirteen',
    'fourteen',
    'fifteen',
    'sixteen',
    'seventeen',
    'eighteen',
    'nineteen',
  ].map((word, i) => [word, i + 10] as const),
  ...['twenty', 'thirty', 'forty', 'fifty', 'sixty', 'seventy', 'eighty', 'ninety'].flatMap((word, i) => [
    [word, (i + 2) * 10] as const,
  ]),
]);
const numberScales = new Map([
  ['hundred', 100],
  ['thousand', 1_000],
  ['million', 1_000_000],
  ['billion', 1_000_000_000],
]);

function collectWrittenNumbers(text: string): Set<string> {
  const tokens =
    text
      .toLowerCase()
      .replace(/-/g, ' ')
      .match(/[a-z]+/g) ?? [];
  const found = new Set<string>();
  for (let start = 0; start < tokens.length; start += 1) {
    if (!numberWords.has(tokens[start])) continue;
    let total = 0;
    let group = 0;
    let end = start;
    let consumedNumber = false;
    for (; end < tokens.length; end += 1) {
      const token = tokens[end];
      if (numberWords.has(token)) {
        group += numberWords.get(token)!;
        consumedNumber = true;
      } else if (token === 'and' && consumedNumber) {
        continue;
      } else if (numberScales.has(token) && consumedNumber) {
        const scale = numberScales.get(token)!;
        if (scale === 100) group *= scale;
        else {
          total += group * scale;
          group = 0;
        }
      } else break;
    }
    if (consumedNumber) {
      found.add(String(total + group));
      start = Math.max(start, end - 1);
    }
  }
  return found;
}

function normalizeNumber(token: string): string {
  const value = Number(token.replace(/,/g, '').replace(/%$/, ''));
  return Number.isFinite(value) ? String(value) : token;
}

function collectNumbers(value: unknown, numbers: Set<string>): void {
  if (typeof value === 'number' && Number.isFinite(value)) {
    numbers.add(normalizeNumber(String(value)));
    return;
  }
  if (typeof value === 'string') {
    for (const match of value.matchAll(numericTokenPattern)) numbers.add(normalizeNumber(match[0]));
    return;
  }
  if (Array.isArray(value)) {
    for (const item of value) collectNumbers(item, numbers);
    return;
  }
  if (value !== null && typeof value === 'object') {
    for (const item of Object.values(value)) collectNumbers(item, numbers);
  }
}

export function validateLlmExplanation(explanation: string, payload: Record<string, unknown>): void {
  const allowedNumbers = new Set<string>();
  collectNumbers(payload, allowedNumbers);
  for (const match of explanation.matchAll(numericTokenPattern)) {
    if (!allowedNumbers.has(normalizeNumber(match[0]))) {
      throw new BadGatewayException('LLM explanation contained a number not present in the analysis result');
    }
  }
  for (const value of collectWrittenNumbers(explanation)) {
    if (!allowedNumbers.has(value)) {
      throw new BadGatewayException('LLM explanation contained a number not present in the analysis result');
    }
  }
  if (
    /\b(?:you should|you ought to|i recommend(?: that you)?|i advise you to)\s+(?:buy|sell|trade|hold|enter|exit)\b|\b(?:consider|try)\s+(?:buying|selling|trading|holding)\b|\b(?:buy|sell|trade|hold)\s+(?:this|the)\s+(?:position|strategy|option|contract)\b|\b(?:guaranteed profit|guaranteed returns?|risk[- ]free returns?|safe trade)\b|\bthis trade is (?:safe|guaranteed)\b/i.test(
      explanation,
    )
  ) {
    throw new BadGatewayException('LLM explanation contained investment advice');
  }
}

export interface ExplainService {
  explain(payload: Record<string, unknown>): Promise<{ explanation: string; provider: 'mock' | 'llm' }>;
}

@Injectable()
export class MockExplainService implements ExplainService {
  async explain(payload: Record<string, unknown>) {
    const result = payload as {
      legs?: Array<{ side?: string; type?: string; strike?: number; lots?: number }>;
      payoff?: { maxProfit?: number | string; maxLoss?: number | string; breakevens?: number[] };
      netGreeks?: { theta?: number; vega?: number; delta?: number };
    };
    const directions = (result.legs ?? [])
      .map((leg) => `${leg.side} ${leg.type} at ${leg.strike} (${leg.lots} lot${leg.lots === 1 ? '' : 's'})`)
      .join(', ');
    const profit = result.payoff?.maxProfit ?? 'unavailable';
    const loss = result.payoff?.maxLoss ?? 'unavailable';
    const levels = result.payoff?.breakevens?.length ? result.payoff.breakevens.join(', ') : 'none reported';
    const theta = result.netGreeks?.theta;
    const vega = result.netGreeks?.vega;
    const timeText =
      theta === undefined
        ? 'Time sensitivity is unavailable.'
        : Math.abs(theta) < 1e-12
          ? 'Time sensitivity is neutral at this snapshot.'
          : theta < 0
            ? 'The net position loses theoretical value as a calendar day passes, all else equal.'
            : 'The net position gains theoretical value as a calendar day passes, all else equal.';
    const volatilityText =
      vega === undefined
        ? 'Volatility sensitivity is unavailable.'
        : Math.abs(vega) < 1e-12
          ? 'Volatility sensitivity is neutral at this snapshot.'
          : vega < 0
            ? 'A one point rise in implied volatility lowers theoretical value.'
            : 'A one point rise in implied volatility raises theoretical value.';
    return {
      provider: 'mock' as const,
      explanation: `This strategy contains ${directions || 'no legs'}. Its maximum profit is ${profit} and its worst-case loss is ${loss}. The breakeven level${result.payoff?.breakevens?.length === 1 ? ' is' : 's are'} ${levels}. ${timeText} ${volatilityText} This is a theoretical explanation of the uploaded snapshot, not investment advice.`,
    };
  }
}

@Injectable()
export class LlmExplainService implements ExplainService {
  constructor(private readonly config: ConfigService) {}

  async explain(payload: Record<string, unknown>) {
    const apiKey = this.config.get<string>('LLM_API_KEY');
    if (!apiKey) throw new ServiceUnavailableException('LLM_API_KEY is required for the llm provider');
    const response = await fetch('https://api.openai.com/v1/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${apiKey}` },
      body: JSON.stringify({
        model: this.config.get<string>('LLM_MODEL', 'gpt-4o-mini'),
        temperature: 0,
        messages: [
          {
            role: 'system',
            content: EXPLAIN_SYSTEM_PROMPT,
          },
          { role: 'user', content: buildExplainPrompt(payload) },
        ],
      }),
    });
    if (!response.ok) throw new ServiceUnavailableException(`LLM provider returned ${response.status}`);
    const body = (await response.json()) as { choices?: Array<{ message?: { content?: string } }> };
    const explanation = body.choices?.[0]?.message?.content?.trim();
    if (!explanation) throw new ServiceUnavailableException('LLM provider returned no explanation');
    validateLlmExplanation(explanation, payload);
    return { explanation, provider: 'llm' as const };
  }
}

export const EXPLAIN_SERVICE = Symbol('EXPLAIN_SERVICE');

export function explainProviderFactory(config: ConfigService): ExplainService {
  return config.get<string>('EXPLAIN_PROVIDER', 'mock') === 'llm'
    ? new LlmExplainService(config)
    : new MockExplainService();
}
