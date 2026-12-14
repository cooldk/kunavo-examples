const unitNames = new Map([
  ['per_1m_tokens', 'million tokens'],
  ['per_image', 'image'],
  ['per_second', 'second'],
  ['per_call', 'call']
]);
function rate(n) {
  if (!Number.isFinite(n) || n < 0) throw new Error('Unexpected rate');
  return '$' + n;
}
function tokenPair(p) {
  return rate(p.input) + ' input · ' + rate(p.output) + ' output';
}
export function details(row) {
  const p = row.pricing;
  const name = unitNames.get(p.unit);
  if (!name) throw new Error('Unknown unit');
  const lines = ['USD per ' + name];
  if (p.unit === 'per_1m_tokens') {
    lines.push('Standard · ' + tokenPair(p));
    if (p.long_context) {
      const n = p.long_context.above_input_tokens;
      if (!Number.isSafeInteger(n) || n <= 0) throw new Error('Invalid threshold');
      lines.push('Above ' + n.toLocaleString('en-US') + ' input tokens · ' + tokenPair(p.long_context));
    }
  } else {
    lines.push('Base · ' + rate(p.per_unit));
    if (p.tiers) {
      lines.push(p.tiers.parameter + ' · ' + p.tiers.options.map(o =>
        o.id + ' ' + rate(o.price_usd) + (o.id === p.tiers.default ? ' (default)' : '')
      ).join(' / '));
    }
    const d = p.duration_seconds;
    if (d) lines.push('Duration · ' + d.min + '–' + d.max + ' seconds (default ' + d.default + ')');
  }
  return lines;
}
export function readCatalog(doc) {
  if (doc?.object !== 'pricing' || doc.currency !== 'USD' ||
      !Array.isArray(doc.models) || !doc.models.length) throw new Error('Feed changed');
  const ids = new Set();
  for (const row of doc.models) {
    if (typeof row.id !== 'string' || !row.id.trim() || ids.has(row.id)) throw new Error('Check ID');
    ids.add(row.id);
    details(row);
  }
  return doc.models;
}
function init() {
  const byId = id => document.getElementById(id);
  const status = byId('status'), load = byId('load'), results = byId('results');
  const unit = byId('unit'), model = byId('model');
  let rows = [];
  function show() {
    const item = rows.find(r => r.id === model.value);
    byId('record').textContent = JSON.stringify(item, null, 2);
    byId('prices').replaceChildren(...details(item).map((line, i) => {
      const element = document.createElement(i ? 'p' : 'strong');
      element.textContent = line;
      return element;
    }));
  }
  function filter() {
    const matching = rows.filter(r => !unit.value || r.pricing.unit === unit.value);
    model.replaceChildren(...matching.map(r => new Option(r.id, r.id)));
    show();
  }
  unit.addEventListener('change', filter);
  model.addEventListener('change', show);
  load.addEventListener('click', async () => {
    load.disabled = true;
    results.hidden = true;
    status.textContent = 'Reading prices…';
    try {
      const res = await fetch('https://kunavo.com/pricing.json', {
        credentials: 'omit', redirect: 'error', referrerPolicy: 'no-referrer',
        signal: AbortSignal.timeout(12000)
      });
      if (!res.ok) throw new Error('Request failed');
      rows = readCatalog(await res.json());
      const units = [...unitNames.keys()].filter(u => rows.some(r => r.pricing.unit === u));
      unit.replaceChildren(new Option('All units', ''), ...units.map(u => new Option(u, u)));
      filter();
      status.textContent = rows.length + ' models · ' + units.length + ' billing units';
      results.hidden = false;
      load.textContent = 'Refresh rates';
    } catch {
      status.textContent = 'Could not verify the price feed. Check the JSON before estimating.';
    } finally {
      load.disabled = false;
    }
  });
}
if (typeof document !== 'undefined') init();
