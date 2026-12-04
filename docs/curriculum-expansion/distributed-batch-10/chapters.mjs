import * as partition from "./partition.mjs";
import * as topology from "./topology.mjs";
import * as collectives from "./collectives.mjs";
import * as scaling from "./scaling.mjs";
export const chapters={partition,topology,collectives,scaling};
export const routes={partition:"distributed-partition",topology:"distributed-topology",collectives:"distributed-collectives",scaling:"distributed-scaling"};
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
 el("p",c.intro,root);el("h3","Calculated model — not a GPU trace/measurement",root);el("p","Calculated / CPU reference only; no Run or hardware measurement.",root);
 let selected=0,step=-1,checked=false,rows=[];
 el("h3","Assumptions and units",root);el("p",c.domain,root);el("p","For checked answers, use comma-separated decimal or scientific notation; integers must be exact, decimal tolerance is 1e-12 absolute, yes/no is case-insensitive.",root);
 const choices=group(root,"Model case"),buttons=c.scenarios.map((s,i)=>button(choices,s.label,()=>{selected=i;reset();}));
 const question=el("p","",root);
 const label=el("label",undefined,root),labelText=el("span","Prediction (required before reveal)",label);
 const answer=el("input",undefined,label);answer.type="text";answer.autocomplete="off";target(answer);Object.assign(answer.style,{display:"block",width:"min(100%,32ch)",marginBlock:"6px"});
 const submit=button(root,"Check answer",()=>{checked=c.scenarios[selected].check(answer.value);step=-1;feedback.textContent=checked?"Correct. Reveal the steps and explain why.":c.scenarios[selected].hint;render();});
 const feedback=el("p","",root);feedback.setAttribute("aria-live","polite");
 const controls=group(root,"Model steps"),prev=button(controls,"Previous",()=>{step--;render();}),next=button(controls,"Next",()=>{step++;render();}),restart=button(controls,"Reset",reset);
 const status=el("p","",root);status.setAttribute("role","status");
 const visual=el("div",undefined,root);visual.dataset.modelVisual="";visual.hidden=true;
 const result=el("dl",undefined,root);result.dataset.modelSummary="";Object.assign(result.style,{border:"1px solid currentColor",padding:"8px",minHeight:"90px"});
 const teach=el("p","",root);
 const a=el("a",c.reference[0],root);a.href=c.reference[1];target(a);Object.assign(a.style,{display:"inline-flex",alignItems:"center"});
 answer.addEventListener("input",()=>{if(c.scenarios[selected].check&&checked){checked=false;step=-1;feedback.textContent="Answer changed; check again.";}else {step=-1;feedback.textContent="";}render();});
 function reset(){step=-1;checked=false;answer.value="";feedback.textContent="";rows=c.scenarios[selected].rows();render();}
 function render(){const s=c.scenarios[selected],held=!!s.check;buttons.forEach((b,i)=>b.setAttribute("aria-pressed",String(i===selected)));
 question.textContent=s.question;labelText.textContent=held?"Independent answer":"Prediction (required before reveal)";submit.hidden=!held;submit.disabled=!held;

 prev.disabled=step<0;next.disabled=(held?!checked:!answer.value.trim())||step>=rows.length-1;
 status.textContent=step<0?"Before first step":("Step "+(step+1)+" of "+rows.length);
 visual.replaceChildren();visual.hidden=step<0||!s.visual;if(!visual.hidden)renderVisual(visual,s.visual(step),el);
 result.replaceChildren();if(step<0)el("dt","No row revealed yet",result);else for(const [key,value] of Object.entries(rows[step])){const dt=el("dt",key,result);dt.style.fontWeight="bold";const dd=el("dd",String(value),result);dd.style.margin="0 0 4px";}
 teach.textContent=step===rows.length-1?(s.teachBack||"Explain the result in your own words before changing cases."):"";
 }
 reset();
}

// Diagram and textual trace share the same calculated model, with no separate arithmetic.
function renderVisual(root,v,el){
 if(!v){root.hidden=true;return;}
 if(v.type==="topology"){
  const caption=el("p",v.bytes===0?"Zero payload — no transfer":!v.reachable?"Unreachable — no enabled path":"Directed route · "+v.bytes+" B",root);caption.style.fontWeight="bold";
  const graph=el("div",undefined,root);graph.dataset.topologyPath=v.hops.map(h=>h.name).join(" then ");
  Object.assign(graph.style,{display:"grid",justifyItems:"center",gap:"0",padding:"8px",border:"1px solid currentColor",borderRadius:"6px",maxWidth:"420px"});
  const node=(name)=>{const n=el("div",name,graph);n.dataset.node=name;Object.assign(n.style,{border:"1px solid currentColor",padding:"6px 16px",borderRadius:"6px",minWidth:"70px",textAlign:"center",fontWeight:"bold"});};
  node("GPU A");
  if(v.hops.length){
   for(const [i,h] of v.hops.entries()){
    const edge=el("div",undefined,graph);edge.dataset.hop=h.name;edge.dataset.active=String(v.active===i);
    Object.assign(edge.style,{display:"grid",gridTemplateColumns:"24px minmax(0,1fr)",alignItems:"center",gap:"6px",padding:"3px",fontWeight:v.active===i?"bold":"normal"});
    const arrow=el("span","↓",edge);arrow.setAttribute("aria-hidden","true");arrow.style.fontSize="1.5em";
    el("span",h.name+" · "+h.bytes+" B"+(v.active===i?" · active hop":""),edge);
    node(h.name.endsWith("Host")?"Host":"GPU B");
   }
  }else{const state=el("p",v.bytes===0?"No bytes moved":"No connected route",graph);state.style.margin="4px";node("GPU B");}
 }else if(v.type==="ring"){
  const title=el("p",v.phase+" · step "+v.step+" — rank/chunk values before → after",root);title.style.fontWeight="bold";
  const grid=el("div",undefined,root);grid.dataset.ringPhase=v.phase;grid.dataset.ringStep=String(v.step);
  Object.assign(grid.style,{display:"grid",gridTemplateColumns:"repeat(auto-fit,minmax(min(100%,220px),1fr))",gap:"8px"});
  for(const [rank,chunks] of v.before.entries()){
   const card=el("section",undefined,grid);card.dataset.rank=String(rank);
   Object.assign(card.style,{border:"1px solid currentColor",borderRadius:"6px",padding:"8px",minWidth:"0"});
   el("h4","Rank "+rank,card).style.margin="0 0 4px";
   const sent=v.messages.find(m=>m.from===rank),recv=v.messages.find(m=>m.to===rank);
   el("p","Send chunk "+sent.chunk+" → rank "+sent.to+" ("+sent.bytes+" B); receive chunk "+recv.chunk+" ← rank "+recv.from,card).style.margin="0 0 6px";
   const cells=el("div",undefined,card);Object.assign(cells.style,{display:"grid",gridTemplateColumns:"repeat(2,minmax(0,1fr))",gap:"4px"});
   for(const [chunk,before] of chunks.entries()){
    const cell=el("div",undefined,cells);cell.dataset.chunk=String(chunk);cell.dataset.received=String(recv.chunk===chunk);cell.dataset.sent=String(sent.chunk===chunk);
    Object.assign(cell.style,{border:(recv.chunk===chunk?"2px solid currentColor":"1px solid currentColor"),padding:"4px",borderRadius:"4px",overflowWrap:"anywhere"});
    el("strong","Chunk "+chunk,cell);
    el("div",JSON.stringify(before)+" → "+JSON.stringify(v.after[rank][chunk]),cell);
    if(sent.chunk===chunk)el("small","Sent",cell);
    if(recv.chunk===chunk)el("small",v.phase==="reduce-scatter"?" Received + reduced":" Received complete",cell);
   }
  }
 }
}
