// Optional publication-specific verification, not a replacement for the regular
// deterministic lifecycle and offline tests. Supply a complete verified prior
// published release directory and build the new course before running.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {masteryModule,masteryLessons,architectureModule,architectureLessons,performanceModule,performanceLessons,aiModule,aiLessons,advancedModule,advancedLessons,inferenceModule,inferenceLessons,jetsonModule,jetsonLessons,distributedModule,distributedLessons} from './replay/current/mastery-catalog.mjs';
import {lessons as coreLessons} from './replay/current/course.mjs';
import {serveBuild,launchChromium} from '/workspace/cuda-python-lab/tests/browser-support.mjs';

test('Actual retained 53-route prior release upgrades to exact combined published navigation and header without deleting learner work',{timeout:180000},async t=>{
 assert.ok(process.env.CUDA172_PUBLISHED_DIST,'provide verified prior published dist');
 const old=pathToFileURL(resolve(process.env.CUDA172_PUBLISHED_DIST)+'/'),next=new URL('./replay/current/',import.meta.url);
 const original=JSON.parse(await readFile(new URL('release.json',old),'utf8')),updated=JSON.parse(await readFile(new URL('release.json',next),'utf8'));
 assert.notEqual(original.id,updated.id);assert.equal(original.commit,'9c3c566d47cd187d25f0a7cc9936da4d8661ffc0');assert.equal(updated.commit,'fadf317157dd091f7e27c2c2304c0cc028387d8d');
 const prior=await import(new URL('mastery-catalog.mjs',old));const candidate=await import(new URL('mastery-catalog.mjs',next));
 for(const name of Object.keys(prior).filter(k=>k.endsWith("Lessons")))assert.deepEqual(candidate[name],prior[name],name);
 assert.deepEqual((await import(new URL("course.mjs",old))).lessons,(await import(new URL("course.mjs",next))).lessons);
 for(const file of ['starters.json'])assert.deepEqual(await readFile(new URL(file,old)),await readFile(new URL(file,next)),file);
 let directory=old;
 const base=await serveBuild(t,{prefix:'/cuda-python-lab/',directory:()=>directory}),browser=await launchChromium(t);
 const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true});
 await context.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
 const page=await context.newPage(),id=n=>page.locator('#'+n),editor=page.getByRole('textbox',{name:'Python program source'});
 const evidence=process.env.CUDA172_EVIDENCE;
 const capture=async name=>{if(evidence){await mkdir(evidence,{recursive:true});await page.screenshot({path:join(evidence,name+'.jpg'),type:'jpeg',quality:75});}};
 const saved=()=>id('work-status').filter({hasText:'Learner work saved'}).waitFor();
 await page.goto(base+'?download=1#lesson/first-value');await editor.waitFor();
 await id('app-status-dialog').waitFor({state:'visible'});await id('app-status-close').click();
 await id('app-status-open').click();await id('download-update').filter({hasText:'Save offline copy'}).click();
 await id('version-status').filter({hasText:'Downloaded and ready to use offline'}).waitFor({timeout:90000});await id('app-status-close').click();
 const oldRelease=await page.locator('meta[name="gpu-release"]').getAttribute('content');assert.equal(oldRelease,original.id);
 await id('prediction').fill('Prediction saved on prior published release');await saved();
 await page.goto(base+'#lesson/mastery-block-choice');await page.getByRole('heading',{name:masteryLessons['mastery-block-choice'].title,exact:true}).waitFor();
 await id('case').selectOption({label:'Independent · 129 values, choose width'});await saved();
 const oldDraft=masteryLessons['mastery-block-choice'].cases.find(f=>f.id==='held-out-129').program.replace('WIDTH = 64','WIDTH = 32');
 await editor.press('Control+a');await page.keyboard.insertText(oldDraft);await id('prediction').fill('Mastery draft before updating');await saved();
 const [beforeExport]=await Promise.all([page.waitForEvent('download'),id('download-notebook').click()]);
 const actualPriorBytes=await readFile(await beforeExport.path());const priorNotebook=JSON.parse(actualPriorBytes.toString('utf8'));assert.equal(priorNotebook.cells.at(-1).source,oldDraft);
 if(evidence){await mkdir(evidence,{recursive:true});await writeFile(join(evidence,'prior-notebook.ipynb'),actualPriorBytes);}
 const noteSlug='jetson-memory';
 await page.goto(base+'#lesson/'+noteSlug);await id('architecture-model').waitFor();
 const choices=id('architecture-model').getByRole('group',{name:'Model case'}).getByRole('button');
 await choices.last().tap();await id('prediction').fill('Prior Jetson explanation');await saved();
 await id('complete').check();await id('completion-note').filter({hasText:'Progress saved in this browser.'}).waitFor();
 await page.goto(base+'#lesson/mastery-block-choice');await editor.waitFor();
 await page.locator('#course-nav > summary').tap();await id('course-contents').waitFor({state:'visible'});
 const oldLinks=await id('lesson-nav').locator('a[href^="#lesson/mastery-"]').count();assert.equal(oldLinks,28);assert.equal(await id('lesson-nav .lesson-link').count(),53);
 await capture('upgrade-old-contents');await page.locator('#course-nav > summary').tap();
 await context.setOffline(true);await page.reload();await editor.waitFor();
 assert.equal(await id('prediction').inputValue(),'Mastery draft before updating');
 assert.equal(await page.locator('meta[name="gpu-release"]').getAttribute('content'),original.id);
 await context.setOffline(false);directory=next;
 await id('app-status-open').click();await id('app-status-details').locator('summary').click();await id('check-update').click();
 await id('version-status').filter({hasText:'Update available'}).waitFor();assert.match(await id('version-detail').innerText(),/saved work is kept/);
 await capture('upgrade-available');
 await id('download-update').filter({hasText:'Update offline copy'}).click();
 await id('restart-update').waitFor({state:'visible',timeout:90000});
 assert.equal(await page.locator('meta[name="gpu-release"]').getAttribute('content'),original.id);
 await capture('upgrade-ready');
 await id('restart-update').click();
 await page.waitForFunction(id=>document.querySelector('meta[name="gpu-release"]')?.content===id,updated.id);await editor.waitFor();
 assert.equal(await id('prediction').inputValue(),'Mastery draft before updating');
 assert.equal(await id('case').locator('option:checked').innerText(),'Independent · 129 values, choose width');
 let [file]=await Promise.all([page.waitForEvent('download'),id('download-notebook').click()]);
 const actualUpdatedBytes=await readFile(await file.path());assert.deepEqual(actualUpdatedBytes,actualPriorBytes,'exact exported notebook bytes');const updatedNotebook=JSON.parse(actualUpdatedBytes.toString('utf8'));assert.equal(updatedNotebook.cells.at(-1).source,oldDraft);
 if(evidence)await writeFile(join(evidence,'updated-notebook.ipynb'),actualUpdatedBytes);
 await page.goto(base+'#lesson/'+noteSlug);await id('architecture-model').waitFor();assert.equal(await id('prediction').inputValue(),'Prior Jetson explanation');
 assert.equal(await id('architecture-model').getByRole('group',{name:'Model case'}).getByRole('button').last().getAttribute('aria-pressed'),'true');assert.ok(await id('complete').isChecked());
 await capture('upgrade-jetson-preserved');
 await page.goto(base+'#lesson/first-value');await page.getByRole('heading',{name:'Write your first GPU value',exact:true}).waitFor();await editor.waitFor();
 assert.equal(await id('prediction').inputValue(),'Prediction saved on prior published release');
 await context.setOffline(true);await page.reload();await editor.waitFor();
 const navigated=[];
 try{
   for(const slug of [...masteryModule.lessons,...architectureModule.lessons,...performanceModule.lessons,...aiModule.lessons,...advancedModule.lessons,...inferenceModule.lessons,...jetsonModule.lessons,...distributedModule.lessons]){
     await page.goto(base+'#lesson/first-value');await page.getByRole('heading',{name:'Write your first GPU value',exact:true}).waitFor();await editor.waitFor();
     await page.locator('#course-nav > summary').tap();await id('part-programming-contents-jump').waitFor({state:'visible'});
     const group=distributedLessons[slug]?'distributed':jetsonLessons[slug]?'jetson':inferenceLessons[slug]?'inference':advancedLessons[slug]?'advanced':aiLessons[slug]?'ai':performanceLessons[slug]?'performance':architectureLessons[slug]?'architecture':'mastery';const part=({mastery:'programming',architecture:'architecture-performance',performance:'architecture-performance',ai:'advanced-ai',advanced:'advanced-ai',inference:'advanced-ai',jetson:'embedded',distributed:'distributed'})[group];await id('part-'+part+'-contents-jump').tap();await page.waitForFunction(part=>document.activeElement?.id==='contents-part-'+part+'-title',part);
     assert.equal(await id('contents-mastery').locator('.lesson-link').count(),7);
     if(!navigated.length)await capture('upgrade-applied-mastery-contents');
     assert.equal(await id('contents-architecture').locator('.lesson-link').count(),3);
     assert.equal(await id('contents-performance').locator('.lesson-link').count(),5);
     assert.equal(await id('contents-ai').locator('.lesson-link').count(),5);assert.equal(await id('contents-advanced').locator('.lesson-link').count(),4);assert.equal(await id('contents-inference').locator('.lesson-link').count(),4);assert.equal(await id('contents-jetson').locator('.lesson-link').count(),4);assert.equal(await id('lesson-nav .lesson-link').count(),53);assert.equal(await id('contents-distributed').locator('.lesson-link').count(),4);
     await id('contents-'+group).locator('a[href="#lesson/'+slug+'"]').tap();
     await page.getByRole('heading',{name:(masteryLessons[slug]||architectureLessons[slug]||performanceLessons[slug]||aiLessons[slug]||advancedLessons[slug]||inferenceLessons[slug]||jetsonLessons[slug]||distributedLessons[slug]).title,exact:true}).waitFor();if(performanceLessons[slug]?.conceptual||aiLessons[slug]?.conceptual||advancedLessons[slug]?.conceptual||inferenceLessons[slug]?.conceptual||jetsonLessons[slug]?.conceptual||distributedLessons[slug]?.conceptual)await id('architecture-model').waitFor();else await editor.waitFor();
     assert.equal(await page.locator('meta[name="gpu-release"]').getAttribute('content'),updated.id);
     navigated.push(slug);t.diagnostic('Verified offline '+slug);
   }
   for(const [slug,lesson] of Object.entries(coreLessons)){
     await page.goto(base+'#lesson/'+slug);
     await page.getByRole('heading',{name:lesson.title,exact:true}).waitFor();await editor.waitFor();
     assert.equal(await page.locator('meta[name="gpu-release"]').getAttribute('content'),updated.id);
     navigated.push(slug);t.diagnostic('Verified offline '+slug);
   }
   assert.equal(new Set(navigated).size,53);
 }finally{await context.setOffline(false);}
 if(evidence)await writeFile(join(evidence,'published-to-candidate-upgrade.json'),JSON.stringify({original:{id:original.id,commit:original.commit},updated:{id:updated.id,commit:updated.commit},oldLinks,navigated,oldDraft,masteryPrediction:'Mastery draft before updating',corePrediction:'Prediction saved on prior published release',oldOfflineBefore:true,updatedOfflineAfter:true,notebookExact:true,jetsonNotePreserved:true,jetsonCasePreserved:true,completionPreserved:true},null,2));
});
