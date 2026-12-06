import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {firstValuePrograms,firstValueStep,firstValueStages} from '../src/first-value-model.mjs';
import {coreStages} from '../src/first-value-trace.mjs';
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

test('the phone walkthrough follows the complete starter without jumping or altering a draft',async t=>{
  const url=await serveBuild(t), browser=await launchChromium(t);
  const page=await browser.newPage({viewport:{width:320,height:740},reducedMotion:'reduce',hasTouch:true});
  await page.goto(url+'#lesson/first-value');
  const source=page.locator('#worked-python');
  await source.waitFor();
  const toolbar = page.locator('.worked-toolbar');
  assert.equal(await toolbar.count(),1);
  assert.equal(await page.locator('#walkthrough [data-next]').count(),1);
  assert.equal(await page.locator('#walkthrough [data-prev]').count(),1);
  assert.equal(await toolbar.evaluate(el =>
    el.previousElementSibling?.classList.contains('worked-source') &&
    el.nextElementSibling?.classList.contains('worked-body')),true);
  assert.equal(await source.textContent(),starter.trimEnd());
  assert.ok(await source.locator('.tok-keyword').count()>0);
  assert.equal(await source.locator('.current-line').count(),1);
  assert.equal(await page.locator('#worked-architecture .value:visible').count(),1);
  const phone = page.locator('.diagram-phone');
  const wide = page.locator('.diagram-wide');
  assert.equal(await phone.isVisible(),true);
  assert.equal(await wide.isVisible(),false);
  assert.equal(await phone.locator('.activity, .instructions').count(),1);
  assert.match(await page.locator('.lesson-explanation').innerText(),/Compiling and loading make the instructions available\. The launch submits the work\./);
  assert.equal(await page.locator('.first-value-compare').getAttribute('aria-labelledby'),'expected-third-experiment');
  assert.match(await page.locator('.first-value-check').innerText(),/In the third experiment/);

  assert.equal(await page.locator('#worked-expected').textContent(),'');
  const next=page.locator('#walkthrough [data-next]'), previous=page.locator('#walkthrough [data-prev]');
  await page.locator('.worked-explanations').evaluate(e=>e.scrollIntoView({block:'center'}));
  await next.focus();
  const y=await page.evaluate(()=>scrollY);
  const geometry=async()=>page.locator('#worked-architecture').evaluate(e=>e.getBoundingClientRect().top+scrollY);
  const diagramTop=await geometry();
  for(let step=1;step<coreStages.length;step++){
    await next.press('Enter');
    assert.equal(await page.evaluate(()=>scrollY),y);
    assert.ok(Math.abs(await geometry()-diagramTop)<=1);
    assert.equal(await page.locator('#worked-stage').textContent(),coreStages[step].title);
    assert.deepEqual(new Set(await source.locator('.current-line').allTextContents()),new Set(coreStages[step].lines));
    assert.match(await page.locator('#worked-announcement').textContent(),new RegExp('Step '+(step+1)+' / 8'));
    const explanation = page.locator('.worked-explanation[aria-hidden=false]');
    assert.equal(await explanation.count(),1);
    if(step===4) {
      const text = await explanation.textContent();
      assert.match(text,/first 1 gives the number of blocks.*second 1 gives the number of threads per block.*out, the device array/s);
    }
    const typography = await phone.locator('text').evaluateAll(labels => labels.map(el=>parseFloat(getComputedStyle(el).fontSize)*el.getScreenCTM().a));
    assert.ok(typography.every(size=>size>=14));

  }
  assert.equal(await next.getAttribute('aria-disabled'),'true');
  assert.equal(await page.locator('#worked-expected').textContent(),'Expected from the starter · out = [42.0]');
  await previous.press('Enter');await previous.press('Enter');
  assert.deepEqual(await page.locator('#worked-architecture .value:visible').allTextContents(),['out_host [0]','out [42]']);
  assert.equal(await source.locator('.current-line').textContent(),'    out[0] = 42');
  assert.equal(await page.evaluate(()=>scrollY),y);

  const prediction=page.locator('#prediction'), prompt=page.locator('#prediction-prompt');
  const editor=page.getByRole('textbox',{name:'Python program source'});
  const note='The original CPU array should stay at its initial value.';
  const edited=starter.replace('out[0] = 42','out[0] = 73').replace('np.zeros(1, dtype=np.float32)','np.array([5], dtype=np.float32)');
  await prediction.fill(note);
  async function replace(text){
    await editor.press('Control+a');await page.keyboard.insertText(text);
    await page.locator('#work-status').filter({hasText:'Learner work saved'}).waitFor();
  }
  await replace(edited);
  assert.match(await prompt.textContent(),/host starts at 5 and the kernel stores 73/);
  assert.equal(await source.textContent(),starter.trimEnd());
  await reviewPreparation(page);
  const preparation=page.locator('#guided-task');
  await preparation.selectOption('host');
  assert.match(await page.locator('#setup-status').textContent(),/Prepare replaces the open program/);
  await page.locator('#prepare-task').click();
  await prompt.filter({hasText:'host starts at 0 and the kernel stores 73'}).waitFor();
  await page.locator('#undo-prepare').click();
  await prompt.filter({hasText:'host starts at 5 and the kernel stores 73'}).waitFor();
  assert.equal(await prediction.inputValue(),note);

  await replace(starter+'# independent draft\n');
  await page.reload();
  await prompt.filter({hasText:'What do you expect your program to print?'}).waitFor();
  assert.equal(await prediction.inputValue(),note);
  assert.equal(await source.textContent(),starter.trimEnd());
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth),true);
});

test('portrait lessons keep one task and prediction with the full-width editor',async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t);
  const page=await browser.newPage({viewport:{width:820,height:1180}});
  for(const slug of ['first-value','vector-add','softmax']){
    await page.goto(url+'#lesson/'+slug);
    await page.locator('.cm-content').waitFor();
    const task=page.locator(slug==='first-value'?'.first-value-exercises li:first-child':slug==='vector-add'?'#map-inputs > p:first-of-type':'#task-action'),question=page.locator('#prediction-prompt');
    assert.equal(await page.getByText(await task.innerText(),{exact:true}).count(),1);
    assert.equal(await page.getByText(await question.innerText(),{exact:true}).count(),1);
    const flow=await page.evaluate(()=>{
      const pos=id=>document.querySelector(id).getBoundingClientRect().top;
      return {
        model:document.querySelector('.value-trace, #worked-python')?pos('.value-trace, #worked-python'):null,
        task:pos(document.querySelector('#map-inputs')?'#map-inputs > p:first-of-type':'#task-action'),prediction:pos('#prediction'),code:pos('#source'),console:pos('#console-title'),
        codeWidth:document.querySelector('.cm-scroller').clientWidth,
        lessonWidth:document.querySelector('.lab-layout').clientWidth
      };
    });
    if(slug!=='softmax')assert.ok(flow.model<flow.task);
    if(slug==='vector-add')assert.ok(flow.task<flow.code && flow.code<flow.prediction && flow.prediction<flow.console);
    else assert.ok(flow.task<flow.prediction && flow.prediction<flow.code && flow.code<flow.console);
    assert.ok(flow.codeWidth>=flow.lessonWidth*.95);
    if (slug==='first-value') await page.locator('#prediction').focus();
    else await page.locator('#compare-prediction').press('Enter');
    assert.equal(await page.locator(':focus').getAttribute('id'),'prediction');
    const notes=page.locator('#prediction');
    await notes.fill('For the original inputs I expect the two largest probabilities to tie. After changing the exponentials I expect the finiteness check to fail. I will compare both rows and their sums.');
    assert.ok(await notes.evaluate(e=>e.scrollHeight<=e.clientHeight+1),'A short paragraph should remain readable in the answer field.');
    assert.equal(await page.locator('#program-options').evaluate(el=>el.open),false);
    if (slug==='first-value') continue;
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
