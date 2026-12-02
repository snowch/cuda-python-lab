import {chapters,program,blankProgram,mountModel} from './performance-model.mjs';
import registers from './performance-registers.mjs';
import primitives from './performance-primitives.mjs';
import streams from './performance-streams.mjs';
import benchmark from './performance-benchmark.mjs';
import roofline from './performance-roofline.mjs';

export const benchmarkRoute='mastery-benchmark';
export const performanceContent={'mastery-registers':registers,'mastery-primitives':primitives,'mastery-streams':streams,[benchmarkRoute]:benchmark,'mastery-roofline':roofline};
export const isPerformance=slug=>Object.hasOwn(performanceContent,slug)&&slug!==benchmarkRoute;
export const benchmarkScenarios=chapters.benchmark.scenarios;
const changedPredicate=f=>({...f,values:[3,1,7,2]});
const split=source=>{
 if(typeof source!=='string'||source.length>20000)return null;
 const marker='\n@cuda.jit\n',start=source.indexOf(marker),end=source.indexOf('\nn = ',start),signatureEnd=source.indexOf('\n',start+marker.length);
 if(start<0||end<=start||signatureEnd<0||signatureEnd>=end||source.indexOf(marker,start+marker.length)!==-1)return null;
 return {header:source.slice(0,start),signature:source.slice(start+marker.length,signatureEnd),body:source.slice(signatureEnd+1,end),host:source.slice(end)};
};
const lines=body=>body.split('\n').filter(l=>l.trim()&&!l.trimStart().startsWith('#')).map(l=>l.trimEnd()).join('\n');
const invalid=error=>({error});
export function admitPerformance(slug,fixture,source){
 const spec=performanceContent[slug],current=split(source),original=split(fixture.program);
 if(!isPerformance(slug)||!current||!original||current.signature!==original.signature||current.host!==original.host)
   return invalid('Keep the supplied imports, inputs, signature and host exactly. Only the bounded kernel body and named predicate edit are supported.');
 let input=fixture;
 if(current.header!==original.header){
   if(slug!=='mastery-primitives'||fixture.id!=='predicate'||current.header!==split(program(changedPredicate(fixture))).header)
      return invalid('Keep the supplied inputs. Only the exact guided lane 1 predicate change is supported in that case.');
   input=changedPredicate(fixture);
 }
 const body=lines(current.body),blank=body==='    pass';
 // Fixed fixture domain and exact canonical bodies. Also admit the named
 // equivalent forms; no arbitrary syntax, host, launch, or index mutation.
 const variants=spec.lab==='registers'?[{tree:false,counterexample:false},{tree:true,counterexample:false},{tree:true,counterexample:true}]:[{counterexample:false},{counterexample:true}];
 const canonical=variants.map(v=>lines(split(program({...input,...v})).body));
 if(!blank&&!canonical.includes(body)&&!spec.alternatives.includes(body))
   return invalid('Use the supported guarded structure, fixed accesses and named arithmetic forms. Blank pass is permitted; optional recipes describe exact accepted forms.');
 return {oracle:chapters[spec.lab].expected({...input,counterexample:false}).oracle,blank,coverage:true,
  known:!fixture.challenge&&(source===fixture.program||source===fixture.guided),
  launches:Array.from({length:spec.launches},()=>({kernel:spec.kernel,grid:[1,1,1],block:[spec.block,1,1]}))};
}
export function buildPerformanceCatalog(){
 const result={};
 for(const [slug,spec] of Object.entries(performanceContent)){
  const chapter=chapters[spec.lab],fixtures=[...chapter.fixtures];
  if(spec.lab==='primitives')fixtures.splice(2,0,{...fixtures[1],id:'predicate'});
  const cases=fixtures.map(f=>{
   const fixture={...f,lab:spec.lab},challenge=f.id==='held-out',canonical=program({...fixture,counterexample:false});
   const {oracle,observed}=chapter.expected(f);
   const changed=f.id==='predicate';
   return {...fixture,label:spec.labels[f.id],challenge,program:challenge?blankProgram(fixture):canonical,
     guided:changed?program(changedPredicate(fixture)):f.counterexample?program(fixture):null,
     oracle,observed:changed?chapter.expected(changedPredicate(fixture)).oracle:observed};
  });
  // A conceptual chapter has case identities for predictions, never synthetic
  // program fixtures or simulator results.
  const conceptual=spec.conceptual===true;
  result[slug]={title:chapter.title,summary:spec.summary,intro:spec.intro,prerequisites:spec.prereqs.map(([route])=>route),
   explain:spec.explain,sourceTarget:conceptual?null:'def '+spec.kernel+'(',native:spec.native,conceptual,
   exercise:[],predict:conceptual?'Predict before revealing the model.':'Predict the complete output before running.',
   cases:conceptual?chapter.scenarios.map((s,i)=>({id:'model-'+i,label:s.label})):cases};
 }
 return result;
}
export function mountPerformanceModel(slug,root){
 mountModel(root,performanceContent[slug].lab);
 for(const b of root.querySelectorAll('button'))b.classList.add('button');
 root.querySelector('[aria-label="Model case"]').classList.add('architecture-model-choices');
 root.querySelector('[aria-label="Model steps"]').classList.add('architecture-model-steps');
}
