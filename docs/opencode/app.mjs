import {models} from './traces.mjs';
const $=id=>document.getElementById(id);
const translations={
 zh:{title:'OpenCode 会调用哪个接口？',intro:'选一个模型，比较内置配置和本地别名发出的请求。这里展示离线实测记录，无需密钥，也不会调用模型。',pick:'选择模型',evidence:'36 条本机请求记录',default:'内置模型',selector:'OpenCode 中的名称',header:'认证请求头',alias:'本地别名',noAlias:'实测目录只为这个模型列出 Chat Completions。请保留内置选项。对整个服务商切换协议，可能会把 GPT 请求发到错误的接口。',config:'为这个模型添加别名',copy:'复制 JSON',how:'把这一项合并到配置里，保留已有的服务商和模型。',share:'当前对照链接',replay:'在 macOS 复测',method:'如何验证请求路径',limits:'2026 年 12 月 17 日，我们在 macOS arm64 上运行 OpenCode v2.6.0 和 v2.6.1，将基地址指向本机测试服务，每版捕获 23 条内置模型请求和 13 条别名请求。回复均为模拟数据，未验证实时权限或计费。',raw:'请求记录与测试说明',footer:'由 Kunavo 运营方维护，Codex 协助制作。与 OpenCode 项目无隶属关系。',body:'请求体中的模型 ID',copied:'已复制配置片段。',manual:'已选中配置，请手动复制。',guide:'接口文档'},
 ja:{title:'OpenCode はどの API を呼び出す？',intro:'組み込みモデルとローカルの別名で送信先を比較します。表示するのはローカルで記録したリクエストです。API キーや外部通信は不要です。',pick:'モデル',evidence:'ローカル検証 36 件',default:'組み込みモデル',selector:'OpenCode での指定',header:'認証ヘッダー',alias:'ローカルの別名',noAlias:'検証したカタログで、このモデルにあるのは Chat Completions のみです。組み込みの指定を使ってください。プロバイダー全体のアダプターを変えると GPT の送信先も変わることがあります。',config:'このモデルに別名を追加',copy:'JSON をコピー',how:'既存のプロバイダーとモデルの設定を残し、この項目を追加します。',share:'この結果へのリンク',replay:'macOS で再現',method:'検証方法',limits:'2026 年 12 月 17 日に macOS arm64 で OpenCode v2.6.0 と v2.6.1 を実行し、ベース URL をローカルサーバーに変更しました。各版で組み込み 23 件と別名 13 件を記録しました。応答はテスト用で、利用権限や料金は検証していません。',raw:'リクエスト記録とテスト内容',footer:'Kunavo 運営者が Codex を利用して作成しました。OpenCode の公式ツールではありません。',body:'リクエストのモデル ID',copied:'設定をコピーしました。',manual:'選択した設定を手動でコピーしてください。',guide:'のガイド'},
 en:{body:'Request model ID',copied:'Configuration copied.',manual:'Text selected. Copy it manually.',guide:' guide'}
};
const params=new URLSearchParams(location.search);
const lang=['zh','ja'].includes(params.get('lang'))?params.get('lang'):'en';
const t=translations[lang];
document.documentElement.lang=lang;
for(const e of document.querySelectorAll('[data-k]')) if(t[e.dataset.k])e.textContent=t[e.dataset.k];
for(const m of models)$('models').add(new Option(m.name,m.id));
function permalink(id,l=lang) {
 return '?'+new URLSearchParams({model:id,lang:l});
}
function show(){
 const selected=new URLSearchParams(location.search).get('model');
 const m=models.find(x=>x.id===selected) || models.find(x=>x.id==='claude-sonnet-4-6');
 $('models').value=m.id;
 $('actual').textContent=t.body+' · '+m.id;
 document.title=m.name+' · '+$('title').textContent+' | Kunavo Examples';
 for(const el of document.querySelectorAll('nav a')){
  el.setAttribute('href',permalink(m.id,el.lang));
  if(el.lang===lang)el.setAttribute('aria-current','page');
 }
 $('share').href=permalink(m.id);
 $('status').textContent='';
 $('noAlias').hidden=!!m.alias;
 $('aliasValues').hidden=$('example').hidden=!m.alias;
 for(const mode of ['default','alias']){
  const record=m[mode];
  $(mode+'Name').textContent=record?'kunavo/'+record[0]:'';
  $(mode+'Path').textContent=record?.[1]||'';
  $(mode+'Auth').textContent=record?.[2]||'';
 }
 $('json').textContent=m.alias ? JSON.stringify({providers:{kunavo:{models:{[m.alias[0]]:{modelID:m.id,name:m.id+' (Messages)',package:'@opencode/ai/providers/anthropic-compatible'}}}}},null,2):'';
 const base='https://kunavo.com/'+(lang==='en'?'':lang+'/')+'docs/';
 $('guide').href=base+(m.alias?'messages':'chat')+'?utm_source=github_pages&utm_medium=referral&utm_campaign=opencode_paths_1845&utm_content='+lang;
 $('guide').textContent=(m.alias?'Messages':'Chat Completions')+(lang==='zh'?' ':'')+t.guide;
 $('view').hidden=false;
}
$('models').addEventListener('change',()=>{history.pushState(null,'',permalink($('models').value));show()});
window.addEventListener('popstate',show);
$('copy').addEventListener('click',async()=>{
 if($('example').hidden)return;
 try{await navigator.clipboard.writeText($('json').textContent);$('status').textContent=t.copied}
 catch{const range=document.createRange();range.selectNodeContents($('json'));const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);$('status').textContent=t.manual}
});
show();
