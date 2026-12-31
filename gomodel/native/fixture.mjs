import {createServer} from 'node:http'
import {createHash,randomUUID} from 'node:crypto'
import {once} from 'node:events'
import {spawn} from 'node:child_process'
import {readFileSync,writeFileSync,mkdtempSync,rmSync} from 'node:fs'
import {join} from 'node:path'
import {setTimeout as sleep} from 'node:timers/promises'
import {fileURLToPath,pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'

const binary=fileURLToPath(new URL('gomodel',import.meta.url))
const data=JSON.parse(readFileSync(new URL('catalog.json',import.meta.url))).data
const digest='79ace87fb1206a1945c6cdaa44e0b70ba58090811a4303cff90a35bedb9e946b'
const pair=['claude-haiku-4-5','claude-sonnet-4-6']
const host='127.0.0.1'
export async function testGateway(adapter,mode,check){
 assert(['openai','kunavo'].includes(adapter))
 assert(['list','mixed','plain'].includes(mode))
 assert.equal(createHash('sha256').update(readFileSync(binary)).digest('hex'),digest)
 const root=mkdtempSync('/tmp/gm-release-')
 const client=randomUUID(),upstream=randomUUID()
 const hits=[]
 const mock=createServer(async(req,res)=>{
  const chunks=[]
  for await(const part of req)chunks.push(part)
  const raw=Buffer.concat(chunks).toString('utf8')
  const isGet=req.method==='GET'
  const auth=req.headers.authorization==='Bearer '+upstream
  const leaked=JSON.stringify(req.headers).includes(client)||raw.includes(client)
  const body=isGet?{}:JSON.parse(raw)
  hits.push({method:req.method,path:req.url,auth,leaked,id:body.model,stream:body.stream})
  if(!auth||leaked){res.writeHead(403);return res.end()}
  if(isGet&&req.url==='/v1/models'){
   res.writeHead(200,{'Content-Type':'application/json'})
   return res.end(JSON.stringify({object:'list',data:mode==='plain'?data.map(({id,object,owned_by})=>({id,object,owned_by})):data}))
  }
  if(req.url!=='/v1/chat/completions'||!pair.includes(body.model)){res.writeHead(404);return res.end()}
  const base={created:1700000000,id:'chatcmpl-fixture',model:body.model}
  const usage={prompt_tokens:7,completion_tokens:2,total_tokens:9}
  if(!body.stream){
   res.writeHead(200,{'Content-Type':'application/json'})
   return res.end(JSON.stringify({...base,object:'chat.completion',usage,choices:[{index:0,message:{role:'assistant',content:'local reply'},finish_reason:'stop'}]}))
  }
  res.writeHead(200,{'Content-Type':'text/event-stream'})
  const chunk={...base,object:'chat.completion.chunk'}
  for(const [delta,finish_reason] of [[{role:'assistant',content:'local '},null],[{content:'reply'},null],[{},'stop']])
   res.write('data: '+JSON.stringify({...chunk,choices:[{index:0,delta,finish_reason}]})+'\n\n')
  res.write('data: '+JSON.stringify({...chunk,usage,choices:[]})+'\n\n')
  res.end('data: [DONE]\n\n')
 })
 mock.listen(0,host);await once(mock,'listening')
 const port='18630'
 const base='http://'+host+':'+port+'/v1'
 const conf=['providers:','  kunavo:','    type: '+adapter,'    base_url: "http://'+host+':'+mock.address().port+'/v1"','    api_key: "${env:KUNAVO_TOKEN}"']
 if(mode==='list')conf.push('    models_mode: allowlist','    models:',...pair.map(id=>'      - '+id))
 writeFileSync(join(root,'config.yaml'),conf.join('\n')+'\n')
 writeFileSync(join(root,'model-list.json'),'{}')
 const env={PATH:'/usr/bin:/bin',HOME:root,PORT:port,GOMODEL_MASTER_KEY:client,KUNAVO_TOKEN:upstream,GOMODEL_OFFLINE:'true',GOMODEL_VERSION_CHECK_ENABLED:'false',LOGGING_ENABLED:'false',ADMIN_ENDPOINTS_ENABLED:'false',ADMIN_UI_ENABLED:'false',METRICS_ENABLED:'false',SQLITE_PATH:join(root,'test.db'),MODEL_LIST_URL:join(root,'model-list.json')}
 const child=spawn(binary,[],{cwd:root,env,stdio:'ignore'})
 const headers={Authorization:'Bearer '+client,'Content-Type':'application/json'}
 try{
  let rows=[]
  for(let n=0;n<120;n++){
   if(child.exitCode!==null)throw Error('gateway startup failed')
   await sleep(75)
   const r=await fetch(base+'/models',{headers,signal:AbortSignal.timeout(2000)}).catch(()=>null)
   if(r?.ok)rows=(await r.json()).data||[]
   if(rows.length)break
  }
  assert(rows.length>0)
  const ids=rows.map(v=>v.id).sort()
  const meta=rows.filter(v=>v.kunavo?.endpoint==='chat').length
  const clientIds=check?await check(base,client):null
  const forbidden=await fetch(base+'/models',{headers:{Authorization:'Bearer invalid-fixture'}})
  assert([401,403].includes(forbidden.status))
  const result={adapter,mode,listed:rows.length,markers:meta,clientIds,badKey:forbidden.status,probes:[]}
  const allowed=mode==='list'?pair:adapter==='kunavo'&&mode==='mixed'?data.filter(r=>r.kunavo.endpoint==='chat').map(r=>r.id):data.map(r=>r.id)
  assert.deepEqual(ids,allowed.map(id=>'kunavo/'+id).sort())
  if(mode==='list'){
   for(const [id,stream,status] of [[pair[0],false,200],[pair[1],true,200],[data.find(r=>r.kunavo.endpoint==='image').id,false,404],['missing-id',true,404]]){
    const before=hits.filter(x=>x.method==='POST').length
    const res=await fetch(base+'/chat/completions',{method:'POST',headers,signal:AbortSignal.timeout(5000),body:JSON.stringify({model:'kunavo/'+id,messages:[{role:'user',content:'test'}],stream})})
    const raw=await res.text()
    const posts=hits.filter(x=>x.method==='POST').slice(before)
    result.probes.push({id,stream,status:res.status,forwarded:posts.length})
    assert.equal(res.status,status)
    assert.equal(posts.length,status===200?1:0)
    if(status===200){
     assert.equal(posts[0].id,id)
     if(stream)assert(raw.includes('local ')&&raw.includes('reply')&&raw.includes('[DONE]'))
     else assert.equal(JSON.parse(raw).choices[0].message.content,'local reply')
    }
   }
  }
  assert(hits.every(x=>x.auth&&!x.leaked))
  result.checkedUpstream=hits.length
  return result
 }finally{
  if(child.exitCode===null){const exited=once(child,'exit');child.kill('SIGTERM');await Promise.race([exited,sleep(1000)]);if(child.exitCode===null&&child.signalCode===null)child.kill('SIGKILL')}
  mock.closeAllConnections();mock.close()
  rmSync(root,{recursive:true,force:true})
 }
}
if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href){
 for(const adapter of ['kunavo','openai'])for(const mode of ['list','mixed','plain'])console.log(JSON.stringify(await testGateway(adapter,mode)))
}
