// Supplemental evidence: Chromium CSS zoom emulates 200% layout, not physical
// browser/device zoom or real assistive technology.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {serveBuild,launchChromium} from './browser-support.mjs';
import {aiLessons,aiModule} from '../dist/mastery-catalog.mjs';
test('AI 200% emulated CSS zoom and optional unverified native download',async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t),rows=[];
 const ev=process.env.CUDA153_EVIDENCE;if(ev)await mkdir(ev,{recursive:true});
 for(const theme of ['light','dark']){
  const page=await browser.newPage({viewport:{width:820,height:1000},hasTouch:true,colorScheme:theme});
  for(const slug of aiModule.lessons){
   await page.goto(base+'#lesson/'+slug);await page.getByRole('heading',{name:aiLessons[slug].title,exact:true}).waitFor();
   await page.locator('#architecture-model').waitFor();await page.evaluate(()=>document.documentElement.style.zoom='2');
   const jump=page.locator('#mastery-task-jump');await jump.tap();await page.waitForFunction(()=>document.activeElement?.id==='guided-title');
   const root=page.locator('#architecture-model');await root.getByRole('button',{name:'Next',exact:true}).focus();await page.keyboard.press('Enter');
   if(slug==='mastery-kv-cache'){
    await root.getByRole('button',{name:'Larger decode',exact:true}).tap();await root.getByRole('button',{name:'Next',exact:true}).tap();await root.getByRole('button',{name:'Next',exact:true}).tap();
    await root.getByRole('group',{name:'Calculated output (Q-head order) by query head',exact:true}).locator('[data-q-head="4"]').scrollIntoViewIfNeeded();
    assert.match(await root.getByRole('group',{name:'Calculated output (Q-head order) by query head',exact:true}).locator('[data-q-head="4"]').innerText(),/Q4 \/ KV2/);
   }
   const geometry=await page.evaluate(()=>({zoom:getComputedStyle(document.documentElement).zoom,width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,rawInnerWidth:innerWidth}));
   assert.equal(geometry.zoom,'2');assert.ok(geometry.scroll<=geometry.width,JSON.stringify(geometry));
   if(aiLessons[slug].conceptual)assert.equal(await page.locator('#run,#source,#run-output').count(),0);
   if(slug==='mastery-gemm'){
    await page.locator('#native-investigation summary').click();
    const [f]=await Promise.all([page.waitForEvent('download'),page.getByRole('link',{name:'Download native-gemm.py (unverified)'}).click()]);
    assert.deepEqual(await readFile(await f.path()),await readFile(new URL('../docs/curriculum-expansion/ai-kernel-batch-6/native-gemm.py',import.meta.url)));
   }
   if(ev)await page.screenshot({path:join(ev,'zoom-'+theme+'-'+slug+'.jpg'),type:'jpeg',quality:75});
   rows.push({slug,theme,geometry,mode:'emulated CSS zoom, not device or native browser zoom'});
  }
  await page.close();
 }
 if(ev)await writeFile(join(ev,'zoom.json'),JSON.stringify(rows,null,2));
});
