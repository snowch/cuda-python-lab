import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {lessons} from '../src/course.mjs';
import {softmaxVariant,variant} from '../src/guided-experiments.mjs';
import {standaloneProgram} from '../src/host-program.mjs';
import {softmaxRow,unshiftedRow} from '../src/softmax-model.mjs';
import {parseSoftmaxOutput,stableOutputMatches} from '../src/softmax-trace.mjs';
import {launchChromium,reviewPreparation,serveBuild} from './browser-support.mjs';

const [extreme,wide]=lessons.softmax.cases;
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<=2e-7+2e-6*Math.abs(expected),`${actual} vs ${expected}`);

test('softmax models all 84 outputs, lane ownership, neutrals and both shared trees',()=>{
  for(const fixture of [extreme,wide]){
    const {cols,rows}=fixture.scalars;
    for(let r=0;r<rows;r++){
      const scores=fixture.buffers.values.values.slice(r*cols,(r+1)*cols);
      const model=softmaxRow(scores);
      const biggest=Math.max(...scores);
      const exp=scores.map(x=>Math.exp(x-biggest));
      const denominator=exp.reduce((a,b)=>a+b,0);
      assert.equal(model.max,biggest);
      assert.ok(model.denominator>=1);
      close(model.denominator,denominator);
      close(model.probabilities.reduce((a,b)=>a+b,0),1);
      assert.ok(model.probabilities.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
      for(const [column,value] of model.probabilities.entries()){
        close(value,exp[column]/denominator);
        assert.deepEqual(model.visits.flatMap((visit,lane)=>visit.includes(column)?[lane]:[]),[column%32]);
        const earlier=scores.indexOf(scores[column]);
        assert.equal(value,model.probabilities[earlier]);
      }
      const columns=Array.from({length:cols},(_,i)=>i);
      for(let lane=0;lane<32;lane++){
        const owned=columns.filter(i=>i%32===lane);
        assert.deepEqual(model.visits[lane],owned);
        assert.equal(model.initialMax[lane],Math.max(...owned.map(i=>scores[i])));
        close(model.initialSum[lane],owned.reduce((s,i)=>s+exp[i],0));
      }
      for(const kind of ['max','sum']){
        const steps=model.stages.filter(stage=>stage.kind===kind);
        assert.deepEqual(steps.map(x=>x.distance),[16,8,4,2,1]);
        let last=kind==='max'?model.initialMax:model.initialSum;
        for(const step of steps){
          assert.deepEqual(step.before,last);
          assert.equal(step.after.length,32);
          for(let lane=0;lane<32;lane++){
            if(lane>=step.distance){assert.equal(step.after[lane],last[lane]);continue;}
            const group=columns.filter(col=>col%step.distance===lane);
            if(kind==='max')assert.equal(step.after[lane],Math.max(...group.map(i=>scores[i])));
            else close(step.after[lane],group.reduce((sum,i)=>sum+exp[i],0));
          }
          last=step.after;
        }
      }
      const [initial,,,,,,capture,overwrite]=model.stages;
      assert.deepEqual(initial.before,Array(32).fill(null));
      assert.equal(capture.kind,'capture');
      assert.equal(overwrite.kind,'seedSum');
      assert.deepEqual(capture.before,capture.after);
      assert.deepEqual(overwrite.before,capture.after);
      assert.deepEqual(overwrite.after,model.initialSum);
      assert.equal(model.stages.at(-1).after[0],model.denominator);
    }
  }
  const [a,b]=[0,5].map(i=>extreme.buffers.values.values.slice(i,i+5));
  const first=softmaxRow(a),second=softmaxRow(b);
  assert.deepEqual(first.shifted,[0,-1,0,-3,-2000]);
  assert.equal(first.exp[0],1);
  assert.equal(first.probabilities[4],0);
  assert.equal(second.max,-1000);
  assert.equal(second.probabilities[2],second.probabilities[3]);
  assert.deepEqual(first.initialMax.slice(5),Array(27).fill(-Infinity));
  assert.deepEqual(first.initialSum.slice(5),Array(27).fill(0));
  assert.deepEqual(unshiftedRow(a).exp,[Infinity,Infinity,Infinity,Infinity,0]);
  assert.deepEqual(unshiftedRow(a).probabilities,[NaN,NaN,NaN,NaN,0]);
  assert.deepEqual(unshiftedRow(b).exp,[0,0,0,0,0]);
  assert.ok(unshiftedRow(b).probabilities.every(Number.isNaN));
  const wideRow=softmaxRow(wide.buffers.values.values.slice(0,37));
  assert.deepEqual(wideRow.visits[0],[0,32]);
  assert.equal(wideRow.visits.filter(x=>x.length===2).length,5);
});

test('softmax source identity and output checks preserve nonfinite stdout tokens',async()=>{
  const kernel=await readFile(new URL('../src/kernels/softmax.py',import.meta.url),'utf8');
  const source=standaloneProgram(kernel,extreme);
  assert.equal(softmaxVariant(source,source),'stable');
  assert.equal(softmaxVariant(variant(source,['sumRows']),source),'sums');
  assert.equal(softmaxVariant(variant(source,['unshift']),source),'raw');
  assert.equal(softmaxVariant(variant(source,['sumRows','unshift']),source),'raw');
  assert.equal(softmaxVariant(variant(source,['unshift','finite']),source),'raw-finite');
  assert.equal(softmaxVariant(variant(source,['sumRows','unshift','finite']),source),'raw-finite');
  assert.equal(softmaxVariant(source.replace(' - row_max',''),source),null);
  assert.equal(softmaxVariant(source+'# comment\n',source),null);
  const parsed=parseSoftmaxOutput('out = [[nan, inf, -inf, 0.0]]\nFalse');
  assert.deepEqual(parsed,{matrix:[['NaN','Inf','-Inf',0]],extra:['False']});
  assert.equal(stableOutputMatches(parsed.matrix,extreme),false);
  assert.equal(stableOutputMatches([extreme.expected.slice(0,5),extreme.expected.slice(5)],extreme),true);
  assert.equal(parseSoftmaxOutput('no output'),null);
});

// Replaced dashboard interaction tests: reuse-review.test.mjs and lesson-batch-two/three retain canonical routes and exact runs.
