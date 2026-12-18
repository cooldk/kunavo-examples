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
