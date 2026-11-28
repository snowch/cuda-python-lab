import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {lessons} from '../src/course.mjs';
import {splitProgram,standaloneProgram} from '../src/host-program.mjs';
import {supportedTransfers,transferObservation} from '../src/transfer-model.mjs';
import {launchChromium,reviewPreparation,serveBuild} from './browser-support.mjs';

const fixtures=lessons.transfers.cases;
const kernel=await readFile(new URL('../src/kernels/transfers.py',import.meta.url),'utf8');

test('prepared affine programs keep allocations and accesses separate from copy payload',()=>{
  for (const [index,fixture] of fixtures.entries()) {
    const starter=standaloneProgram(kernel,fixture);
    const n=[33,8][index], size=[132,32][index];
    const programs=supportedTransfers(starter,fixture);
    assert.equal(programs.size,8);
    for (const p of programs.values()) {
      const count=p.policy==='every'?p.launches:1;
      assert.deepEqual(p.counts,{
        bytes:size,upload:2*size*count,download:size*count,total:3*size*count,
        reads:2*n*p.launches,writes:n*p.launches,
      });
      assert.equal(splitProgram(p.source).kernel,splitProgram(starter).kernel);
      assert.equal([...p.source.matchAll(/cuda\.device_array/g)].length,1);
      assert.equal([...p.source.matchAll(/cuda\.to_device/g)].length,2);
      if(p.format==='counts')assert.ok(p.source.includes(`range(${p.launches})`));
      const output='out = '+JSON.stringify(Array.from({length:n},(_,i)=>1+0.75*i));
      const instrument=p.format==='counts'?`\nlogical bytes = ${2*size*count} ${size*count}`
        : p.format==='sizes'?`\n${size} ${size} ${size}`:'';
      assert.match(transferObservation(p,output+instrument,fixture),/matches the affine calculation/);
      assert.match(transferObservation(p,output.replace('[1,','[2,')+instrument,fixture),/differs/);
      assert.match(transferObservation(p,output+instrument+'\nunexpected',fixture),/differs/);
    }
    assert.equal(programs.has(starter+'# My edit\n'),false);
  }
});

test('walkthrough and preparation track current case and preserve edited program and prediction',async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t);
  const page=await browser.newPage({viewport:{width:320,height:844},hasTouch:true,reducedMotion:'reduce'});
  await page.goto(url+'#lesson/transfers');
  const id=name=>page.locator('#'+name),editor=page.getByRole('textbox',{name:'Python program source'});
  await id('transfer-code').waitFor();
  assert.equal(await id('transfer-total').innerText(),'0 bytes');
  const next=page.getByRole('button',{name:'Next transfer step'});
  await next.focus();
  const before=await page.evaluate(()=>scrollY);
  for (const total of ['132 bytes','264 bytes','264 bytes','264 bytes','264 bytes','264 bytes','396 bytes','396 bytes']) {
    await next.press('Enter');
    assert.equal(await id('transfer-total').innerText(),total);
  }
  assert.equal(await page.evaluate(()=>scrollY),before,'Keyboard stepping leaves the page in place');
  await page.getByRole('button',{name:'Back one transfer step'}).press('Enter');
  assert.match(await id('transfer-code').locator('.current-line').textContent(),/copy_to_host/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320);
  assert.ok(await id('transfer-apply').isVisible());
  const saved=()=>id('work-status').filter({hasText:'Learner work saved'}).waitFor();
  const original=standaloneProgram(kernel,fixtures[0]);
  const edited=original+'# My saved experiment\n';
  await editor.press('Control+a');await page.keyboard.insertText(edited);
  await id('prediction').fill('The host should still get the same final array.');
  await saved();
  assert.match(await id('prediction-prompt').innerText(),/your edited program/);
  await id('transfer-policy').selectOption('every');
  await id('transfer-launches').selectOption('3');
  await id('transfer-apply').click();await saved();
  await id('prediction-prompt').filter({hasText:'3 launches'}).waitFor();
  await page.reload();
  await id('prediction-prompt').filter({hasText:'3 launches'}).waitFor();
  assert.equal(await id('transfer-policy').inputValue(),'every');
  assert.equal(await id('transfer-launches').inputValue(),'3');
  await reviewPreparation(page);
  await id('undo-prepare').click();
  await id('prediction-prompt').filter({hasText:'your edited program'}).waitFor();
  await id('editor-tools').locator('summary').click();
  const [download]=await Promise.all([page.waitForEvent('download'),id('download-source').click()]);
  assert.equal(await readFile(await download.path(),'utf8'),edited);
  assert.match(await id('prediction').inputValue(),/same final array/);
  await id('case').selectOption('1');
  assert.match(await id('transfer-case').innerText(),/8 elements/);
  assert.equal(await id('transfer-total').innerText(),'0 bytes');
  assert.equal(await id('prediction').inputValue(),'');
});
