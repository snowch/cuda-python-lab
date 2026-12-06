import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {lessons} from '../src/course.mjs';
import {reductionTrace,reductionReference,checkReduction} from '../src/reduction-model.mjs';
import {standaloneProgram} from '../src/host-program.mjs';
import {launchChromium,serveBuild,reviewPreparation} from './browser-support.mjs';

const fixtures=lessons.reduction.cases;
const known=[[36,100],[36,100,54],[528,252]];
const totals=[136,190,780];

test('all reduction stages preserve lane ownership, pre-step operands, provenance and barrier membership',()=>{
  for(const [caseIndex,fixture] of fixtures.entries()){
    const model=reductionTrace(fixture),width=fixture.threads[0],n=fixture.scalars.n;
    const distances=width===8?[4,2,1]:[16,8,4,2,1];
    assert.deepEqual(model.stages.map(s=>s.kind),['allocate','load','barrier',...distances.flatMap(()=>['add','barrier']),'store']);
    assert.deepEqual(model.stages.filter(s=>s.kind==='add').map(s=>s.distance),distances);
    const ref=reductionReference(fixture.buffers.values.values,width);
    assert.deepEqual(ref,{partials:known[caseIndex],total:totals[caseIndex]});
    assert.deepEqual(model.partials,known[caseIndex]);
    // A slot last written at distance d contains the original indices
    // lane, lane+d, lane+2*d, ... within the same block.
    const lastDistance=Array(width).fill(width);
    for(const stage of model.stages){
      if(stage.kind==='barrier')assert.deepEqual(stage.participants,Array.from({length:width},(_,i)=>i));
      if(stage.kind==='add')for(let lane=0;lane<stage.distance;lane++)lastDistance[lane]=stage.distance;
      assert.equal(stage.slots.length,fixture.blocks[0]);
      for(const [block,cells] of stage.slots.entries()){
        assert.equal(cells.length,width);
        for(const [lane,cell] of cells.entries()){
          if(stage.kind==='allocate'){assert.deepEqual(cell,{value:null,origins:[]});continue;}
          const indices=[];
          for(let i=lane;i<width;i+=lastDistance[lane]){
            const global=block*width+i;
            if(global<n)indices.push(global);
          }
          assert.deepEqual(cell.origins,indices);
          assert.equal(cell.value,indices.reduce((sum,i)=>sum+i+1,0));
          if(stage.kind==='add'){
            const before=stage.before[block];
            if(lane<stage.distance)assert.equal(cell.value,before[lane].value+before[lane+stage.distance].value);
            else assert.deepEqual(cell,before[lane]);
          }
        }
      }
    }
    assert.ok(checkReduction('out = '+JSON.stringify(known[caseIndex]),ref));
    assert.equal(checkReduction('out = '+JSON.stringify([totals[caseIndex]]),ref),false);
    assert.equal(checkReduction('out = '+JSON.stringify(known[caseIndex])+'\nextra',ref),false);
  }
  const first=reductionTrace(fixtures[0]).stages.find(s=>s.kind==='add');
  assert.deepEqual([first.before[0][1].value,first.before[0][5].value,first.slots[0][1].value],[2,6,8]);
  assert.deepEqual(reductionTrace(fixtures[1]).stages[1].slots[2].map(cell=>cell.value),[17,18,19,0,0,0,0,0]);
  assert.deepEqual(reductionTrace(fixtures[2]).stages[1].slots[1].map(cell=>cell.value),[33,34,35,36,37,38,39,...Array(25).fill(0)]);
  for(const threads of [[7],[64],[8,2]])assert.throws(()=>reductionTrace({...fixtures[0],threads}),RangeError);
});

// Replaced the dashboard UI with fixed diagrams; canonical browser, exact-source, recovery and run checks are in parallel-patterns-review.test.mjs and lesson-batch-two.test.mjs.
