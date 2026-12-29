import {observed} from './observed.mjs'
export const languages=['en','zh','ko','pt-BR']
export const scenarios=['slow','ready','missing','ok']
export function state(lang,example) {
  const language=languages.includes(lang)?lang:'en'
  const key=scenarios.includes(example)?example:'slow'
  const destination=new URL('https://kunavo.com/'+(language==='en'?'':language+'/')+'docs/integrations/opencode')
  destination.search=new URLSearchParams({utm_source:'github_pages',utm_medium:'referral',utm_campaign:'oc_270_0030',utm_content:language})
  return {language,key,rows:observed.states[key],setup:destination.href}
}
