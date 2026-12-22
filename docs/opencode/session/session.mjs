import {models} from '../traces.mjs';
import {compare, usd, outbound} from './estimate.mjs';
import {rates} from './rates.mjs';
import {copy} from './words.mjs';

const $=id=>document.getElementById(id);
const params=new URL(location.href).searchParams;
const lang=Object.hasOwn(copy,params.get('lang')) ? params.get('lang') : 'en';
const t=copy[lang];
document.documentElement.lang=lang;
document.title=t.title+' · OpenCode | Kunavo';
for (const el of document.querySelectorAll('[data-i]')) el.textContent=t[el.dataset.i];
for (const m of models) $('model').add(new Option(m.name,m.id));
const fallback='claude-haiku-5-5';
$('model').value=models.find(m=>m.id===params.get('model'))?.id||fallback;
const fields=['shared','prompt','reply','turns'];
const num=n=>n.toLocaleString(lang);
const small=window.matchMedia('(max-width: 580px)');
function draw(result,card){
 const svg=$('bars');
 svg.replaceChildren();
 const w=small.matches?355:820,H=161,base=171,pad=small.matches?6:12;
 svg.setAttribute('viewBox','0 0 '+w+' 205');
 const step=(w-pad*2)/result.rows.length;
 const span=Math.min(step*.66,96);
 const max=result.rows.at(-1).input;
 const height=n=>n*H/max;
 const el=(tag,attrs,text)=>{
  const target=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for (const [k,v] of Object.entries(attrs))target.setAttribute(k,v);
  if(text!==undefined)target.textContent=text;
  svg.append(target);
  return target;
 };
 for(let i=0;i<=4;i++)el('path',{d:'M'+pad+' '+(base-i*H/4)+' H'+(w-pad),stroke:'#deebe8'});
 const every=Math.ceil(result.rows.length/(small.matches?7:15));
 for(const r of result.rows){
  const cx=pad+(r.turn-.5)*step;
  const x=cx-span/2;
  const common=height(r.input-r.history);
  el('rect',{x,y:base-common,width:span,height:common,fill:'#245566'});
  if(r.history)el('rect',{x,y:base-height(r.input),width:span,height:height(r.history),fill:'#20ac8e'});
  if(r.turn===result.rows.length||((r.turn-1)%every===0 && (result.rows.length-r.turn>=every)))
   el('text',{x:cx,y:194,'text-anchor':'middle'},r.turn);
 }
 if (result.firstLong){
  const y=base-height(card.above);
  el('path',{d:'M'+pad+' '+y+' H'+(w-pad),stroke:'#b45513','stroke-dasharray':'5 3','stroke-width':2});
 }
 const first=result.rows[0];
 svg.setAttribute('aria-label',t.chart+' · '+num(first.input)+' → '+num(max));
 $('scale').textContent=num(first.input)+' → '+num(max);
}
function update(){
 const id=$('model').value,card=rates[id];
 $('back').href='../?'+new URLSearchParams({model:id,lang});
 for(const a of document.querySelectorAll('nav a')){
   a.href='./?'+new URLSearchParams({model:id,lang:a.lang});
   if(a.lang===lang)a.setAttribute('aria-current','page');
 }
 $('setup').href=outbound(lang,id,'guide');
 $('pricing').href=outbound(lang,id,'price');
 const vals=Object.fromEntries(fields.map(k=>[k,$(k).valueAsNumber]));
 let result;
 try {result=compare(card,vals)}
 catch(e) {
   if(!(e instanceof RangeError)||!['value','output','context'].includes(e.message))throw e;
   $('results').hidden=true;
   $('notice').hidden=false;
   $('notice').textContent=e.message==='context' ? t.context(e.turn,num(card.context)) :
     e.message==='output'? t.output(num(card.output)) : t.value;
   return;
 }
 $('notice').hidden=true;
 $('results').hidden=false;
 $('one').textContent=usd(result.continuous);
 $('many').textContent=usd(result.separate);
 $('extra').textContent=usd(result.continuous-result.separate);
 $('insight').textContent=(result.firstLong?t.start(result.firstLong):t.basic)+' '+(card.above?t.threshold(num(card.above)):t.flat);
 $('rows').replaceChildren();
 for(const r of result.rows){
   const tr=document.createElement('tr');
   if(r.high)tr.className='high';
   for(const text of [r.turn,num(r.input),num(r.history),r.high?t.high:t.low,usd(r.cost)]){
     const td=document.createElement('td');td.textContent=text;tr.append(td);
   }
   $('rows').append(tr);
 }
 const prices=pair=>pair.map(n=>'$'+n).join(' / ');
 $('math').textContent=t.details(prices(card.base),card.high?prices(card.high):'',usd(result.fresh));
 draw(result,card);
}
$('inputs').addEventListener('input',update);
$('model').addEventListener('change',()=>{
 history.replaceState(null,'','?'+new URLSearchParams({model:$('model').value,lang}));
 update();
});
$('reset').addEventListener('click',()=>{
 for(const k of fields)$(k).value=$(k).defaultValue;
 $('model').value=fallback;
 history.replaceState(null,'','?'+new URLSearchParams({lang}));
 update();
});
small.addEventListener('change',update);
update();
