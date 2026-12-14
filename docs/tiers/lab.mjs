import original from './prices.mjs'
import {rates,compare,usd,sql} from './cost.mjs'
const $=id=>document.getElementById(id)
const language=new URLSearchParams(location.search).get('lang')
const lang=['ja','zh'].includes(language)?language:'en'
const labels={
 ja:{
 lab:'リクエスト別の料金',heading:'1トークン移すと、いくら変わる？',intro:'入力の合計を変えずに、2回のリクエストへの配分を変えます。片方だけが長文料金の境界を超えるとどうなるでしょうか。',
 model:'料金表のモデル',move:'1回目から2回目に移す入力',response:'各リクエストの出力',refresh:'公開中の単価を確認',estimate:'概算料金',change:'差額',calc:'計算を確認する',
 formula:'各行の料金は（入力数 × 入力単価 ＋ 出力数 × 出力単価）÷ 1,000,000 です。単価は100万トークンあたりの米ドル。入力数によって出力単価も変わる場合があります。',
 call:'呼び出し',tokens:'入力数',inputRate:'入力単価',outputRate:'出力単価',replay:'SQLite で再現',download:'SQL を保存',see:'クエリを表示',
 limits:'独立した2回の呼び出しを想定し、新規入力のみで試算します。キャッシュ、再試行、ツール、税、割引、請求時の丸めは対象外です。実際の請求額や出力品質は分かりません。',
 by:'Kunavo 運営者が AI の支援を受けて制作しました。計算は端末内で行います。単価の確認時は公開 JSON だけを取得し、設定値は送信しません。API キーも推論も不要です。',
 source:'料金表',code:'ソースとテスト'
 },
 zh:{
 lab:'单次请求费用',heading:'挪动一个 token，成本会变多少？',intro:'两次请求的总输入不变。试试从第一条挪几个 token 给第二条，看看其中一条超过长上下文门槛后，费用会发生什么变化。',
 model:'价目表中的模型',move:'从第一条移到第二条的输入',response:'每次请求的输出',refresh:'核对公开报价',estimate:'费用估算',change:'差额',calc:'复核计算',
 formula:'每行按（输入量 × 输入单价 ＋ 输出量 × 输出单价）÷ 1,000,000 计算。单价均为每百万 token 的美元价格。输入量也可能影响输出单价。',
 call:'请求',tokens:'输入量',inputRate:'输入价',outputRate:'输出价',replay:'用 SQLite 复算',download:'保存 SQL',see:'查看查询',
 limits:'只模拟两次独立请求的全新输入。未计缓存、重试、工具、税费、折扣或账单取整。估算无法预测实际账单及模型效果。',
 by:'Kunavo 运营方借助 AI 制作。计算在浏览器本地完成。核对报价只读取公开 JSON，不发送模拟参数。无需密钥，也不会调用模型。',
 source:'查看价目表',code:'源码与测试'
 }}
const L=(en,ja,zh)=>({en,ja,zh})[lang]
const f=n=>n.toLocaleString('en-US')
document.documentElement.lang=lang
document.querySelector('nav [lang="'+lang+'"]').setAttribute('aria-current','page')
if (lang!=='en'){
 for(const el of document.querySelectorAll('[data-i]')) el.textContent=labels[lang][el.dataset.i]
 document.title=labels[lang].heading+' · Kunavo Examples'
}
$('price').href='https://kunavo.com/'+(lang==='en'?'':lang+'/')+'pricing?utm_source=github_pages&utm_medium=referral&utm_campaign=token_split_1215&utm_content='+lang
let feed=original, savedLink
const el=(tag,cl,text)=>{
 const e=document.createElement(tag)
 if(cl)e.className=cl
 if(text!==undefined)e.textContent=text
 return e
}
function render(){
 const t=rates(feed,$('model').value)
 const y=Number($('response').value),n=Number($('shift').value)
 const p=compare(t,n,y)
 $('qty').value=f(n)
 document.querySelectorAll('[data-n]').forEach(b=>b.classList.toggle('active',Number(b.dataset.n)===n))
 $('fixed').textContent=L('Total input','合計入力','总输入')+' '+f(p.a.input*2)+'  ·  '+L('Total output','合計出力','总输出')+' '+f(y*2)
 $('rule').textContent=t.above===null?L('Control model with one rate.','対照例は単価が一定です。','对照模型的单价不随长度变化。'):
   L('Long rates apply above '+f(t.above)+' input tokens per call.', '1回の入力が '+f(t.above)+' トークンを超えると長文料金になります。','单次输入超过 '+f(t.above)+' 个 token 时使用长上下文价格。')
 $('sheet').textContent=(feed===original?L('Snapshot','固定単価','快照')+' · 2026-12-15 (UTC+8)':L('Rates from the public JSON','取得した公開単価','已读取公开报价'))
 $('rows').replaceChildren()
 $('plots').replaceChildren()
 const limit=p.now>p.old?p.now:p.old
 for(const [key,title,rows,cost] of [
   ['A',L('Even split','均等に分割','平均分配'),[p.a,p.a],p.old],
   ['B',L('After moving','移動後','移动后'),[p.b,p.c],p.now]]){
   const box=el('div'), titleRow=el('div','pair')
   titleRow.append(el('span','',key+'  ·  '+title),el('strong','',usd(cost)))
   const track=el('div','track'), caption=el('div','caption')
   rows.forEach((v,i)=>{
     const bar=el('div','bar'+(v.long?' long':''))
     bar.style.width=(100*Number(v.cost)/Number(limit))+'%'
     track.append(bar)
     caption.append(el('span',v.long?'long':'',f(v.input)+' '+(v.long?L('long','長文','长上下文'):L('base','通常','标准'))))
     const tr=el('tr',v.long?'expensive':''), r=v.long?t.long:t.base
     for(const x of [key+(i+1),f(v.input),r.input/1e6,r.output/1e6,usd(v.cost)])tr.append(el('td','',x))
     $('rows').append(tr)
   })
   box.append(titleRow,track,caption)
   $('plots').append(box)
 }
 $('delta').textContent=(p.delta>0n?'+':'')+usd(p.delta)
 $('why').textContent=t.above===null?
 L('Both requests use the same rates. Moving input alone changes no cost.','どちらも同じ単価です。入力を移しても合計額は変わりません。','两条请求的单价相同，改变输入分配不会改变总费用。'):
 n===0?L('Exactly at the threshold, both calls still use base rates.','境界と同じ値では、どちらも通常料金です。','恰好等于门槛时，两条请求都按标准价格计费。'):
 L('The second call in B uses long rates for its entire input and output. The bars show cost by call.','B の2回目は入力と出力の全体に長文単価が適用されます。棒の長さは呼び出しごとの料金です。','B 的第二条请求整体按长上下文价格计费，包括输出。条形长度表示各次请求的费用。')
 const code=sql(t,n,y)
 $('sql').textContent=code
 if(savedLink)URL.revokeObjectURL(savedLink)
 savedLink=URL.createObjectURL(new Blob([code],{type:'text/plain'}))
 $('dl').href=savedLink
}
for(const id of ['shift','response','model'])$(id).addEventListener('input',render)
for(const b of document.querySelectorAll('[data-n]'))b.addEventListener('click',()=>{$('shift').value=b.dataset.n;render()})
$('refresh').addEventListener('click',async()=>{
 $('refresh').disabled=true
 $('sync').textContent=L('Reading the public feed…','読み込み中…','读取中…')
 try{
   const res=await fetch('https://kunavo.com/pricing.json',{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:AbortSignal.timeout(8000)})
   if(!res.ok)throw Error('feed')
   const next=await res.json()
   for(const m of original.models){
     const old=rates(original,m.id),r=rates(next,m.id)
     if(old.above!==r.above||r.base.input>r.long.input||r.base.output>r.long.output)throw Error('tier rules changed')
   }
   feed=next
   $('sync').textContent=L('Updated','取得済み','已更新')+' · '+new Date().toISOString().slice(0,16).replace('T',' ')+' UTC'
 }catch{
   feed=original
   $('sync').textContent=L('Could not verify current rates. Using the dated snapshot.','取得・検証できないため固定単価を使います。','无法核对最新报价，使用标注日期的快照。')
 }finally{$('refresh').disabled=false;render()}
})
render()
