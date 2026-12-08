import {mountReviewModel} from './practice-review-model.mjs';
import {chapters,routes} from './jetson-model.mjs';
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
    return [routes[s.lab],{title:c.title,summary:s.summary,intro:s.intro?[s.intro]:[],prerequisites:c.prerequisite,
      explain:jetsonContent[routes[s.lab]].explain,conceptual:true,
      sourceTarget:null,exercise:[],predict:'Predict before revealing the calculated model.',
      cases:c.scenarios.map((sc,i)=>({id:'model-'+i,label:sc.label}))}];
  }));
}
export function mountJetsonModel(slug,root){
  const lab=jetsonContent[slug].lab;
  mountReviewModel(root,chapters[lab],{slug,extraLink:["Native Jetson verification kit (not executed)","https://github.com/snowch/cuda-python-lab/tree/ba8c2e081fd2790e606d885daef8c1a0cb65bcde/docs/research/jetson-toolkit"]});
}
