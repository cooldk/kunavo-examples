import {selectionInfo, bounds, cards, example, experiment, guide, models, report, selected, usd} from "./lab.mjs"
import {words} from "./copy.mjs"

const state = selected(location.search)
const lang = state.lang
const t = words(lang)
const byId = id => document.getElementById(id)
const n = value => new Intl.NumberFormat(lang).format(value)
const el = (name, text) => {
  const element = document.createElement(name)
  if (text !== undefined) element.textContent = text
  return element
}
const graphic = (tag, attrs) => {
  const node = document.createElementNS("http://www.w3.org/2000/svg", tag)
  for (const [k,v] of Object.entries(attrs)) node.setAttribute(k,String(v))
  return node
}
document.documentElement.lang = lang
document.title = t.title + " · OpenCode · Kunavo"
for (const node of document.querySelectorAll("[data-k]")) node.textContent=t[node.dataset.k]
const picker = byId("model")
const slider = byId("reads")
for (const id of models) {
  const option = el("option",id)
  option.value = id
  picker.append(option)
}

function draw() {
  const {model,reads} = state
  const {base,max} = bounds(model)
  const info = selectionInfo(model)
  byId("scope").textContent = t[info.kind].replace("{id}",info.rateID)
  picker.value = model
  slider.max = String(max)
  slider.value = String(reads)
  byId("count").textContent = n(reads)
  byId("rule").textContent = (cards[model].above ? t.boundary : t.flat).replace("{n}",n(base))
  const steps=experiment(model,reads)
  const chart=byId("chart"), table=byId("values")
  chart.replaceChildren()
  table.replaceChildren()
  const peak=Math.max(...steps.map(s=>Number(s.cost)))
  for(const item of steps) {
    const axis=el("div")
    axis.className="axis"
    axis.append(el("span",item.sample+" · "+t[item.sample]),el("strong",usd(item.cost)))
    const svg=graphic("svg",{viewBox:"0 0 1000 14",preserveAspectRatio:"none"})
    let x=0
    for (const [value,fill] of [[item.regular,"#146261"],[item.cached,"#df8547"],[item.generatedCost,"#7896e8"]]) {
      const width=Number(value)*1000/peak
      svg.append(graphic("rect",{x,y:0,width,height:14,fill}))
      x+=width
    }
    chart.append(axis,svg)
    const row=el("tr"), title=el("th",item.sample)
    title.setAttribute("scope","row")
    row.append(title)
    for(const v of [usd(item.cost),n(item.tokens.input),n(item.tokens.cache.read),n(item.prompt),item.high?t.long:t.standard]) row.append(el("td",v))
    table.append(row)
  }
  byId("difference").textContent="+"+usd(steps[1].cost-steps[0].cost)
  byId("why").textContent=steps[1].high?t.jump:t.same
  byId("move").textContent=t.move.replace("{n}",n(base))
  byId("setup").href=guide(lang,model)
  for(const a of document.querySelectorAll("nav a[lang]")){
    a.href="?"+new URLSearchParams({lang:a.lang,model,reads})
    if(a.lang===lang)a.setAttribute("aria-current","page")
  }
}
function save() {
  history.replaceState(null,"","?"+new URLSearchParams(state))
}
picker.addEventListener("change",()=>{
  state.model=picker.value
  state.reads=bounds(state.model).initial
  draw()
  save()
})
slider.addEventListener("input",()=>{state.reads=Number(slider.value);draw()})
slider.addEventListener("change",save)
byId("reset").addEventListener("click",()=>{
  state.model=example
  state.reads=bounds(example).initial
  draw()
  save()
})
byId("export").addEventListener("click",()=>{
  const a=el("a")
  const file=new Blob([report(state.model,state.reads)],{type:"text/csv;charset=utf-8"})
  const url=URL.createObjectURL(file)
  a.href=url
  a.download="opencode-"+state.model+"-cache.csv"
  document.body.append(a)
  a.click()
  a.remove()
  setTimeout(()=>URL.revokeObjectURL(url),5000)
})
draw()
byId("demo").hidden=false
