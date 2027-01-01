import {options,selection,project,display,money,fromReview} from './model.mjs'
import {words} from './words.mjs'

const $=id=>document.getElementById(id)
const params=new URLSearchParams(location.search)
const review=fromReview(document.referrer)
const choose=(app,lang,id)=>selection(app,lang,id,review)
let state=choose(params.get('app'),params.get('lang'),params.get('model'))
const lang=state.locale,t=words[lang]
const format=n=>n.toLocaleString(lang)
const make=(tag,txt)=>{
 const node=document.createElement(tag)
 node.textContent=txt
 return node
}
function bill(){
 const valid=['user','reply'].every(id=>$(id).validity.valid)
 $('number').value=$('turns').value
 $('error').hidden=valid
 $('rows').replaceChildren()
 $('bars').replaceChildren()
 $('detail').hidden=!valid
 for(const id of ['total','nIn','past','nOut','separate'])$(id).textContent='—'
 if(!valid)return
 const result=project(state.rate.id,$('user').valueAsNumber,$('reply').valueAsNumber,$('turns').valueAsNumber,$('history').checked)
 $('total').textContent=money(result.units)
 $('nIn').textContent=format(result.input)
 $('past').textContent=format(result.past)
 $('nOut').textContent=format(result.output)
 $('separate').textContent=money(result.separate)
 for(const [i,obj] of result.rows.entries()){
  const tr=document.createElement('tr')
  for(const v of [i+1,format(obj.input),format(obj.output),money(obj.units)])tr.append(make('td',v))
  $('rows').append(tr)
  const meter=document.createElement('meter')
  meter.min=0
  meter.max=result.rows.at(-1).units
  meter.value=obj.units
  $('bars').append(meter)
 }
}
function render(next,change){
 state=next
 const {app,rate}=state
 const label=display[app]
 const address=locale=>'?'+new URLSearchParams({app,lang:locale,model:rate.id})
 for(const a of document.querySelectorAll('nav a')){
  a.href=address(a.lang)
  if(a.lang===lang)a.setAttribute('aria-current','page')
 }
 if(change)history.replaceState(null,'',address(lang))
 for(const b of document.querySelectorAll('[data-app]'))b.setAttribute('aria-pressed',String(b.dataset.app===app))
 $('model').replaceChildren(...options(app).map(r=>new Option(r.id,r.id)))
 $('model').value=rate.id
 $('topic').textContent=label+' · '+t.topic
 $('steps').replaceChildren(...t[app].map(line=>make('li',line)))
 $('base').textContent=state.base
 $('path').textContent=state.path
 $('slug').textContent=rate.id
 $('picked').textContent=rate.id
 $('copy').textContent=t.copy
 $('copyNote').textContent=''
 $('unit').textContent=t.unit+' · '+t.i+' $'+rate.input+' / '+t.o+' $'+rate.output
 $('caution').textContent=app==='deepchat'?t.deepWarn:t.ccWarn
 for(const id of ['docs','signup','billing','example','start','login'])$(id).href=state[id]
 $('upstream').href=state.source
 document.title=t.title+' · '+label+' · Kunavo'
 bill()
}
document.documentElement.lang=lang
for(const el of document.querySelectorAll('[data-t]'))el.textContent=t[el.dataset.t]
for(const b of document.querySelectorAll('[data-app]'))b.addEventListener('click',()=>render(choose(b.dataset.app,lang,state.rate.id),true))
$('model').addEventListener('change',()=>render(choose(state.app,lang,$('model').value),true))
for(const id of ['user','reply','turns','history'])$(id).addEventListener('input',bill)
$('reset').addEventListener('click',()=>{
 for(const id of ['user','reply','turns'])$(id).value=$(id).defaultValue
 $('history').checked=true
 render(choose(state.app,lang),true)
})
$('copy').addEventListener('click',async()=>{
 const value=state.rate.id
 try{
  await navigator.clipboard.writeText(value)
  if(state.rate.id===value)$('copyNote').textContent=t.copied
 }catch{
  if(state.rate.id!==value)return
  const range=document.createRange()
  range.selectNodeContents($('slug'))
  window.getSelection()?.removeAllRanges()
  window.getSelection()?.addRange(range)
  $('copyNote').textContent=t.manual
 }
})
render(state,false)
$('lab').hidden=false
