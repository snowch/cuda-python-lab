import {chromium} from '/workspace/cuda-90/node_modules/playwright-core/index.mjs';
import {writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const base='https://snowch.github.io/cuda-python-lab/';
const expected='07a462b04907de2e7d4aeccbb5e2a23a51f2d0088f38a3f622ee83ccdfe6f185';
const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});
let rows=[];
try{
 const page=await browser.newPage({viewport:{width:390,height:900},hasTouch:true});

 await page.goto(base+'?check='+Date.now()+'#lesson/first-value',{timeout:30000});
 const editor=page.getByRole('textbox',{name:'Python program source'});await editor.waitFor({timeout:30000});
 const links=['rectangular','adversarial','volume','scatter','block-choice','hierarchical-reduction','stable-compaction'].map(x=>'mastery-'+x);
 for(const slug of links){
  await page.evaluate(()=>location.hash='#lesson/first-value');await page.getByRole('heading',{name:'Write your first GPU value',exact:true}).waitFor();await editor.waitFor();
  await page.locator('#course-nav > summary').tap();await page.locator('#mastery-contents-jump').tap();
  assert.equal(await page.locator('#contents-mastery .lesson-link').count(),7);
  await page.locator('#contents-mastery a[href="#lesson/'+slug+'"]').tap();
  await page.waitForFunction(slug=>location.hash==='#lesson/'+slug,slug);await editor.waitFor();
  assert.equal(await page.locator('meta[name="gpu-release"]').getAttribute('content'),expected);
  rows.push({slug,url:page.url(),release:expected,title:await page.locator('h1').innerText()});
 }
 await page.screenshot({path:'/tmp/144-publication/live-last-lesson-retry.jpg',type:'jpeg'});
 console.log('Actual public browser',browser.version(),rows.length,'routes matched exact release.');
}finally{await writeFile('/tmp/144-publication/live-navigation-retry.json',JSON.stringify(rows,null,2));await browser.close();}
