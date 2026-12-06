import { MODULES, CHECKLIST, STATUSES, toMarkdown, toJSON } from './core.mjs';

// Field specs: [key, label, kind]. kinds: text, area, num, bool, status
const TABS = {
  inspect: { name: 'Inspect Campaign', fields: [
    ['subject', 'Subject line', 'text'], ['preheader', 'Preheader', 'text'],
    ['body', 'Email body', 'area'], ['cta', 'Primary CTA', 'text'],
    ['objective', 'Campaign objective', 'text'],
    ['consent', 'I confirm every recipient has opted in (declaration only; cannot be verified here)', 'bool'],
  ], demo: {
    subject: 'WIN BIG!!! Guaranteed 100% free results', preheader: 'WIN BIG!!! Guaranteed 100% free results',
    body: 'Hello,\n\nJoin our demo workshop. Results are guaranteed. Last chance to reserve your seat!\n', cta: 'Click here',
    objective: 'Workshop registrations', consent: false } },
  'ab-test': { name: 'A/B Testing', fields: [
    ['a.delivered', 'A: delivered emails', 'num'], ['a.conversions', 'A: conversions', 'num'],
    ['b.delivered', 'B: delivered emails', 'num'], ['b.conversions', 'B: conversions', 'num'],
    ['alpha', 'Significance level α (0.001–0.1)', 'num'],
  ], demo: { 'a.delivered': 10000, 'a.conversions': 200, 'b.delivered': 10000, 'b.conversions': 250, alpha: 0.05 } },
  simulate: { name: 'Revenue Simulator', fields: [
    ['delivered', 'Delivered emails', 'num'], ['ctr', 'Click-through rate (%)', 'num'],
    ['conversion', 'Click-to-purchase conversion (%)', 'num'], ['aov', 'Average order value', 'num'],
    ['margin', 'Gross margin (%)', 'num'], ['cost', 'Campaign cost', 'num'],
  ], demo: { delivered: 20000, ctr: 2.5, conversion: 4, aov: 60, margin: 55, cost: 400 } },
  readiness: { name: 'Readiness Checklist', fields: CHECKLIST.map(([id, label]) => [id, label, 'status']),
    demo: { permission: 'confirmed', spf: 'confirmed', dkim: 'unknown', dmarc: 'missing', unsubscribe: 'confirmed' } },
};

const tabsEl = document.getElementById('tabs');
const panel = document.getElementById('panel');
let current = 'inspect';
let last = null;

const el = (tag, props = {}, ...kids) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) k in e ? (e[k] = v) : e.setAttribute(k, v);
  for (const k of kids) e.append(k);
  return e;
};

function collect(spec, form) {
  const out = {};
  for (const [key, , kind] of spec.fields) {
    const i = form.elements[key];
    let v = kind === 'bool' ? i.checked : i.value;
    if (kind === 'status' && v === 'unknown') continue;
    if (kind === 'num' && v === '' ) continue;
    const path = key.split('.');
    let o = out;
    path.slice(0, -1).forEach((p) => (o = o[p] ??= {}));
    o[path.at(-1)] = v;
  }
  return out;
}

function fill(spec, form, data) {
  for (const [key, , kind] of spec.fields) {
    const i = form.elements[key], v = data?.[key];
    if (kind === 'bool') i.checked = v === true;
    else i.value = v ?? (kind === 'status' ? 'unknown' : '');
  }
}

function renderResult(box, r) {
  box.replaceChildren();
  box.append(el('h2', { textContent: r.title }), el('p', { className: 'verdict', textContent: 'Verdict: ' + r.verdict }));
  if (!r.valid) { r.errors.forEach((e) => box.append(el('p', { className: 'err', textContent: e }))); return; }
  if (r.metrics.length) {
    const t = el('table');
    r.metrics.forEach((m) => t.append(el('tr', {}, el('th', { textContent: m.label }), el('td', { textContent: m.value }))));
    box.append(t);
  }
  r.findings.forEach((f) => box.append(el('div', { className: 'f ' + f.severity },
    el('strong', { textContent: f.title }), el('small', { textContent: `  [${f.severity} · ${f.basis}]` }),
    el('div', { textContent: 'Evidence: ' + f.evidence }), el('div', { textContent: f.recommendation }))));
  r.notes.forEach((n) => box.append(el('p', { className: 'note', textContent: n })));
  box.append(el('p', { className: 'note', textContent: r.disclaimer }));
}

function download(name, text, type) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = el('a', { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function show(id) {
  current = id; last = null;
  const spec = TABS[id];
  [...tabsEl.children].forEach((b) => b.setAttribute('aria-selected', String(b.dataset.id === id)));
  const form = el('form', { autocomplete: 'off' });
  const grid = el('div', { className: spec.fields[0][2] === 'status' || spec.fields[0][2] === 'num' ? 'grid' : '' });
  for (const [key, label, kind] of spec.fields) {
    let input;
    if (kind === 'area') input = el('textarea', { name: key, id: key, maxLength: 20000 });
    else if (kind === 'bool') input = el('input', { type: 'checkbox', name: key, id: key });
    else if (kind === 'num') input = el('input', { type: 'number', name: key, id: key, step: 'any', inputMode: 'decimal' });
    else if (kind === 'status') {
      input = el('select', { name: key, id: key });
      STATUSES.slice().sort((a, b) => (a === 'unknown' ? -1 : b === 'unknown' ? 1 : 0)).forEach((s) => input.append(el('option', { value: s, textContent: s })));
    } else input = el('input', { type: 'text', name: key, id: key, maxLength: 300 });
    const lab = el('label', { htmlFor: key, textContent: label });
    if (kind === 'bool') { lab.prepend(input, ' '); grid.append(lab); } else grid.append(lab, input);
  }
  const out = el('div', { className: 'card', hidden: true });
  const btn = (text, cls, fn) => el('button', { type: 'button', className: 'btn ' + cls, textContent: text, onclick: fn });
  const run = () => { last = MODULES[id](collect(spec, form)); out.hidden = false; renderResult(out, last); exp.hidden = false; };
  const exp = el('span', { hidden: true }, btn('Export Markdown', '', () => last && download(`email-lab-${id}.md`, toMarkdown(last), 'text/markdown')), ' ',
    btn('Export JSON', '', () => last && download(`email-lab-${id}.json`, toJSON(last), 'application/json')));
  form.append(grid, el('div', { className: 'row' },
    btn('Analyze', 'primary', run),
    btn('Load synthetic demo', '', () => { fill(spec, form, spec.demo); run(); }),
    btn('Reset', '', () => { form.reset(); fill(spec, form, {}); out.hidden = true; exp.hidden = true; last = null; }), exp));
  form.addEventListener('submit', (e) => e.preventDefault());
  fill(spec, form, {});
  panel.replaceChildren(el('div', { className: 'card' }, form), out);
}

for (const [id, s] of Object.entries(TABS)) {
  tabsEl.append(el('button', { type: 'button', textContent: s.name, role: 'tab', 'data-id': id, onclick: () => show(id) }));
}
show(current);
