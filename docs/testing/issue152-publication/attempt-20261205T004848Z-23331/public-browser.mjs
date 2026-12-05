import {chromium} from '/workspace/cuda-python-lab/node_modules/playwright-core/index.mjs';
import {writeFile,appendFile,mkdir} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import {out,prepared,root,id,expectedCommit,all,expected,changed,publicModelGeometry,modelGate,goLesson,waitRelease,editor,saved,committedWork,replaceSource,distinctAI,exactRun,verifyNumericalRun,exportExactRun} from './common.mjs';
const events=[],errors=[],badRequests=[],runs=[],ids=new Set();
await mkdir(out+'screens',{recursive:true});await mkdir(out+'runs',{recursive:true});
const log=async(type,data={})=>{const row={time:new Date().toISOString(),type,...data};events.push(row);console.log(JSON.stringify(row));await appendFile(out+'public-events.jsonl',JSON.stringify(row)+'\n');};
const capture=(page,name)=>page.screenshot({path:out+'screens/'+name+'.jpg',type:'jpeg',quality:78});
function monitor(page){
 page.on('pageerror',error=>errors.push([page.url(),error.message]));
 page.on('request',request=>{if(!request.url().startsWith(root)&&!request.url().startsWith('blob:')&&!request.url().startsWith('data:'))badRequests.push([request.method(),request.url()]);});
}
const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});
try{
 await log('browser',{version:browser.version(),id,expectedCommit,candidateMatchingAssets:prepared.candidateMatchingAssets,priorRuntimeUnchanged:prepared.priorRuntimeUnchanged});
 // Actual screenshot samples at four widths × both themes, both restored
 // routes; full 56-image candidate matrix has already been independently
 // examined; exact executable/lesson/runtime byte equality is checked first.
 for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
  const context=await browser.newContext({viewport:{width,height:900},hasTouch:true,colorScheme:theme,reducedMotion:'reduce'});
  try{
   const page=await context.newPage();monitor(page);
   for(const slug of changed){
    await goLesson(page,slug);
    const data=await publicModelGeometry(page,slug,width,theme);
    // Alternate the visible focus: a calculated model and actual workbench
    // screenshot per viewport/theme pairing; the exact local matrix contains
    // all model/task/challenge states independently accepted.
    const modelFocus=(slug==='mastery-attention')===(theme==='light');
    const selector=modelFocus?'#architecture-model':'#guided-title';
    await page.locator(selector).scrollIntoViewIfNeeded();
    await capture(page,slug+'-'+width+'-'+theme+'-'+(modelFocus?'model':'workbench'));
    await log('public-layout-sample',{...data,focus:modelFocus?'model':'workbench'});
   }
  }finally{await context.close();}
 }
 const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true,colorScheme:'light',reducedMotion:'reduce'});
 try{
  await context.route('**/*',route=>{const request=route.request();if(request.method()!=='GET'||!request.url().startsWith(root)){badRequests.push([request.method(),request.url()]);return route.abort();}return route.continue();});
  // Introduction interaction and badge semantics were verified #172/#119 and
  // code unchanged. Set the already-read preference as integrated tests do,
  // and run only actual workbench controls (not a test-only executor).
  await context.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  const page=await context.newPage();monitor(page);
  await page.goto(root+'#course');await waitRelease(page);await page.locator('#course-start-action').waitFor();
  assert.equal(await page.locator('#course-start-action').innerText(),'Start learning');assert.equal(await page.locator('#course-start-action').getAttribute('href'),'#lesson/first-value');
  assert.deepEqual(await page.locator('.course-part h2 .section-count').allTextContents(),['24 lessons','8 lessons','13 lessons','4 lessons','4 lessons']);
  assert.deepEqual(await page.locator('.course-module a[data-progress-lesson]').evaluateAll(a=>a.map(x=>x.dataset.progressLesson)),expected);
  for(const slug of expected){await goLesson(page,slug);await log('online-route',{slug,title:all[slug].title,release:id});}
  const note=slug=>'Public saved prediction '+slug+' worked';
  const run=async(slug,f,source,label,negative=false)=>{
    const index=all[slug].cases.findIndex(c=>c.id===f.id);
    assert.equal(await page.locator('#case').inputValue(),String(index));
    const rec=await exactRun(page,slug,index,f,source);assert.ok(!ids.has(rec.result.runId));ids.add(rec.result.runId);
    const numeric=verifyNumericalRun(slug,f,source,rec,negative);
    await page.locator('#mastery-verdict').filter({hasText:numeric.assessment.message}).waitFor();
    assert.equal(await page.locator('#mastery-verdict').innerText(),numeric.assessment.message);
    assert.equal(await page.locator('#mastery-result-rows tr').count(),numeric.shape[0]*numeric.shape[1]);
    const exported=await exportExactRun(page,slug,f,source);
    assert.equal(exported.sourceSha256,numeric.sourceSha256);
    const stem=slug+'--'+f.id+'--'+label;
    await writeFile(out+'runs/'+stem+'.py',exported.source);
    await writeFile(out+'runs/'+stem+'.ipynb',exported.notebook);
    await writeFile(out+'runs/'+stem+'.ptx',rec.result.ptx);
    await page.locator('#mastery-feedback').scrollIntoViewIfNeeded();await capture(page,stem+'-feedback');
    const row={slug,caseId:f.id,label,release:id,...rec,...numeric,exportedSourceSha256:exported.sourceSha256,exportedNotebookSha256:exported.notebookSha256};
    runs.push(row);await writeFile(out+'runs.json',JSON.stringify(runs,null,2));
    await log('actual-run',{slug,caseId:f.id,label,runId:rec.result.runId,actual:numeric.actual,shape:numeric.shape,dtype:numeric.dtype,correctReferenceMatch:numeric.correctReferenceMatch,expectedBranchMatch:numeric.expectedBranchMatch,sourceSha256:numeric.sourceSha256,ptxSha256:numeric.ptxSha256,notebookSha256:exported.notebookSha256,launch:numeric.launch,verdict:numeric.assessment.message,maxAbsError:numeric.maxAbsError});
    return row;
  };
  for(const slug of changed){
   await goLesson(page,slug);const cases=all[slug].cases,worked=cases[0],negative=cases.find(c=>c.counterexample),held=cases.at(-1);
   const model=await modelGate(page,slug);
   await log('public-model-gate',model);
   await page.locator('#case').selectOption({label:worked.label});
   await page.locator('#prediction').fill(note(slug));const savedWork=await committedWork(page,slug,worked.id);assert.equal(savedWork.caseIndex??0,0);assert.equal(savedWork.note,note(slug));
   await run(slug,worked,worked.program,'online-worked');
   // Admission must refuse the archived unsafe integer divisor form rather
   // than silently returning invalid output or qualifying a generic cast.
   const unsafe=worked.program.replace('np.float32(SCALE_DIVISOR)','SCALE_DIVISOR');assert.notEqual(unsafe,worked.program);
   await replaceSource(page,unsafe);await page.locator('#run').tap();
   await page.locator('#run-status').filter({hasText:'Program not run'}).waitFor();
   assert.ok(await page.locator('#mastery-result-table').isHidden());
   await log('legacy-divisor-refused',{slug,caseId:worked.id,runStatus:await page.locator('#run-status').innerText()});
   await page.locator('#editor-tools').evaluate(e=>e.open=true);await page.locator('#restore').click();await saved(page);
   await page.locator('#case').selectOption({label:negative.label});await saved(page);
   assert.ok(negative.guided);await replaceSource(page,negative.guided);await run(slug,negative,negative.guided,'intentional-negative',true);
   await page.locator('#case').selectOption({label:held.label});await saved(page);
   assert.ok(await page.locator('#architecture-model').isHidden());assert.ok(await page.locator('#mastery-recipe-body').isHidden());
   // All real blank/wrong/correct held-out variants passed at identical
   // local application bytes; publication rechecks the independent correct
   // held-out body with exact source/CPU reference/launch/PTX/export.
   const source=distinctAI(held);await replaceSource(page,source);await run(slug,held,source,'online-independent');
   await page.locator('#case').selectOption({label:worked.label});const final=await committedWork(page,slug,worked.id);
   assert.equal(final.caseIndex??0,0);assert.equal(final.note,note(slug));
   const modelRoot=page.locator('#architecture-model');
   await modelRoot.getByRole('button',{name:'Model challenge',exact:true}).tap();
   await modelRoot.getByRole('textbox',{name:new RegExp(slug.endsWith('attention')?'Predicted final output':'KV head, logical bytes')}).fill('unsaved transient model answer');
   await page.reload();await waitRelease(page);await editor(page).waitFor();
   assert.equal(await page.locator('#case').inputValue(),'0');assert.equal(await page.locator('#prediction').inputValue(),note(slug));
   await modelRoot.getByRole('button',{name:'Model challenge',exact:true}).tap();
   assert.equal(await modelRoot.getByRole('textbox',{name:new RegExp(slug.endsWith('attention')?'Predicted final output':'KV head, logical bytes')}).inputValue(),'');
   const restored=await committedWork(page,slug,worked.id);assert.deepEqual(restored,final);
   await log('separate-note-persistence',{slug,caseId:worked.id,beforeReload:final,afterReload:restored,modelAnswerTransient:true});
  }
  // Download exact current release, then hard-reload every route offline,
  // and actually execute both new workbench lessons with network disabled.
  await goLesson(page,'first-value');await page.locator('#complete').check();await page.locator('#completion-note').filter({hasText:'Progress saved in this browser.'}).waitFor();
  await page.locator('#app-status-open').click();await page.locator('#download-update').filter({hasText:'Save offline copy'}).click();
  await page.locator('#version-status').filter({hasText:'Downloaded and ready to use offline'}).waitFor({timeout:180000});
  await page.locator('#app-status-close').click();await page.locator('#app-status-dialog').waitFor({state:'hidden'});await page.waitForFunction(()=>document.querySelector('#app-status-open .lab-header-badge')?.dataset.badge==='saved');
  await context.setOffline(true);
  for(const slug of expected){
   await goLesson(page,slug);await page.reload();await waitRelease(page);await page.getByRole('heading',{name:all[slug].title,exact:true}).waitFor();
   if(all[slug].conceptual)await page.locator('#architecture-model').waitFor();else await editor(page).waitFor();
   await log('offline-route',{slug,title:all[slug].title,release:id});
  }
  for(const slug of changed){
   await goLesson(page,slug);const f=all[slug].cases[0];assert.equal(await page.locator('#case').inputValue(),'0');
   assert.equal(await page.locator('#prediction').inputValue(),note(slug));
   await run(slug,f,f.program,'offline-worked');
  }
  await page.goto(root+'#course');await waitRelease(page);await page.locator('#course-start-action').waitFor();
  assert.equal(await page.locator('#course-start-action').innerText(),'Continue learning');assert.equal(await page.locator('#course-start-action').getAttribute('href'),'#lesson/vector-add');
  await log('offline-resume',{href:'#lesson/vector-add'});
 }finally{await context.close();}
 assert.deepEqual(errors,[]);assert.deepEqual(badRequests,[]);
 assert.deepEqual(events.filter(e=>e.type==='online-route').map(e=>e.slug),expected);assert.deepEqual(events.filter(e=>e.type==='offline-route').map(e=>e.slug),expected);
 assert.equal(events.filter(e=>e.type==='public-layout-sample').length,16);assert.deepEqual(events.filter(e=>e.type==='public-model-gate').map(e=>e.slug),changed);
 assert.equal(runs.length,8);assert.equal(ids.size,8);
 await log('PASS',{onlineRoutes:53,offlineRoutes:53,layoutSamples:16,modelIndependentGates:2,realRuns:8,correct:6,intentionalNegative:2,errors,badRequests});
 await writeFile(out+'public-results.json',JSON.stringify({id,expectedCommit,events,errors,badRequests},null,2));
}finally{await browser.close();}
