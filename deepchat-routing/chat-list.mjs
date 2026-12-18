// Preview a GoModel key restriction. No network access, key handling or file writes.
import { pathToFileURL } from 'node:url'

const literal = value => typeof value === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(value)
const help = 'Pass a GoModel instance name and one or more chat IDs, or --all-chat.'

export function preview(catalog, [instance, ...requested]) {
  if (!literal(instance) || requested.length === 0) throw Error(help)
  const pricing = Array.isArray(catalog?.models)
  const discovery = Array.isArray(catalog?.data)
  if (pricing === discovery) throw Error('Expected either a pricing export or a model list.')
  const rows = pricing ? catalog.models : catalog.data
  const seen = new Set()
  const chat = new Set()
  for (const row of rows) {
    if (!literal(row?.id) || seen.has(row.id)) throw Error('Invalid or duplicate model ID.')
    seen.add(row.id)
    const endpoint = pricing ? row.endpoint : row.kunavo?.endpoint
    if (typeof endpoint !== 'string' || !endpoint.trim()) throw Error('Missing model endpoint.')
    if (endpoint === 'chat') chat.add(row.id)
  }
  const ids = requested.length === 1 && requested[0] === '--all-chat' ? [...chat] : requested
  // GoModel v0.2.14 treats [] as removing the key's model restriction.
  if (ids.length === 0) throw Error('No chat IDs. Refusing to emit an empty allowed_models list.')
  if (new Set(ids).size !== ids.length || ids.some(id => !chat.has(id))) {
    throw Error('Every requested ID must be a distinct chat model from this catalog.')
  }
  return { allowed_models: ids.map(id => instance + '/' + id) }
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  try {
    const chunks = []
    let bytes = 0
    for await (const part of process.stdin) {
      bytes += part.length
      if (bytes > 2 * 1024 * 1024) throw Error('Expected a catalog no larger than 2 MiB.')
      chunks.push(part)
    }
    const catalog = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    console.log(JSON.stringify(preview(catalog, process.argv.slice(2)), null, 2))
  } catch (error) {
    console.error(error instanceof SyntaxError ? 'Invalid catalog JSON.' : error.message)
    process.exitCode = 1
  }
}
