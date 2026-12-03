// Isolated adapter following the existing batch-5/6 mountModel contract.
// No alternate CUDA executor and no production route or persistence changes.
import * as instructions from "./instructions.mjs";
import * as atomic from "./atomic-ordering.mjs";
import * as lifetimes from "./lifetimes.mjs";
import * as graphs from "./graphs.mjs";
export const chapters={instructions,atomic,lifetimes,graphs};
export const capability=Object.freeze({instructions:"functional-pending",atomic:"calculated-only",lifetimes:"functional-pending",graphs:"calculated-only"});
export const cases=["instructions","lifetimes"].flatMap(lab=>chapters[lab].fixtures.map(f=>({...f,lab})));
export const expected=f=>chapters[f.lab].expected(f);
export const program=f=>chapters[f.lab].program(f);
export const blankProgram=f=>chapters[f.lab].program(f,true);
export const browserCases=cases.flatMap(f=>f.id==="held-out"?[f,{...f,id:"blank",blank:true}]:[f]);
export const executionSource=f=>f.blank?blankProgram(f):program(f);
export function executionExpected(f){
 const x=expected(f);
 if(!f.blank)return x;
 const fill=a=>Array.isArray(a)?a.map(fill):-9999;
 return {oracle:x.oracle,observed:{...x.oracle,out:fill(x.oracle.out)}};
}
export const routes={instructions:"mastery-instruction-dependencies",atomic:"mastery-atomic-ordering",lifetimes:"mastery-buffer-lifetimes",graphs:"mastery-graph-replay"};
export function mountModel(root,lab){
 const c=chapters[lab];if(!c)throw Error("Unknown chapter");
 const doc=root.ownerDocument;
 function el(tag,text,parent){const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;parent.append(e);return e;}
 function button(parent,label,action){const b=el("button",label,parent);b.type="button";Object.assign(b.style,{minWidth:"44px",minHeight:"44px",maxWidth:"100%",whiteSpace:"normal",overflowWrap:"anywhere",font:"inherit"});b.addEventListener("click",action);return b;}
 const group=(parent,label)=>{const g=el("div",undefined,parent);g.setAttribute("role","group");g.setAttribute("aria-label",label);Object.assign(g.style,{display:"flex",flexWrap:"wrap",gap:"6px",marginBlock:"8px"});return g;};
 root.replaceChildren();
 // Wrap long technical labels and prose; preserve local scrolling for code.
 Object.assign(root.style,{minWidth:"0",overflowWrap:"anywhere"});
 el("h2",c.title,root);
 const prereq=el("p","Prerequisites: ",root);
 for(const [i,slug] of c.prerequisite.entries()){
  if(i)prereq.append(" · ");
  const a=el("a",slug.replace(/^mastery-/,"").replaceAll("-"," "),prereq);
  a.href="#lesson/"+slug;Object.assign(a.style,{display:"inline-flex",alignItems:"center",minHeight:"44px",minWidth:"44px",maxWidth:"100%"});
 }
 el("p",c.intro,root);
 el("h3","Calculated model — not a GPU trace",root);
 el("p",c.domain,root);
 if(capability[lab]==="functional-pending")el("p","Complete scalar Python source is staged below. Actual browser execution acceptance is pending; this model has no Run control and does not report a GPU result.",root);
 else el("p","Calculated/reference-only. No browser execution or native measurement is claimed.",root);
 let scenario=0,index=-1,checked=false,picked="",rows=c.scenarios[0].rows();
 const casesGroup=group(root,"Model case");
 const caseButtons=c.scenarios.map((s,i)=>button(casesGroup,s.label,()=>{scenario=i;reset();}));
 const question=el("p","",root);
 const inspectGroup=group(root,"Select allocation");
 const detail=el("p","",root);detail.setAttribute("aria-live","polite");
 const form=el("section",undefined,root);form.setAttribute("aria-label","Independent challenge");
 const choices=group(form,"Choose eligible instruction");
 const label=el("label",undefined,form),labelText=el("span","Answer ",label);
 const answer=el("input",undefined,label);answer.type="text";answer.autocomplete="off";
 Object.assign(answer.style,{display:"block",boxSizing:"border-box",width:"min(100%,24ch)",minHeight:"44px",font:"inherit",marginBlock:"6px"});
 const check=button(form,"Check answer",()=>{
  const s=c.scenarios[scenario];
  checked=Boolean(s.check?.(s.choices?picked+", "+answer.value:answer.value));
  index=-1;
  feedback.textContent=checked?"Correct. Reveal the calculated steps and explain your reasoning.":s.hint;
  render();
 });
 const feedback=el("p","",form);feedback.setAttribute("aria-live","polite");
 const controls=group(root,"Model steps");
 const prev=button(controls,"Previous",()=>{if(index>=0){index--;render();}});
 const next=button(controls,"Next",()=>{if(!next.disabled&&index<rows.length-1){index++;render();}});
 button(controls,"Reset",()=>reset());
 const status=el("p","",root);status.setAttribute("role","status");
 const table=el("table",undefined,root);table.dataset.modelSummary="true";Object.assign(table.style,{width:"100%",tableLayout:"fixed",borderCollapse:"collapse"});
 const cap=el("caption","",table),body=el("tbody",undefined,table);
 const teach=el("p","",root);
 const answerButtons=[];
 function invalidate(){checked=false;index=-1;feedback.textContent="";render();}
 answer.addEventListener("input",invalidate);
 function reset(){
  index=-1;checked=false;picked="";answer.value="";feedback.textContent="";
  const s=c.scenarios[scenario];rows=s.rows();choices.replaceChildren();answerButtons.length=0;
  for(const value of s.choices??[]){answerButtons.push([value,button(choices,value,()=>{picked=value;invalidate();})]);}
  inspectGroup.replaceChildren();detail.textContent="";
  const info=s.inspect?.()??[];inspectGroup.hidden=!info.length;inspectGroup.style.display=info.length?"flex":"none";detail.hidden=!info.length;
  const inspectButtons=[];
  for(const x of info){const b=button(inspectGroup,x.label,()=>{detail.textContent=x.text;inspectButtons.forEach(item=>item.setAttribute("aria-pressed",String(item===b)));});inspectButtons.push(b);b.setAttribute("aria-pressed","false");}
  if(info.length)detail.textContent="Select a buffer to inspect its allocation, aliases and free dependencies.";
  render();
 }
 function render(){
  const s=c.scenarios[scenario],challenge=Boolean(s.check);
  caseButtons.forEach((b,i)=>b.setAttribute("aria-pressed",String(i===scenario)));
  answerButtons.forEach(([v,b])=>b.setAttribute("aria-pressed",String(v===picked)));
  question.textContent=s.question;
  form.hidden=!challenge;form.inert=!challenge;answer.disabled=!challenge;check.disabled=!challenge;
  choices.hidden=!s.choices;choices.style.display=s.choices?"flex":"none";
  labelText.textContent=(s.answerLabel??"Answer") + " ";
  prev.setAttribute("aria-disabled",String(index<0));
  next.disabled=challenge&&!checked;
  next.setAttribute("aria-disabled",String(next.disabled||index===rows.length-1));
  status.textContent=index<0?"Before first step. Make your prediction.":"Step "+(index+1)+" of "+rows.length;
  cap.textContent=s.label;
  body.replaceChildren();
  if(index<0){el("td","No row revealed yet.",el("tr",undefined,body));}
  else for(const [key,value] of Object.entries(rows[index])){const row=el("tr",undefined,body),th=el("th",key,row);th.scope="row";const td=el("td",String(value),row);for(const x of [th,td])Object.assign(x.style,{overflowWrap:"anywhere",verticalAlign:"top",textAlign:"left",padding:"6px",borderBottom:"1px solid currentColor"});}
  teach.textContent=challenge&&checked&&index===rows.length-1?s.teachBack:"";
 }
 if(c.fixtures){
  const details=el("details",undefined,root),summary=el("summary","Staged scalar source (execution pending)",details);Object.assign(summary.style,{minHeight:"44px",cursor:"pointer"});
  el("p",lab==="instructions"?"Both outputs sum the same five signed integers. Complete the held-out kernel using both four-addition forms. Compare both output elements, not their sum. The compiler may transform the arithmetic; PTX is not issued SASS.":"Separate four-int (16-byte) functional case: first copy the transformed values to the host, then overwrite the same device output and copy again. Compare both snapshots. This sequential example is not proof of async allocator ordering.",details);
  for(const [name,src] of [["Worked complete program",c.program(c.fixtures[0])],["Guided safe negative (predict changed values)",c.program(c.fixtures[1])],["Held-out program (blank kernel)",c.program(c.fixtures.at(-1),true)]]){
   const inner=el("details",undefined,details),label=el("summary",name,inner);label.style.minHeight="44px";
   const pre=el("pre",src,inner);Object.assign(pre.style,{maxWidth:"100%",overflowX:"auto",whiteSpace:"pre"});pre.tabIndex=0;pre.setAttribute("aria-label",name);
  }
 }
 if(c.reference){
  const separator=c.reference.indexOf(": https://");
  const reference=el("p","Reference (internet required): ",root);
  if(separator>=0){
   const link=el("a",c.reference.slice(0,separator),reference);
   link.href=c.reference.slice(separator+2);
   Object.assign(link.style,{display:"block",boxSizing:"border-box",minHeight:"44px",minWidth:"44px",maxWidth:"100%",overflowWrap:"anywhere",paddingBlock:"8px"});
  }else reference.append(c.reference);
 }
 if(c.capability)el("p",c.capability,root);
 reset();
 return ()=>root.replaceChildren();
}
