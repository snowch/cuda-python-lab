// The staged calculations and fixture generators are read-only. Production adds
// a fixed-host, bounded kernel grammar; it is not a general CUDA safety verifier.
import {chapters,program,blankProgram,mountModel} from './architecture-model.mjs';

import warp from './architecture-warp.mjs';
import cache from './architecture-cache.mjs';
import mixed from './architecture-mixed.mjs';
export const architectureContent={'mastery-warp-eligibility':warp,'mastery-cache-reuse':cache,'mastery-mixed-precision':mixed};
export const isArchitecture=slug=>Object.hasOwn(architectureContent,slug);
const invalid=error=>({error});
const split=source=>{
  if(typeof source!=='string'||source.length>20000)return null;
  const marker='\n@cuda.jit\n',start=source.indexOf(marker),end=source.indexOf('\nn = ',start);
  if(start<0||end<=start||source.indexOf(marker,start+marker.length)!==-1)return null;
  const signatureEnd=source.indexOf('\n',start+marker.length);
  if(signatureEnd<0||signatureEnd>=end)return null;
  return {header:source.slice(0,start),signature:source.slice(start+marker.length,signatureEnd),
    body:source.slice(signatureEnd+1,end),host:source.slice(end)};
};
const lines=body=>body.split('\n').filter(l=>l.trim()&&!l.trimStart().startsWith('#')).map(l=>l.trimEnd()).join('\n');
export function admitArchitecture(slug,fixture,source){
  const spec=architectureContent[slug],current=split(source),original=split(fixture.program);
  if(!spec||!current||!original||current.header!==original.header||current.signature!==original.signature||current.host!==original.host)
    return invalid('Keep the supplied imports, inputs, kernel signature and host launch exactly. Only the kernel body may change.');
  const body=lines(current.body);
  const blank=body==='    pass'||body==='    i = cuda.grid(1)\n    if i < n:\n        pass';
  const canonical=[false,true].map(counterexample=>lines(split(program({...fixture,counterexample})).body));
  if(!blank&&!canonical.includes(body)&&!spec.alternatives.includes(body))
    return invalid('Use the supported guarded kernel structure and exact indexed accesses. Optional code recipes list the accepted forms; no other statements, memory accesses or launch edits are admitted.');
  const n=spec.length(fixture);
  return {oracle:fixture.oracle,blank,coverage:true,known:!fixture.challenge&&(source===fixture.program||source===fixture.guided),
    launches:[{kernel:spec.kernel,grid:[Math.ceil(n/4),1,1],block:[4,1,1]}]};
}
export function buildArchitectureCatalog(){
  const result={};
  for(const [slug,spec] of Object.entries(architectureContent)){
    const chapter=chapters[spec.lab];
    const cases=chapter.fixtures.map(f=>{
      const fixture={...f,lab:spec.lab},challenge=f.id==='held-out';
      const canonical=program({...fixture,counterexample:false});
      const {oracle,observed}=chapter.expected(f);
      return {...fixture,label:spec.labels[f.id],challenge,program:challenge?blankProgram(fixture):canonical,
        guided:f.counterexample?program(fixture):null,oracle,observed};
    });
    result[slug]={title:chapter.title,summary:spec.summary,intro:spec.intro,prerequisites:chapter.prerequisite,
      explain:spec.explain,sourceTarget:'def '+spec.kernel+'(',native:'Optional native export requires a compatible NVIDIA environment. Browser functional results are not hardware performance evidence.',
      exercise:[],predict:'Predict the complete output before running.',cases};
  }
  return result;
}
export function mountArchitectureModel(slug,root){
  mountModel(root,architectureContent[slug].lab);
  // The accepted model owns its step controls; tag groups for the existing
  // course style without replacing the model or its state/logic.
  for(const button of root.querySelectorAll('button'))button.classList.add('button');
  root.querySelector('[aria-label="Model case"]').classList.add('architecture-model-choices');
  root.querySelector('[aria-label="Model steps"]').classList.add('architecture-model-steps');
}
