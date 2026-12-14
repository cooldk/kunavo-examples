import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {runInNewContext} from 'node:vm';

const read = name => readFileSync(new URL(name, import.meta.url),'utf8');
const offline = JSON.parse(read('cases.json'));

test('published traces exactly match the pinned SDK replay',()=>{
  const copy = runInNewContext(read('../docs/cases.js')+'\nJSON.stringify(traces)');
  assert.deepEqual(JSON.parse(copy),offline);
  assert.equal(offline.length,6);
  for(const [i,r] of offline.entries()){
    const control=offline[4+i%2];
    assert.equal(control.client,r.client);
    assert.equal(control.post_status,200);
    assert.equal(r.post_status,i<4?404:200);
  }
});

test('sample site has no credential form or remote scripts',()=>{
  const html=read('../docs/index.html');
  assert.match(html,/connect-src 'none'/);
  assert.doesNotMatch(html,/<(?:form|input|iframe|textarea|script[^>]+src="https?:)/i);
  const app=read('../docs/app.js');
  assert.doesNotMatch(app,/\b(fetch|sendBeacon|XMLHttpRequest|WebSocket|localStorage|sessionStorage)\b/);
  for(const item of ['error_check','convert'])assert.ok(html.includes('utm_content='+item));
});

test('importable sample keeps just four public API shapes with no credentials',()=>{
  const spec=JSON.parse(read('../docs/sonnet-routes-zh.json'));
  assert.deepEqual(Object.keys(spec.paths),['/models','/messages','/chat/completions','/responses']);
  assert.deepEqual(spec.servers,[{url:'https://api.kunavo.com/v1'}]);
  assert.doesNotMatch(JSON.stringify(spec),/sk[-_]|management|@|password|utm_source=apifox/i);
  assert.deepEqual(spec.paths['/messages'].post.security,[{MessagesKey:[]}]);
  assert.deepEqual(spec.paths['/models'].get.security,[{BearerAuth:[]}]);
});
