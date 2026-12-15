// Run in its own Node process with @oomol-lab/open-connector 1.12.0 installed.
// DNS, provider HTTP, credentials and model outputs are synthetic.
import assert from 'node:assert/strict'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { randomUUID } from 'node:crypto'
import dns from 'node:dns/promises'
import { syncBuiltinESMExports } from 'node:module'
import { DatabaseSync } from 'node:sqlite'
import { OpenConnector } from '@oomol-lab/connector'
import { listAction, chatAction, discoveryClient, prepareChat } from './discovery.mjs'

const id = 'claude-haiku-4-5'
const apiKey = 'synthetic-fixture-only'
const baseUrl = 'https://gateway.example/connector'
const calls = []
let fail = false
dns.lookup = async (host, options) => {
  assert.equal(host, 'api.kunavo.com')
  assert.equal(options.all, true)
  return [{ address: '93.184.216.34', family: 4 }]
}
syncBuiltinESMExports()
globalThis.fetch = async (url, init) => {
  const { origin, pathname } = new URL(url)
  assert.equal(origin, 'https://api.kunavo.com')
  assert.equal(init.redirect, 'manual')
  assert.equal(new Headers(init.headers).get('authorization'), 'Bearer ' + apiKey)
  calls.push(pathname)
  if (pathname === '/v1/balance') {
    assert.equal(init.method, 'GET')
    return Response.json({ api_key: { id: 'fixture-42', name: 'test name' }, balance_usd: 12.34 })
  }
  if (pathname === '/v1/models') {
    assert.equal(init.method, 'GET')
    return Response.json({ data: [
      { id, kunavo: { endpoint: 'chat', max_output_tokens: 9, context_window: 1000 } },
      { id: 'veo-3', kunavo: { endpoint: 'video' } },
      { id: 'unknown' },
    ] })
  }
  assert.equal(pathname, '/v1/chat/completions')
  assert.equal(init.method, 'POST')
  const body = JSON.parse(init.body)
  if (body.model === 'sonnet') {
    return Response.json({ error: { type: 'not_found_error', message: 'upstream-detail' } }, { status: 404 })
  }
  assert.deepEqual(body, {
    model: id, messages: [{ role: 'user', content: 'fixture-prompt' }], max_tokens: 9, stream: false,
  })
  if (fail) return Response.json({ error: { message: 'upstream-detail' } }, { status: 503 })
  return Response.json({ id: 'test-1', model: id, choices: [{
    message: { role: 'assistant', content: 'fixture-reply' }, finish_reason: 'stop',
  }] })
}
const { createConnectorRuntime } = await import('@oomol-lab/open-connector')
async function check(chatEnabled) {
  const dataDir = await mkdtemp(join(tmpdir(), 'native-oc-'))
  const runtimeToken = randomUUID()
  const adminToken = randomUUID()
  let runtime
  try {
    runtime = await createConnectorRuntime({
      publicOrigin: baseUrl, dataDir, adminToken, runtimeToken, encryptionKey: randomUUID(),
      actionPolicy: {
        allowedActions: chatEnabled ? [listAction, chatAction] : [listAction],
        blockedProxies: ['*'], blockedTriggers: ['*'],
      },
    })
    const fetch = async (url, init) => {
      const request = new Request(url, init)
      assert(request.url.startsWith(baseUrl + '/v1/'))
      return runtime.fetch(request)
    }
    const admin = new OpenConnector({ baseUrl, adminToken, maxRetries: 0, fetch })
    calls.length = 0
    const profile = await admin.connect.apiKey('kunavo', { apiKey })
    const connectionName = profile.connectionName
    assert(connectionName)
    assert(!JSON.stringify(profile).includes(apiKey))
    assert(!JSON.stringify(profile).includes('12.34'))
    assert.deepEqual(calls, ['/v1/balance'])
    const options = { baseUrl, runtimeToken, connectionName, fetch }
    const rows = await discoveryClient(options)()
    assert.deepEqual(rows, [{ id, context_length: 1000, max_output_tokens: 9 }])
    assert.deepEqual(calls, ['/v1/balance', '/v1/models'])
    const client = new OpenConnector({ ...options, maxRetries: 0 })
    const body = prepareChat(rows, id, 'fixture-prompt')
    const run = input => client.execute(chatAction, input)
    calls.length = 0
    if (!chatEnabled) {
      await assert.rejects(() => run(body))
      assert.deepEqual(calls, [])
      console.log('PASS list-only policy connects, filters chat IDs and prevents paid transport')
      return
    }
    await assert.rejects(() => run({ ...body, stream: true }))
    assert.deepEqual(calls, [])
    const answer = await run(body)
    assert.equal(answer.choices[0].message.content, 'fixture-reply')
    assert.deepEqual(calls, ['/v1/chat/completions'])
    console.log('PASS explicit model, output limit and one non-streaming completion')
    await assert.rejects(() => run({ ...body, model: 'sonnet' }), err => {
      assert(!err.message.includes('upstream-detail'))
      assert.match(err.message, /list_chat_models/)
      return true
    })
    fail = true
    await assert.rejects(() => run(body))
    assert.deepEqual(calls, Array(3).fill('/v1/chat/completions'))
    console.log('PASS a shorthand reaches the provider without preflight, 404 and 503 did not retry')
  } finally {
    await runtime?.close()
    try {
      if (runtime && chatEnabled && fail) {
        const db = new DatabaseSync(join(dataDir, 'connect.sqlite'), { readOnly: true })
        try {
          const runs = db.prepare('SELECT value FROM runs').all().map(row => JSON.parse(row.value))
          const record = runs.find(row => JSON.stringify(row.outputSummary ?? {}).includes('fixture-reply'))
          assert(record && JSON.stringify(record.inputSummary).includes('fixture-prompt'))
          assert(!JSON.stringify(runs).includes(apiKey))
          console.log('PASS SQLite history contained both fixture texts, no fixture API key')
        } finally { db.close() }
      }
    } finally { await rm(dataDir, { recursive: true, force: true }) }
  }
}
await check(false)
await check(true)
