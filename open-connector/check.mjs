// Run only in a standalone Node process. All credentials, DNS and upstream responses are fixtures.
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import dns from 'node:dns/promises'
import { syncBuiltinESMExports } from 'node:module'
import { DatabaseSync } from 'node:sqlite'
import { randomUUID } from 'node:crypto'

const model = 'claude-haiku-4-5'
const rawKey = 'local-fixture-only'
const prompt = 'Say hello'
const calls = []
const invalidDestinations = []
let mode = 'ok'
dns.lookup = async (hostname, options) => {
  if (hostname !== 'api.kunavo.com') invalidDestinations.push(hostname)
  assert.equal(hostname, 'api.kunavo.com')
  assert.equal(options.all, true)
  return [{ address: '93.184.216.34', family: 4 }]
}
syncBuiltinESMExports()

globalThis.fetch = async (url, init) => {
  const { origin, pathname } = new URL(url)
  if (origin !== 'https://api.kunavo.com') invalidDestinations.push(origin)
  assert.equal(origin, 'https://api.kunavo.com')
  assert.equal(init.redirect, 'manual')
  calls.push(pathname)
  assert.equal(init.method, pathname.endsWith('/completions') ? 'POST' : 'GET')
  if (new Headers(init.headers).get('authorization') !== 'Bearer ' + rawKey) {
    return Response.json({ error: { message: 'private-fixture' } }, { status: 401 })
  }
  if (pathname === '/v1/balance') {
    return Response.json({ api_key: { id: 'test-key-42', name: 'private-fixture' }, balance_usd: 13.12 })
  }
  if (pathname === '/v1/models') {
    return Response.json({ data: [
      { id: model, kunavo: { endpoint: 'chat' } },
      { id: 'veo-3', kunavo: { endpoint: 'video' } },
      { id: 'unknown' },
    ] })
  }
  assert.equal(pathname, '/v1/chat/completions')
  assert.deepEqual(JSON.parse(init.body), {
    model, messages: [{ role: 'user', content: prompt }], max_tokens: 128, stream: false,
  })
  if (mode === 'redirect') return Response.redirect('https://other.example/never', 307)
  if (mode === 'invalid') return new Response('private-fixture')
  if (typeof mode === 'number') return Response.json({ error: { message: 'private-fixture' } }, { status: mode })
  const complete = mode === 'ok'
  return Response.json({ choices: [{
    message: { content: complete ? 'Hello!' : 'private-fixture' },
    finish_reason: complete ? 'stop' : mode,
  }] })
}

const { createConnectorRuntime } = await import('@oomol-lab/open-connector')
const { kunavoOnly } = await import('./kunavo.mjs')
const publicOrigin = 'https://host.example/connector'
const list = '/v1/actions/kunavo_local.list_chat_models'
const ask = '/v1/actions/kunavo_local.ask'
const connect = '/v1/connections/kunavo_local/connect/api-key'

async function check(options) {
  const dataDir = await mkdtemp(join(tmpdir(), 'connector-check-'))
  const adminToken = randomUUID()
  const runtimeToken = randomUUID()
  let runtime
  try {
    runtime = await createConnectorRuntime({
      publicOrigin, dataDir, encryptionKey: randomUUID(), adminToken, runtimeToken,
      ...kunavoOnly(options),
    })
    const send = async (path, body, alias, admin = false) => {
      const headers = {
        authorization: 'Bearer ' + (admin ? adminToken : runtimeToken),
        'content-type': 'application/json',
      }
      if (alias) headers['x-oo-connector-alias'] = alias
      const start = calls.length
      const response = await runtime.fetch(new Request(publicOrigin + path, {
        method: 'POST', headers, body: JSON.stringify(body),
      }))
      const text = await response.text()
      for (const value of [rawKey, adminToken, runtimeToken, 'private-fixture', '13.12', 'other.example']) {
        assert(!text.includes(value), 'Returned a private fixture value')
      }
      return { status: response.status, json: JSON.parse(text), paths: calls.slice(start) }
    }
    const wrong = await send(connect, { apiKey: 'wrong' }, null, true)
    assert(wrong.status >= 400)
    assert.deepEqual(wrong.paths, ['/v1/balance'])
    const connection = await send(connect, { apiKey: rawKey }, null, true)
    assert.equal(connection.status, 200)
    assert.deepEqual(connection.paths, ['/v1/balance'])
    const alias = connection.json.data.alias
    assert(alias)
    const result = await send(list, { input: {} }, alias)
    assert.equal(result.status, 200)
    assert.deepEqual(result.paths, ['/v1/models'])
    assert.deepEqual(result.json.data.ids, [model])
    const run = (input = { secretPrompt: prompt }) => send(ask, { input }, alias)
    if (!options) {
      const disabled = await run()
      assert(disabled.status >= 400)
      assert.deepEqual(disabled.paths, [])
      console.log('PASS discovery only: invalid key, returned alias, chat filter and no paid action')
      return
    }
    if (options.model !== model) {
      const unavailable = await run()
      assert(unavailable.status >= 400)
      assert.deepEqual(unavailable.paths, ['/v1/models'])
      console.log('PASS unavailable model: discovery only, no fallback')
      return
    }
    for (const input of [{ secretPrompt: ' ' }, { secretPrompt: 'a'.repeat(2001) }, { secretPrompt: prompt, model: 'unapproved' }]) {
      const refused = await run(input)
      assert(refused.status >= 400)
      assert.deepEqual(refused.paths, [])
    }
    const normal = await run()
    assert.equal(normal.status, 200)
    assert.deepEqual(normal.paths, ['/v1/models', '/v1/chat/completions'])
    assert.equal(normal.json.data.secretAnswer, 'Hello!')
    for (mode of [401, 402, 404, 429, 503, 'redirect', 'invalid', 'length', 'content_filter', null]) {
      const bad = await run()
      assert(bad.status >= 400)
      assert.deepEqual(bad.paths, ['/v1/models', '/v1/chat/completions'])
      if (mode === 404) assert.match(JSON.stringify(bad.json), /list_chat_models/)
    }
    console.log('PASS explicit chat: input limits, one pinned request, ten failures with no retry')
  } finally {
    await runtime?.close()
    try {
      if (runtime && options?.model === model) {
        // Check the stored action summaries, separately from the API response.
        const db = new DatabaseSync(join(dataDir, 'connect.sqlite'), { readOnly: true })
        try {
          const rows = db.prepare('SELECT value FROM runs').all().map(row => JSON.parse(row.value))
          const successful = rows.filter(row => row.outputSummary?.secretAnswer)
          assert.equal(successful.length, 1)
          assert.equal(successful[0].inputSummary.secretPrompt, '[redacted]')
          assert.equal(successful[0].outputSummary.secretAnswer, '[redacted]')
          const history = JSON.stringify(rows)
          assert(!history.includes(prompt))
          assert(!history.includes(rawKey))
          assert(!history.includes('private-fixture'))
          assert(!history.includes('Hello!'))
          console.log('PASS local audit: no literal fixture prompt or answer in action history')
        } finally {
          db.close()
        }
      }
    } finally {
      await rm(dataDir, { recursive: true, force: true })
    }
  }
}

assert.throws(() => kunavoOnly({ allowPaidChat: 'true', model }))
assert.throws(() => kunavoOnly({ allowPaidChat: true }))
await check()
await check({ allowPaidChat: true, model: 'veo-3' })
await check({ allowPaidChat: true, model })
assert.deepEqual(invalidDestinations, [])
console.log('PASS all ' + calls.length + ' upstream requests intercepted using fixtures')
