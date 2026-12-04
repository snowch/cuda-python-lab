import {chapters,routes,cases,expected,program,blankProgram,mountModel} from './advanced-model.mjs';
import instructions from './advanced-instructions.mjs';
import atomic from './advanced-atomic.mjs';
import lifetimes from './advanced-lifetimes.mjs';
import graphs from './advanced-graphs.mjs';
const specs=[instructions,atomic,lifetimes,graphs];
export const advancedContent=Object.fromEntries(specs.map(s=>[routes[s.lab],{...s,prereqs:chapters[s.lab].prerequisite.map(p=>[p,p.replace(/^mastery-/,'').replaceAll('-',' ')]),model:'<div id="architecture-model"></div>'}]));
export const isAdvanced=slug=>Object.hasOwn(advancedContent,slug);
export const isAdvancedCalculated=slug=>isAdvanced(slug)&&!advancedContent[slug].kernel;
export const advancedScenarios=slug=>chapters[advancedContent[slug].lab].scenarios;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function buildAdvancedCatalog(){return Object.fromEntries(specs.map(s=>{
 const c=chapters[s.lab],slug=routes[s.lab],conceptual=!s.kernel;
 return [slug,{title:c.title,summary:s.summary,intro:[s.intro],prerequisites:c.prerequisite,explain:s.explain,native:s.native,conceptual,sourceTarget:conceptual?null:'def '+s.kernel+'(',exercise:[],predict:s.question??'Predict before revealing the calculated model.',cases:conceptual?c.scenarios.map((sc,i)=>({id:'model-'+i,label:sc.label})):cases.filter(f=>f.lab===s.lab).map(f=>({...f,label:{worked:'Worked · exact scalar example','safe-negative':'Guided · safe negative','held-out':'Independent · blank kernel'}[f.id],challenge:f.id==='held-out',program:f.id==='held-out'?blankProgram(f):program({...f,wrong:false}),guided:f.wrong?program(f):null,oracle:expected(f).oracle,observed:expected(f).observed}))}];
}));}
export function admitAdvanced(slug,fixture,source){
 const s=advancedContent[slug];if(!s?.kernel||!fixture||fixture.lab!==s.lab)return {error:'This chapter has no supported browser execution or the case is unknown.'};
 const f=cases.find(x=>x.lab===s.lab&&x.id===fixture.id);if(!f)return {error:'Unknown prescribed case.'};
 const variants=[{source:program({...f,wrong:false}),blank:false},{source:program({...f,wrong:true}),blank:false},{source:blankProgram(f),blank:true}];
 const v=variants.find(v=>v.source===source);if(!v)return {error:'Keep the supplied exact arrays, host and launches. Use the precise bounded kernel body or blank body in the recipe.'};
 const l=(kernel,block)=>({kernel,grid:[1,1,1],block:[block,1,1]});return {oracle:expected({...f,wrong:false}).oracle,blank:v.blank,coverage:true,known:!fixture.challenge,modelCase:f.id,launches:s.lab==='instructions'?[l('sums',1)]:[l('transform',4),l('transform',4)]};
}
export function compareAdvanced(fields,oracle){if(!same(Object.keys(fields).sort(),['dtype','out','shape']))return 'Missing or unexpected Console fields.';if(!same(fields.shape,oracle.shape)||fields.dtype!==oracle.dtype)return 'Output shape or dtype differs.';return same(fields.out,oracle.out)?'':'Output values differ from the CPU reference.';}
export function mountAdvancedModel(slug,root){
 const s=advancedContent[slug],c=chapters[s.lab];mountModel(root,s.lab);const h=root.querySelector('h2');h.remove();
 // Keep the full staged vocabulary and rules visible before the model question.
 const before=[...root.children];const prereq=before[0],intro=before[1],heading=before[2],domain=before[3],provenance=before[4];prereq.remove();
 const assumptions=root.ownerDocument.createElement('section');assumptions.className='advanced-assumptions';const title=root.ownerDocument.createElement('h3');title.textContent='Model assumptions and vocabulary';assumptions.append(title,intro,domain);
 const choices=root.querySelector('[aria-label="Model case"]');root.insertBefore(assumptions,choices);
 heading.textContent='Calculated model — not a GPU trace';provenance.textContent=s.kernel?'The model is calculated. Run the verified scalar program in the workbench below; its output and emitted PTX are separate evidence.':'Calculated/reference-only; no Run or hardware measurement.';
 for(const d of root.querySelectorAll('details'))d.remove();
 if(c.capability){const p=[...root.children].find(e=>e.tagName==='P'&&e.textContent===c.capability);p?.remove();}
 for(const b of root.querySelectorAll('button'))b.classList.add('button');choices.classList.add('architecture-model-choices');root.querySelector('[aria-label="Model steps"]').classList.add('architecture-model-steps');
 const answer=root.querySelector('input[type="text"]');
 const scope=root.ownerDocument.createElement('p');scope.id='advanced-answer-scope';scope.className='editor-note';
 scope.textContent='Model answers reset when you change model cases or reload. '+(s.kernel?'The separate Python experiment prediction is saved for its selected starter case.':'Save your explanation in the notes below.');
 answer.setAttribute('aria-describedby',scope.id);answer.closest('label').after(scope);
 // Model challenge is independent from the scalar held-out fixture; model result cannot award GPU credit.
 return f=>{if(s.kernel&&f.id!=='held-out')root.querySelector('[aria-label="Model case"] button').click();};
}
