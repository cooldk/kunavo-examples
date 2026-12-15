// SDK client for a self-hosted OpenConnector gateway with the built-in Kunavo provider.
// The only action this file executes is model discovery.
import { OpenConnector } from '@oomol-lab/connector'

export const listAction = 'kunavo.list_chat_models'
export const chatAction = 'kunavo.create_chat_completion'

export function discoveryClient({ baseUrl, runtimeToken, connectionName, fetch }) {
  const url = new URL(baseUrl)
  if (url.protocol !== 'https:' || url.username || url.password || url.search || url.hash ||
      /\/v1\/*$/.test(url.pathname)) {
    throw new Error('Use an HTTPS gateway base URL without credentials, query, fragment or /v1')
  }
  for (const value of [runtimeToken, connectionName]) {
    if (typeof value !== 'string' || !value.trim() || value.trim() !== value || /[\r\n]/.test(value)) {
      throw new Error('Provide a runtime token and an explicit connection name')
    }
  }
  const gateway = new OpenConnector({ baseUrl, runtimeToken, connectionName, maxRetries: 0, fetch })
  return async function listChatModels() {
    // SDK execute() unwraps one response envelope. Raw HTTP has two nested data fields.
    const result = await gateway.execute(listAction, {})
    if (!Array.isArray(result?.data)) throw new Error('Unexpected chat catalog')
    const seen = new Set()
    return result.data.map(({ id, context_length, max_output_tokens }) => {
      if (typeof id !== 'string' || !id || id.trim() !== id || seen.has(id)) {
        throw new Error('Missing, malformed or duplicate chat ID')
      }
      seen.add(id)
      return { id, context_length, max_output_tokens }
    })
  }
}

// Pure function. Review this object before separately authorizing any paid action.
export function prepareChat(rows, id, text) {
  const matches = rows.filter(row => row.id === id)
  if (matches.length !== 1 || typeof id !== 'string' || !id.trim()) {
    throw new Error('Select an exact ID from the current chat catalog')
  }
  if (typeof text !== 'string' || !text.trim()) throw new Error('A message is required')
  const cap = matches[0].max_output_tokens ?? 32
  if (!Number.isSafeInteger(cap) || cap < 1) throw new Error('Unexpected output limit')
  return {
    model: id, messages: [{ role: 'user', content: text }],
    max_tokens: Math.min(cap, 32), stream: false,
  }
}
