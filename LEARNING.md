# OptionLens study guide

This is a walkthrough to help me explain the project, its calculations and its limits. It is not a substitute for reading the code or checking the original assignment. If I am asked about a feature, I should be able to point to the file that implements it and explain one example.

## 1. What the app does

OptionLens analyses an options strategy against one uploaded option-chain snapshot. A user signs in, uploads a CSV for one expiry, chooses up to four option legs, and sees the expiry payoff, a theoretical value curve for today, per-leg IV and Greeks, and an explanation. Analyses and strategies can be saved and reopened.

It is not connected to a live exchange feed. If prices change, the user needs to upload a new snapshot and analyse again. The result is theoretical and depends on the uploaded prices and the model assumptions.

## 2. How a request moves through the app

1. **Web app:** `apps/web/src/components/option-lens.tsx` coordinates sign-in, upload, strategy building and analysis requests. Smaller components render those steps and the results.
2. **API:** NestJS controllers receive requests. The auth guard protects user-specific operations. Chain upload validates rows, stores the snapshot, and returns the data needed by the strategy builder.
3. **Persistence:** PostgreSQL with Prisma stores users and saved strategy definitions. MongoDB stores uploaded chain snapshots and analysis snapshots.
4. **Analysis:** The API resolves each selected leg to its uploaded chain premium and calls the pure TypeScript engine in `apps/api/src/engine`.
5. **Results:** The API returns payoff, today curve, IV and Greeks. The web app renders those values. The explanation service uses either the deterministic mock or a configured OpenAI-compatible provider.

Useful files to open during a walkthrough:

- `apps/api/src/engine/engine.ts` — input checks, per-leg IV and Greeks, and the today curve.
- `apps/api/src/engine/payoff.ts` — signed expiry payoff, breakevens and unlimited-tail checks.
- `apps/api/src/engine/black-scholes.ts` — option price, IV solver and Greeks.
- `apps/api/src/chains/chains.service.ts` — CSV validation, snapshot storage and analysis setup.
- `apps/api/src/explain/explain.prompt.ts` and `explain.service.ts` — explanation prompt and validation.
- `apps/web/src/components/analysis-results-panel.tsx` — results display.

## 3. The central pricing ideas

### Signed quantity

For each leg, the engine uses:

`direction × lots × lot size`

`direction` is +1 for BUY and −1 for SELL. This means the same price change helps a bought option and hurts a sold option.

### Expiry payoff

At expiry, a call is worth `max(spot − strike, 0)` and a put is worth `max(strike − spot, 0)`. The engine subtracts the entry premium, multiplies by the signed quantity, and sums all legs:

`leg P&L = signed quantity × (intrinsic value − premium)`

The payoff is piecewise linear and only changes slope at a strike. The engine evaluates spot zero and every distinct strike. It finds breakevens by solving the linear segments between points, not by guessing from the chart. It checks the right-tail call slope to identify an unlimited result.

### Worked example: bull call spread

Buy one 22,000 call for ₹168 and sell one 22,500 call for ₹37, with a 50-unit lot:

- Net debit: `(₹168 − ₹37) × 50 = ₹6,550`.
- Maximum loss: the debit, ₹6,550.
- Spread width: `₹22,500 − ₹22,000 = ₹500` per unit.
- Maximum profit: `(₹500 − ₹131) × 50 = ₹18,450`.
- Breakeven: `₹22,000 + ₹131 = ₹22,131`.

The maximum loss is the premium paid because both options are calls and the long call limits the spread's downside. The maximum profit is reached at or above the short call strike.

## 4. IV, Greeks and the “today” curve

The engine solves implied volatility separately for each selected leg from that leg's uploaded LTP, spot, strike, time and rate. It uses bisection. If the premium is below intrinsic value or the solver cannot find a value in its search range, IV and Greeks are unavailable for that leg.

Black–Scholes Greeks are multiplied by signed lots and lot size before they are added to the strategy total:

- **Delta:** approximate option-value change for a ₹1 underlying move.
- **Gamma:** how delta changes as the underlying moves.
- **Theta:** approximate value change per calendar day. The formula is divided by 365.
- **Vega:** approximate value change for a one percentage-point change in IV. The formula is multiplied by 0.01.

The “today” curve reprices each leg at 61 spot points within roughly ±30% of the uploaded spot. It keeps each leg's solved IV and time to expiry fixed while changing spot. That makes it a theoretical scenario curve, not a forecast. The expiry payoff does not depend on a live tick and is calculated separately.

## 5. Key assumptions and limitations

- Snapshot time must be before expiry at 15:30 India time. Time to expiry is elapsed seconds divided by 365 days.
- The risk-free rate defaults to 6.5% and is continuously compounded. The model assumes European exercise and no dividends.
- The uploaded chain supplies one expiry. IV is solved from each leg's LTP; the engine does not fit a volatility smile or skew. When spot moves in the today curve, each leg's IV stays fixed.
- This is not a settlement or accounting ledger. The app uses JavaScript numbers and PostgreSQL floating-point values; production money handling would need explicit decimal and rounding rules.
- The LLM provider is optional. The prompt and output checks reduce some errors, but cannot guarantee that every explanation is correct. No live LLM response was verified for this project.

## 6. How to talk about the tests

The engine tests cover an iron condor's bounded payoff and breakevens, unlimited loss on a short straddle, recovering a known IV, put–call parity, the 15:30 IST expiry cutoff, and an unsolvable IV case. Explanation tests cover unsupported numbers, advice phrases, and zero-Greek behavior. HTTP integration checks exercise auth and routes with service doubles; they do not prove real PostgreSQL or MongoDB persistence.

Useful commands from the repo root:

```bash
pnpm test:engine
pnpm test:integration
docker compose up --build
```

I should run the commands myself before claiming the current checkout passes them in my environment.

## 7. Questions I should be ready to answer

**Why is the engine separate from NestJS?**  
It keeps pricing deterministic and easy to test. The same calculation code does not need a database or HTTP server to run.

**Why not calculate breakevens from the chart?**  
The chart is sampled and can miss the exact zero crossing. The expiry payoff is linear between strikes, so the engine solves the crossing from exact points.

**What does the today curve assume?**  
It changes spot while holding time and each leg's solved IV constant. It is a theoretical comparison based on one uploaded snapshot.

**What would I improve for production?**  
Use a validated live market-data source, handle stale quotes, fit and interpolate a volatility surface carefully, use decimal money arithmetic, apply exchange metadata and fee schedules, and add database-backed operational monitoring and persistence tests.

**What should I say if asked whether the LLM was tested live?**  
No live API key was configured. I tested the deterministic mock and its validation behavior; I should not claim that a live model response was verified.
