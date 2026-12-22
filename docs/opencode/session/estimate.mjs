// Prices are USD per million tokens, expressed below as integer microdollars
// per million. All additions during billing use picodollars.
function micro(rate) {
  const price = Math.round(rate * 1e6);
  if (!Number.isFinite(rate) || price <= 0 || price / 1e6 !== rate) throw RangeError('rate');
  return BigInt(price);
}
export function compare(card, setup) {
  const {shared, prompt, reply, turns} = setup;
  for (const [v, min, max] of [[shared,0,2000000],[prompt,1,2000000],[reply,1,2000000],[turns,1,24]]) {
    if (!Number.isSafeInteger(v) || v < min || v > max) throw RangeError('value');
  }
  if (reply > card.output) throw RangeError('output');
  const initial = shared + prompt;
  let continuous = 0n, separate = 0n, history = 0, firstLong = null;
  const rows = [];
  function charge(input, rates) {
    return BigInt(input) * micro(rates[0]) + BigInt(reply) * micro(rates[1]);
  }
  const long = input => Boolean(card.above && input > card.above);
  const fresh = charge(initial,long(initial) ? card.high : card.base);
  for (let i=1; i<=turns; i++) {
    const input = initial + history;
    if (input + reply > card.context) {
      const error=new RangeError('context');
      error.turn=i;
      throw error;
    }
    const high=long(input);
    const cost=charge(input,high ? card.high : card.base);
    if (high && firstLong===null) firstLong=i;
    rows.push({turn:i, input, history, high, cost});
    continuous+=cost;
    separate+=fresh;
    history+=prompt+reply;
  }
  return {rows, firstLong, continuous, separate, fresh};
}
export function usd(value) {
  // At most six decimal places in the summary. Mark very small positive amounts.
  if (value > 0n && value < 1000000n) return '<$0.000001';
  const rounded=(value+500000n)/1000000n;
  const cents=(rounded%1000000n).toString().padStart(6,'0');
  return '$'+(rounded/1000000n).toString()+'.'+cents.slice(0,2)+cents.slice(2).replace(/0+$/,'');
}
export function outbound(lang,id,route) {
  if(!['zh','en','pt-BR','ja'].includes(lang) || !/^[a-z0-9-]{1,56}$/.test(id)) throw RangeError('selector');
  const guide=route!=='price';
  const url=new URL((lang==='en'?'':lang+'/')+(guide?'docs/integrations/opencode':'models/'+id),'https://kunavo.com/');
  url.search=new URLSearchParams({utm_source:'github_pages',utm_medium:'referral',utm_campaign:route==='setup'?'oc_setup_1522':'oc_sessions_1522',utm_content:route+'_'+lang+'_'+id});
  return url.href;
}
