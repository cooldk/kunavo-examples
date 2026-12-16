// No key required. Keep the API host under .invalid and intercept before dispatch.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import Anthropic from '@anthropic-ai/sdk'
import { createAnthropic } from '@ai-sdk/anthropic'

const model = 'claude-haiku-4-5'
const answer = { id: 'msg_mock', type: 'message', role: 'assistant', model,
  content: [{type:'text', text:'ok'}], stop_reason:'end_turn', stop_sequence:null,
  usage: { input_tokens: 1, output_tokens: 1 } }
const clients = {
  async official(options) {
    const sdk = new Anthropic({ ...options, maxRetries: 0 })
    const result = await sdk.messages.create({
      model, max_tokens: 8, messages: [{role:'user', content:'hi'}]
    })
    return result.content[0].text
  },
  async aiSdk(options) {
    const chat = createAnthropic(options)(model)
    const result = await chat.doGenerate({
      maxOutputTokens: 8, prompt: [{ role:'user', content:[{ type:'text', text:'hi' }] }]
    })
    return result.content.find(block => block.type==='text')?.text
  },
}
const cases = [
  ['official', '', '/v1/messages'],
  ['official', '/v1', '/v1/v1/messages'],
  ['aiSdk', '', '/messages'],
  ['aiSdk', '/v1', '/v1/messages'],
]
for (const [client, prefix, expected] of cases) {
  for (const end of ['', '/']) {
    const origin = 'https://local.invalid'
    const baseURL = origin + prefix + end
    test(client+' '+baseURL+' → '+expected, async () => {
      const calls = []
      const reply = await clients[client]({
        baseURL, apiKey: 'dummy-key',
        fetch: async (input, init) => {
          const req = new Request(input, init)
          calls.push([req.method, new URL(req.url).origin, new URL(req.url).pathname, (await req.json()).model])
          return Response.json(answer)
        }
      })
      assert.equal(reply,'ok')
      assert.deepEqual(calls, [['POST',origin,expected,model]])
    })
  }
}
