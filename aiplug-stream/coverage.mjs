// Offline diagnostic for AIPlug 0.2.5 and 0.3.2. Every response ends normally.
import assert from 'node:assert/strict';
const baseline = process.argv.includes('--expect-025');
const { AIPlug, createLLMAdapter } = baseline ? await import('aiplug-baseline') : await import('aiplug');
console.log('Coverage on AIPlug', baseline ? '0.2.5' : '0.3.2');

const model = 'fixture';
const messages = [{ role: 'user', content: 'hi' }];
const config = { baseURL: 'https://local.invalid/v1', apiKey: 'test-only', model };
const client = new AIPlug({ ...config, transport: 'openai' });
const adapter = createLLMAdapter({ ...config, provider: 'openai' });

function summarize(values) {
  const measured = values.filter(n => Number.isSafeInteger(n) && n >= 0);
  return {
    measured: measured.length,
    requests: values.length,
    mean: measured.length ? measured.reduce((sum, n) => sum + n, 0) / measured.length : null,
  };
}

const text = { choices: [{ index: 0, delta: { content: 'Hello' }, finish_reason: null }] };
const stop = { choices: [{ index: 0, delta: {}, finish_reason: 'stop' }] };
const observed = [];
const converted = [];
const original = globalThis.fetch;
try {
  for (const supplied of [null, 0, 10]) {
    // Place the count before the final choice to isolate the adapter from the 0.2.5 ordering bug.
    const frames = [text];
    if (supplied !== null) {
      const usage = { prompt_tokens: supplied ? 7 : 0, completion_tokens: supplied ? 3 : 0, total_tokens: supplied };
      frames.push({ choices: [], usage });
    }
    frames.push(stop);
    let requests = 0;
    globalThis.fetch = async (url, init) => {
      assert.equal(url, 'https://local.invalid/v1/chat/completions');
      assert.equal(init.method, 'POST');
      const body = JSON.parse(init.body);
      assert.equal(body.stream, true);
      assert.equal(body.stream_options.include_usage, true);
      requests++;
      const stream = frames.map(f => 'data: ' + JSON.stringify(f) + '\n\n').join('');
      return new Response(stream + 'data: [DONE]\n\n', { headers: { 'Content-Type': 'text/event-stream' } });
    };
    let total = null;
    let reply = '';
    for await (const event of client.stream({ model, messages })) {
      if (event.type === 'text-delta') reply += event.delta;
      if (event.type === 'usage') total = event.usage.totalTokens ?? null;
    }
    const adapted = await adapter.converseStream(messages, undefined, () => {});
    assert.equal(requests, 2);
    assert.equal(reply, 'Hello');
    assert.equal(adapted.message.content, reply);
    observed.push(total);
    converted.push(adapted.usage.totalTokens);
  }
} finally {
  globalThis.fetch = original;
}
assert.deepEqual(observed, [null, 0, 10]);
assert.deepEqual(converted, [0, 0, 10]);
assert.deepEqual(summarize(observed), { measured: 2, requests: 3, mean: 5 });
assert.deepEqual(summarize([null, null]), { measured: 0, requests: 2, mean: null });
console.log({ observed, converted, ...summarize(observed) });
