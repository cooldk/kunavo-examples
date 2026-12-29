import {observed} from './observed.mjs'
import {state,scenarios} from './model.mjs'
import {copy} from './text.mjs'
const $=id=>document.getElementById(id)
const make=(tag,text)=>{const n=document.createElement(tag);if(text!==undefined)n.textContent=text;return n}
const params=new URLSearchParams(location.search)
const st=state(params.get('lang'),params.get('case'))
const t=copy[st.language]
document.documentElement.lang=st.language
document.title=t.title+' · OpenCode 2.7.0'
for(const n of document.querySelectorAll('[data-t]'))n.textContent=t[n.dataset.t]
$('setup').href=st.setup
$('more').href='../discovery/?lang='+st.language
$('modes').setAttribute('aria-label',t.choose)
function card(row,i){
 const article=make('article'),title=make('h3','v'+observed.versions[i]),status=make('code','exit '+row.exit)
 status.dataset.fail=String(row.exit!==0);title.append(status)
 const list=make('dl')
 for(const [k,v] of [[t.get,row.gets.join('\n')||t.none],[t.ids,row.ids.join('\n')||t.none],[t.err,row.exit?t.timeout:t.none]]){
   const block=make('div');block.append(make('dt',k),make('dd',v));list.append(block)
 }
 article.append(title,list);return article
}
function select(key,update){
 const choice=state(st.language,key),pos=scenarios.indexOf(key)
 $('scenario').textContent=t.cases[pos][1];$('advice').textContent=t.cases[pos][2]
 $('pair').replaceChildren(...choice.rows.map(card))
 for(const button of $('modes').children)button.setAttribute('aria-pressed',String(button.dataset.case===key))
 const link=lang=>'?'+new URLSearchParams({lang,case:key})
 for(const a of document.querySelectorAll('nav a')){
  a.href=link(a.lang)
  if(a.lang===st.language)a.setAttribute('aria-current','page')
 }
 if(update&&['https:','http:'].includes(location.protocol))history.replaceState(null,'',link(st.language))
}
scenarios.forEach((key,i)=>{
 const b=make('button',t.cases[i][0]);b.type='button';b.dataset.case=key;b.addEventListener('click',()=>select(key,true));$('modes').append(b)
})
select(st.key,false);$('exam').hidden=false
