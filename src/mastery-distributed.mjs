import {mountReviewModel} from './practice-review-model.mjs';
import {chapters,routes} from './distributed-model.mjs';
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
    return [routes[s.lab],{title:c.title,summary:s.summary,intro:s.intro?[s.intro]:[],prerequisites:c.prerequisite,
      explain:distributedContent[routes[s.lab]].explain,conceptual:true,
      sourceTarget:null,exercise:[],predict:'Predict before revealing the calculated model.',
      cases:c.scenarios.map((sc,i)=>({id:'model-'+i,label:sc.label}))}];
  }));
}
export function mountDistributedModel(slug,root){
  const lab=distributedContent[slug].lab;
  mountReviewModel(root,chapters[lab],{slug});
}
