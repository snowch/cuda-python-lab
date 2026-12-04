import {inferenceContent,isInference,isInferenceCalculated,inferenceScenarios,admitInference,compareInference,mountInferenceModel} from './mastery-inference.mjs';
import {advancedContent,isAdvanced,isAdvancedCalculated,advancedScenarios,admitAdvanced,compareAdvanced,mountAdvancedModel} from './mastery-advanced.mjs';
import {chapters,cases,capability,program,blankProgram,expected,mountModel,close} from './ai-model.mjs';
import mma from './ai-mma.mjs';
import gemm from './ai-gemm.mjs';
import attention from './ai-attention.mjs';
import kv from './ai-kv-cache.mjs';
import routing from './ai-routing.mjs';
const specs=[mma,gemm,attention,kv,routing];
const route=lab=>'mastery-'+lab;
const resolvePrereq=p=>['matmul','softmax','scan'].includes(p)?p:p.startsWith('mastery-')?p:route(p);
const baseAIContent=Object.fromEntries(specs.map(s=>{
 const c=chapters[s.lab];
 return [route(s.lab),{...s,prereqs:c.prerequisite.map(p=>[resolvePrereq(p),p.replace(/^mastery-/,'').replaceAll('-',' ')]),model:'<p>The steps below are calculations. Compare the named worked or guided scenario with the corresponding program; changing dimensions in the model does not change the editor.</p><div id="architecture-model"></div>'}];
}));
export const aiContent={...baseAIContent,...advancedContent,...inferenceContent};
export const isAI=slug=>Object.hasOwn(aiContent,slug);
export const isAICalculated=slug=>isInference(slug)?isInferenceCalculated(slug):isAdvanced(slug)?isAdvancedCalculated(slug):isAI(slug)&&capability[aiContent[slug].lab]==='calculated-only';
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export const aiArrays=slug=>slug==='mastery-routing'?['out','counts','starts']:['out'];
export const aiMatrix=slug=>slug==='mastery-mma'||slug==='mastery-gemm'||slug==='mastery-attention'||slug==='mastery-kv-cache'||slug==='mastery-buffer-lifetimes';
const canonical=f=>program({...f,counterexample:false});
const one=(kernel,blocks)=>({kernel,grid:[blocks,1,1],block:[8,1,1]});
export function aiLaunches(f){
 if(f.lab==='mma')return [one('mma_scalar',Math.ceil(f.a.length*f.b[0].length/8))];
 if(f.lab==='gemm')return [one('gemm',Math.ceil(f.a.length*(f.mode==='paired'?Math.ceil(f.b[0].length/2):f.b[0].length)/8))];
 if(f.lab==='attention')return [one('online',Math.ceil(f.q.length*(f.v[0].length+1)/8))];
 if(f.lab==='kv-cache')return [one('decode',Math.ceil(f.qHeads*f.d/8))];
 if(f.lab==='routing')return [one('count_experts',1),one('prefix',1),one('scatter',Math.ceil(f.a.length/8))];
 throw Error('No executable AI capability');
}
function split(s){
 if(typeof s!=='string'||s.length>20000)return null;
 const a='    # LEARNER_BODY_BEGIN\n',b='    # LEARNER_BODY_END\n';
 if(s.split(a).length!==2||s.split(b).length!==2)return null;
 const x=s.indexOf(a)+a.length,y=s.indexOf(b);
 return y>=x?[s.slice(0,x),s.slice(x,y),s.slice(y)]:null;
}
const lines=s=>s.split('\n').filter(l=>l.trim()&&!l.trimStart().startsWith('#')).map(l=>l.trimEnd()).join('\n');
export function distinctAI(f){
 const [head,body,tail]=split(canonical(f));
 const [before,after]=f.lab==='mma'?['acc','total']:f.lab==='gemm'?(f.mode==='paired'?['av','cached']:['acc','total']):['attention','kv-cache'].includes(f.lab)?['denom','total']:['slot','destination'];
 return head+body.replace(new RegExp('\\b'+before+'\\b','g'),after)+tail;
}
function bodyMatches(a,b){return a[0]===b[0]&&a[2]===b[2]&&lines(a[1])===lines(b[1]);}
export function admitAI(slug,fixture,source){
 if(isInference(slug))return admitInference(slug,fixture,source);
 if(isAdvanced(slug))return admitAdvanced(slug,fixture,source);
 const spec=aiContent[slug],current=split(source);
 if(!spec||isAICalculated(slug)||!current||fixture.lab!==spec.lab)return {error:'This route has no supported browser execution or the prescribed source markers are missing.'};
 const fixed=cases.find(f=>f.lab===spec.lab&&f.id===fixture.id);
 if(!fixed)return {error:'Unknown prescribed case.'};
 const guided=fixed.id==='worked'&&['mma','routing'].includes(fixed.lab)?cases.find(f=>f.lab===fixed.lab&&f.id==='guided'):null;
 for(const f of [fixed,...(guided?[guided]:[])]){
  const variants=[{source:canonical(f),blank:false},{source:distinctAI(f),blank:false},{source:blankProgram({...f,counterexample:false}),blank:true}];
  if(f.lab!=='gemm'||f.mode==='paired')variants.push({source:program({...f,counterexample:true}),blank:false});
  for(const v of variants)if(bodyMatches(current,split(v.source))){
    return {oracle:expected({...f,counterexample:false}).oracle,blank:v.blank,coverage:true,known:!fixture.challenge,modelCase:f.id,launches:aiLaunches(f)};
  }
 }
 return {error:'Keep imports, fixed arrays, auxiliary kernels, signature and host. Use the exact bounded guarded body or named guided edit in the practice recipes.'};
}
export function compareAI(fields,oracle,slug){
 if(isInference(slug))return compareInference(fields,oracle);
 if(isAdvanced(slug))return compareAdvanced(fields,oracle);
 if(!same(Object.keys(fields).sort(),Object.keys(oracle).sort()))return 'Missing or unexpected Console fields.';
 for(const name of aiArrays(slug)){
  const shape=name==='out'?'shape':name+'_shape',dtype=name==='out'?'dtype':name+'_dtype';
  if(!same(fields[shape],oracle[shape])||fields[dtype]!==oracle[dtype])return name+' shape or dtype differs.';
  if(!(oracle[dtype]==='int32'?same(fields[name],oracle[name]):close(fields[name],oracle[name])))return name+' values differ from the CPU reference.';
  if(slug==='mastery-attention'&&name==='out'){
   if(!oracle.out.every((row,i)=>fields.out[i].at(-1)===row.at(-1)))return 'Valid-row markers differ from the CPU reference.';
   if(!oracle.out.every((row,i)=>row.at(-1)!==0||fields.out[i].every(x=>x===0)))return 'An all-masked row must contain only zeros.';
  }
 }
 return '';
}
export function buildAICatalog(){
 return Object.fromEntries(Object.entries(baseAIContent).map(([slug,s])=>{
 const c=chapters[s.lab],conceptual=isAICalculated(slug);
 const fixtures=cases.filter(f=>f.lab===s.lab);
 const labels=s.labels||{};
 return [slug,{title:c.title,summary:s.summary,intro:c.explanation.split('\n\n'),prerequisites:s.prereqs.map(p=>p[0]),explain:s.explain,native:s.native,
  conceptual,sourceTarget:conceptual?null:'def '+s.kernel+'(',exercise:[],predict:conceptual?'Predict before revealing the calculated model.':s.question,
  cases:conceptual?c.scenarios.map((sc,i)=>({id:'model-'+i,label:sc.label})):fixtures.map(f=>{const challenge=f.id==='held-out';const other=f.id==='worked'&&['mma','routing'].includes(s.lab)?fixtures.find(x=>x.id==='guided'):null;return {...f,label:labels[f.id],challenge,program:challenge?blankProgram({...f,counterexample:false}):canonical(f),
    guided:f.counterexample?program(f):other?program(other):null,oracle:expected(f).oracle,observed:expected(f).observed};})}];
 }));
}
export function aiScenarios(slug){return isInference(slug)?inferenceScenarios(slug):isAdvanced(slug)?advancedScenarios(slug):chapters[aiContent[slug].lab].scenarios;}
function decorate(root){
 for(const b of root.querySelectorAll('button'))b.classList.add('button');
 root.querySelector('[aria-label="Model case"]').classList.add('architecture-model-choices');
 root.querySelector('[aria-label="Model steps"]').classList.add('architecture-model-steps');
}
// Render nested KV output arrays as explicitly labelled matrices using original
// scenario data, not parsing flattened strings or altering staged calculations.
function labelKV(root,slug){
 const table=root.querySelector('table[data-model-summary]'),body=table.tBodies[0];
 const render=()=>{
  const i=[...root.querySelectorAll('[aria-label="Model case"] button')].findIndex(b=>b.getAttribute('aria-pressed')==='true');
  const step=Number(root.querySelector(':scope > p[role="status"]').textContent.match(/^Step (\d+)/)?.[1]);
  if(i<0||!step)return;
  const data=aiScenarios(slug)[i].rows()[step-1],groups=data['KV head per query'];
  for(const tr of body.rows){
   const name=tr.cells[0].textContent,values=data[name];
   if(!['Calculated output (Q-head order)','Independent causal recomputation'].includes(name)||!Array.isArray(values)||!Array.isArray(values[0]))continue;
   const doc=root.ownerDocument,td=tr.cells[1],inner=doc.createElement('div');
   inner.className='ai-head-table';inner.setAttribute('role','group');inner.setAttribute('aria-label',name+' by query head');
   values.forEach((row,h)=>{
     const r=doc.createElement('div');r.className='ai-head-row';r.dataset.qHead=String(h);
     const label=doc.createElement('strong');const f=chapters['kv-cache'].fixtures[i];const group=name==='Independent causal recomputation'?Math.floor(h/(f.qHeads/f.kvHeads)):groups[h];label.textContent='Q'+h+' / KV'+group;r.append(label);
     const components=doc.createElement('div');components.className='ai-components';
     row.forEach((v,j)=>{const c=doc.createElement('span');c.textContent='C'+j+': '+String(Number(v.toFixed(6)));c.dataset.component=String(j);c.title=String(v);components.append(c);});
     r.append(components);inner.append(r);
   });
   const heading=doc.createElement('strong');heading.className='ai-matrix-heading';heading.textContent=name;
   td.colSpan=2;td.replaceChildren(heading,inner);tr.cells[0].remove();tr.classList.add('ai-matrix-row');
  }
 };
 const observer=new MutationObserver(render);observer.observe(body,{childList:true});
 render();
}
export function mountAIModel(slug,root){
 if(isInference(slug))return mountInferenceModel(slug,root);
 if(isAdvanced(slug))return mountAdvancedModel(slug,root);
 const s=aiContent[slug];mountModel(root,s.lab);decorate(root);
 if(slug==='mastery-kv-cache')labelKV(root,slug);
 if(['mastery-attention','mastery-kv-cache'].includes(slug)){
   const input=root.querySelector('input[type="text"]'),scope=root.ownerDocument.createElement('p');
   scope.id='ai-model-answer-scope';
   scope.textContent='This calculated model answer resets on case selection or reload. Your separate program prediction is saved with its starter case.';
   input.setAttribute('aria-describedby',scope.id);input.parentElement.after(scope);
 }
 const buttons=[...root.querySelectorAll('[aria-label="Model case"] button')];
 if(!isAICalculated(slug)){
   for(const b of buttons)if(b.textContent==='Held out'){b.hidden=true;b.inert=true;b.disabled=true;}
 }
 return fixture=>{
   const wanted=s.modelCase?.[fixture.id];
   if(wanted)buttons.find(b=>b.textContent===wanted)?.click();
 };
}
