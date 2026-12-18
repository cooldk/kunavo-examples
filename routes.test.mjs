// node --test routes.test.mjs
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import vm from 'node:vm'
const html=readFileSync('docs/routes/index.html','utf8')
const js=readFileSync('docs/routes/compare.mjs','utf8')
const fields={rust:['exec_chat','genai_1::'],native:['exec_chat','kunavo::'],aiplug:['AIPlug.fromModel','kunavo/'],gortex:['GORTEX_LLM_MODEL',''],chunkhound:['CHUNKHOUND_LLM_MODEL',''],harness9:['NewProviderFromEnv',''],gisto:['AI Assistant → Model',''],deepchat:['Model ID','']}
assert.deepEqual(Array.from(html.matchAll(/option value="([^"]+)"/g),m=>m[1]),Object.keys(fields))
assert.match(html,/"model": "claude-haiku-4-5"/)
assert.doesNotMatch(js,/\b(fetch|localStorage|XMLHttpRequest|innerHTML)\b/)
let n=0
for (const lang of ['en','zh','ja']) for (const start of [...Object.keys(fields),'__proto__','missing']) {
  let changed,search
  const dom=Object.fromEntries(Array.from(html.matchAll(/ id="([^"]+)"/g),m=>[m[1],{}]))
  dom.client.addEventListener=(e,fn)=>{assert.equal(e,'change');changed=fn}
  const nav=['en','zh','ja'].map(lang=>({lang,setAttribute(k,v){this[k]=v}}))
  const document={getElementById:id=>dom[id],documentElement:{},querySelectorAll:()=>nav}
  vm.runInNewContext(js,{document,location:{search:'?lang='+lang+'&client='+start},URLSearchParams,history:{replaceState(a,b,s){search=s}}})
  assert.equal(dom.client.value,Object.hasOwn(fields,start)?start:'rust')
  assert.equal(document.documentElement.lang,lang)
  for(const [k,[field,prefix]] of Object.entries(fields)){
    dom.client.value=k
    changed()
    assert.equal(dom.interactive.hidden,false)
    assert.equal(dom.field.textContent,field)
    assert.equal(dom.prefix.textContent,prefix)
    assert.equal(search,'?lang='+lang+'&client='+k)
    assert.ok(nav.every(a=>a.href.endsWith('client='+k)))
    const u=new URL(dom.read.href)
    assert.equal(u.origin,'https://kunavo.com')
    assert.equal(u.pathname,(lang==='en'?'':'/'+lang)+'/docs/chat')
    assert.equal(u.searchParams.get('utm_content'),k)
    assert.equal(u.searchParams.get('utm_campaign'),'model_routes_1216')
    assert.ok(dom.scope.textContent.length>20 && dom.how.textContent.length>20)
    assert.equal(new URL(dom.replay.href).host,'github.com')
    if(k==='chunkhound') assert.match(dom.scope.textContent,/6\.3\.0a42/)
    if(k==='harness9'){
      assert.match(dom.scope.textContent,/v2\.1\.1/)
      assert.ok(dom.scope.textContent.includes('os.Getenv("LLM_MODEL")'))
      assert.match(dom.how.textContent,/LLM_PROVIDER=kunavo/)
      assert.equal(dom.replay.href,'https://github.com/cooldk/kunavo-examples/tree/main/harness9-model/')
    }
    if(k==='gisto'){
      assert.match(dom.scope.textContent,/v2\.20\.8/)
      assert.match(dom.scope.textContent,/Local/)
      assert.match(dom.how.textContent,/Claude Haiku 4\.5/)
      assert.equal(dom.replay.href,'https://github.com/cooldk/kunavo-examples/tree/main/gisto/')
    }
    if(k==='deepchat'){
      assert.match(dom.scope.textContent,/v1\.2\.0/)
      assert.ok(dom.scope.textContent.includes("Kunavo"))
      assert.ok(dom.scope.textContent.includes('/responses'))
      assert.ok(dom.scope.textContent.includes('/chat/completions'))
      assert.ok(dom.how.textContent.includes('OpenAI Completions'))
      assert.equal(dom.replay.href,'https://github.com/cooldk/kunavo-examples/tree/main/deepchat-routing/')
    }
    n++
  }
}
console.log(n,'client selections and language checks passed')
