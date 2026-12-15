// Run from the repository root with node --test connect-guide.test.mjs. No network access.
import assert from 'node:assert/strict'
import {readFileSync as read} from 'node:fs'
import vm from 'node:vm'
const html=read('docs/connect/index.html','utf8')
const js=read('docs/connect/guide.mjs','utf8')
const node=()=>({dataset:{},setAttribute(k,v){this[k]=v},removeAttribute(k){delete this[k]},replaceChildren(...els){this.children=els},append(...els){this.children=els},addEventListener(){}})
const all=['mpt','mem','oc','chunkhound','gortex']
let cases=0, transitions=0
for (const lang of ['zh','ja','en']) for(const client of ['chunkhound','gortex']) {
  for(const mode of (client==='chunkhound'?['package','builtin']:['package','builtin','custom'])) {
    for(const model of ['sonnet','claude-haiku-4-5','veo-3']) {
      const dom=Object.fromEntries(Array.from(html.matchAll(/ id="([^"]+)"/g),m=>[m[1],node()]))
      dom.model.value=model
      const langs=['en','zh','ja'].map(lang=>({...node(),lang,href:'https://example.org/?lang='+lang}))
      const links=all.map(client=>({...node(),dataset:{client}}))
      const document={documentElement:node(),getElementById:id=>dom[id],querySelectorAll:q=>q==='header nav a'?langs:links,createElement:node}
      const location={hash:'#'+client,search:'?lang='+lang+'&build='+mode}
      const env=vm.createContext({URLSearchParams,URL,document,location,window:node()})
      vm.runInContext(js,env)
      const chunk=client==='chunkhound'
      assert.equal(dom.chBuild.hidden,!chunk)
      assert.equal(dom.gxBuild.hidden,chunk)
      assert.equal(dom.mode.hidden,true)
      assert.equal(links.find(x=>x['aria-current']==='true').dataset.client,client)
      assert.equal(dom.app.dataset.ready,(model==='claude-haiku-4-5' && mode==='builtin')?'yes':'no')
      assert.equal(dom.state.textContent.includes('POST /v1'),dom.app.dataset.ready==='yes')
      assert.equal(dom.state.textContent.includes('404'),model==='sonnet')
      assert.equal(dom.context.textContent.includes('max_depth'),chunk && mode==='builtin')
      assert.equal(dom[chunk?'ch':'gx'].value,mode)
      assert.ok([dom.context,dom.scope,dom.warning,dom.explain,dom.result].every(x=>x.textContent?.length))
      assert.ok(dom.guide.href.startsWith('https://github.com/cooldk/kunavo-examples/tree/main/code-search/'))
      assert.ok(langs.every(x=>new URL(x.href).hash===location.hash && new URL(x.href).searchParams.get('build')===mode))
      const u=new URL(dom.modelList.href)
      assert.equal(u.pathname,(lang==='en'?'':'/'+lang)+'/models')
      assert.equal(u.searchParams.get('utm_content'),client+'_'+mode)
      assert.equal(u.searchParams.get('utm_campaign'),'code_search_1216')
      const config=dom.settings.children.map(x=>x.children[1].textContent).join(',')
      if(mode==='builtin') assert.equal(config,(chunk?'kunavo':'https://api.kunavo.com/v1')+',claude-haiku-4-5')
      else assert.equal(config,chunk?'python3 -I check.py chunkhound':'gortex provider show kunavo')
      cases++
      location.hash='#mpt'
      vm.runInContext('render()',env)
      assert(!dom.mode.hidden&&dom.gxBuild.hidden&&dom.chBuild.hidden)
      assert.ok(langs.every(x=>!new URL(x.href).searchParams.has('build')))
      location.hash='#'+client
      vm.runInContext('render()',env)
      assert.equal(dom.context.textContent.includes('max_depth'),chunk && mode==='builtin')
      assert.equal(dom[chunk?'ch':'gx'].value,mode)
      transitions+=2
    }
  }
}
console.log(cases,'new client/language/build/ID cases passed,',transitions,'switches verified.')
