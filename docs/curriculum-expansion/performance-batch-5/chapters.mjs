import * as registers from "./registers.mjs";
import * as primitives from "./primitives.mjs";
import * as streams from "./streams.mjs";
import * as benchmark from "./benchmark.mjs";
import * as roofline from "./roofline.mjs";

export const chapters={registers,primitives,streams,benchmark,roofline};
export const cases=Object.entries(chapters).flatMap(([lab,c])=>c.fixtures.map(f=>({...f,lab})));
export const probes=primitives.probes;
export const expected=f=>f.probe?{oracle:f.reference,observed:f.reference}:chapters[f.lab].expected(f);
export const program=f=>f.probe?f.source:chapters[f.lab].program(f);
export function blankProgram(f){
  if(f.probe)throw Error("Probe is not a learner task");
  const source=program(f), marker=source.indexOf("\n@cuda.jit\n");
  const end=source.indexOf("\nn = ",marker);
  const headerEnd=source.indexOf("\n",source.indexOf("\ndef ",marker)+1);
  if(marker<0||end<0||headerEnd<0||headerEnd>=end)throw Error("Missing kernel anchors");
  return source.slice(0,headerEnd)+"\n    # Write the bounded kernel here.\n    pass\n"+source.slice(end);
}
const labels={
  registerSlots:"Register slots",threadsPerGroup:"Threads per group",registersPerThread:"Registers per thread",
  slotsPerGroup:"Slots per group",residentGroups:"Resident groups",unusedSlots:"Unused slots",
  peakLive:"Peak live values",extraLocations:"Extra locations needed",
  startTick:"Start (ticks)",endTick:"End (ticks)",reuseAAtTick5:"Reuse A at tick 5?",
  positiveCount:"Positive count",producerReadyTick:"Producer ready (ticks)",consumerStartTick:"Consumer starts (ticks)",dependencySatisfied:"Dependency satisfied?",
  samplesMs:"Samples (ms)",medianMs:"Median (ms)",minMs:"Minimum (ms)",maxMs:"Maximum (ms)",
  flops:"FLOPs",usefulBytes:"Useful bytes",intensityFLOPPerByte:"Intensity (FLOP/byte)",
  bandwidthGBPerS:"Bandwidth (GB/s)",peakGFLOPPerS:"Compute peak (GFLOP/s)",ridgeFLOPPerByte:"Ridge (FLOP/byte)",
  memoryCeilingGFLOPPerS:"Bandwidth ceiling (GFLOP/s)",roofGFLOPPerS:"Roof (GFLOP/s)"
};
export function mountModel(root,lab){
 const c=chapters[lab];if(!c)throw Error("Unknown chapter");
 const doc=root.ownerDocument;
 function el(tag,text,parent){const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;parent.append(e);return e;}
 root.replaceChildren();
 el("h3","Calculated model",root);
 el("p",lab==="benchmark"?"Illustrative samples, not measured hardware. Predict before revealing.":"Stated teaching assumptions, not a GPU trace. Predict before revealing.",root);
 const choices=el("div",undefined,root);choices.setAttribute("role","group");choices.setAttribute("aria-label","Model case");
 const question=el("p","",root);
 const controls=el("div",undefined,root);controls.setAttribute("role","group");controls.setAttribute("aria-label","Model steps");
 const button=(parent,label,action)=>{const b=el("button",label,parent);b.type="button";b.style.minHeight="44px";b.style.minWidth="44px";b.style.maxWidth="100%";b.addEventListener("click",action);return b;};
 let scenario=0,index=-1,rows=c.scenarios[0].rows();
 const buttons=c.scenarios.map((s,i)=>button(choices,s.label,()=>{scenario=i;index=-1;rows=s.rows();render();}));
 const prev=button(controls,"Previous",()=>{index=Math.max(-1,index-1);render();});
 const next=button(controls,"Next",()=>{index=Math.min(rows.length-1,index+1);render();});
 button(controls,"Reset",()=>{index=-1;render();});
 const status=el("p","",root);status.setAttribute("role","status");
 const table=el("table",undefined,root);table.style.width="100%";table.style.tableLayout="fixed";
 const caption=el("caption","",table),body=el("tbody",undefined,table);
 const format=v=>v===null?"None":typeof v==="boolean"?(v?"Yes":"No"):Array.isArray(v)?v.map(format).join(", "):typeof v==="number"?String(Number(v.toFixed(6))):String(v);
 function render(){
   buttons.forEach((b,i)=>b.setAttribute("aria-pressed",String(i===scenario)));
   prev.setAttribute("aria-disabled",String(index<0));next.setAttribute("aria-disabled",String(index===rows.length-1));
   question.textContent=c.scenarios[scenario].question;
   status.textContent=index<0?"Before first step. Make your prediction.":"Step "+(index+1)+" of "+rows.length;
   caption.textContent=c.scenarios[scenario].label;
   body.replaceChildren();
   if(index<0){const row=el("tr",undefined,body);el("td","No row revealed yet.",row);return;}
   for(const [key,v] of Object.entries(rows[index])){
     const row=el("tr",undefined,body),th=el("th",labels[key]??key.replace(/([A-Z])/g," $1"),row);th.scope="row";th.style.overflowWrap="anywhere";
     const td=el("td",format(v),row);td.style.overflowWrap="anywhere";
   }
 }
 render();
 return ()=>root.replaceChildren();
}
