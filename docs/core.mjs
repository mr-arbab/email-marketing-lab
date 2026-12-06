// Email Marketing Lab — shared deterministic engine (browser + Node). Zero dependencies.
// All findings are heuristics or manual self-reports. Nothing here predicts spam filtering,
// inbox placement, legal compliance, or conversion.

export const VERSION = '0.1.0';
export const LIMITS = { text: 20000, subject: 300, short: 200, count: 1e9 };

export const DISCLAIMER =
  'Heuristic review of text you supplied. This is not a prediction of spam-filter decisions, inbox placement, legal compliance, or conversion results.';

const clean = (v, max = LIMITS.text) =>
  String(v ?? '')
    // strip control chars except tab/newline
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F‪-‮⁦-⁩]/g, '')
    .slice(0, max);

const excerpt = (s, n = 80) => {
  const t = clean(s).replace(/\s+/g, ' ').trim();
  return t.length > n ? t.slice(0, n - 1) + '…' : t;
};

const finding = (severity, basis, title, evidence, recommendation) => ({
  severity, basis, title, evidence: excerpt(evidence, 120), recommendation,
});

const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);

function invalid(module, title, errors) {
  return { module, title, valid: false, errors, verdict: 'invalid_input', metrics: [], findings: [], notes: [], disclaimer: DISCLAIMER };
}

function num(obj, key, label, errors, { min = -Infinity, max = Infinity, int = false } = {}) {
  const raw = obj?.[key];
  if (raw === undefined || raw === null || raw === '' || typeof raw === 'boolean') {
    errors.push(`${label} is required.`);
    return NaN;
  }
  const n = typeof raw === 'number' ? raw : Number(String(raw).trim());
  if (!Number.isFinite(n)) { errors.push(`${label} must be a finite number.`); return NaN; }
  if (n < min || n > max) { errors.push(`${label} must be between ${min} and ${max}.`); return NaN; }
  if (int && !Number.isInteger(n)) { errors.push(`${label} must be a whole number.`); return NaN; }
  return n;
}

// ---------- A. Campaign inspector ----------
const GENERIC_CTA = /^(click here|here|submit|learn more|read more|more|go|click|press|button)$/i;
const CLAIMS = [
  [/\bguarantee[sd]?\b/i, 'Absolute guarantee wording'],
  [/\b100\s*%\s*(free|safe|guaranteed|risk[- ]free|results?)\b/i, '100% claim'],
  [/\brisk[- ]free\b|\bno risk\b/i, 'Risk-free claim'],
  [/\bget rich\b|\bmake \$?\d[\d,]*\s*(a|per)\s*(day|week|month)\b/i, 'Income claim'],
  [/\byou(?:'ve| have)? (?:won|been selected)\b/i, 'Prize/selection claim'],
  [/\b(last chance|act now|expires? (?:today|tonight|soon)|only \d+ left)\b/i, 'Urgency claim (verify it is true)'],
  [/\bcures?\b|\bmiracle\b/i, 'Health/miracle claim'],
  [/\bfree\b[^.\n]{0,30}\b(no strings|nothing to pay)\b/i, 'Unconditional "free" claim'],
];

export function inspectCampaign(input) {
  const T = 'Campaign Inspection';
  if (!isObj(input)) return invalid('inspect', T, ['Input must be a JSON object.']);
  const subject = clean(input.subject, LIMITS.subject).trim();
  const preheader = clean(input.preheader, LIMITS.subject).trim();
  const body = clean(input.body);
  const cta = clean(input.cta, LIMITS.short).trim();
  const objective = clean(input.objective, LIMITS.short).trim();
  const consent = input.consent;
  const f = [];

  if (!subject) f.push(finding('high', 'rule', 'Subject line is missing', '(empty)', 'Add a clear, honest subject line.'));
  else {
    if (subject.length > 60)
      f.push(finding('medium', 'heuristic', 'Subject line is long', `${subject.length} characters: ${subject}`, 'Many clients truncate near 40–60 characters on mobile; put the key idea first.'));
    const letters = subject.replace(/[^A-Za-z]/g, '');
    const capsWords = subject.split(/\s+/).filter((w) => w.replace(/[^A-Za-z]/g, '').length >= 3 && w === w.toUpperCase() && /[A-Z]/.test(w));
    if (letters.length >= 8 && (letters.replace(/[^A-Z]/g, '').length / letters.length > 0.5 || capsWords.length >= 2))
      f.push(finding('medium', 'heuristic', 'Excessive capitalization in subject', capsWords.join(' ') || subject, 'Use sentence case; reserve capitals for names and acronyms.'));
    if (/[!?]{2,}|!.*!/.test(subject) || (subject.match(/[!?$%]/g) || []).length > 2)
      f.push(finding('medium', 'heuristic', 'Excessive punctuation in subject', subject, 'Limit to at most one "!" or "?" and avoid stacked symbols.'));
    if (/^\s*(re|fwd?)\s*:/i.test(subject))
      f.push(finding('high', 'heuristic', 'Subject imitates a reply/forward', subject, 'Do not fake conversation threading; it misleads recipients.'));
  }

  if (preheader && subject) {
    const n = (s) => s.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
    const a = n(subject), b = n(preheader);
    if (a && b && (a === b || a.includes(b) || b.includes(a)))
      f.push(finding('low', 'heuristic', 'Preheader duplicates the subject', preheader, 'Use the preheader to add new information, not repeat the subject.'));
  } else if (!preheader) {
    f.push(finding('low', 'rule', 'Preheader is missing', '(empty)', 'Add a preheader that complements the subject; otherwise clients show body text.'));
  }

  if (!cta) f.push(finding('high', 'rule', 'Primary CTA is missing', '(empty)', 'Define one primary action for this campaign.'));
  else {
    if (GENERIC_CTA.test(cta) || cta.split(/\s+/).length > 7)
      f.push(finding('medium', 'heuristic', 'CTA is unclear', cta, 'Use a short action phrase that says what happens next, e.g. "Book your demo".'));
    if (body && !body.toLowerCase().includes(cta.toLowerCase()))
      f.push(finding('medium', 'rule', 'CTA text does not appear in the body', cta, 'Make sure the body contains the CTA text or link label.'));
  }

  if (!body.trim()) f.push(finding('high', 'rule', 'Email body is missing', '(empty)', 'Paste the email body to check footer and claims.'));
  else {
    if (!/unsubscribe|opt[- ]?out|manage (?:your )?(?:email )?(?:preferences|subscription)/i.test(body))
      f.push(finding('high', 'rule', 'No unsubscribe information found', '(no match for unsubscribe / opt-out / manage preferences)', 'Include a clear, working unsubscribe mechanism. Check the rules that apply to you.'));
    if (!/(sent by|from the team at|©|&copy;|copyright|\b(?:inc|llc|ltd|gmbh|corp)\b\.?|\d{1,6}\s+\w[\w\s.]{2,30}\b(?:street|st|ave|avenue|road|rd|blvd|lane|ln)\b|\bP\.?O\.? Box\b)/i.test(body))
      f.push(finding('medium', 'heuristic', 'Sender identity not detected', '(no company name, copyright, or postal address pattern)', 'Identify who is sending the email (organization name and, where required, a postal address).'));
    for (const [re, label] of CLAIMS) {
      const m = body.match(re) || subject.match(re);
      if (m) f.push(finding('medium', 'heuristic', `Potentially misleading claim: ${label}`, m[0], 'Only keep claims you can substantiate; state conditions plainly.'));
    }
  }

  if (consent === true) { /* declared */ }
  else if (consent === false)
    f.push(finding('high', 'declaration', 'Audience consent not declared', 'consent = false', 'Do not send until recipients have opted in or you have confirmed another lawful basis.'));
  else
    f.push(finding('high', 'declaration', 'Consent confirmation is missing', '(consent not provided)', 'Confirm that every recipient opted in. This tool cannot verify consent.'));

  if (!objective) f.push(finding('low', 'rule', 'Campaign objective is missing', '(empty)', 'State one measurable objective (e.g. demo bookings).'));

  const order = { high: 0, medium: 1, low: 2 };
  f.sort((x, y) => order[x.severity] - order[y.severity]);
  const c = (s) => f.filter((x) => x.severity === s).length;
  return {
    module: 'inspect', title: T, valid: true, errors: [],
    verdict: f.length === 0 ? 'no_findings' : 'findings',
    metrics: [
      { label: 'Subject length', value: `${subject.length} chars` },
      { label: 'High / Medium / Low', value: `${c('high')} / ${c('medium')} / ${c('low')}` },
      { label: 'Consent', value: consent === true ? 'declared by user (unverified)' : 'not declared' },
    ],
    findings: f,
    notes: ['"rule" = deterministic presence check; "heuristic" = pattern-based judgement that can be wrong; "declaration" = based on what you stated.', 'No findings does not mean the campaign is compliant or will reach the inbox.'],
    disclaimer: DISCLAIMER,
  };
}

// ---------- B. A/B testing ----------
function erfc(x) { // Numerical Recipes Chebyshev, |error| < 1.2e-7
  const z = Math.abs(x), t = 1 / (1 + 0.5 * z);
  const r = t * Math.exp(-z * z - 1.26551223 + t * (1.00002368 + t * (0.37409196 + t * (0.09678418 + t * (-0.18628806 + t * (0.27886807 + t * (-1.13520398 + t * (1.48851587 + t * (-0.82215223 + t * 0.17087277)))))))));
  return x >= 0 ? r : 2 - r;
}
export const pFromZ = (z) => Math.min(1, erfc(Math.abs(z) / Math.SQRT2));

export function abTest(input) {
  const T = 'A/B Test Analysis';
  if (!isObj(input)) return invalid('ab-test', T, ['Input must be a JSON object.']);
  const errors = [];
  const a = isObj(input.a) ? input.a : {}, b = isObj(input.b) ? input.b : {};
  if (!isObj(input.a)) errors.push('Variant A object is required.');
  if (!isObj(input.b)) errors.push('Variant B object is required.');
  const nA = num(a, 'delivered', 'A delivered', errors, { min: 1, max: LIMITS.count, int: true });
  const nB = num(b, 'delivered', 'B delivered', errors, { min: 1, max: LIMITS.count, int: true });
  const xA = num(a, 'conversions', 'A conversions', errors, { min: 0, max: Number.isFinite(nA) ? nA : LIMITS.count, int: true });
  const xB = num(b, 'conversions', 'B conversions', errors, { min: 0, max: Number.isFinite(nB) ? nB : LIMITS.count, int: true });
  let alpha = 0.05;
  if (input.alpha !== undefined && input.alpha !== '') {
    alpha = Number(input.alpha);
    if (!(alpha >= 0.001 && alpha <= 0.1)) errors.push('alpha must be between 0.001 and 0.1.');
  }
  if (errors.length) return invalid('ab-test', T, errors);

  const pA = xA / nA, pB = xB / nB, diff = pB - pA;
  const lift = pA > 0 ? diff / pA : null;
  const pool = (xA + xB) / (nA + nB);
  const cells = [nA * pool, nA * (1 - pool), nB * pool, nB * (1 - pool)];
  const assumptionsOk = pool > 0 && pool < 1 && cells.every((c) => c >= 10);
  const seUn = Math.sqrt((pA * (1 - pA)) / nA + (pB * (1 - pB)) / nB);
  const ci = [diff - 1.96 * seUn, diff + 1.96 * seUn];
  const notes = [
    'Method: pooled two-proportion z-test (two-sided), normal approximation. Requires independent recipients randomly assigned to A or B, and expected counts ≥ 10 in all four cells.',
    'Repeated testing: checking results many times, stopping early when p dips below α, or running many variants/metrics inflates false positives. Fix sample size and metric before starting.',
    'Small samples give wide uncertainty and unstable lifts; a significant result from a small test often shrinks on replication.',
    'Statistical significance does not measure business impact. Opens/clicks may not equal revenue.',
  ];
  const metrics = [
    { label: 'Rate A', value: pct(pA) }, { label: 'Rate B', value: pct(pB) },
    { label: 'Absolute difference (B − A)', value: pct(diff, 3) + ' pts' },
    { label: 'Relative lift (B vs A)', value: lift === null ? 'n/a (A rate is 0)' : pct(lift) },
    { label: '95% CI of difference', value: `${pct(ci[0], 3)} to ${pct(ci[1], 3)}` },
  ];
  const base = { module: 'ab-test', title: T, valid: true, errors: [], metrics, findings: [], notes, disclaimer: DISCLAIMER };
  if (!assumptionsOk) {
    return { ...base, verdict: 'insufficient_evidence', metrics: [...metrics, { label: 'p-value', value: 'not computed' }],
      findings: [finding('high', 'rule', 'Insufficient evidence', `pooled rate ${pct(pool)}; smallest expected cell ${Math.min(...cells).toFixed(1)}`, 'The normal approximation needs at least 10 expected conversions and non-conversions in each variant. Collect more data or use an exact test.')] };
  }
  const z = diff / Math.sqrt(pool * (1 - pool) * (1 / nA + 1 / nB));
  const p = pFromZ(z);
  const m2 = [...metrics, { label: 'z statistic', value: z.toFixed(3) }, { label: 'p-value (two-sided)', value: p.toFixed(4) }, { label: 'α', value: String(alpha) }];
  const find = [];
  if (Math.min(nA, nB) < 1000) find.push(finding('medium', 'rule', 'Small sample', `min n = ${Math.min(nA, nB)}`, 'Fewer than 1,000 delivered per variant: treat the result as exploratory.'));
  if (p < alpha) {
    find.push(finding('medium', 'rule', 'Difference distinguishable from chance', `p = ${p.toFixed(4)} < α = ${alpha}`, `Variant ${diff > 0 ? 'B' : 'A'} had the higher observed rate. This is not a declared winner: confirm by replication and check that the lift matters commercially.`));
    return { ...base, metrics: m2, findings: find, verdict: 'difference_detected' };
  }
  find.push(finding('low', 'rule', 'No significant difference', `p = ${p.toFixed(4)} ≥ α = ${alpha}`, 'Observed gap is consistent with chance. The higher observed rate is not evidence of a better variant.'));
  return { ...base, metrics: m2, findings: find, verdict: 'no_significant_difference' };
}

// ---------- C. Revenue simulator ----------
export function simulate(input) {
  const T = 'Revenue Simulation (forecast)';
  if (!isObj(input)) return invalid('simulate', T, ['Input must be a JSON object.']);
  const e = [];
  const d = num(input, 'delivered', 'Delivered emails', e, { min: 0, max: LIMITS.count });
  const ctr = num(input, 'ctr', 'Click-through rate (%)', e, { min: 0, max: 100 });
  const conv = num(input, 'conversion', 'Click-to-purchase conversion (%)', e, { min: 0, max: 100 });
  const aov = num(input, 'aov', 'Average order value', e, { min: 0, max: 1e9 });
  const gm = num(input, 'margin', 'Gross margin (%)', e, { min: 0, max: 100 });
  const cost = num(input, 'cost', 'Campaign cost', e, { min: 0, max: 1e12 });
  if (e.length) return invalid('simulate', T, e);

  const clicks = d * ctr / 100, purchases = clicks * conv / 100;
  const revenue = purchases * aov, gp = revenue * gm / 100, net = gp - cost;
  const roi = cost > 0 ? net / cost : null;
  const beDen = clicks * aov * gm / 100;
  const be = beDen > 0 ? cost / beDen * 100 : null;
  const r2 = (n) => (Number.isFinite(n) ? Math.round(n * 100) / 100 : null);
  const money = (n) => (n === null ? 'n/a' : r2(n).toFixed(2));
  const notes = [
    'FORECAST: every number is computed from your assumptions, not observed results. Replace assumptions with measured data after sending.',
    'ROI = net contribution ÷ campaign cost. Gross profit ignores returns, discounts, and attribution overlap.',
  ];
  if (cost === 0) notes.push('Campaign cost is 0, so ROI is not defined.');
  if (be === null) notes.push('Break-even conversion is not defined (no expected clicks, AOV, or margin).');
  const findings = [];
  if (be !== null && be > 100) findings.push(finding('high', 'rule', 'Break-even is unreachable', `${be.toFixed(1)}% required`, 'Costs exceed what these clicks can earn even at 100% conversion.'));
  else if (be !== null && conv < be) findings.push(finding('medium', 'rule', 'Assumed conversion is below break-even', `${conv}% < ${be.toFixed(2)}%`, 'Improve CTR, AOV, or margin, or reduce cost.'));
  return {
    module: 'simulate', title: T, valid: true, errors: [], verdict: net >= 0 ? 'forecast_positive' : 'forecast_negative',
    metrics: [
      { label: 'Expected clicks', value: r2(clicks).toFixed(2) },
      { label: 'Expected purchases', value: r2(purchases).toFixed(2) },
      { label: 'Gross revenue', value: money(revenue) },
      { label: 'Gross profit (before campaign cost)', value: money(gp) },
      { label: 'Net campaign contribution', value: money(net) },
      { label: 'Campaign ROI', value: roi === null ? 'n/a' : (roi * 100).toFixed(1) + '%' },
      { label: 'Break-even conversion rate', value: be === null ? 'n/a' : be.toFixed(2) + '%' },
    ],
    raw: { clicks, purchases, revenue, grossProfit: gp, net, roi, breakEvenConversionPct: be },
    findings, notes, disclaimer: 'Forecast from user assumptions; not observed results.',
  };
}

// ---------- D. Deliverability readiness ----------
export const CHECKLIST = [
  ['permission', 'Permission-based audience', 'Every recipient opted in; no purchased or scraped lists.'],
  ['spf', 'SPF', 'Verify the SPF record yourself (e.g. with your DNS provider).'],
  ['dkim', 'DKIM', 'Verify signing is enabled and passing for your sending domain.'],
  ['dmarc', 'DMARC', 'Verify a DMARC policy is published and reports are reviewed.'],
  ['sender', 'Sender identity', 'From name/address and organization are clear and real.'],
  ['unsubscribe', 'Unsubscribe mechanism', 'Working, easy opt-out, honored promptly.'],
  ['bounces', 'Bounce management', 'Hard bounces are removed automatically.'],
  ['complaints', 'Complaint monitoring', 'You monitor complaint rates and act on them.'],
  ['mobile', 'Mobile readability', 'Tested on small screens; legible text and tappable CTA.'],
  ['honest', 'Honest subject lines', 'Subject matches the content of the email.'],
];
export const STATUSES = ['confirmed', 'missing', 'unknown'];

export function readiness(input) {
  const T = 'Deliverability Readiness (manual)';
  if (input !== undefined && input !== null && !isObj(input)) return invalid('readiness', T, ['Input must be a JSON object.']);
  const src = isObj(input?.items) ? input.items : isObj(input) ? input : {};
  const items = CHECKLIST.map(([id, label, hint]) => {
    const s = src[id] === 'confirmed' || src[id] === 'missing' ? src[id] : 'unknown';
    return { id, label, hint, status: s };
  });
  const n = (s) => items.filter((i) => i.status === s).length;
  const findings = items.filter((i) => i.status !== 'confirmed').map((i) =>
    finding(i.status === 'missing' ? 'high' : 'medium', 'declaration', `${i.label}: ${i.status}`, i.hint,
      i.status === 'missing' ? 'Put this in place before sending.' : 'Verify this manually, then mark it confirmed.'));
  return {
    module: 'readiness', title: T, valid: true, errors: [], items,
    verdict: n('confirmed') === items.length ? 'all_confirmed_by_user' : 'incomplete',
    metrics: STATUSES.map((s) => ({ label: s, value: String(n(s)) })),
    findings,
    notes: ['Statuses are self-reported. No DNS or live checks are performed. Anything not explicitly "confirmed" is treated as unknown.'],
    disclaimer: 'Manual checklist only; does not guarantee deliverability.',
  };
}

// ---------- Export ----------
const pct = (n, d = 2) => (n * 100).toFixed(d) + '%';
const md = (s) => String(s ?? '').replace(/[\\`*_{}\[\]()#+!|<>~]/g, '\\$&').replace(/\r?\n/g, ' ');

export function toMarkdown(r) {
  const L = [`# ${md(r.title)}`, '', `Generated by Email Marketing Lab v${VERSION} (PhynixClub). Verdict: **${md(r.verdict)}**`, ''];
  if (!r.valid) { L.push('## Errors', ...r.errors.map((e) => `- ${md(e)}`)); return L.join('\n') + '\n'; }
  if (r.metrics.length) L.push('## Metrics', '', '| Metric | Value |', '|---|---|', ...r.metrics.map((m) => `| ${md(m.label)} | ${md(m.value)} |`), '');
  if (r.findings.length) {
    L.push('## Findings', '');
    for (const f of r.findings) L.push(`- **[${f.severity} · ${f.basis}] ${md(f.title)}** — evidence: ${md(f.evidence)}. ${md(f.recommendation)}`);
    L.push('');
  }
  if (r.notes.length) L.push('## Notes', '', ...r.notes.map((n) => `- ${md(n)}`), '');
  L.push(`> ${md(r.disclaimer)}`);
  return L.join('\n') + '\n';
}

export const toJSON = (r) => JSON.stringify(r, null, 2);

export const MODULES = { inspect: inspectCampaign, 'ab-test': abTest, simulate, readiness };
