import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {observed} from './docs/opencode/startup/observed.mjs'
import {copy} from './docs/opencode/startup/text.mjs'
import {languages,scenarios,state} from './docs/opencode/startup/model.mjs'
const read=f=>readFileSync(new URL('./docs/opencode/startup/'+f,import.meta.url),'utf8')
test('eight CLI observations cover the manual and discovered cases separately',()=>{
 assert.deepEqual(observed.versions,['2.6.7','2.7.0'])
 assert.equal(observed.runsPerCell*scenarios.length*observed.versions.length,24)
 const count=arr=>arr.map(row=>[row.exit,row.gets.length,row.ids.length])
 assert.deepEqual(count(observed.states.slow),[[0,0,0],[1,0,0]])
 for(const k of ['ready','missing','ok']){
  const [a,b]=observed.states[k]
  assert.deepEqual(a,b)
  assert.equal(a.exit,0)
  assert.deepEqual(a.gets,k==='ready'?[]:['/openai/v1/models'])
  assert.deepEqual(a.ids,k==='ok'?['gatewaylab/lab-extra','gatewaylab/lab-model']:['gatewaylab/custom'])
 }
 assert.deepEqual(Object.values(observed.catalog).map(x=>[x.bundled,x['public-file']]),[[23,22],[22,22]])
})
for(const lang of languages)test('translated cases and documentation link for '+lang,()=>{
 for(const [,key]of read('index.html').matchAll(/data-t="([^"]+)"/g))assert.ok(copy[lang][key])
 assert.equal(copy[lang].cases.length,scenarios.length)
 assert.deepEqual(Object.keys(copy[lang]).sort(),Object.keys(copy.en).sort())
 for(const i of scenarios.keys()){
  const {rows,setup,key}=state(lang,scenarios[i])
  assert.equal(key,scenarios[i])
  assert.equal(copy[lang].cases[i].length,3)
  assert.equal(rows.length,2)
  const link=new URL(setup)
  assert.equal(link.origin,'https://kunavo.com')
  assert.equal(link.pathname,(lang==='en'?'':'/'+lang)+'/docs/integrations/opencode')
  assert.deepEqual(Object.fromEntries(link.searchParams),{utm_source:'github_pages',utm_medium:'referral',utm_campaign:'oc_270_0030',utm_content:lang})
 }
})
test('no key entry, live network calls or arbitrary links from input',()=>{
 assert.match(read('index.html'),/connect-src 'none'/)
 assert.doesNotMatch(read('index.html'),/<(?:input|form|textarea)\b/)
 for(const name of ['compare.mjs','model.mjs'])assert.doesNotMatch(read(name),/innerHTML|fetch\(|XMLHttpRequest|sendBeacon|localStorage|sessionStorage/)
 assert.deepEqual(state('constructor','toString'),state('en','slow'))
})
