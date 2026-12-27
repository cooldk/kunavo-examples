// Local fixture. Run next to a pinned installation of AIPlug using node replay.mjs.
// The program performs no live requests and reads no API key.
import assert from 'node:assert/strict';
import { AIPlug as Current } from 'aiplug';
import { AIPlug as Previous } from 'aiplug-baseline';

const model = 'fixture';
const args = process.argv.slice(2);
const baseline = args.includes('--expect-025');
const AIPlug = baseline ? Previous : Current;
assert.ok(!baseline || !args.includes('--check'), 'Choose one release at a time');
console.log('AIPlug', baseline ? '0.2.5' : '0.3.2');
const transport = args.find(s => !s.startsWith('--')) || 'openai-compatible';
assert.ok(['openai', 'openai-compatible'].includes(transport));
const client = new AIPlug({
  transport,
  baseURL: 'https://local.invalid/v1',
  apiKey: 'test-only',
  model,
});
const usage = { prompt_tokens: 7, completion_tokens: 3, total_tokens: 10 };
const text = { choices: [{ index: 0, delta: { content: 'Hello' }, finish_reason: null }] };
const stop = { choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] };
const totals = { choices: [], usage };
const cases = {
  before: [text, totals, stop],
  together: [text, { ...stop, usage }],
  after: [text, stop, totals],
};
const original = globalThis.fetch;
try {
  for (const [placement, frames] of Object.entries(cases)) {
    let calls = 0;
    globalThis.fetch = async (url, init) => {
      calls++;
      assert.equal(url, 'https://local.invalid/v1/chat/completions');
      assert.equal(init.method, 'POST');
      const body = JSON.parse(init.body);
      assert.equal(body.stream, true);
      assert.equal(body.stream_options.include_usage, true);
      const stream = frames.map(frame =>
        'data: ' + JSON.stringify({ object: 'chat.completion.chunk', model, ...frame }) + '\n\n'
      ).join('');
      return new Response(stream + 'data: [DONE]\n\n', { headers: { 'Content-Type': 'text/event-stream' } });
    };
    const events = [];
    for await (const event of client.stream({ model, messages: [{ role: 'user', content: 'hi' }] })) events.push(event);
    assert.equal(calls, 1);
    assert.equal(events[0]?.delta, 'Hello');
    assert.deepEqual(events.at(-1), { type: 'finish', reason: 'stop' });
    const tokens = events.find(e => e.type === 'usage')?.usage.totalTokens;
    console.log(placement, events.map(e => e.type).join(' → '), 'totalTokens =', tokens ?? 'missing');
    assert.equal(events.filter(e => e.type === 'finish').length, 1);
    assert.equal(events.filter(e => e.type === 'usage').length, tokens === undefined ? 0 : 1);
    if (args.includes('--expect-025')) {
      // Reproducing the missing event on the pinned release is a successful diagnostic.
      assert.equal(tokens, placement === 'before' ? 10 : undefined);
    }
    if (args.includes('--check')) assert.equal(tokens, 10);
  }
} finally {
  globalThis.fetch = original;
}
