import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {lessons} from '../src/course.mjs';
import {reductionTrace,reductionReference,checkReduction} from '../src/reduction-model.mjs';
import {standaloneProgram} from '../src/host-program.mjs';
import {launchChromium,serveBuild,reviewPreparation} from './browser-support.mjs';

const fixtures=lessons.reduction.cases;
const known=[[36,100],[36,100,54],[528,252]];
const totals=[136,190,780];

test('all reduction stages preserve lane ownership, pre-step operands, provenance and barrier membership',()=>{
  for(const [caseIndex,fixture] of fixtures.entries()){
    const model=reductionTrace(fixture),width=fixture.threads[0],n=fixture.scalars.n;
    const distances=width===8?[4,2,1]:[16,8,4,2,1];
    assert.deepEqual(model.stages.map(s=>s.kind),['allocate','load','barrier',...distances.flatMap(()=>['add','barrier']),'store']);
    assert.deepEqual(model.stages.filter(s=>s.kind==='add').map(s=>s.distance),distances);
    const ref=reductionReference(fixture.buffers.values.values,width);
    assert.deepEqual(ref,{partials:known[caseIndex],total:totals[caseIndex]});
    assert.deepEqual(model.partials,known[caseIndex]);
    // A slot last written at distance d contains the original indices
    // lane, lane+d, lane+2*d, ... within the same block.
    const lastDistance=Array(width).fill(width);
    for(const stage of model.stages){
      if(stage.kind==='barrier')assert.deepEqual(stage.participants,Array.from({length:width},(_,i)=>i));
      if(stage.kind==='add')for(let lane=0;lane<stage.distance;lane++)lastDistance[lane]=stage.distance;
      assert.equal(stage.slots.length,fixture.blocks[0]);
      for(const [block,cells] of stage.slots.entries()){
        assert.equal(cells.length,width);
        for(const [lane,cell] of cells.entries()){
          if(stage.kind==='allocate'){assert.deepEqual(cell,{value:null,origins:[]});continue;}
          const indices=[];
          for(let i=lane;i<width;i+=lastDistance[lane]){
            const global=block*width+i;
            if(global<n)indices.push(global);
          }
          assert.deepEqual(cell.origins,indices);
          assert.equal(cell.value,indices.reduce((sum,i)=>sum+i+1,0));
          if(stage.kind==='add'){
            const before=stage.before[block];
            if(lane<stage.distance)assert.equal(cell.value,before[lane].value+before[lane+stage.distance].value);
            else assert.deepEqual(cell,before[lane]);
          }
        }
      }
    }
    assert.ok(checkReduction('out = '+JSON.stringify(known[caseIndex]),ref));
    assert.equal(checkReduction('out = '+JSON.stringify([totals[caseIndex]]),ref),false);
    assert.equal(checkReduction('out = '+JSON.stringify(known[caseIndex])+'\nextra',ref),false);
  }
  const first=reductionTrace(fixtures[0]).stages.find(s=>s.kind==='add');
  assert.deepEqual([first.before[0][1].value,first.before[0][5].value,first.slots[0][1].value],[2,6,8]);
  assert.deepEqual(reductionTrace(fixtures[1]).stages[1].slots[2].map(cell=>cell.value),[17,18,19,0,0,0,0,0]);
  assert.deepEqual(reductionTrace(fixtures[2]).stages[1].slots[1].map(cell=>cell.value),[33,34,35,36,37,38,39,...Array(25).fill(0)]);
  for(const threads of [[7],[64],[8,2]])assert.throws(()=>reductionTrace({...fixtures[0],threads}),RangeError);
});

test('direct selection, phase barriers, real partials, learner notes, source withdrawal and undo',async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t),page=await browser.newPage({viewport:{width:820,height:1180},hasTouch:true,reducedMotion:'reduce'});
  await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  page.on('pageerror',error=>t.diagnostic(error.stack));
  await page.goto(url+'#lesson/reduction');
  const id=name=>page.locator('#'+name),slot=i=>id('reduction-slots').locator(`button[data-index="${i}"]`),block=i=>id('reduction-blocks').locator(`button[data-index="${i}"]`);
  const next=page.locator('.reduction-trace [data-next]'),prev=page.locator('.reduction-trace [data-prev]');
  const saved=()=>id('work-status').filter({hasText:'Learner work saved'}).waitFor();
  const kernel=await readFile(new URL('../src/kernels/reduction.py',import.meta.url),'utf8');
  const editor=page.getByRole('textbox',{name:'Python program source'});
  const exported=async()=>{await id('editor-tools').evaluate(el=>el.open=true);const d=page.waitForEvent('download');await id('download-source').click();const text=await readFile(await(await d).path(),'utf8');await id('editor-tools').evaluate(el=>el.open=false);return text;};
  await id('reduction-model').waitFor();
  assert.equal(await page.locator('.reduction-trace select').count(),1);
  assert.equal(await page.locator('.reduction-trace [data-next]').count(),1);
  assert.equal(await id('reduction-answer').isVisible(),false);
  assert.match(await id('reduction-question').innerText(),/which lane writes the first partner/);
  assert.equal(await id('reduction-slots').locator('button[data-role="Unset"]').count(),8);
  assert.match(await id('reduction-capacity').innerText(),/Slots 8–31 are unused/);
  assert.ok(await id('run').evaluate(el=>{
    const prediction=document.querySelector('.prediction'),source=document.querySelector('#source');
    return Boolean(prediction.compareDocumentPosition(source)&Node.DOCUMENT_POSITION_FOLLOWING)
      && Boolean(source.compareDocumentPosition(el)&Node.DOCUMENT_POSITION_FOLLOWING)
      && el.getBoundingClientRect().top-source.getBoundingClientRect().bottom<=44;
  }));
  await id('reduction-check').locator('summary').press('Enter');
  assert.match(await id('reduction-answer').innerText(),/Lane 5 writes the partner/);
  await slot(1).tap();
  assert.match(await id('reduction-selected').innerText(),/Lane 1.*no defined value/);
  await next.press('Enter');assert.match(await id('reduction-stage').innerText(),/Load inputs/);
  assert.match(await id('reduction-selected').innerText(),/values\[1\] = 2/);
  await next.press('Enter');assert.equal(await id('reduction-slots').locator('[data-role="Barrier"]').count(),8);
  assert.deepEqual(await id('reduction-code').locator('.current-line').allTextContents(),['    cuda.syncthreads()']);
  const initialBarrier = id('reduction-explanations').locator('.worked-explanation[aria-hidden="false"]');
  assert.ok(await initialBarrier.isVisible());
  const definition = await initialBarrier.innerText();
  assert.match(definition,/the lanes in this reduction all reach the same block barrier/);
  assert.match(definition,/All 8 lanes participate, including padded and non-adding lanes/);
  assert.match(definition,/Afterward, threads in this block can see the earlier shared-memory writes/);
  assert.match(definition,/read its partner’s starting value/);
  assert.match(definition,/Each block has its own barrier/);
  await next.press('Enter');assert.match(await id('reduction-selected').innerText(),/scratch\[1\] = 2 and scratch\[5\] = 6.*2 \+ 6 = 8/);
  assert.equal(await slot(5).getAttribute('data-partner'),'true');
  assert.match(await id('reduction-origins').innerText(),/1, 5/);
  await slot(5).tap();assert.match(await id('reduction-selected').innerText(),/Retains 6.*Lane 1 reads/);
  await next.press('Enter');
  assert.deepEqual(await id('reduction-code').locator('.current-line').allTextContents(),['        cuda.syncthreads()']);
  assert.equal(await id('reduction-slots').locator('[data-role="Barrier"]').count(),8);
  await prev.press('Enter');assert.match(await id('reduction-stage').innerText(),/distance 4/);
  await slot(5).press('ArrowLeft');assert.equal(await slot(4).evaluate(el=>el===document.activeElement),true);

  for(const [index,fixture] of fixtures.entries()){
    await id('case').selectOption(String(index));await saved();
    if(index!==0)assert.equal(await id('reduction-answer').isVisible(),false);
    await id('prediction').fill('My partials '+known[index].join(', '));await saved();
    if(index>0){await block(fixture.blocks[0]-1).tap();await next.press('Enter');assert.equal(await id('reduction-slots').locator('[data-role="Zero pad"]').count(),index===1?5:25);}
    if(index===2){
      assert.equal(await id('reduction-slots').locator('button').count(),32);
      await slot(31).tap();assert.match(await id('reduction-selected').innerText(),/outside the array/);
      await next.press('Enter');assert.equal(await id('reduction-slots').locator('[data-role="Barrier"]').count(),32);
      await next.press('Enter');assert.match(await id('reduction-selected').innerText(),/Retains 0/);
    }
    const model=reductionTrace(fixture);
    while(await next.getAttribute('aria-disabled')!=='true')await next.press('Enter');
    assert.equal(await id('reduction-count').innerText(),`${model.stages.length} / ${model.stages.length}`);
    for(const [b,value] of known[index].entries())assert.match(await block(b).innerText(),new RegExp('\\b'+value+'\\b'));
    assert.match(await id('reduction-total').innerText(),new RegExp(String(totals[index])));
    assert.equal(await exported(),standaloneProgram(kernel,fixture));
    await id('run').click();await id('run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});
    assert.ok(checkReduction(await id('run-output').innerText(),model.reference));
    assert.match(await id('reduction-observed').innerText(),new RegExp('CPU sum of all '+fixture.scalars.n+' inputs is '+totals[index]));
  }
  await id('case').selectOption('0');await saved();
  assert.equal(await id('prediction').inputValue(),'My partials 36, 100');
  const starter=standaloneProgram(kernel,fixtures[0]);
  // A safe source edit changes only a comment. The exact starter model must withdraw.
  const edited='# learner reduction note\n'+starter;
  await editor.press('Control+a');await page.keyboard.insertText(edited);await saved();
  await id('reduction-model').waitFor({state:'hidden'});
  await id('reduction-observed').waitFor({state:'hidden'});
  assert.match(await id('run-status').innerText(),/Previous run/);
  assert.equal(await exported(),edited);
  await id('run').click();await id('run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});
  assert.ok(checkReduction(await id('run-output').innerText(),reductionReference(fixtures[0].buffers.values.values,8)));
  assert.equal(await id('reduction-model').isVisible(),false);
  assert.equal(await id('reduction-observed').isVisible(),false);
  const notebookDownload=page.waitForEvent('download');await id('download-notebook').click();
  const notebook=JSON.parse(await readFile(await(await notebookDownload).path(),'utf8'));
  assert.ok(notebook.cells.some(cell=>cell.metadata.cuda_lab?.task==='exported'&&cell.source==='%%experiment reduction full-16 exported\n'+edited));
  await reviewPreparation(page);await id('guided-task').selectOption('partials');
  await reviewPreparation(page);await id('prepare-task').click();
  await id('reduction-model').waitFor({state:'visible'});await saved();
  assert.equal(await exported(),starter);
  await reviewPreparation(page);await id('undo-prepare').click();
  await id('reduction-model').waitFor({state:'hidden'});await saved();
  assert.equal(await exported(),edited);
  assert.equal(await id('prediction').inputValue(),'My partials 36, 100');
});
