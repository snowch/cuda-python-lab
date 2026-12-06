import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {lessons} from '../src/course.mjs';
import {gatherAccesses,gatherOutputMatches} from '../src/gather-model.mjs';
import {gatherQuestion,gatherVariant,variant} from '../src/guided-experiments.mjs';
import {standaloneProgram} from '../src/host-program.mjs';
import {launchChromium,reviewPreparation,serveBuild} from './browser-support.mjs';

const lesson=lessons.gather,[consecutive,spaced]=lesson.cases;
const values=Array.from({length:64},(_,i)=>100+i);

test('gather models the dependent address, output ownership and per-array sector sets',()=>{
  for(const [step,direct] of [[1,false],[8,false],[8,true]]){
    const indices=Array.from({length:8},(_,i)=>i*step);
    const model=gatherAccesses({values,indices,n:8,threads:12,direct});
    const positions=direct?Array.from({length:8},(_,i)=>i):indices;
    assert.deepEqual(model.output,positions.map(i=>100+i));
    for(let lane=0;lane<8;lane++){
      const word=positions[lane];
      assert.deepEqual(model.lanes[lane],{lane,active:true,value:100+word,
        index:direct?null:{word:lane,byte:4*lane,sector:0},
        read:{word,byte:4*word,sector:Math.floor(word/8)},
        write:{word:lane,byte:4*lane,sector:0}});
      assert.deepEqual(model.consumers[word],[lane]);
    }
    assert.deepEqual(model.lanes.slice(8),[8,9,10,11].map(lane=>({lane,active:false})));
    assert.deepEqual(model.indexSectors,direct?[]:[0]);
    assert.deepEqual(model.valueSectors,step===8&&!direct?[0,1,2,3,4,5,6,7]:[0]);
    assert.deepEqual(model.outputSectors,[0]);
  }
  const repeats=gatherAccesses({values,indices:[3,9,3,9,3,9,3,9],n:8,threads:8});
  assert.deepEqual(repeats.consumers[3],[0,2,4,6]);
  assert.deepEqual(repeats.consumers[9],[1,3,5,7]);
  assert.deepEqual(repeats.output,[103,109,103,109,103,109,103,109]);
  assert.deepEqual(repeats.valueSectors,[0,1]);
  for(const index of [-1,64,1.5,undefined]){
    assert.equal(gatherAccesses({values,indices:[0,index],n:2,threads:8}),null);
    assert.deepEqual(gatherAccesses({values,indices:[0,index],n:2,threads:8,direct:true}).output,[100,101]);
  }
  assert.equal(gatherAccesses({values:[100],indices:[0,0],n:2,threads:8,direct:true}),null);
  assert.ok(gatherOutputMatches('out = [100.0, 101.0]',[100,101]));
  assert.equal(gatherOutputMatches('out = [100, 108]',[100,101]),false);
  assert.equal(gatherOutputMatches('out = [100, 101]\nOld run',[100,101]),false);
});

test('gather prompts distinguish both starters, the exact direct edit and custom Python',async()=>{
  const kernel=await readFile(new URL('../src/kernels/gather.py',import.meta.url),'utf8');
  for(const fixture of [consecutive,spaced]){
    const source=standaloneProgram(kernel,fixture),direct=variant(source,['direct']);
    assert.equal(gatherVariant(source,source),'gather');
    assert.equal(gatherVariant(direct,source),'direct');
    assert.equal(gatherVariant(direct+'# custom\n',source),null);
    assert.match(gatherQuestion('gather',lesson,fixture),new RegExp(fixture.label+'.*out\\[1\\]'));
    assert.match(gatherQuestion('direct',lesson,fixture),/values\[i\].*out\[1\].*out\[7\]/);
    assert.match(gatherQuestion(null,lesson,fixture),/edited program print/);
  }
});

// Dashboard-only assertions replaced by design-review.test.mjs and canonical batch tests.
