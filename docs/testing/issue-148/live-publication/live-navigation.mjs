import {chromium} from '/workspace/cuda-90/node_modules/playwright-core/index.mjs';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const base='https://snowch.github.io/cuda-python-lab/',expected='878659111e7a2edbaf324ef67cebd49169c3e608b18279d63dd595843b993eca',ev='/tmp/148-live-publication';
const titles=[
['mastery-rectangular','Own a rectangular output cell'],
['mastery-adversarial','Design a test that exposes a missing write'],
['mastery-volume','Own a cell in a three-dimensional volume'],
['mastery-scatter','Sum contributions into destination bins'],
['mastery-block-choice','Choose a block width and reason about resource limits'],
['mastery-hierarchical-reduction','Combine partial block sums'],
['mastery-stable-compaction','Compact kept values in their original order'],
['mastery-warp-eligibility','What runs while a warp waits?'],
['mastery-cache-reuse','Why do repeated loads sometimes miss?'],
['mastery-mixed-precision','What changes when inputs use fewer bits?'],
['mastery-registers','Why can extra live values limit work?'],
['mastery-primitives','How can lanes exchange values?'],
['mastery-streams','When can transfers and kernels overlap?'],
['mastery-benchmark','How do you measure a fair speedup?'],
['mastery-roofline','What limits arithmetic throughput?']];
const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});let rows=[];
try{
 const page=await browser.newPage({viewport:{width:390,height:900},hasTouch:true});
 await page.goto(base+'?check='+Date.now()+'#lesson/first-value',{timeout:60000});
 const editor=page.getByRole('textbox',{name:'Python program source'});await editor.waitFor({timeout:60000});
 for(const [idx,[slug,title]] of titles.entries()){
  await page.evaluate(()=>location.hash='#lesson/first-value');await page.getByRole('heading',{name:'Write your first GPU value',exact:true}).waitFor();await editor.waitFor();
  await page.locator('#course-nav > summary').tap();const group=idx<7?'mastery':idx<10?'architecture':'performance';
  await page.locator('#'+group+'-contents-jump').tap();
  assert.equal(await page.locator('#contents-mastery .lesson-link').count(),7);
  assert.equal(await page.locator('#contents-architecture .lesson-link').count(),3);
  assert.equal(await page.locator('#contents-performance .lesson-link').count(),5);
  if(idx===10)await page.screenshot({path:ev+'/live-performance-contents.jpg',type:'jpeg'});
  await page.locator('#contents-'+group+' a[href="#lesson/'+slug+'"]').tap();
  await page.waitForFunction(slug=>location.hash==='#lesson/'+slug,slug);
  await page.getByRole('heading',{name:title,exact:true}).waitFor();
  const conceptual=slug==='mastery-benchmark';
  if(conceptual){await page.locator('#architecture-model').waitFor();assert.equal(await page.locator('#run').count(),0);assert.equal(await editor.count(),0);}
  else await editor.waitFor();
  assert.equal(await page.locator('meta[name="gpu-release"]').getAttribute('content'),expected);
  rows.push({slug,url:page.url(),release:expected,title:await page.locator('h1').innerText(),conceptual});
  if(idx>=10)await page.screenshot({path:ev+'/live-'+slug+'.jpg',type:'jpeg'});
 }
 console.log('Actual public browser',browser.version(),rows.length,'routes matched exact release.');
}finally{await writeFile(ev+'/live-navigation.json',JSON.stringify(rows,null,2));await browser.close();}
