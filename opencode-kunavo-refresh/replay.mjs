// Linux arm64 fixture. Only mount the reviewed inputs in a network-disabled container.
import { createHash } from 'node:crypto'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { execFile } from 'node:child_process'
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { promisify } from 'node:util'
import { networkInterfaces } from 'node:os'
import { strict as assert } from 'node:assert'

const digests = {
  '1.19.6': '0dc19cfbfaa07fbde5a8b574aab2319e898e2215a138618d7a7bd41ae7dee567',
  '2.7.0': 'e29b27b0ac43d013952c163ad1162c5fed9cf1f5155ecb4dfa66bc3d4321458e'
}
const wanted = ['claude-opus-5-6','claude-sonnet-5-6','gpt-6-3-astra']
const run = promisify(execFile)
if (process.platform !== 'linux' || process.arch !== 'arm64' ||
    Object.values(networkInterfaces()).flat().some(row => !row.internal)) {
  throw Error('Use a Linux arm64 container with only loopback networking.')
}
const read = file => readFileSync(new URL('./'+file,import.meta.url))
const sha = bytes => createHash('sha256').update(bytes).digest('hex')
const only = id => line => line.startsWith(id+'/')
function configuration(legacy) {
  const settings = {baseURL:'https://api.kunavo.com/v1',apiKey:'{env:KUNAVO_API_KEY}'}
  const models = Object.fromEntries(wanted.map(id => [id,legacy?{name:id}:{modelID:id}]))
  const route = legacy
    ? {name:'Kunavo local', npm:'@ai-sdk/openai-compatible', options:settings, models}
    : {name:'Kunavo local', package:'@opencode/ai/providers/openai-compatible', settings, models}
  return {[legacy?'provider':'providers']:{'kunavo-local':route}}
}

for (const [version, digest] of Object.entries(digests)) {
  const legacy = version==='1.19.6'
  const cli = new URL('./'+version,import.meta.url).pathname
  assert.equal(sha(read(version)),digest,'Unexpected binary for '+version)
  const input = read(legacy?'v1.json':'v2.json')
  const data = JSON.parse(input)
  const provider = data.kunavo ?? data
  assert.equal(provider.id,'kunavo')
  const snapshot = JSON.stringify({kunavo:provider})
  const args = legacy?['models','kunavo']:['models','--standalone']
  for (const scenario of ['bundle','snapshot','manual','http-200','http-503']) {
    const home = mkdtempSync('/tmp/model-comparison-')
    const env = {PATH:'/usr/local/bin:/usr/bin:/bin',TERM:'dumb',LANG:'C.UTF-8',NO_COLOR:'1',
      KUNAVO_API_KEY:'fixture-only'}
    const gets = []
    let server
    try {
      for (const key of ['HOME','TMPDIR','XDG_CONFIG_HOME','XDG_CACHE_HOME','XDG_STATE_HOME','XDG_DATA_HOME']) {
        env[key]=join(home,key)
        mkdirSync(env[key])
      }
      const cwd=join(home,'work')
      mkdirSync(cwd)
      for (const flag of 'AUTOUPDATE DEFAULT_PLUGINS CLAUDE_CODE EXTERNAL_SKILLS SHARE LSP_DOWNLOAD MOTD'.split(' ')) {
        env['OPENCODE_DISABLE_'+flag]='1'
      }
      if (scenario==='snapshot') {
        env.OPENCODE_MODELS_PATH=join(home,'catalog.json')
        writeFileSync(env.OPENCODE_MODELS_PATH,snapshot)
      }
      if (scenario==='manual') {
        const example=read(legacy?'v1.example.json':'v2.example.json')
        assert.deepEqual(JSON.parse(example),configuration(legacy))
        writeFileSync(join(cwd,'opencode.json'),example)
      }
      const http=scenario.startsWith('http-')
      if (!http || legacy) env.OPENCODE_DISABLE_MODELS_FETCH='1'
      if (http) {
        server=createServer((req,res)=>{
          gets.push({method:req.method,path:req.url,hasAuth:!!req.headers.authorization})
          const ok=scenario==='http-200'
          res.writeHead(ok?200:503,{'content-type':'application/json'})
          res.end(ok?snapshot:'{"message":"test error"}')
        })
        server.listen(0,'127.0.0.1')
        await once(server,'listening')
        env.OPENCODE_MODELS_URL='http://127.0.0.1:'+server.address().port
      }
      const command = legacy && http?[...args,'--refresh']:legacy && scenario==='manual'?['models']:args
      const {stdout,stderr} = await run(cli,command,{cwd,env,timeout:45000,maxBuffer:2_000_000})
      const names = stdout.split(/\r?\n/).map(line=>line.trim())
      const selected = names.filter(only('kunavo'))
      const local = names.filter(only('kunavo-local'))
      if (http) {
        assert(gets.length>0)
        assert(gets.every(g=>g.method==='GET' && !g.hasAuth))
      }
      const record={version,scenario,source:sha(input),listed:selected.length,
        requested:wanted.filter(id=>selected.includes('kunavo/'+id)),
        local:wanted.filter(id=>local.includes('kunavo-local/'+id)),
        refreshMessage:(stdout+stderr).includes('Models cache refreshed'),requests:gets.length}
      if (scenario==='manual') assert.deepEqual(record.local,wanted)
      console.log(JSON.stringify(record))
    } finally {
      if(server){server.closeAllConnections();server.close()}
      rmSync(home,{recursive:true,force:true})
    }
  }
}
