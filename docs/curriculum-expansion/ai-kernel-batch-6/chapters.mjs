import * as mma from "./mma.mjs";
import * as gemm from "./gemm.mjs";
import * as attention from "./attention.mjs";
import * as kvCache from "./kv-cache.mjs";
import * as routing from "./routing.mjs";
import {blank,close} from "./common.mjs";
export {close};
export const chapters={mma,gemm,attention,"kv-cache":kvCache,routing};
export const cases=Object.entries(chapters).flatMap(([lab,c])=>c.fixtures.map(f=>({...f,lab})));
export const probes=[]; // no repeat of known unsupported features, no new MMA intrinsic claim
export const expected=f=>chapters[f.lab].expected(f);
export const program=f=>chapters[f.lab].program(f);
export const blankProgram=f=>blank(program(f));
export function mountModel(root,lab){
 const c=chapters[lab];if(!c)throw Error("Unknown chapter");
 const doc=root.ownerDocument;
 function el(tag,text,parent){const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;parent.append(e);return e;}
 root.replaceChildren();
 el("h3","Calculated model",root);
 el("p","Stated teaching assumptions, not a GPU trace. Predict before revealing.",root);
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
     const row=el("tr",undefined,body),th=el("th",key,row);th.scope="row";th.style.overflowWrap="anywhere";
     const td=el("td",format(v),row);td.style.overflowWrap="anywhere";
   }
 }
 render();
 return ()=>root.replaceChildren();
}
