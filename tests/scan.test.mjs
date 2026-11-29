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

test('scan phases, padding, flag selection and recovery agree with the source on a phone',async t=>{
  const [browser,url]=await Promise.all([launchChromium(t),serveBuild(t)]);
  const page=await browser.newPage({viewport:{width:320,height:740},hasTouch:true,reducedMotion:'reduce'});
  await page.goto(url+'#lesson/scan');
  const get=id=>page.locator('#'+id);
  const next=page.locator('#scan-model [data-next]'),prev=page.locator('#scan-model [data-prev]');
  const lane=index=>get('scan-lanes').locator(`[data-index="${index}"]`);
  const flag=index=>get('scan-flags').locator(`[data-index="${index}"]`);
  await lane(6).waitFor();
  assert.equal(await get('scan-count').innerText(),'1 / 15');
  assert.ok(await get('scan-check').isVisible());
  assert.equal(await get('scan-check').evaluate(el=>el.open),false);
  assert.equal(await page.locator('.scan-trace select').count(),1);
  assert.equal(await prev.getAttribute('aria-disabled'),'true');
  await prev.press('Enter');
  assert.equal(await get('scan-count').innerText(),'1 / 15');
  await lane(6).press('ArrowRight');
  assert.equal(await lane(7).evaluate(el=>el===document.activeElement),true);
  assert.match(await get('scan-selected').innerText(),/outside the input.*zero/);
  await next.scrollIntoViewIfNeeded();
  await next.focus();
  const scroll=await page.evaluate(()=>scrollY);
  const grid=await get('scan-lanes').boundingBox();
  await next.press('Enter');
  assert.equal(await page.evaluate(()=>scrollY),scroll);
  assert.equal((await get('scan-lanes').boundingBox()).y,grid.y);
  assert.equal(await next.evaluate(el=>el===document.activeElement),true);
  assert.match(await lane(7).getAttribute('aria-label'),/Barrier Pad/);
  assert.equal(await get('scan-code').locator('.current-line').textContent(),'    cuda.syncthreads()');
  await lane(6).tap();
  for(const [distance,slot] of [[1,5],[2,4],[4,2]]){
    await next.press('Enter');
    assert.match(await get('scan-stage').innerText(),new RegExp('Read at distance '+distance));
    assert.match(await get('scan-selected').innerText(),new RegExp('scratch\\['+slot+'\\]'));
    assert.equal(await lane(slot).getAttribute('data-partner'),'true');
    await next.press('Enter');
    assert.match(await get('scan-code').locator('.current-line').textContent(),/^        cuda.syncthreads/);
    assert.match(await lane(0).getAttribute('aria-label'),/Barrier Input/);
    await next.press('Enter');
    assert.equal((await get('scan-code').locator('.current-line').allTextContents()).at(-1),'            scratch[lane] += previous');
    await next.press('Enter');
    assert.match(await get('scan-stage').innerText(),/Write barrier/);
  }
  await next.scrollIntoViewIfNeeded();
  await next.focus();
  const beforeStore=(await get('scan-lanes').boundingBox()).y;
  await next.press('Enter');
  assert.equal((await get('scan-lanes').boundingBox()).y,beforeStore);
  assert.match(await get('scan-selected').innerText(),/out\[6\] = 4/);
  assert.match(await lane(7).getAttribute('aria-label'),/Skip store Pad/);
  assert.ok(await get('scan-lanes').getByRole('button').evaluateAll(tiles=>tiles.every(tile=>tile.scrollWidth<=tile.clientWidth+1&&tile.scrollHeight<=tile.clientHeight+1)));
  assert.equal(await next.getAttribute('aria-disabled'),'true');
  await prev.press('Enter');
  assert.match(await get('scan-stage').innerText(),/Write barrier/);
  await get('scan-reset').press('Enter');
  assert.equal(await get('scan-count').innerText(),'1 / 15');
  assert.match(await lane(6).getAttribute('aria-label'),/Prev —/);
  await flag(1).tap();
  assert.match(await get('scan-destination-note').innerText(),/no destination/);
  assert.equal(await get('scan-destinations').locator('[data-selected=true]').count(),0);
  await flag(1).press('ArrowRight');
  assert.match(await get('scan-destinations').locator('[data-selected=true]').innerText(),/Slot 1 · input 2/);
  assert.equal(await flag(2).evaluate(el=>el===document.activeElement),true);
  assert.match(await get('scan-order').innerText(),/\[0, 2, 3, 6\]/);

  await get('prediction').fill('Seven prefix totals');
  await get('case').selectOption('1');
  assert.equal(await get('scan-count').innerText(),'1 / 19');
  assert.equal(await get('scan-positions').isVisible(),false);
  assert.equal(await get('scan-weights-note').isVisible(),true);
  assert.match(await get('scan-identity').innerText(),/Weighted counts/);
  await get('prediction').fill('Expected 26');
  const source=page.getByRole('textbox',{name:'Python program source'});
  const kernel=await readFile(new URL('../src/kernels/scan.py',import.meta.url),'utf8');
  const starter=standaloneProgram(kernel,lessons.scan.cases[1]);
  await source.press('Control+a');
  await page.keyboard.insertText(starter+'\n# My saved scan draft\n');
  await get('scan-model').waitFor({state:'hidden'});
  assert.match(await get('scan-identity').innerText(),/Custom Python/);
  await reviewPreparation(page);
  await get('guided-task').selectOption('weights');
  await reviewPreparation(page);
  await get('prepare-task').click();
  await get('scan-model').waitFor();
  await reviewPreparation(page);
  await get('undo-prepare').click();
  await get('scan-model').waitFor({state:'hidden'});
  await get('editor-tools').evaluate(el=>el.open=true);
  await get('restore').click();
  await get('scan-model').waitFor();
  assert.equal(await get('prediction').inputValue(),'Expected 26');
  await get('case').selectOption('0');
  assert.equal(await get('prediction').inputValue(),'Seven prefix totals');
  assert.equal(await get('scan-positions').isVisible(),true);
});
