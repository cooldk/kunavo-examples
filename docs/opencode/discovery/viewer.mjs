import {copy} from './copy.mjs'
import {languages, options, builtin, scenario, target} from './check.mjs'
const params=new URLSearchParams(location.search)
const lang=languages.includes(params.get('lang'))?params.get('lang'):'en'
const t=copy[lang]
const $=id=>document.getElementById(id)
const element=(tag,text)=>{const e=document.createElement(tag);e.textContent=text;return e}
document.documentElement.lang=lang
document.title=t.heading+' · OpenCode | Kunavo Examples'
for(const e of document.querySelectorAll('[data-t]'))e.textContent=t[e.dataset.t]
$('newcheck').href='../startup/?lang='+lang
$('rates').href=target(lang)
$('lab').href='../cache/?lang='+(lang==='ko'?'en':lang)
$('modes').setAttribute('aria-label',t.replay)
const buttons=options.map((key,i)=>{
 const b=element('button',t.modes[i]);b.type='button'
 b.addEventListener('click',()=>show(key,true));$('modes').append(b);return b
})
let revision=0
function show(key,persist=false){
 const i=options.indexOf(key), model=scenario(key)
 revision++
 buttons.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)))
 $('copy').textContent=t.copy
 $('http').textContent=model.http===null?t.noRequest:'GET '+model.request+'  →  '+model.http
 $('http').dataset.failed=String(model.http===404)
 $('dynamic').textContent=model.discovered.length
 $('fixed').textContent=model.configured.length
 $('result').textContent=t.results[i]
 $('models').replaceChildren(...(model.rows.length?model.rows:[t.empty]).map(id=>element('code',id)))
 $('config').textContent=JSON.stringify(model.config,null,2)
 for(const a of document.querySelectorAll('nav a')){
   a.href='?'+new URLSearchParams({lang:a.lang,example:key})
   if(a.lang===lang)a.setAttribute('aria-current','page')
 }
 if(persist)history.replaceState(null,'','?'+new URLSearchParams({lang,example:key}))
}
for(const [i,v] of Object.values(builtin).entries()){
 const d=element('article','')
 d.append(element('strong','OpenCode '+v.name),element('code',v.command),element('b',String(v.count)+(lang==='ko'?'':' ')+t.counts),element('p',i?t.v2:t.v1))
 $('versions').append(d)
}
$('copy').addEventListener('click',async ()=>{
 const token=revision
 try{
   await navigator.clipboard.writeText($('config').textContent)
   if(token===revision)$('copy').textContent=t.copied
 }catch{
   if(token!==revision)return
   const range=document.createRange();range.selectNodeContents($('config'))
   const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range)
   $('copy').textContent=t.select
 }
})
show(options.includes(params.get('example'))?params.get('example'):'custom-404')
