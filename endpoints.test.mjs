import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'

const html = readFileSync('docs/endpoints/index.html', 'utf8')
const script = readFileSync('docs/endpoints/paths.mjs', 'utf8')
assert.doesNotMatch(script, /fetch|XMLHttpRequest|navigator|localStorage|innerHTML|eval\(/)
assert.match(html, /connect-src 'none'/)
assert.doesNotMatch(html, /<(form|textarea|input)\b/)
const prefix = 'https://api.kunavo.com'
const expected = { llama:'/v1/v1/chat/completions', aiplug:'/chat/completions', deepchat:'/v1/responses' }
const langs = ['en', 'zh', 'ja']
function node() {
  return {
    setAttribute(k,v){this[k]=v},
    addEventListener(k,fn){this[k]=fn},
    classList:{toggle(k,on){this[k]=on}}
  }
}
let count=0
for (const requested of [...Object.keys(expected), '__proto__', 'unknown']) {
  for(const language of [...langs, 'fr']) for(const initial of [0,1,2]){
    const client=Object.hasOwn(expected,requested)?requested:'deepchat'
    const lang=langs.includes(language)?language:'en'
    const dom=Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],node()]))
    const nav=langs.map(lang=>({...node(),lang}))
    const choices=[...html.matchAll(/data-id="([^"]+)"/g)].map(m=>({...node(),dataset:{id:m[1]}}))
    assert.deepEqual(choices.map(a=>a.dataset.id).sort(),Object.keys(expected).sort())
    const document={documentElement:{},getElementById:id=>dom[id],querySelectorAll:sel=>sel==='#choices a'?choices:nav}
    let url
    const history={replaceState(a,b,c){url=c}}
    const location={search:'?lang='+language+'&client='+requested+'&mode='+initial}
    vm.runInNewContext(script,{document,history,location,URLSearchParams})
    assert.equal(document.documentElement.lang,lang)
    assert.equal(dom.demo.hidden,false)
    if (client === 'deepchat') {
      assert.ok(dom.build.textContent.includes('v1.2.0'))
      assert.ok(dom.tip.textContent.includes('Kunavo'))
      assert.ok(dom.tip.textContent.includes(prefix+'/v1'))
    }
    assert.equal(choices.filter(a=>a['aria-current']==='page')[0].dataset.id,client)
    const dest=new URL(dom.docs.href)
    assert.equal(dest.origin,'https://kunavo.com')
    assert.equal(dest.pathname,(lang==='en'?'':'/'+lang)+'/docs/chat')
    assert.equal(dest.searchParams.get('utm_campaign'),client==='llama'?'llama_tools_2044':'client_paths_1217')
    assert.equal(dest.searchParams.get('utm_content'),client)
    assert.equal(new URL(dom.trace.href).hostname,'github.com')
    if (client === 'llama') {
      assert.ok(dom.tip.textContent.includes('Add Model From Provider…'))
      assert.match(dom.build.textContent,/v0\.0\.83/)
      assert.ok(dom.tip.textContent.includes('Tools models...'))
      assert.ok(dom.tip.textContent.includes('Add tools model from OpenAI compatible provider...'))
      assert.ok(dom.tip.textContent.includes('Kunavo...'))
      assert.ok(dom.note.textContent.includes('/v1/models'))
      assert.ok(dom.note.textContent.includes('Embeddings'))
      assert.equal(dom.trace.href,'https://github.com/ggml-org/llama.vscode/releases/tag/v0.0.83')
      assert.doesNotMatch(dom.explain.textContent, /proposed|候选版本|提案中/)
    }
    const check=mode=>{
      assert.equal(dom.base.textContent+dom.tail.textContent,prefix+(mode?'/v1/chat/completions':expected[client]))
      assert.equal(dom.receipt.classList.match,Boolean(mode))
      assert.equal(dom.opt1['aria-pressed'],String(!mode))
      assert.equal(dom.opt2['aria-pressed'],String(Boolean(mode)))
      assert.ok(dom.explain.textContent.length>16)
      assert.ok(nav.every(a=>a.href==='?lang='+a.lang+'&client='+client+'&mode='+mode))
      count++
    }
    check(initial===1?1:0)
    for(const mode of [1,0]){
      dom['opt'+(mode+1)].click()
      assert.equal(url,'?lang='+lang+'&client='+client+'&mode='+mode)
      check(mode)
    }
  }
}
console.log(count,'path comparisons and language checks passed')
