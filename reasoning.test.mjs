import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { simulate } from './docs/opencode/reasoning/numbers.mjs'
import { labels } from './docs/opencode/reasoning/words.mjs'
const read=p=>readFileSync(new URL(p,import.meta.url),'utf8')
test('whole-step and split cost match the CLI and stay invariant across all 1001 slider positions',()=>{
 for(let r=0;r<=2000;r+=2){
  const a=simulate(272000,r),b=simulate(272001,r)
  assert.deepEqual([a.high,a.one,a.two],[false,'$0.1496','$0.1496'])
  assert.deepEqual([b.high,b.one,b.two],[true,'$0.2952016','$0.1496008'])
  assert.equal(a.visible+a.reasoning,2000)
  assert.deepEqual(b.parts,[136001,136000])
 }
 for(const arg of [-1,3,2002,NaN])assert.throws(()=>simulate(272000,arg))
 assert.throws(()=>simulate(2000,0))
})
test('the CLI replay and independent decimal worksheet agree for all six cases',()=>{
 const csv=read('tokscale-opencode/reasoning/tok429-minimal.csv').trim().split('\n').slice(1)
 assert.equal(csv.length,6)
 for(const text of csv){
  const [key,fresh,hit,visible,reason,expect,actual]=text.split(',')
  assert.equal(expect,actual)
  const out=simulate(Number(fresh)+Number(hit),Number(reason))
  assert.equal(out.visible,Number(visible))
  if(key!=='no-tier')assert.equal(out[key==='split'?'two':'one'],'$'+actual)
 }
})
test('all four languages cover every displayed field and allow no outbound scripts',()=>{
 const html=read('docs/opencode/reasoning/index.html')
 for(const copy of Object.values(labels)){
  assert.equal(copy.length,18)
  for(const match of html.matchAll(/data-i="(\d+)"/g))assert.ok(copy[Number(match[1])])
 }
 assert.match(html,/connect-src 'none'/)
 assert.doesNotMatch(read('docs/opencode/reasoning/run.mjs'),/innerHTML|fetch\(|sendBeacon|localStorage|XMLHttpRequest/)
})
