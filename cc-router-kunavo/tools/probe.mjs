// SPDX-License-Identifier: MIT
// Independent dry run of the cc-router v7.3.0 subscription test selector.
// No access to credentials, application data, network or the system clock.
import { pathToFileURL } from 'node:url'

const order = ['sonnet', 'haiku', 'opus']
const slots = [...order, 'fable']
const fail = message => { throw Error(message) }
const help = `node probe.mjs [--sonnet ID] [--haiku ID] [--opus ID] [--fable ID]
  [--rule sonnet=7@22:00-02:00=ID --at 1@01:30] [--route NAME=ID]
  [--example ID] [--prices < pricing.json]
Use public model IDs only. Do not paste a key, settings dump or conversation.
Preview of saved values for one API-key Messages subscription, cc-router v7.3.0.
The app's Test connection can send a real metered request. This tool sends none.`

function id(value) {
  const trimmed = value.trim()
  if (!/^[a-zA-Z0-9][a-zA-Z0-9._-]{0,126}$/.test(trimmed) || /^(sk-|gh[pousr]_|github_pat_)/i.test(trimmed)) {
    fail('Use a short public ID, not a credential, URL or provider/model path.')
  }
  return trimmed
}

function minutes(s, end = false) {
  if (end && s === '24:00') return 1440
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(s)) fail('Invalid local time.')
  return +s.slice(0, 2) * 60 + +s.slice(3)
}

function parseRule(text) {
  const match = /^(sonnet|haiku|opus|fable)=([1-7](?:,[1-7])*)@(\d\d:\d\d)-(\d\d:\d\d)=(.+)$/.exec(text)
  if (!match) fail('Expected a rule such as sonnet=1,2@08:30-17:00=ID.')
  const [, slot, week, from, to, model] = match
  const days = week.split(',').map(Number)
  const start = minutes(from)
  const end = minutes(to, true)
  if (new Set(days).size !== days.length || start === end || start % 30 || end % 30) {
    fail('Use unique weekdays and distinct half-hour boundaries.')
  }
  return { slot, days, start, end, model: id(model) }
}

function active(rule, at) {
  const { days, start, end } = rule
  const { day, minute } = at
  if (start < end) return days.includes(day) && minute >= start && minute < end
  return (days.includes(day) && minute >= start) ||
    (days.includes(day === 1 ? 7 : day - 1) && minute < end)
}

export function predict(args) {
  const defaults = new Map()
  const rules = []
  const routes = new Map()
  let example, at
  for (let i = 0; i < args.length; i += 2) {
    const flag = args[i]
    const arg = args[i + 1]
    if (!flag.startsWith('--') || arg === undefined) fail('Expected a flag and value. See --help.')
    const key = flag.slice(2)
    if (slots.includes(key) && !defaults.has(key)) {
      defaults.set(key, arg.trim() === '(pending)' || !arg.trim() ? null : id(arg))
    } else if (key === 'example' && !example) {
      example = id(arg)
    } else if (key === 'at' && !at) {
      if (!/^[1-7]@\d\d:\d\d$/.test(arg)) fail('Use local day and time, for example 1@12:00.')
      at = { day: +arg[0], minute: minutes(arg.slice(2)) }
    } else if (key === 'rule') {
      const rule = parseRule(arg)
      if (rules.filter(r => r.slot === rule.slot).length >= 16) fail('Too many rules for one slot.')
      rules.push(rule)
    } else if (key === 'route') {
      const pair = arg.split('=')
      if (pair.length !== 2) fail('Use NAME=ID for a route.')
      const [name, target] = pair.map(id)
      if (routes.has(name)) fail('For each route, specify just the first occurrence of this subscription.')
      routes.set(name, target)
    } else {
      fail('Unknown or repeated option. See --help.')
    }
  }
  if (rules.length && !at) fail('Pass --at with the local day and time when using rules.')
  for (const slot of order) {
    const list = rules.filter(r => r.slot === slot)
    const winner = list.find(r => active(r, at))
    if (winner) return { slot, reason: 'active-rule', model: winner.model }
    const model = defaults.get(slot)
    if (model) return { slot, reason: 'saved-default', model }
    if (list.length) return { slot, reason: 'first-rule-outside-window', model: list[0].model }
  }
  const route = [...routes.keys()].sort()[0]
  if (route) return { slot: null, reason: 'route', route, model: routes.get(route) }
  if (example) return { slot: null, reason: 'first-example', model: example }
  return { slot: null, reason: 'no-candidate-in-input', model: null }
}

export function classify(model, catalog) {
  if (!Array.isArray(catalog?.models) || !catalog.models.length) fail('Expected a public pricing file.')
  const seen = new Map()
  for (const row of catalog.models) {
    if (typeof row?.id !== 'string' || !row.id || typeof row.vendor !== 'string' ||
        typeof row.endpoint !== 'string' || seen.has(row.id)) fail('Incomplete or duplicate pricing rows.')
    seen.set(row.id, row)
  }
  if (!model) return 'no-candidate'
  const row = seen.get(model)
  if (!row) return 'not-in-snapshot'
  return row.vendor === 'Anthropic' && row.endpoint === 'chat' && /^claude-/.test(row.id)
    ? 'claude-chat-candidate' : 'outside-claude-chat'
}

async function readPrices() {
  if (process.stdin.isTTY) fail('Redirect a public pricing JSON file via stdin.')
  const chunks = []
  let size = 0
  for await (const chunk of process.stdin) {
    size += chunk.length
    if (size > 2 * 1024 * 1024) fail('Pricing input must not exceed 2 MiB.')
    chunks.push(chunk)
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'))
  } catch {
    fail('Expected valid public pricing JSON.')
  }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const args = process.argv.slice(2)
    if (!args.length || (args.length === 1 && args[0] === '--help')) {
      console.log(help)
    } else {
      const prices = args.at(-1) === '--prices'
      const answer = predict(prices ? args.slice(0, -1) : args)
      if (prices) answer.kunavo = classify(answer.model, await readPrices())
      console.log(JSON.stringify(answer))
    }
  } catch (error) {
    console.error(error.message)
    process.exitCode = 1
  }
}
