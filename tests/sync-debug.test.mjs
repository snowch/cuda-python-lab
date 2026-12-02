import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile} from 'node:fs/promises';
import {syncDebugTrace,syncOutputMatches} from '../src/sync-debug-model.mjs';
import {syncDebugQuestion,syncDebugVariant,variant} from '../src/guided-experiments.mjs';
import {lessons} from '../src/course.mjs';
import {standaloneProgram} from '../src/host-program.mjs';
import {launchChromium,serveBuild,reviewPreparation} from './browser-support.mjs';
const lesson=lessons['sync-debug'],kernel=await readFile(new URL('../src/kernels/sync-debug.py',import.meta.url),'utf8');
const starter=fixture=>standaloneProgram(kernel,fixture);
test('all lanes, block-private slots, wraparound, barrier participation and conceptual defects',()=>{
  for(const n of [7,8])for(const fallback of [-1,-9]){
    const trace=syncDebugTrace(n,fallback);
    const expected=Array.from({length:n},(_,i)=>{
      const j=i-i%4+(i+1)%4;return j<n?j:fallback;
    });
    assert.deepEqual(trace.output,expected);
    for(const b of trace.blocks){
      assert.equal(b.allArrive,true);assert.equal(b.barrierParticipation,'all-arrive');assert.equal(b.dataComplete,true);assert.equal(b.hasLiveBypass,false);assert.equal(b.hasExit,false);assert.equal(b.slots.length,4);
      for(const r of b.lanes){
        assert.equal(r.index,4*b.block+r.lane);
        assert.equal(b.slots[r.lane].value,r.active?r.index:fallback);
        assert.equal(b.slots[r.lane].producer,r.lane);
        assert.equal(r.writes,true);assert.equal(r.arrives,true);assert.equal(r.participation,'arrives');
        assert.equal(r.destination,r.active?r.index:null);
        assert.equal(r.readProducer,r.active?(r.lane+1)%4:null);
        assert.equal(r.output,r.active?expected[r.index]:null);
      }
    }
    for(const mode of ['early-return','missing-write','live-bypass']){
      const bad=syncDebugTrace(n,fallback,mode);
      if(n===8){assert.equal(bad.defined,true);assert.deepEqual(bad.output,expected);assert.ok(bad.blocks.every(b=>b.barrierParticipation==='all-arrive'&&b.dataComplete));continue;}
      assert.equal(bad.defined,false);assert.equal(bad.output,null);
      const block=bad.blocks[1],lane3=block.lanes[3],lane2=block.lanes[2];
      const bypass=mode==='live-bypass',exited=mode==='early-return',allArrive=mode==='missing-write';
      assert.equal(block.slots[3].kind,bypass?'fallback':'missing');assert.equal(block.slots[3].value,bypass?fallback:null);
      assert.equal(lane3.writes,bypass);assert.equal(lane3.arrives,allArrive);
      assert.equal(lane3.participation,exited?'exited':bypass?'live-bypass':'arrives');
      assert.equal(block.allArrive,allArrive);assert.equal(block.hasExit,exited);assert.equal(block.hasLiveBypass,bypass);
      assert.equal(block.barrierParticipation,exited?'exited-lane':bypass?'live-nonuniform':'all-arrive');
      assert.equal(block.dataComplete,bypass);assert.equal(lane2.missingDependency,!bypass);
      // Known slot dependencies are not erased simply because a lane exited.
      assert.equal(block.lanes[0].readValue,5);assert.equal(lane2.readValue,bypass?fallback:null);
      // Withhold the affected block's outputs for the conceptual defect, not a predicted barrier outcome.
      assert.equal(lane2.output,null);assert.equal(block.defined,false);assert.equal(lane3.destination,null);
      assert.equal(bad.blocks[0].defined,true);
    }
    assert.ok(syncOutputMatches('out = '+JSON.stringify(expected),expected));
    assert.equal(syncOutputMatches('out = '+JSON.stringify([...expected,1]),expected),false);
  }
});
test('exact case/source variants only, including shared fallback edit in full case',()=>{
  for(const f of lesson.cases){const s=starter(f);assert.equal(syncDebugVariant(s,s),'starter');assert.equal(syncDebugVariant(variant(s,['sentinel']),s),'fallback');assert.equal(syncDebugVariant(s+'# custom\n',s),null);assert.match(syncDebugQuestion(null,lesson,f),/edited program/);}
});
test('phone model follows local steps and selection, exact source, actual runner and saved case work', {timeout:180000}, async t=>{
  const [browser,url]=await Promise.all([launchChromium(t),serveBuild(t)]);
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  await page.goto(url+'#lesson/sync-debug');const get=id=>page.locator('#'+id);
  await get('sync-debug-model').waitFor();
  const editor=page.getByRole('textbox',{name:'Python program source'}), next=page.getByRole('button',{name:'Next shared-memory step'}),thread=i=>get('sync-debug-blocks').locator(`[data-index="${i}"]`);
  await get('case').selectOption('1');await get('sync-debug-identity').filter({hasText:'8 outputs'}).waitFor();
  assert.match(await get('sync-debug-counterexample').innerText(),/full case cannot expose/);assert.equal(await get('sync-debug-contrasts').isVisible(),false);
  await thread(6).tap();assert.match(await get('sync-debug-what').innerText(),/lane 2 writes 6/i);
  await next.press('Enter');assert.match(await get('sync-debug-what').innerText(),/All four lanes/);
  await next.press('Enter');assert.match(await get('sync-debug-what').innerText(),/out\[6\] = 7/);
  await thread(6).press('ArrowRight');assert.match(await get('sync-debug-what').innerText(),/out\[7\] = 4/);
  assert.equal(await thread(7).evaluate(el=>el===document.activeElement),true);
  await get('prediction').fill('Full: lane 3 writes 7.');
  const run=async (caseId,source,expected)=>{
    await get('run').click();await get('run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});
    assert.equal(await get('run-output').textContent(),'out = ['+expected.join(', ')+']');
    await get('sync-debug-observed').filter({hasText:'matches the reference'}).waitFor();
    await page.waitForFunction(({caseId,source})=>{const rows=JSON.parse(localStorage.getItem('cuda-python-lab-v1')).results?.['sync-debug'];return Object.values(rows??{}).some(r=>r.source===source&&r.caseId===caseId)}, {caseId,source});
    const result=await page.evaluate(({caseId,source})=>Object.values(JSON.parse(localStorage.getItem('cuda-python-lab-v1')).results['sync-debug']).find(r=>r.source===source&&r.caseId===caseId),{caseId,source});
    assert.match(result.ptx,/\.entry/);assert.equal(result.launchReport.runId,result.runId);
    if(process.env.SYNC_EVIDENCE)t.diagnostic(JSON.stringify(result));
  };
  await run('full',starter(lesson.cases[1]),[1,2,3,0,5,6,7,4]);
  await get('case').selectOption('0');await get('sync-debug-identity').filter({hasText:'7 outputs'}).waitFor();
  assert.equal(await get('sync-debug-observed').isVisible(),false);await thread(7).tap();assert.match(await get('sync-debug-what').innerText(),/writes -1/);
  await next.press('Enter');await next.press('Enter');assert.match(await get('sync-debug-what').innerText(),/skips the output/);
  await thread(6).tap();assert.match(await get('sync-debug-what').innerText(),/out\[6\] = -1/);
  const earlyText=await get('sync-debug-counterexample').innerText();
  assert.match(earlyText,/exit before writing slot\[3\].*Lane 2.*missing value/);
  assert.match(earlyText,/non-exited threads to reach the same call or exit/);
  assert.match(earlyText,/Exit alone does not establish an invalid barrier/);
  assert.match(earlyText,/do not predict whether this unexecuted barrier completes/);
  assert.match(await get('sync-debug-hazards').innerText(),/exited before the common barrier/);
  const liveText=await get('sync-debug-live-only').innerText();
  assert.match(liveText,/all four lanes write their slots.*only lanes with i < n.*remains live and does other work/);
  assert.match(liveText,/separate synchronization hazard.*No barrier outcome or faulty output is predicted/);
  assert.match(await get('sync-debug-missing-only').innerText(),/all four lanes would arrive/);
  await get('prediction').fill('Partial: fallback from lane 3.');
  const partial=starter(lesson.cases[0]),edited=variant(partial,['sentinel']);
  await run('partial',partial,[1,2,3,0,5,6,-1]);
  async function edit(s){await editor.press('Control+a');await page.keyboard.insertText(s);}
  await edit(edited);await get('sync-debug-identity').filter({hasText:'Fallback changed'}).waitFor();
  assert.equal(await get('sync-debug-observed').isVisible(),false);
  await run('partial',edited,[1,2,3,0,5,6,-9]);
  const [bookFile]=await Promise.all([page.waitForEvent('download'),get('download-notebook').click()]);
  const book=JSON.parse(await readFile(await bookFile.path(),'utf8'));
  assert.equal(book.cells.find(c=>c.metadata.cuda_lab?.task==='exported').source,'%%experiment sync-debug partial exported\n'+edited);
  assert.match(book.cells[0].source,/barrier orders writes before reads/);
  assert.match(book.cells[0].source,/exit alone is not proof of an invalid barrier/);
  assert.match(book.cells[0].source,/all four write their slots.*lane 3 remains live and does other work/);
  assert.match(book.cells[0].source,/do not execute them or predict a barrier outcome or defined faulty result/);
  assert.ok(book.cells[0].source.indexOf('barrier orders')<book.cells[0].source.indexOf('Predict the output'));
  const setup=book.cells.find(c=>c.source.includes('LAB = json.loads(')).source;
  const catalog=JSON.parse(JSON.parse(setup.match(/LAB = json.loads\((.*)\)/)[1]));
  assert.deepEqual(catalog.tasks.sentinel.objective.values,[1,2,3,0,5,6,-9]);
  assert.deepEqual(catalog.cases.full.expected,[1,2,3,0,5,6,7,4]);
  await get('case').selectOption('1');await get('sync-debug-identity').filter({hasText:'Fallback changed'}).waitFor();
  await run('full',variant(starter(lesson.cases[1]),['sentinel']),[1,2,3,0,5,6,7,4]);
  await get('case').selectOption('0');await get('sync-debug-identity').filter({hasText:'Fallback changed'}).waitFor();
  await get('editor-tools').evaluate(el=>el.open=true);await get('restore').click();await get('sync-debug-identity').filter({hasText:'Starter program'}).waitFor();
  await run('partial',partial,[1,2,3,0,5,6,-1]);
  await get('editor-tools').evaluate(el=>el.open=true);await get('undo-restore').click();await get('sync-debug-identity').filter({hasText:'Fallback changed'}).waitFor();
  await edit(edited+'# custom\n');await get('sync-debug-model').waitFor({state:'hidden'});assert.equal(await get('sync-debug-observed').isVisible(),false);
  await reviewPreparation(page);
  await get('guided-task').selectOption('partial');await reviewPreparation(page);await get('prepare-task').click();await get('sync-debug-model').waitFor();
  await reviewPreparation(page);await get('undo-prepare').click();await get('sync-debug-model').waitFor({state:'hidden'});
  await get('editor-tools').evaluate(el=>el.open=true);await get('restore').click();await get('sync-debug-model').waitFor();
  await get('editor-tools').evaluate(el=>el.open=true);await get('undo-restore').click();await get('sync-debug-model').waitFor({state:'hidden'});
  await get('case').selectOption('1');assert.equal(await get('prediction').inputValue(),'Full: lane 3 writes 7.');
  await get('case').selectOption('0');assert.equal(await get('prediction').inputValue(),'Partial: fallback from lane 3.');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
});
