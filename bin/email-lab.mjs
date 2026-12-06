#!/usr/bin/env node
import { readFileSync, statSync } from 'node:fs';
import { MODULES, VERSION, toMarkdown, toJSON } from '../docs/core.mjs';

const HELP = `Email Marketing Lab v${VERSION} — build better campaigns, not more spam.

Usage:
  email-lab inspect   <campaign.json>     Inspect a campaign (heuristic findings)
  email-lab ab-test   <experiment.json>   Two-proportion A/B analysis
  email-lab simulate  <revenue.json>      Revenue forecast and break-even
  email-lab readiness [checklist.json]    Manual deliverability checklist

Options:
  --json   Output JSON instead of Markdown
  --help   Show this help

Runs fully offline. Reads one local file only; sends nothing.`;

const MAX_BYTES = 200 * 1024;
const args = process.argv.slice(2);
const json = args.includes('--json');
const pos = args.filter((a) => !a.startsWith('--'));
const unknown = args.filter((a) => a.startsWith('--') && !['--json', '--help'].includes(a));

if (args.includes('--help') || args.length === 0) { console.log(HELP); process.exit(0); }
if (unknown.length) { console.error(`Unknown option: ${unknown[0]}\n`); console.error(HELP); process.exit(2); }
const [cmd, file] = pos;
const fn = MODULES[cmd];
if (!fn) { console.error(`Unknown command: ${cmd}\n`); console.error(HELP); process.exit(2); }

let input;
try {
  if (file) {
    if (statSync(file).size > MAX_BYTES) throw new Error(`File exceeds ${MAX_BYTES} bytes.`);
    input = JSON.parse(readFileSync(file, 'utf8'));
  } else if (cmd !== 'readiness') throw new Error('Missing input file.');
} catch (e) {
  console.error(`Input error: ${e.message}`);
  process.exit(1);
}
const report = fn(input);
process.stdout.write(json ? toJSON(report) + '\n' : toMarkdown(report));
process.exit(report.valid ? 0 : 1);
