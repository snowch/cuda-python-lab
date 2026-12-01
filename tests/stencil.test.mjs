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

test('stencil step, direct selection, source gate and draft recovery work on a phone',async t=>{
  const [browser,url]=await Promise.all([launchChromium(t),serveBuild(t)]);
  const page=await browser.newPage({viewport:{width:320,height:740},hasTouch:true,reducedMotion:'reduce'});
  await page.goto(url+'#lesson/stencil');
  const get=id=>page.locator('#'+id);
  const tile=(row,i)=>get('stencil-'+row).locator(`[data-index="${i}"]`);
  const reveal=get('stencil-reveal').locator('summary');
  const prompt=()=>get('prediction-prompt').innerText();
  const next=page.getByRole('button',{name:'Next stencil step'});
  const editor=page.getByRole('textbox',{name:'Python program source'});
  const edit=async text=>{await editor.press('Control+a');await page.keyboard.insertText(text);};
  await get('stencil-question').waitFor();
  assert.ok(await get('stencil-question').isVisible());
  assert.ok(await get('run').isVisible());
  assert.equal(await tile('outputs',0).isVisible(),false);
  assert.match(await prompt(),/direct reads.*out\[8\]/);
  await get('prediction').fill('25? I will check the three inputs.');
  await reveal.press('Enter');
  assert.equal(await reveal.evaluate(el=>el===document.activeElement),true);
  assert.equal(await next.isVisible(),false);
  assert.equal(await get('stencil-slots').isVisible(),false);
  assert.match(await get('stencil-path').innerText(),/values\[7\] = 8.*values\[9\] = 10.*sum is 27/);
  await tile('blocks',0).tap();
  await tile('outputs',0).tap();
  assert.match(await get('stencil-path').innerText(),/zero outside the array at -1.*sum is 3/);
  await tile('outputs',0).press('ArrowRight');
  assert.equal(await tile('outputs',1).evaluate(el=>el===document.activeElement),true);

  await get('case').selectOption('1');
  await get('prediction').fill('Block 1 needs the value at position 7.');
  assert.match(await prompt(),/shared tile.*out\[8\]/);
  assert.equal(await tile('slots',0).getAttribute('data-state'),'unset');
  assert.equal(await get('stencil-count').innerText(),'1 / 4');
  await next.press('Enter');
  await tile('slots',0).tap();
  assert.match(await get('stencil-path').innerText(),/Lane 0 writes tile\[0\] with 8.*values\[7\] = 8.*out\[8\]/);
  await next.press('Enter');
  assert.equal(await get('stencil-count').innerText(),'3 / 4');
  assert.equal(await next.evaluate(el=>el===document.activeElement),true);
  assert.match(await tile('lanes',7).getAttribute('aria-label'),/participates in the barrier/);
  await next.press('Enter');
  assert.match(await tile('outputs',0).getAttribute('aria-label'),/out\[8\], 27/);
  await tile('blocks',0).tap();
  await tile('slots',9).press('Enter');
  assert.match(await get('stencil-path').innerText(),/Lane 7 writes tile\[9\] with 9.*values\[8\] = 9.*out\[7\]/);

  const shared=starter(lesson.cases[1]);
  const omitted=variant(shared,['halo']);
  await edit(omitted);
  assert.match(await prompt(),/tile\[0\] = 0.0.*out\[8\]/);
  await tile('blocks',1).tap();
  await next.press('Enter');
  assert.equal(await tile('slots',0).getAttribute('data-state'),'zero');
  await tile('inputs-grid',0).tap();
  assert.equal(await tile('slots',0).getAttribute('aria-pressed'),'false');
  assert.match(await get('stencil-path').innerText(),/values\[7\] holds 8.*edited assignment supplies zero/);
  await edit(omitted+'# learner draft\n');
  assert.match(await prompt(),/edited program print/);
  assert.equal(await get('stencil-model').isVisible(),false);
  assert.ok(await get('run').isVisible());
  await reviewPreparation(page);
  await get('guided-task').selectOption('tail');
  await reviewPreparation(page);
  await get('prepare-task').click();
  await get('stencil-model').waitFor();
  assert.equal(await get('case').inputValue(),'2');
  assert.match(await prompt(),/partial tile.*out\[8\] and out\[12\]/);
  await reviewPreparation(page);
  await get('undo-prepare').click();
  await get('stencil-model').waitFor({state:'hidden'});
  assert.equal(await get('case').inputValue(),'2');
  await get('case').selectOption('1');
  assert.match(await prompt(),/edited program print/);
  await get('editor-tools').evaluate(el=>el.open=true);
  await get('restore').click();
  await get('stencil-model').waitFor();
  await get('editor-tools').evaluate(el=>el.open=true);
  await get('undo-restore').click();
  await get('stencil-model').waitFor({state:'hidden'});
  assert.equal(await get('prediction').inputValue(),'Block 1 needs the value at position 7.');
  await page.reload();await editor.waitFor();
  assert.equal(await get('prediction').inputValue(),'Block 1 needs the value at position 7.');
  await get('case').selectOption('0');
  assert.equal(await get('prediction').inputValue(),'25? I will check the three inputs.');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320);
});
