import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {performanceLessons,performanceModule,masteryModule} from '../dist/mastery-catalog.mjs';
import {admitMastery,evaluateMastery} from '../src/mastery.mjs';
import {performanceContent} from '../src/mastery-performance.mjs';
import {program,cases,expected} from '../src/performance-model.mjs';
import {variant} from '../src/guided-experiments.mjs';
import {serveBuild,launchChromium} from './browser-support.mjs';
import {freshRun} from './compact-experiment-support.mjs';

const evidence=process.env.CUDA148_EVIDENCE;
const sha=s=>createHash('sha256').update(s).digest('hex');
const save=async(name,data)=>{if(evidence){await mkdir(evidence,{recursive:true});await writeFile(join(evidence,name),JSON.stringify(data,null,2));}};
const snapshot=async(page,name)=>{if(evidence){await mkdir(evidence,{recursive:true});await page.locator('#mastery-feedback').scrollIntoViewIfNeeded();await page.screenshot({path:join(evidence,name+'.jpg'),type:'jpeg',quality:78});}};
const editIds={registers:'perfRegisterMinus',primitives:'perfPrimitiveMinus',streams:'perfFactor',roofline:'perfZero'};
const wrongHeld={registers:[2,-1,-15,18,-12],primitives:[-15,2],streams:[25,-11,1,10,4,-20,19,7],roofline:[-96,64,160,0,-32]};
function distinct(slug,f){
  const canonical=program(f),marker=canonical.indexOf('\ndef '),start=canonical.indexOf('\n',marker+1),end=canonical.indexOf('\nn = ',start);
  const body=performanceContent[slug].alternatives[0];
  return canonical.slice(0,start)+'\n'+body+'\n'+canonical.slice(end);
}
function mock(slug,f,source,fields){
  const a=admitMastery(slug,f,source);assert.ok(!a.error,a.error);
  return {source,caseId:f.id,runId:'test-only',status:'Ran in GPGPU-Sim.',output:Object.entries(fields).map(([k,v])=>k+' = '+(k==='dtype'?v:JSON.stringify(v))).join('\n'),launchReport:{runId:'test-only',launches:a.launches.map((l,i)=>({...l,ordinal:i+1}))}};
}
test('Performance catalog preserves exact staged domains, independent assessment and guarded admission',async()=>{
 assert.equal(masteryModule.lessons.length,7);assert.equal(performanceModule.lessons.length,5);
 const rejected=[];
 for(const [slug,l] of Object.entries(performanceLessons).filter(([,l])=>!l.conceptual)){
   const spec=performanceContent[slug];
   assert.deepEqual(l.cases.filter(f=>f.id!=='predicate').map(f=>f.id),cases.filter(f=>f.lab===spec.lab).map(f=>f.id));
   for(const f of l.cases){
     const reference=cases.find(c=>c.lab===spec.lab&&c.id===(f.id==='predicate'?'partial':f.id));
     assert.deepEqual(f.oracle,expected(reference).oracle);assert.deepEqual(f.observed,f.id==='predicate'?{out:[11,3],shape:[2],dtype:'int32'}:expected(reference).observed);
     assert.ok(!admitMastery(slug,f,f.program).error);
     const actual=f.guided||program(reference);
     assert.ok(!admitMastery(slug,f,actual).error);
     if(f.guided)assert.equal(variant(f.program,[f.id==='predicate'?'perfPredicate':editIds[spec.lab]]),f.guided);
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
       for(const bad of [py.replace(f.lab==='primitives'?'== 0:':'if i < n:',f.lab==='primitives'?'<= 1:':'if i <= n:'),py.replace(f.lab==='primitives'?'out[0]':'out[i]','out[99]'),py.replace('cuda.grid(1)','cuda.grid(2)'),py.replace(f.lab==='primitives'?'[1, 1]':'[1, 8]','[2, 8]'),py+'\nprint("extra")',py.replace('import numpy as np','import numpy as np\nprint("extra")'),py.replace('    '+(f.lab==='primitives'?'if cuda.grid(1) == 0:':'i = cuda.grid(1)'), '    while True: pass')]){
         assert.notEqual(bad,py);const a=admitMastery(slug,f,bad);assert.ok(a.error,bad);rejected.push({slug,case:f.id,sourceSHA256:sha(bad),reason:a.error,executed:false});
       }
     }
   }
 }
 await save('rejected-source.json',rejected);
});

test('17 prescribed performance variants and independent blank/wrong/distinct correct run in real WASM', {timeout:180000},async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t),records=[],ids=new Set();if(evidence)await mkdir(evidence,{recursive:true});
 for(const [slug,l] of Object.entries(performanceLessons).filter(([,l])=>!l.conceptual)){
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
       if(['registers','roofline'].includes(f.lab)&&label!=='blank'){
         assert.ok(r.result.ptx);assert.equal(await id('ptx-output').textContent(),r.result.ptx);
         if(evidence)await writeFile(join(evidence,slug+'--'+f.id+'--'+label+'.ptx'),r.result.ptx);
         if(f.lab==='roofline'&&label==='prescribed')assert.match(r.result.ptx,/add\.rn\.f64/);
       }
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
       await edit(correct.replace(f.lab==='primitives'?'== 0:':'if i < n:',f.lab==='primitives'?'<= 1:':'if i <= n:'));await id('run').click();await id('run-status').filter({hasText:'Program not run'}).waitFor();
       assert.ok(await id('mastery-result-table').isHidden());await id('mastery-review-patterns').click();assert.equal(await page.locator(':focus').evaluate(e=>e.parentElement.id),'mastery-supported');
       await edit(correct);
     }else if(f.guided){
       await id('task-line').click();await edit(f.guided);await run(f.id==='predicate'?'guided-predicate':'prescribed-negative',f.guided,f.observed,f.id==='predicate');
     }else await run('prescribed',f.program,f.oracle,true);
   }
   await page.close();
 }
});

test('Performance exact draft and prediction survive quota failure, export and retry',async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t),rows=[];
 for(const [slug,l] of Object.entries(performanceLessons).filter(([,l])=>!l.conceptual)){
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

test('Conceptual benchmarking notes remain case scoped and recover after quota refusal without a synthetic run',async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t),page=await browser.newPage(),id=n=>page.locator('#'+n),slug='mastery-benchmark';
 await page.goto(base+'#lesson/'+slug);await id('architecture-model').waitFor();
 const choices=id('architecture-model').getByRole('group',{name:'Model case'}),saved=()=>id('work-status').filter({hasText:'Learner work saved'}).waitFor();
 await choices.getByRole('button',{name:'Held out',exact:true}).click();await saved();
 await page.evaluate(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='cuda-python-lab-v1')throw new DOMException('Test quota refusal','QuotaExceededError');return original.call(this,key,value);};window.restoreWrites=()=>Storage.prototype.setItem=original;});
 await id('prediction').fill('9 ms / 8 ms; outliers do not establish significance');
 await id('work-status').filter({hasText:'could not be saved'}).waitFor();
 const [file]=await Promise.all([page.waitForEvent('download'),id('export-work').click()]);
 const backup=JSON.parse(await readFile(await file.path(),'utf8'));
 assert.equal(backup.tab.caseAnswers[slug]['model-3'],'9 ms / 8 ms; outliers do not establish significance');
 assert.equal(backup.openLesson.prediction,backup.tab.caseAnswers[slug]['model-3']);
 assert.equal(backup.openLesson.program,'');
 assert.equal(backup.tab.results[slug],undefined);
 await page.evaluate(()=>window.restoreWrites());await id('retry-save').click();await saved();
 await page.reload();await id('architecture-model').waitFor();
 assert.equal(await id('prediction').inputValue(),backup.openLesson.prediction);
 await choices.getByRole('button',{name:'Kernel interval',exact:true}).click();assert.equal(await id('prediction').inputValue(),'');
 await choices.getByRole('button',{name:'Held out',exact:true}).click();assert.equal(await id('prediction').inputValue(),backup.openLesson.prediction);
 assert.equal(await id('run').count(),0);assert.equal(await id('run-output').count(),0);
 await save('benchmark-recovery.json',{slug,backup,retainedPrediction:await id('prediction').inputValue()});
});

test('Roofline prediction follows the open recurrence through guided add-zero and restore', {timeout:120000},async t=>{
 const slug='mastery-roofline',lesson=performanceLessons[slug];
 const index=lesson.cases.findIndex(f=>f.id==='wrong-add'),f=lesson.cases[index];
 const base=await serveBuild(t),browser=await launchChromium(t),page=await browser.newPage({viewport:{width:320,height:900},hasTouch:true,colorScheme:'dark',reducedMotion:'reduce'}),id=n=>page.locator('#'+n);
 const rows=[];
 await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
 await page.goto(base+'#lesson/'+slug);
 const editor=page.getByRole('textbox',{name:'Python program source'});await editor.waitFor();
 const saved=()=>id('work-status').filter({hasText:'Learner work saved'}).waitFor();
 const edit=async source=>{await editor.press('Control+a');await page.keyboard.insertText(source);await saved();};
 const downloadSource=async()=>{
  await id('editor-tools').evaluate(e=>e.open=true);
  const [file]=await Promise.all([page.waitForEvent('download'),id('download-source').click()]);
  const source=await readFile(await file.path(),'utf8');await id('editor-tools').evaluate(e=>e.open=false);return source;
 };
 const capture=async(name,locator)=>{
  if(evidence){await mkdir(evidence,{recursive:true});await locator.scrollIntoViewIfNeeded();await page.screenshot({path:join(evidence,name+'.jpg'),type:'jpeg',quality:78});}
 };
 const assertPrompt=async phase=>{
  const prompt=id('prediction-prompt');assert.ok(await prompt.isVisible());
  const text=await prompt.innerText();
  rows.push({phase,prompt:text,task:await id('task-action').innerText(),prediction:await id('prediction').inputValue(),source:await downloadSource(),release:await page.locator('meta[name="gpu-release"]').getAttribute('content')});
  await save('roofline-review-journey.json',rows);
  await capture('roofline-'+phase,prompt);
  assert.match(text,/using the recurrence currently in the editor/i);
  assert.doesNotMatch(text,/\(x\s*\+\s*1\)|2\^steps/i);
  assert.match(text,/complete output array/i);
 };
 const run=async(phase,source,values,passed)=>{
  const r=await freshRun(page,slug,index,f,source,()=>id('run').tap());
  const verdict=evaluateMastery(slug,f,source,r.result);
  assert.deepEqual(verdict.fields,{out:values,shape:[4],dtype:'float32'});assert.equal(verdict.passed,passed);
  assert.equal(await id('mastery-verdict').innerText(),verdict.message);
  rows.push({phase,...r,assessment:verdict});await save('roofline-review-journey.json',rows);
  await capture('roofline-'+phase,id('mastery-feedback'));
  return r.result.runId;
 };
 await id('case').selectOption({label:f.label});await saved();
 assert.equal(await downloadSource(),f.program);
 await id('continue-to-prediction').tap();assert.equal(await page.locator(':focus').getAttribute('id'),'prediction');
 await assertPrompt('original-prompt');
 await id('prediction').fill('With +1.0: [-17,15,31,63]');await saved();
 const originalId=await run('original-run',f.program,[-17,15,31,63],true);
 await id('task-line').tap();await edit(f.guided);
 assert.ok(await id('mastery-result-table').isHidden());assert.ok(await id('mastery-observed').isHidden());
 assert.equal(await downloadSource(),f.guided);
 await id('continue-to-prediction').tap();
 await id('prediction').fill('With +0.0: [-32,0,16,48]');await saved();
 await assertPrompt('guided-prediction');
 const guidedId=await run('guided-run',f.guided,[-32,0,16,48],false);assert.notEqual(guidedId,originalId);
 await id('editor-tools').evaluate(e=>e.open=true);await id('restore').click();await saved();
 assert.equal(await downloadSource(),f.program);
 assert.ok(await id('mastery-result-table').isHidden());assert.ok(await id('mastery-observed').isHidden());
 assert.equal(await id('prediction').inputValue(),'With +0.0: [-32,0,16,48]');
 await id('continue-to-prediction').tap();await assertPrompt('restored-prompt');
 await id('prediction').fill('Restored +1.0: [-17,15,31,63]');await saved();
 const restoredId=await run('restored-run',f.program,[-17,15,31,63],true);assert.notEqual(restoredId,guidedId);assert.notEqual(restoredId,originalId);
 await page.reload();await editor.waitFor();assert.equal(await id('prediction').inputValue(),'Restored +1.0: [-17,15,31,63]');
 assert.equal(await downloadSource(),f.program);
 for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
  await page.setViewportSize({width,height:900});await page.emulateMedia({colorScheme:theme});
  await id('continue-to-prediction').tap();await assertPrompt('restored-'+width+'-'+theme);
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
 }
 const heldIndex=lesson.cases.findIndex(f=>f.challenge),held=lesson.cases[heldIndex];
 await id('case').selectOption({label:held.label});await saved();assert.ok(await id('mastery-hint').isHidden());
 const blank=await freshRun(page,slug,heldIndex,held,held.program);assert.deepEqual(evaluateMastery(slug,held,held.program,blank.result).fields,{out:[-9999,-9999,-9999,-9999,-9999],shape:[5],dtype:'float32'});
 await id('mastery-hint').locator('summary').click();
 const hint=id('mastery-hint').locator('p');assert.ok(await hint.isVisible());assert.match(await hint.innerText(),/constant in your current source/i);assert.doesNotMatch(await hint.innerText(),/\(x\s*\+\s*1\)|2\^steps/i);
 rows.push({phase:'held-out-hint',hint:await hint.innerText(),...blank});await save('roofline-review-journey.json',rows);await capture('roofline-held-out-hint',hint);
 assert.ok(await id('mastery-recipe-body').isHidden());
});
