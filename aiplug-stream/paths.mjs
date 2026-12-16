// Run after npm ci here. All responses are synthetic, even when the path is wrong.
import { AIPlug } from 'aiplug'
import assert from 'node:assert/strict'

const original = globalThis.fetch
try {
  for (const prefix of ['', '/v1']) {
    const baseURL = 'https://local.invalid' + prefix
    const model = 'fixture'
    const sdk = new AIPlug({ transport: 'openai-compatible', baseURL, apiKey: 'test-only', model })
    let calls = 0
    globalThis.fetch = async (url, init) => {
      calls++
      assert.equal(url, baseURL + '/chat/completions')
      assert.equal(init.method, 'POST')
      console.log('baseURL', baseURL, '→', init.method, new URL(url).pathname)
      const data = { model, choices: [{ index: 0, delta: { content: 'Hello' }, finish_reason: 'stop' }] }
      return new Response('data: ' + JSON.stringify(data) + '\n\ndata: [DONE]\n\n', {
        headers: { 'Content-Type': 'text/event-stream' }
      })
    }
    const events = []
    for await (const e of sdk.stream({ model, messages: [{ role: 'user', content: 'hi' }] })) events.push(e)
    assert.equal(calls, 1)
    assert.equal(events[0].delta, 'Hello')
    assert.equal(events.at(-1).reason, 'stop')
  }
} finally {
  globalThis.fetch = original
}
