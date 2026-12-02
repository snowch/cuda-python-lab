import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {architectureLessons,architectureModule,masteryModule} from '../dist/mastery-catalog.mjs';
import {admitMastery,evaluateMastery} from '../src/mastery.mjs';
import {architectureContent} from '../src/mastery-architecture.mjs';
import {program,cases,expected} from '../src/architecture-model.mjs';
import {variant} from '../src/guided-experiments.mjs';
import {serveBuild,launchChromium} from './browser-support.mjs';
import {freshRun} from './compact-experiment-support.mjs';

const evidence=process.env.CUDA144_EVIDENCE;
const sha=s=>createHash('sha256').update(s).digest('hex');
const save=async(name,data)=>{if(evidence){await mkdir(evidence,{recursive:true});await writeFile(join(evidence,name),JSON.stringify(data,null,2));}};
const snapshot=async(page,name)=>{if(evidence){await mkdir(evidence,{recursive:true});await page.locator('#mastery-feedback').scrollIntoViewIfNeeded();await page.screenshot({path:join(evidence,name+'.jpg'),type:'jpeg',quality:78});}};
const editIds={warp:'architectureWarpMinus',cache:'architectureCacheMinus',mixed:'architectureMixedMinus'};
const wrongHeld={warp:[-5,10,6,8,-3],cache:[11,0,7,-1,5],mixed:[-4096,2.001953125,2**-23,0,131008]};
function distinct(slug,f){
  const canonical=program(f),start=canonical.indexOf('\n    i = cuda.grid(1)'),end=canonical.indexOf('\nn = ',start);
  const body=architectureContent[slug].alternatives[0];
  return canonical.slice(0,start)+'\n'+body+'\n'+canonical.slice(end);
}
function mock(slug,f,source,fields){
  const a=admitMastery(slug,f,source);assert.ok(!a.error,a.error);
  return {source,caseId:f.id,runId:'test-only',status:'Ran in GPGPU-Sim.',output:Object.entries(fields).map(([k,v])=>k+' = '+(k==='dtype'?v:JSON.stringify(v))).join('\n'),launchReport:{runId:'test-only',launches:a.launches.map((l,i)=>({...l,ordinal:i+1}))}};
}
test('Architecture catalog preserves exact staged domains, independent assessment and guarded admission',async()=>{
 assert.equal(masteryModule.lessons.length,7);assert.equal(architectureModule.lessons.length,3);
 const rejected=[];
 for(const [slug,l] of Object.entries(architectureLessons)){
   const spec=architectureContent[slug];
   assert.deepEqual(l.cases.map(f=>f.id),cases.filter(f=>f.lab===spec.lab).map(f=>f.id));
   for(const f of l.cases){
     const reference=cases.find(c=>c.lab===spec.lab&&c.id===f.id);
     assert.deepEqual(f.oracle,expected(reference).oracle);assert.deepEqual(f.observed,expected(reference).observed);
     assert.ok(!admitMastery(slug,f,f.program).error);
     const actual=f.guided||program(reference);
     assert.ok(!admitMastery(slug,f,actual).error);
     if(f.guided)assert.equal(variant(f.program,[editIds[spec.lab]]),f.guided);
     if(f.challenge){
       assert.equal(admitMastery(slug,f,f.program).blank,true);
       const py=distinct(slug,f);assert.notEqual(py,actual);assert.ok(!admitMastery(slug,f,py).error);
       const result=mock(slug,f,py,f.oracle);
       assert.equal(evaluateMastery(slug,f,py,result).passed,true);
       assert.equal(evaluateMastery(slug,f,py,{...result,caseId:'wrong'}),null);
       assert.equal(evaluateMastery(slug,f,py+'\n',result),null);
       assert.equal(evaluateMastery(slug,f,py,{...result,runId:'different'}).passed,false);
       assert.equal(evaluateMastery(slug,f,py,mock(slug,f,py,{...f.oracle,shape:[99]})).passed,false);
       assert.equal(evaluateMastery(slug,f,py,mock(slug,f,py,{...f.oracle,dtype:f.oracle.dtype==='int32'?'float32':'int32'})).passed,false);
       assert.equal(evaluateMastery(slug,f,py,mock(slug,f,py,{...f.oracle,out:f.oracle.out.map((x,i)=>i===0?x+1:x)})).passed,false);
       assert.equal(evaluateMastery(slug,f,py,mock(slug,f,py,{...f.oracle,visits:[]})).passed,false);
       for(const bad of [py.replace('if i < n:','if i <= n:'),py.replace('out[i]','out[n+i]'),py.replace('cuda.grid(1)','cuda.grid(2)'),py.replace('[(n+3)//4, 4]','[(n+3)//4, 8]'),py+'\nprint("extra")',py.replace('import numpy as np','import numpy as np\nprint("extra")'),py.replace('    i = cuda.grid(1)','    i = cuda.grid(1)\n    while True: pass')]){
         assert.notEqual(bad,py);const a=admitMastery(slug,f,bad);assert.ok(a.error,bad);rejected.push({slug,case:f.id,sourceSHA256:sha(bad),reason:a.error,executed:false});
       }
     }
   }
 }
 await save('rejected-source.json',rejected);
});

test('12 prescribed architecture cases and independent blank/wrong/distinct correct run in real WASM', {timeout:150000},async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t),records=[],ids=new Set();
 for(const [slug,l] of Object.entries(architectureLessons)){
   const page=await browser.newPage({viewport:{width:390,height:900},hasTouch:true,reducedMotion:'reduce'}),id=n=>page.locator('#'+n);
   await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
   await page.goto(base+'#lesson/'+slug);const editor=page.getByRole('textbox',{name:'Python program source'});await editor.waitFor();
   const saved=()=>id('work-status').filter({hasText:'Learner work saved'}).waitFor();
   const edit=async source=>{await editor.press('Control+a');await page.keyboard.insertText(source);await saved();};
   const exports=async(f,label,source)=>{
     await id('editor-tools').evaluate(e=>e.open=true);
     const [raw]=await Promise.all([page.waitForEvent('download'),id('download-source').click()]);
     const actual=await readFile(await raw.path(),'utf8');await id('editor-tools').evaluate(e=>e.open=false);
     const [nb]=await Promise.all([page.waitForEvent('download'),id('download-notebook').click()]);
     const bookRaw=await readFile(await nb.path()),book=JSON.parse(bookRaw);
     assert.equal(actual,source);assert.equal(book.metadata.cuda_lab.case,f.id);assert.equal(book.cells.at(-1).source,source);
     if(evidence){const prefix=join(evidence,slug+'--'+f.id+'--'+label);await writeFile(prefix+'.py',actual);await writeFile(prefix+'.ipynb',bookRaw);}
     return {sourceSHA256:sha(actual),notebookSHA256:sha(bookRaw)};
   };
   for(const [index,f] of l.cases.entries()){
     await id('case').selectOption({label:f.label});await saved();
     const run=async(label,source,fields,passed)=>{
       const r=await freshRun(page,slug,index,f,source,()=>id('run').tap());
       assert.ok(!ids.has(r.result.runId));ids.add(r.result.runId);
       const a=evaluateMastery(slug,f,source,r.result);assert.ok(a);assert.deepEqual(a.fields,fields);assert.equal(a.passed,passed,a.message);
       assert.equal(await id('mastery-verdict').innerText(),a.message);
       assert.equal(await id('mastery-result-rows').locator('tr').count(),f.oracle.out.length);
       const hashes=await exports(f,label,source);records.push({slug,fixture:f.id,label,...r,assessment:a,...hashes});await save('runs.json',records);
     };
     if(f.challenge){
       assert.ok(await id('mastery-recipe-body').isHidden());assert.ok(await id('mastery-hint').isHidden());assert.ok(await id('architecture-model').isVisible());
       await run('blank',f.program,{...f.oracle,out:f.oracle.out.map(()=>-9999)},false);assert.ok(await id('mastery-hint').isVisible());
       const canonical=program(f);await edit(canonical);await run('prescribed-held-out',canonical,f.oracle,true);
       const wrong=program({...f,counterexample:true});await edit(wrong);await run('wrong',wrong,{...f.oracle,out:wrongHeld[f.lab]},false);
       await snapshot(page,slug+'-wrong');
       const correct=distinct(slug,f);await edit(correct);assert.ok(await id('mastery-result-table').isHidden());
       await run('distinct-correct',correct,f.oracle,true);await snapshot(page,slug+'-correct');
       await id('prediction').fill('Independent prediction '+f.lab);await saved();
       await id('editor-tools').evaluate(e=>e.open=true);await id('restore').click();await saved();assert.ok(await id('mastery-result-table').isHidden());
       await id('editor-tools').evaluate(e=>e.open=true);await id('undo-restore').click();await saved();
       await page.reload();await id('mastery-verdict').filter({hasText:'Independent case passed'}).waitFor();assert.equal(await id('prediction').inputValue(),'Independent prediction '+f.lab);
       await edit(correct.replace('if i < n:','if i <= n:'));await id('run').click();await id('run-status').filter({hasText:'Program not run'}).waitFor();
       assert.ok(await id('mastery-result-table').isHidden());await id('mastery-review-patterns').click();assert.equal(await page.locator(':focus').evaluate(e=>e.parentElement.id),'mastery-supported');
       await edit(correct);
     }else if(f.guided){
       await id('task-line').click();await edit(f.guided);await run('prescribed-negative',f.guided,f.observed,false);
     }else await run('prescribed',f.program,f.oracle,true);
   }
   await page.close();
 }
});

test('Architecture exact draft and prediction survive quota failure, export and retry',async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t),rows=[];
 for(const [slug,l] of Object.entries(architectureLessons)){
  const page=await browser.newPage(),id=n=>page.locator('#'+n);
  await page.goto(base+'#lesson/'+slug);const editor=page.getByRole('textbox',{name:'Python program source'});await editor.waitFor();
  const index=l.cases.findIndex(f=>f.challenge),f=l.cases[index],source=distinct(slug,f);
  await id('case').selectOption({label:f.label});await id('work-status').filter({hasText:'Learner work saved'}).waitFor();
  await page.evaluate(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='cuda-python-lab-v1')throw new DOMException('Test quota refusal','QuotaExceededError');return original.call(this,key,value);};window.restoreWrites=()=>Storage.prototype.setItem=original;});
  await editor.press('Control+a');await page.keyboard.insertText(source);await id('prediction').fill('Recovery '+slug);
  await id('work-status').filter({hasText:'could not be saved'}).waitFor();
  const get=async target=>{const [file]=await Promise.all([page.waitForEvent('download'),id(target).click()]);return readFile(await file.path(),'utf8');};
  const backup=JSON.parse(await get('export-work'));assert.equal(backup.tab.programs[slug][index],source);assert.equal(backup.tab.caseAnswers[slug][f.id],'Recovery '+slug);
  await page.evaluate(()=>window.restoreWrites());await id('retry-save').click();await id('work-status').filter({hasText:'Learner work saved'}).waitFor();await page.reload();await editor.waitFor();
  assert.equal(await id('prediction').inputValue(),'Recovery '+slug);await id('editor-tools').evaluate(e=>e.open=true);assert.equal(await get('download-source'),source);
  rows.push({slug,case:f.id,source,backup,retainedPrediction:await id('prediction').inputValue()});await page.close();
 }
 await save('recovery.json',rows);
});
