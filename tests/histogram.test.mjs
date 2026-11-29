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

test('direct mapping, legal actions, local focus and authored-source recovery work through the lesson',async t=>{
  const [browser,url]=await Promise.all([launchChromium(t),serveBuild(t)]);
  const page=await browser.newPage({viewport:{width:320,height:740},hasTouch:true,reducedMotion:'reduce'});
  await page.goto(url+'#lesson/histogram');
  const get=id=>page.locator('#'+id);
  const token=index=>get('histogram-tokens').locator(`[data-index="${index}"]`);
  const bin=index=>get('histogram-bins').locator(`[data-index="${index}"]`);
  const action=(thread,name)=>get('histogram-threads').locator(`[data-thread="${thread}"][data-action="${name}"]`);
  const count=()=>get('histogram-counter').innerText();
  await token(0).waitFor();
  await token(0).press('ArrowRight');
  assert.equal(await token(1).evaluate(el=>el===document.activeElement),true);
  assert.equal(await bin(1).getAttribute('aria-pressed'),'true');
  await bin(2).tap();
  assert.equal(await get('histogram-tokens').locator('[aria-pressed="true"]').count(),8);
  assert.match(await get('histogram-selection').innerText(),/2, 6, 10, 14, 18, 22, 26, 30/);
  await get('case').selectOption('1');
  await bin(2).tap();
  assert.equal(await get('histogram-tokens').locator('[aria-pressed="true"]').count(),32);
  await bin(1).tap();
  assert.match(await get('histogram-selection').innerText(),/0 increments.*none/);
  const write=action(0,'write');
  assert.equal(await write.getAttribute('aria-disabled'),'true');
  assert.match(await get('histogram-next-0').innerText(),/Read before writing/);
  await write.press('Enter');
  assert.equal(await count(),'0');

  async function step(thread,name,expected,touch=false){
    const button=action(thread,name);
    await button.scrollIntoViewIfNeeded();
    await button.focus();
    const y=await page.evaluate(()=>scrollY);
    const before=await button.boundingBox();
    if(touch) await button.tap();
    else await button.press('Enter');
    assert.equal(await page.evaluate(()=>scrollY),y);
    assert.equal((await button.boundingBox()).y,before.y);
    assert.equal(await button.evaluate(el=>el===document.activeElement),true);
    assert.equal(await count(),String(expected));
    assert.equal(await get('histogram-schedule-code').locator('.current-line').getAttribute('data-phase'),name);
  }
  await step(0,'read',0);
  await step(1,'read',0,true);
  assert.match(await get('histogram-local-1').innerText(),/1/);
  await step(0,'write',1);
  await step(1,'write',1,true);
  assert.match(await get('histogram-why').innerText(),/increment was lost/);
  await get('histogram-reset').press('Enter');
  assert.equal(await count(),'0');
  for(const i of [0,1])assert.match(await get('histogram-local-'+i).innerText(),/unset/);
  await step(1,'read',0);
  await step(1,'write',1);
  await step(0,'read',1);
  await step(0,'write',2);
  await get('histogram-atomic').tap();
  assert.equal(await count(),'0');
  await step(1,'add',1);
  await step(0,'add',2,true);
  assert.match(await get('histogram-local-0').innerText(),/none/);

  const source = page.getByRole('textbox',{name:'Python program source'});
  const kernel = await readFile(new URL('../src/kernels/histogram.py',import.meta.url),'utf8');
  const hot = standaloneProgram(kernel,lessons.histogram.cases[1]);
  async function edit(program){
    await source.press('Control+a');
    await page.keyboard.insertText(program);
  }
  await get('prediction').fill('Hot case notes');
  await edit(variant(hot,['plain']));
  await get('histogram-identity').filter({hasText:'Plain increment'}).waitFor();
  assert.equal(await get('histogram-code').locator('.current-line').textContent(),'        counts[tokens[i]] += 1');
  await edit(hot+'\n# my saved notes\n');
  await get('histogram-map').waitFor({state:'hidden'});
  assert.equal(await count(),'2','hypothetical schedule is independent of editor source');
  await reviewPreparation(page);
  await get('guided-task').selectOption('hot');
  await reviewPreparation(page);
  await get('prepare-task').click();
  await get('histogram-map').waitFor();
  await reviewPreparation(page);
  await get('undo-prepare').click();
  await get('histogram-map').waitFor({state:'hidden'});
  assert.equal(await get('prediction').inputValue(),'Hot case notes');
  await get('editor-tools').evaluate(el=>el.open=true);
  await get('restore').click();
  await get('histogram-map').waitFor();
  assert.match(await get('histogram-identity').innerText(),/All tokens route to 2 · Atomic add/);
});
