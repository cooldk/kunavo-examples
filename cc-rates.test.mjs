import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'

const json=name=>JSON.parse(readFileSync(new URL(name,import.meta.url),'utf8'))
const manifest=json('cc-router-rates/cc-router-plugin.json')
const provider=json('cc-router-kunavo/cc-router-plugin.json')
const table=json('cc-router-rates/pricing.json')
test('pricing manifest has no executable entry or assets',()=>{
 assert.equal(manifest.type,'pricing')
 assert.equal(manifest.entry,'pricing.json')
 assert.equal(manifest.id,'kunavo-message-rates')
 assert.deepEqual(manifest.assets,[])
 assert.equal(manifest.homepage,'https://kunavo.com/pricing.json')
 assert.equal(table.pricingApi,1)
 assert.equal(table.currency,'USD')
 assert.equal(table.per,1_000_000)
})
test('exact fixed-rate models for the installed provider only',()=>{
 const ids=table.prices.map(row=>row.model)
 assert.equal(ids.length,14)
 assert.equal(new Set(ids).size,ids.length)
 assert(!ids.includes('claude-haiku-5-5'))
 for(const id of ['claude-opus-5-6','claude-sonnet-5-6','claude-haiku-4-5','claude-sonnet-4-6','claude-opus-4-8'])assert(ids.includes(id))
 for(const rule of table.prices){
  assert.equal(rule.provider,'plugin:'+provider.id)
  assert.match(rule.model,/^claude-[a-z0-9-]+$/)
  for(const k of ['input','output','cache_read','cache_write'])assert(Number.isFinite(rule[k])&&rule[k]>0)
 }
})
test('the README example prices all four buckets',()=>{
 const r=table.prices.find(x=>x.model==='claude-haiku-4-5')
 assert.equal(Math.round(1000*r.input+250*r.output+500*r.cache_read+200*r.cache_write),1785)
})
