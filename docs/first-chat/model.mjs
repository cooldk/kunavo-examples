import {rates} from './rates.mjs'
export const clients=['deepchat','cc-router']
export const languages=['en','zh','ja','ko']
export const display={deepchat:'DeepChat', 'cc-router':'cc-router'}
export const options=client=>rates.filter(r=> client==='deepchat'||r.id.startsWith('claude-'))
// No referrer text is retained or sent. Only recognize an exact editorial origin.
export function fromReview(value){
  try{
    const u=new URL(value)
    return !u.username&&!u.password&&['https://tsukuttayo.com','https://www.tsukuttayo.com'].includes(u.origin)
  }catch{return false}
}
export function selection(client,lang,id,review=false){
  const app=clients.includes(client)?client:'deepchat'
  const locale=languages.includes(lang)?lang:'en'
  const rate=options(app).find(r=>r.id===id)??rates[0]
  const deep=app==='deepchat'
  const suffix=review===true?'jp':'first'
  const campaign=(deep?'dc_':'cc_')+suffix+'_2136'
  const origin=review===true?'tsukuttayo.com':'github_pages'
  function destination(path,tag,extra={}){
    const u=new URL('https://kunavo.com'+(locale==='en'?'':'/'+locale)+path)
    u.search=new URLSearchParams({...extra,utm_source:origin,utm_medium:'referral',utm_campaign:campaign,utm_content:locale+'_'+tag})
    return u.href
  }
  return {app,locale,rate,campaign,
    signup:destination('/app/signup','start',{intent:'tool',model:rate.id}),
    start:destination('/docs/quickstart','check'),
    login:destination('/app/login','existing'),
    docs:destination(deep?'/docs/chat':'/docs/messages','api'),
    billing:destination('/docs/billing','terms'),
    path:deep?'/v1/chat/completions':'/v1/messages',
    base:deep?'https://api.kunavo.com/v1':'https://api.kunavo.com',
    source:deep?'https://github.com/ThinkInAIXYZ/deepchat/releases/tag/v1.2.1':'https://github.com/finch-xu/cc-router-community/blob/main/PLUGINS.en.md',
    example:'https://github.com/cooldk/kunavo-examples/tree/main/'+(deep?'deepchat-routing':'cc-router-kunavo')}
}
// Units of 0.0000001 USD. Rates in this fixture have at most one decimal place.
export function project(id,user,reply,turns,history){
  const rate=rates.find(r=>r.id===id)
  if(!rate || typeof history!=='boolean' || ![user,reply,turns].every(Number.isSafeInteger) ||
    user<1||user>8000||reply<1||reply>4000||turns<1||turns>10)throw RangeError('Outside the sample range')
  const charge=(n,r)=>n*Math.round(r*10)
  const rows=Array.from({length:turns},(_,n)=>{
    const past=history?(user+reply)*n:0
    const input=user+past
    return {past,input,output:reply,units:charge(input,rate.input)+charge(reply,rate.output)}
  })
  const sum=key=>rows.reduce((total,r)=>total+r[key],0)
  return {rows,input:sum('input'),output:sum('output'),past:sum('past'),units:sum('units'),separate:turns*rows[0].units}
}
export const money=units=>'$'+(units/1e7).toFixed(7).replace(/0+$/,'').replace(/\.$/,'')
