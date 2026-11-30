import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {lessons} from '../src/course.mjs';
import {launchStatistics} from '../src/cuda-inspector.mjs';
import {coverage,locateThread,vectorPrograms} from '../src/thread-map-model.mjs';
import {standaloneProgram} from '../src/host-program.mjs';
import {launchChromium,serveBuild,reviewPreparation} from './browser-support.mjs';
const lesson=lessons['vector-add'],fixture=lesson.cases.find(c=>c.id==='three');
const kernel=await readFile(new URL('../src/kernels/vector-add.py',import.meta.url),'utf8');
const starter=standaloneProgram(kernel,fixture);

test('three-element inspector preserves legacy slots and enumerates all logical owners independently',()=>{
  assert.deepEqual(lesson.cases.map(c=>c.id),['partial-32','partial-16','exact-32','three']);
  assert.equal(lesson.defaultCaseId,'three');assert.deepEqual(fixture.expected,[11,22,33]);
  const programs=vectorPrograms(starter,fixture);assert.equal(programs.size,12);assert.ok(programs.has(starter));assert.ok(!programs.has(starter+'# unknown'));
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

test('fresh tiny lesson teaches before inspection; changing launch, notes and source gate remain exact',async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t),page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  await page.goto(url+'#lesson/vector-add');const get=id=>page.locator('#'+id);
  const editor=page.getByRole('textbox',{name:'Python program source'});await editor.waitFor();await get('map-foundations').waitFor();
  assert.equal(await get('case').inputValue(),'3');assert.equal(await get('map-blocks').locator('button').count(),4);
  assert.match(await get('map-foundations').innerText(),/block.*group of threads[\s\S]*grid.*all the blocks[\s\S]*local thread numbers[\s\S]*SMs[\s\S]*cuda\.blockIdx\.x[\s\S]*cuda\.grid\(1\)[\s\S]*bounds guard/);
  assert.equal(await get('map-foundations').locator('details').count(),0);
  assert.equal(await get('map-diagnostic').evaluate(el=>el.open),false);
  await get('map-blocks').locator('[data-index="2"]').tap();assert.match(await get('map-equation').innerText(),/1 × 2 \+ 0 = 2/);
  assert.match(await get('map-cells').innerText(),/a\[2\] = 3.*b\[2\] = 30.*out\[2\] ← 33/s);
  await get('map-blocks').locator('[data-index="2"]').press('ArrowRight');assert.match(await get('map-guard').innerText(),/false.*skips both reads/);
  assert.equal(await get('map-array').locator('[aria-pressed="true"]').count(),0);
  await get('prediction').fill('Three sums; fourth thread skips.');
  await get('map-small-launch').getByRole('button',{name:'1 × 2',exact:true}).click();
  await get('map-apply').click();await get('prediction-prompt').filter({hasText:'1 block × 2'}).waitFor();
  await get('map-array').locator('[data-index="2"]').tap();assert.match(await get('map-equation').innerText(),/no launched owner/);assert.match(await get('map-cells').innerText(),/stays 0/);
  await reviewPreparation(page);await get('undo-prepare').click();await get('prediction-prompt').filter({hasText:'2 blocks × 2'}).waitFor();
  assert.equal(await get('prediction').inputValue(),'Three sums; fourth thread skips.');
  await editor.press('Control+a');await page.keyboard.insertText(starter+'# custom\n');await get('map-unavailable').waitFor();assert.equal(await get('map-body').isVisible(),false);assert.ok(await get('run').isVisible());
  await get('editor-tools').evaluate(el=>el.open=true);await get('restore').click();await get('map-foundations').waitFor();
  await get('case').selectOption('0');await get('map-legacy-intro').waitFor();assert.equal(await get('map-blocks').locator('button').count(),64);
  await get('case').selectOption('3');await get('map-foundations').waitFor();assert.equal(await get('prediction').inputValue(),'Three sums; fourth thread skips.');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
});
