import {chromium} from '/workspace/cuda-90/node_modules/playwright-core/index.mjs';
import {lessons as core} from '/workspace/cuda-90/src/course.mjs';
import {aiLessons,masteryLessons,architectureLessons,performanceLessons} from '/dev/shm/cuda153-deterministic/dist/mastery-catalog.mjs';
import assert from 'node:assert/strict';import {writeFile,mkdir} from 'node:fs/promises';
const base='https://snowch.github.io/cuda-python-lab/', release='26e41dc8c518b911a2c06894c45e63730e1d8247faeda6f9d94b6fbdddd5b4b8', ev='/tmp/153-public-a/live';await mkdir(ev,{recursive:true});
const all={...core,...masteryLessons,...architectureLessons,...performanceLessons,...aiLessons};assert.equal(Object.keys(all).length,37);
const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true,colorScheme:'light'});await context.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
const page=await context.newPage(),errors=[],rows=[];page.on('pageerror',e=>errors.push(e.message));const id=n=>page.locator('#'+n);const editor=page.getByRole('textbox',{name:'Python program source'});
try{
 await page.goto(base+'?download=1#lesson/first-value',{timeout:60000});await editor.waitFor({timeout:60000});await id('app-status-dialog').waitFor({state:'visible'});await id('app-status-close').click();
 assert.equal(await page.locator('meta[name="gpu-release"]').getAttribute('content'),release);
 await id('course-nav').locator('summary').click();await id('course-contents').waitFor({state:'visible'});assert.equal(await id('lesson-nav').locator('.lesson-link').count(),37);assert.equal(await id('contents-ai').locator('.lesson-link').count(),5);await id('ai-contents-jump').click();await page.screenshot({path:ev+'/contents.jpg',type:'jpeg',quality:80});await id('course-nav').locator('summary').click();
 const walk=async mode=>{for(const [slug,l] of Object.entries(all)){
  const res=await page.goto(base+'#lesson/'+slug,{timeout:45000});await page.getByRole('heading',{name:l.title,exact:true}).waitFor({timeout:45000});assert.equal(await page.locator('meta[name="gpu-release"]').getAttribute('content'),release);
  if(l.conceptual){await id('architecture-model').waitFor();assert.equal(await page.locator('#run,#source,#run-output,#download-notebook').count(),0);}else await editor.waitFor();
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
  rows.push({mode,slug,title:l.title,conceptual:!!l.conceptual,release,httpStatus:res?.status()??null});
  if(aiLessons[slug]&&mode==='online'){await id('mastery-task-jump').click();await page.waitForFunction(()=>document.activeElement?.id==='guided-title');await page.screenshot({path:ev+'/'+slug+'.jpg',type:'jpeg',quality:80});}
  await writeFile(ev+'/routes.json',JSON.stringify(rows,null,2));
 }};
 await walk('online');await page.goto(base+'#lesson/first-value');await editor.waitFor();await id('app-status-open').click();await id('download-update').filter({hasText:'Save offline copy'}).click();await id('version-status').filter({hasText:'Downloaded and ready to use offline'}).waitFor({timeout:180000});await page.screenshot({path:ev+'/downloaded.jpg',type:'jpeg',quality:80});await id('app-status-close').click();await id('prediction').fill('Public release offline verification');await id('work-status').filter({hasText:'Learner work saved'}).waitFor();
 await context.setOffline(true);await page.reload();await editor.waitFor();assert.equal(await id('prediction').inputValue(),'Public release offline verification');await walk('offline');assert.equal(rows.length,74);assert.deepEqual(errors,[]);console.log('Live HTTPS origin',browser.version(),release,'37 online & 37 offline routes passed, conceptual gates; saved prediction survived actual offline reload; errors',errors.length);
}catch(e){console.error(e);await page.screenshot({path:ev+'/failure.jpg',type:'jpeg',quality:80}).catch(()=>{});throw e;}finally{await browser.close();}
