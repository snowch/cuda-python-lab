import assert from 'node:assert/strict';
import {createHash}from'node:crypto';
const base=await import('./base/docs/curriculum-expansion/ai-kernel-batch-6/chapters.mjs');
const candidate=await import('/workspace/sim-152/docs/curriculum-expansion/ai-kernel-batch-6/chapters.mjs');
const numeric=['attention','kv-cache'];
assert.deepEqual(candidate.cases,base.cases);
for(const fixture of base.cases){
 const c=candidate.program(fixture), b=base.program(fixture);
 const typed=numeric.includes(fixture.lab);
 assert.equal(c,typed?b.replace(',SCALE_DIVISOR)',',np.float32(SCALE_DIVISOR))'):b);
 assert.deepEqual(candidate.expected(fixture),base.expected(fixture),fixture.lab+' '+fixture.id);
 if(typed){
   const distinctCandidate=await import('/workspace/sim-152/src/mastery-ai.mjs');
   const l=distinctCandidate.buildAICatalog()['mastery-'+fixture.lab];
   assert.equal(l.conceptual,false);
   const f=l.cases.find(x=>x.id===fixture.id);assert.ok(f);
   const canonical=candidate.program({...fixture,counterexample:false});
   const negative=candidate.program({...fixture,counterexample:true});
   assert.ok(!distinctCandidate.admitAI('mastery-'+fixture.lab,f,canonical).error);
   assert.ok(!distinctCandidate.admitAI('mastery-'+fixture.lab,f,negative).error);
   const old=base.program({...fixture,counterexample:false});
   assert.ok(distinctCandidate.admitAI('mastery-'+fixture.lab,f,old).error);
   for(const bad of [canonical.replace('np.float32(SCALE_DIVISOR)','np.float64(SCALE_DIVISOR)'),canonical.replace('SCALE_DIVISOR =','SCALE_DIVISOR = 0 #'),canonical.replace('    # LEARNER_BODY_BEGIN','    # LEARNER_BODY_BEGIN\n    while True: pass')]){
    assert.notEqual(bad,canonical);
    assert.ok(distinctCandidate.admitAI('mastery-'+fixture.lab,f,bad).error);
   }
   if(f.challenge){assert.ok(distinctCandidate.admitAI('mastery-'+fixture.lab,f,f.program).blank);assert.ok(!distinctCandidate.admitAI('mastery-'+fixture.lab,f,distinctCandidate.distinctAI(f)).error);}
 }
 console.log(JSON.stringify({lab:fixture.lab,id:fixture.id,typed,sameOracle:true,sourceHash:createHash('sha256').update(c).digest('hex')}));
}
for(const lab of Object.keys(base.chapters)){
 const b=base.chapters[lab],c=candidate.chapters[lab];
 const expectedAdditional=lab==='attention'?1:0;
 assert.equal(c.scenarios.length,b.scenarios.length+expectedAdditional);
 const renames={'Held out':'Model challenge'};
 for(const s of b.scenarios){
   const label=numeric.includes(lab)?renames[s.label]??s.label:s.label;
   const cs=c.scenarios.find(x=>x.label===label);
   assert.ok(cs,lab+' '+label);
   assert.deepEqual(cs.rows(),s.rows());if(s.check)assert.equal(cs.check.toString(),s.check.toString());
 }
 if(expectedAdditional)console.log('attention adds one matching extreme+masked scenario; prior calculations preserved');
}
console.log('20 exact fixture shapes/inputs/oracles preserved; all pattern-admission/unsupported old divisor guards true; scenario calculations/check predicates preserved');
