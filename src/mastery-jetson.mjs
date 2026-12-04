import {chapters,routes,mountModel} from './jetson-model.mjs';
import memory from './jetson-memory.mjs';
import power from './jetson-power.mjs';
import inference from './jetson-inference.mjs';
import capstone from './jetson-capstone.mjs';

const specs=[memory,power,inference,capstone];
export const jetsonContent=Object.fromEntries(specs.map(s=>[routes[s.lab],{
  ...s,heading:'Calculated model — not a GPU trace/measurement',
  prereqs:chapters[s.lab].prerequisite.map(p=>[p,p.replace(/^mastery-/,'').replaceAll('-',' ')]),
  explain:'Explain your calculation and its assumptions. A feasible model is not evidence of physical GPU performance.',
}]));
export const isJetson=slug=>Object.hasOwn(jetsonContent,slug);
export const jetsonScenarios=slug=>chapters[jetsonContent[slug].lab].scenarios;
export function buildJetsonCatalog(){
  return Object.fromEntries(specs.map(s=>{
    const c=chapters[s.lab];
    return [routes[s.lab],{title:c.title,summary:s.summary,intro:[],prerequisites:c.prerequisite,
      explain:jetsonContent[routes[s.lab]].explain,conceptual:true,
      sourceTarget:null,exercise:[],predict:'Predict before revealing the calculated model.',
      cases:c.scenarios.map((sc,i)=>({id:'model-'+i,label:sc.label}))}];
  }));
}
export function mountJetsonModel(slug,root){
  mountModel(root,jetsonContent[slug].lab);
  const [title,prereqs,intro,heading,provenance,assumptions,domain]=[...root.children];
  title.remove();prereqs.remove();heading.remove();
  assumptions.textContent='Assumptions and units';
  provenance.textContent='Hypothetical inputs; calculated / CPU reference only, not device measurements.';
  for(const b of root.querySelectorAll('button'))b.classList.add('button');
  root.querySelector('[aria-label="Model case"]').classList.add('architecture-model-choices');
  root.querySelector('[aria-label="Model steps"]').classList.add('architecture-model-steps');
  const answer=root.querySelector('input[type="text"]');
  const scope=root.ownerDocument.createElement("p");
  scope.id="jetson-answer-scope";scope.className="editor-note";
  scope.textContent="Model answers reset when you change cases or reload. Save your explanation in the notes below.";
  answer.setAttribute("aria-describedby",scope.id);answer.closest("label").after(scope);
  const choices=root.querySelector('[aria-label="Model case"]');
  root.insertBefore(choices,assumptions);
  root.classList.add('jetson-model');
}
