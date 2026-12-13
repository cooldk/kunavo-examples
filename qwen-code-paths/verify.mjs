// OpenAI-compatible loopback recording server. Use only within the network-isolated runner.
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { mkdirSync, writeFileSync, readFileSync } from 'node:fs';
import { once } from 'node:events';
import assert from 'node:assert/strict';
const client='/tmp/package/cli-entry.js';
const fake='synthetic-test-variable';
const model='claude-sonnet-5';
const trials=[
 ['ko','/v1'], ['en','/v1'], ['ko','/v1/'], ['en','/team/demo/v1'],
 ['en','/v1/chat/completions'],['ko','/']
];
for (const [n, [source,path]] of trials.entries()) {
 const seen=[];
 const server=createServer(async (req,res)=>{
  let raw='';
  for await(const data of req) raw+=data;
  const r=JSON.parse(raw||'{}');
  seen.push({method:req.method,url:req.url,model:r.model,stream:r.stream,envKey:req.headers.authorization==='Bearer '+fake});
  const base={id:'chatcmpl-test',created:Math.floor(Date.now()/1000),model};
  if(r.stream) {
    res.writeHead(200,{'Content-Type':'text/event-stream'});
    for (const [delta,stop] of [[{role:'assistant',content:'smoke-ok'},null],[{},'stop']]){
      res.write('data: '+JSON.stringify({...base,object:'chat.completion.chunk',choices:[{index:0,delta,finish_reason:stop}]})+'\n\n');
    }
    res.end('data: [DONE]\n\n');
  } else {
    res.writeHead(200,{'Content-Type':'application/json'});
    res.end(JSON.stringify({...base,object:'chat.completion',choices:[{index:0,message:{role:'assistant',content:'smoke-ok'},finish_reason:'stop'}]}));
  }
 });
 server.listen(0,'127.0.0.1'); await once(server,'listening');
 const cfg=JSON.parse(readFileSync('/fixture/'+source+'.json','utf8'));
 const provider=cfg.modelProviders.openai[0];
 assert.equal(provider.baseUrl,'https://api.kunavo.com/v1');
 provider.baseUrl='http://127.0.0.1:'+server.address().port+path;
 const home='/tmp/trial-'+n, cwd=home+'/workspace';
 mkdirSync(home+'/.qwen',{recursive:true});
 mkdirSync(cwd);
 writeFileSync(home+'/.qwen/settings.json',JSON.stringify(cfg));
 const child=spawn(process.execPath,[client,'-p','Return smoke-ok with no tools.'],{cwd,env:{PATH:process.env.PATH,HOME:home,KUNAVO_API_KEY:fake,NO_COLOR:'1',CI:'true',QWEN_CODE_DISABLE_AUTO_UPDATE:'true'},timeout:28000,stdio:['ignore','pipe','ignore']});
 const out=[];
 child.stdout.on('data',buf=>out.push(buf));
 const [code,signal]=await once(child,'close');server.close();
 const ok=Buffer.concat(out).toString().includes('smoke-ok');
 const unique=[...new Set(seen.map(x=>x.url))];
 console.log(JSON.stringify({source,path,code,signal,ok,requestCount:seen.length,routes:unique,model,allCredentialsSynthetic:seen.every(x=>x.envKey),stream:seen.every(x=>x.stream)}));
 assert.ok(ok); assert.equal(code,0); assert.ok(seen.length>0);
 assert.ok(seen.every(x=>x.method==='POST' && x.envKey && x.model===model && x.stream));
 assert.deepEqual(unique,[path.replace(/\/$/,'')+'/chat/completions']);
}
