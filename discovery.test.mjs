import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {languages,options,scenario,target,builtin} from './docs/opencode/discovery/check.mjs'
import {copy} from './docs/opencode/discovery/copy.mjs'
const src='docs/opencode/discovery/'
const read=file=>readFileSync(new URL(src+file,import.meta.url),'utf8')
const data=JSON.parse(read('samples.json'))
for(const key of options)test('2.6.7 replay '+key,()=>{
 const gold=data.observations.find(x=>x.test===key)
 const result=scenario(key)
 assert.deepEqual(result.rows,gold.rows)
 assert.equal(gold.rc,result.status)
 assert.equal(gold.posts,0)
 assert.deepEqual(gold.gets,result.request?[[result.request,false]]:[])
 const provider=result.config.providers.gatewaylab
 assert.equal(provider.settings.baseURL,'http://127.0.0.1:8080/openai/v1')
 assert.equal(Boolean(provider.discovery),result.request!==null)
 if(provider.discovery) assert.equal(provider.discovery.path??new URL(provider.settings.baseURL).pathname+'/models',result.request)
 assert.equal(Object.keys(provider.models??{}).length,result.configured.length)
 assert.equal(result.discovered.length,result.http===200?2:0)
 assert.equal(result.http===404,key==='badpath'||key==='custom-404')
})
test('version counts match the two fresh offline profiles',()=>{
 for(const v of data.versions){
  assert.equal(builtin[v.version].count,v.count)
  assert.equal(builtin[v.version].available,v.found)
 }
})
test('locale, visible copy and campaign paths are bounded',()=>{
 const keys=Array.from(read('index.html').matchAll(/data-t="([^"]+)"/g),m=>m[1])
 for(const lang of languages){
  const t=copy[lang]
  for(const key of keys)assert.ok(t[key],lang+' '+key)
  assert.deepEqual(Object.keys(t).sort(),Object.keys(copy.en).sort())
  assert.equal(t.results.length,options.length)
  assert.equal(t.modes.length,options.length)
  const u=new URL(target(lang))
  assert.equal(u.origin,'https://kunavo.com')
  assert.equal(u.pathname,(lang==='en'?'':'/'+lang)+'/models/gpt-6-2-sol')
  assert.equal(u.searchParams.get('utm_campaign'),'oc_discovery_0409')
  assert.equal(u.searchParams.get('utm_content'),lang)
 }
 assert.throws(()=>target('../'))
 assert.throws(()=>scenario('missing'))
})
test('no key box, no gateway traffic, no user HTML',()=>{
 const html=read('index.html')
 assert.match(html,/connect-src 'none'/)
 assert.doesNotMatch(html,/<(?:input|form|textarea)\b/)
 for(const file of ['check.mjs','viewer.mjs'])assert.doesNotMatch(read(file),/innerHTML|fetch\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage/)
})
