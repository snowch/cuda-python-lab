// Read-only A integration preparation. Does not run any simulator/model/UI
// verification; it evaluates generated source identity and draft adapter contracts.
import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {mkdtempSync,writeFileSync,rmSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';

const [repo,main,stage]=process.argv.slice(2);
assert.ok(repo&&main&&stage,'usage: node preflight.mjs <clean source checkout> <accepted main SHA> <staged SHA>');
const git=(...args)=>execFileSync('git',['-C',repo,...args],{maxBuffer:16*1024*1024,encoding:'utf8'});
assert.equal(git('diff','--name-only',main,'--','src','scripts','tests','docs/curriculum-expansion').trim(),'','production source checkout must match accepted main');
const hash=s=>createHash('sha256').update(s).digest('hex');
const fromRepo=p=>import(pathToFileURL(join(repo,p)));
const sources=mkdtempSync(join(tmpdir(),'ai-stage-inspection-'));
try {
  const dir='docs/curriculum-expansion/ai-kernel-batch-6/';
  const names=['chapters','common','mma','gemm','attention','kv-cache','routing'];
  for(const name of names)writeFileSync(join(sources,name+'.mjs'),git('show',stage+':'+dir+name+'.mjs'));
  const api=await import(pathToFileURL(join(sources,'chapters.mjs')));
  const {lessons:core}=await fromRepo('src/course.mjs');
  const {buildMasteryCatalog}=await fromRepo('src/mastery-catalog-build.mjs');
  const {buildArchitectureCatalog}=await fromRepo('src/mastery-architecture.mjs');
  const {buildPerformanceCatalog}=await fromRepo('src/mastery-performance.mjs');
  const active={...core,...await buildMasteryCatalog(),...buildArchitectureCatalog(),...buildPerformanceCatalog()};
  const chapterNames=Object.keys(api.chapters);
  assert.deepEqual(chapterNames,['mma','gemm','attention','kv-cache','routing']);
  const future={...active,...Object.fromEntries(chapterNames.map(lab=>['mastery-'+lab,{title:api.chapters[lab].title}]))};
  const routeOf=p=>Object.hasOwn(future,p)?p:Object.hasOwn(future,'mastery-'+p)?'mastery-'+p:null;
  const historical=[
    ...git('show','a90079584082177b04ce2e63740273c8a816525e:docs/testing/issue-149/revised-execution/actual-runs/runs.jsonl').trim().split('\n').map(JSON.parse).filter(x=>x.passed),
    ...git('show','87598bdd29b63dae6f569c30f52a464b70cd74cf:docs/testing/issue-149/diagnostic-routing/routing-runs/runs.jsonl').trim().split('\n').map(JSON.parse).filter(x=>x.passed)
  ];
  assert.equal(historical.length,12);
  assert.equal(new Set(historical.map(r=>r.runId)).size,12);
  const expectedIds=historical.map(r=>r.id).sort();
  assert.deepEqual(api.browserCases.map(f=>f.lab+'--'+f.id).sort(),expectedIds,'only the previously supported executable fixtures may enter this prep');
  // Stronger than generic parsing: fixed bytes outside the single learner body,
  // including all auxiliary kernels; canonical body / deliberate safe negative /
  // blank only. No arbitrary kernel or host edits. Exact named input change
  // uses a complete second fixture with its own reference and launch contract.
  const split=s=>{
    if(typeof s!=='string'||s.length>20000)return null;
    const a='    # LEARNER_BODY_BEGIN\n',b='    # LEARNER_BODY_END\n';
    if(s.split(a).length!==2||s.split(b).length!==2)return null;
    const start=s.indexOf(a)+a.length,end=s.indexOf(b);
    if(end<start)return null;
    return [s.slice(0,start),s.slice(start,end),s.slice(end)];
  };
  const canonical=f=>api.program({...f,counterexample:false});
  const blank=f=>api.blankProgram({...f,counterexample:false});
  // Strict exact-source prototype: additional equivalent bounded forms require
  // actual production review. Avoid falsely exposing arbitrary edit admission.
  const admission=(fixture,source)=>{
    if(api.capability[fixture.lab]!=='browser-functional')return null;
    const same=api.cases.filter(f=>f.lab===fixture.lab);
    const guided=fixture.id==='worked'&&['mma','routing'].includes(fixture.lab)?same.find(f=>f.id==='guided'):null;
    for(const candidate of [fixture,...(guided?[guided]:[])]){
      const options=[{source:canonical(candidate),kind:'reference'},
        {source:blank(candidate),kind:'blank'}];
      if(candidate.mode!=='naive')options.push({source:api.program({...candidate,counterexample:true}),kind:'intentional-negative'});
      else if(candidate.lab!=='gemm')throw Error('unexpected mode');
      for(const option of options)if(source===option.source)return {fixture:candidate.id,kind:option.kind};
    }
    return null;
  };
  const routeRows=chapterNames.map(lab=>{
    const slug='mastery-'+lab, chapter=api.chapters[lab];
    assert.ok(!Object.hasOwn(active,slug),'route collision '+slug);
    const prerequisites=chapter.prerequisite.map(p=>({source:p,route:routeOf(p)}));
    assert.ok(prerequisites.every(p=>p.route),'unresolved prerequisite '+lab);
    const cases=api.cases.filter(f=>f.lab===lab).map(f=>{
      const id=lab+'--'+f.id,src=api.program(f),sha=hash(src),record=historical.find(r=>r.id===id);
      const structure=split(src);assert.ok(structure,'marker structure '+id);
      if(record){
        for(const key of ['sourceSHA256','submittedSourceSHA256','resultSourceSHA256'])assert.equal(sha,record[key],id+' exact archived source');
        assert.equal(record.launchReport.runId,record.runId);assert.equal(record.launchReport.version,1);
        assert.deepEqual(api.expected(f).observed,record.actual,id+' full historical observed output');
        assert.ok(admission(f,src));
        assert.equal(admission(f,blank(f)).kind,'blank');
        assert.equal(admission(f,src+'\nprint("unauthorized")'),null);
        assert.equal(admission(f,structure[0]+'    while True:\n        pass\n'+structure[2]),null);
        if(f.id==='worked'&&['mma','routing'].includes(lab)){
          const guided=api.cases.find(x=>x.lab===lab&&x.id==='guided');
          assert.equal(admission(f,canonical(guided)).fixture,'guided');
        }
      } else assert.equal(admission(f,src),null,'gated case must not admit an execution');
      return {id,sha,sourceLength:src.length,markers:1,archivedRunId:record?.runId??null,
        actualLaunches:record?.launchReport.launches??null,
        kind:record?.classification??'not browser-validated on this head',prototypeAdmitted:!!admission(f,src)};
    });
    return {lab,slug,title:chapter.title,capability:api.capability[lab],prerequisites,cases};
  });
  console.log(JSON.stringify({main,stage,scope:'read-only source/catalog identity and local admission prototype; not final acceptance, simulator or UI evidence',
    activeRoutes:Object.keys(active).length,routeRows,historicalValidated:historical.length,
    proposedReleaseOrder:routeRows.map(r=>r.slug),
    standaloneSupportedFallback:routeRows.filter(r=>r.capability==='browser-functional').map(r=>r.slug)},null,2));
}finally{rmSync(sources,{recursive:true,force:true});}
