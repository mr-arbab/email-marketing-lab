# Stop Declaring A/B Winners Too Early: A Practical Pre-Send Routine for Email Teams

Most email teams lose money in two quiet ways: they send campaigns with fixable basics wrong, and they act on A/B results that are mostly noise. Email Marketing Lab is a free, offline toolkit that targets both. It runs in your browser or from the command line, and nothing is uploaded.

## 1. Inspect before you send

Take a synthetic campaign from a fictional company, Northwind Demo Co.:

- Subject: "LAST CHANCE!!! Our biggest spring sale on analytics workshops is happening right now"
- Preheader: repeats the subject
- CTA: "Click here"
- Body: "Results are guaranteed." No unsubscribe line.
- Consent: not declared

The inspector flags a long subject, shouting and stacked punctuation, a duplicated preheader, a vague CTA, a guarantee claim, a missing unsubscribe mechanism, and missing consent confirmation. Each finding shows the evidence and a fix. They are heuristics, not predictions: the tool does not know whether a filter would block this email, and it does not certify compliance.

## 2. Read A/B results honestly

Synthetic result: A converted 200 of 10,000 (2.00%); B converted 250 of 10,000 (2.50%). That is +0.50 points, a 25% relative lift. A pooled two-proportion z-test gives z ≈ 2.38 and p ≈ 0.017, so the gap is unlikely to be pure chance at α = 0.05. Even so, the lab says "difference detected," not "winner": confirm it on the next send.

Now take 40 recipients per arm with 2 vs 9 conversions. B looks four times better, but the test assumptions fail, so the lab answers **insufficient evidence**. A higher observed rate alone is never a verdict. Checking daily and stopping when p dips below 0.05, or testing five subject lines at once, raises false-positive risk. Fix the sample size and metric before the send.

## 3. Forecast the money, labelled as a forecast

Assume 20,000 delivered, 2.5% CTR, 4% click-to-purchase, $60 AOV, 55% margin, $400 cost:

| Metric | Value |
|---|---|
| Clicks | 500 |
| Purchases | 20 |
| Revenue | $1,200 |
| Gross profit | $660 |
| Net contribution | $260 |
| ROI | 65% |
| Break-even conversion | 2.42% |

Break-even shows the required click-to-purchase rate. The forecast covers campaign cost if click-to-purchase stays above about 2.4%. Swap in measured results after sending and compare them with the forecast.

## 4. Confirm the plumbing

The readiness checklist covers permission, SPF, DKIM, DMARC, sender identity, unsubscribe, bounces, complaints, mobile readability, and honest subjects. Items default to **unknown**. Only things you verified yourself can be marked confirmed, and the tool performs no DNS queries.

## Try it

Run locally: `node bin/email-lab.mjs inspect examples/campaign.json`.

*Limits: heuristic findings, self-declared consent, forecasts from assumptions. Use the lab to prepare, not to certify.*

https://github.com/mr-arbab/email-marketing-lab
https://mr-arbab.github.io/email-marketing-lab/
https://github.com/mr-arbab/email-marketing-lab/blob/main/skills/email-marketing-lab/SKILL.md

[Published PhynixClub resource](https://joinphynixclub.com/explore/p/7fe3d7f2-ffd3-4b2d-bcda-6d8644fb158b)
