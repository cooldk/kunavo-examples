// Local fixture for DeepChat. The server makes no upstream calls.
import { createServer } from 'node:http'
import { pathToFileURL } from 'node:url'

const chat = 'claude-haiku-4-5'
const dummy = 'local-test-only'
const reply = 'Local chat route confirmed.'
const example = (id, endpoint) => ({
  id, object: 'model', owned_by: 'local-fixture', kunavo: { endpoint }
})

export function createFixture(log = console.log) {
  const server = createServer({ requestTimeout: 10_000 }, async (request, response) => {
    const send = (status, body) => {
      response.writeHead(status, { 'Content-Type': 'application/json' })
      response.end(JSON.stringify(body))
    }
    const fail = (status, message) => send(status, { error: { message } })
    if (request.headers.host !== '127.0.0.1:' + server.address().port ||
        request.headers.origin) {
      return fail(403, 'Use the loopback URL from this terminal in the desktop client.')
    }
    if (request.headers.authorization !== 'Bearer ' + dummy) {
      return fail(401, 'Use the placeholder key local-test-only.')
    }
    if (request.method === 'GET' && request.url === '/v1/models') {
      log('GET /v1/models')
      return send(200, { object: 'list', data: [
        example(chat, 'chat'), example('fixture-image', 'image')
      ] })
    }
    if (request.method === 'POST' && request.url === '/v1/responses') {
      log('POST /v1/responses')
      return fail(400, 'This example uses OpenAI Completions. Check the API Type.')
    }
    if (request.method !== 'POST' || request.url !== '/v1/chat/completions') {
      return fail(404, 'Check the base URL. It should end in /v1.')
    }
    log('POST /v1/chat/completions')
    let body
    try {
      let bytes = 0
      const chunks = []
      for await (const chunk of request) {
        bytes += chunk.length
        if (bytes > 512 * 1024) return fail(413, 'Use a small example request.')
        chunks.push(chunk)
      }
      body = JSON.parse(Buffer.concat(chunks).toString('utf8'))
    } catch {
      return fail(400, 'Expected a JSON object.')
    }
    if (body?.model !== chat) return fail(400, 'Choose claude-haiku-4-5 for this check.')
    const common = { id: 'fixture-response', created: 1, model: chat }
    const message = { role: 'assistant', content: reply }
    if (body.stream === true) {
      response.writeHead(200, { 'Content-Type': 'text/event-stream' })
      const frame = {
        ...common, object: 'chat.completion.chunk',
        choices: [{ index: 0, delta: message, finish_reason: 'stop' }]
      }
      return response.end('data: ' + JSON.stringify(frame) + '\n\ndata: [DONE]\n\n')
    }
    send(200, {
      ...common, object: 'chat.completion',
      choices: [{ index: 0, message, finish_reason: 'stop' }]
    })
  })
  return server
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const server = createFixture()
  server.listen(0, '127.0.0.1', () => {
    console.log('API Base URL  http://127.0.0.1:' + server.address().port + '/v1')
    console.log('API Type      OpenAI Completions')
    console.log('API Key       ' + dummy)
    console.log('Model         ' + chat)
    console.log('Use only synthetic input. Press Ctrl+C to stop.')
  })
}
