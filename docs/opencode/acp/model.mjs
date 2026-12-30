import {traces} from './traces.mjs'
export const languages=['en','zh','ko','pt-BR']
export const delays=[0,270,500,740]
export const runs=[1,2,3]
export function select(lang,wait,repeat){
 const language=languages.includes(lang)?lang:'en'
 const delay=delays.find(ms=>String(ms)===String(wait))??500
 const run=runs.find(n=>String(n)===String(repeat))??1
 const trace=traces.filter(t=>t.delay===delay)[run-1]
 const timeline=[
  {ms:trace.get_ms,label:'GET /v1/models'},
  {ms:trace.sent_ms,label:'HTTP 200'},
  ...trace.events.map(e=>({...e,label:e.event==='initial'?'session/new':e.event}))
 ].sort((a,b)=>a.ms-b.ms)
 const setup=new URL('https://kunavo.com/'+(language==='en'?'':language+'/')+'docs/integrations/opencode')
 setup.search=new URLSearchParams({utm_source:'github_pages',utm_medium:'referral',utm_campaign:'oc_acp_0030',utm_content:language})
 const first=trace.events[0],hit=trace.events.find(e=>e.found)
 return {language,delay,run,timeline,setup:setup.href,lag:hit?hit.ms-first.ms:null,initial:first.found}
}
