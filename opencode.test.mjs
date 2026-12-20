import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {models} from './docs/opencode/traces.mjs';

test('the default catalog and the model aliases retain the upstream model ID',()=>{
 assert.equal(new Set(models.map(m=>m.id)).size,23);
 assert.equal(models.length,23);
 const responses=['gpt-6-1-sol','gpt-6-1-terra','gpt-6-2-astra','gpt-6-2-sol'];
 assert.equal(models.filter(m=>m.alias?.[1]==='/v1/messages').length,13);
 assert.deepEqual(models.filter(m=>m.alias?.[1]==='/v1/responses').map(m=>m.id),responses);
 for(const m of models){
  assert.deepEqual(m.default,[m.id,'/v1/chat/completions','Authorization']);
  if(m.id.startsWith('claude-'))assert.deepEqual(m.alias,[m.id+'-native','/v1/messages','x-api-key']);
  else if(responses.includes(m.id))assert.deepEqual(m.alias,[m.id+'-responses','/v1/responses','Authorization']);
  else assert.equal(m.alias,undefined);
 }
});
test('the comparison does not collect credentials or call external scripts',()=>{
 const page=readFileSync(new URL('./docs/opencode/index.html',import.meta.url),'utf8');
 assert.match(page,/connect-src 'none'/);
 assert.doesNotMatch(page,/<(?:form|input|textarea)\b/i);
 assert.doesNotMatch(page,/<script[^>]*src="(?:https?:)?\/\//i);
});

test('the replay can read the same routes as JSON without executing JavaScript',()=>{
 const source=readFileSync(new URL('./docs/opencode/traces.mjs',import.meta.url),'utf8');
 const data=source.split('export const models =')[1].trim().replace(/;$/,'');
 assert.deepEqual(JSON.parse(data),models);
});

test('the three-request example and README use the same model alias',()=>{
 const read=file=>readFileSync(new URL('./opencode-protocols/'+file,import.meta.url),'utf8');
 const config=JSON.parse(read('opencode.json'));
 const example=read('README.md').split('```json\n')[1].split('```')[0];
 assert.deepEqual(JSON.parse(example),config);
 const alias=config.providers.kunavo.models['sonnet-messages'];
 assert.equal(alias.modelID,'claude-sonnet-4-6');
 assert.equal(alias.package,'@opencode/ai/providers/anthropic-compatible');
});

test('the documented Responses alias keeps the GPT model ID and bearer header',()=>{
 const guide=readFileSync(new URL('./opencode-protocols/README.md',import.meta.url),'utf8');
 const sample=JSON.parse(guide.split('```json\n')[2].split('```')[0]);
 const [[name,config]]=Object.entries(sample.providers.kunavo.models);
 const row=models.find(m=>m.id===config.modelID);
 assert.deepEqual(row.alias,[name,'/v1/responses','Authorization']);
 assert.equal(config.package,'@opencode/ai/providers/openai-compatible/responses');
});

test('the version panel pairs each package with its tested list command',()=>{
 const page=readFileSync(new URL('./docs/opencode/index.html',import.meta.url),'utf8');
 const panel=page.match(/<details id="versions">([\s\S]*?)<\/details>/)[1];
 assert.ok(page.indexOf(panel)>page.indexOf('id="example"'));
 assert.match(panel,/<code>opencode --version<\/code>/);
 assert.match(panel,/opencode-ai v1\.19\.6 .*<code>opencode models<\/code>/);
 assert.match(panel,/@opencode\/cli v2\.6\.3 .*<code>opencode models --standalone<\/code>/);
 assert.doesNotMatch(panel,/\b(?:href|src)=|<(?:button|form|input)\b/i);
});

test('the version panel follows changes and history in all four languages',async t=>{
 const html=readFileSync(new URL('./docs/opencode/index.html',import.meta.url),'utf8');
 const onlyV2=new Set(['claude-fable-5-2','claude-haiku-5-5','claude-sonnet-5-5',
                      'gpt-6-1-sol','gpt-6-1-terra','gpt-6-2-astra','gpt-6-2-sol']);
 const words={en:['Listed','Not listed'],zh:['已列出','未列出'],ja:['掲載あり','掲載なし'],'pt-BR':['Na lista','Fora da lista']};
 // The page runs against a minimal DOM. No browser, CLI, server or API key is required.
 const globals=['document','location','history','window','Option','fetch'];
 const saved=new Map(globals.map(k=>[k,Object.getOwnPropertyDescriptor(globalThis,k)]));
 t.after(()=>{
  for(const key of globals){
   if(saved.get(key))Object.defineProperty(globalThis,key,saved.get(key));
   else delete globalThis[key];
  }
 });
 globalThis.fetch=()=>assert.fail('unexpected network request');
 globalThis.Option=class{};
 for(const [lang,[yes,no]] of Object.entries(words)){
  const handlers={};
  const elements=Object.fromEntries([...html.matchAll(/ id="([^"]+)"/g)].map(([,id])=>
   [id,{add(){},addEventListener(event,callback){handlers[id+event]=callback}}]));
  const keys=[...html.matchAll(/data-k="([^"]+)"[^>]*>([^<]+)/g)]
   .map(([,k,value])=>({dataset:{k},textContent:value}));
  const label=k=>keys.find(el=>el.dataset.k===k).textContent;
  globalThis.document={documentElement:{},getElementById:id=>elements[id],
   querySelectorAll:q=>q==='[data-k]'?keys:[]};
  globalThis.location={search:'?model=gpt-6-2-sol&lang='+lang};
  globalThis.history={pushState:(_,__,search)=>{location.search=search}};
  globalThis.window={addEventListener(event,callback){handlers[event]=callback}};
  await import('./docs/opencode/app.mjs?version-test='+lang);
  assert.equal(document.documentElement.lang,lang);
  assert.equal(elements.resultV1.textContent,no);
  assert.equal(elements.resultV2.textContent,yes);
  assert.match(label('countV1'),/16/);
  assert.match(label('countV2'),/23/);
  assert.match(label('providerKeys'),/provider\b.*providers\b/);
  assert.match(label('mixedList'),/image/);
  assert.match(label('catalogScope'),/macOS arm64/);
  if(lang==='zh')assert.equal(label('versions'),'模型不见了？先查版本');
  const counts=[0,0];
  for(const m of models){
   elements.models.value=m.id;
   handlers.modelschange();
   assert.equal(elements.versionModel.textContent,'kunavo/'+m.id);
   assert.equal(elements.resultV1.textContent,onlyV2.has(m.id)?no:yes);
   assert.equal(elements.resultV2.textContent,yes);
   if(elements.resultV1.textContent===yes)counts[0]++;
   if(elements.resultV2.textContent===yes)counts[1]++;
   assert.equal(elements.example.hidden,!m.alias);
   assert.equal(new URL(elements.pricing.href).searchParams.get('utm_content'),lang+'_'+m.id);
   const guide=new URL(elements.guide.href);
   const price=new URL(elements.pricing.href);
   const prefix=lang==='en'?'':'/'+lang;
   const messages=m.alias?.[1]==='/v1/messages';
   assert.equal(guide.pathname,prefix+'/docs/'+(messages?'messages':'chat'));
   assert.equal(price.pathname,prefix+'/models/'+m.id);
   assert.equal(guide.searchParams.get('utm_campaign'),lang==='pt-BR'?'opencode_br_1416':'opencode_paths_1845');
   assert.equal(price.searchParams.get('utm_campaign'),lang==='pt-BR'?'opencode_br_1416':'opencode_model_0925');
   if(lang==='pt-BR')assert.equal(elements.guide.textContent,messages?'Guia de Messages':m.alias?'Rota padrão · Guia de Chat Completions':'Guia de Chat Completions');
  }
  assert.deepEqual(counts,[16,23]);
  location.search='?model=claude-haiku-5-5&lang='+lang;
  handlers.popstate();
  assert.equal(elements.versionModel.textContent,'kunavo/claude-haiku-5-5');
  assert.equal(elements.resultV1.textContent,no);
  assert.equal(elements.resultV2.textContent,yes);
 }
});

test('the attachment panel agrees with both full captures, without inferring new models',async()=>{
 const {fileTrace}=await import('./docs/opencode/files.mjs');
 assert.deepEqual(fileTrace('claude-future'),['unknown','unknown','unknown']);
 const covered=new Set();
 for(const [suffix,column] of [['',0],['-266',1]]){
  const csv=readFileSync(new URL('./opencode-protocols/attachments'+suffix+'.csv',import.meta.url),'utf8');
  const lines=csv.trim().split(/\r?\n/).slice(1);
  assert.equal(lines.length,92);
  for(const line of lines){
   const [catalog,id,kind,sent,warning]=line.split(',');
   assert.ok(['bundled','file'].includes(catalog));
   assert.ok(['png','pdf'].includes(kind));
   assert.ok(models.some(m=>m.id===id));
   assert.ok(['01','10'].includes(sent+warning));
   const observed=fileTrace(id)[catalog==='file'?2:column];
   assert.equal(observed,sent==='1'?'sent':'omitted',line);
   covered.add([column,catalog,id,kind].join(':'));
  }
 }
 assert.equal(covered.size,184);
});
