// Local SDK test. No gateway, account, environment variables or network calls.
import assert from 'node:assert/strict'
import { discoveryClient, prepareChat } from './discovery.mjs'

const id = 'claude-haiku-4-5'
const origin = 'https://gateway.example/connector'
const config = { baseUrl: origin, runtimeToken: 'runtime-fixture', connectionName: 'team-test' }
let calls = 0
let reply = { data: [{ id, context_length: 1000, max_output_tokens: 64 }] }
const fetch = async (url, init) => {
  calls++
  const request = new Request(url, init)
  assert.equal(request.url, origin + '/v1/actions/kunavo.list_chat_models')
  assert.equal(request.method, 'POST')
  assert.equal(request.headers.get('authorization'), 'Bearer runtime-fixture')
  assert.equal(request.headers.get('x-oo-connector-alias'), 'team-test')
  assert.deepEqual(await request.json(), { input: {} })
  if (reply === null) return Response.json({ success: false, message: 'fixture' }, { status: 503 })
  return Response.json({ success: true, data: reply })
}
const discover = discoveryClient({ ...config, fetch })
const rows = await discover()
assert.deepEqual(rows, reply.data)
console.log('PASS named connection and SDK catalog response')
for (const bad of ['sonnet', 'veo-3', '', id + ' ']) {
  assert.throws(() => prepareChat(rows, bad, 'Hi'), /exact ID/)
}
assert.deepEqual(prepareChat(rows, id, 'Hi'), {
  model: id, messages: [{ role: 'user', content: 'Hi' }], max_tokens: 32, stream: false,
})
assert.equal(prepareChat([{ id, max_output_tokens: 8 }], id, 'Hi').max_tokens, 8)
assert.throws(() => prepareChat([{ id, max_output_tokens: 0 }], id, 'Hi'), /output limit/)
assert.throws(() => prepareChat(rows, id, ' '), /message/)
assert.equal(calls, 1)
console.log('PASS shorthand and video IDs rejected locally, chat body prepared without sending')
for (const bad of [{ connectionName: '' }, { runtimeToken: '' }, { baseUrl: origin + '/v1' }]) {
  assert.throws(() => discoveryClient({ ...config, ...bad, fetch }))
}
for (reply of [{ ids: [id] }, { data: [{ id }, { id }] }, { data: [{ id: ' ' }] }]) {
  await assert.rejects(discover, /catalog|chat ID/)
}
assert.equal(calls, 4)
console.log('PASS legacy response, duplicate IDs and incomplete settings rejected')
reply = null
await assert.rejects(discover)
assert.equal(calls, 5)
console.log('PASS one failed request, no retry. All five SDK requests used a local fixture.')
