import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {firstValuePrograms,firstValueStep,firstValueStages} from '../src/first-value-model.mjs';
import {lessons} from '../src/course.mjs';
import {standaloneProgram} from '../src/host-program.mjs';
import {launchChromium,reviewPreparation,serveBuild} from './browser-support.mjs';

const starter=standaloneProgram(await readFile(new URL('../src/kernels/first-value.py',import.meta.url),'utf8'),lessons['first-value'].cases[0]);

test('each supported complete program models three separate arrays at each source line',()=>{
  const programs=firstValuePrograms(starter);
  assert.equal(programs.size,8);
  for(const [source,{host,store,printed}] of programs){
    assert.ok(source.includes(host===0?'np.zeros(1, dtype=np.float32)':'np.array([5], dtype=np.float32)'));
    assert.ok(source.includes('out[0] = '+store));
    assert.equal(source.includes('print(out_host.tolist())'),printed);
    const expected=[[null,null,null],[null,null,null],[null,null,null],[host,null,null],
      [host,host,null],[host,host,null],[host,host,null],[host,host,null],[host,store,null],[host,store,store],[host,store,store]];
    assert.equal(firstValueStages.length,expected.length);
    expected.forEach((values,i)=>{
      const state=firstValueStep(programs.get(source),i);
      assert.deepEqual([state.host,state.device,state.result],values);
      assert.equal(state.compiled, i>=5 && i<=8);
      assert.equal(state.loaded, i>=6 && i<=8);
      assert.equal(state.thread, i===7 || i===8);
    });
  }
  assert.equal(programs.has(starter+'# custom\n'),false);
  assert.equal(programs.has(starter.replace('kernel[1, 1]','kernel[2, 1]')),false);
});

test('the fixed phone example remains unchanged through draft edits, restore, undo and reload',async t=>{
  const url=await serveBuild(t), browser=await launchChromium(t);
  const page=await browser.newPage({viewport:{width:320,height:740},reducedMotion:'reduce',hasTouch:true,permissions:['clipboard-read','clipboard-write']});
  await page.goto(url+'#lesson/first-value');
  const source=page.locator('.relationship-example');
  await source.waitFor();
  assert.equal(await source.locator('button,select').count(),0);
  const fixed=await source.innerHTML();
  assert.equal(await page.locator('.rel-host-device .rel-link').count(),3);
  assert.match(await source.innerText(),/out_host.*\[0.0\].*result.*\[42.0\]/s);
  assert.match(await page.locator('.lesson-explanation').innerText(),/The kernel updates the device array/);
  assert.equal(await page.locator('.first-value-compare,.first-value-check,.first-value-extension').count(),0);
  assert.equal(await page.locator('.first-value-exercises li').count(),3);
  assert.match(await page.locator('.first-value-exercises li').last().innerText(),/Explain why the two arrays contain different values/);
  assert.equal(await page.locator('#program-options').isVisible(),false);
  assert.equal(await page.locator('#guided-task').getAttribute('type'),'hidden');

  const prediction=page.locator('#prediction'),prompt=page.locator('#prediction-prompt');
  const fixedPrompt=await prompt.innerText();
  const editor=page.getByRole('textbox',{name:'Python program source'});
  const note='The original CPU array should stay at its initial value.';
  const edited=starter.replace('out[0] = 42','out[0] = 73').replace('np.zeros(1, dtype=np.float32)','np.array([5], dtype=np.float32)');
  await prediction.fill(note);
  const saved=()=>page.locator('#work-status').filter({hasText:'Learner work saved'}).waitFor();
  const readSource=async()=>{await editor.press('Control+a');await editor.press('Control+c');return page.evaluate(()=>navigator.clipboard.readText());};
  async function replace(text){
    await editor.press('Control+a');await page.keyboard.insertText(text);await saved();
  }
  await replace(edited);
  assert.equal(await readSource(),edited);
  assert.equal(await source.innerHTML(),fixed);
  assert.equal(await prompt.innerText(),fixedPrompt);
  await page.locator('#editor-tools > summary').click();
  await page.locator('#restore').click();await saved();
  assert.equal(await readSource(),starter);
  await page.locator('#editor-tools').evaluate(e=>e.open=true);
  await page.locator('#undo-restore').click();await saved();
  assert.equal(await readSource(),edited);
  assert.equal(await prediction.inputValue(),note);

  await replace(starter+'# independent draft\n');
  await page.reload();await editor.waitFor();
  assert.equal(await readSource(),starter+'# independent draft\n');
  assert.equal(await prediction.inputValue(),note);
  assert.equal(await source.innerHTML(),fixed);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
});

test('portrait lessons keep one task and prediction with the full-width editor',async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t);
  const page=await browser.newPage({viewport:{width:820,height:1180}});
  for(const slug of ['first-value','vector-add','grid-stride','softmax']){
    await page.goto(url+'#lesson/'+slug);
    await page.locator('.cm-content').waitFor();
    const task=page.locator(slug==='first-value'?'.first-value-exercises li:first-child':slug==='vector-add'?'.map-exercises li:first-child':slug==='grid-stride'?'.stride-exercises li:first-child':'#task-action'),question=page.locator('#prediction-prompt');
    assert.equal(await page.getByText(await task.innerText(),{exact:true}).count(),1);
    assert.equal(await page.getByText(await question.innerText(),{exact:true}).count(),1);
    const flow=await page.evaluate(()=>{
      const pos=id=>document.querySelector(id).getBoundingClientRect().top;
      return {
        model:document.querySelector('.value-trace, .first-value-walkthrough')?pos('.value-trace, .first-value-walkthrough'):null,
        task:pos(document.querySelector('.first-value-exercises')?'.first-value-exercises li:first-child':document.querySelector('#map-inputs')?'.map-exercises li:first-child':document.querySelector('.stride-exercises')?'.stride-exercises li:first-child':'#task-action'),prediction:pos('#prediction'),code:pos('#source'),console:pos('#console-title'),
        codeWidth:document.querySelector('.cm-scroller').clientWidth,
        lessonWidth:document.querySelector('.lab-layout').clientWidth
      };
    });
    if(slug!=='softmax')assert.ok(flow.model<flow.task);
    if(slug==='first-value'||slug==='vector-add'||slug==='grid-stride')assert.ok(flow.task<flow.code && flow.code<flow.prediction && flow.prediction<flow.console);
    else assert.ok(flow.task<flow.prediction && flow.prediction<flow.code && flow.code<flow.console);
    assert.ok(flow.codeWidth>=flow.lessonWidth*.95);
    if (slug==='first-value'||slug==='vector-add'||slug==='grid-stride') await page.locator('#prediction').focus();
    else await page.locator('#compare-prediction').press('Enter');
    assert.equal(await page.locator(':focus').getAttribute('id'),'prediction');
    const notes=page.locator('#prediction');
    await notes.fill('For the original inputs I expect the two largest probabilities to tie. After changing the exponentials I expect the finiteness check to fail. I will compare both rows and their sums.');
    assert.ok(await notes.evaluate(e=>e.scrollHeight<=e.clientHeight+1),'A short paragraph should remain readable in the answer field.');
    assert.equal(await page.locator('#program-options').evaluate(el=>el.open),false);
    if (slug==='first-value'||slug==='vector-add'||slug==='grid-stride') continue;
    await page.setViewportSize({width:320,height:340});
    await page.locator('#compare-prediction').press('Enter');
    const visible=await page.evaluate(()=>{
      const q=document.querySelector('#prediction-prompt').getBoundingClientRect();
      const evidence=document.querySelector('#prediction-evidence')?.getBoundingClientRect() ?? q;
      return q.top>=visualViewport.offsetTop && evidence.bottom<=visualViewport.offsetTop+visualViewport.height;
    });
    assert.ok(visible,'Returning from Console keeps the question and current evidence on screen.');
    await page.setViewportSize({width:820,height:1180});
  }
});
