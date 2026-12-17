import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {models} from './docs/opencode/traces.mjs';

test('the default catalog and the model aliases retain the upstream model ID',()=>{
 assert.equal(new Set(models.map(m=>m.id)).size,23);
 assert.equal(models.length,23);
 assert.equal(models.filter(m=>m.alias).length,13);
 for(const m of models){
  assert.deepEqual(m.default,[m.id,'/v1/chat/completions','Authorization']);
  if(m.id.startsWith('claude-'))assert.deepEqual(m.alias,[m.id+'-native','/v1/messages','x-api-key']);
  else assert.equal(m.alias,undefined);
 }
});
test('the comparison does not collect credentials or call external scripts',()=>{
 const page=readFileSync(new URL('./docs/opencode/index.html',import.meta.url),'utf8');
 assert.match(page,/connect-src 'none'/);
 assert.doesNotMatch(page,/<(?:form|input|textarea)\b/i);
 assert.doesNotMatch(page,/<script[^>]*src="(?:https?:)?\/\//i);
});
