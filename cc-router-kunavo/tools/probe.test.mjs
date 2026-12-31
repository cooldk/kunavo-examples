import test from 'node:test'
import assert from 'node:assert/strict'
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { classify, predict } from './probe.mjs'

const run = (...args) => predict(args)
const model = (...args) => run(...args).model

test('slot priority does not depend on option order or the name of the model', () => {
  const pick = run('--opus', 'expensive', '--haiku', 'small', '--sonnet', 'custom')
  assert.deepEqual(pick, { slot: 'sonnet', reason: 'saved-default', model: 'custom' })
  assert.equal(model('--sonnet', '(pending)', '--haiku', 'small', '--opus', 'large'), 'small')
  assert.equal(model('--haiku', '  ', '--opus', 'large'), 'large')
})

test('rules are inclusive at the start and exclusive at the end, including Sunday night', () => {
  const args = ['--sonnet', 'daily', '--rule', 'sonnet=7@22:00-02:00=late']
  for (const [at, expected] of [
    ['7@21:59', 'daily'], ['7@22:00', 'late'], ['1@01:59', 'late'],
    ['1@02:00', 'daily'], ['1@22:00', 'daily']
  ]) assert.equal(model(...args, '--at', at), expected)
})

test('overlapping rules use input order', () => {
  const p = run('--rule', 'haiku=1,2@08:30-24:00=a', '--rule', 'haiku=2@09:00-11:30=b', '--at', '2@09:05')
  assert.deepEqual(p, { slot: 'haiku', reason: 'active-rule', model: 'a' })
})

test('a blank default and an inactive first rule can beat a filled lower slot', () => {
  const args = ['--at', '1@12:00', '--rule', 'sonnet=7@22:00-02:00=late', '--haiku', 'small']
  assert.deepEqual(run(...args), { slot: 'sonnet', reason: 'first-rule-outside-window', model: 'late' })
  assert.equal(model(...args, '--sonnet', 'day'), 'day')
})

test('Fable is not a probe slot, route names sort ahead of the first example', () => {
  const args = ['--fable', 'f', '--route', 'z=last', '--route', 'a=first', '--example', 'default']
  assert.deepEqual(run(...args), { slot: null, route: 'a', model: 'first', reason: 'route' })
  assert.equal(model(...args, '--opus', 'real-slot'), 'real-slot')
  assert.equal(model('--fable', 'f', '--example', 'x'), 'x')
  assert.equal(model('--fable', 'f'), null)
})

test('reject missing time, bad intervals, duplicate names, extra fields and secrets', () => {
  for (const args of [
    ['--rule', 'haiku=1@01:00-09:00=only'],
    ['--at', '1@12:00', '--rule', 'sonnet=2,2@08:00-20:30=m'],
    ['--at', '1@12:00', '--rule', 'opus=1@08:45-09:00=x'],
    ['--at', '1@12:00', '--rule', 'opus=1@08:00-08:00=x'],
    ['--at', '1@24:00'], ['--route', 'a=x', '--route', 'a=y'],
    ['--sonnet', 'a', '--sonnet', 'b'], ['--key', 'never'], ['--unknown'],
    ['--haiku', 'sk-fixture-only'], ['--sonnet', 'provider/claude-abc'],
    ['--at', '4@00:00', ...Array(17).fill(['--rule', 'opus=4@11:00-12:00=x']).flat()]
  ]) assert.throws(() => predict(args))
})

test('a pricing match only establishes a candidate', () => {
  const catalog = { models: [
    { id: 'claude-abc', vendor: 'Anthropic', endpoint: 'chat' },
    { id: 'gpt-sample', vendor: 'OpenAI', endpoint: 'chat' },
    { id: 'photo', vendor: 'example', endpoint: 'image' }
  ] }
  assert.equal(classify('claude-abc', catalog), 'claude-chat-candidate')
  assert.equal(classify('claude-missing', catalog), 'not-in-snapshot')
  assert.equal(classify('gpt-sample', catalog), 'outside-claude-chat')
  assert.equal(classify('photo', catalog), 'outside-claude-chat')
  assert.equal(classify(null, catalog), 'no-candidate')
  assert.throws(() => classify('x', { models: catalog.models.concat(catalog.models) }))
  assert.throws(() => classify('x', { models: [{ id: 'x' }] }))
})

test('the CLI avoids echoing invalid options and reports malformed or oversized stdin', () => {
  const invoke = (args, input) => spawnSync(process.execPath,
    [fileURLToPath(new URL('./probe.mjs', import.meta.url)), ...args], { input, encoding: 'utf8' })
  for (const [args, input] of [
    [['--haiku', 'sk-fixture-only'], ''],
    [['--example', 'x', '--prices'], '{"private":"fixture-only"'],
    [['--example', 'x', '--prices'], 'x'.repeat(2 * 1024 * 1024 + 1)]
  ]) {
    const result = invoke(args, input)
    assert.equal(result.status, 1)
    assert.equal(result.stdout, '')
    assert.doesNotMatch(result.stderr, /fixture-only/)
  }
  const ok = invoke(['--sonnet', 's', '--prices'],
    JSON.stringify({ models: [{ id: 's', vendor: 'example', endpoint: 'chat' }] }))
  assert.equal(ok.status, 0)
  assert.equal(JSON.parse(ok.stdout).model, 's')
})
