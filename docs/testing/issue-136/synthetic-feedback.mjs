// Pure assessor checks with deliberately synthetic fields, not simulator runs.
import assert from 'node:assert/strict';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
const {masteryLessons}=await import(pathToFileURL(resolve('dist/mastery-catalog.mjs')));
const {admitMastery,evaluateMastery}=await import(pathToFileURL(resolve('src/mastery.mjs')));
function assess(slug,fields){
  const f=masteryLessons[slug].cases[0],source=f.program,a=admitMastery(slug,f,source),runId='synthetic-assessor-fixture';
  return evaluateMastery(slug,f,source,{source,caseId:f.id,status:'Ran in GPGPU-Sim.',runId,
    launchReport:{runId,launches:a.launches.map((l,i)=>({...l,ordinal:i+1}))},
    output:Object.entries(fields).map(([k,v])=>k+' = '+(k.endsWith('dtype')?v:JSON.stringify(v))).join('\n')});
}
const scatter='mastery-scatter',s=masteryLessons[scatter].cases[0].oracle;
const misdirected={...s,out:s.out.map((v,i)=>i===0?v+1:i===1?v-1:v)};
const r=assess(scatter,misdirected);
assert.equal(r.passed,false);assert.match(r.message,/out\[0\].*Bin 0 contributors: no contributions.*Totals match, but that does not establish correct bins/);
console.log(JSON.stringify({synthetic:true,case:'conserved total, wrong bins',fields:misdirected,verdict:r.message}));
const volume='mastery-volume',v=masteryLessons[volume].cases[0].oracle;
for(const [caseName,fields,match] of [['flat shape',{...v,shape:[1,30]},/out shape: expected \[30\]/],['dtype',{...v,dtype:'float32'},/out dtype: expected int32/],['logical shape',{...v,logical_shape:[2,3,5]},/Logical shape: expected \[3,2,5\]/]]){
  const a=assess(volume,fields);assert.equal(a.passed,false);assert.match(a.message,match);
  console.log(JSON.stringify({synthetic:true,case:caseName,verdict:a.message}));
}
console.log('4 pure feedback probes passed; no simulator invocation.');
