import test from 'node:test'
import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createFixture } from './loopback.mjs'

test('a mixed catalog, two API paths and a fixed synthetic reply', async t => {
  const entries = []
  const server = createFixture(line => entries.push(line))
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => {
    server.closeAllConnections()
    server.close()
  })
  const base = 'http://127.0.0.1:' + server.address().port + '/v1'
  const headers = { authorization: 'Bearer local-test-only', 'content-type': 'application/json' }
  const post = (path, body) => fetch(base + path, { headers, method: 'POST', body })
  const completions = '/chat/completions'
  const chat = 'claude-haiku-4-5'
  assert.equal((await fetch(base + '/models')).status, 401)
  assert.equal((await fetch(base + '/models', { headers: { ...headers, origin: 'https://page.invalid' } })).status, 403)
  const result = await fetch(base + '/models', { headers })
  const { data } = await result.json()
  assert.deepEqual(data.map(item => [item.id, item.kunavo.endpoint]), [[chat, 'chat'], ['fixture-image', 'image']])
  assert.equal((await post('/responses', '{}')).status, 400)
  assert.equal((await post('/v1' + completions, '{}')).status, 404)
  assert.equal((await post(completions, '{')).status, 400)
  assert.equal((await post(completions, JSON.stringify({ model: 'fixture-image' }))).status, 400)
  const request = { model: chat, messages: [{ role: 'user', content: 'hello fixture' }] }
  const simple = await (await post(completions, JSON.stringify(request))).json()
  assert.equal(simple.choices[0].message.content, 'Local chat route confirmed.')
  const streaming = await (await post(completions, JSON.stringify({ ...request, stream: true }))).text()
  assert.ok(streaming.endsWith('data: [DONE]\n\n'))
  assert.equal(JSON.parse(streaming.split('\n')[0].slice(6)).choices[0].delta.content, simple.choices[0].message.content)
  assert.deepEqual(entries, ['GET /v1/models', 'POST /v1/responses', ...Array(4).fill('POST /v1/chat/completions')])
})
