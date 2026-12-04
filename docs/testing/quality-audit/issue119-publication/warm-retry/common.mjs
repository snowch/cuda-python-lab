import {readFile} from 'node:fs/promises';
import {fileURLToPath,pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
export const out=fileURLToPath(new URL('./',import.meta.url));
export const prepared=JSON.parse(await readFile(new URL('./prepared.json',import.meta.url),'utf8'));
export const {root,id,expectedCommit,priorId,priorCommit}=prepared;
export const local=out+'releases/'+id+'/';
export const priorLocal=out+'releases/'+priorId+'/';
export const expected='first-value vector-add grid-stride transfers coalescing divergence reduction histogram scan tiled-transpose matmul softmax gather stencil precision sync-debug fusion mastery-rectangular mastery-adversarial mastery-volume mastery-scatter mastery-block-choice mastery-hierarchical-reduction mastery-stable-compaction mastery-warp-eligibility mastery-cache-reuse mastery-mixed-precision mastery-registers mastery-primitives mastery-streams mastery-benchmark mastery-roofline mastery-mma mastery-gemm mastery-attention mastery-kv-cache mastery-routing mastery-instruction-dependencies mastery-atomic-ordering mastery-buffer-lifetimes mastery-graph-replay mastery-quantisation mastery-inference-accounting mastery-moe-execution mastery-inference-capstone jetson-memory jetson-power jetson-edge-inference jetson-capstone distributed-partition distributed-topology distributed-collectives distributed-scaling'.split(' ');
export const groups=['mastery','architecture','performance','ai','advanced','inference','jetson','distributed'];
const load=(dir,file)=>import(pathToFileURL(dir+file).href);
const catalog=await load(local,'mastery-catalog.mjs'),core=await load(local,'course.mjs');
const priorCatalog=await load(priorLocal,'mastery-catalog.mjs'),priorCore=await load(priorLocal,'course.mjs');
export const all={...core.lessons,...Object.assign({},...groups.map(g=>catalog[g+'Lessons']))};
export const priorAll={...priorCore.lessons,...Object.assign({},...groups.map(g=>priorCatalog[g+'Lessons']))};
export const changed=['mastery-instruction-dependencies','mastery-atomic-ordering','mastery-buffer-lifetimes','mastery-graph-replay','mastery-quantisation','mastery-inference-accounting','mastery-moe-execution','mastery-inference-capstone'];
export const lessonModels=Object.fromEntries([
  ...Object.entries((await load(local,'mastery-advanced.mjs')).advancedContent).map(([slug,s])=>[slug,{lab:s.lab,kind:'advanced'}]),
  ...Object.entries((await load(local,'mastery-inference.mjs')).inferenceContent).map(([slug,s])=>[slug,{lab:s.lab,kind:'inference'}])
]);
for(const [slug,s] of Object.entries(lessonModels))s.chapter=(await load(local,s.kind+'-model.mjs')).chapters[s.lab];
assert.deepEqual(Object.keys(lessonModels),changed);
assert.equal(expected.length,53);assert.deepEqual(Object.keys(all),expected);assert.deepEqual(Object.keys(priorAll),expected);
for(const slug of expected){const a={...all[slug]},b={...priorAll[slug]};if(changed.includes(slug)){assert.notDeepEqual(a.intro,b.intro);delete a.intro;delete b.intro;}assert.deepEqual(a,b,'unexpected lesson/catalog change: '+slug);}
export const starters=JSON.parse(await readFile(local+'starters.json','utf8'));
assert.deepEqual(starters,JSON.parse(await readFile(priorLocal+'starters.json','utf8')));
const {standaloneProgram}=await load(local,'host-program.mjs'),{firstValuePrograms,firstValuePrediction}=await load(local,'first-value-model.mjs');
export const firstStarter=standaloneProgram(starters['first-value'],all['first-value'].cases[0]);
export const firstVariant=[...firstValuePrograms(firstStarter).values()].find(p=>p.host===5&&p.store===73&&p.printed);
assert.ok(firstVariant);
export const editedSource=firstVariant.source;
export const editedPrediction=firstValuePrediction(firstVariant);
export const sha=value=>createHash('sha256').update(value).digest('hex');
export const editor=page=>page.getByRole('textbox',{name:'Python program source'});
export const saved=page=>page.locator('#work-status').filter({hasText:'Learner work saved'}).waitFor();
export async function committedWork(page,slug,caseId){
 await saved(page);
 const result=await page.evaluate(async({slug,caseId})=>{
   const checkpoint=await new Promise((resolve,reject)=>{
     const q=indexedDB.open('cuda-python-lab-work',1);q.onerror=()=>reject(q.error);q.onsuccess=()=>{
       const db=q.result,tx=db.transaction('work'),get=tx.objectStore('work').get('current');
       tx.oncomplete=()=>{db.close();resolve(get.result);};tx.onerror=()=>{db.close();reject(tx.error);};tx.onabort=()=>{db.close();reject(tx.error);};
     };
   });
   const snapshot=record=>({revision:record.workRevision,caseIndex:record.cases[slug]??null,note:record.caseAnswers[slug]?.[caseId]});
   return {checkpoint:snapshot(checkpoint),mirror:snapshot(JSON.parse(localStorage.getItem('cuda-python-lab-v1')))};
 },{slug,caseId});
 assert.deepEqual(result.mirror,result.checkpoint);assert.ok(Number.isInteger(result.checkpoint.revision)&&result.checkpoint.revision>0);
 return result.checkpoint;
}
export const waitRelease=(page,release=id)=>page.waitForFunction(r=>document.querySelector('meta[name="gpu-release"]')?.content===r,release);
export async function goLesson(page,slug,base=root,release=id){
  await page.goto(base+'#lesson/'+slug);
  await page.getByRole('heading',{name:all[slug].title,exact:true}).waitFor();
  if(all[slug].conceptual)await page.locator('#architecture-model').waitFor();
  else await editor(page).waitFor();
  await waitRelease(page,release);
}
export async function replaceSource(page,source){
 const input=editor(page);
 // Dialog close restores focus to its trigger; wait for the actual dialog
 // to be hidden before explicitly focusing the source. This is a real UI
 // synchronization boundary, not a delay or bypass of saving learner work.
 await page.locator('#app-status-dialog').waitFor({state:'hidden'});
 await input.focus();
 await page.waitForFunction(()=>document.activeElement?.getAttribute('aria-label')==='Python program source');
 await input.press('Control+a');
 assert.ok(await input.evaluate(e=>document.activeElement===e),'source lost focus before insert');
 await page.keyboard.insertText(source);
 await saved(page);
 // Every edit has a subsequent exact raw notebook comparison in replay.
} 
// Validate exact model setup order and independent scope copy; no model math
// changes expected (verified separately on exact candidate).
export async function modelGeometry(page,slug,width,theme){
  const spec=lessonModels[slug],model=page.locator('#architecture-model');
  const choices=model.getByRole('group',{name:'Model case'});
  await choices.waitFor();
  await choices.getByRole('button',{name:spec.chapter.scenarios[0].label,exact:true}).tap();
  const assumptions=model.locator('.advanced-assumptions');
  assert.ok(await assumptions.isVisible());
  assert.equal(await assumptions.getByRole('heading',{name:'Model assumptions and vocabulary'}).count(),1);
  const setupText=await assumptions.innerText();
  assert.ok(setupText.includes(spec.chapter.intro)&&setupText.includes(spec.chapter.domain),slug);
  assert.match(await model.locator('[data-model-summary]').innerText(),/No row revealed yet/);
  const geometry=await model.evaluate((r,question)=>{
    const prep=r.querySelector('.advanced-assumptions'),cases=r.querySelector('[aria-label="Model case"]'),steps=r.querySelector('[aria-label="Model steps"]'),q=[...r.children].find(e=>e.textContent===question);
    if(!q)throw Error('No exact scenario question');
    const rect=e=>{const x=e.getBoundingClientRect();return {top:x.top,bottom:x.bottom,width:x.width,height:x.height};};
    const later=e=>Boolean(prep.compareDocumentPosition(e)&Node.DOCUMENT_POSITION_FOLLOWING);
    return {innerWidth,scrollWidth:document.documentElement.scrollWidth,theme:document.documentElement.dataset.theme,prep:rect(prep),cases:rect(cases),question:rect(q),readsBeforeChoice:later(cases),readsBeforeQuestion:later(q),readsBeforeSteps:later(steps),targets:[...cases.querySelectorAll('button')].map(e=>({name:e.textContent,...rect(e)}))};
  },spec.chapter.scenarios[0].question);
  assert.equal(geometry.innerWidth,width);assert.equal(geometry.scrollWidth,width);assert.equal(geometry.theme,theme);
  assert.ok(geometry.readsBeforeChoice&&geometry.readsBeforeQuestion&&geometry.readsBeforeSteps);
  assert.ok(geometry.prep.bottom<=geometry.cases.top&&geometry.cases.bottom<=geometry.question.top,slug);
  assert.ok(geometry.targets.every(b=>b.width>=44&&b.height>=44));
  const independent=spec.chapter.scenarios.find(s=>s.check);assert.ok(independent);
  await choices.getByRole('button',{name:independent.label,exact:true}).focus();await page.keyboard.press('Enter');
  const input=model.locator('input[type="text"]'),scope=model.locator('#advanced-answer-scope,#inference-answer-scope');
  assert.ok(await scope.isVisible());assert.equal(await input.getAttribute('aria-describedby'),await scope.getAttribute('id'));
  const scopeText=await scope.innerText();
  assert.match(scopeText,/Model answers reset when you change model cases or reload/);
  if(all[slug].conceptual){
    assert.match(scopeText,/Save your explanation in the notes below/);
    assert.equal(await page.locator('#run,#source,#run-output,#download-notebook').count(),0);
  }else{
    assert.match(scopeText,/separate Python experiment prediction is saved for its selected starter case/);
    assert.ok(await page.locator('#run').isVisible());await editor(page).waitFor();
  }
  return {slug,width,theme,setupText,scopeText,firstQuestion:spec.chapter.scenarios[0].question,geometry,independent:independent.label};
}
export const answers={
 'mastery-instruction-dependencies':['D','6'],
 'mastery-atomic-ordering':[null,'no, yes'],
 'mastery-buffer-lifetimes':[null,'copy, 6144'],
 'mastery-graph-replay':[null,'individual, 4'],
 'mastery-quantisation':[null,'-2,2,127,0,8'],
 'mastery-inference-accounting':[null,'48,16,112,yes'],
 'mastery-moe-execution':[null,'1,4,3,0,0'],
 'mastery-inference-capstone':[null,'coarse,0.125,capacity']
};
export async function independentGateAndSaved(page,record){
 const {slug,independent}=record,spec=lessonModels[slug],model=page.locator('#architecture-model'),choices=model.getByRole('group',{name:'Model case'}),input=model.locator('input[type="text"]'),check=model.getByRole('button',{name:'Check answer',exact:true}),next=model.getByRole('button',{name:'Next',exact:true});
 const [choice,correct]=answers[slug];if(choice)await model.getByRole('group',{name:'Choose eligible instruction'}).getByRole('button',{name:choice,exact:true}).tap();
 assert.ok(await next.isDisabled());await input.fill('wrong');await check.tap();assert.ok(await next.isDisabled());assert.match(await model.locator('[data-model-summary]').innerText(),/No row revealed yet/);
 await input.fill(correct);await check.tap();assert.equal(await next.isDisabled(),false);await next.focus();await next.press('Enter');assert.match(await model.locator(':scope > [role="status"]').innerText(),/^Step 1 of /);assert.equal(await next.evaluate(el=>document.activeElement===el),true);
 await input.fill('Transient answer');assert.ok(await next.isDisabled());const note='Publication saved note or prediction '+slug;
 const conceptual=all[slug].conceptual,caseIndex=conceptual?spec.chapter.scenarios.findIndex(s=>s.label===independent):Number(await page.locator('#case').inputValue()),caseId=all[slug].cases[caseIndex].id;
 await page.locator('#prediction').fill(note);
 const noteSaved=await committedWork(page,slug,caseId);assert.equal(noteSaved.note,note);assert.equal(noteSaved.caseIndex??0,caseIndex);
 await choices.getByRole('button',{name:spec.chapter.scenarios[0].label,exact:true}).tap();await choices.getByRole('button',{name:independent,exact:true}).tap();
 assert.equal(await input.inputValue(),'');assert.equal(await page.locator('#prediction').inputValue(),note);
 // Final case selection is also an async mutation. Wait for the exact durable
 // revision of the reselected case, not merely the earlier note save.
 const beforeReload=await committedWork(page,slug,caseId);assert.equal(beforeReload.caseIndex??0,caseIndex);assert.equal(beforeReload.note,note);
 await input.fill('Transient again');await page.reload();await choices.waitFor();await waitRelease(page);
 if(conceptual){
   assert.equal(await choices.getByRole('button',{name:independent,exact:true}).getAttribute('aria-pressed'),'true','restore actual selected independent model case');
   assert.ok((await page.locator('#prediction-label').innerText()).endsWith(independent));
 }else{
   assert.equal(await page.locator('#case').inputValue(),String(caseIndex));
   await choices.getByRole('button',{name:independent,exact:true}).tap();
 }
 assert.equal(await input.inputValue(),'');assert.equal(await page.locator('#prediction').inputValue(),note);
 const afterReload=await committedWork(page,slug,caseId);assert.deepEqual(afterReload,beforeReload);
 return {wrongAndCorrectGate:true,transientResetAndNotePreserved:true,persistedWork:{caseId,beforeReload,afterReload}};
}
export async function exportBook(page){
 const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#download-notebook').click({delay:200})]);
 const bytes=await readFile(await download.path());
 return {bytes,book:JSON.parse(bytes.toString('utf8')),sha256:sha(bytes)};
}
export function assertEditedFirstBook(book){
 const first=book.cells[0].source;
 assert.ok(first.includes('**Predict the output of your exported program.** '+editedPrediction));
 assert.match(first,/host starts at 5 and the kernel stores 73/);assert.match(first,/Predict both printed arrays in order: the copied result, then the original host array/);
 assert.match(first,/\*\*Starter case \(reference only\)\*\*/);
 assert.match(book.cells[3].source,/\*\*Starter case \(reference only\)\*\*/);
 assert.deepEqual(book.cells[4].metadata.cuda_lab,{case:'one',task:'exported'});
 assert.equal(book.cells[4].source,'%%experiment first-value one exported\n'+editedSource);
}
