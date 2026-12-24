import {test} from "node:test"
import assert from "node:assert/strict"
import {readFileSync} from "node:fs"
import {createHash} from "node:crypto"
import {models, cards, experiment, selected, report, bounds, guide, languages, example, usd} from "./docs/opencode/cache/lab.mjs"
import {words} from "./docs/opencode/cache/copy.mjs"

const read = file => readFileSync(new URL("./docs/opencode/cache/"+file,import.meta.url),"utf8")
test("the estimator is pinned to the published plugin",()=>{
  assert.equal(createHash("sha256").update(read("cost.js")).digest("hex"), "944704980983dc0896d01cac13467431062bf16bbc0f37bd8b59910bd9e36858")
  assert.equal(createHash("sha256").update(read("rates.js")).digest("hex"), "bdd93eef7f8d6478b28712dbb1d2c79603f8a04cf095d0aa3f7b62b56425db31")
})
test("the boundary moves only when total input changes",()=>{
  const [a,b,c]=experiment()
  assert.deepEqual([a,b,c].map(x=>x.prompt),[272000,272001,272000])
  assert.deepEqual([a,b,c].map(x=>usd(x.cost)),["$0.1536","$0.30320016","$0.15359928"])
  assert.deepEqual([a,b,c].map(x=>x.high),[false,true,false])
  assert.equal(b.cost-a.cost,14960016n)
  assert.equal(c.cost-a.cost,-72n)
})
test("all model choices preserve the three request definitions",()=>{
  assert.equal(models.length,23)
  for(const m of models){
    const {base,max,initial}=bounds(m)
    for(const read of [0,1,initial,max-1,max]){
      const [a,b,c]=experiment(m,read)
      assert.deepEqual([a,b,c].map(x=>x.prompt),[base,base+1,base])
      assert.equal(a.tokens.input,b.tokens.input)
      assert.equal(c.tokens.cache.read,b.tokens.cache.read)
      assert.equal(b.high,Boolean(cards[m].above))
      assert.equal(c.high,false)
      for (const q of [a,b,c]){
        assert.equal(q.tokens.output+q.tokens.reasoning,2000)
        assert.equal(q.cost,q.regular+q.cached+q.generatedCost)
        assert.ok(q.cost>0n)
      }
      const rows=report(m,read).trim().split("\n")
      assert.equal(rows.length,4)
      for(const row of rows)assert.equal(row.split(",").length,11)
      for(const [i,v]of [a,b,c].entries())assert.equal(BigInt(rows[i+1].split(",").pop().replace(".","")),v.cost)
    }
  }
})
test("all controls and paths are local until the user chooses a link",()=>{
  const html=read("index.html")
  assert.match(html,/connect-src 'none'/)
  assert.doesNotMatch(html,/<(?:form|textarea|iframe)\b/i)
  for(const file of ["lab.mjs","view.mjs","cost.js","run.mjs"]){
    assert.doesNotMatch(read(file),/fetch\(|XMLHttpRequest|sendBeacon|localStorage|document\.cookie|innerHTML/)
  }
  for(const lang of languages){
    const txt=words(lang)
    for(const [,k] of html.matchAll(/data-k="([a-zA-Z]+)"/g))assert.ok(txt[k])
    for(const [k,v] of Object.entries(txt))assert.ok(v.length>0,k)
    for(const model of models){
      const link=new URL(guide(lang,model))
      assert.equal(link.origin,"https://kunavo.com")
      assert.equal(link.pathname,(lang==="en"?"":"/"+lang)+"/docs/integrations/opencode")
      assert.equal(link.searchParams.get("utm_campaign"),"oc_cache_0027")
      assert.deepEqual(selected("?"+new URLSearchParams({lang,model,reads:"1"})),{lang,model,reads:1})
    }
  }
})
test("unknown models, signed counts, and arbitrary text never enter CSV or model paths",()=>{
  for(const raw of ["-1","+2","1.2","1e9","3000000","99999999999999","A","__proto__",""]){
    const q=selected("?"+new URLSearchParams({lang:raw,model:raw,reads:raw}))
    assert.equal(q.reads,100000)
    assert.equal(q.model,example)
    assert.throws(()=>report(raw,1))
    assert.throws(()=>guide("en",raw))
  }
  assert.throws(()=>report(example,-1))
  assert.throws(()=>report(example,272000))
})
