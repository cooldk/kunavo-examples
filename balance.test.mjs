import test from 'node:test';
import assert from 'node:assert/strict';
import {compare,presets,snapshot} from './docs/balance/limits.mjs';
import {readFileSync} from 'node:fs';

test('a wallet with enough funds can still have too little key allowance',()=>{
  const data=snapshot('key',400),r=compare(data,500);
  assert.equal(data.available_usd,10);
  assert.deepEqual(r.short,['key']);
  assert.equal(r.least,300);
  assert.equal(r.result,'short');
});
test('a tighter shared group wins even if the key and account have room',()=>{
  const r=compare(snapshot('group',400),500);
  assert.equal(r.least,200);
  assert.deepEqual(r.limiting,['group']);
});
test('available funds are not reduced by holds twice',()=>{
  const data=snapshot('holds',1200);
  assert.equal(compare(data,200).result,'equal');
  assert.equal(compare(data,199).result,'within');
  assert.equal(compare(data,201).result,'short');
  assert.deepEqual(compare(snapshot('holds',1400),100).short,['available']);
});
test('null, zero, omission and unknown values stay distinct',()=>{
  const data=snapshot('missing',400);
  assert.deepEqual(compare(data,500).unknown,['group']);
  assert.equal(compare(data,500).result,'uncertain');
  data.api_key.group_monthly_limit=null;
  assert.equal(compare(data,500).result,'within');
  data.api_key.group_monthly_limit={remaining_usd:0};
  assert.deepEqual(compare(data,1).short,['group']);
  for(const v of [-1,'2',0.001,null,Infinity,NaN]){
    data.api_key.group_monthly_limit={remaining_usd:v};
    assert.equal(compare(data,500).result,'uncertain');
  }
});
test('keep unknown ceilings visible even with a definite shortfall',()=>{
  const r=compare(snapshot('missing',1400),125);
  assert.deepEqual(r.unknown,['group']);
  assert.deepEqual(r.short,['available']);
  assert.equal(r.result,'short');
});
test('account cap, ties and bad estimates',()=>{
  const data=snapshot('group',1200);
  data.account.monthly_cap={remaining_usd:2};
  assert.deepEqual(compare(data,201).short,['available','group','account']);
  for(const n of [0,-1,null,1.25,'100'])assert.throws(()=>compare(data,n),RangeError);
  assert.throws(()=>snapshot('unknown',200),RangeError);
});
test('all preset, estimate and hold combinations agree with the stated limits',()=>{
  for(const [key,item] of Object.entries(presets)){
    for(let held=0;held<=1400;held+=100){
      for(let estimate=100;estimate<=1500;estimate+=100){
        const actual=compare(snapshot(key,held),estimate);
        const low=Math.min(1400-held,item.key,item.group??Infinity,item.account??Infinity);
        assert.equal(actual.least,low);
        const expected=estimate>low?'short':key==='missing'?'uncertain':estimate===low?'equal':'within';
        assert.equal(actual.result,expected);
      }
    }
  }
});
test('the browser example cannot make background requests or submit a form',()=>{
  const html=readFileSync('docs/balance/index.html','utf8');
  assert.match(html,/connect-src 'none'/);
  assert.match(html,/form-action 'none'/);
  assert.equal((html.match(/<input /g)||[]).length,2);
  assert.equal((html.match(/type="range"/g)||[]).length,2);
  assert.doesNotMatch(html,/<form\b|<textarea\b/i);
});

test('a paused key stays blocked even when the wallet has no holds',()=>{
  const flow=snapshot('paused',0);
  assert.deepEqual(flow.api_key.monthly_limit,{remaining_usd:0,limit_usd:0});
  assert.equal(flow.available_usd,14);
  for(const amount of [1,100,500,1400])assert.deepEqual(compare(flow,amount).short,['key']);
});
