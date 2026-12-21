// Recheck the shipped revision of #31 locally. All browser requests are intercepted.
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright';
import {models} from '../docs/opencode/traces.mjs';

const base = 'http://127.0.0.1:8093';
const snapshot = async name => JSON.parse(await readFile(new URL(name, import.meta.url),'utf8'));
const report = await snapshot('deployment.json');
const original = await snapshot('browser-18.json');
assert.equal(models.length,23);
for(const asset of report.assets){
  const file=new URL('../docs/opencode/'+(asset.path||'index.html'),import.meta.url);
  assert.equal(asset.code,200);
  assert.equal(createHash('sha256').update(await readFile(file)).digest('hex'), asset.sha);
}
const files=new Map([
  ['/opencode/', 'opencode/index.html'],
  ['/opencode/app.mjs', 'opencode/app.mjs'],
  ['/opencode/compare.css', 'opencode/compare.css'],
  ['/opencode/traces.mjs', 'opencode/traces.mjs'],
  ['/mark.svg','mark.svg']
]);
const browser=await chromium.launch();
const checks=[],external=[],errors=[];
try {
  for(const width of [320,390,1280]){
    const page=await browser.newPage({viewport:{width,height:928},serviceWorkers:'block'});
    page.on('pageerror',error=>errors.push(error.message));
    await page.route('**/*',route=>{
      const url=new URL(route.request().url());
      const file=files.get(url.pathname);
      if(url.origin!==base||!file){
        external.push(url.origin+url.pathname);
        return route.abort();
      }
      return route.fulfill({path:fileURLToPath(new URL('../docs/'+file,import.meta.url))});
    });
    for(const lang of ['en','zh','ja']){
      await page.goto(base+'/opencode/?lang='+lang);
      await page.locator('#models').waitFor({state:'visible',timeout:5000});
      let aliases=0;
      for(const model of models){
        await page.selectOption('#models',model.id);
        const state=await page.evaluate(()=>{
          const el=id=>document.getElementById(id);
          return {overflow:document.documentElement.scrollWidth-innerWidth,lang:document.documentElement.lang,
            url:el('pricing').href,primary:el('defaultPath').textContent,secondary:el('aliasPath').textContent,
            json:el('json').textContent,hidden:el('example').hidden};
        });
        assert.equal(state.lang,lang);
        assert.ok(state.overflow<=0);
        const url=new URL(state.url);
        assert.equal(url.origin,'https://kunavo.com');
        assert.equal(url.pathname,(lang==='en'?'':'/'+lang)+'/models/'+model.id);
        assert.equal(url.searchParams.get('utm_content'),lang+'_'+model.id);
        assert.equal(state.primary,model.default[1]);
        assert.equal(state.hidden,!model.alias);
        if(model.alias){
          aliases++;
          assert.equal(state.secondary,model.alias[1]);
          assert.equal(JSON.parse(state.json).providers.kunavo.models[model.alias[0]].modelID,model.id);
        }
      }
      checks.push({lang,width,models:models.length,aliases});
    }
    await page.close();
  }
  assert.deepEqual(external,[]);
  assert.deepEqual(errors,[]);
  assert.deepEqual({checks,external,errors},original);
  console.log(JSON.stringify({version:browser.version(),checks,external,errors,assets:report.assets.length,
    states:checks.reduce((sum,x)=>sum+x.models,0)},null,2));
} finally {
  await browser.close();
}
