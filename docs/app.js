'use strict';
// The paths and status codes come from pinned SDK fixtures. No live requests.
const entries = [
  ['Duplicate /v1', 'The client added a second /v1', 'The Anthropic Python SDK adds /v1/messages to the base. Remove the version from this base URL, then compare the paths.', '重复的 /v1', '路径中出现了两次 /v1', 'Anthropic Python SDK 会在基础地址后加上 /v1/messages。把基础地址末尾的 /v1 去掉，对比最终路径。'],
  ['Missing /v1', 'The base URL needs a version', 'The OpenAI Python SDK adds /chat/completions. For this gateway, put /v1 at the end of the base URL.', '缺少 /v1', '基础地址需要保留版本号', 'OpenAI Python SDK 只追加 /chat/completions。这个网关的地址应当以 /v1 结尾。'],
  ['Short model alias', 'The short name went over the wire', 'The client sent sonnet literally. This fixture expects a full ID. In a live catalog, check all pages and any alias rules before drawing a conclusion.', '模型简称', '客户端原样发送了 sonnet', '这里的模拟目录只接受完整 ID。实际排查时请先核对所有目录分页和别名规则，再决定是否更换型号。'],
  ['Wrong endpoint', 'Listed does not mean compatible', 'The ID appears in the catalog, but the fixture has no chat route for it. Check which endpoints the model supports and whether your key is allowed to use them.', '端点不兼容', '目录里有这个 ID，它却不能用来聊天', '模拟目录中存在该型号，但它不支持聊天。请核对模型支持的端点和当前密钥的访问范围。'],
  ['Messages control', 'One version segment, one full ID', 'The base ends at the host. Anthropic adds /v1/messages. This mock accepts the ID and returns a Messages response.', 'Messages 对照', '路径只有一个版本号，ID 完整', '基础地址只含主机名。Anthropic 会添加 /v1/messages，模拟服务接受该 ID 并返回 Messages 响应。'],
  ['Chat control', 'The base includes the version', 'The OpenAI client appends /chat/completions. The full path matches the mock chat route and the model ID is accepted.', 'Chat 对照', '基础地址已经包含版本号', 'OpenAI 客户端追加 /chat/completions。最终路径与模拟服务的聊天端点一致，且模型 ID 可用。']
];
const el=id=>document.getElementById(id);
const defaults={series:'PYTHON SDKs  /  OFFLINE EXAMPLE',subtitle:el('subtitle').textContent,choose:'Choose a case',baseLabel:'Base URL',modelLabel:'Model ID',catalogLabel:'ID on first catalog page',noteLabel:'How this works',note:el('note').textContent,guide:'Check your own request',by:el('by').textContent,method:el('method').textContent,repo:el('repo').textContent};
for(const id of ['g1','g2','g3','d1','d2','d3','openapi','diag','fields']) defaults[id]=el(id).textContent;
const zh={series:'PYTHON SDK  /  离线示例',subtitle:'对照六次请求，先看错误路径，再查模型和端点。无需输入密钥，页面不会调用模型。',choose:'选择请求',baseLabel:'基础地址',modelLabel:'模型 ID',catalogLabel:'目录首页是否包含此 ID',noteLabel:'实验方法',note:'路径和请求内容由真实的 Python SDK 生成，目录、状态码和示例响应由本地模拟服务提供。成功对照无法证明线上模型的可用性。',guide:'检查自己的请求',g1:'检查路径',d1:'数一数路径中的 /v1。对于这个示例网关，Anthropic 自动补版本号，OpenAI 要求在基础地址中写明版本。',openapi:'下载四个 OpenAPI 示例 ↓',g2:'查找模型',d2:'第一张目录中找不到某个 ID 时，继续查看后续分页，并检查别名和权限。',diag:'根据错误响应排查 ↗',g3:'核对协议',d3:'目录中的型号可能要求另一种端点。重试前对比消息结构和支持的参数。',fields:'比较请求字段 ↗',by:'Kunavo 运营团队维护，AI 辅助编写。本页不收集凭据。',method:'用 Python 复现实验 ↗',repo:'源代码 ↗'};
const enTitle=el('title').innerHTML;
const state=()=>{
 const p=new URLSearchParams(location.hash.slice(1));
 const n=Number(p.get('case'))-1;
 return {cn:p.get('lang')==='zh',index:Number.isInteger(n)&&n>=0&&n<traces.length?n:0};
};
const label=n=>String(n+1).padStart(2,'0');
let {cn,index}=state(),lastFailure=0;
const names={anthropic:'Anthropic',openai:'OpenAI'};
function updateAddress(){
 const hash='case='+(index+1)+(cn?'&lang=zh':'');
 if(location.hash!=='#'+hash) location.hash=hash;
}
function pick(i){
 if(i<4)lastFailure=i;
 index=i;updateAddress();render();
}
function pathText(id,text){
 const node=el(id);
 node.replaceChildren();
 if(text.startsWith('/v1/v1/')){
  const mark=document.createElement('mark');
  mark.textContent='/v1';node.append('/v1',mark,text.slice(6));
 }else node.textContent=text;
}
function render(){
 const r=traces[index],client=names[r.client],t=entries[index],pos=cn?3:0;
 document.documentElement.lang=cn?'zh-Hans':'en';
 el('title').innerHTML=cn?'Sonnet 为什么会返回 <span>404？</span>':enTitle;
 el('lang').lang=cn?'en':'zh-Hans';el('lang').textContent=cn?'English':'中文';
 for(const [key,value] of Object.entries(cn?zh:defaults))el(key).textContent=value;
 for(const id of ['diag','fields']){
  const u=new URL(el(id).href);
  u.pathname=(cn?'/zh':'')+u.pathname.replace(/^\/zh\//,'/');
  el(id).href=u.href;
 }
 for(const [i,b] of [...el('cases').children].entries()){
  b.setAttribute('aria-pressed',String(i===index));
  b.querySelector('b').textContent=entries[i][pos];
 }
 const language=cn?'zh':'en';
 el('chatClient').href='./first-chat/?app=deepchat&lang='+language;
 el('routerClient').href='./first-chat/?app=cc-router&lang='+language;
 el('clientsTitle').textContent=cn?'正在配置桌面客户端？':'Setting up a desktop client?';
 el('clientInfo').textContent=cn?'同一个 Claude 型号，在这两种配置中使用的基础地址不同。无需密钥，就能核对路径和估算首次调用费用。':'The same Claude model uses different base URLs in these two setups. Check the path and estimate the first request without a key.';
 el('chatLabel').textContent=cn?'核对聊天补全接口 →':'Chat Completions setup →';
 el('routerLabel').textContent=cn?'核对消息接口插件 →':'Messages plugin setup →';
 el('caseNum').textContent=label(index)+' / 06';
 el('sdk').textContent=client+' '+(client==='Anthropic'?'2.20.0':'3.68.0');
 el('base').textContent=r.base_url;el('model').textContent=r.sent_model;
 for(const method of ['get','post']){
  pathText(method+'Path',r[method+'_path']);
  const status=el(method+'Status');
  status.textContent=r[method+'_status'];status.classList.toggle('ok',r[method+'_status']===200);
 }
 el('catalog').textContent=r.in_first_page===null?(cn?'未取得目录':'Unknown'):r.in_first_page?(cn?'是':'Yes'):(cn?'否':'No');
 el('why').textContent=t[pos+1];el('explain').textContent=t[pos+2];
 el('compare').textContent=index>=4?(cn?'返回错误示例 ←':'Back to error ←'):(cn?'对照成功请求 →':'See working control →');
 el('copy').textContent=cn?'复制请求记录':'Copy trace';
 el('copy').disabled=false;
}
traces.forEach((r,i)=>{
 const b=document.createElement('button');
 b.className='case';b.type='button';
 b.innerHTML='<i></i><span><b></b><small></small></span><em></em>';
 b.querySelector('i').textContent=label(i);
 b.querySelector('small').textContent=names[r.client]+' · '+(r.client==='openai'?'Chat':'Messages');
 b.querySelector('em').textContent=r.post_status;
 b.querySelector('em').classList.toggle('ok',r.post_status===200);
 b.onclick=()=>pick(i);
 el('cases').append(b);
});
el('lang').onclick=()=>{cn=!cn;updateAddress();render()};
el('compare').onclick=()=>{const control=index%2;pick(index<4?4+control:lastFailure%2===control?lastFailure:control)};
el('copy').onclick=async()=>{
 try{await navigator.clipboard.writeText(JSON.stringify({source:'Simulated HTTP response, recorded SDK request',...traces[index]},null,2));el('copy').textContent=cn?'已复制':'Copied'}
 catch{el('copy').textContent=cn?'请手动选择文本':'Select text to copy'}
};
addEventListener('hashchange',()=>{const s=state();if(index===s.index&&cn===s.cn)return;index=s.index;cn=s.cn;if(index<4)lastFailure=index;render()});
render();
