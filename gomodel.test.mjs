import vm from 'node:vm';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = name => readFileSync(new URL(name, import.meta.url), 'utf8');
const guide = read('docs/gomodel/index.html');
const examples = read('gomodel/README.md');
const script = read('docs/gomodel/setup.js');
const block = name => guide.split('<code id="' + name + '">')[1].split('</code>')[0];

test('the no-script guide and repository supply the same server setup and catalog check', () => {
  for (const id of ['yaml', 'command']) assert.ok(examples.includes('\n' + block(id) + '\n'));
  assert.ok(block('yaml').includes('api_key: "${env:KUNAVO_TOKEN}"'));
  assert.match(block('yaml'), /models_mode: allowlist/);
  assert.doesNotMatch(block('command'), /KUNAVO_TOKEN|\/chat\/completions|\/responses/);
  assert.match(block('command'), /GOMODEL_KEY/);
});
test('the initial pair appears in both the client result and the chat picker', () => {
  const models = JSON.parse(script.match(/const ids = (\[[^\]]+\]);/)[1]);
  assert.equal(models.length, new Set(models).size);
  for (const id of models) assert.match(id, /^[a-z0-9-]+$/);
  assert.deepEqual(block('yaml').split('      - ').slice(1).map(x=>x.trim()), models.slice(0, 2));
  assert.deepEqual(block('expected').split('\n'), models.slice(0, 2).map(x=>'kunavo/'+x));
});
test('the page builds configuration locally and does not ask for credentials', () => {
  assert.match(guide, /connect-src 'none'/);
  assert.doesNotMatch(guide, /<form|<input/i);
  assert.doesNotMatch(script, /innerHTML|fetch\(|localStorage|sessionStorage/);
  assert.match(script, /box.type = 'checkbox'/);
});

test('the OpenCode example hands off the allowlisted gateway ID',()=>{
  const source=read('gomodel/loopback/replay.py');
  const protocols=read('opencode-protocols/replay.py');
  for (const v of ['2.6.1','2.6.6']) {
    const hash=protocols.split(': "opencode v'+v+'"')[0].split('"').at(-2);
    assert.match(hash,/^[a-f0-9]{64}$/);
    assert.ok(source.includes('"'+hash+'"'));
  }
  assert.match(guide,/id="opencode"/);
  assert.match(guide,/href="#opencode"/);
  assert.ok(guide.includes('kunavo/claude-haiku-4-5'));
  const url=new URL(guide.match(/href="(https:\/\/kunavo\.com\/docs\/integrations\/gomodel[^"]+)"/)[1].replaceAll('&amp;','&'));
  assert.equal(url.searchParams.get('utm_campaign'),'gm_route_2044');
  assert.equal(url.searchParams.get('utm_source'),'github_pages');
  assert.equal(url.searchParams.get('utm_medium'),'referral');
});

test('a new guide starts on the released adapter, even with script disabled', () => {
  assert.match(block('yaml'), /^providers:\n  kunavo:\n    type: kunavo\n/);
  assert.match(guide, /v0\.2\.15/);
  assert.match(guide, /76fa78453cd453ea14cc1d1efb43d802a695ca96/);
  assert.match(guide, /id="released" aria-pressed="false"/);
  assert.match(guide, /id="native" aria-pressed="true"/);
  assert.match(guide, /<div id="build" hidden>/);
});

test('changing build keeps the allowlist, client IDs, key reference and active model', () => {
  const boxes = [];
  function element() {
    return {
      append() {},
      addEventListener(name, action) { this[name]=action },
      setAttribute(name, value) { this[name]=value }
    };
  }
  const elements = Object.fromEntries([...guide.matchAll(/ id="([^"]+)"/g)].map(m=>[m[1],element()]));
  elements.yaml.textContent = block('yaml');
  const document = {
    getElementById: id=>elements[id],
    createTextNode: text=>text,
    createElement: tag=>{
      const el=element();
      if(tag==='input') boxes.push(el);
      return el;
    },
    querySelectorAll: ()=>[]
  };
  vm.runInNewContext(script, { document });
  assert.equal(elements.build.hidden,false);
  assert.equal(elements.yaml.textContent,block('yaml'));
  assert.equal(boxes.length,22);
  assert.ok(guide.includes('These '+boxes.length+' chat IDs'));
  assert.match(script, /2026-12-31 public pricing feed/);
  assert.match(guide, /31 December 2026/);
  for (const choice of boxes) {
    for (const b of boxes) b.checked=b===choice;
    choice.change();
    for(const build of ['native','released']) {
      elements[build].click();
      assert.equal(elements[build]['aria-pressed'],'true');
      const type=build==='released'?'openai':'kunavo';
      assert.equal(elements.yaml.textContent,
        block('yaml').split('      - ')[0].replace('type: kunavo','type: '+type)+'      - '+choice.value);
      assert.equal(elements.expected.textContent,'kunavo/'+choice.value);
      assert.equal(elements['client-id'].textContent,'kunavo/'+choice.value);
      assert.equal(elements['upstream-id'].textContent,choice.value);
      assert.equal(choice.disabled,true);
    }
  }
  elements.native.click();
  elements.reset.click();
  assert.equal(elements.yaml.textContent,block('yaml'));
  assert.equal(elements.expected.textContent,block('expected'));
  elements.released.click();
  assert.equal(elements.yaml.textContent,block('yaml').replace('type: kunavo','type: openai'));
});

test('the native release guide differentiates a client filter from a gateway allowlist',()=>{
  assert.match(guide,/v0\.2\.16/)
  assert.match(guide,/id="deepchat"/)
  const runs=JSON.parse(read('gomodel/native/observations.json'))
  assert.equal(runs.length,6)
  for(const r of runs){
    assert.equal(r.listed,r.mode==='list'?2:r.adapter==='kunavo'&&r.mode==='mixed'?22:44)
    assert.equal(r.clientIds[0].count,r.listed)
    assert.equal(r.clientIds[1].count,0)
    assert.equal(r.badKey,401)
    if(r.mode==='list')assert.deepEqual(r.probes.map(p=>[p.status,p.forwarded]),[[200,1],[200,1],[404,0],[404,0]])
  }
})
