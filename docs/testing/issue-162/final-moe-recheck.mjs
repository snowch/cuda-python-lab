import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {serveBuild,launchChromium} from './browser-support.mjs';
import {chapters,cases,executionSource} from '../src/inference-model.mjs';
const out=process.env.CUDA162_EVIDENCE;
test('Final source MoE assumption wording and prediction gate, all widths/themes',async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t),records=[];
 await mkdir(out,{recursive:true});
 for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
  const p=await browser.newPage({viewport:{width,height:900},hasTouch:true,colorScheme:theme,reducedMotion:'reduce'});
  await p.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  await p.goto(base+'#lesson/mastery-moe-execution');
  const root=p.locator('#architecture-model'),next=root.getByRole('button',{name:'Next',exact:true}),input=root.locator('input[type=text]');
  await root.waitFor();assert.doesNotMatch(await root.innerText(),/execution pending|acceptance pending|pending WASM acceptance/);assert.match(await root.innerText(),/separate scalar combine computes weighted sums from already accepted rows/);
  await root.getByRole('button',{name:'Scalar: weighted combine',exact:true}).tap();
  assert.equal(await root.locator('[data-scalar-source]').textContent(),executionSource(cases.find(f=>f.lab==='moe'&&f.id==='worked')));
  assert.ok(await next.isDisabled());await input.fill('My prediction');await next.focus();await next.press('Enter');assert.match(await root.locator('[data-model-summary]').innerText(),/Original token ID/);
  const g=await p.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));assert.equal(g.width,g.scroll);
  await root.getByText('Model assumptions and vocabulary',{exact:true}).scrollIntoViewIfNeeded();await p.screenshot({path:join(out,`moe-assumptions-${width}-${theme}.jpg`),type:'jpeg',quality:75});records.push({width,theme,geometry:g});await p.close();
 }
 await writeFile(join(out,'final-moe.json'),JSON.stringify(records,null,2));
});
