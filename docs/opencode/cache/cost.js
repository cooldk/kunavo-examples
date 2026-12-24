// The OpenCode 2 token buckets are disjoint. Use the total input of *one*
// assistant step, including reads and writes, to select a rate tier.
import { cards, asOf } from "./rates.js"

const million = 1_000_000n
const scale = 100_000_000n
const valid = value => Number.isSafeInteger(value) && value >= 0
const charge = (count, rate) => (BigInt(count) * BigInt(rate) + million - 1n) / million

export function usd(amount) {
  const cents = (amount % scale).toString().padStart(8, "0")
  return "$" + String(amount / scale) + "." + cents.slice(0, 2) + cents.slice(2).replace(/0+$/, "")
}

// Pure calculation. Invalid or missing counters cannot silently become a free call.
export function price(model, usage) {
  if (typeof model !== "string" || !Object.hasOwn(cards, model)) return { skip: "model" }
  const card = cards[model]
  const { input, output, reasoning, cache } = usage ?? {}
  const { read, write } = cache ?? {}
  if (![input, output, reasoning, read, write].every(valid)) return { skip: "tokens" }
  const prompt = input + read + write
  const generated = output + reasoning
  if (prompt + generated > card.context || generated > card.output) return { skip: "limit" }
  const high = card.above !== undefined && prompt > card.above
  const [fresh, completion, hit, store] = high ? card.high : card.base
  const regular = charge(input, fresh)
  const cached = charge(read, hit) + charge(write, store)
  const generatedCost = charge(generated, completion)
  return { prompt, generated, high, regular, cached, generatedCost, cost: regular + cached + generatedCost }
}

export function summarize(messages, quote) {
  if (quote !== undefined && (typeof quote !== "string" || !Object.hasOwn(cards, quote))) {
    throw RangeError("Choose a listed model")
  }
  const s = {
    steps: 0, high: 0, prompt: 0n, reads: 0n, writes: 0n, generated: 0n,
    regular: 0n, cached: 0n, generatedCost: 0n, cost: 0n,
    omitted: { provider: 0, model: 0, limit: 0, tokens: 0, unfinished: 0 }
  }
  for (const msg of messages) {
    if (msg?.type !== "assistant") continue
    if (msg.time?.completed == null || msg.error != null || msg.finish === "error" || msg.retry != null) {
      s.omitted.unfinished++
      continue
    }
    if (quote === undefined && msg.model?.providerID !== "kunavo") {
      s.omitted.provider++
      continue
    }
    const item = price(quote ?? msg.model?.id, msg.tokens)
    if (item.skip) {
      s.omitted[item.skip]++
      continue
    }
    s.steps++
    if (item.high) s.high++
    s.prompt += BigInt(item.prompt)
    s.generated += BigInt(item.generated)
    s.reads += BigInt(msg.tokens.cache.read)
    s.writes += BigInt(msg.tokens.cache.write)
    for (const key of ["regular", "cached", "generatedCost", "cost"]) s[key] += item[key]
  }
  return s
}

export function describe(s, quote) {
  const lines = [quote ? "What if • " + quote : "Provider ID • kunavo"]
  if (s.steps > 0) {
    lines.push(
      "Estimate  " + usd(s.cost) + "  /  " + s.steps + (s.steps === 1 ? " step" : " steps"),
      "Long context  " + s.high + "  /  " + s.steps,
      "",
      "Fresh input    " + (s.prompt - s.reads - s.writes) + "   " + usd(s.regular),
      "Cache R/W      " + s.reads + " / " + s.writes + "   " + usd(s.cached),
      "Output incl. reasoning  " + s.generated + "   " + usd(s.generatedCost)
    )
  } else {
    lines.push(quote ? "No usable steps for this model." : "No matching completed steps. Try /kunavo-quote.")
  }
  const skip = s.omitted
  if (Object.values(skip).some(Boolean)) {
    lines.push("", "Skipped • other provider " + skip.provider + ", unknown model " + skip.model,
      "Missing/invalid usage " + skip.tokens + ", over limit " + skip.limit + ", unfinished/error " + skip.unfinished)
  }
  lines.push("", "Loaded assistant steps • standard writes", "Excludes compaction and background calls", "Local rates " + asOf + " • estimate only")
  return lines.join("\n")
}
