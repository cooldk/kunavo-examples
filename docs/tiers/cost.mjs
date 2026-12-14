// Prices in microdollars per million tokens produce picodollar totals.
export const models = ['claude-haiku-5-5', 'gpt-6-luna', 'claude-sonnet-5']
export function rates(feed, id) {
  if (feed?.currency !== 'USD' || !models.includes(id)) throw Error('currency or model')
  const match = feed.models.filter(m => m.id === id && m.endpoint === 'chat')
  const p = match[0]?.pricing
  if (match.length !== 1 || p?.unit !== 'per_1m_tokens' || p.tiers != null) throw Error('unit or model')
  const scaled = x => {
    if (typeof x !== 'number' || !Number.isFinite(x) || x<=0 || x>1000 || Math.abs(Math.round(x*1e6)-x*1e6)>1e-7) throw Error('precision')
    return Math.round(x*1e6)
  }
  const tier = t => ({input:scaled(t.input), output:scaled(t.output)})
  const base = tier(p)
  if (p.long_context === null) return {id, base, above:null, long:base}
  const above=p.long_context?.above_input_tokens
  if (!Number.isInteger(above) || above<1 || above>1000000) throw Error('threshold')
  return {id, base, above, long:tier(p.long_context)}
}
export function one(t, input, output) {
  if (![input,output].every(n=>Number.isSafeInteger(n) && n>=0 && n<=2000000)) throw Error('tokens')
  const long = t.above !== null && input > t.above
  const r=long?t.long:t.base
  return {input, output, long, cost:BigInt(input)*BigInt(r.input)+BigInt(output)*BigInt(r.output)}
}
export function compare(t, shift, output) {
  const pivot=t.above??100000
  if (!Number.isSafeInteger(shift) || shift < 0 || shift>=pivot) throw Error('shift')
  const a=one(t,pivot,output), b=one(t,pivot-shift,output), c=one(t,pivot+shift,output)
  return {a,b,c,old:a.cost*2n,now:b.cost+c.cost,delta:b.cost+c.cost-a.cost*2n}
}
export function usd(n) {
  const v=n<0n?-n:n
  const frac=String(v%1000000000000n).padStart(12,'0').replace(/0+$/,'').padEnd(4,'0')
  return (n<0n?'−':'')+'$'+(v/1000000000000n)+'.'+frac
}
export function sql(t,shift,output) {
  const {a,b,c}=compare(t,shift,output)
  return `-- ${t.id} | fresh input only | prices in micro-USD per million
WITH rates(cut, i0, o0, i1, o1) AS (
  VALUES (${t.above??'NULL'}, ${t.base.input}, ${t.base.output}, ${t.long.input}, ${t.long.output})
), calls(scenario, n, x, y) AS (
  VALUES ('A', 1, ${a.input}, ${output}), ('A', 2, ${a.input}, ${output}),
         ('B', 1, ${b.input}, ${output}), ('B', 2, ${c.input}, ${output})
), priced AS (
  SELECT scenario, n, x, y,
         CASE WHEN x > cut THEN x * i1 + y * o1
                           ELSE x * i0 + y * o0 END AS pico_usd
  FROM calls CROSS JOIN rates
)
SELECT scenario, sum(x) AS inputs, sum(y) AS outputs,
       sum(pico_usd) AS pico_usd,
       printf('%.12f', sum(pico_usd) / 1.0e12) AS usd
FROM priced GROUP BY scenario ORDER BY scenario;
`
}
