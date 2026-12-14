import {test} from 'node:test'
import assert from 'node:assert/strict'
import {spawnSync} from 'node:child_process'
import {readFileSync} from 'node:fs'
import {models, rates, compare, one, usd, sql} from '../docs/tiers/cost.mjs'
import feed from '../docs/tiers/prices.mjs'
const h=rates(feed,models[0])
test('equal to the boundary is standard, one over reprices the entire request',()=>{
  const p=compare(h,1,1000)
  assert.equal(p.old,14700000000n)
  assert.equal(p.now,44100280000n)
  assert.equal(usd(p.delta),'$0.02940028')
  assert.deepEqual([p.a.long,p.b.long,p.c.long],[false,false,true])
  assert.equal(usd(p.c.cost),'$0.03675035')
  assert.equal(usd(p.b.cost),'$0.00734993')
  assert.equal(sql(h,1,1000),readFileSync(new URL('two-requests.sql',import.meta.url),'utf8'))
})
test('different output multiplier and zero reallocation',()=>{
  const g=rates(feed,models[1])
  assert.equal(one(g,272000,1000).cost,11080000000n)
  assert.equal(one(g,272001,1000).cost,22060080000n)
  assert.equal(compare(g,0,1000).delta,0n)
})
test('single-rate control never changes with split',()=>{
  for (const n of [0,1,25,25000])assert.equal(compare(rates(feed,models[2]),n,1000).delta,0n)
})
test('invalid inputs and a malformed or changed public price feed fail closed',()=>{
  for(const v of [-1,1.2,NaN,'5',100000])assert.throws(()=>compare(h,v,1000))
  for(const v of [-1,1.2,NaN,'5',2000001])assert.throws(()=>compare(h,1,v))
  for(const patch of [{input:NaN},{input:0.0000001},{unit:'per_second'},{tiers:{}},{long_context:{}},{output:-1}]){
    const d=structuredClone(feed)
    Object.assign(d.models.find(x=>x.id===models[0]).pricing,patch)
    assert.throws(()=>rates(d,models[0]))
  }
  assert.throws(()=>rates({...feed,currency:'JPY'},models[0]))
  assert.throws(()=>rates({...feed,models:[...feed.models,...feed.models]},models[0]))
  assert.throws(()=>rates(feed,'unknown'))
})
test('SQLite and browser cost totals agree for 45 paired examples',()=>{
  const runner='import sys,json,sqlite3;db=sqlite3.connect(":memory:");print(json.dumps([[str(r[3]) for r in db.execute(q)] for q in json.load(sys.stdin)]))'
  const queries=[],expected=[]
  for(const id of models)for(const shift of [0,1,10,1024,25000])for(const output of [0,1000,4096]){
    const t=rates(feed,id),p=compare(t,shift,output)
    queries.push(sql(t,shift,output));expected.push([String(p.old),String(p.now)])
    assert.equal(p.a.input*2,p.b.input+p.c.input)
  }
  const p=spawnSync('python3',['-c',runner],{input:JSON.stringify(queries),encoding:'utf8'})
  assert.equal(p.status,0,p.stderr)
  assert.deepEqual(JSON.parse(p.stdout),expected)
})
