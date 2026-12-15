// Live model discovery only. Use a scoped runtime token, never the Kunavo key.
import { discoveryClient } from './discovery.mjs'

try {
  const discover = discoveryClient({
    baseUrl: process.env.OO_CONNECTOR_URL,
    runtimeToken: process.env.OO_CONNECTOR_TOKEN,
    connectionName: process.env.KUNAVO_CONNECTION,
  })
  const rows = await discover()
  console.log(JSON.stringify(rows, null, 2))
} catch {
  console.error('Discovery failed. Check the HTTPS gateway URL, runtime token, connection name and kunavo.list_chat_models grant.')
  process.exitCode = 1
}
