import test from 'node:test';
import assert from 'node:assert/strict';
import {launchChromium} from './browser-support.mjs';
import {mkdir} from 'node:fs/promises';
test('Public inference pages visual inspection',async t=>{
 const browser=await launchChromium(t);
 const base='https://snowch.github.io/cuda-python-lab/';
 const dir=process.env.CUDA162_EVIDENCE; await mkdir(dir,{recursive:true});
 for(const [slug,theme] of [['quantisation','light'],['moe-execution','dark'],['inference-capstone','light']]){
  const p=await browser.newPage({viewport:{width:390,height:900},hasTouch:true,colorScheme:theme,reducedMotion:'reduce'});
  await p.goto(base+'#lesson/mastery-'+slug); const model=p.locator('#architecture-model'); await model.waitFor();
  assert.match(await model.innerText(),/Calculated model — not a GPU trace/);
  const input=model.locator('input[type=text]'); await input.scrollIntoViewIfNeeded();
  await p.screenshot({path:dir+'/'+slug+'-public-before.jpg',type:'jpeg',quality:75});
  await input.fill('My evidence-based prediction');const next=model.getByRole('button',{name:'Next',exact:true}); if(await next.isEnabled()){await next.tap();await p.screenshot({path:dir+'/'+slug+'-public-first-row.jpg',type:'jpeg',quality:75});}
  await p.close();
 }
});
