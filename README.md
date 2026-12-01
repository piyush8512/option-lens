# OptionLens

OptionLens is a snapshot-based options strategy analyser. It lets a signed-in user upload one expiry of an option chain, assemble up to four legs, and compare theoretical P&L today with exact expiry payoff. The project is TypeScript end to end: Next.js frontend, NestJS REST API, PostgreSQL via Prisma, and MongoDB via Mongoose.

## Start the full stack

Install Docker Desktop with Compose, then run from the repository root:

```bash
docker compose up --build
```

Compose starts PostgreSQL and MongoDB, applies the included Prisma migration, starts the API, then starts the web app after the API health check passes. Open [http://localhost:3000](http://localhost:3000). API documentation is at [http://localhost:4000/api/docs](http://localhost:4000/api/docs).

After pulling or editing code, run `docker compose up --build` to rebuild the app images. This keeps the database volumes. Avoid `docker compose down -v` unless you intend to erase the saved database data.

The compose file has local development defaults, so no setup step is needed for a first run. To customize them, copy `.env.example` to `.env`. Change the JWT secret and demo password before exposing the API outside a local machine. The default explanation provider is a deterministic mock. To use the OpenAI-compatible provider, set `EXPLAIN_PROVIDER=llm` and provide `LLM_API_KEY` and `LLM_MODEL`.

To stop the services, press Ctrl+C and run `docker compose down`. Persisted database data is kept in named volumes; add `-v` to `down` only when you want to remove it.

## Try the app

1. Click **Sign in with demo account** for one-click access, or enter `demo@optionlens.local` / `OptionLensDemo2026!` manually. You can also create an account with a password of at least eight characters.
2. Upload [sample-option-chain.csv](./sample-option-chain.csv). The sample is a NIFTY chain with a December 31, 2026 expiry, spot 22,000 and lot size 50. Enter the snapshot time in IST and before expiry.
3. Choose Long straddle, Bull call spread or Iron condor, or create your own one-to-four leg strategy.
4. Analyze the position, inspect the chart, exact payoff summary and Greeks, then save it or request an explanation. Each analysis also has an **Open saved result** link that works after a page refresh.

CSV headers must be `symbol,expiry,strike,type,ltp,bid,ask,oi`. Upload one expiry at a time. Expiry values use `YYYY-MM-DD`; option types are `CE` and `PE`. Spot, lot size and snapshot time are entered with the upload. Invalid rows are reported by their source row number.

## Architecture

- `apps/web` contains the Next.js App Router UI, auth forms, CSV upload, strategy builder, charts and results. Recharts renders the expiry and theoretical-today P&L curves; saved analyses reopen at `/analysis/[id]`.
- `apps/api/src/engine` is a pure TypeScript pricing module with no Nest, database or HTTP dependency. It calculates Black–Scholes prices, bisection implied volatility, Greeks, exact piecewise payoff and a theoretical value curve.
- Nest modules divide authentication, chain upload, strategies, explanations and health. DTO validation, a bearer JWT guard and a global error filter apply at the HTTP boundary.
- PostgreSQL stores users and saved strategy definitions/legs. Passwords are bcrypt hashes. MongoDB stores uploaded chain snapshots and computed analysis snapshots.
- `ExplainService` is one interface with mock and LLM-backed implementations. `EXPLAIN_PROVIDER` chooses the implementation; the prompt is in `apps/api/src/explain/explain.prompt.ts`.

## Assignment files

- [REVIEW.md](./REVIEW.md) contains the Part B review, ranking, and regression-test example.
- [ANSWERS.md](./ANSWERS.md) contains the five Part C answers and research links.
- [AI_USAGE.md](./AI_USAGE.md) records AI use, the prompt themes, and defects caught during review.
- [LEARNING.md](./LEARNING.md) is a walkthrough for explaining the architecture, pricing math, assumptions and tests.

## How the engine works

Consider a bull call spread on a 50-unit lot: buy one 22,000 CE at ₹168 and sell one 22,500 CE at ₹37.

1. Net premium paid = `(₹168 - ₹37) × 50 = ₹6,550` debit.
2. Spread width = `₹22,500 - ₹22,000 = ₹500` per unit.
3. Maximum profit = `(₹500 - ₹131) × 50 = ₹18,450`.
4. Maximum loss = `₹131 × 50 = ₹6,550`.
5. Breakeven = `₹22,000 + ₹131 = ₹22,131` at expiry.

For expiry payoff, each leg contributes its signed intrinsic value minus its entry premium, multiplied by lots and lot size. The engine evaluates payoff at zero and every unique strike; between adjacent strikes it is linear, so a zero crossing is interpolated exactly. It also checks the right-tail slope to detect unlimited profit or loss. It does not estimate maximum risk or breakevens from a sampled chart.

For each leg, implied volatility is solved from that row's LTP and the uploaded spot, strike, time and risk-free rate. Bisection searches volatility from near zero to 500%. A leg with price below intrinsic value or an unsolvable premium keeps its payoff but reports unavailable IV and Greeks. The theoretical-today curve reprices each solvable leg with its own IV over spot values around the snapshot spot.

## Time, units and rounding

The snapshot timestamp is an ISO timestamp with an explicit offset. Expiry is the expiry date at 15:30 in `Asia/Kolkata` (UTC+05:30). The snapshot must be earlier than that instant; elapsed calendar time is divided by 365. The risk-free rate is continuously compounded and defaults to 6.5%.

Prices, strikes, premiums and Greeks remain unrounded in the engine. The UI rounds rupee summaries to the nearest rupee and displays Greeks at a readable precision. The current implementation uses JavaScript `number` and PostgreSQL `Float` values; this is appropriate for an analysis demo but not a settlement or accounting ledger. A production trading system should use decimal arithmetic with a defined paise rounding policy and validate the exchange's current lot sizes and contract metadata.

Delta and gamma are per ₹1 underlying move and its delta change. Theta is per calendar day. Vega is per one implied-volatility percentage point. Each signed Greek is multiplied by lots × lot size; sold options have the opposite sign from bought options.

## Engine tests

Run all required pricing/payoff cases with:

```bash
pnpm install
pnpm test:engine
```

The Jest suite covers iron-condor max profit, max loss and both breakevens; unlimited short-straddle loss; recovery of known volatility; put–call parity; and the 15:30 IST expiry boundary.

## API integration checks

Run the HTTP-level checks with:

```bash
pnpm test:integration
```

These checks exercise signup/token handling, protected multipart chain upload and read, and strategy DTO validation and routing. They use service doubles, so no database is required; they verify the HTTP boundary rather than PostgreSQL or MongoDB persistence.

## Known limitations

- This is a single uploaded snapshot, not a live market data application. It does not stream quotes or recalculate Greeks as prices move.
- The chain validator accepts one expiry and enforces unique strike/type rows. It does not validate exchange symbol conventions, quote freshness, or whether a quote is crossed by a source-specific market rule beyond bid ≤ ask.
- Pricing assumes European exercise, no dividends and a flat configured risk-free rate. It does not fit an IV smile, apply discrete dividends, or model American exercise.
- Probability of profit and the optional IV slider are not implemented.
- The LLM provider expects an OpenAI-compatible Chat Completions API. Its explanation is constrained by prompt, but an external model can still make mistakes; the mock stays deterministic.
- Demo credentials and the local JWT fallback are not production secrets. A deployed version needs a strong secret, HTTPS, rate limits, secure operational logging, backup/retention rules and an explicit data provider.
- A hosted deployment, public repository, demo login and screen recording require external accounts and user-managed publishing; this workspace contains the runnable application and sample data.
