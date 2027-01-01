import {test} from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {rates} from './docs/first-chat/rates.mjs'
import {words} from './docs/first-chat/words.mjs'
import {fromReview,clients,languages,selection,options,project,money} from './docs/first-chat/model.mjs'

test('declared labels exist in all locales',()=>{
 const html=readFileSync(new URL('./docs/first-chat/index.html',import.meta.url),'utf8')
 for(const locale of languages){
  for(const [,k]of html.matchAll(/data-t="(\w+)"/g))assert.ok(words[locale][k],locale+' '+k)
  for(const app of clients)assert.equal(words[locale][app].length,3)
 }
})
test('client boundaries and URL allowlist',()=>{
 for(const lang of languages)for(const client of clients)for(const {id}of rates){
  const s=selection(client,lang,id)
  const isChat=client==='deepchat'
  assert.equal(s.path,isChat?'/v1/chat/completions':'/v1/messages')
  assert.equal(s.base,isChat?'https://api.kunavo.com/v1':'https://api.kunavo.com')
  if(!isChat)assert(s.rate.id.startsWith('claude-'))
  for(const target of ['signup','docs','billing','login','start']){
   const u=new URL(s[target])
   assert.equal(u.origin,'https://kunavo.com')
   assert.equal(u.searchParams.get('utm_campaign'),isChat?'dc_first_2136':'cc_first_2136')
   assert.equal(u.searchParams.get('utm_medium'),'referral')
   assert.equal(u.searchParams.get('utm_source'),'github_pages')
   if(target==='signup')assert.equal(u.searchParams.get('model'),s.rate.id)
  }
 }
 assert.equal(options('cc-router').length,5)
 assert.equal(options('deepchat').length,7)
 assert.deepEqual(selection('__proto__','constructor','//other'),selection('deepchat','en',rates[0].id))
})
test('integer costs match the full history formula',()=>{
 for(const r of rates){
  for(const u of [1,239,1000,8000])for(const o of [1,250,1999,4000])for(let n=1;n<=10;n++)for(const replay of [true,false]){
   const a=project(r.id,u,o,n,replay)
   const h=replay?(u+o)*(n-1)*n/2:0
   assert.equal(a.past,h)
   assert.equal(a.input,n*u+h)
   assert.equal(a.output,n*o)
   assert.equal(a.units,Math.round(10*((n*u+h)*r.input+n*o*r.output)))
   assert.equal(a.separate,Math.round(10*(n*u*r.input+n*o*r.output)))
   assert.equal(a.rows.length,n)
   assert(a.rows[n-1].input+a.rows[n-1].output<=120000)
  }
 }
 assert.equal(money(project('claude-haiku-4-5',1000,250,4,true).units),'$0.01155')
 assert.equal(money(project('claude-haiku-4-5',1000,250,4,false).units),'$0.0063')
 assert.equal(money(0),'$0')
})
test('invalid amounts and unknown models never get a quote',()=>{
 for(const input of [0,-1,8001,0.001,undefined,Infinity,NaN,'1000'])assert.throws(()=>project(rates[0].id,input,10,1,true))
 for(const o of [0,4001])assert.throws(()=>project(rates[0].id,1,o,1,true))
 for(const n of [0,11])assert.throws(()=>project(rates[0].id,1,1,n,true))
 assert.throws(()=>project('unknown',1,1,1,true))
})

test('only an exact HTTPS review origin can select the site label',()=>{
 for (const u of ['https://tsukuttayo.com/','https://www.tsukuttayo.com/services/tool/?a=123'])assert(fromReview(u))
 for (const u of ['',undefined,null,'https://ads.example/?tsukuttayo.com','https://tsukuttayo.com.example','https://tsukuttayo.com:4443','http://tsukuttayo.com','https://tsukuttayo.com@other.example/','not a URL'])assert(!fromReview(u))
 for(const app of clients)for(const lang of languages)for(const item of options(app)){
  const selected=selection(app,lang,item.id,true)
  for(const k of ['signup','billing','login','start','docs']){
   const u=new URL(selected[k])
   assert.equal(u.origin,'https://kunavo.com')
   assert.equal(u.searchParams.get('utm_source'),'tsukuttayo.com')
   assert.equal(u.searchParams.get('utm_campaign'),app==='deepchat'?'dc_jp_2136':'cc_jp_2136')
   assert.equal(u.searchParams.get('utm_medium'),'referral')
   assert(!u.href.includes('services/'))
   assert.equal(u.searchParams.has('model'),k==='signup')
   assert.equal(u.searchParams.has('intent'),k==='signup')
  }
 }
})

test('independent Japanese review figures match after the refresh',()=>{
 const id='claude-haiku-4-5'
 assert.equal(money(project(id,2000,500,3,true).units),'$0.0147')
 assert.equal(money(project(id,2000,500,3,false).units),'$0.00945')
})
