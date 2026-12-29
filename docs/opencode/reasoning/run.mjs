import {simulate} from './numbers.mjs'
import {labels} from './words.mjs'
const query=new URLSearchParams(location.search)
const choice=query.get('lang')
const lang=Object.hasOwn(labels,choice)?choice:'en',txt=labels[lang]
const $=id=>document.getElementById(id)
const n=v=>new Intl.NumberFormat(lang).format(v)
const modes=Array.from(document.querySelectorAll('#modes button'))
document.documentElement.lang=lang
document.title=txt[0]+' · Tokscale 4.29.0'
for(const a of document.querySelectorAll('[data-i]'))a.textContent=txt[Number(a.dataset.i)]
const rates=new URL((lang==='en'?'':'/'+lang)+'/models/gpt-6-2-sol','https://kunavo.com/')
rates.search=new URLSearchParams({utm_source:'github_pages',utm_medium:'referral',utm_campaign:'oc_reasoning_0030',utm_content:lang})
$('rates').href=rates.href
$('slider').setAttribute('aria-label',txt[3])
const r=query.get('r')
if(r!==null&&/^\d{1,4}$/.test(r)&&Number(r)<=2000&&Number(r)%2===0)$('slider').value=r
let input=query.get('i')==='272000'?272000:272001
function render(save){
 const row=simulate(input,Number($('slider').value))
 $('output').textContent=n(row.visible);$('reason').textContent=n(row.reasoning)
 $('one').textContent=row.one;$('two').textContent=row.two
 $('one').parentElement.dataset.high=String(row.high)
 $('one-count').textContent=n(input)+' '+txt[16]+' · '+n(2000)+' '+txt[17]
 $('two-count').textContent=row.parts.map(n).join(' + ')+' '+txt[16]+' · '+n(2000)+' '+txt[17]
 for(const btn of modes)btn.setAttribute('aria-pressed',String(Number(btn.value)===input))
 const url=l=>'?'+new URLSearchParams({lang:l,r:row.reasoning,i:input})
 for(const a of document.querySelectorAll('nav a')){a.href=url(a.lang);if(a.lang===lang)a.setAttribute('aria-current','page')}
 if(save&&location.protocol.startsWith('http'))history.replaceState(null,'',url(lang))
}
for(const b of modes)b.addEventListener('click',()=>{input=Number(b.value);render(true)})
$('slider').addEventListener('input',()=>render(false))
$('slider').addEventListener('change',()=>render(true))
$('reset').addEventListener('click',()=>{input=272001;$('slider').value='600';render(true)})
render(false);$('control').hidden=false
