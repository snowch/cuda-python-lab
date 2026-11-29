import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {lessons} from '../src/course.mjs';
import {laneMasks,checkDivergence,ptxEvidence} from '../src/divergence-model.mjs';
import {standaloneProgram} from '../src/host-program.mjs';
import {variant} from '../src/guided-experiments.mjs';
import {launchChromium,serveBuild,reviewPreparation} from './browser-support.mjs';
const [alternating,grouped]=lessons.divergence.cases;
const kernel=await readFile(new URL('../src/kernels/divergence.py',import.meta.url),'utf8');
const independent=caseId=>Array.from({length:64},(_,i)=>caseId==='alternating'?(i%2?i+1:-i-1):i<32?-(2*i+1):2*(i-31));
const expected=x=>x<0?x/4:x;
test('equal signed multisets, all lane memberships, full warps, masks and output values',()=>{
  const sort=a=>[...a].sort((a,b)=>a-b);
  assert.deepEqual(sort(alternating.buffers.values.values),sort(grouped.buffers.values.values));
  assert.deepEqual(sort(alternating.expected),sort(grouped.expected));
  for(const f of [alternating,grouped]){
    const inputs=independent(f.id);assert.deepEqual(f.buffers.values.values,inputs);assert.deepEqual(f.buffers.values.shape,[64]);assert.deepEqual(f.buffers.out.shape,[64]);assert.equal(f.buffers.values.dtype,'float32');assert.equal(f.buffers.out.dtype,'float32');assert.deepEqual(f.blocks,[2]);assert.deepEqual(f.threads,[32]);assert.deepEqual(f.expected,inputs.map(expected));
    const m=laneMasks(inputs);for(let i=0;i<64;i++){assert.deepEqual(m.lanes[i],{index:i,block:i<32?0:1,lane:i%32,input:inputs[i],negative:inputs[i]<0,output:expected(inputs[i])});}
    assert.deepEqual(m.warps.map(w=>[w.negative,w.positive,w.mixed]),f.id==='grouped'?[[32,0,false],[0,32,false]]:[[16,16,true],[16,16,true]]);
    assert.equal(m.mixedWarps,f.id==='grouped'?0:2);assert.deepEqual(m.lanes.filter(l=>[0,31,32,63].includes(l.index)).map(l=>l.output),[0,31,32,63].map(i=>expected(inputs[i])));
    const printed='out = '+JSON.stringify(inputs.map(expected)),counts=f.id==='grouped'?'32 0':'16 16';assert.ok(checkDivergence(printed,inputs,false));assert.ok(checkDivergence(printed+'\n'+counts,inputs,true));assert.equal(checkDivergence(printed+'\n0 64',inputs,true),false);assert.equal(checkDivergence('out = '+JSON.stringify(inputs.map(expected).with(63,0)),inputs,false),false);
  }
  assert.deepEqual(ptxEvidence('setp.lt.f32 %p1, %f1, 0f00000000;\n @%p1 bra $BB0;\n mul.f32 %f2, %f1, 0f3E800000;'),['setp.lt.f32 %p1, %f1, 0f00000000;','@%p1 bra $BB0;']);
});
test('direct lane selection, source identity, preparation and exact run evidence at tablet width',async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t),page=await browser.newPage({viewport:{width:820,height:1180},hasTouch:true,reducedMotion:'reduce'});
  await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));await page.goto(url+'#lesson/divergence');const id=x=>page.locator('#'+x),tile=i=>id('divergence-warps').locator(`button[data-index="${i}"]`),editor=page.getByRole('textbox',{name:'Python program source'});
  const saved=()=>id('work-status').filter({hasText:'Learner work saved'}).waitFor();const source=async()=>{await id('editor-tools').evaluate(el=>el.open=true);const d=page.waitForEvent('download');await id('download-source').click();return readFile(await(await d).path(),'utf8');};
  assert.equal(await page.locator('.divergence-map select').count(),1);assert.equal(await id('divergence-model').locator('button[data-index]').count(),64);assert.equal(await id('divergence-model').locator('[data-prev],[data-next],select').count(),0);
  for(const i of [7,22,31,32,63]){await tile(i).scrollIntoViewIfNeeded();const y=await page.evaluate(()=>scrollY);await tile(i).tap();assert.equal(await page.evaluate(()=>scrollY),y);assert.equal(await tile(i).getAttribute('aria-pressed'),'true');assert.equal(await id('divergence-warps').locator('[data-related="true"]').count(),16);assert.match(await id('divergence-lane').innerText(),new RegExp(`i = ${i}.*x = ${independent('alternating')[i]}`));}
  await tile(63).press('ArrowLeft');assert.equal(await tile(62).getAttribute('aria-pressed'),'true');assert.equal(await tile(62).evaluate(e=>e===document.activeElement),true);
  await id('prediction').fill('16 16, two mixed warps');await saved();
  const run=async(f,counted)=>{await id('run').click();await id('run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});assert.ok(checkDivergence(await id('run-output').innerText(),independent(f.id),counted));assert.ok(await id('divergence-observed').isVisible());assert.ok(await id('divergence-ptx').isVisible());};
  await run(alternating,false);await id('divergence-count').click();await saved();await id('divergence-observed').waitFor({state:'hidden'});await run(alternating,true);assert.equal(await source(),variant(standaloneProgram(kernel,alternating),['counts']));
  await id('case').selectOption('1');await saved();assert.match(await id('divergence-total').innerText(),/0 of 2/);await tile(32).tap();assert.equal(await id('divergence-warps').locator('[data-related="true"]').count(),32);assert.match(await id('divergence-lane').innerText(),/i = 32.*x = 2/);await run(grouped,false);
  const custom=standaloneProgram(kernel,grouped).replace('x * 0.25','x * 0.5');await editor.press('Control+a');await page.keyboard.insertText(custom);await saved();await id('divergence-model').waitFor({state:'hidden'});await id('divergence-observed').waitFor({state:'hidden'});assert.match(await id('run-status').innerText(),/Previous run/);assert.equal(await source(),custom);
  await id('divergence-prepare').click();await saved();assert.equal(await source(),standaloneProgram(kernel,grouped));assert.ok(await id('divergence-model').isVisible());await reviewPreparation(page);await id('undo-prepare').click();await saved();assert.equal(await source(),custom);await id('divergence-model').waitFor({state:'hidden'});
  await id('case').selectOption('0');assert.equal(await id('prediction').inputValue(),'16 16, two mixed warps');
});
