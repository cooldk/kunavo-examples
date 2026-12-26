// The lab only renders saved observations. The real OpenCode run uses an isolated mock.
export const languages=['en','zh','ko','pt-BR']
export const options=['default','override','badpath','static','custom-404','off']
export const builtin={'1.19.6':{name:'1.19.6',count:16,flag:'--refresh',available:false,command:'opencode models kunavo'},'2.6.7':{name:'2.6.7',count:23,flag:'--standalone',available:true,command:'opencode models --standalone'}}
const expected=['gatewaylab/lab-extra','gatewaylab/lab-model']
export function scenario(key){
 if(!options.includes(key))throw new RangeError('Unknown sample')
 const root=key==='override',failed=key==='badpath'||key==='custom-404',off=key==='off'
 const fixed=off||key==='static'||key==='custom-404'
 const provider={name:'Gateway Lab',package:'@opencode/ai/providers/openai-compatible',settings:{baseURL:'http://127.0.0.1:8080/openai/v1'}}
 if(!off)provider.discovery=root?{format:'openai',path:'/models'}:{format:'openai'}
 if(fixed)provider.models={custom:{modelID:'custom-name'}}
 const configured=fixed?['gatewaylab/custom']:[]
 const discovered=off||failed?[]:[...expected]
 return {
  config:{providers:{gatewaylab:provider}},
  request:off?null:root?'/models':'/openai/v1/models',
  http:off?null:failed?404:200,
  status:0, configured, discovered, rows:[...configured,...discovered]
 }
}
export function target(lang){
 if(!languages.includes(lang))throw new RangeError('Unknown locale')
 const path=(lang==='en'?'':'/'+lang)+'/models/gpt-6-2-sol'
 const u=new URL(path,'https://kunavo.com')
 u.search=new URLSearchParams({utm_source:'github_pages',utm_medium:'referral',utm_campaign:'oc_discovery_0409',utm_content:lang})
 return u.href
}
