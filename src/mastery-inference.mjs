import {mountReviewModel} from './practice-review-model.mjs';
import {chapters,routes,cases,executionSource,executionExpected,admit} from './inference-model.mjs';
import quantisation from './inference-quantisation.mjs';
import inference from './inference-accounting.mjs';
import moe from './inference-moe.mjs';
import capstone from './inference-capstone.mjs';

const specs=[quantisation,inference,moe,capstone];
export const inferenceContent=Object.fromEntries(specs.map(s=>[routes[s.lab],{...s,prereqs:chapters[s.lab].prerequisite.map(p=>[p,p.replace(/^mastery-/,'').replaceAll('-',' ')]),model:'<div id="architecture-model"></div>'}]));
export const isInference=slug=>Object.hasOwn(inferenceContent,slug);
export const isInferenceCalculated=slug=>isInference(slug)&&!inferenceContent[slug].kernel;
export const inferenceScenarios=slug=>chapters[inferenceContent[slug].lab].scenarios;
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
export function buildInferenceCatalog(){
 return Object.fromEntries(specs.map(s=>{
  const c=chapters[s.lab],slug=routes[s.lab],conceptual=!s.kernel;
  return [slug,{title:c.title,summary:s.summary,intro:[s.intro],prerequisites:c.prerequisite,explain:s.explain,native:s.native,conceptual,sourceTarget:conceptual?null:'def '+s.kernel+'(',exercise:[],predict:s.question??'Predict before revealing the calculated model.',cases:conceptual?c.scenarios.map((sc,i)=>({id:'model-'+i,label:sc.label})):cases.filter(f=>f.lab===s.lab).map(f=>({...f,label:{worked:'Worked · exact scalar example','safe-negative':'Guided · safe negative','held-out':'Independent · blank kernel'}[f.id],challenge:f.id==='held-out',program:executionSource({...f,wrong:false,blank:f.id==='held-out'}),guided:f.wrong?executionSource(f):null,oracle:executionExpected(f).oracle,observed:executionExpected(f).observed}))}];
 }));
}
export function admitInference(slug,fixture,source){
 const s=inferenceContent[slug];
 if(!s?.kernel||!fixture||fixture.lab!==s.lab)return {error:'This chapter has no supported browser execution or the case is unknown.'};
 const a=admit(fixture,source);
 return a.error?a:{...a,coverage:true,known:!fixture.challenge,modelCase:fixture.id};
}
export function compareInference(fields,oracle){
 if(!same(Object.keys(fields).sort(),['dtype','out','shape']))return 'Missing or unexpected Console fields.';
 if(!same(fields.shape,oracle.shape)||fields.dtype!==oracle.dtype)return 'Output shape or dtype differs.';
 return same(fields.out,oracle.out)?'':'Output values differ from the CPU reference.';
}
export function mountInferenceModel(slug,root){
  const lab=inferenceContent[slug].lab;
  mountReviewModel(root,chapters[lab],{slug,source:sc=>{const f=cases.find(f=>f.lab===lab&&f.id===sc.scalarFixture);return f&&sc.check?executionSource({...f,blank:!!sc.check}):null;}});
}
