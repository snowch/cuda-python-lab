import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {lessons} from '../src/course.mjs';
import {stencilQuestion,stencilVariant,variant} from '../src/guided-experiments.mjs';
import {standaloneProgram} from '../src/host-program.mjs';
import {stencilAccesses,stencilOutputMatches} from '../src/stencil-model.mjs';
import {launchChromium,reviewPreparation,serveBuild} from './browser-support.mjs';

const lesson=lessons.stencil;
const kernel=await readFile(new URL('../src/kernels/stencil.py',import.meta.url),'utf8');
const starter=fixture=>standaloneProgram(kernel,fixture);
const input=(n,shared)=>({values:Array.from({length:n},(_,i)=>i+1),n,shared,threads:8,blocks:Math.ceil(n/8)});

test('stencil validates every output, staged slot, consumer and barrier lane',()=>{
  const full=[3,6,9,12,15,18,21,24,27,30,33,36,39,42,45,31];
  const direct=stencilAccesses(input(16,false));
  const shared=stencilAccesses(input(16,true));
  const tail=stencilAccesses(input(13,true));
  const omitted=stencilAccesses({...input(16,true),omitLeft:true});
  assert.deepEqual(direct.output,full);
  assert.deepEqual(shared.output,full);
  assert.deepEqual(omitted.output,full.map((value,i)=>i===8?19:value));
  assert.deepEqual(tail.output,[...full.slice(0,12),25]);
  assert.deepEqual(direct.counts,{directReads:46,inputReads:46,zeroWrites:0,sharedWrites:0,sharedReads:0,outputWrites:16});
  assert.deepEqual(shared.counts,{directReads:46,inputReads:18,zeroWrites:2,sharedWrites:20,sharedReads:48,outputWrites:16});
  assert.deepEqual(omitted.counts,{directReads:46,inputReads:17,zeroWrites:3,sharedWrites:20,sharedReads:48,outputWrites:16});
  assert.deepEqual(tail.counts,{directReads:37,inputReads:15,zeroWrites:5,sharedWrites:20,sharedReads:39,outputWrites:13});
  for(const [model,n,omit] of [[shared,16,false],[tail,13,false],[omitted,16,true]]){
    for(const tile of model.tiles){
      const {first,slots,lanes}=tile;
      assert.deepEqual(slots.map(entry=>entry.producer),[0,0,1,2,3,4,5,6,7,7]);
      for(let s=0;s<10;s++){
        const i=first+s-1;
        const consumers=Array.from({length:n},(_,out)=>out).filter(out=>out>=first&&out<first+8&&Math.abs(out-i)<2);
        const reason=omit&&s===0?'omitted':i<0||i>=n?'boundary':null;
        assert.equal(slots[s].index,i);
        assert.equal(slots[s].reason,reason);
        assert.equal(slots[s].value,reason?0:i+1);
        assert.deepEqual(slots[s].consumers,consumers);
      }
      assert.deepEqual(lanes.map(({lane})=>lane),[0,1,2,3,4,5,6,7]);
      for(const lane of lanes){
        assert.equal(lane.active,lane.index<n);
        assert.deepEqual(lane.slots,lane.active?[lane.lane,lane.lane+1,lane.lane+2]:[]);
        assert.equal(lane.output,lane.active?model.output[lane.index]:null);
      }
    }
  }
  assert.equal(shared.tiles[0].slots[9].index,8);
  assert.equal(shared.tiles[1].slots[0].index,7);
  assert.deepEqual(tail.tiles[1].slots[6].consumers,[12]);
  assert.ok(stencilOutputMatches('out = '+JSON.stringify(full),shared.output));
  assert.equal(stencilOutputMatches('out = '+JSON.stringify(full),omitted.output),false);
  assert.equal(stencilOutputMatches('out = [NaN, 8]',[0,8]),false);
});

test('the one-element model covers both boundary neighbors and rejects invalid input',()=>{
  for(const shared of [false,true]){
    const config={...input(1,shared),values:[-7]};
    const model=stencilAccesses(config);
    assert.deepEqual(model.output,[-7]);
    assert.equal(model.counts.inputReads,1);
    assert.equal(model.counts.zeroWrites,shared?9:0);
    assert.deepEqual(model.tiles[0].slots.slice(0,3).map(slot=>slot.value),[0,-7,0]);
    assert.deepEqual(model.tiles[0].lanes.slice(1).map(lane=>lane.active),Array(7).fill(false));
    for(const patch of [{values:[]},{n:0},{n:1.5},{threads:7},{blocks:2},{values:[Infinity]},
      {values:new Array(1)},{values:[1e100]},{values:['1']},{shared:1},{omitLeft:1}]){
      assert.equal(stencilAccesses({...config,...patch}),null);
    }
  }
  assert.equal(stencilAccesses({...input(16,false),omitLeft:true}),null);
  const rounding=[2**24,1,-(2**24)];
  assert.equal(stencilAccesses({...input(3,false),values:rounding}).output[1],1);
  assert.equal(stencilAccesses({...input(3,true),values:rounding}).output[1],0);
});

test('stencil source identity distinguishes three starters and the exact shared edit',()=>{
  for(const fixture of lesson.cases){
    const source=starter(fixture),omission=variant(source,['halo']);
    assert.equal(stencilVariant(source,source,fixture.id),fixture.id);
    assert.equal(stencilVariant(omission,source,fixture.id),fixture.id==='shared'?'omitted':null);
    assert.equal(stencilVariant(omission+'# draft\n',source,fixture.id),null);
    assert.match(stencilQuestion(fixture.id,lesson,fixture),/print at out\[8\]/);
  }
});

// Dashboard-only assertions replaced by design-review.test.mjs and canonical batch tests.
