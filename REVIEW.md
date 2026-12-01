# Part B — Review of the supplied fills code

## What the code is trying to do

In plain terms, an **execution fill** is one completed part of an order. A **position** is the amount of one contract left after buys and sells are netted. Its **average entry premium** is the per-unit price used as its cost basis. **Realized P&L** is from quantity already closed; **unrealized P&L** is the estimated gain or loss on what is still open, using the latest price (LTP).

`buildPositions` processes the fills, nets each contract into a signed quantity, keeps an average entry premium, and adds realized profit or loss when a fill closes part of a position. `dayPnl` adds that realized P&L to the estimated P&L on open positions, subtracts brokerage and transaction tax, then rounds the displayed totals.

## Findings, ranked by trader risk

The PDF text extraction flattens the code block, so the findings below identify the relevant expressions instead of relying on line numbers that may vary by copy.

1. **Highest risk — short-position realized P&L uses the long-position sign.** Expression: `(f.price - pos.avgPrice) * closing`. A sold option earns money when its premium falls; buying it back at a higher premium loses money. With the first-fill average bug below, selling one 75-unit lot at ₹100 stores an average of ₹50. Buying it back at ₹120 makes this expression report `(₹120 - ₹50) × 75 = +₹5,250`, while the correct result is `(₹100 - ₹120) × 75 = -₹1,500`. This believable wrong sign can mislead a trader. I rank it alongside the first-fill basis bug: both can create plausible but materially wrong P&L, unlike a missing quote that may visibly produce `NaN`.

2. **Highest risk — new and increased positions get the wrong average premium.** Expressions: `(0 + f.price) / 2` on the first fill and the unweighted average on later same-side fills. The first expression halves a ₹100 entry to ₹50. For a long bought at ₹100 and sold at ₹90, the long-close formula then reports `(₹90 - ₹50) × 75 = +₹3,000` instead of the correct `-₹750`. Later, adding nine lots at ₹120 to one lot at ₹100 should give a quantity-weighted average of ₹118, not an equal-weight average of ₹110. These plausible values can distort both realized and open-position P&L. This shares the top tier with the short-sign error because it affects new positions of either direction; both are silent, believable errors.

3. **A fill that crosses through zero does not reset the residual position's basis.** If a long 75-unit lot is sold with a 150-unit fill, the remaining position is short 75 units, but `avgPrice` stays the old long basis. The new short position and its future P&L are then measured from the wrong premium.

4. **Every contract is multiplied by one hard-coded lot size.** `NIFTY` and `BANKNIFTY` (and contracts over time) cannot safely share a universal multiplier. The `Fill` type does not carry a contract multiplier. Quantities, realized P&L, unrealized P&L and charges can all be mis-scaled, so displayed exposure and money amounts are wrong.

5. **Premium turnover omits the contract multiplier.** Premium is per underlying unit, but `f.price * f.lots` counts only lots. For one lot at ₹100 with lot size 75, turnover is ₹7,500, not ₹100. The illustrative STT is undercharged by a factor of 75.

6. **Brokerage is charged per fill, although the constant is per order.** One broker order may be executed in several fills. `Fill.id` identifies a fill, not necessarily its parent order, so the code can charge ₹20 repeatedly for a single order. Charges appear too high. The input needs a broker order ID and brokerage should be applied once per order under the configured fee rule.

7. **Fills are processed in array order and the supplied execution time is ignored.** If the broker response is not already chronological, the code can close or open the wrong quantity at a given point in the sequence. Position basis and realized P&L can change with response ordering. Sort by parsed execution instants (including their UTC offsets) with a stable tie-breaker, or explicitly require a sorted feed. “Today” should be defined in the exchange timezone, Asia/Kolkata.

8. **A missing LTP is not checked.** `ltp[p.symbol]` can be `undefined`, making unrealized P&L `NaN`. Rounding does not repair it; JSON serialization may turn the result into `null`. The trader sees a blank or missing number instead of a clear stale/missing quote error. If closed positions remain in the map, even a zero-quantity row can produce `NaN` from `undefined - avgPrice` multiplied by zero.

9. **Possible missing overnight-position baseline (depends on the assignment's input contract).** If the supplied fills are only today's activity, the position book still needs the prior-close positions to calculate today's realized result and open-position P&L. A close against an overnight position could otherwise be mistaken for a new opening fill. The code cannot infer those positions from today's fills alone; confirm whether the brief expects them as input before treating this as a defect.

10. **The illustrative charge model is incomplete for a production ledger.** It omits other possible charges such as exchange transaction charges, GST and stamp duty. The brief calls the STT rate illustrative, so I do not treat that constant as a current-rate claim. As of April 1, 2026, STT on sale of an option is 0.15% of premium and is payable by the seller; the exercised-option rule uses intrinsic value. A production fee model should apply the relevant side and current schedule. [NSE circular on revised STT rates](https://nsearchives.nseindia.com/content/circulars/FATAX73524.pdf).

The quantity basis and per-order brokerage aggregation findings remain defects even under an illustrative STT rate.

## Test for the highest-risk defect

This regression example expects a losing short to remain a loss. It fails against the supplied implementation because the first-fill average is halved and the short-close sign is wrong; both defects must be fixed for this exact expected value to pass:

```ts
import { buildPositions } from './code-under-review';

describe('short option realized P&L', () => {
  it('reports a loss when a short is bought back above its sale premium', () => {
    const position = buildPositions([
      {
        id: 'fill-1',
        symbol: 'NIFTY 31DEC 22000 CE',
        side: 'SELL',
        lots: 1,
        price: 100,
        time: '2026-12-01T09:20:15+05:30',
      },
      {
        id: 'fill-2',
        symbol: 'NIFTY 31DEC 22000 CE',
        side: 'BUY',
        lots: 1,
        price: 120,
        time: '2026-12-01T10:20:15+05:30',
      },
    ]).get('NIFTY 31DEC 22000 CE');

    expect(position?.realised).toBe(-1500);
  });
});
```

This separate case isolates the first-fill average defect: the sign for closing a long is otherwise the correct one, but the stored ₹50 basis makes the code report a gain instead of the ₹750 loss.

```ts
describe('first-fill average premium', () => {
  it('keeps the full entry premium when a long is closed at a loss', () => {
    const position = buildPositions([
      {
        id: 'fill-1',
        symbol: 'NIFTY 31DEC 22000 CE',
        side: 'BUY',
        lots: 1,
        price: 100,
        time: '2026-12-01T09:20:15+05:30',
      },
      {
        id: 'fill-2',
        symbol: 'NIFTY 31DEC 22000 CE',
        side: 'SELL',
        lots: 1,
        price: 90,
        time: '2026-12-01T10:20:15+05:30',
      },
    ]).get('NIFTY 31DEC 22000 CE');

    expect(position?.realised).toBe(-750);
  });
});
```

## AI use for this review

I used Codex to help enumerate likely defects, then checked the arithmetic against signed quantities and premium units. The review includes worked fill examples and regression cases for the short-close sign and first-fill average. The overnight-position point is an input-contract assumption, not a confirmed defect. The original source was missing from this project folder when I drafted the review; I later found a verbatim copy in the downloaded comparison checkout and checked the expressions against it. I have not run these regression snippets against that checkout, so the expected results here are calculated from the formulas and stated 75-unit multiplier. I left out possible issues such as duplicate-fill handling and input validation unless supported by the source and assignment assumptions.
