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
export const changed=['mastery-attention','mastery-kv-cache'];
assert.equal(expected.length,53);assert.deepEqual(Object.keys(all),expected);assert.deepEqual(Object.keys(priorAll),expected);
for(const slug of expected){
 const a=all[slug],b=priorAll[slug];
 if(!changed.includes(slug)){assert.deepEqual(a,b,'unexpected lesson/catalog change: '+slug);continue;}
 assert.equal(a.title,b.title);assert.deepEqual(a.prerequisites,b.prerequisites);
 assert.equal(b.conceptual,true);assert.equal(a.conceptual,false);
 assert.equal(b.sourceTarget,null);assert.ok(a.sourceTarget);
 assert.ok(b.cases.every(f=>/^model-\d+$/.test(f.id)));
 assert.equal(a.cases.length,4);assert.equal(a.cases.at(-1).id,'held-out');assert.equal(a.cases.at(-1).challenge,true);
 assert.ok(a.cases.every(f=>f.program.includes('np.float32(SCALE_DIVISOR)')));
}
export const starters=JSON.parse(await readFile(local+'starters.json','utf8'));
const priorStarters=JSON.parse(await readFile(priorLocal+'starters.json','utf8'));
assert.deepEqual(Object.keys(starters).filter(k=>!Object.hasOwn(priorStarters,k)),changed);
for(const [k,v] of Object.entries(priorStarters))assert.equal(starters[k],v,k);
for(const slug of changed)assert.equal(starters[slug],all[slug].cases[0].program);
export const cpu=JSON.parse(await readFile(new URL('./independent-cpu-oracle.json',import.meta.url),'utf8'));
export const {distinctAI}=await load(local,'mastery-ai.mjs');
export const {evaluateMastery}=await load(local,'mastery.mjs');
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
  if((release===priorId?priorAll:all)[slug].conceptual)await page.locator('#architecture-model').waitFor();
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
export const modelScope=slug=>slug==='mastery-attention'?'Predicted final output':'KV head, logical bytes';
export async function publicModelGeometry(page,slug,width,theme){
 const model=page.locator('#architecture-model'),choices=model.getByRole('group',{name:'Model case'});
 const initial=slug==='mastery-attention'?'Maximum rises':'Worked decode';
 await choices.getByRole('button',{name:initial,exact:true}).tap();
 assert.equal(await model.locator(':scope > p[role="status"]').innerText(),'Before first step. Make your prediction.');
 assert.ok(await model.getByRole('button',{name:'Model challenge',exact:true}).isVisible());
 assert.ok(await page.locator('#run').isVisible());await editor(page).waitFor();
 const geometry=await page.evaluate(()=>{
  const model=document.getElementById('architecture-model'),root=document.documentElement;
  return {innerWidth,scrollWidth:root.scrollWidth,theme:root.dataset.theme,targets:[...model.querySelectorAll('button,input,summary')].filter(e=>e.getClientRects().length).map(e=>({name:e.innerText||e.tagName,width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height}))};
 });
 assert.equal(geometry.innerWidth,width);assert.equal(geometry.scrollWidth,width);assert.equal(geometry.theme,theme);
 assert.ok(geometry.targets.every(b=>b.width>=44&&b.height>=44),JSON.stringify(geometry));
 return {...geometry,slug,modelProvenance:'calculated, separate actual CUDA workbench'};
}
export async function modelGate(page,slug){
 const model=page.locator('#architecture-model'),choices=model.getByRole('group',{name:'Model case'});
 await choices.getByRole('button',{name:'Model challenge',exact:true}).focus();await page.keyboard.press('Enter');
 const input=model.getByRole('textbox',{name:new RegExp(modelScope(slug))});
 assert.equal(await input.getAttribute('aria-describedby'),'ai-model-answer-scope');
 const scope=await model.locator('#ai-model-answer-scope').innerText();
 assert.match(scope,/resets on case selection or reload/);assert.match(scope,/program prediction is saved with its starter case/);
 const next=model.getByRole('button',{name:'Next',exact:true}),check=model.getByRole('button',{name:'Check answer'});
 assert.ok(await next.isDisabled());await input.fill('wrong');await check.tap();assert.ok(await next.isDisabled());assert.match(await model.innerText(),/No row revealed yet/);
 const correct=slug==='mastery-attention'?'2.715':'1, 120, reject';await input.fill(correct);await check.tap();assert.equal(await next.isDisabled(),false);await next.focus();await next.press('Enter');assert.match(await model.locator(':scope > p[role="status"]').innerText(),/^Step 1 of /);
 await model.getByRole('button',{name:'Reset',exact:true}).tap();assert.equal(await input.inputValue(),'');assert.ok(await next.isDisabled());
 return {slug,scope,wrongAndCorrectSeparateCalculation:true};
}
export const exactRun=async(page,slug,index,f,source)=>{
 const read=({slug,index})=>JSON.parse(localStorage.getItem('cuda-python-lab-v1')||'{}')?.results?.[slug]?.[index]??null;
 const previous=await page.evaluate(read,{slug,index});const previousId=previous?.runId??null;
 await page.locator('#run').tap();
 await page.waitForFunction(({slug,index,source,previousId,caseId})=>{
   const r=JSON.parse(localStorage.getItem('cuda-python-lab-v1')||'{}')?.results?.[slug]?.[index];
   return r?.source===source&&r.caseId===caseId&&typeof r.runId==='string'&&r.runId.length>0&&r.runId!==previousId&&r.status==='Ran in GPGPU-Sim.';
 },{slug,index,source,previousId,caseId:f.id},{timeout:90000});
 const result=await page.evaluate(read,{slug,index});assert.equal(result.source,source);assert.equal(result.caseId,f.id);assert.ok(result.runId&&result.runId!==previousId);assert.equal(result.launchReport.runId,result.runId);
 await page.waitForFunction(({status,output})=>{
   const e=document.querySelector('#run-status'),o=document.querySelector('#run-output');return e?.textContent===status&&o?.textContent===output&&!o.hidden;
 },result);
 assert.equal(await page.locator('#ptx-output').textContent(),result.ptx);
 return {result,previousId,visibleStatus:await page.locator('#run-status').textContent(),visibleOutput:await page.locator('#run-output').textContent(),visiblePTXMatches:true};
};
function closeIndependent(a,b){return Array.isArray(a)&&Array.isArray(b)&&a.length===b.length&&a.every((r,i)=>Array.isArray(r)&&r.length===b[i].length&&r.every((x,j)=>Number.isFinite(x)&&Math.abs(x-b[i][j])<=2e-5+2e-5*Math.abs(b[i][j])));}
export function verifyNumericalRun(slug,f,source,record,negative=false){
 const {result:r}=record,lab=slug.slice(8),reference=cpu[lab+'--'+f.id];
 assert.ok(reference);assert.equal(r.source,source);assert.equal(r.caseId,f.id);
 assert.equal(r.status,'Ran in GPGPU-Sim.');assert.equal(record.visibleStatus,r.status);assert.equal(record.visibleOutput,r.output);assert.ok(!r.error);
 const lines=Object.fromEntries(r.output.split('\n').map(line=>line.split(' = ')));
 assert.deepEqual(Object.keys(lines),['out','shape','dtype']);const actual=JSON.parse(lines.out),shape=JSON.parse(lines.shape);
 assert.deepEqual(shape,reference.shape);assert.equal(lines.dtype,reference.dtype);assert.ok(closeIndependent(actual,reference.expected_actual),JSON.stringify({actual,reference}));assert.equal(closeIndependent(actual,reference.oracle),!negative);
 if(lab==='attention')for(let i=0;i<actual.length;i++){assert.equal(actual[i].at(-1),reference.oracle[i].at(-1));if(reference.oracle[i].at(-1)===0)assert.ok(actual[i].every(x=>x===0));}
 const threads=shape[0]*shape[1],blocks=Math.ceil(threads/8);
 assert.deepEqual(r.launchReport.launches,[{ordinal:1,kernel:lab==='attention'?'online':'decode',grid:[blocks,1,1],block:[8,1,1],totalThreads:blocks*8}]);
 assert.equal(r.launchReport.version,1);assert.equal(r.launchReport.runId,r.runId);
 assert.equal((r.ptx.match(/ex2\.approx(?:\.ftz)?\.f32/g)||[]).length,2);assert.doesNotMatch(r.ptx,/__nv_exp|cvt\.rn\.f(?:32|64)\.s64/);
 const assessment=evaluateMastery(slug,f,source,r);assert.equal(assessment.passed,!negative);
 return {actual,shape,dtype:lines.dtype,correctReferenceMatch:!negative,expectedBranchMatch:true,assessment,launch:r.launchReport.launches[0],sourceSha256:sha(source),ptxSha256:sha(r.ptx),maxAbsError:Math.max(...actual.flatMap((row,i)=>row.map((v,j)=>Math.abs(v-reference.expected_actual[i][j]))))};
}
export async function exportExactRun(page,slug,f,source){
 await page.locator('#editor-tools').evaluate(e=>e.open=true);
 const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#download-source').click()]);
 const bytes=await readFile(await download.path());assert.equal(bytes.toString('utf8'),source);
 await page.locator('#editor-tools').evaluate(e=>e.open=false);
 const book=await exportBook(page);assert.equal(book.book.metadata.cuda_lab.case,f.id);assert.equal(book.book.cells.at(-1).source,source);
 return {source:bytes,notebook:book.bytes,sourceSha256:sha(bytes),notebookSha256:book.sha256};
}
