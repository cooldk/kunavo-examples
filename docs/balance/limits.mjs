// Synthetic whole-dollar fixture. All arithmetic is in integer cents.
export const presets = Object.freeze({
  key: {held:400,key:300,group:800,account:null},
  group: {held:400,key:800,group:200,account:1100},
  holds: {held:1200,key:800,group:null,account:900},
  paused: {held:400,key:0,group:null,account:null},
  missing: {held:400,key:800,account:null}
});
export const fields = ['available','key','group','account'];
export const wallet = 1400;
const valid = value => Number.isSafeInteger(value) && value >= 0;

export function snapshot(preset,held) {
  if (!Object.hasOwn(presets,preset) || !valid(held) || held>wallet) throw RangeError('Invalid fixture');
  const pick = presets[preset];
  const cap = value => value===null ? null : {remaining_usd:value/100};
  const api_key = {monthly_limit:cap(pick.key)};
  if(preset==='paused')api_key.monthly_limit.limit_usd=0;
  if(Object.hasOwn(pick,'group'))api_key.group_monthly_limit=cap(pick.group);
  return {object:'balance',balance_usd:wallet/100,reserved_usd:held/100,
    available_usd:(wallet-held)/100,api_key,account:{monthly_cap:cap(pick.account)}};
}

// In the example only, null means explicitly uncapped. Missing or invalid is unknown.
// Production amounts can have more precision. Do not use this lab for live approval.
export function compare(data,estimate) {
  if(!valid(estimate)||estimate<1)throw RangeError('Use positive integer cents');
  function cents(v) {
    if(!Number.isFinite(v)||v<0||v>Number.MAX_SAFE_INTEGER/100)return undefined;
    const c=Math.round(v*100);
    return c/100===v?c:undefined;
  }
  const ceiling = v=>v===null?null:cents(v?.remaining_usd);
  const values={available:cents(data?.available_usd),key:ceiling(data?.api_key?.monthly_limit),
    group:ceiling(data?.api_key?.group_monthly_limit),account:ceiling(data?.account?.monthly_cap)};
  const unknown=fields.filter(key=>values[key]===undefined);
  const short=fields.filter(key=>valid(values[key])&&values[key]<estimate);
  const known=fields.map(k=>values[k]).filter(valid);
  const least=known.length?Math.min(...known):undefined;
  const limiting=fields.filter(k=>least!==undefined&&values[k]===least);
  const result=short.length?'short':unknown.length?'uncertain':least===estimate?'equal':'within';
  return {values,unknown,short,limiting,result,least};
}
