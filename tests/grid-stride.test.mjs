import assert from 'node:assert/strict';
import test from 'node:test';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {lessons} from '../src/course.mjs';
import {makeNotebook} from '../src/notebook.mjs';
import {splitProgram, standaloneProgram} from '../src/host-program.mjs';
import {strideObservation, stridePrograms, visitsForLaunch} from '../src/grid-stride-model.mjs';
import {launchChromium,reviewPreparation,serveBuild,reviewStrideConfiguration} from './browser-support.mjs';

const kernel=await readFile(new URL('../src/kernels/grid-stride.py',import.meta.url),'utf8');
const fixtures=lessons['grid-stride'].cases;
const fixture=fixtures[0], starter=standaloneProgram(kernel,fixture);

function assertNotebookExport(book, f, source, metadata) {
  const intro=book.cells[0].source;
  const details=book.cells.find(cell=>cell.source.startsWith('## Your exported program\n')).source;
  const reference=`**Starter case (reference only)** · ${f.label} · \`${f.id}\``;
  const current='**Current exported launch (from source)** · ';
  const expected=metadata ? `${metadata.n} elements · ${metadata.blocks} blocks × ${metadata.width} threads · stride ${metadata.stride} (${metadata.rule}). \`${metadata.launch}\` ${metadata.purpose}.`
    : 'Inspect the launch in your custom Python.';
  for(const prose of [intro,details]){
    const lines=prose.split('\n');
    assert.deepEqual(lines.filter(line=>line.startsWith('**Starter case')),[reference]);
    assert.deepEqual(lines.filter(line=>line.startsWith(current)),[current+expected]);
    assert.ok(prose.indexOf(reference)<prose.indexOf(current));
    assert.doesNotMatch(prose,/\*\*Your exported case\*\*|\*\*Predict for the starter case\*\*/);
  }
  const prediction=intro.split('**Predict the output of your exported program.** ')[1].split('\n\n')[0];
  if(metadata){
    assert.ok(prediction.startsWith(`With ${metadata.n} elements, ${metadata.blocks} blocks × ${metadata.width} threads and stride ${metadata.stride}`));
    assert.ok(prediction.includes(`out[${metadata.n===7?6:metadata.n===9?3:7}]`));
    if(metadata.launch.startsWith('count_visits')){
      assert.match(prediction,/visit counter print.*Which threads reach/);
      assert.match(intro,/output starts at zero.*cuda\.atomic\.add.*separate run of the counting kernel/);
    }else{
      assert.match(prediction,/What value will the program print/);
      assert.match(intro,/Each visit writes twice the input/);
      assert.doesNotMatch(prediction,/visit counter/);
    }
    assert.ok(intro.indexOf('The stride is the step')<intro.indexOf('**Predict the output'));
  }else{
    assert.equal(prediction,'What do you expect your edited program to print?');
    assert.match(details,/custom objective unassessed/);
  }
  const exported=book.cells.find(cell=>cell.metadata.cuda_lab?.task==='exported');
  assert.deepEqual(exported.metadata.cuda_lab,{case:f.id,task:'exported'});
  assert.equal(exported.source,`%%experiment grid-stride ${f.id} exported\n${source}`);
}

test('notebook headings and predictions describe all exact grid-stride programs',async()=>{
  const lesson=lessons['grid-stride'];
  const runtime=await readFile(new URL('../src/notebook-runtime.py',import.meta.url),'utf8');
  for(const f of fixtures){
    const clean=standaloneProgram(kernel,f);
    const bookFor=source=>makeNotebook({slug:'grid-stride',lesson,kernel,source,fixture:f,runtime});
    const authored=bookFor(clean).cells.slice(5);
    for(const source of stridePrograms(clean,f).keys()){
      const {kernel:shared,host}=splitProgram(source);
      const [launch,name,blocks,width]=host.match(/(\b(count_visits|kernel)\[(\d+), (\d+)\])\(/).slice(1);
      const counting=name==='count_visits';
      const loop=counting?host:shared;
      const grid=loop.includes('stride = cuda.gridDim.x * cuda.blockDim.x');
      const rule=grid?'total threads in the grid':'threads per block';
      const purpose=counting?'counts visits to each index':'multiplies each input by two';
      const book=bookFor(source);
      assertNotebookExport(book,f,source,{n:f.scalars.n,blocks:Number(blocks),width:Number(width),
        stride:(grid?Number(blocks):1)*Number(width),rule,launch,purpose});
      assert.deepEqual(book.cells.slice(5),authored);
    }
    const custom=clean.replace(/kernel\[\d+, \d+\]/,'kernel[3, 5]')+'# Arbitrary edit\n';
    const book=bookFor(custom);
    assertNotebookExport(book,f,custom,null);
    assert.deepEqual(book.cells.slice(5),authored);
  }
});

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
  await page.goto(url+'#lesson/grid-stride');await reviewStrideConfiguration(page,true);
  const id=name=>page.locator('#'+name), editor=page.getByRole('textbox',{name:'Python program source'});
  await id('stride-context').filter({hasText:/16 threads|2 blocks × 8/}).waitFor();
  const note='With the original launch, thread 3 visits indices 3 and 19.';
  await id('prediction').fill(note);
  const saved=()=>id('work-status').filter({hasText:'Learner work saved'}).waitFor();
  await saved();
  await id('stride-blocks').locator('[data-index="3"]').press('Enter');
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
  assert.match(await id('stride-counter-note').textContent(),/zero-filled counters.*atomic increment.*without losing additions/);
  if(!await id('stride-diagnose').evaluate(el=>el.open))await id('stride-diagnose').locator('summary').click();
  assert.equal(await id('stride-counter-note').isVisible(),true);
  assert.match(await id('stride-code').innerText(),/cuda.atomic.add\(out, i, 1\)/);
  assert.doesNotMatch(await id('stride-code').innerText(),/out\[i\] = values/);
  await id('stride-blocks').locator('[data-index="3"]').press('Enter');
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
  await id('stride-blocks').locator('[data-index="7"]').press('Enter');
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
  await page.reload();await reviewStrideConfiguration(page);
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

test('actual grid-stride notebook downloads follow the applied program and its simulator output',async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t);
  const programs=[...stridePrograms(starter,fixture).values()];
  const multiply=programs.find(p=>p.kind==='multiply'&&p.width===4&&p.rule==='block');
  const count=programs.find(p=>p.kind==='count'&&p.width===4&&p.rule==='block'&&p.sharedRule==='block');
  const metadata=(p,rule,purpose)=>({
    n:35,blocks:2,width:p.width,stride:p.stride,rule,launch:p.launch,purpose,
  });
  const initial=metadata(programs.find(p=>p.source===starter),'total threads in the grid','multiplies each input by two');
  const multiplyHeading=metadata(multiply,'threads per block','multiplies each input by two');
  const countHeading=metadata(count,'threads per block','counts visits to each index');
  const values=Array.from({length:35},(_,i)=>2*(i+1));
  const owners=Array.from({length:35},(_,i)=>
    Array.from({length:8},(_,thread)=>thread).filter(thread=>thread<=i&&(i-thread)%4===0));
  assert.deepEqual(owners[7],[3,7]);
  const visits=owners.map(threads=>threads.length);

  // Each independent context takes eight downloads using default browser permissions.
  for(const [width,theme] of [[390,'light'],[820,'dark']]){
    const page=await browser.newPage({viewport:{width,height:900},colorScheme:theme,hasTouch:true,reducedMotion:'reduce'});
    const id=name=>page.locator('#'+name);
    const editor=page.getByRole('textbox',{name:'Python program source'});
    const records=[],errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
    const evidenceRoot=process.env.CUDA114_EVIDENCE_DIR;
    const evidence=evidenceRoot&&join(evidenceRoot,`${width}-${theme}`);
    if(evidence)await mkdir(evidence,{recursive:true});
    let authored;
    async function download(label,source,expected){
      const [file]=await Promise.all([page.waitForEvent('download'),id('download-notebook').click()]);
      const raw=await readFile(await file.path()),book=JSON.parse(raw);
      assertNotebookExport(book,fixture,source,expected);
      authored??=book.cells.slice(5);
      assert.deepEqual(book.cells.slice(5),authored);
      if(evidence)await writeFile(join(evidence,label+'.ipynb'),raw);
    }
    async function shot(label,locator){
      if(!evidence)return;
      await locator.evaluate(element=>element.scrollIntoView({block:'start'}));
      await page.screenshot({path:join(evidence,label+'.jpg'),type:'jpeg',quality:83});
    }
    async function run(label,program,entry,expected){
      const cell=id('stride-array').locator('[data-index="7"]');
      await cell.tap();
      await cell.press('Enter');
      assert.equal(await cell.getAttribute('aria-pressed'),'true');
      assert.match(await id('stride-owner-paths').innerText(),/global 3[\s\S]*global 7/);
      await id('run').click();
      await page.waitForFunction(source=>{
        const result=JSON.parse(localStorage.getItem('cuda-python-lab-v1'))?.results?.['grid-stride']?.[0];
        return result?.source===source&&result.status==='Ran in GPGPU-Sim.';
      },program.source,{timeout:90000});
      const result=await page.evaluate(()=>JSON.parse(localStorage.getItem('cuda-python-lab-v1')).results['grid-stride'][0]);
      assert.equal(result.caseId,fixture.id);
      assert.equal(result.runId,result.launchReport.runId);
      assert.deepEqual(result.launchReport.launches,[{ordinal:1,kernel:entry,grid:[2,1,1],block:[4,1,1],totalThreads:8}]);
      assert.match(result.output,/^out = \[/);
      const actual=JSON.parse(result.output.slice(6));
      assert.deepEqual(actual,expected);
      assert.match(await id('stride-observed').innerText(),entry==='count_visits'?/printed 2.*index 7/:/out\[7\] = 16/);
      records.push({
        label,sourceSha256:createHash('sha256').update(program.source).digest('hex'),
        prompt:await id('prediction-prompt').innerText(),observed:await id('stride-observed').innerText(),
        owner7:owners[7],expected,result,
      });
      await shot(label,id('console-title'));
    }
    await page.goto(url+'#lesson/grid-stride');await reviewStrideConfiguration(page,true);
    await id('stride-context').filter({hasText:'stride 16.'}).waitFor();
    assert.equal(await id('case').inputValue(),'0');
    const note='Predict the output at index 7 before running.';
    await id('prediction').fill(note);
    const saved=()=>id('work-status').filter({hasText:'Learner work saved'}).waitFor();
    await saved();
    await download('starter',starter,initial);
    await id('stride-width').selectOption('4');
    await id('stride-rule').selectOption('block');
    assert.match(await id('stride-preview').textContent(),/kernel\[2, 4\].*cuda\.blockDim\.x/s);
    await download('preview-multiply',starter,initial);
    await id('stride-apply').click();
    await id('prediction-prompt').filter({hasText:'stride 4'}).waitFor();
    await saved();
    await download('multiply',multiply.source,multiplyHeading);
    await run('multiply',multiply,'kernel',values);
    await id('stride-kind').selectOption('count');
    assert.match(await id('stride-preview').textContent(),/count_visits\[2, 4\]/);
    await download('preview-count',multiply.source,multiplyHeading);
    await id('stride-apply').click();
    await id('prediction-prompt').filter({hasText:'visit counter'}).waitFor();
    await saved();
    await run('count',count,'count_visits',visits);
    await download('count',count.source,countHeading);
    await shot('count-prediction',id('prediction-prompt'));
    await reviewPreparation(page);
    await id('undo-prepare').click();
    await id('prediction-prompt').filter({hasText:'global thread 7'}).waitFor();
    await saved();
    await download('undo',multiply.source,multiplyHeading);
    await id('editor-tools').evaluate(element=>element.open=true);
    await id('restore').click();
    await id('stride-context').filter({hasText:'stride 16.'}).waitFor();
    await saved();
    await download('restore',starter,initial);
    const custom=starter.replace('kernel[2, 8]','kernel[3, 5]')+'# Arbitrary edit\n';
    await editor.press('Control+a');
    await page.keyboard.insertText(custom);
    await id('stride-unavailable').waitFor();
    await saved();
    await download('custom',custom,null);
    assert.equal(await id('prediction').inputValue(),note);
    assert.deepEqual(errors,[]);
    if(evidence)await writeFile(join(evidence,'runs.json'),JSON.stringify(records,null,2)+'\n');
    await page.close();
  }
});

test('short grid-stride task predicts an in-range visit, persists case switching and runs its own counter',async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t);
  const page=await browser.newPage({viewport:{width:390,height:844},colorScheme:'light',hasTouch:true});
  const id=name=>page.locator('#'+name),f=fixtures[2],base=standaloneProgram(kernel,f);
  const evidence=process.env.CUDA118_SHORT_EVIDENCE;
  if(evidence)await mkdir(evidence,{recursive:true});
  await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  await page.goto(url+'#lesson/grid-stride');await reviewStrideConfiguration(page,true);
  const saved=()=>id('work-status').filter({hasText:'Learner work saved'}).waitFor();
  async function shot(name,loc){
    if(!evidence)return;
    await loc.evaluate(el=>el.scrollIntoView({block:'start'}));
    await page.screenshot({path:join(evidence,name+'.jpg'),type:'jpeg',quality:82});
  }
  async function task(short){
    if(!await id('stride-diagnose').evaluate(el=>el.open))await id('stride-diagnose').locator('summary').click();
    const yes=short?'short':'full',no=short?'full':'short';
    assert.equal(await id('stride-'+yes+'-comparison').isVisible(),true);
    assert.equal(await id('stride-'+yes+'-counter-task').isVisible(),true);
    assert.equal(await id('stride-'+no+'-comparison').isVisible(),false);
    assert.equal(await id('stride-'+no+'-counter-task').isVisible(),false);
    assert.match(await id('stride-counter-note').innerText(),/separate kernel.*not the original multiplication/);
    assert.doesNotMatch(await id('stride-counter-note').innerText(),/index 7|out\[7\]/);
    const text=await id('stride-'+yes+'-counter-task').innerText();
    assert.match(text,short?/out\[6\]/:/out\[7\]/);
    if(short)assert.doesNotMatch(await id('stride-proposal').innerText(),/index 7|out\[7\]/);
  }
  await id('stride-context').filter({hasText:'35 elements'}).waitFor();await task(false);
  await id('case').selectOption('2');await id('stride-context').filter({hasText:'7 elements'}).waitFor();await saved();await task(true);
  assert.equal(await id('stride-width').inputValue(),'8');
  assert.equal(await id('stride-rule').inputValue(),'grid');
  await shot('short-task',id('stride-proposal'));
  await id('stride-kind').selectOption('count');await id('stride-apply').click();
  await id('prediction-prompt').filter({hasText:'out[6]'}).waitFor();await saved();await task(true);
  const counter=[...stridePrograms(base,f).values()].find(p=>p.kind==='count'&&p.width===8&&p.rule==='grid'&&p.sharedRule==='grid');
  const result=await (async()=>{
    const prior=await page.evaluate(()=>JSON.parse(localStorage.getItem('cuda-python-lab-v1')).results?.['grid-stride']?.[2]?.runId??null);
    await id('run').click();
    await page.waitForFunction(({source,prior})=>{
      const r=JSON.parse(localStorage.getItem('cuda-python-lab-v1')).results?.['grid-stride']?.[2];
      return r?.source===source&&r.runId&&r.runId!==prior&&r.status==='Ran in GPGPU-Sim.';
    },{source:counter.source,prior},{timeout:90000});
    return page.evaluate(()=>JSON.parse(localStorage.getItem('cuda-python-lab-v1')).results['grid-stride'][2]);
  })();
  assert.equal(result.caseId,f.id);assert.equal(result.launchReport.runId,result.runId);
  assert.deepEqual(result.launchReport.launches,[{ordinal:1,kernel:'count_visits',grid:[2,1,1],block:[8,1,1],totalThreads:16}]);
  assert.deepEqual(JSON.parse(result.output.slice(6)),Array(7).fill(1));
  await id('stride-observed').filter({hasText:'printed 1 for the visit counter at index 6'}).waitFor();
  const [file]=await Promise.all([page.waitForEvent('download'),id('download-notebook').click()]);
  const raw=await readFile(await file.path()),book=JSON.parse(raw);
  assertNotebookExport(book,f,counter.source,{n:7,blocks:2,width:8,stride:16,rule:'total threads in the grid',launch:counter.launch,purpose:'counts visits to each index'});
  if(evidence){await writeFile(join(evidence,'short-counter.ipynb'),raw);await writeFile(join(evidence,'run.json'),JSON.stringify({sourceSha256:createHash('sha256').update(counter.source).digest('hex'),expected:Array(7).fill(1),result},null,2));}
  await shot('short-result',id('console-title'));
  await id('case').selectOption('0');await id('stride-context').filter({hasText:'35 elements'}).waitFor();await saved();await task(false);
  await id('case').selectOption('2');await id('prediction-prompt').filter({hasText:'out[6]'}).waitFor();await saved();await task(true);
  await page.reload();await reviewStrideConfiguration(page);await id('prediction-prompt').filter({hasText:'out[6]'}).waitFor();assert.equal(await id('case').inputValue(),'2');await task(true);
  await id('editor-tools').evaluate(el=>el.open=true);await id('restore').click();
  await id('stride-context').filter({hasText:'Multiplication.'}).waitFor();await saved();await task(true);
  await shot('short-restored',id('stride-proposal'));
  await id('case').selectOption('0');await id('stride-context').filter({hasText:'35 elements'}).waitFor();await task(false);
  await page.close();
});
