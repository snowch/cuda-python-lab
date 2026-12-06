import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {lessons} from '../src/course.mjs';
import {variant} from '../src/guided-experiments.mjs';
import {standaloneProgram} from '../src/host-program.mjs';
import {classifyHistogramOutput,histogramMapping,histogramReference,scheduleAction,startSchedule} from '../src/histogram-model.mjs';
import {launchChromium,serveBuild,reviewPreparation} from './browser-support.mjs';

test('all six plain schedules and both atomic schedules satisfy independent counts',()=>{
  const orders=['AABB','ABAB','ABBA','BAAB','BABA','BBAA'];
  const index=name=>Number(name==='B');
  const outcomes=orders.map(order=>{
    let state=startSchedule();
    for(const name of order) {
      const thread=index(name);
      const read=state.threads[thread].local===null;
      assert.equal(scheduleAction(state,thread,read?'write':'read'),state);
      assert.equal(scheduleAction(state,thread,'add'),state);
      const next=scheduleAction(state,thread,read?'read':'write');
      assert.notEqual(next,state);
      if(read){
        assert.equal(next.counter,state.counter);
        assert.equal(next.threads[thread].local,state.counter+1);
      }
      state=next;
    }
    const expected = order[0]===order[1]?2:1;
    assert.equal(state.counter,expected,order);
    assert.equal(state.history.length,4);
    assert.deepEqual(state.threads.map(thread=>thread.next),[null,null]);
    for(const thread of [0,1])for(const action of ['read','write','add'])assert.equal(scheduleAction(state,thread,action),state);
    return state.counter;
  });
  assert.deepEqual(outcomes,[2,1,1,1,1,2]);
  for(const order of ['AB','BA']){
    let state=startSchedule(true);
    for(const name of order){
      const thread=index(name);
      assert.equal(scheduleAction(state,thread,'read'),state);
      assert.equal(scheduleAction(state,thread,'write'),state);
      state=scheduleAction(state,thread,'add');
      assert.equal(scheduleAction(state,thread,'add'),state);
    }
    assert.equal(state.counter,2);
    assert.deepEqual(state.threads,[{next:null,local:null},{next:null,local:null}]);
  }
  const reset = startSchedule();
  assert.equal(reset.counter,0);
  assert.deepEqual(reset.history,[]);
  assert.deepEqual(reset.threads,[{next:'read',local:null},{next:'read',local:null}]);
});

test('every authored token maps to its expected bin, address and scalar tally',()=>{
  for(const {id,buffers,threads} of lessons.histogram.cases){
    const tokens=buffers.tokens.values;
    const hot=id==='hot';
    const mapping=histogramMapping(tokens,4,threads[0]);
    const expected=hot?[0,0,32,0]:[8,8,8,8];
    assert.deepEqual(histogramReference(tokens,4),{counts:expected,total:32});
    assert.equal(mapping.threads.length,32);
    for(let i=0;i<32;i++){
      assert.deepEqual(mapping.threads[i],{index:i,bin:hot?2:i%4,block:i<16?0:1,lane:i%16});
    }
    assert.deepEqual(mapping.bins,expected.map((length,bin)=>Array.from({length},(_,i)=>hot?i:4*i+bin)));
  }
  const reference={counts:[0,0,32,0],total:32};
  for(const x of [1,17,32]){
    const output=`counts = [0, 0, ${x}, 0]`;
    assert.deepEqual(classifyHistogramOutput(output,reference,false),{counts:[0,0,x,0],total:x,matches:x===32,valid:true});
    assert.equal(classifyHistogramOutput(output,reference,true).valid,x===32);
  }
  for(const output of ['counts = [1, 0, 32, 0]','counts = [0, 0, 33, 0]','counts = [0, 0, 0, 0]']){
    assert.equal(classifyHistogramOutput(output,reference,false).valid,false);
  }
  assert.equal(classifyHistogramOutput('Something else',reference,false),null);
});

// Replaced the dashboard UI with fixed diagrams; canonical browser, exact-source, recovery and run checks are in parallel-patterns-review.test.mjs and lesson-batch-two.test.mjs.
