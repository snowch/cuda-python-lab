import assert from 'node:assert/strict';
import test from 'node:test';
import {lessons} from '../src/course.mjs';
import {laneMasks,checkDivergence,ptxEvidence} from '../src/divergence-model.mjs';
const [alternating,grouped]=lessons.divergence.cases;
const independent=caseId=>Array.from({length:64},(_,i)=>caseId==='alternating'?(i%2?i+1:-i-1):i<32?-(2*i+1):2*(i-31));
const expected=x=>x<0?x/4:x;
test('equal signed multisets, all lane memberships, full warps, masks and output values',()=>{
  const sort=a=>[...a].sort((a,b)=>a-b);
  assert.deepEqual(sort(alternating.buffers.values.values),sort(grouped.buffers.values.values));
  assert.deepEqual(sort(alternating.expected),sort(grouped.expected));
  for(const f of [alternating,grouped]){
    const inputs=independent(f.id);assert.deepEqual(f.buffers.values.values,inputs);assert.deepEqual(f.buffers.values.shape,[64]);assert.deepEqual(f.buffers.out.shape,[64]);assert.equal(f.buffers.values.dtype,'float32');assert.equal(f.buffers.out.dtype,'float32');assert.deepEqual(f.blocks,[2]);assert.deepEqual(f.threads,[32]);assert.deepEqual(f.expected,inputs.map(expected));
    const m=laneMasks(inputs);for(let i=0;i<64;i++){assert.deepEqual(m.lanes[i],{index:i,block:i<32?0:1,lane:i%32,input:inputs[i],negative:inputs[i]<0,output:expected(inputs[i])});}
    assert.deepEqual(m.warps.map(w=>[w.negative,w.positive,w.mixed]),f.id==='grouped'?[[32,0,false],[0,32,false]]:[[16,16,true],[16,16,true]]);
    assert.equal(m.mixedWarps,f.id==='grouped'?0:2);assert.deepEqual(m.lanes.filter(l=>[0,31,32,63].includes(l.index)).map(l=>l.output),[0,31,32,63].map(i=>expected(inputs[i])));
    const printed='out = '+JSON.stringify(inputs.map(expected)),counts=f.id==='grouped'?'32 0':'16 16';assert.ok(checkDivergence(printed,inputs,false));assert.ok(checkDivergence(printed+'\n'+counts,inputs,true));assert.equal(checkDivergence(printed+'\n0 64',inputs,true),false);assert.equal(checkDivergence('out = '+JSON.stringify(inputs.map(expected).with(63,0)),inputs,false),false);
  }
  assert.deepEqual(ptxEvidence('setp.lt.f32 %p1, %f1, 0f00000000;\n @%p1 bra $BB0;\n mul.f32 %f2, %f1, 0f3E800000;'),['setp.lt.f32 %p1, %f1, 0f00000000;','@%p1 bra $BB0;']);
});
// Replaced dashboard UI: see memory-execution-review.test.mjs and lesson-batch-one.test.mjs for canonical layout, actual runs and recovery.
