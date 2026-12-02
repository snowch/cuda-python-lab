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

test('precision selects threads and rounds in two steps while retaining notes and drafts',async t=>{
  const [browser,url]=await Promise.all([launchChromium(t),serveBuild(t)]);
  const page=await browser.newPage({viewport:{width:320,height:740},hasTouch:true,reducedMotion:'reduce'});
  await page.goto(url+'#lesson/precision');
  const get=id=>page.locator('#'+id);
  const thread=i=>get('precision-threads').locator(`[data-index="${i}"]`);
  const reveal=get('precision-reveal').locator('summary');
  const next=page.getByRole('button',{name:'Next rounding step'});
  const editor=page.getByRole('textbox',{name:'Python program source'});
  const edit=async text=>{await editor.press('Control+a');await page.keyboard.insertText(text);};
  await editor.waitFor();
  assert.ok(await get('run').isVisible());
  assert.equal(await get('precision-exact').isVisible(),false);
  await get('prediction').fill('My larger thread prediction.');
  await reveal.press('Enter');
  assert.match(await get('precision-exact').innerText(),/16,777,217/);
  assert.match(await get('precision-chosen').innerText(),/16,777,216/);
  assert.equal(await get('precision-exact-marker').evaluate(el=>el.style.left),'50%');
  assert.equal(await get('precision-result-marker').evaluate(el=>el.style.left),'0%');
  await next.press('Enter');
  assert.match(await get('precision-chosen').innerText(),/Rounded value: 0/);
  assert.equal(await next.evaluate(el=>el===document.activeElement),true);
  await thread(0).tap();await thread(0).press('ArrowRight');
  assert.ok(await thread(1).evaluate(el=>el===document.activeElement));
  assert.match(await get('precision-chosen').innerText(),/Rounded value: 1/);
  const near=starter(lesson.cases[0]);
  await edit(variant(near,['regroup']));
  assert.match(await get('prediction-prompt').innerText(),/adding a\[i\] and c\[i\] first/);
  assert.match(await get('precision-code').locator('.current-line').innerText(),/a\[i\] \+ c\[i\]/);
  await edit(variant(near,['regroup'])+'# draft\n');
  assert.equal(await get('precision-model').isVisible(),false);
  assert.match(await get('prediction-prompt').innerText(),/edited program print/);
  await reviewPreparation(page);
  await get('guided-task').selectOption('small');
  await reviewPreparation(page);await get('prepare-task').click();await get('precision-model').waitFor();
  assert.equal(await get('case').inputValue(),'1');
  assert.match(await get('prediction-prompt').innerText(),/Smaller integers/);
  await reviewPreparation(page);await get('undo-prepare').click();
  await get('prediction-prompt').filter({hasText:/adding a\[i\] and c\[i\] first/}).waitFor();
  await get('precision-model').waitFor();
  assert.match(await get('prediction-prompt').innerText(),/adding a\[i\] and c\[i\] first/);
  await get('case').selectOption('0');
  await get('precision-model').waitFor({state:'hidden'});
  assert.equal(await get('precision-model').isVisible(),false);
  await get('editor-tools').evaluate(el=>el.open=true);await get('restore').click();
  await get('precision-model').waitFor();
  await get('editor-tools').evaluate(el=>el.open=true);await get('undo-restore').click();
  await get('precision-model').waitFor({state:'hidden'});
  assert.equal(await get('prediction').inputValue(),'My larger thread prediction.');
  await page.reload();await editor.waitFor();
  assert.equal(await get('prediction').inputValue(),'My larger thread prediction.');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320);
});
