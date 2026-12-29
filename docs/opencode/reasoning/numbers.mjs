import {price,usd} from '../cache/cost.js'
export function simulate(input,reasoning){
 if(![272000,272001].includes(input)||!Number.isInteger(reasoning)||reasoning<0||reasoning>2000||reasoning%2)throw RangeError('unexpected selection')
 const visible=2000-reasoning
 const step=(tokens,pieces)=>price('gpt-6-2-sol',{input:tokens-100000/pieces,output:visible/pieces,reasoning:reasoning/pieces,cache:{read:100000/pieces,write:0}})
 const one=step(input,1),a=step(Math.ceil(input/2),2),b=step(Math.floor(input/2),2)
 return {visible,reasoning,one:usd(one.cost),two:usd(a.cost+b.cost),high:one.high,parts:[a.prompt,b.prompt]}
}
