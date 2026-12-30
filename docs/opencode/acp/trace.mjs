import {translations} from './text.mjs'
import {select,delays,runs} from './model.mjs'
const $=id=>document.getElementById(id)
function node(tag,text){
 const el=document.createElement(tag)
 el.textContent=text
 return el
}
const p=new URLSearchParams(location.search)
let current=select(p.get('lang'),p.get('ms'),p.get('run'))
const lang=current.language
const t=translations[lang]
document.documentElement.lang=lang
for(const el of document.querySelectorAll('[data-t]')){
 if(t[el.dataset.t])el.textContent=t[el.dataset.t]
}
document.title=document.querySelector('h1').textContent+' · OpenCode ACP'
$('setup').href=current.setup
$('startup').href='../startup/?lang='+lang
function controls(id,values,key,title){
 $(id).setAttribute('aria-label',$(id).previousElementSibling.textContent)
 for(const value of values){
  const button=node('button',title(value))
  button.type='button'
  button.dataset[key]=String(value)
  button.addEventListener('click',()=>{
   current=select(lang,key==='delay'?value:current.delay,key==='run'?value:current.run)
   render(true)
  })
  $(id).append(button)
 }
}
controls('modes',delays,'delay',n=>n+' ms')
controls('runs',runs,'run',String)
function render(sync){
 const {timeline,delay,run,lag,initial}=current
 const link=language=>'?'+new URLSearchParams({lang:language,ms:delay,run})
 for(const a of document.querySelectorAll('nav a')){
  a.href=link(a.lang)
  if(a.lang===lang)a.setAttribute('aria-current','page')
 }
 if(sync)history.replaceState(null,'',link(lang))
 for(const b of document.querySelectorAll('button'))b.setAttribute('aria-pressed',String(b.dataset.delay===String(delay)||b.dataset.run===String(run)))
 $('resultText').textContent=initial?t.first:lag===null?t.absent:t.later+' '+lag+' ms'
 $('steps').replaceChildren(...timeline.map(e=>{
  const li=document.createElement('li')
  li.append(node('span',e.ms+' ms'),node('code',e.label))
  if(e.event){
   li.dataset.state=e.found?'found':'missing'
   li.append(node('strong',e.size+' '+t.size+' · '+(e.found?t.found:t.missing)))
  }else if(e.label==='HTTP 200')li.append(node('strong',t.sent))
  return li
 }))
 $('panel').hidden=false
}
render(false)
