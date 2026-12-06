import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {lessons} from '../src/course.mjs';
import {standaloneProgram} from '../src/host-program.mjs';
import {checkScanOutput,scanReference,scanTrace,stablePositions} from '../src/scan-model.mjs';
import {launchChromium,serveBuild,reviewPreparation} from './browser-support.mjs';

const totals={flags:[1,1,2,3,3,3,4],weights:[2,6,6,9,10,15,15,15,16,18,21,25,26]};

test('every scan state agrees with an independent prefix-window oracle',()=>{
  for(const fixture of lessons.scan.cases){
    const {width,values,stages,output}=scanTrace(fixture);
    const all=Array.from({length:width},(_,lane)=>lane);
    const window=(lane,size)=>values.slice(Math.max(0,lane-size+1),lane+1).reduce((a,b)=>a+b,0);
    assert.equal(stages.length,3+4*Math.log2(width));
    assert.deepEqual(output,totals[fixture.id]);
    assert.deepEqual(scanReference(values),totals[fixture.id]);
    assert.deepEqual(stages[0].scratch,all.map(lane=>window(lane,1)));
    assert.deepEqual(stages[1].scratch,stages[0].scratch);
    assert.deepEqual(stages[1].participants,all);
    assert.equal(stages[0].previous,undefined);
    assert.equal(stages[1].previous,undefined);
    for(let d=1,at=2;d<width;d*=2,at+=4){
      const phase=stages.slice(at,at+4);
      assert.deepEqual(phase.map(s=>s.kind),['read','readBarrier','update','writeBarrier']);
      assert.deepEqual(phase.map(s=>s.distance),[d,d,d,d]);
      for(const [i,state] of phase.entries()){
        assert.deepEqual(state.scratch,all.map(lane=>window(lane,i<2?d:2*d)));
        assert.deepEqual(state.before,all.map(lane=>window(lane,d)));
        assert.deepEqual(state.reads,all.map(lane=>lane<d?null:lane-d));
        assert.deepEqual(state.previous,all.map(lane=>lane<d?0:window(lane-d,d)));
        assert.deepEqual(state.participants,i%2===1?all:undefined);
      }
    }
    assert.deepEqual(stages.at(-1).scratch,all.map(lane=>window(lane,width)));
    assert.deepEqual(stages.at(-1).output.slice(values.length),[]);
    assert.equal(stages.at(-1).output.length,values.length);
    assert.throws(()=>scanTrace({...fixture,blocks:[2]}),RangeError);
    assert.throws(()=>scanTrace({...fixture,threads:[33]}),RangeError);
    const consoleText='out = '+JSON.stringify(totals[fixture.id]);
    assert.ok(checkScanOutput(consoleText,totals[fixture.id]));
    assert.equal(checkScanOutput('out = [4]',totals[fixture.id]),false);
    assert.equal(checkScanOutput(consoleText+'\nother stdout',totals[fixture.id]),false);
  }
});

test('only binary kept inputs get consecutive destinations in their original order',()=>{
  for(const flags of [[],[0,0,0],[1,1,1],[1,0,1,1,0,0,1]]){
    const positions=stablePositions(flags);
    assert.deepEqual(positions.retained,[...flags.keys()].filter(index=>flags[index]===1));
    flags.forEach((flag,index)=>{
      const prefix=flags.slice(0,index+1).reduce((a,b)=>a+b,0);
      assert.equal(positions.destinations[index],flag?prefix-1:null);
    });
  }
  assert.deepEqual(stablePositions([1,0,1,1,0,0,1]),{retained:[0,2,3,6],destinations:[0,null,1,2,null,null,3]});
  assert.throws(()=>stablePositions([2,0,3]),RangeError);
});

// Replaced the dashboard UI with fixed diagrams; canonical browser, exact-source, recovery and run checks are in parallel-patterns-review.test.mjs and lesson-batch-two.test.mjs.
