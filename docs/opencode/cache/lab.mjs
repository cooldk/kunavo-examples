/**
 * An offline fixture for OpenCode 2 token counters. The pinned calculator
 * and rate cards are identical to opencode-kunavo-cost v0.1.0.
 */
import { cards as original, asOf } from "./rates.js"
import { price, usd } from "./cost.js"
export { asOf, usd }

// Only the numerical rates and limits coincide. Never translate a request ID.
const matches = new Map([
  ["claude-opus-5-6", "claude-opus-5-5"],
  ["claude-sonnet-5-6", "claude-sonnet-5-5"],
  ["gpt-6-3-astra", "gpt-6-2-astra"]
])
export const cards = { ...original }
for (const [model, source] of matches) cards[model] = original[source]

export function selectionInfo(model) {
  if (typeof model !== "string" || !Object.hasOwn(cards, model)) throw RangeError("model")
  return {
    rateID: matches.get(model) ?? model,
    date: matches.has(model) ? "2027-01-02" : asOf,
    kind: matches.has(model) ? "equivalent" : model === "gpt-6-luna" ? "historical" : "bundled"
  }
}

export const example = "gpt-6-sol"
export const models = Object.keys(cards)
export const languages = ["en", "zh", "ja", "pt-BR"]

export function bounds(model) {
  if (typeof model !== "string" || !Object.hasOwn(cards, model)) throw RangeError("model")
  const card = cards[model]
  const base = card.above ?? Math.min(272000, card.context - 2001)
  return { base, max: base - 1, initial: Math.min(100000, Math.floor(base / 2)) }
}

// The extra input is a read, not new prompt text. The third request
// reallocates one token instead, keeping total input identical to A.
export function experiment(model = example, reads = bounds(model).initial) {
  const { base, max } = bounds(model)
  if (!Number.isSafeInteger(reads) || reads < 0 || reads > max) throw RangeError("reads")
  const fresh = base - reads
  return [[fresh, reads], [fresh, reads + 1], [fresh - 1, reads + 1]].map(([input, read], i) => {
    const tokens = { input, output: 1900, reasoning: 100, cache: { read, write: 0 } }
    const result = price(selectionInfo(model).rateID, tokens)
    if (result.skip) throw RangeError(result.skip)
    return { sample: "ABC"[i], model, tokens, ...result }
  })
}

export function selected(search) {
  const params = new URLSearchParams(search)
  const lang = languages.includes(params.get("lang")) ? params.get("lang") : "en"
  const model = models.includes(params.get("model")) ? params.get("model") : example
  const value = params.get("reads")
  const { initial, max } = bounds(model)
  return { lang, model, reads: /^\d{1,7}$/.test(value) && Number(value) <= max ? Number(value) : initial }
}

export function report(model, reads) {
  const csv = ["snapshot,model,sample,fresh,cache_read,cache_write,visible_output,reasoning,total_input,tier,usd"]
  for (const v of experiment(model, reads)) {
    const t = v.tokens
    const amount = (v.cost/100000000n).toString()+"."+(v.cost%100000000n).toString().padStart(8,"0")
    csv.push([selectionInfo(model).date,model,v.sample,t.input,t.cache.read,t.cache.write,t.output,t.reasoning,v.prompt,v.high?"long":"standard",amount].join(","))
  }
  return csv.join("\n")+"\n"
}

export function guide(lang, model) {
  if (!languages.includes(lang) || !models.includes(model)) throw RangeError("selection")
  const target = new URL((lang === "en" ? "" : lang + "/") + "docs/integrations/opencode", "https://kunavo.com/")
  target.search = new URLSearchParams({utm_source:"github_pages",utm_medium:"referral",utm_campaign:"oc_cache_0027",utm_content:lang+"_"+model})
  return target.href
}
