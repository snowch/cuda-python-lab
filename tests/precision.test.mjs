import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {lessons} from '../src/course.mjs';
import {precisionQuestion,precisionVariant,variant} from '../src/guided-experiments.mjs';
import {rounding,precisionTrace,precisionError,precisionOutput} from '../src/precision-model.mjs';
import {standaloneProgram} from '../src/host-program.mjs';
import {launchChromium,reviewPreparation,serveBuild} from './browser-support.mjs';

const lesson=lessons.precision;
const kernel=await readFile(new URL('../src/kernels/precision.py',import.meta.url),'utf8');
const starter=fixture=>standaloneProgram(kernel,fixture);

test('FP32 local spacing and both choices at a midpoint follow ties to even',()=>{
  const boundary=2**24;
  assert.deepEqual([rounding(boundary-1).down,rounding(boundary-1).up],[1,1]);
  assert.deepEqual([rounding(boundary).down,rounding(boundary).up],[1,2]);
  assert.deepEqual([rounding(boundary+2).down,rounding(boundary+2).up],[2,2]);
  assert.deepEqual([rounding(2**23).down,rounding(2**23).up],[.5,1]);
  for(const [exact,lower,upper,rounded] of [[boundary+1,boundary,boundary+2,boundary],[boundary+3,boundary+2,boundary+4,boundary+4],[-boundary-1,-boundary-2,-boundary,-boundary]]){
    assert.deepEqual(rounding(exact),{exact,lower,upper,rounded,down:1,up:1,tie:true,even:true,representable:false});
  }
  assert.equal(rounding(0).upper,2**-149);
  assert.equal(rounding(0).lower,-(2**-149));
  assert.equal(rounding(Infinity),null);
  assert.equal(rounding(NaN),null);
});

test('precision model matches both additions and the exact sum for the authored cases',()=>{
  const boundary=2**24;
  for(const [a,first,output] of [[boundary,boundary,0],[2**23,2**23+1,1],[100,101,1],[1000,1001,1],[boundary-1,boundary,1]]){
    const initial=precisionTrace(a,1,-a);
    assert.equal(initial.first.exact,a+1);assert.equal(initial.first.rounded,first);
    assert.equal(initial.second.exact,first-a);assert.equal(initial.output,output);
    assert.equal(initial.reference,1);
    const regroup=precisionTrace(a,1,-a,'regrouped');
    assert.equal(regroup.first.exact,0);assert.equal(regroup.first.rounded,0);
    assert.equal(regroup.second.exact,1);assert.equal(regroup.output,1);assert.equal(regroup.reference,1);
  }
  assert.deepEqual(precisionError(0,1),{absolute:1,relative:1});
  assert.deepEqual(precisionError(1,1),{absolute:0,relative:0});
  assert.deepEqual(precisionError(1,0),{absolute:1,relative:null});
  assert.deepEqual(precisionOutput('out = [0.0, 1.0]',2),[0,1]);
  assert.equal(precisionOutput('out = [NaN, 1]',2),null);
  assert.equal(precisionOutput('out = [1,1,1]',2),null);
  assert.equal(precisionTrace(1,NaN,0),null);
  assert.equal(precisionTrace(1,1,0,'other'),null);
});

test('the source gate distinguishes both groupings in both cases',()=>{
  for(const fixture of lesson.cases){
    const initial=starter(fixture),regroup=variant(initial,['regroup']);
    assert.equal(precisionVariant(initial,initial),'starter');
    assert.equal(precisionVariant(regroup,initial),'regrouped');
    assert.equal(precisionVariant(regroup+'# draft\n',initial),null);
    assert.match(precisionQuestion('starter',lesson,fixture),/out\[0\] and out\[1\]/);
    assert.match(precisionQuestion('regrouped',lesson,fixture),/adding a\[i\] and c\[i\] first/);
  }
});

// Dashboard-only assertions replaced by design-review.test.mjs and canonical batch tests.
