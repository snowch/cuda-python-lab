import * as mma from "./mma.mjs";
import * as gemm from "./gemm.mjs";
import * as attention from "./attention.mjs";
import * as kvCache from "./kv-cache.mjs";
import * as routing from "./routing.mjs";
import {blank,close} from "./common.mjs";
export {close};
export const chapters={mma,gemm,attention,"kv-cache":kvCache,routing};
export const cases=Object.entries(chapters).flatMap(([lab,c])=>c.fixtures.map(f=>({...f,lab})));
// Explicit integration contract: pending is not accepted or executable.
export const capability=Object.freeze({
 mma:"browser-functional",gemm:"browser-functional",attention:"browser-functional",
 "kv-cache":"browser-functional",routing:"browser-functional"
});
export const browserCases=cases.filter(f=>capability[f.lab]==="browser-functional");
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
 if(capability[lab]==="calculated-only"){
   el("p","Calculated model only: browser CUDA execution is unavailable because verified attempts returned incorrect results. Optional GPU reference source is unverified on native hardware.",root);
 }
 const choices=el("div",undefined,root);choices.setAttribute("role","group");choices.setAttribute("aria-label","Model case");
 const question=el("p","",root);
 const controls=el("div",undefined,root);controls.setAttribute("role","group");controls.setAttribute("aria-label","Model steps");
 const button=(parent,label,action)=>{const b=el("button",label,parent);b.type="button";b.style.minHeight="44px";b.style.minWidth="44px";b.style.maxWidth="100%";b.addEventListener("click",action);return b;};
 let scenario=0,index=-1,rows=c.scenarios[0].rows(),checked=false;
 const buttons=c.scenarios.map((s,i)=>button(choices,s.label,()=>{scenario=i;index=-1;rows=s.rows();clearAnswer();render();}));
 const prev=button(controls,"Previous",()=>{index=Math.max(-1,index-1);render();});
 const next=button(controls,"Next",()=>{if(c.scenarios[scenario].check&&!checked)return;index=Math.min(rows.length-1,index+1);render();});
 button(controls,"Reset",()=>{index=-1;clearAnswer();render();});
 const challenge=el("div",undefined,root);challenge.hidden=true;
 const label=el("label","",challenge),labelText=el("span","Predicted final output (3 decimal places) ",label);
 const answer=el("input",undefined,label);answer.type="text";answer.inputMode="decimal";
 Object.assign(answer.style,{minHeight:"44px",maxWidth:"100%",boxSizing:"border-box",width:"12ch",font:"inherit"});
 const check=button(challenge,"Check answer",()=>{
   checked=Boolean(c.scenarios[scenario].check?.(answer.value));
   if(!checked)index=-1;
   feedback.textContent=checked?"Correct. Next reveals the calculated steps.":(c.scenarios[scenario].wrongFeedback??"Not yet. Ignore masked keys, shift by the largest valid score and divide the weighted numerator by the sum.");
   render();
 });
 const feedback=el("p","",challenge);feedback.setAttribute("aria-live","polite");
 function clearAnswer(){checked=false;answer.value="";feedback.textContent="";}
 answer.addEventListener("input",()=>{checked=false;index=-1;feedback.textContent="";render();});
 const status=el("p","",root);status.setAttribute("role","status");
 const tileView=el("div",undefined,root);tileView.setAttribute("aria-label","MMA tile coordinates");tileView.hidden=true;
 const table=el("table",undefined,root);table.dataset.modelSummary="true";table.style.width="100%";table.style.tableLayout="fixed";
 const caption=el("caption","",table),body=el("tbody",undefined,table);
 if(capability[lab]==="calculated-only"){
   const reference=el("details",undefined,root);
   const summary=(label,parent)=>{const item=el("summary",label,parent);Object.assign(item.style,{minHeight:"44px",minWidth:"44px",boxSizing:"border-box",paddingBlock:"8px",cursor:"pointer"});return item;};
   summary("Optional unverified GPU reference source",reference);
   el("p","For study outside the browser. No native correctness or execution claim. The held-out learner body is blank.",reference);
   for(const [name,source] of [["Worked reference",program({...c.fixtures[0],lab})],["Held-out learner source",blankProgram({...c.fixtures.at(-1),lab})]]){
     const d=el("details",undefined,reference);summary(name,d);
     const pre=el("pre",source,d);Object.assign(pre.style,{maxWidth:"100%",overflowX:"auto",whiteSpace:"pre"});
   }
 }
 const format=v=>v===null?"None":typeof v==="boolean"?(v?"Yes":"No"):Array.isArray(v)?v.map(format).join(", "):typeof v==="number"?String(Number(v.toFixed(6))):String(v);
 function renderTile(tile){
   tileView.replaceChildren();tileView.hidden=!tile;
   if(!tile)return;
   const {a,b,k,before,after}=tile;
   el("p","k = "+k+". * marks selected operand cells; → marks the accumulator coordinate traced below.",tileView);
   const grid=el("div",undefined,tileView);
   Object.assign(grid.style,{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,130px),1fr))",gap:"8px"});
   function matrixTable(name,values,selected,mark){
     const t=el("table",undefined,grid);Object.assign(t.style,{width:"100%",tableLayout:"fixed",borderCollapse:"collapse",fontSize:"0.875rem"});
     el("caption",name,t);const head=el("thead",undefined,t),hr=el("tr",undefined,head);
     el("th","r/c",hr);
     values[0].forEach((_,j)=>{const th=el("th",String(j),hr);th.scope="col";});
     const tb=el("tbody",undefined,t);
     values.forEach((row,i)=>{
       const tr=el("tr",undefined,tb),th=el("th",String(i),tr);th.scope="row";
       row.forEach((v,j)=>{
         const active=selected(i,j),td=el("td",format(v)+(active?" "+mark:""),tr);
         td.dataset.coordinate=i+","+j;
         td.dataset.value=String(v);
         td.dataset.selected=String(active);
         Object.assign(td.style,{border:"1px solid currentColor",padding:"3px",textAlign:"center",overflowWrap:"anywhere"});
         if(active){td.style.fontWeight="bold";td.style.outline="2px solid currentColor";td.style.outlineOffset="-2px";}
         td.setAttribute("aria-label",name+"["+i+","+j+"] = "+v+(active?", selected":""));
       });
     });
   }
   matrixTable("A",a,(_i,j)=>j===k,"*");
   matrixTable("B",b,(i,_j)=>i===k,"*");
   matrixTable("Prior D",before,(i,j)=>i===0&&j===0,"→");
   matrixTable("Updated D",after,(i,j)=>i===0&&j===0,"→");
   el("p","D[0,0]: "+before[0][0]+" + A[0,"+k+"] ("+a[0][k]+") × B["+k+",0] ("+b[k][0]+") = "+after[0][0]+". Every output cell updates using its row and column.",tileView);
 }
 function render(){
   buttons.forEach((b,i)=>b.setAttribute("aria-pressed",String(i===scenario)));
   prev.setAttribute("aria-disabled",String(index<0));challenge.hidden=!c.scenarios[scenario].check;challenge.inert=challenge.hidden;answer.disabled=challenge.hidden;check.disabled=challenge.hidden;next.disabled=Boolean(c.scenarios[scenario].check&&!checked);next.setAttribute("aria-disabled",String(next.disabled||index===rows.length-1));
   question.textContent=c.scenarios[scenario].question;
   labelText.textContent=c.scenarios[scenario].answerLabel??"Predicted final output (3 decimal places) ";
   answer.inputMode=c.scenarios[scenario].inputMode??"decimal";
   answer.style.width=c.scenarios[scenario].check&&lab==="kv-cache"?"24ch":"12ch";
   status.textContent=index<0?"Before first step. Make your prediction.":"Step "+(index+1)+" of "+rows.length;
   caption.textContent=c.scenarios[scenario].label;
   body.replaceChildren();
   renderTile(index<0?null:rows[index].tile);
   if(index<0){const row=el("tr",undefined,body);el("td","No row revealed yet.",row);return;}
   for(const [key,v] of Object.entries(rows[index])){
     if(key==="tile")continue;
     const row=el("tr",undefined,body),th=el("th",key,row);th.scope="row";th.style.overflowWrap="anywhere";
     const td=el("td",format(v),row);td.style.overflowWrap="anywhere";
   }
 }
 render();
 return ()=>root.replaceChildren();
}
