// The continuous fresh Lesson 1 → Lesson 2 → actual Run at both devices/themes.
import {chromium} from 'playwright-core';
import {serveBuild} from '../../../tests/browser-support.mjs';
import {writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const [out]=process.argv.slice(2);await mkdir(out,{recursive:true});
const clean=[],t={after:f=>clean.unshift(f),diagnostic:console.log};
const url=await serveBuild(t),browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH});const results=[];
async function shot(page,id,name){await page.locator(id).evaluate(el=>el.scrollIntoView({block:'start'}));await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await page.screenshot({path:join(out,name+'.jpg'),type:'jpeg',quality:82});}
try{
 for(const width of [390,820])for(const theme of ['light','dark']){
   const p=await browser.newPage({viewport:{width,height:width===390?844:1180},colorScheme:theme,hasTouch:true,reducedMotion:'reduce'});
   await p.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
   await p.goto(url+'#lesson/first-value');await p.locator('#worked-python').waitFor();
   for(let i=0;i<10;i++)await p.locator('#walkthrough [data-next]').press('Enter');
   assert.deepEqual(await p.locator('#worked-architecture .value:visible').allTextContents(),['out_host [0]','out [42]','result [42]']);
   await p.locator('.lesson-next').click();await p.locator('#map-foundations').waitFor();assert.equal(await p.locator('#case').inputValue(),'3');
   await shot(p,'.inspector-host',`host-${width}-${theme}`);
   await p.locator('#map-blocks [data-index="2"]').tap();assert.match(await p.locator('#map-equation').innerText(),/1 × 2 \+ 0 = 2/);
   await p.locator('#inspector-statistics summary').click();assert.match(await p.locator('#inspector-launch-values').innerText(),/Grid dimensions\s*\(2, 1, 1\).*Block dimensions\s*\(2, 1, 1\)/s);
   await shot(p,'#inspector-statistics',`stats-${width}-${theme}`);
   await p.locator('#prediction').fill('11, 22, 33; thread 3 skips.');await p.locator('#run').click();await p.locator('#run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});
   const actual=await p.locator('#run-output').innerText();assert.equal(actual,'out = [11.0, 22.0, 33.0]');await shot(p,'#console-title',`journey-console-${width}-${theme}`);
   results.push({width,theme,actual,prediction:await p.locator('#prediction').inputValue(),selected:await p.locator('#map-equation').innerText(),launch:await p.locator('#inspector-launch-values').innerText()});await p.close();console.log(width,theme,actual);
 }
}finally{await writeFile(join(out,'journey.json'),JSON.stringify(results,null,2));await browser.close();for(const f of clean)await f();}
