import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {lessons} from '../src/course.mjs';
import {splitProgram, standaloneProgram} from '../src/host-program.mjs';
import {strideObservation, stridePrograms, visitsForLaunch} from '../src/grid-stride-model.mjs';
import {launchChromium,reviewPreparation,serveBuild} from './browser-support.mjs';

const kernel=await readFile(new URL('../src/kernels/grid-stride.py',import.meta.url),'utf8');
const fixtures=lessons['grid-stride'].cases;
const fixture=fixtures[0], starter=standaloneProgram(kernel,fixture);

test('grid and block-width stride agree with independent modular arithmetic for every thread and element',()=>{
  for(const f of fixtures){
    const clean=standaloneProgram(kernel,f), sources=stridePrograms(clean,f);
    assert.ok(sources.has(clean));
    assert.equal(sources.size,f.scalars.n===35?12:6);
    for(const p of sources.values()){
      const {n,blocks,width,stride,model}=p, total=blocks*width;
      const ids=Array.from({length:total},(_,index)=>index);
      const cells=Array.from({length:n},(_,index)=>index);
      for(const thread of model.threads){
        assert.equal(thread.block*width+thread.local,thread.first);
        assert.deepEqual(thread.visits,cells.filter(i=>i>=thread.first && (i-thread.first)%stride===0));
      }
      const owners=cells.map(i=>ids.filter(thread=>thread<=i && (i-thread)%stride===0));
      assert.deepEqual(model.owners,owners);
      assert.deepEqual(model.counts,owners.map(list=>list.length));
      assert.equal(model.total,owners.flat().length);
      assert.equal(model.missed,0);
      assert.equal(model.active,Math.min(n,total));
      assert.equal(model.once,p.rule==='grid'?n:Math.min(n,width));
      assert.equal(model.repeated,n-model.once);
      if(p.kind==='count'){
        assert.match(p.source,/np.zeros\(\d+, dtype=np.int32\)/);
        assert.match(p.source,/cuda.atomic.add\(out, i, 1\)/);
        assert.equal(splitProgram(p.source).kernel,splitProgram(p.sharedRule==='grid'?clean:clean.replace('cuda.gridDim.x * cuda.blockDim.x','cuda.blockDim.x')).kernel);
      }
    }
    assert.equal(sources.has(clean+'# unrestricted learner edit\n'),false);
  }
  assert.deepEqual(visitsForLaunch(35,2,8,16).threads[3].visits,[3,19]);
  assert.deepEqual(visitsForLaunch(35,2,4,8).threads[3].visits,[3,11,19,27]);
  const bad=visitsForLaunch(35,2,4,4);
  assert.deepEqual(bad.threads[3].visits,[3,7,11,15,19,23,27,31]);
  assert.deepEqual(bad.threads[7].visits,[7,11,15,19,23,27,31]);
  assert.equal(bad.owners.findIndex(owners=>owners.includes(3)&&owners.includes(7)),7);
  assert.equal(visitsForLaunch(7,2,8,16).threads[7].visits.length,0);
});

test('a simulator array comparison cannot hide a repeated visit or certify another cell',()=>{
  const programs=[...stridePrograms(starter,fixture).values()];
  const run=programs.find(p=>p.rule==='block' && p.kind==='count' && p.width===4);
  const {counts}=run.model;
  assert.match(strideObservation(run,counts,7),/printed 2.*also counts 2 here/);
  const different=counts.with(7,1);
  assert.match(strideObservation(run,different,7),/printed 1.*counts 2.*disagree/);
  assert.match(strideObservation(run,different,2),/At index 7.*disagree/);
  const multiply=programs.find(p=>p.rule==='block' && p.kind==='multiply' && p.width===4);
  assert.match(strideObservation(multiply,multiply.inputs.map(i=>i*2),7),/out\[7\] = 16.*data race/);
});

test('the visit map, preview, shared kernel, prediction and undo agree with the open editor',async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t),page=await browser.newPage({viewport:{width:320,height:844}});
  await page.goto(url+'#lesson/grid-stride');
  const id=name=>page.locator('#'+name), editor=page.getByRole('textbox',{name:'Python program source'});
  await id('stride-context').filter({hasText:/16 threads|2 blocks × 8/}).waitFor();
  const note='With the original launch, thread 3 visits indices 3 and 19.';
  await id('prediction').fill(note);
  const saved=()=>id('work-status').filter({hasText:'Learner work saved'}).waitFor();
  await saved();
  await page.getByRole('button',{name:'Next visit'}).press('Enter');
  await page.getByRole('button',{name:'Next visit'}).press('Enter');
  assert.match(await id('stride-guard').innerText(),/19 < 35 is true.*40/);
  await page.getByRole('button',{name:'Next visit'}).press('Enter');
  assert.match(await id('stride-guard').innerText(),/35 < 35 is false/);
  assert.equal((await id('stride-code').locator('.current-line').innerText()).trim(),'for i in range(first, n, stride):');
  assert.equal(await id('stride-body').locator('select').count(),0);

  assert.equal(await id('stride-apply').isVisible(),true);
  assert.equal(await id('program-options').evaluate(el=>el.open),false);
  await id('stride-width').selectOption('4');
  await id('stride-rule').selectOption('block');
  assert.match(await id('stride-preview').textContent(),/kernel\[2, 4\].*stride = cuda.blockDim.x/s);
  assert.match(await id('stride-scope').textContent(),/shared kernel/);
  assert.match(await id('prediction-prompt').textContent(),/stride 16/);
  await id('stride-apply').click();
  await id('prediction-prompt').filter({hasText:'stride 4'}).waitFor();
  await saved();
  assert.match(await id('stride-counts').textContent(),/4 visited once, 31 visited more than once.*66 modeled visits/);
  await page.getByRole('button',{name:'7 ×2 · Index 7, 2 modeled visits',exact:true}).press('Enter');
  assert.match(await id('stride-owners').textContent(),/first index shared by these threads is 7/);
  assert.deepEqual(await id('stride-owner-paths').locator('li').allTextContents(),[
    'Block 0, thread 3 (global 3) visits 3, 7, 11, 15, 19, 23, 27, 31.',
    'Block 1, thread 3 (global 7) visits 7, 11, 15, 19, 23, 27, 31.',
  ]);
  assert.deepEqual(await id('stride-blocks').locator('[aria-pressed="true"]').evaluateAll(els=>els.map(e=>Number(e.dataset.index))),[3,7]);
  assert.equal(await id('stride-stage').innerText(),'Inspect owners');
  // The faulty multiplication changes the shared kernel. Confirm another
  // case inherits it, then confirm undo restores the former shared source.
  await id('case').selectOption('2');
  await id('stride-context').filter({hasText:'stride 8.'}).waitFor();
  await id('case').selectOption('0');
  await saved();
  await reviewPreparation(page);
  await id('undo-prepare').click();
  await id('stride-context').filter({hasText:'stride 16.'}).waitFor();
  await id('case').selectOption('2');
  await id('stride-context').filter({hasText:'stride 16.'}).waitFor();
  await id('case').selectOption('0');
  await saved();
  await id('stride-width').selectOption('4');
  await id('stride-rule').selectOption('block');
  await id('stride-apply').click();
  await id('prediction-prompt').filter({hasText:'stride 4'}).waitFor();
  await saved();
  await id('stride-kind').selectOption('count');
  assert.match(await id('stride-scope').textContent(),/only the open case/);
  await id('stride-apply').click();
  await id('prediction-prompt').filter({hasText:'visit counter'}).waitFor();
  assert.equal(await id('guided-task').inputValue(),'explore');
  assert.equal(await id('prediction-label').textContent(),'Your prediction');
  assert.match(await id('stride-counter-note').textContent(),/starts at zero.*atomic increment counts every addition/);
  assert.equal(await id('stride-counter-note').isVisible(),true);
  assert.match(await id('stride-code').innerText(),/cuda.atomic.add\(out, i, 1\)/);
  assert.doesNotMatch(await id('stride-code').innerText(),/out\[i\] = values/);
  assert.match(await id('stride-code').locator('.current-line').first().innerText(),/first = cuda.grid/);

  await saved();
  await reviewPreparation(page);
  await id('undo-prepare').click();
  await id('prediction-prompt').filter({hasText:/global thread 7/}).waitFor();
  await saved();
  assert.equal(await id('prediction').inputValue(),note);

  await id('case').selectOption('2');
  await id('stride-context').filter({hasText:/7 elements/}).waitFor();
  assert.match(await id('stride-counts').textContent(),/7 enter the loop · 9 skip it/);
  assert.match(await id('stride-guard').textContent(),/7 < 7 is false/);
  assert.equal(await id('prediction').inputValue(),'');
  await id('prediction').fill('Nine threads skip the loop.');
  await saved();
  await id('case').selectOption('0');
  assert.equal(await id('prediction').inputValue(),note);
  await id('compare-prediction').press('Enter');
  assert.equal(await page.locator(':focus').getAttribute('id'),'prediction');
  await editor.press('Control+a');
  await page.keyboard.insertText(starter+'# A custom edit\n');
  await id('stride-unavailable').waitFor();
  await saved();
  await page.reload();
  await id('stride-unavailable').waitFor();
  assert.equal(await id('prediction').inputValue(),note);
  assert.equal(await id('stride-body').isVisible(),false);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320);
  assert.equal(await id('stride-apply').isVisible(),true);
  assert.match(await id('stride-scope').textContent(),/Undo preparation reopens/);
  await id('stride-width').selectOption('4');
  await id('stride-apply').click();
  await id('stride-context').filter({hasText:'stride 8.'}).waitFor();
  await saved();
  await reviewPreparation(page);
  await id('undo-prepare').click();
  await id('stride-unavailable').waitFor();
  await id('editor-tools').locator('summary').click();
  const [download]=await Promise.all([page.waitForEvent('download'),id('download-source').click()]);
  assert.equal(await readFile(await download.path(),'utf8'),starter+'# A custom edit\n');
  assert.equal(await id('prediction').inputValue(),note);
});
