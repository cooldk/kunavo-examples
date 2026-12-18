import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { once } from 'node:events'
import { preview } from './chat-list.mjs'
import { createFixture } from './loopback.mjs'

const text = { id: 'text-v2.1', endpoint: 'chat' }
const image = { id: 'image', endpoint: 'image' }
const data = { models: [text, image, { id: 'code_1', endpoint: 'chat' }] }
const cli = fileURLToPath(new URL('chat-list.mjs', import.meta.url))
const run = input => spawnSync(process.execPath, [cli, 'local', '--all-chat'], { input, encoding: 'utf8' })

test('qualifies exact IDs and requires an explicit request for all chat models', () => {
  assert.deepEqual(preview(data, ['demo', 'code_1']), { allowed_models: ['demo/code_1'] })
  assert.deepEqual(preview(data, ['demo', '--all-chat']), { allowed_models: ['demo/text-v2.1', 'demo/code_1'] })
  for (const args of [[], ['demo'], ['demo', 'text-v2.1', 'image'], ['demo', 'x'], ['demo', 'code_1', 'code_1'],
    ['demo', '--all-chat', 'code_1'], ['demo', '*'], ['demo/*', 'code_1']]) assert.throws(() => preview(data, args))
})

test('accepts the same nested endpoint shape that DeepChat reads from the local fixture', async t => {
  const server = createFixture(() => {})
  server.listen(0, '127.0.0.1')
  await once(server, 'listening')
  t.after(() => { server.closeAllConnections(); server.close() })
  const result = await fetch('http://127.0.0.1:' + server.address().port + '/v1/models', {
    headers: { Authorization: 'Bearer local-test-only' }
  })
  const output = run(await result.text())
  assert.equal(output.status, 0, output.stderr)
  assert.deepEqual(JSON.parse(output.stdout), { allowed_models: ['local/claude-haiku-4-5'] })
})

test('refuses missing, ambiguous, empty, duplicate or wildcard lists', () => {
  for (const catalog of [null, {}, { data: [], models: [text] }, { data: [] }, { models: [image] },
    { models: [text, { id: 'mystery' }] }, { models: [text, { id: text.id, endpoint: 'image' }] },
    { models: [{ id: 'all*', endpoint: 'chat' }] }, { models: [{ id: 'other/x', endpoint: 'chat' }] }]) {
    assert.throws(() => preview(catalog, ['demo', '--all-chat']))
  }
})

test('a failed pipeline gets nonzero status and no JSON or echoed input', () => {
  for (const input of ['private-placeholder', '{"models":[]}', ' '.repeat(2 * 1024 * 1024 + 1)]) {
    const child = run(input)
    assert.equal(child.status, 1)
    assert.equal(child.stdout, '')
    assert.doesNotMatch(child.stderr, /private-placeholder/)
  }
})
