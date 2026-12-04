import {chapters,routes,mountModel} from './distributed-model.mjs';
import partition from './distributed-partition.mjs';
import topology from './distributed-topology.mjs';
import collectives from './distributed-collectives.mjs';
import scaling from './distributed-scaling.mjs';

const specs=[partition,topology,collectives,scaling];
export const distributedContent=Object.fromEntries(specs.map(s=>[routes[s.lab],{
  ...s,heading:'Calculated model — not a GPU trace/measurement',
  prereqs:chapters[s.lab].prerequisite.map(p=>[p,p.replace(/^mastery-/,'').replaceAll('-',' ')]),
  explain:'Explain your calculation and its assumptions. Calculated communication is not evidence of native collective execution or performance.',
}]));
export const isDistributed=slug=>Object.hasOwn(distributedContent,slug);
export const distributedScenarios=slug=>chapters[distributedContent[slug].lab].scenarios;
export function buildDistributedCatalog(){
  return Object.fromEntries(specs.map(s=>{
    const c=chapters[s.lab];
    return [routes[s.lab],{title:c.title,summary:s.summary,intro:[],prerequisites:c.prerequisite,
      explain:distributedContent[routes[s.lab]].explain,conceptual:true,
      sourceTarget:null,exercise:[],predict:'Predict before revealing the calculated model.',
      cases:c.scenarios.map((sc,i)=>({id:'model-'+i,label:sc.label}))}];
  }));
}
export function mountDistributedModel(slug,root){
  mountModel(root,distributedContent[slug].lab);
  const [title,prereqs,intro,heading,provenance,assumptions,domain]=[...root.children];
  title.remove();prereqs.remove();heading.remove();
  assumptions.textContent='Assumptions and units';
  provenance.textContent='Hypothetical inputs; calculated / CPU reference only, not device measurements.';
  for(const b of root.querySelectorAll('button'))b.classList.add('button');
  root.querySelector('[aria-label="Model case"]').classList.add('architecture-model-choices');
  root.querySelector('[aria-label="Model steps"]').classList.add('architecture-model-steps');
  const answer=root.querySelector('input[type="text"]');
  const scope=root.ownerDocument.createElement("p");
  scope.id="distributed-answer-scope";scope.className="editor-note";
  scope.textContent="Model answers reset when you change cases or reload. Save your explanation in the notes below.";
  answer.setAttribute("aria-describedby",scope.id);answer.closest("label").after(scope);
  const choices=root.querySelector('[aria-label="Model case"]');
  root.insertBefore(choices,assumptions);
  root.classList.add('jetson-model','distributed-model');
}
