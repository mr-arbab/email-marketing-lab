# Email Marketing Lab

**Build better campaigns, not more spam.** A privacy-first, zero-dependency toolkit by [PhynixClub](https://joinphynixclub.com). Version 0.1.0 · MIT.

Four modules: **Campaign Inspector**, **A/B Testing Lab**, **Revenue Simulator**, **Deliverability Readiness** checklist. One deterministic engine (`docs/core.mjs`) powers both the CLI and the static browser app (`docs/`, GitHub Pages ready).

[Online lab](https://mr-arbab.github.io/email-marketing-lab/) · [Agent Skill](https://github.com/mr-arbab/email-marketing-lab/blob/main/skills/email-marketing-lab/SKILL.md) · [PhynixClub Explore resource](https://joinphynixclub.com/explore/p/7fe3d7f2-ffd3-4b2d-bcda-6d8644fb158b)

## Quick start (Node.js 20+)

```sh
node bin/email-lab.mjs inspect  examples/campaign.json
node bin/email-lab.mjs ab-test  examples/experiment.json
node bin/email-lab.mjs simulate examples/revenue.json
node bin/email-lab.mjs readiness            # manual checklist, all "unknown"
node bin/email-lab.mjs --help
npm test                                    # offline test suite
```

Add `--json` for JSON output. Browser app: serve `docs/` with any static server (ES modules need http, not `file://`), e.g. `python3 -m http.server -d docs`.

## Input examples

- `examples/campaign.json`: `subject`, `preheader`, `body`, `cta`, `objective`, `consent` (true/false).
- `examples/experiment.json`: `a` / `b` with `delivered`, `conversions`; optional `alpha` (default 0.05).
- `examples/revenue.json`: `delivered`, `ctr` (%), `conversion` (%), `aov`, `margin` (%), `cost`.
- Readiness: `{ "spf": "confirmed", "dmarc": "missing" }`. Keys: permission, spf, dkim, dmarc, sender, unsubscribe, bounces, complaints, mobile, honest. Anything else is `unknown`.

All examples are synthetic.

## Formulas

- Rate = conversions ÷ delivered. Absolute difference = pB − pA. Relative lift = (pB − pA) ÷ pA (n/a if pA = 0).
- A/B test: pooled two-proportion z-test, two-sided. p̂ = (xA + xB)/(nA + nB); z = (pB − pA) / √(p̂(1 − p̂)(1/nA + 1/nB)); p = erfc(|z|/√2) (approximation error < 1.2e-7). Also an unpooled 95% CI for the difference.
- Validity: requires expected counts ≥ 10 in all four cells (conversions and non-conversions per variant); otherwise the result is **insufficient evidence** and no p-value is shown. Under 1,000 delivered per variant is flagged as small.
- Clicks = delivered × CTR. Purchases = clicks × conversion. Revenue = purchases × AOV. Gross profit = revenue × margin. Net contribution = gross profit − cost. ROI = net ÷ cost (n/a if cost = 0). Break-even conversion = cost ÷ (clicks × AOV × margin) (n/a if denominator is 0).

## Privacy and responsible use

No network access, backend, database, storage, cookies, analytics, or external scripts. The browser app renders all input as text and enforces a strict Content-Security-Policy. The CLI reads one local file (max 200 KB). Input text is capped and control characters are stripped. Use synthetic data or content you are entitled to analyze. Do not use this to bypass consent, hide unsubscribe options, or evade spam controls.

## Limitations

- Inspector findings are **heuristics** (pattern checks), labelled `rule`, `heuristic`, or `declaration`. They do not predict spam-filter decisions, inbox placement, legal compliance, or conversion.
- Consent and checklist items are self-declared and cannot be verified. No DNS lookups are made.
- A significant A/B result is not a guaranteed winner. Repeated looks, early stopping, many variants, and small samples inflate false positives. Assumes random assignment and independent recipients.
- Revenue results are forecasts from your assumptions, not observations. Margin, returns, and attribution are simplified.
