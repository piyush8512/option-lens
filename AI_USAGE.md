# AI use

I used Codex as a coding assistant while building OptionLens and preparing the assignment files. I used it to draft code, tests and explanations, then checked the important calculations against the engine and worked examples. I’m keeping this note specific to what happened in this project; the prompts below are summaries, not exact transcripts.

I also put together [`LEARNING.md`](LEARNING.md) as a study aid. I want to be able to explain how the app works and where its results come from, instead of treating a document as proof that the work is correct.

## Prompts that helped

1. **Build the pricing engine as a separate TypeScript module.** The useful constraint was to keep Black–Scholes, implied-volatility solving, Greeks and expiry payoff independent of NestJS and the database. That made it easier to check calculations before connecting the engine to the app.
2. **Check strategy results with worked cases.** I used examples such as an iron condor and short straddle, then checked breakevens, maximum profit and loss, put–call parity and recovery of a known volatility. These checks helped catch mistakes that a successful build would not catch.
3. **Review the fills code using signed quantities and rupee examples.** This helped surface how an incorrect average premium or close direction could turn a loss into a displayed gain. I added worked examples to [`REVIEW.md`](REVIEW.md). The original source was missing from this project folder, but I later found a verbatim copy in the downloaded comparison checkout. I checked the expressions there; I have not run that checkout's test suite myself.
4. **Make the explanation prompt follow the analysis data.** I asked for plain-language output that uses the full signed strategy, preserves supplied numbers and treats zero theta or vega as neutral. The deterministic mock also needed its wording updated to follow that rule.

## Things I had to correct or check

- An early chart version paired expiry-payoff points with the sampled theoretical-today curve by array index. The two series use different spot values. I changed the chart to interpolate the expiry payoff at the displayed spots; the engine still calculates breakevens from its exact piecewise payoff points.
- A zero-theta, zero-vega regression case made the mock explanation describe gains from time and volatility. I changed the prompt and both mock branches to call zero sensitivity neutral. This was a mock-provider result, not a live model response; no LLM key was configured.
- While reviewing Part B, working through the numbers showed why the first-fill average matters: starting from zero makes a ₹100 entry become a ₹50 basis. A long bought at ₹100 and sold at ₹90 can then be reported as a ₹3,000 gain instead of a ₹750 loss for a 75-unit lot. I reflected that in the ranking and added a separate regression example. I checked the expression against the copy in the downloaded checkout, but did not run its tests.

