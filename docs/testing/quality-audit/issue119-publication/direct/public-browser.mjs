import {chromium} from '/workspace/cuda-python-lab/node_modules/playwright-core/index.mjs';
import {readFile,writeFile,appendFile,mkdir} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import {out,prepared,root,id,expectedCommit,all,expected,changed,modelGeometry,independentGateAndSaved,goLesson,waitRelease,editor,saved,editedSource,replaceSource,exportBook,assertEditedFirstBook,sha} from './common.mjs';
const events=[],errors=[],badRequests=[];
await mkdir(out+'screens',{recursive:true});
const log=async(type,data={})=>{const row={time:new Date().toISOString(),type,...data};events.push(row);console.log(JSON.stringify(row));await appendFile(out+'public-events.jsonl',JSON.stringify(row)+'\n');};
const capture=(page,name,fullPage=false)=>page.screenshot({path:out+'screens/'+name+'.jpg',type:'jpeg',quality:78,fullPage});
function monitor(page){
 page.on('pageerror',error=>errors.push([page.url(),error.message]));
 page.on('request',request=>{if(!request.url().startsWith(root)&&!request.url().startsWith('blob:')&&!request.url().startsWith('data:'))badRequests.push([request.method(),request.url()]);});
}
const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});
try{
 await log('browser',{version:browser.version(),id,expectedCommit,candidateMatchingAssets:prepared.candidateMatchingAssets});
 // One representative supported/calculated pair per width/theme, not another
 // 64-image exhaustive matrix (already checked against exact application
 // bytes in the independent candidate gate). All eight changed lesson DOMs
 // are checked explicitly below at 390; all four widths and both themes
 // receive actual public screenshots.
 const samples={
  '320-light':['mastery-instruction-dependencies','mastery-atomic-ordering'],
  '320-dark':['mastery-quantisation','mastery-inference-accounting'],
  '390-light':['mastery-moe-execution','mastery-inference-capstone'],
  '390-dark':['mastery-graph-replay','mastery-buffer-lifetimes'],
  '820-light':['mastery-graph-replay','mastery-buffer-lifetimes'],
  '820-dark':['mastery-moe-execution','mastery-inference-capstone'],
  '1440-light':['mastery-quantisation','mastery-inference-accounting'],
  '1440-dark':['mastery-instruction-dependencies','mastery-atomic-ordering']
 };
 // All actual page routes are tested using one bounded Chromium process;
 // fresh contexts for sample layouts, then one for direct run/offline.
 for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
  const context=await browser.newContext({viewport:{width,height:900},hasTouch:true,colorScheme:theme,reducedMotion:'reduce'});
  try{
   const page=await context.newPage();monitor(page);
   for(const slug of samples[width+'-'+theme]){
    await goLesson(page,slug);
    const data=await modelGeometry(page,slug,width,theme);
    await page.evaluate(()=>scrollTo(0,0));await page.screenshot({path:out+'screens/'+slug+'-'+width+'-'+theme+'.jpg',type:'jpeg',quality:74,fullPage:true});
    await log('public-model-sample',data);
   }
  }finally{await context.close();}
 }
 const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true,colorScheme:'light',reducedMotion:'reduce'});
 try{
  await context.route('**/*',route=>{const request=route.request();if(request.method()!=='GET'||!request.url().startsWith(root)){badRequests.push([request.method(),request.url()]);return route.abort();}return route.continue();});
  const page=await context.newPage();monitor(page);
  await page.goto(root+'#course');await waitRelease(page);await page.locator('#course-start-action').waitFor();
  assert.equal(await page.locator('#course-start-action').innerText(),'Start learning');assert.equal(await page.locator('#course-start-action').getAttribute('href'),'#lesson/first-value');
  assert.deepEqual(await page.locator('.course-part h2 .section-count').allTextContents(),['24 lessons','8 lessons','13 lessons','4 lessons','4 lessons']);
  assert.deepEqual(await page.locator('.course-module a[data-progress-lesson]').evaluateAll(a=>a.map(x=>x.dataset.progressLesson)),expected);
  for(const slug of expected){await goLesson(page,slug);await log('online-route',{slug,title:all[slug].title,release:id});}
  for(const slug of changed){
   await goLesson(page,slug);
   const data=await modelGeometry(page,slug,390,'light'),result=await independentGateAndSaved(page,data);
   if(slug==='mastery-inference-accounting'||slug==='mastery-quantisation'){
    await page.locator('#architecture-model #advanced-answer-scope,#architecture-model #inference-answer-scope').evaluate(e=>e.scrollIntoView({block:'center'}));
    await capture(page,slug+'-answer-scope');
   }
   await log('public-model-gate',{...data,...result});
  }
  await goLesson(page,'first-value');
  // Confirm actual executable JS/Python path: fresh runtime, genuine 42.
  await page.getByRole('button',{name:'Run',exact:true}).click();
  await page.locator('#code-runner-intro-dialog').waitFor({state:'visible'});await page.locator('[data-intro-back]').click();
  await page.locator('#run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:120000});
  assert.equal(await page.locator('#run-output').textContent(),'out = [42.0]');
  await page.waitForFunction(()=>document.querySelector('#code-runner-open .lab-header-badge')?.dataset.badge==='ready');
  await capture(page,'starter-real-console');await log('starter-run',{output:'out = [42.0]',status:await page.locator('#run-status').textContent()});
  // Download exact release, save learner data, cold offline reload and actual
  // edited recognized source (host 5, store 73, original-array print).
  await page.locator('#app-status-open').click();await page.locator('#download-update').filter({hasText:'Save offline copy'}).click();
  await page.locator('#version-status').filter({hasText:'Downloaded and ready to use offline'}).waitFor({timeout:180000});
  await page.locator('#app-status-close').click();await page.waitForFunction(()=>document.querySelector('#app-status-open .lab-header-badge')?.dataset.badge==='saved');
  await page.locator('#prediction').fill('Published first-value prediction before offline edit');await saved(page);
  await page.locator('#complete').check();await page.locator('#completion-note').filter({hasText:'Progress saved in this browser.'}).waitFor();
  await context.setOffline(true);await page.reload();await waitRelease(page);await editor(page).waitFor();
  assert.equal(await page.locator('#prediction').inputValue(),'Published first-value prediction before offline edit');assert.ok(await page.locator('#complete').isChecked());
  await replaceSource(page,editedSource);
  await page.getByRole('button',{name:'Run',exact:true}).click();
  await page.locator('#run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:120000});
  await page.locator('#run-output').filter({hasText:'out = [73.0]'}).waitFor({timeout:120000});
  const output=await page.locator('#run-output').textContent();assert.equal(output,'out = [73.0]\n[5.0]');
  const file=await exportBook(page);assertEditedFirstBook(file.book);await writeFile(out+'public-edited-notebook.ipynb',file.bytes);await writeFile(out+'public-edited-first-value.py',editedSource);
  await capture(page,'offline-edited-real-console');await log('offline-edited-run-export',{output,notebookSha256:file.sha256,sourceSha256:sha(editedSource),exportedPrediction:file.book.cells[0].source,starterReference:file.book.cells[3].source});
  for(const slug of expected){
   await goLesson(page,slug);await page.reload();await waitRelease(page);await page.getByRole('heading',{name:all[slug].title,exact:true}).waitFor();
   if(all[slug].conceptual)await page.locator('#architecture-model').waitFor();else await editor(page).waitFor();
   await log('offline-route',{slug,title:all[slug].title,release:id});
  }
  await page.goto(root+'#course');await waitRelease(page);await page.locator('#course-start-action').waitFor();
  assert.equal(await page.locator('#course-start-action').innerText(),'Continue learning');assert.equal(await page.locator('#course-start-action').getAttribute('href'),'#lesson/vector-add');
  await log('offline-resume',{href:'#lesson/vector-add'});
 }finally{await context.close();}
 assert.deepEqual(errors,[]);assert.deepEqual(badRequests,[]);
 assert.deepEqual(events.filter(e=>e.type==='online-route').map(e=>e.slug),expected);assert.deepEqual(events.filter(e=>e.type==='offline-route').map(e=>e.slug),expected);
 assert.equal(events.filter(e=>e.type==='public-model-sample').length,16);assert.deepEqual(events.filter(e=>e.type==='public-model-gate').map(e=>e.slug),changed);
 await log('PASS',{onlineRoutes:53,offlineRoutes:53,modelSamples:16,modelIndependentSavedGates:8,errors,badRequests});
 await writeFile(out+'public-results.json',JSON.stringify({id,expectedCommit,events,errors,badRequests},null,2));
}finally{await browser.close();}
