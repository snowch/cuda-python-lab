import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {standaloneProgram} from '../src/host-program.mjs';
import {lessons} from '../src/course.mjs';
import {debugComparison,coverage,describeCellObservation,locateThread,vectorPrograms} from '../src/thread-map-model.mjs';
import {launchChromium,serveBuild,reviewMapperConfiguration} from './browser-support.mjs';

const slug='vector-add', fixtures=lessons[slug].cases;
const kernel=await readFile(new URL('../src/kernels/vector-add.py',import.meta.url),'utf8');

test('logical owners agree with an independent enumeration of every block, local thread and cell',()=>{
  for(const f of fixtures) {
    const starter=standaloneProgram(kernel,f), programs=vectorPrograms(starter,f);
    assert.equal(programs.size,16);
    assert.ok(programs.has(starter));
    assert.ok(!programs.has(starter+'# unknown'));
    for(const p of programs.values()){
      const owners=Array(p.n).fill(null), visits=[];
      for(let block=0;block<p.blocks;block++)for(let local=0;local<p.width;local++){
        const i=visits.length;
        visits.push([block,local]);
        if(i<p.n)owners[i]=[block,local];
        const thread=locateThread(p,'thread',i);
        assert.deepEqual([thread.block,thread.local],[block,local]);assert.equal(thread.guard,i<p.n);
        assert.equal(thread.element,i<p.n?i:null);
      }
      const active=owners.filter(Boolean).length;
      assert.deepEqual(coverage(p),{launched:visits.length,active,skipped:visits.length-active,covered:active,uncovered:p.n-active});
      for(const [i,owner] of owners.entries()){
        const cell=locateThread(p,'element',i),sum=p.cancel&&i===p.n-1?0:11*(i+1);
        assert.deepEqual([cell.block,cell.local],owner??[null,null]);
        assert.equal(cell.expected,sum);assert.equal(cell.modeled,owner?sum:p.initial);
        assert.equal(cell.guard,owner?true:null);
      }
      assert.throws(()=>locateThread(p,'thread',visits.length),RangeError);
      assert.throws(()=>locateThread(p,'element',-1),RangeError);
    }
  }
});

test('debug reference is independent of coverage and binds only a successful current run',()=>{
  const f=fixtures[0],starter=standaloneProgram(kernel,f),programs=vectorPrograms(starter,f);
  for(const p of programs.values()){
    const reference=p.a.map((a,i)=>a+p.b[i]);
    const printed=reference.map((v,i)=>i<p.blocks*p.width?v:p.initial);
    const result={source:p.source,caseId:f.id,runId:'run-abc',status:'Ran in GPGPU-Sim.',output:'out = '+JSON.stringify(printed)};
    const compare=(state={result},source=p.source,caseId=f.id)=>debugComparison(p,state,source,caseId);
    const actual=compare();
    assert.deepEqual(actual,{state:'compared',expected:reference,actual:printed,first:reference.findIndex((v,i)=>v!==printed[i]),uncovered:[0,1,2].filter(i=>i>=p.blocks*p.width)});
    assert.equal(compare({result,busy:true}).state,'pending');
    assert.equal(compare({result,failure:true}).state,'failed');
    assert.equal(compare({result,cancelled:true}).state,'cancelled');
    assert.equal(compare({result},p.source+'# edit').state,'stale');
    assert.equal(compare({result},p.source,'old').state,'stale');
    for(const change of [{output:'out = [1,2]'}, {output:'out = [1,2,null]'}, {runId:undefined},{status:'Python finished'}])assert.equal(compare({result:{...result,...change}}).state,'unavailable');
    assert.equal(compare({result:{...result,error:true}}).state,'failed');
    assert.equal(debugComparison(null,{result},p.source,f.id).state,'custom');
  }
});

test('a selected observation cannot certify another cell or conceal a disagreement',()=>{
  const cell={index:32,expected:0,modeled:-1,guard:null};
  const mismatch=describeCellObservation(cell,7);
  assert.match(mismatch,/printed out\[32\] = 7.*source model predicts -1.*disagrees/);
  assert.doesNotMatch(mismatch,/unchanged|would pass/);
  assert.match(describeCellObservation(cell,-1),/unchanged initial value differs/);
  assert.match(describeCellObservation({...cell,modeled:0},0),/this element alone would pass/);
  assert.match(describeCellObservation({...cell,guard:true,modeled:0,block:1,local:0},7),/disagrees/);
});

test('the mapper protects source identity, host-only ownership and scoped predictions',async t=>{
  const url=await serveBuild(t), browser=await launchChromium(t), page=await browser.newPage();
  const starter=standaloneProgram(kernel,fixtures[0]);
  await page.goto(url+'#lesson/vector-add');
  const id=s=>page.locator('#'+s), editor=page.getByRole('textbox',{name:'Python program source'});
  const thread=page.getByRole('button',{name:'1 i 1 · Block 0, thread 1, global 1, active',exact:true});
  await thread.press('Enter');
  assert.equal(await thread.getAttribute('aria-pressed'),'true');
  assert.equal(await id('map-array').locator('[data-index="1"]').getAttribute('aria-pressed'),'true');
  assert.match(await id('map-equation').innerText(),/0 × 2 \+ 1 = 1/);
  await page.getByRole('button',{name:'1 i 3 · Block 1, thread 1, global 3, skips access',exact:true}).press('Enter');
  assert.match(await id('map-guard').innerText(),/false.*skips both reads/);
  assert.equal(await id('map-array').locator('[aria-pressed="true"]').count(),0);
  await id('map-array').locator('[data-index="2"]').press('Enter');
  assert.equal(await id('map-blocks').locator('[aria-pressed="true"]').getAttribute('data-index'),'2');
  assert.ok(await id('map-inputs').isVisible());
  assert.equal(await id('map-body').locator('select').count(),0);
  await id('prediction').fill('2 × 2, normal inputs, zero initial: last 33');
  await reviewMapperConfiguration(page);
  await id('map-small-launch').getByRole('button',{name:'1 × 2',exact:true}).click();await id('map-diagnostic').locator('summary').click();
  await id('map-initial').selectOption('-1');await id('map-pair').selectOption('cancel');
  assert.match(await id('prediction-prompt').innerText(),/2 blocks × 2/);
  assert.match(await id('map-preview').innerText(),/kernel\[1, 2\].*b_host\[-1\].*np.full/s);
  await id('map-apply').press('Enter');await id('prediction-prompt').filter({hasText:'1 block × 2'}).waitFor();
  assert.match(await id('prediction-evidence').innerText(),/\[1, 2, 3\] and \[10, 20, -3\].*starts at -1/);
  await id('compare-prediction').press('Enter');
  assert.equal(await page.locator(':focus').getAttribute('id'),'prediction');
  assert.match(await id('prediction').inputValue(),/last 33/);
  assert.match(await id('notes-scope').innerText(),/earlier runs/);
  await id('map-array').locator('[data-index="2"]').press('Enter');assert.match(await id('map-equation').innerText(),/no launched owner/);
  assert.equal(await id('map-blocks').locator('[aria-pressed="true"]').count(),0);assert.match(await id('map-selected-work').innerText(),/stays -1/);
  await id('map-undo').press('Enter');assert.equal(await page.locator(':focus').getAttribute('id'),'undo-prepare');
  await id('undo-prepare').press('Enter');await id('prediction-prompt').filter({hasText:'2 blocks × 2'}).waitFor();
  assert.ok((await id('prediction').inputValue()).includes('last 33'));
  await editor.press('Control+a');await page.keyboard.insertText(starter+'# my exact source\n');
  await id('map-unavailable').waitFor();assert.match(await id('prediction-prompt').innerText(),/edited vector program/);
  await id('work-status').filter({hasText:'Learner work saved'}).waitFor();await page.reload();
  await id('map-unavailable').waitFor();
  await id('editor-tools').evaluate(el=>el.open=true);
  const [file]=await Promise.all([page.waitForEvent('download'),id('download-source').click()]);
  assert.equal(await readFile(await file.path(),'utf8'),starter+'# my exact source\n');
});

test('the retired player leaves the first lesson, its complete worked program and every other recording available',async t=>{
  const release=JSON.parse(await readFile(new URL('../dist/release.json',import.meta.url),'utf8'));
  for (const retired of ['first-value','vector-add','grid-stride'])
    assert.equal(release.files.filter(f=>f.path.startsWith('media/'+retired+'/')).length,0);

  for(const lesson of Object.keys(lessons).filter(s=>!['first-value','vector-add','grid-stride'].includes(s)))
    for(const name of ['walkthrough.mp4','poster.webp','captions.vtt'])assert.ok(release.files.some(f=>f.path==='media/'+lesson+'/'+name));
  const url=await serveBuild(t), browser=await launchChromium(t), page=await browser.newPage();
  await page.goto(url+'#lesson/first-value');await page.locator('#worked-architecture').waitFor();
  assert.equal(await page.locator('video').count(),0);
  assert.equal(await page.locator('#worked-architecture .value:visible').count(),1);
  for (let i=0;i<7;i++) await page.locator('#walkthrough [data-next]').press('Enter');
  assert.deepEqual(await page.locator('#worked-architecture .value:visible').allTextContents(),['out_host [0]','out [42]','result [42]']);
  await page.goto(url+'#lesson/vector-add');
  assert.equal(await page.locator('#walkthrough').count(),0);
  assert.equal(await page.locator('video').count(),0);
  await page.goto(url+'#lesson/grid-stride');
  await page.locator('#walkthrough > summary').press('Enter');
  assert.equal(await page.locator('video').count(),0);
  assert.equal(await page.locator('#walkthrough-transcript h3:visible').count(),4);
  assert.match(await page.locator('#walkthrough-transcript').innerText(),/visits indices three and nineteen/);
});
