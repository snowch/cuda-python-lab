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

test('gather compares dependencies on a phone and preserves both saved notes across source changes',async t=>{
  const [browser,url]=await Promise.all([launchChromium(t),serveBuild(t)]);
  const page=await browser.newPage({viewport:{width:320,height:740},hasTouch:true,reducedMotion:'reduce'});
  await page.goto(url+'#lesson/gather');
  const get=id=>page.locator('#'+id);
  const tile=(group,i)=>get('gather-'+group).locator(`[data-index="${i}"]`);
  const reveal=get('gather-reveal').locator('summary');
  const prompt=()=>get('prediction-prompt').innerText();
  await get('gather-question').waitFor();
  assert.ok(await get('gather-question').isVisible());
  assert.ok(await get('run').isVisible());
  assert.equal(await get('gather-outputs').isVisible(),false);
  assert.match(await prompt(),/Consecutive positions.*print at out\[1\]/);
  await get('prediction').fill('The second output should be 101.');
  await reveal.press('Enter');
  assert.equal(await reveal.evaluate(el=>el===document.activeElement),true);
  await tile('indices',1).tap();
  assert.match(await get('gather-path').innerText(),/indices\[1\] at byte 4 and gets 1.*writes 101 to out\[1\] at byte 4/);
  await tile('indices',1).press('ArrowRight');
  assert.equal(await tile('indices',2).evaluate(el=>el===document.activeElement),true);
  assert.equal(await tile('outputs',2).getAttribute('aria-pressed'),'true');
  await tile('values',63).tap();
  assert.match(await get('gather-path').innerText(),/byte 252.*No active lanes/);
  assert.equal(await get('gather-outputs').locator('[aria-pressed=true]').count(),0);
  await get('case').selectOption('1');
  await tile('outputs',1).tap();
  assert.match(await get('gather-path').innerText(),/indices\[1\] at byte 4 and gets 8.*values\[8\] at byte 32.*108/);
  await tile('values',8).press('Enter');
  assert.match(await get('gather-path').innerText(),/Readers: lane 1.*Output positions: 1/);
  await get('gather-repeat').locator('summary').press('Enter');
  await tile('repeat-values',9).tap();
  assert.match(await get('gather-repeat-path').innerText(),/Lanes 1, 3, 5, 7.*outputs at positions 1, 3, 5, 7/);
  assert.match(await get('gather-sectors').innerText(),/Indices reads 1.*Values reads 8/);
  await get('prediction').fill('The spaced starter should print 108 at out[1].');
  const kernel=await readFile(new URL('../src/kernels/gather.py',import.meta.url),'utf8');
  const starter=standaloneProgram(kernel,spaced);
  const editor=page.getByRole('textbox',{name:'Python program source'});
  async function edit(text){await editor.press('Control+a');await page.keyboard.insertText(text);}
  const direct=variant(starter,['direct']);
  await edit(direct);
  assert.match(await prompt(),/values\[i\].*out\[1\]/);
  assert.match(await get('gather-sectors').innerText(),/Indices reads 0.*Values reads 1/);
  assert.equal(await get('gather-indices').isVisible(),false);
  assert.match(await get('gather-code').locator('.current-line').innerText(),/values\[i\]/);
  await edit(direct+'# learner draft\n');
  assert.match(await prompt(),/edited program print/);
  assert.equal(await get('gather-model').isVisible(),false);
  assert.ok(await get('run').isVisible());
  await reviewPreparation(page);
  await get('guided-task').selectOption('direct');
  await reviewPreparation(page);
  await get('prepare-task').click();
  await get('gather-model').waitFor();
  await reviewPreparation(page);
  await get('undo-prepare').click();
  await get('gather-model').waitFor({state:'hidden'});
  await get('editor-tools').evaluate(el=>el.open=true);
  await get('restore').click();
  await get('gather-model').waitFor();
  await get('editor-tools').evaluate(el=>el.open=true);
  await get('undo-restore').click();
  await get('gather-model').waitFor({state:'hidden'});
  await get('editor-tools').evaluate(el=>el.open=true);
  await get('restore').click();
  await get('gather-model').waitFor();
  assert.match(await prompt(),/Spaced positions.*print at out\[1\]/);
  assert.equal(await get('prediction').inputValue(),'The spaced starter should print 108 at out[1].');
  await page.reload();await editor.waitFor();
  assert.equal(await get('prediction').inputValue(),'The spaced starter should print 108 at out[1].');
  await get('case').selectOption('0');
  assert.equal(await get('prediction').inputValue(),'The second output should be 101.');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320);
});
