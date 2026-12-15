// An independent host extension for @oomol-lab/open-connector 1.11.0.
// Model discovery only, unless the host pins one model and explicitly enables chat.
import {
  defineApiKeyProviderExecutors, defineProviderAction, ProviderRequestError, s,
} from '@oomol-lab/open-connector/provider'

const service = 'kunavo_local'
const origin = 'https://api.kunavo.com'
const error = (status, message) => new ProviderRequestError(status, message)
const idOK = id => typeof id === 'string' && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/.test(id)

const list = defineProviderAction(service, {
  name: 'list_chat_models',
  description: 'List current chat IDs. No inference.',
  operationType: 'read',
  inputSchema: s.object('No parameters.', {}),
  outputSchema: s.requiredObject('Current model IDs.', { ids: s.stringArray('Chat only.') }),
})

// Treat both message fields as sensitive in this version’s local action summaries.
const ask = defineProviderAction(service, {
  name: 'ask',
  description: 'Billable. Send one short prompt to the single model configured by the host.',
  operationType: 'write',
  inputSchema: s.requiredObject('One user message.', { secretPrompt: s.nonWhitespaceString('At most 2000 UTF-16 code units.') }),
  outputSchema: s.requiredObject('One response.', { secretAnswer: s.string('Assistant text.') }),
})

async function call({ apiKey, fetcher, signal }, path, body) {
  const timeout = AbortSignal.timeout(body ? 120_000 : 15_000)
  let response
  try {
    response = await fetcher(origin + '/v1/' + path, {
      headers: { authorization: 'Bearer ' + apiKey, ...(body && { 'content-type': 'application/json' }) },
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
      method: body ? 'POST' : 'GET',
      redirect: 'manual',
      ...(body && { body: JSON.stringify(body) }),
    })
  } catch {
    throw error(502, 'Request interrupted. Check usage before retrying a billable call.')
  }
  if (!response.ok) {
    // Do not relay the API error text, headers, request details or redirect location.
    await response.body?.cancel().catch(() => {})
    const code = response.status
    if (code >= 300 && code < 400) throw error(502, 'Unexpected redirect.')
    if (code === 404 && body) throw error(404, 'Verify the configured ID with list_chat_models.')
    if (code === 402) throw error(402, 'Check credit and spending limits.')
    throw error(code, 'Kunavo request failed. Check HTTP status.')
  }
  try {
    return await response.json()
  } catch {
    throw error(502, 'Expected a JSON response. Check usage before repeating a call.')
  }
}

async function ids(context) {
  const catalog = await call(context, 'models')
  if (!Array.isArray(catalog?.data)) throw error(502, 'Missing model catalog.')
  const chat = catalog.data.filter(item => item?.kunavo?.endpoint === 'chat')
  if (chat.some(item => !idOK(item.id))) throw error(502, 'Unrecognized chat model ID.')
  return [...new Set(chat.map(item => item.id))]
}

export function kunavoLocal({ allowPaidChat = false, model } = {}) {
  if (typeof allowPaidChat !== 'boolean' || (allowPaidChat && !idOK(model))) {
    throw new TypeError('Paid chat needs explicit opt-in and a pinned model ID.')
  }

  const actions = allowPaidChat ? [list, ask] : [list]
  const handlers = {
    async list_chat_models(_input, context) {
      return { ids: await ids(context) }
    },
  }
  if (allowPaidChat) {
    handlers.ask = async (input, context) => {
      const prompt = input?.secretPrompt
      if (typeof prompt !== 'string' || !prompt.trim() || prompt.length > 2000 || Object.keys(input).length !== 1) {
        throw error(400, 'Provide only a short, non-empty prompt.')
      }
      if (!(await ids(context)).includes(model)) {
        throw error(400, 'The pinned ID is missing from list_chat_models. No inference was requested.')
      }
      const result = await call(context, 'chat/completions', {
        model, messages: [{ role: 'user', content: prompt }], max_tokens: 128, stream: false,
      })
      const choice = result?.choices?.[0]
      const answer = choice?.message?.content
      if (choice?.finish_reason !== 'stop' || typeof answer !== 'string' || !answer.trim()) {
        throw error(502, 'No complete answer returned. Check usage before retrying.')
      }
      return { secretAnswer: answer }
    }
  }

  return {
    definition: {
      service, displayName: 'Kunavo (host extension)',
      categories: ['AI'], authTypes: ['api_key'],
      auth: [{ type: 'api_key', label: 'Dedicated Kunavo API key' }],
      actions,
    },
    load: async () => ({
      executors: defineApiKeyProviderExecutors(service, handlers),
      credentialValidators: {
        async apiKey({ apiKey }, { fetcher, signal }) {
          const result = await call({ apiKey, fetcher, signal }, 'balance')
          const accountId = result?.api_key?.id
          if (typeof accountId !== 'string' || !accountId.trim()) throw error(502, 'Missing key ID.')
          return { profile: { accountId } }
        },
      },
    }),
  }
}

// For a dedicated runtime. This policy affects the whole host, including other providers.
export function kunavoOnly(options) {
  const provider = kunavoLocal(options)
  return {
    customProviders: [provider],
    actionPolicy: {
      allowedActions: provider.definition.actions.map(action => action.id),
      blockedProxies: ['*'], blockedTriggers: ['*'],
    },
    providerHttpDispatch: {
      beforeAttempt(request) {
        return {
          allow: request.origin === origin && request.context.service === service &&
                 request.redirectHop === 0 && ['GET', 'POST'].includes(request.method),
        }
      },
    },
  }
}
