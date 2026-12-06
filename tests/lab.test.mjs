import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { inspectCampaign, abTest, simulate, readiness, toMarkdown, toJSON, pFromZ } from '../docs/core.mjs';

const good = { subject: 'Your March workshop schedule', preheader: 'Three sessions, one hour each',
  body: 'Sent by Northwind Demo Co., 1 Example Street. Book your seat. Unsubscribe any time.', cta: 'Book your seat', objective: 'Registrations', consent: true };
const titles = (r) => r.findings.map((f) => f.title);

test('campaign: flags long, shouty, duplicated subject, weak CTA, claims', () => {
  const r = inspectCampaign(JSON.parse(readFileSync('examples/campaign.json', 'utf8')));
  const t = titles(r).join('|');
  for (const k of ['Subject line is long', 'Excessive capitalization', 'Excessive punctuation', 'Preheader duplicates', 'CTA is unclear', 'misleading claim', 'No unsubscribe']) assert.match(t, new RegExp(k));
  assert.ok(r.findings.every((f) => f.evidence && f.recommendation && ['rule', 'heuristic', 'declaration'].includes(f.basis)));
});
test('campaign: consent + unsubscribe + sender warnings', () => {
  const r = inspectCampaign({ subject: 'Hi', body: 'hello', cta: 'Hi' });
  const t = titles(r).join('|');
  assert.match(t, /Consent confirmation is missing/); assert.match(t, /unsubscribe/i); assert.match(t, /Sender identity/);
  assert.match(titles(inspectCampaign({ ...good, consent: false })).join('|'), /consent not declared/i);
});
test('campaign: clean input has no high findings and never claims compliance', () => {
  const r = inspectCampaign(good);
  assert.equal(r.findings.filter((f) => f.severity === 'high').length, 0);
  assert.match(r.disclaimer, /not a prediction/);
});
test('campaign: untrusted content is bounded, sanitized, and escaped in Markdown', () => {
  const r = inspectCampaign({ subject: '<script>alert(1)</script>'.repeat(50) + '‮', body: 'x'.repeat(100000) + '[x](javascript:alert(1))|<img onerror=1>', cta: '`x`', consent: true });
  assert.ok(JSON.stringify(r).length < 20000);
  const m = toMarkdown(r);
  assert.ok(!m.includes('<script>') && !m.includes('<img') && !m.includes('‮'));
  assert.equal(inspectCampaign('nope').valid, false);
  assert.equal(inspectCampaign(null).valid, false);
});

test('ab: statistics match hand calculation', () => {
  const r = abTest({ a: { delivered: 10000, conversions: 200 }, b: { delivered: 10000, conversions: 250 } });
  const z = Number(r.metrics.find((m) => m.label === 'z statistic').value);
  const p = Number(r.metrics.find((m) => m.label.startsWith('p-value')).value);
  assert.ok(Math.abs(z - 2.384) < 0.01); assert.ok(p > 0.016 && p < 0.018);
  assert.equal(r.metrics[0].value, '2.00%'); assert.equal(r.metrics[3].value, '25.00%');
  assert.equal(r.verdict, 'difference_detected');
  assert.ok(!/winner/i.test(JSON.stringify(r.findings).replace(/not a declared winner/, '')));
  assert.ok(Math.abs(pFromZ(1.96) - 0.05) < 0.001);
});
test('ab: higher rate alone is not a win', () => {
  const r = abTest({ a: { delivered: 5000, conversions: 100 }, b: { delivered: 5000, conversions: 105 } });
  assert.equal(r.verdict, 'no_significant_difference');
});
test('ab: small samples -> insufficient evidence + limitations', () => {
  const r = abTest({ a: { delivered: 40, conversions: 2 }, b: { delivered: 40, conversions: 9 } });
  assert.equal(r.verdict, 'insufficient_evidence');
  assert.ok(!r.metrics.some((m) => m.label.startsWith('z ')));
  assert.match(r.notes.join(' '), /Repeated testing/); assert.match(r.notes.join(' '), /Small samples/);
  assert.equal(abTest({ a: { delivered: 1000, conversions: 0 }, b: { delivered: 1000, conversions: 0 } }).verdict, 'insufficient_evidence');
});
test('ab: invalid inputs rejected', () => {
  for (const bad of [{}, { a: { delivered: 0, conversions: 0 }, b: { delivered: 10, conversions: 1 } },
    { a: { delivered: 100, conversions: 101 }, b: { delivered: 100, conversions: 1 } },
    { a: { delivered: 100.5, conversions: 1 }, b: { delivered: 100, conversions: 1 } },
    { a: { delivered: -5, conversions: 1 }, b: { delivered: 100, conversions: 1 } },
    { a: { delivered: 'abc', conversions: 1 }, b: { delivered: 100, conversions: 1 } },
    { alpha: 0.5, a: { delivered: 1000, conversions: 50 }, b: { delivered: 1000, conversions: 60 } }, []]) {
    const r = abTest(bad); assert.equal(r.valid, false, JSON.stringify(bad)); assert.ok(r.errors.length);
  }
});

test('revenue: forecast and ROI', () => {
  const r = simulate(JSON.parse(readFileSync('examples/revenue.json', 'utf8')));
  const x = r.raw;
  assert.equal(x.clicks, 500); assert.equal(x.purchases, 20); assert.equal(x.revenue, 1200);
  assert.ok(Math.abs(x.grossProfit - 660) < 1e-9); assert.ok(Math.abs(x.net - 260) < 1e-9);
  assert.ok(Math.abs(x.roi - 0.65) < 1e-9);
  assert.ok(Math.abs(x.breakEvenConversionPct - (400 / 16500) * 100) < 1e-9);
  assert.match(r.notes[0], /FORECAST/);
});
test('revenue: zero denominators and invalid values are safe', () => {
  const z = simulate({ delivered: 0, ctr: 2, conversion: 3, aov: 50, margin: 50, cost: 0 });
  assert.equal(z.raw.roi, null); assert.equal(z.raw.breakEvenConversionPct, null);
  assert.ok(Object.values(z.raw).every((v) => v === null || Number.isFinite(v)));
  assert.equal(simulate({ delivered: 1000, ctr: 2, conversion: 3, aov: 0, margin: 50, cost: 10 }).raw.breakEvenConversionPct, null);
  for (const bad of [{}, { delivered: -1, ctr: 1, conversion: 1, aov: 1, margin: 1, cost: 1 }, { delivered: 1, ctr: 101, conversion: 1, aov: 1, margin: 1, cost: 1 },
    { delivered: 1, ctr: NaN, conversion: 1, aov: 1, margin: 1, cost: 1 }, { delivered: 1, ctr: 'x', conversion: 1, aov: 1, margin: 1, cost: 1 }, null])
    assert.equal(simulate(bad).valid, false);
});

test('readiness: unverified is never confirmed', () => {
  const r = readiness({}); assert.equal(r.items.length, 10);
  assert.ok(r.items.every((i) => i.status === 'unknown')); assert.equal(r.verdict, 'incomplete');
  const r2 = readiness({ spf: 'yes', dkim: true, dmarc: 'CONFIRMED', permission: 'confirmed', bounces: 'missing' });
  const s = Object.fromEntries(r2.items.map((i) => [i.id, i.status]));
  assert.deepEqual([s.spf, s.dkim, s.dmarc, s.permission, s.bounces], ['unknown', 'unknown', 'unknown', 'confirmed', 'missing']);
  assert.equal(readiness(undefined).valid, true);
});

test('exports: JSON round-trips; Markdown renders errors', () => {
  const r = simulate({ delivered: 100, ctr: 5, conversion: 5, aov: 10, margin: 50, cost: 1 });
  assert.deepEqual(JSON.parse(toJSON(r)).verdict, r.verdict);
  assert.match(toMarkdown(abTest({})), /Errors/);
});

test('shared engine is browser-compatible (no node imports, no network)', () => {
  const src = readFileSync('docs/core.mjs', 'utf8');
  assert.ok(!/from ['"]node:|require\(|process\.|fetch\(|XMLHttpRequest|eval\(/.test(src));
  assert.ok(!/^import /m.test(src));
});

test('static assets: present, local-only, CSP, no external scripts', () => {
  for (const f of ['docs/index.html', 'docs/app.mjs', 'docs/styles.css', 'docs/core.mjs']) assert.ok(existsSync(f), f);
  const html = readFileSync('docs/index.html', 'utf8');
  assert.match(html, /Content-Security-Policy/); assert.match(html, /#?viewport/);
  assert.ok(!/<script[^>]+src=["']https?:/i.test(html)); assert.ok(!/<link[^>]+href=["']https?:\/\/[^"']*\.css/i.test(html));
  const app = readFileSync('docs/app.mjs', 'utf8');
  assert.ok(!/innerHTML|outerHTML|insertAdjacentHTML|document\.write|localStorage|sessionStorage|fetch\(|cookie/.test(app));
  assert.match(readFileSync('docs/styles.css', 'utf8'), /#9CDAF9/i); assert.match(readFileSync('docs/styles.css', 'utf8'), /#FD5603/i);
});

test('skill file: frontmatter valid and <= 300 words', () => {
  const s = readFileSync('skills/email-marketing-lab/SKILL.md', 'utf8');
  assert.match(s, /^---\nname: email-marketing-lab\ndescription: .+\n---\n/);
  assert.ok(s.split(/\s+/).filter(Boolean).length <= 300);
});

const cli = (...a) => spawnSync(process.execPath, ['bin/email-lab.mjs', ...a], { encoding: 'utf8' });
test('CLI: all commands, --json, --help, errors', () => {
  for (const [c, f, re] of [['inspect', 'examples/campaign.json', /Campaign Inspection/], ['ab-test', 'examples/experiment.json', /A\/B Test/], ['simulate', 'examples/revenue.json', /Revenue Simulation/]]) {
    const r = cli(c, f); assert.equal(r.status, 0, r.stderr); assert.match(r.stdout, re);
    const j = cli(c, f, '--json'); assert.equal(JSON.parse(j.stdout).valid, true);
  }
  assert.match(cli('--help').stdout, /Usage/); assert.equal(cli('--help').status, 0);
  assert.equal(cli('bogus').status, 2); assert.equal(cli('inspect', 'missing.json').status, 1);
  assert.equal(cli('readiness').status, 0);
});
