import {fileText,fileTrace} from './files.mjs';
import {models} from './traces.mjs';
import {outbound} from './session/estimate.mjs';
const $=id=>document.getElementById(id);
// Bundled Kunavo selectors in clean macOS arm64 profiles on 2026-12-18.
// Keep the snapshot independent of future additions to the route picker.
const v1Catalog=new Set([
 'claude-fable-5','claude-fable-5-1','claude-haiku-4-5','claude-opus-4-6',
 'claude-opus-4-7','claude-opus-4-8','claude-opus-5','claude-opus-5-5',
 'claude-sonnet-4-6','claude-sonnet-5','gpt-5-5','gpt-5-6-sol',
 'gpt-5-6-terra','gpt-6-astra','gpt-6-luna','gpt-6-sol'
]);
const v2Catalog=new Set([...v1Catalog,
 'claude-fable-5-2','claude-haiku-5-5','claude-sonnet-5-5','gpt-6-1-sol',
 'gpt-6-1-terra','gpt-6-2-astra','gpt-6-2-sol'
]);
const catalogText={
 en:{listed:'Listed',missing:'Not listed'},
 zh:{
  versions:'模型不见了？先查版本',checkVersion:'查看命令行版本',lookFor:'在内置列表中查找',
  countV1:'16 个 Kunavo 模型',countV2:'23 个 Kunavo 模型',listed:'已列出',missing:'未列出',
  providerKeys:'在自定义网关的最小配置测试中，v1.19.6 识别了 provider，忽略了 providers。v2.6.3 两种写法都能识别。',
  mixedList:'v2.6.3 开启自动发现时，只添加对话模型 ID 仍会列出图片模型。可将图片模型标为 image 或禁用它，也可关闭自动发现，只列出对话模型。',
  catalogScope:'2026 年 12 月 18 日仅在 macOS arm64 离线测试。列表中出现模型不代表账号有调用权限。'
 },
 ja:{
  versions:'モデルが見つからないときは、まずバージョンを確認',checkVersion:'CLI のバージョンを確認',lookFor:'組み込み一覧で探す ID',
  countV1:'Kunavo 16 件',countV2:'Kunavo 23 件',listed:'掲載あり',missing:'掲載なし',
  providerKeys:'カスタムゲートウェイの最小構成では、v1.19.6 は provider を読み込み、providers を無視しました。v2.6.3 はどちらの形式も読み込みました。',
  mixedList:'v2.6.3 で自動検出が有効な場合、チャット用 ID だけを追加しても画像モデルが残りました。画像モデルを image に分類するか無効にします。自動検出を切ってチャット用 ID だけを指定する方法もあります。',
  catalogScope:'2026 年 12 月 18 日に macOS arm64 でのみオフライン検証しました。一覧に表示されても、アカウントの利用権限は別途確認が必要です。'
 }
};
const translations={
 'pt-BR':{
  versions:"O modelo sumiu? Confira a versão",
  checkVersion:"Versão da CLI",
  lookFor:"ID para buscar na lista local",
  countV1:"16 modelos da Kunavo",
  countV2:"23 modelos da Kunavo",
  listed:"Na lista",
  missing:"Fora da lista",
  providerKeys:"No teste com um gateway personalizado, a v1.19.6 leu provider e ignorou providers. A v2.6.3 aceitou os dois formatos.",
  mixedList:"Com a descoberta automática ligada na v2.6.3, adicionar um modelo de chat não removeu o modelo de imagem. Marque esse modelo como image, desative-o ou desligue a descoberta e liste só os modelos de chat.",
  catalogScope:"Listas verificadas localmente em 18/12/2026 no macOS arm64. A presença na lista não garante acesso com a sua conta.",
  pricing:"Preço e limites do modelo",
  title:"Qual API o OpenCode usa?",
  intro:"Escolha um modelo para comparar a rota padrão com a de um alias local. Você pode consultar os resultados sem chave e sem enviar nada ao modelo.",
  pick:"Modelo",
  evidence:"40 requisições locais",
  default:"Modelo integrado",
  selector:"Nome no OpenCode",
  header:"Cabeçalho de autenticação",
  alias:"Alias local",
  noAlias:"Para este modelo, testamos somente a rota padrão de Chat Completions. Você pode criar um alias para outro modelo sem alterar este.",
  config:"Adicionar um alias para este modelo",
  copy:"Copiar JSON",
  how:"Mescle o trecho com sua configuração. Mantenha os outros provedores e modelos.",
  share:"Link desta comparação",
  replay:"Reproduzir no macOS",
  method:"Como conferimos as rotas",
  limits:"Em 18, 19, 21 e 22 de dezembro de 2026, testamos o OpenCode 2.6.0, 2.6.1, 2.6.3, 2.6.4, 2.6.6 e 2.6.7 no macOS arm64. Cada versão enviou 23 requisições de Chat Completions, 13 de Messages e 4 de Responses a um servidor local. Usamos respostas simuladas. O teste não verifica acesso nem cobrança.",
  raw:"Registros e método de teste",
  footer:"Mantido pela equipe da Kunavo com auxílio do Codex. Projeto independente do OpenCode.",
  body:"ID no corpo da requisição",
  copied:"Configuração copiada.",
  manual:"Texto selecionado. Copie a configuração manualmente.",
 },
 zh:{pricing:'模型价格与上下文上限',title:'OpenCode 会调用哪个接口？',intro:'选一个模型，比较内置配置和本地别名发出的请求。这里展示离线实测记录，无需密钥，也不会调用模型。',pick:'选择模型',evidence:'40 条本机请求记录',default:'内置模型',selector:'OpenCode 中的名称',header:'认证请求头',alias:'本地别名',noAlias:'这个模型测试了内置的 Chat Completions 路径。如果要更改其他模型的路径，单独给它们添加别名即可。',config:'为这个模型添加别名',copy:'复制 JSON',how:'把这一项合并到配置里，保留已有的服务商和模型。',share:'当前对照链接',replay:'在 macOS 复测',method:'如何验证请求路径',limits:'2026 年 12 月 18、19、21 和 22 日，我们在 macOS arm64 上测试了 OpenCode v2.6.0、v2.6.1、v2.6.3、v2.6.4、v2.6.6 和 v2.6.7。每个版本都向本机测试服务发送了 23 条 Chat Completions、13 条 Messages 和 4 条 Responses 请求。回复均为模拟数据，未验证实时权限或计费。',raw:'请求记录与测试说明',footer:'由 Kunavo 运营方维护，Codex 协助制作。与 OpenCode 项目无隶属关系。',body:'请求体中的模型 ID',copied:'已复制配置片段。',manual:'已选中配置，请手动复制。',guide:'接口文档'},
 ja:{pricing:'モデルの料金と上限',title:'OpenCode はどの API を呼び出す？',intro:'組み込みモデルとローカルの別名で送信先を比較します。表示するのはローカルで記録したリクエストです。API キーや外部通信は不要です。',pick:'モデル',evidence:'ローカル検証 40 件',default:'組み込みモデル',selector:'OpenCode での指定',header:'認証ヘッダー',alias:'ローカルの別名',noAlias:'このモデルでは組み込みの Chat Completions を検証しました。他のモデルの送信先を変更する場合は、そのモデルに別名を追加してください。',config:'このモデルに別名を追加',copy:'JSON をコピー',how:'既存のプロバイダーとモデルの設定を残し、この項目を追加します。',share:'この結果へのリンク',replay:'macOS で再現',method:'検証方法',limits:'2026 年 12 月 18 日、19 日、21 日、22 日に macOS arm64 で OpenCode v2.6.0、v2.6.1、v2.6.3、v2.6.4、v2.6.6、v2.6.7 をテストしました。各バージョンからローカルサーバーに Chat Completions 23 件、Messages 13 件、Responses 4 件のリクエストを送りました。応答はテスト用で、利用権限や料金は検証していません。',raw:'リクエスト記録とテスト内容',footer:'Kunavo 運営者が Codex を利用して作成しました。OpenCode の公式ツールではありません。',body:'リクエストのモデル ID',copied:'設定をコピーしました。',manual:'選択した設定を手動でコピーしてください。',guide:'のガイド'},
 en:{body:'Request model ID',copied:'Configuration copied.',manual:'Text selected. Copy it manually.',guide:' guide'}
};
const params=new URLSearchParams(location.search);
const lang=['zh','ja','pt-BR'].includes(params.get('lang'))?params.get('lang'):'en';
const t={...translations[lang],...catalogText[lang],...fileText[lang]};
document.documentElement.lang=lang;
const discoveryLink=document.getElementById('discoveryGuide');
if(discoveryLink){
 const label={zh:'为什么返回 404 后列表里仍有模型？',ja:'404 が返ってもモデルが一覧に残る理由（英語）','pt-BR':'Por que um modelo ainda aparece após o erro 404?'};
 if(label[lang])discoveryLink.textContent=label[lang];
 if(lang==='zh'||lang==='pt-BR')discoveryLink.href='discovery/?lang='+lang;
}
for(const e of document.querySelectorAll('[data-k]')) if(t[e.dataset.k])e.textContent=t[e.dataset.k];
for(const m of models)$('models').add(new Option(m.name,m.id));
function permalink(id,l=lang) {
 return '?'+new URLSearchParams({model:id,lang:l})+($('files').open?'#files':'');
}
function show(){
 const selected=new URLSearchParams(location.search).get('model');
 const m=models.find(x=>x.id===selected) || models.find(x=>x.id==='claude-sonnet-4-6');
 $('models').value=m.id;
 $('versionModel').textContent='kunavo/'+m.id;
 $('fileModel').textContent='kunavo/'+m.id;
 const recorded=fileTrace(m.id);
 ['f264','f266','fNew'].forEach((key,i)=>{
  $(key).textContent=t[recorded[i]];
  $(key).className=recorded[i];
 });
 if(lang==='zh')$('fileGuide').href='https://github.com/cooldk/kunavo-examples/blob/main/opencode-protocols/attachments.zh-CN.md';

 for(const [id,catalog] of [['resultV1',v1Catalog],['resultV2',v2Catalog]]){
  const listed=catalog.has(m.id);
  $(id).textContent=listed?t.listed:t.missing;
  $(id).className=listed?'listed':'missing';
 }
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
 const messages=m.alias?.[1]==='/v1/messages';
 const protocol=messages?'Messages':'Responses';
 const adapter=messages?'@opencode/ai/providers/anthropic-compatible':'@opencode/ai/providers/openai-compatible/responses';
 const config={modelID:m.id,name:m.id+' ('+protocol+')',package:adapter};
 $('json').textContent=m.alias ? JSON.stringify({providers:{kunavo:{models:{[m.alias[0]]:config}}}},null,2):'';
 const brazil=lang==='pt-BR';
 const site='https://kunavo.com/'+(lang==='en'?'':lang+'/');
 $('pricing').href=site+'models/'+encodeURIComponent(m.id)+'?'+new URLSearchParams({
  utm_source:'github_pages',utm_medium:'referral',utm_campaign:$('files').open?'opencode_files_ui_2310':brazil?'opencode_br_1416':'opencode_model_0925',utm_content:lang+'_'+m.id
 });
 const base=site+'docs/';
 const guideUrl=new URL(messages?'messages':'chat',base);
 guideUrl.search=new URLSearchParams({utm_source:'github_pages',utm_medium:'referral',
  utm_campaign:brazil?'opencode_br_1416':'opencode_paths_1845',utm_content:brazil?'guide_'+guideUrl.pathname.split('/').pop():lang});
 $('guide').href=guideUrl.href;
 const guideName=messages?'Messages':'Chat Completions';
 const builtInGuide={en:'Built-in route',zh:'内置路径',ja:'標準ルート','pt-BR':'Rota padrão'};
 const label=brazil?'Guia de '+guideName:guideName+(lang==='zh'?' ':'')+t.guide;
 $('guide').textContent=m.alias&&!messages?builtInGuide[lang]+' · '+label:label;
 const actions={
  en:['Estimate the cost of chat history','OpenCode setup guide'],
  zh:['估算多轮对话的历史费用','OpenCode 接入指南'],
  ja:['履歴を含む費用の試算','OpenCode 設定ガイド'],
  'pt-BR':['Estimar o custo do histórico','Guia de configuração do OpenCode']
 };
 $('sessionCost').textContent=actions[lang][0];
 $('cacheCost').textContent={en:'Check cache read pricing',zh:'核对缓存读取的费用',ja:'キャッシュの読み取り料金を確認','pt-BR':'Conferir custos de cache'}[lang];
 $('cacheCost').href='./cache/?'+new URLSearchParams({model:m.id,lang});
 $('setupLink').textContent=actions[lang][1];
 $('sessionCost').href='./session/?'+new URLSearchParams({model:m.id,lang});
 $('setupLink').href=outbound(lang,m.id,'setup');
 $('titleCheck').textContent={
  en:'Why a failed run can still request a title in 2.6.7',
  zh:'为什么 2.6.7 运行失败仍可能请求标题',
  ja:'2.6.7 でエラー時もタイトル生成を要求する条件',
  'pt-BR':'Por que a versão 2.6.7 pode pedir um título mesmo após uma falha'
 }[lang];
 $('view').hidden=false;
}
$('models').addEventListener('change',()=>{history.pushState(null,'',permalink($('models').value));show()});
function restore(){
 const opened=location.hash==='#files';
 $('files').open=opened;
 show();
 if(opened)$('files').scrollIntoView();
}
$('files').addEventListener('toggle',()=>{
 if($('files').open===(location.hash==='#files'))return;
 history.replaceState(null,'',permalink($('models').value));
 show();
});
window.addEventListener('popstate',restore);
window.addEventListener('hashchange',restore);
$('copy').addEventListener('click',async()=>{
 if($('example').hidden)return;
 try{await navigator.clipboard.writeText($('json').textContent);$('status').textContent=t.copied}
 catch{const range=document.createRange();range.selectNodeContents($('json'));const sel=window.getSelection();sel.removeAllRanges();sel.addRange(range);$('status').textContent=t.manual}
});
restore();
