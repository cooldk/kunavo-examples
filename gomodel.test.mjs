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
  assert.equal(url.searchParams.get('utm_campaign'),'gm_cli_1522');
  assert.equal(url.searchParams.get('utm_source'),'github_pages');
  assert.equal(url.searchParams.get('utm_medium'),'referral');
});
