import assert from 'node:assert/strict';
import test from 'node:test';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {lessons} from '../src/course.mjs';
import {makeNotebook} from '../src/notebook.mjs';
import {launchStatistics} from '../src/cuda-inspector.mjs';
import {coverage,locateThread,mapPrediction,vectorPrograms} from '../src/thread-map-model.mjs';
import {standaloneProgram} from '../src/host-program.mjs';
import {launchChromium,serveBuild,reviewPreparation,reviewMapperConfiguration} from './browser-support.mjs';
const lesson=lessons['vector-add'],fixture=lesson.cases.find(c=>c.id==='three');
const kernel=await readFile(new URL('../src/kernels/vector-add.py',import.meta.url),'utf8');
const starter=standaloneProgram(kernel,fixture);

function assertVectorExport(book,program,geometry) {
  const intro=book.cells[0].source;
  const heading=book.cells.find(c=>c.cell_type==='markdown'&&c.source.startsWith('## Your exported program')).source;
  const reference='**Starter case (reference only)** · Three elements · 2 blocks of 2 · `three`';
  const launch='**Current exported launch (from source)** · '+(geometry??'Not inferred for custom Python. Inspect the launch in your exported program.');
  for(const prose of [intro,heading]){
    assert.deepEqual(prose.split('\n').filter(line=>line.startsWith('**Starter case (reference only)**')),[reference]);
    assert.deepEqual(prose.split('\n').filter(line=>line.startsWith('**Current exported launch (from source)**')),[launch]);
    assert.ok(prose.indexOf(reference)<prose.indexOf(launch));
    assert.doesNotMatch(prose,/\*\*Your exported case\*\*|\*\*Three elements · 2 blocks of 2\*\*/);
  }
  assert.match(heading,/For custom code it shows a starter comparison and leaves the custom objective unassessed/);
  const exported=book.cells.find(c=>c.metadata.cuda_lab?.task==='exported');
  assert.deepEqual(exported.metadata.cuda_lab,{case:'three',task:'exported'});
  assert.equal(exported.source,'%%experiment vector-add three exported\n'+program);
}


test('three-element inspector has one fixture and enumerates all logical owners independently',()=>{
  assert.deepEqual(lesson.cases.map(c=>c.id),['three']);
  assert.deepEqual(fixture.expected,[11,22,33]);
  const programs=vectorPrograms(starter,fixture);assert.equal(programs.size,16);assert.ok(programs.has(starter));assert.ok(!programs.has(starter+'# unknown'));
  for (const p of programs.values()){
    const owners=[],out=Array(3).fill(p.initial);
    for(let b=0;b<p.blocks;b++)for(let t=0;t<p.width;t++){
      const i=owners.length;owners.push([b,t]);if(i<3)out[i]=p.a[i]+p.b[i];
      const c=locateThread(p,'thread',i);assert.deepEqual([c.block,c.local,c.index,c.guard],[b,t,i,i<3]);
    }
    for(let i=0;i<3;i++){
      const c=locateThread(p,'element',i);assert.deepEqual([c.block,c.local],owners[i]??[null,null]);assert.equal(c.modeled,out[i]);
    }
    const fields=launchStatistics(p);assert.deepEqual(fields.grid,[p.blocks,1,1]);assert.deepEqual(fields.block,[p.width,1,1]);assert.equal(fields.launched,owners.length);assert.equal(fields.inBounds,Math.min(owners.length,3));assert.equal(fields.skips,Math.max(owners.length-3,0));
    assert.equal(coverage(p).uncovered,Math.max(3-owners.length,0));
  }
});

test('tiny notebook prerequisite order and single actual-source prediction cover every recognized launch and custom edits',async()=>{
  const runtime=await readFile(new URL('../src/notebook-runtime.py',import.meta.url),'utf8');
  const variants=vectorPrograms(starter,fixture);
  const referenceBook=makeNotebook({slug:'vector-add',lesson,kernel,source:starter,fixture,runtime});
  for(const program of [...variants.keys(),starter+'# custom\n',starter.replace('kernel[2, 2]','kernel[3, 1]')]){
    const book=makeNotebook({slug:'vector-add',lesson,kernel,source:program,fixture,runtime});
    const v=variants.get(program);
    const geometry=v?`${v.blocks} ${v.blocks===1?'block':'blocks'} × ${v.width} ${v.width===1?'thread':'threads'}`:undefined;
    assertVectorExport(book,program,geometry);
    assert.deepEqual(book.cells.slice(5),referenceBook.cells.slice(5),'authored starter cells and tasks remain identical');
    const first=book.cells[0].source,question=mapPrediction(v);
    const prediction=first.indexOf('**Predict the output of your exported program.**');
    assert.ok(prediction>0);
    for(const definition of ['A block groups threads','the grid is all blocks','local thread numbers restart','cuda.blockIdx.x','cuda.blockDim.x','cuda.threadIdx.x','cuda.grid(1)','The bounds guard','no launched owner','fixed 2 × 2 starter example, not a description of your exported program']){
      const at=first.indexOf(definition);assert.ok(at>=0&&at<prediction,definition);
    }
    assert.equal(first.match(/\*\*Predict the output of your exported program\.\*\*/g).length,1);
    assert.doesNotMatch(first,/Predict for the starter case|bounds check above/);
    assert.ok(first.slice(prediction).includes(question.question));assert.ok(first.slice(prediction).includes(question.evidence));
    assert.equal(book.cells.find(c=>c.metadata.cuda_lab?.task==='exported').source,'%%experiment vector-add three exported\n'+program);
    if(!variants.has(program))assert.match(first.slice(prediction),/outside the ownership model/);
    else {const v=variants.get(program);assert.ok(first.slice(prediction).includes(`${v.blocks} ${v.blocks===1?'block':'blocks'} × ${v.width} ${v.width===1?'thread':'threads'}`));assert.ok(first.slice(prediction).includes(`Output starts at ${v.initial}`));}
    assert.equal(book.cells.filter(c=>c.cell_type==='markdown'&&c.source.includes('From Lesson 1 to three additions')).length,1);
    const prose=book.cells.filter(c=>c.cell_type==='markdown').map(c=>c.source).join('\n');
    assert.doesNotMatch(prose,/To switch cases|Other saved case edits|Legacy extension|33-element case/);
    assert.match(prose,/Predict after the edit.*1 block × 4 threads/);
    assert.match(prose,/Predict after the edit.*1 block × 2 threads/);
    assert.match(prose,/np.full\(3, -1, dtype=np.float32\)/);
  }
});

test('the foundation introduction shares the worked-example frame on every screen',async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t);
  for(const width of [320,390,820,1440]) for(const theme of ['light','dark']){
    const page=await browser.newPage({viewport:{width,height:1000},colorScheme:theme});
    await page.goto(url+'#lesson/vector-add');
    const intro=page.locator('#map-foundations');await intro.waitFor();
    const layout=await intro.evaluate(el=>{
      const outer=el.parentElement,css=getComputedStyle(el),frame=getComputedStyle(outer);
      return {outerBorder:frame.borderTopWidth,innerBorder:[css.borderTopWidth,css.borderLeftWidth,css.borderRightWidth],
        topGap:el.getBoundingClientRect().top-outer.getBoundingClientRect().top,
        overflow:document.documentElement.scrollWidth>innerWidth};
    });
    assert.deepEqual(layout,{outerBorder:'1px',innerBorder:['0px','0px','0px'],topGap:1,overflow:false},`${width}px ${theme}`);
    await page.close();
  }
});

test('fresh tiny lesson teaches before inspection; changing launch, notes and source gate remain exact',async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t),page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  await page.goto(url+'#lesson/vector-add');const get=id=>page.locator('#'+id);
  const editor=page.getByRole('textbox',{name:'Python program source'});await editor.waitFor();await get('map-foundations').waitFor();
  assert.equal(await get('case').inputValue(),'0');assert.equal(await get('map-blocks').locator('button').count(),4);
  assert.match(await get('map-foundations').innerText(),/block.*groups threads[\s\S]*grid.*all the blocks[\s\S]*local numbers restart[\s\S]*cuda\.grid\(1\)[\s\S]*cuda\.blockIdx\.x[\s\S]*bounds guard/);
  assert.equal(await get('map-foundations').locator('details').count(),0);
  assert.equal(await get('map-diagnostic').evaluate(el=>el.open),false);
  await get('map-blocks').locator('[data-index="2"]').tap();assert.match(await get('map-equation').innerText(),/1 × 2 \+ 0 = 2/);
  assert.match(await get('map-selected-work').innerText(),/3 \+ 30 = 33 → out\[2\]/);
  assert.match(await get('map-cells').textContent(),/a\[2\] = 3.*b\[2\] = 30.*out\[2\] ← 33/s);
  await get('map-blocks').locator('[data-index="2"]').press('ArrowRight');assert.match(await get('map-guard').innerText(),/false.*skips both reads/);
  assert.equal(await get('map-array').locator('[aria-pressed="true"]').count(),0);
  assert.match(await get('inspector-focus-title').textContent(),/Selected logical thread/);
  assert.deepEqual(await get('inspector-values').locator('dd').allTextContents(),['1','2','1','3','3','false']);
  assert.equal(await get('inspector-no-owner').isVisible(),false);
  await get('prediction').fill('Three sums; fourth thread skips.');
  const source=async()=>{await get('editor-tools').evaluate(el=>el.open=true);const [d]=await Promise.all([page.waitForEvent('download'),get('download-source').click()]);const actual=await readFile(await d.path(),'utf8');await get('editor-tools').evaluate(el=>el.open=false);return actual;};
  assert.match(await get('map-guided-launch').innerText(),/Prepare correct launch[\s\S]*Prepare missing write/);
  assert.equal(await get('map-more-config').evaluate(el=>el.open),false);
  const original=await source();assert.equal(original,starter);
  await reviewMapperConfiguration(page);
  await get('map-small-launch').getByRole('button',{name:'1 × 4',exact:true}).click();
  assert.match(await get('map-preview').innerText(),/kernel\[1, 4\]/);assert.equal(await source(),original);
  assert.match(await get('inspector-launch').innerText(),/kernel\[2, 2\]/);
  await get('map-apply').click();await get('prediction-prompt').filter({hasText:'1 block × 4'}).waitFor();
  const regrouped=await source();assert.equal(regrouped,starter.replace('kernel[2, 2]','kernel[1, 4]'));
  await reviewMapperConfiguration(page);
  await get('map-small-launch').getByRole('button',{name:'1 × 2',exact:true}).click();
  assert.match(await get('map-preview').innerText(),/kernel\[1, 2\]/);assert.equal(await source(),regrouped);
  await get('map-apply').click();await get('prediction-prompt').filter({hasText:'1 block × 2'}).waitFor();
  const insufficient=starter.replace('kernel[2, 2]','kernel[1, 2]');assert.equal(await source(),insufficient);
  await get('map-array').locator('[data-index="2"]').tap();assert.match(await get('map-equation').innerText(),/no launched owner/);assert.match(await get('map-selected-work').innerText(),/stays 0/);
  assert.equal(await get('inspector-focus-title').textContent(),'Selected output 2 · no launched owner');
  assert.equal(await get('inspector-values').isVisible(),false);assert.equal(await get('inspector-values').locator('dd').count(),0);
  assert.match(await get('inspector-no-owner').textContent(),/No thread-local coordinates or guard were evaluated/);
  await page.locator('.foundation-extra').locator('summary').first().click();
  await page.locator('.foundation-extra > .inspector-supplement').first().locator('summary').first().click();
  await get('inspector-statistics').locator('summary').click();assert.match(await get('inspector-launch-values').innerText(),/Threads per block\s*2/);
  await reviewPreparation(page);await get('undo-prepare').click();await get('prediction-prompt').filter({hasText:'1 block × 4'}).waitFor();assert.equal(await source(),regrouped);
  await get('editor-tools').evaluate(el=>el.open=true);await get('restore').click();await get('prediction-prompt').filter({hasText:'2 blocks × 2'}).waitFor();assert.equal(await source(),starter);
  assert.equal(await get('prediction').inputValue(),'Three sums; fourth thread skips.');
  const unseen=starter.replace('kernel[2, 2]','kernel[1, 1]');
  await editor.press('Control+a');await page.keyboard.insertText(unseen);
  await get('prediction-prompt').filter({hasText:'1 block × 1 thread'}).waitFor();
  assert.equal(await source(),unseen);
  const custom=starter.replace('kernel[2, 2]','kernel[3, 1]')+'# custom\n';
  await editor.press('Control+a');await page.keyboard.insertText(custom);await get('map-unavailable').waitFor();
  assert.equal(await source(),custom);
  assert.equal(await get('map-body').isVisible(),false);assert.ok(await get('run').isVisible());
  await get('editor-tools').evaluate(el=>el.open=true);await get('restore').click();await get('map-foundations').waitFor();
  assert.equal(await get('case').isVisible(),false);assert.equal(await get('case').evaluate(el=>el.tagName),'INPUT');
  assert.equal(await get('guided-task').isVisible(),false);assert.equal(await get('walkthrough').count(),0);
  await page.reload();await get('map-foundations').waitFor();assert.equal(await get('prediction').inputValue(),'Three sums; fourth thread skips.');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
});


test('vector notebook downloads follow the current launch through edit, undo, restore and custom source',async t=>{
  // Chromium 159 may stop emitting download events on the eleventh rapid
  // same-context download (also reproduced on an ordinary download link).
  // Keep real .py exports in the separate inspector journey, and verify all
  // nine real notebook downloads here without changing browser permissions.
  const url=await serveBuild(t),browser=await launchChromium(t),page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  await page.goto(url+'#lesson/vector-add');const get=id=>page.locator('#'+id);
  const editor=page.getByRole('textbox',{name:'Python program source'});await editor.waitFor();await get('map-foundations').waitFor();
  await get('prediction').fill('Three sums; fourth thread skips.');
  const evidenceDir=process.env.CUDA104_NOTEBOOK_EVIDENCE;
  const books=[];
  const notebook=async(label,expectedSource,geometry)=>{
    const [d]=await Promise.all([page.waitForEvent('download'),get('download-notebook').click()]);
    const bytes=await readFile(await d.path()),book=JSON.parse(bytes);
    assertVectorExport(book,expectedSource,geometry);
    if(books.length)assert.deepEqual(book.cells.slice(5),books[0].cells.slice(5));
    books.push(book);
    if(evidenceDir){await mkdir(evidenceDir,{recursive:true});await writeFile(join(evidenceDir,label+'.ipynb'),bytes);}
  };
  const regrouped=starter.replace('kernel[2, 2]','kernel[1, 4]');
  const insufficient=starter.replace('kernel[2, 2]','kernel[1, 2]');
  await notebook('starter-2x2',starter,'2 blocks × 2 threads');
  // Also check that a preview has not changed the notebook's exported source.
  await reviewMapperConfiguration(page);
  await get('map-small-launch').getByRole('button',{name:'1 × 4',exact:true}).click();
  assert.match(await get('map-preview').innerText(),/kernel\[1, 4\]/);
  await notebook('preview-1x4-still-2x2',starter,'2 blocks × 2 threads');
  await get('map-apply').click();await get('prediction-prompt').filter({hasText:'1 block × 4'}).waitFor();
  await notebook('regrouped-1x4',regrouped,'1 block × 4 threads');
  await reviewMapperConfiguration(page);
  await get('map-small-launch').getByRole('button',{name:'1 × 2',exact:true}).click();
  assert.match(await get('map-preview').innerText(),/kernel\[1, 2\]/);
  await notebook('preview-1x2-still-1x4',regrouped,'1 block × 4 threads');
  await get('map-apply').click();await get('prediction-prompt').filter({hasText:'1 block × 2'}).waitFor();
  await notebook('insufficient-1x2',insufficient,'1 block × 2 threads');
  await reviewPreparation(page);await get('undo-prepare').click();await get('prediction-prompt').filter({hasText:'1 block × 4'}).waitFor();
  await notebook('undo-1x4',regrouped,'1 block × 4 threads');
  await get('editor-tools').evaluate(el=>el.open=true);await get('restore').click();await get('prediction-prompt').filter({hasText:'2 blocks × 2'}).waitFor();
  assert.equal(await get('prediction').inputValue(),'Three sums; fourth thread skips.');
  await notebook('restored-2x2',starter,'2 blocks × 2 threads');
  const unseen=starter.replace('kernel[2, 2]','kernel[1, 1]');
  await editor.press('Control+a');await page.keyboard.insertText(unseen);
  await get('prediction-prompt').filter({hasText:'1 block × 1 thread'}).waitFor();
  await notebook('unseen-1x1',unseen,'1 block × 1 thread');
  if(evidenceDir){await get('prediction-prompt').scrollIntoViewIfNeeded();await page.screenshot({path:join(evidenceDir,'unseen-current-page.jpg'),type:'jpeg',quality:86});}
  const custom=starter.replace('kernel[2, 2]','kernel[3, 1]')+'# custom\n';
  await editor.press('Control+a');await page.keyboard.insertText(custom);await get('map-unavailable').waitFor();
  await notebook('custom-uninferred',custom,undefined);
  assert.equal(await get('map-body').isVisible(),false);assert.ok(await get('run').isVisible());
  await get('editor-tools').evaluate(el=>el.open=true);await get('restore').click();await get('map-foundations').waitFor();
  await page.reload();await get('map-foundations').waitFor();
  assert.equal(await get('prediction').inputValue(),'Three sums; fourth thread skips.');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
  await page.close();
});
