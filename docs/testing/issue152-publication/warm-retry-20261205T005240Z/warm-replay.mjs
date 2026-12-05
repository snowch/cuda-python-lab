import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFile,mkdir} from 'node:fs/promises';
import {join} from 'node:path';
import {serveBuild,launchChromium} from '/workspace/cuda-python-lab/tests/browser-support.mjs';
import {out,prepared,id,expectedCommit,priorId,priorCommit,all,expected,goLesson,waitRelease,editor,saved,committedWork,editedSource,replaceSource,exportBook,assertEditedFirstBook,sha} from './common.mjs';

test('actual retained #119 release upgrades to exact published #152; all routes and unaffected learner state preserved',{timeout:240000},async t=>{
 const original=new URL('./replay/prior/',import.meta.url),updated=new URL('./replay/current/',import.meta.url);
 let directory=original;
 const base=await serveBuild(t,{prefix:'/cuda-python-lab/',directory:()=>directory}),browser=await launchChromium(t);
 const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true,colorScheme:'light',reducedMotion:'reduce'});
 await context.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
 const page=await context.newPage(),loc=n=>page.locator('#'+n),errors=[],badRequests=[];
 page.on('pageerror',e=>errors.push([page.url(),e.message]));page.on('request',r=>{if(!r.url().startsWith(base)&&!r.url().startsWith('blob:')&&!r.url().startsWith('data:'))badRequests.push([r.method(),r.url()]);});
 // The retained application's asynchronous dialog 'close' handler restores
 // focus to the status trigger. Hidden alone can precede that handler.
 // Observe its actual event completion before proceeding with the next user action.
 const closeStatus=async()=>{
   await page.evaluate(()=>{window.__publicationCloseDone=false;document.querySelector('#app-status-dialog').addEventListener('close',()=>{window.__publicationCloseDone=true;},{once:true});});
   await loc('app-status-close').click();
   await loc('app-status-dialog').waitFor({state:'hidden'});
   await page.waitForFunction(()=>window.__publicationCloseDone&&document.activeElement?.id==='app-status-open');
 };
 const evidence=out+'warm';await mkdir(evidence,{recursive:true});
 const capture=name=>page.screenshot({path:join(evidence,name+'.jpg'),type:'jpeg',quality:78});
 const noteSlug='mastery-inference-accounting';
 const firstNote='Prior first-value saved prediction';
 const modelNote='Prior saved inference model explanation';
 const masteryNote='Mastery draft before updating';
 const masterySlug='mastery-block-choice';
 const masteryLabel='Independent · 129 values, choose width';
 const oldDraft=all[masterySlug].cases.find(f=>f.id==='held-out-129').program.replace('WIDTH = 64','WIDTH = 32');
 try{
  await page.goto(base+'?download=1#lesson/first-value');await editor(page).waitFor();await waitRelease(page,priorId);
  await loc('app-status-dialog').waitFor({state:'visible'});await closeStatus();
  await loc('app-status-open').click();await loc('download-update').filter({hasText:'Save offline copy'}).click();
  await loc('version-status').filter({hasText:'Downloaded and ready to use offline'}).waitFor({timeout:90000});await closeStatus();
  // First-value source, revised #119 notebook, prediction and completion
  // must remain byte-identical through this #152 upgrade.
  await replaceSource(page,editedSource);await loc('prediction').fill(firstNote);await saved(page);
  const beforeFirst=await exportBook(page);assert.equal(beforeFirst.book.cells[4].source,'%%experiment first-value one exported\n'+editedSource);
  assertEditedFirstBook(beforeFirst.book);
  await writeFile(join(evidence,'first-before.ipynb'),beforeFirst.bytes);
  await loc('complete').check();await loc('completion-note').filter({hasText:'Progress saved in this browser.'}).waitFor();
  await goLesson(page,masterySlug,base,priorId);await loc('case').selectOption({label:masteryLabel});await saved(page);
  await replaceSource(page,oldDraft);await loc('prediction').fill(masteryNote);await saved(page);
  const beforeMastery=await exportBook(page);assert.equal(beforeMastery.book.cells.at(-1).source,oldDraft);await writeFile(join(evidence,'mastery-before.ipynb'),beforeMastery.bytes);
  // Unaffected conceptual route: preserve explicit saved note + selected
  // case, not transient input. Model-to-executable note case IDs on the
  // two changed routes are intentionally replaced under the owner clean
  // slate policy; do not manufacture a legacy migration claim.
  await goLesson(page,noteSlug,base,priorId);
  const choices=()=>loc('architecture-model').getByRole('group',{name:'Model case'}).getByRole('button');
  const modelInput=()=>loc('architecture-model').locator('input[type="text"]');
  const noteCase=await choices().last().innerText();const caseIndex=(await choices().count())-1,caseId=all[noteSlug].cases[caseIndex].id;await choices().last().tap();
  await loc('prediction').fill(modelNote);const modelSaved=await committedWork(page,noteSlug,caseId);assert.equal(modelSaved.caseIndex,caseIndex);assert.equal(modelSaved.note,modelNote);
  await loc('complete').check();await loc('completion-note').filter({hasText:'Progress saved in this browser.'}).waitFor();
  await modelInput().fill('A temporary unsubmitted model answer');
  await capture('prior-model-saved-display');
  await context.setOffline(true);await page.reload();await loc('architecture-model').waitFor();await waitRelease(page,priorId);
  assert.equal(await loc('prediction').inputValue(),modelNote);assert.equal(await choices().last().getAttribute('aria-pressed'),'true');assert.ok(await loc('complete').isChecked());assert.equal(await modelInput().inputValue(),'');
  await context.setOffline(false);directory=updated;
  await loc('app-status-open').click();await loc('app-status-details').locator('summary').click();await loc('check-update').click();
  await loc('version-status').filter({hasText:'Update available'}).waitFor();assert.match(await loc('version-detail').innerText(),/saved work is kept/);
  await capture('upgrade-available');
  await loc('download-update').filter({hasText:'Update offline copy'}).click();await loc('restart-update').waitFor({state:'visible',timeout:90000});
  assert.equal(await page.locator('meta[name="gpu-release"]').getAttribute('content'),priorId);await capture('upgrade-ready');
  await loc('restart-update').click();await waitRelease(page,id);await loc('architecture-model').waitFor();
  assert.equal(await loc('prediction').inputValue(),modelNote);assert.equal(await choices().last().innerText(),noteCase);assert.equal(await choices().last().getAttribute('aria-pressed'),'true');assert.ok(await loc('complete').isChecked());assert.equal(await modelInput().inputValue(),'');
  assert.match(await loc('inference-answer-scope').innerText(),/Model answers reset when you change model cases or reload/);await capture('updated-model-preserved');
  await goLesson(page,masterySlug,base,id);
  assert.equal(await loc('prediction').inputValue(),masteryNote);assert.equal(await loc('case').locator('option:checked').innerText(),masteryLabel);
  const afterMastery=await exportBook(page);assert.deepEqual(afterMastery.bytes,beforeMastery.bytes,'unaffected mastery notebook bytes');assert.equal(afterMastery.book.cells.at(-1).source,oldDraft);await writeFile(join(evidence,'mastery-after.ipynb'),afterMastery.bytes);
  await goLesson(page,'first-value',base,id);assert.equal(await loc('prediction').inputValue(),firstNote);assert.ok(await loc('complete').isChecked());
  const afterFirst=await exportBook(page);assertEditedFirstBook(afterFirst.book);
  assert.deepEqual(afterFirst.bytes,beforeFirst.bytes,'unaffected first-value exact notebook bytes');
  await writeFile(join(evidence,'first-after.ipynb'),afterFirst.bytes);
  await context.setOffline(true);await page.reload();await editor(page).waitFor();await waitRelease(page,id);
  assert.equal(await loc('prediction').inputValue(),firstNote);
  const offlineFirst=await exportBook(page);assert.deepEqual(offlineFirst.bytes,afterFirst.bytes,'updated first-value export available offline');
  const navigated=[];
  // Actual offline updated release through real lesson drawer, matching the
  // course journey from prior acceptance, not only DOM/metadata counts.
  for(const slug of expected){
   await goLesson(page,'first-value',base,id);
   const nav=page.locator('#course-nav > summary');
   await nav.tap();await loc('course-contents').waitFor({state:'visible'});
   assert.deepEqual(await loc('lesson-nav').locator('.lesson-link').evaluateAll(a=>a.map(x=>x.hash.slice(8))),expected);
   await loc('lesson-nav').locator('a[href="#lesson/'+slug+'"]').tap();
   await page.getByRole('heading',{name:all[slug].title,exact:true}).waitFor();if(all[slug].conceptual)await loc('architecture-model').waitFor();else await editor(page).waitFor();
   await waitRelease(page,id);
   if(['mastery-attention','mastery-kv-cache'].includes(slug)){assert.ok(await loc('run').isVisible());assert.equal(await loc('case').locator('option').count(),4);}
   navigated.push(slug);t.diagnostic('Verified offline updated '+slug);
  }
  assert.deepEqual(navigated,expected);
  assert.deepEqual(errors,[]);assert.deepEqual(badRequests,[]);
  const results={original:{id:priorId,commit:priorCommit},updated:{id,commit:expectedCommit},navigated,oldDraft,sourceSha256:sha(editedSource),beforeFirstSha256:beforeFirst.sha256,afterFirstSha256:afterFirst.sha256,firstSourcePreserved:true,firstNotebookByteExact:true,firstAuthoredTasksPreserved:true,firstNotePreserved:true,firstCompletionPreserved:true,masteryNotebookSha256:afterMastery.sha256,masteryNotebookExact:true,masteryCasePreserved:true,masteryDraftPreserved:true,masteryPredictionPreserved:true,modelNotePreserved:true,modelCasePreserved:noteCase,modelCompletionPreserved:true,modelAnswerTransient:true,modelToExecutableObsoleteNotesNotClaimed:true,errors,badRequests};
  await writeFile(join(evidence,'upgrade-results.json'),JSON.stringify(results,null,2));
  t.diagnostic('First-value before/after edited source SHA256 '+results.sourceSha256+'; unaffected notebook byte-identical SHA256 '+results.masteryNotebookSha256);
 }finally{await context.close();}
});
