// Supplemental evidence: Chromium CSS zoom emulates 200% layout, not physical
// browser/device zoom or real assistive technology.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {serveBuild,launchChromium} from './browser-support.mjs';
import {advancedLessons,advancedModule} from '../dist/mastery-catalog.mjs';
test('Advanced 200% emulated CSS zoom and local controls',async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t),rows=[];
 const ev=process.env.CUDA157_EVIDENCE;if(ev)await mkdir(ev,{recursive:true});
 for(const theme of ['light','dark']){
  const page=await browser.newPage({viewport:{width:820,height:1000},hasTouch:true,colorScheme:theme,reducedMotion:"reduce"});
  for(const slug of advancedModule.lessons){
   await page.goto(base+'#lesson/'+slug);await page.getByRole('heading',{name:advancedLessons[slug].title,exact:true}).waitFor();
   await page.locator('#architecture-model').waitFor();await page.evaluate(()=>document.documentElement.style.zoom='2');
   const jump=page.locator('#mastery-task-jump');await jump.tap();await page.waitForFunction(()=>document.activeElement?.id==='guided-title');
   const root=page.locator('#architecture-model');await root.getByRole('button',{name:'Next',exact:true}).focus();await page.keyboard.press('Enter');
   await page.waitForFunction(()=>document.activeElement?.textContent==='Next');
   assert.match(await root.locator(':scope > p[role="status"]').innerText(),/^Step 1 of/);
   const geometry=await page.evaluate(()=>({zoom:getComputedStyle(document.documentElement).zoom,width:document.documentElement.clientWidth,scroll:document.documentElement.scrollWidth,rawInnerWidth:innerWidth}));
   assert.equal(geometry.zoom,'2');assert.ok(geometry.scroll<=geometry.width,JSON.stringify(geometry));
   if(advancedLessons[slug].conceptual)assert.equal(await page.locator('#run,#source,#run-output').count(),0);
   if(ev)await page.screenshot({path:join(ev,'zoom-'+theme+'-'+slug+'.jpg'),type:'jpeg',quality:75});
   rows.push({slug,theme,geometry,mode:'emulated CSS zoom, not device or native browser zoom'});
  }
  await page.close();
 }
 if(ev)await writeFile(join(ev,'zoom.json'),JSON.stringify(rows,null,2));
});
