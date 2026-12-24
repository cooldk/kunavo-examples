/** Make the example chart from the same counters used by the calculator. */
import { example, experiment, asOf, usd } from "./lab.mjs"
const rows=experiment(example)
const max=Number(rows[1].cost)
const colors=["#196e68","#e18749","#708dd2"]
const svg=[
 '<svg xmlns="http://www.w3.org/2000/svg" width="1440" height="756" viewBox="0 0 1440 756">',
 '<title>Adding a cached input token and replacing an existing token have different costs</title>',
 '<rect width="1440" height="756" fill="#f8f8f1"/>',
 '<rect width="1440" height="11" fill="#196e68"/>'
]
function text(x,y,s,size=23,color="#132f35",bold=false,align="start",mono=false){
 const family=mono?"Menlo, monospace":"Helvetica Neue, Arial, sans-serif"
 svg.push(`<text x="${x}" y="${y}" font-family="${family}" text-anchor="${align}" fill="${color}" font-size="${size}" font-weight="${bold?"700":"400"}">${s}</text>`)
}
text(69,66,"OPENCODE   /   TOKEN COUNTERS",21,"#196e68",true)
text(1371,66,"GPT-6 Sol   •   USD per request",22,"#405f64",false,"end")
text(68,145,"When one cache read changes the entire price",56,"#10363c",true)
text(69,198,"Each sample has 2,000 generated tokens. The higher rate starts above 272,000 input tokens.",28,"#405f64")
for(const [i,row]of rows.entries()){
 const y=265+128*i
 const title=["Original request","Add one cache read","Replace one fresh token"][i]
 text(69,y+22,row.sample+"   "+title,26,"#102e36",true)
 text(69,y+60,row.prompt.toLocaleString("en-US")+" input tokens",23,"#587075")
 let x=484
 for(const [j,n]of [row.regular,row.cached,row.generatedCost].entries()){
  const width=625*Number(n)/max
  svg.push(`<rect x="${x}" y="${y}" width="${width}" height="46" fill="${colors[j]}"/>`)
  x+=width
 }
 text(1371,y+34,usd(row.cost),30,row.high?"#964317":"#143b3a",true,"end",true)
}
svg.push('<path d="M69 630 H1371" stroke="#afc3bf" stroke-width="2"/>')
for(const [i,s]of ["Fresh input","Cache reads","Output"].entries()){
 const x=[69,273,488][i]
 svg.push(`<rect x="${x}" y="674" width="22" height="22" rx="3" fill="${colors[i]}"/>`)
 text(x+34,693,s,22)
}
text(1371,693,"Simulated usage   /   Kunavo rates as of "+asOf,22,"#405f64",false,"end")
console.log([...svg,"</svg>"].join("\n"))
