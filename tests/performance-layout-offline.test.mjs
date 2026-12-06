import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {performanceLessons,performanceModule,masteryModule,architectureModule} from '../dist/mastery-catalog.mjs';
import {serveBuild,launchChromium} from './browser-support.mjs';
import {measureCompactFlow,freshRun} from './compact-experiment-support.mjs';
import {evaluateMastery} from '../src/mastery.mjs';
const evidence=process.env.CUDA148_EVIDENCE;
const save=async(name,data)=>{if(evidence){await mkdir(evidence,{recursive:true});await writeFile(join(evidence,name),JSON.stringify(data,null,2));}};
const shot=async(page,name,el)=>{if(evidence){if(el)await page.locator(el).evaluate(e=>e.scrollIntoView({block:'start'}));await page.screenshot({path:join(evidence,name+'.jpg'),type:'jpeg',quality:75});}};
const ready=(page,slug)=>slug==='mastery-benchmark'?page.locator('#architecture-model').waitFor():page.getByRole('textbox',{name:'Python program source'}).waitFor();
async function choose(page,base,slug){
 await page.goto(base+'#lesson/first-value');await ready(page);
 const id=n=>page.locator('#'+n);
 await page.locator('#course-nav > summary').tap();await id('part-architecture-performance-contents-jump').waitFor({state:'visible'});
 await id('part-architecture-performance-contents-jump').focus();await page.keyboard.press('Enter');
 await page.waitForFunction(()=>document.activeElement?.id==='contents-part-architecture-performance-title');
 assert.equal(await id('contents-performance').locator('.lesson-link').count(),5);
 assert.equal(await id('contents-architecture').locator('.lesson-link').count(),3);
 assert.equal(await id('contents-mastery').locator('.lesson-link').count(),7);
 await id('contents-performance').locator('a[href="#lesson/'+slug+'"]').tap();await ready(page,slug);
 await page.getByRole('heading',{name:performanceLessons[slug].title,exact:true}).waitFor();
}
// The canonical responsive lesson journey is covered in practice-review.test.mjs.

test('Downloaded release opens all new chapters from Contents and runs exact offline programs', {timeout:120000},async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t),context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true});
 await context.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));const page=await context.newPage(),id=n=>page.locator('#'+n);
 await page.goto(base+'?download=1#lesson/first-value');await ready(page);await id('app-status-dialog').waitFor({state:'visible'});await id('app-status-close').click();
 await id('app-status-open').click();await id('download-update').filter({hasText:'Save offline copy'}).click();await id('version-status').filter({hasText:'Downloaded and ready to use offline'}).waitFor({timeout:90000});await id('app-status-close').click();
 await id('prediction').fill('Core work before performance');await id('work-status').filter({hasText:'Learner work saved'}).waitFor();
 const release=await page.locator('meta[name="gpu-release"]').getAttribute('content'),rows=[];
 await context.setOffline(true);
 try{
   await page.reload();await ready(page);assert.equal(await id('prediction').inputValue(),'Core work before performance');
   for(const slug of performanceModule.lessons){
     await choose(page,base,slug);await page.reload();await ready(page,slug);assert.equal(await page.locator('meta[name="gpu-release"]').getAttribute('content'),release);
     if(performanceLessons[slug].conceptual){
       assert.equal(await id('run').count(),0);
       const model=id('architecture-model'),choices=model.getByRole('group',{name:'Model case'});
       await choices.getByRole('button',{name:'Held out',exact:true}).tap();await model.getByRole('button',{name:'Compare calculation',exact:true}).tap();
       assert.match(await model.locator('[data-model-summary]').innerText(),/1\.125/);
       const [native]=await Promise.all([page.waitForEvent('download'),page.getByRole('link',{name:'Download native-measure.py'}).click()]);
       assert.deepEqual(await readFile(await native.path()),await readFile(new URL('../docs/curriculum-expansion/performance-batch-5/native-measure.py',import.meta.url)));
       rows.push({slug,release,conceptual:true,heldOutRatio:1.125,nativeScriptExact:true});continue;
     }
     const f=performanceLessons[slug].cases[0],r=await freshRun(page,slug,0,f,f.program);assert.deepEqual(evaluateMastery(slug,f,f.program,r.result).fields,f.oracle);
     const [file]=await Promise.all([page.waitForEvent('download'),id('download-notebook').click()]);assert.equal(JSON.parse(await readFile(await file.path(),'utf8')).cells.at(-1).source,f.program);
     rows.push({slug,release,...r});
   }
 }finally{await context.setOffline(false);}
 await save('offline-runs.json',rows);
});
