import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {models} from './docs/opencode/traces.mjs';
import {rates} from './docs/opencode/session/rates.mjs';
import {compare,usd,outbound} from './docs/opencode/session/estimate.mjs';
import {copy} from './docs/opencode/session/words.mjs';
const example={shared:80000,prompt:5000,reply:1000,turns:6};
const haiku=rates['claude-haiku-5-5'];
test('two request shapes with a tier change on turn four',()=>{
  const r=compare(haiku,example);
  assert.deepEqual(r.rows.map(x=>x.input),[85000,91000,97000,103000,109000,115000]);
  assert.deepEqual(r.rows.map(x=>x.high),[false,false,false,true,true,true]);
  assert.equal(r.firstLong,4);
  assert.equal(usd(r.continuous),'$0.13986');
  assert.equal(usd(r.separate),'$0.0378');
  assert.equal(usd(r.continuous-r.separate),'$0.10206');
  assert.equal(usd(1n),'<$0.000001');
  assert.equal(usd(0n),'$0.00');
});
test('every current rate and boundary including short and long outputs',()=>{
  assert.equal(Object.keys(rates).length,models.length);
  let n=0;
  for(const {id} of models){
    const c=rates[id], b=compare(c,example);
    assert.ok(b.continuous>=b.separate);
    assert.equal(b.rows[0].cost,b.fresh);
    assert.equal(b.rows.at(-1).history,30000);
    if(!c.above){ assert.equal(b.firstLong,null);continue; }
    n++;
    for(const shift of [-1,0,1]){
      const prompt=c.above+shift;
      const x=compare(c,{shared:0,prompt,turns:1,reply:13});
      const [i,o]=shift>0?c.high:c.base;
      assert.equal(x.continuous,BigInt(Math.round((i*prompt+13*o)*1e6)));
      assert.equal(x.continuous,x.separate);
      assert.equal(x.firstLong,shift>0?1:null);
    }
  }
  assert.equal(n,11);
});
test('reject invalid inputs, report the first impossible turn',()=>{
  for(const args of [{turns:25},{turns:0},{turns:1.5},{prompt:0},{reply:NaN},{shared:-1},{reply:haiku.output+1}]){
    assert.throws(()=>compare(haiku,{...example,...args}),RangeError);
  }
  assert.throws(()=>compare(haiku,{shared:990000,prompt:9000,reply:1000,turns:2}),e=>e.turn===2);
});
test('four languages and no amount or credential in a cross-site link',()=>{
  const template=readFileSync('docs/opencode/session/index.html','utf8');
  assert.match(template,/connect-src 'none'/);
  const keys=[...template.matchAll(/data-i="([^"]+)"/g)].map(r=>r[1]);
  for (const [lang,t] of Object.entries(copy)){
    for (const k of keys)assert.ok(t[k],k);
    for (const {id} of models)for (const mode of ['guide','setup','price']){
      const u=new URL(outbound(lang,id,mode));
      assert.equal(u.origin,'https://kunavo.com');
      assert.equal(u.pathname,'/'+(lang==='en'?'':lang+'/')+(mode==='price'?'models/'+id:'docs/integrations/opencode'));
      assert.deepEqual([...u.searchParams.keys()],['utm_source','utm_medium','utm_campaign','utm_content']);
      assert.equal(u.searchParams.get('utm_campaign'),mode==='setup'?'oc_setup_1522':'oc_sessions_1522');
    }
  }
  assert.throws(()=>outbound('../','abc','price'));
  assert.throws(()=>outbound('en','other/model','price'));
});
