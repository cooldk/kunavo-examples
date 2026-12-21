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
// Only emit a shell command and a direct path for a simple catalog slug.
// Unknown future formats can still be inspected in the raw JSON panel.
export function lookup(id) {
  if (typeof id !== 'string' || !/^[a-z0-9][a-z0-9.-]{0,127}$/.test(id)) return null;
  const url = new URL('/models/' + id, 'https://kunavo.com');
  url.search = new URLSearchParams({
    utm_source: 'github_pages', utm_medium: 'referral', utm_campaign: 'feed_lookup_2310', utm_content: id
  });
  return {
    href: url.href,
    command: `curl -fsS https://kunavo.com/pricing.json | jq -e --arg id '${id}' '.models[] | select(.id == $id)'`
  };
}

function init() {
  const byId = id => document.getElementById(id);
  const status = byId('status'), load = byId('load'), results = byId('results');
  const unit = byId('unit'), model = byId('model');
  let rows = [];
  const copy = byId('copy-command'), state = byId('copy-state'), query = byId('query');
  const link = byId('model-link'), panel = byId('lookup');
  copy.addEventListener('click', async () => {
    const text = query.textContent;
    if (panel.hidden || !text || results.hidden) return;
    try {
      await navigator.clipboard.writeText(text);
      if (query.textContent === text) state.textContent = 'Copied. ';
    } catch {
      if (query.textContent !== text) return;
      const range = document.createRange();
      range.selectNodeContents(query);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      state.textContent = 'Selected. Use your keyboard to copy. ';
    }
  });
  function show() {
    const item = rows.find(r => r.id === model.value);
    const view = lookup(item.id);
    panel.hidden = !view;
    query.textContent = view?.command || '';
    state.textContent = '';
    link.href = view?.href || 'https://kunavo.com/models';
    link.textContent = view ? 'View ' + item.id + ' details on Kunavo →' : 'Model details';
    byId('record').textContent = JSON.stringify(item, null, 2);
    byId('prices').replaceChildren(...details(item).map((line, i) => {
      const element = document.createElement(i ? 'p' : 'strong');
      element.textContent = line;
      return element;
    }));
  }
  function filter() {
    const matching = rows.filter(r => !unit.value || r.pricing.unit === unit.value);
    const previous = model.value;
    model.replaceChildren(...matching.map(r => new Option(r.id, r.id)));
    if (matching.some(r => r.id === previous)) model.value = previous;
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
      const previous = unit.value;
      unit.replaceChildren(new Option('All units', ''), ...units.map(u => new Option(u, u)));
      if (units.includes(previous)) unit.value = previous;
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
