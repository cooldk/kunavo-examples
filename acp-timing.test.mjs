import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {traces} from './docs/opencode/acp/traces.mjs'
import {translations} from './docs/opencode/acp/text.mjs'
import {select,delays,runs,languages} from './docs/opencode/acp/model.mjs'

test('browser traces match all twelve replay records in order',()=>{
 const data=readFileSync(new URL('./opencode-acp/runs.jsonl',import.meta.url),'utf8').trim().split('\n').map(l=>JSON.parse(l))
 assert.deepEqual(traces,data)
 assert.deepEqual(traces.map(t=>t.delay),[...delays,...delays,...delays])
 for(const t of traces){
  assert(t.sent_ms>=t.get_ms+t.delay-1)
  assert.equal(t.events.at(-1).found,true)
  assert.equal(t.events.at(-1).size,10)
  if(t.delay)assert.equal(t.events[0].found,false)
 }
})
test('delay replay uses the same session and language',()=>{
 for(const lang of languages)for(const ms of delays)for(const run of runs){
  const s=select(lang,String(ms),String(run))
  const events=s.timeline.filter(e=>e.event)
  assert.equal(events[0].label,'session/new')
  assert.equal(s.lag,events.at(-1).ms-events[0].ms)
  assert.equal(new URL(s.setup).pathname,(lang==='en'?'':'/'+lang)+'/docs/integrations/opencode')
  for(const key of Object.keys(translations.en))assert(translations[lang][key])
 }
})
test('unsafe query values select defaults',()=>{
 assert.deepEqual(select('__proto__','0.0','9'),select('en',500,1))
})
