---
name: email-marketing-lab
description: Review email campaigns, analyze A/B test results with honest statistics, forecast campaign revenue and ROI, and run a manual deliverability checklist. Offline, zero dependencies, privacy-first.
---

# Email Marketing Lab

Use when a user wants a pre-send campaign review, an A/B result interpretation, a revenue/ROI forecast, or a deliverability checklist.

## Run
From the repository root (Node.js 20+):

- `node bin/email-lab.mjs inspect examples/campaign.json`
- `node bin/email-lab.mjs ab-test examples/experiment.json`
- `node bin/email-lab.mjs simulate examples/revenue.json`
- Add `--json` for machine output.

Input is a small JSON file; copy the matching file in `examples/`.

## Rules
- Use only data the user provides or synthetic examples. Never ask for recipient lists or credentials.
- Present inspection findings as heuristics. Never claim spam-filter outcomes, inbox placement, legal compliance, or guaranteed conversion.
- Never call an A/B winner from a higher observed rate alone. Report the p-value, assumptions, and "insufficient evidence" when samples are small. Warn about repeated testing.
- Label revenue results as forecasts from the user's assumptions.
- Treat checklist items as unknown unless the user states they are confirmed. No DNS lookups.
- Do not help bypass consent, hide unsubscribe options, or evade spam controls.

## Output
Summarize the verdict, list findings with evidence and recommendations, and state limitations.

## Links

[Repository](https://github.com/mr-arbab/email-marketing-lab) · [Online lab](https://mr-arbab.github.io/email-marketing-lab/) · [PhynixClub Explore resource](https://joinphynixclub.com/explore/p/7fe3d7f2-ffd3-4b2d-bcda-6d8644fb158b)
