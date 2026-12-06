import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {syncDebugTrace,syncOutputMatches} from '../src/sync-debug-model.mjs';
import {syncDebugQuestion,syncDebugVariant,variant} from '../src/guided-experiments.mjs';
import {lessons} from '../src/course.mjs';
import {standaloneProgram} from '../src/host-program.mjs';
import {launchChromium,serveBuild,reviewPreparation} from './browser-support.mjs';
const lesson=lessons['sync-debug'],kernel=await readFile(new URL('../src/kernels/sync-debug.py',import.meta.url),'utf8');
const starter=fixture=>standaloneProgram(kernel,fixture);
test('all lanes, block-private slots, wraparound, barrier participation and conceptual defects',()=>{
  for(const n of [7,8])for(const fallback of [-1,-9]){
    const trace=syncDebugTrace(n,fallback);
    const expected=Array.from({length:n},(_,i)=>{
      const j=i-i%4+(i+1)%4;return j<n?j:fallback;
    });
    assert.deepEqual(trace.output,expected);
    for(const b of trace.blocks){
      assert.equal(b.allArrive,true);assert.equal(b.barrierParticipation,'all-arrive');assert.equal(b.dataComplete,true);assert.equal(b.hasLiveBypass,false);assert.equal(b.hasExit,false);assert.equal(b.slots.length,4);
      for(const r of b.lanes){
        assert.equal(r.index,4*b.block+r.lane);
        assert.equal(b.slots[r.lane].value,r.active?r.index:fallback);
        assert.equal(b.slots[r.lane].producer,r.lane);
        assert.equal(r.writes,true);assert.equal(r.arrives,true);assert.equal(r.participation,'arrives');
        assert.equal(r.destination,r.active?r.index:null);
        assert.equal(r.readProducer,r.active?(r.lane+1)%4:null);
        assert.equal(r.output,r.active?expected[r.index]:null);
      }
    }
    for(const mode of ['early-return','missing-write','live-bypass']){
      const bad=syncDebugTrace(n,fallback,mode);
      if(n===8){assert.equal(bad.defined,true);assert.deepEqual(bad.output,expected);assert.ok(bad.blocks.every(b=>b.barrierParticipation==='all-arrive'&&b.dataComplete));continue;}
      assert.equal(bad.defined,false);assert.equal(bad.output,null);
      const block=bad.blocks[1],lane3=block.lanes[3],lane2=block.lanes[2];
      const bypass=mode==='live-bypass',exited=mode==='early-return',allArrive=mode==='missing-write';
      assert.equal(block.slots[3].kind,bypass?'fallback':'missing');assert.equal(block.slots[3].value,bypass?fallback:null);
      assert.equal(lane3.writes,bypass);assert.equal(lane3.arrives,allArrive);
      assert.equal(lane3.participation,exited?'exited':bypass?'live-bypass':'arrives');
      assert.equal(block.allArrive,allArrive);assert.equal(block.hasExit,exited);assert.equal(block.hasLiveBypass,bypass);
      assert.equal(block.barrierParticipation,exited?'exited-lane':bypass?'live-nonuniform':'all-arrive');
      assert.equal(block.dataComplete,bypass);assert.equal(lane2.missingDependency,!bypass);
      // Known slot dependencies are not erased simply because a lane exited.
      assert.equal(block.lanes[0].readValue,5);assert.equal(lane2.readValue,bypass?fallback:null);
      // Withhold the affected block's outputs for the conceptual defect, not a predicted barrier outcome.
      assert.equal(lane2.output,null);assert.equal(block.defined,false);assert.equal(lane3.destination,null);
      assert.equal(bad.blocks[0].defined,true);
    }
    assert.ok(syncOutputMatches('out = '+JSON.stringify(expected),expected));
    assert.equal(syncOutputMatches('out = '+JSON.stringify([...expected,1]),expected),false);
  }
});
test('exact case/source variants only, including shared fallback edit in full case',()=>{
  for(const f of lesson.cases){const s=starter(f);assert.equal(syncDebugVariant(s,s),'starter');assert.equal(syncDebugVariant(variant(s,['sentinel']),s),'fallback');assert.equal(syncDebugVariant(s+'# custom\n',s),null);assert.match(syncDebugQuestion(null,lesson,f),/edited program/);}
});
// Dashboard-only assertions replaced by design-review.test.mjs and canonical batch tests.
