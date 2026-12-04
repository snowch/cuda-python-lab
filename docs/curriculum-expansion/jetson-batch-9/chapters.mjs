import * as memory from "./memory.mjs";
import * as power from "./power.mjs";
import * as inference from "./inference.mjs";
import * as capstone from "./capstone.mjs";
export const chapters={memory,power,inference,capstone};
export const routes={memory:"jetson-memory",power:"jetson-power",inference:"jetson-edge-inference",capstone:"jetson-capstone"};
export const capability=Object.fromEntries(Object.keys(chapters).map(k=>[k,"calculated-only"]));
export function mountModel(root,lab){
 const c=chapters[lab];if(!c)throw Error("Unknown chapter");
 const doc=root.ownerDocument;
 const el=(tag,text,parent)=>{const e=doc.createElement(tag);if(text!==undefined)e.textContent=text;parent.append(e);return e;};
 const target=e=>Object.assign(e.style,{minHeight:"44px",minWidth:"44px",maxWidth:"100%",boxSizing:"border-box",whiteSpace:"normal",overflowWrap:"anywhere",font:"inherit"});
 function button(p,t,fn){const b=el("button",t,p);b.type="button";target(b);b.addEventListener("click",fn);return b;}
 function group(p,label){const g=el("div",undefined,p);g.setAttribute("role","group");g.setAttribute("aria-label",label);Object.assign(g.style,{display:"flex",flexWrap:"wrap",gap:"6px",marginBlock:"8px"});return g;}
 root.replaceChildren();Object.assign(root.style,{minWidth:"0",overflowWrap:"anywhere"});
 el("h2",c.title,root);const prereqs=el("p","Prerequisites: ",root);
 c.prerequisite.forEach((p,i)=>{if(i)prereqs.append(" · ");const a=el("a",p.replace(/^mastery-/,"").replaceAll("-"," "),prereqs);a.href="#lesson/"+p;target(a);Object.assign(a.style,{display:"inline-flex",alignItems:"center"});});
 el("p",c.intro,root);el("h3","Calculated model — not a GPU trace/measurement",root);el("p",capability[lab]==="functional-pending"?"Scalar source staged separately; actual WASM acceptance pending. No GPU execution is claimed here.":"Calculated / CPU reference only; no Run or hardware measurement.",root);
 let selected=0,step=-1,checked=false,rows=[];
 el("h3","Assumptions and units",root);el("p",c.domain,root);
 const choices=group(root,"Model case"),buttons=c.scenarios.map((s,i)=>button(choices,s.label,()=>{selected=i;reset();}));
 const question=el("p","",root);
 const label=el("label",undefined,root),labelText=el("span","Prediction (required before reveal)",label);
 const answer=el("input",undefined,label);answer.type="text";answer.autocomplete="off";target(answer);Object.assign(answer.style,{display:"block",width:"min(100%,32ch)",marginBlock:"6px"});
 const submit=button(root,"Check answer",()=>{checked=c.scenarios[selected].check(answer.value);step=-1;feedback.textContent=checked?"Correct. Reveal the steps and explain why.":c.scenarios[selected].hint;render();});
 const feedback=el("p","",root);feedback.setAttribute("aria-live","polite");
 const controls=group(root,"Model steps"),prev=button(controls,"Previous",()=>{step--;render();}),next=button(controls,"Next",()=>{step++;render();}),restart=button(controls,"Reset",reset);
 const status=el("p","",root);status.setAttribute("role","status");
 const result=el("dl",undefined,root);result.dataset.modelSummary="";Object.assign(result.style,{border:"1px solid currentColor",padding:"8px",minHeight:"90px"});
 const teach=el("p","",root);
 const kit=el("a","Optional native next step: #107 read-only verification kit (not executed)",root);kit.href="https://github.com/snowch/cuda-python-lab/tree/ba8c2e081fd2790e606d885daef8c1a0cb65bcde/docs/research/jetson-toolkit";target(kit);Object.assign(kit.style,{display:"inline-flex",alignItems:"center"});
 const a=el("a",c.reference[0],root);a.href=c.reference[1];target(a);Object.assign(a.style,{display:"inline-flex",alignItems:"center"});
 answer.addEventListener("input",()=>{if(c.scenarios[selected].check&&checked){checked=false;step=-1;feedback.textContent="Answer changed; check again.";}else if(!answer.value.trim()){step=-1;feedback.textContent="";}render();});
 function reset(){step=-1;checked=false;answer.value="";feedback.textContent="";rows=c.scenarios[selected].rows();render();}
 function render(){const s=c.scenarios[selected],held=!!s.check;buttons.forEach((b,i)=>b.setAttribute("aria-pressed",String(i===selected)));
 question.textContent=s.question;labelText.textContent=held?"Independent answer":"Prediction (required before reveal)";submit.hidden=!held;submit.disabled=!held;

 prev.disabled=step<0;next.disabled=(held?!checked:!answer.value.trim())||step>=rows.length-1;
 status.textContent=step<0?"Before first step":("Step "+(step+1)+" of "+rows.length);
 result.replaceChildren();if(step<0)el("dt","No row revealed yet",result);else for(const [key,value] of Object.entries(rows[step])){const dt=el("dt",key,result);dt.style.fontWeight="bold";const dd=el("dd",String(value),result);dd.style.margin="0 0 4px";}
 teach.textContent=step===rows.length-1?(s.teachBack||"Explain the result in your own words before changing cases."):"";
 }
 reset();
}
