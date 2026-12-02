import * as warp from "./warp.mjs";
import * as cache from "./cache.mjs";
import * as mixed from "./mixed.mjs";
export const chapters={warp,cache,mixed};
export const cases=Object.entries(chapters).flatMap(([lab,c])=>c.fixtures.map(f=>({...f,lab})));
export const expected=f=>chapters[f.lab].expected(f);
export const program=f=>chapters[f.lab].program(f);
// Keep setup and the launch intact; replace just the kernel body with a safe
// non-writing placeholder. The trusted reference must never enter learner code.
export function blankProgram(f){
  const source=program(f);
  const marker=source.indexOf("\n@cuda.jit\n");
  const end=source.indexOf("\nn = ",marker);
  if(marker<0||end<0)throw Error("Missing kernel anchors");
  const headerEnd=source.indexOf("\n",source.indexOf("\ndef ",marker)+1);
  return source.slice(0,headerEnd)+"\n    # Write your guarded kernel here.\n    pass\n"+source.slice(end);
}
// Mount in an existing host container. No execution or completion state is
// invented; the production integrator supplies the actual editor and runner.
// Each row is a snapshot from the stated model, not a GPU trace.
export function mountModel(root,lab){
  const c=chapters[lab];if(!c)throw Error("Unknown chapter");
  const doc=root.ownerDocument;
  function element(tag,value,parent){const e=doc.createElement(tag);if(value!==undefined)e.textContent=value;parent.append(e);return e;}
  root.replaceChildren();
  element("h3","Explore the calculated model",root);
  element("p","Choose a case. Predict the next row, then step to reveal it. This is not a hardware trace.",root);
  const choices=element("div",undefined,root);choices.setAttribute("role","group");choices.setAttribute("aria-label","Model case");
  const question=element("p","",root);question.hidden=true;
  const controls=element("div",undefined,root);controls.setAttribute("role","group");controls.setAttribute("aria-label","Model steps");
  const button=(parent,label,action)=>{const b=element("button",label,parent);b.type="button";b.style.minHeight="44px";b.addEventListener("click",action);return b;};
  let scenario=0,index=-1,rows=c.scenarios[0].rows();
  const choiceButtons=c.scenarios.map((s,i)=>button(choices,s.label,()=>{scenario=i;rows=s.rows();index=-1;render();}));
  const prev=button(controls,"Previous",()=>{index=Math.max(-1,index-1);render();});
  const next=button(controls,"Next",()=>{index=Math.min(rows.length-1,index+1);render();});
  button(controls,"Reset",()=>{index=-1;render();});
  const status=element("p","",root);status.setAttribute("role","status");
  const table=element("table",undefined,root);table.style.width="100%";table.style.tableLayout="fixed";
  const caption=element("caption","Current model step",table);
  const body=element("tbody",undefined,table);
  const value=v=>v===null?"None":Array.isArray(v)?v.length?v.map(value).join(", "):"None":String(v);
  const rowLabels={originalFP32Total:"Original FP32 total",roundedFP32Total:"Rounded-input FP32 total",hypotheticalFP16Total:"Hypothetical FP16 total"};
  function render(){
    choiceButtons.forEach((b,i)=>b.setAttribute("aria-pressed",String(i===scenario)));
    prev.setAttribute("aria-disabled",String(index<0));next.setAttribute("aria-disabled",String(index===rows.length-1));
    status.textContent=index<0?"Before first step. Make your prediction.":("Step "+(index+1)+" of "+rows.length);
    if(index>=0&&lab==="warp"){const shown=rows.slice(0,index+1);const issued=shown.filter(r=>r.issued!==null).length;status.textContent+=" · Issued "+issued+" · Unused "+(shown.length-issued);}
    question.textContent=c.scenarios[scenario].question??"";question.hidden=!question.textContent;
    caption.textContent=c.scenarios[scenario].label;
    body.replaceChildren();
    if(index<0){const tr=element("tr",undefined,body);element("td","No row revealed yet.",tr);return;}
    for(const [key,v] of Object.entries(rows[index])){
      const tr=element("tr",undefined,body),th=element("th",rowLabels[key]??key.replace(/([A-Z])/g," $1"),tr);th.scope="row";th.style.overflowWrap="anywhere";
      const td=element("td",value(v),tr);td.style.overflowWrap="anywhere";
    }
  }
  render();
  return ()=>root.replaceChildren();
}
