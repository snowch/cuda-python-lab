import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {serveBuild,launchChromium,modelLessonHash} from './browser-support.mjs';
import {calculationExperiments} from '../src/calculation-experiments.mjs';
import * as catalog from '../dist/mastery-catalog.mjs';
import {lessons as core} from '../src/course.mjs';
const lessons=Object.assign({},core,...['mastery','architecture','performance','ai','advanced','inference','jetson','distributed'].map(k=>catalog[k+'Lessons']));
const checks={
 'mastery-inference-accounting':[
  [['Query/key pairs: 40','Query/key pairs: 20','KV after (B): 64','KV after (B): 80','Useful FLOPs: 576'],[]],
  [['Query/key pairs: 144','Query/key pairs: 36','KV after (B): 128','KV after (B): 144'],[['PROMPT = 4','PROMPT = 8']]]],
 'mastery-inference-capstone':[
  [['Scale: 0.125 Output: [2.875, -3.625]','Model bytes: 64 Max error: 0.0','Feasible: True','Max error: 0.125'],[]],
  [['Scale: 0.125 Output: [2.875, -3.625]','Feasible: False'],[['BUDGET = 64','BUDGET = 63']]],
  [['Scale: 0.0625 Output: [2.875, -3.625]','Feasible: True'],[['[None, 0.125, 0.5]','[None, 0.125, 0.0625]']]]],
 'jetson-power':[
  [['Energy (J): 24.0','Items/s: 3.0','J/item: 2.0'],[]],
  [['Energy (J): 30.0','Items/s: 3.0','J/item: 2.5'],[['[(0, 4), (2, 8), (4, 4)]','[(0, 4), (1, 8), (4, 8)]']]]],
 'distributed-partition':[
  [['Owned rows: [0, 1, 2]','Owned rows: [3, 4]','Matches CPU reference: True'],[]],
  [['Owned rows: [0, 1]','Owned rows: [4]','Matches CPU reference: True'],[['RANKS = 2','RANKS = 4']]],
  [['Local output: [[5.0, 8.0]','Local output: [[9.0, 12.0]','Matches CPU reference: True'],[['MODE = "data"','MODE = "tensor"']]]],
 'distributed-collectives':[
  [['Every rank: [[6, 8, 10, 12], [6, 8, 10, 12]]','Matches independent sum: True','Sent bytes per rank: 16'],[]],
  [['Every rank: [[16, 8, 10, 12], [16, 8, 10, 12]]','Matches independent sum: True'],[['[5, 6, 7, 8]','[15, 6, 7, 8]']]],
  [['[28, 32, 36, 40]','Matches independent sum: True','Sent bytes per rank: 24'],[['[[1, 2, 3, 4], [5, 6, 7, 8]]','[[1,2,3,4],[5,6,7,8],[9,10,11,12],[13,14,15,16]]']]]],
 'distributed-scaling':[
  [['Model time (us): 18 Max live bytes: 48','Model time (us): 14.0 Max live bytes: 32','Model time (us): 10.0 Max live bytes: 24'],[]],
  [['Model time (us): 30.0 Max live bytes: 32','Model time (us): 18.0 Max live bytes: 24','No feasible same-budget speedup comparison'],[['LAST_RANK_SLOWDOWN = 1','LAST_RANK_SLOWDOWN = 3'],['BUDGET = 64','BUDGET = 26']]]]
};
test('six appended experiment identities preserve original model case indices and offline assets',async()=>{
 assert.equal(Object.keys(lessons).length,54);
 assert.equal(Object.values(lessons).filter(l=>!l.conceptual||l.editorExperiment).length,47);
 for(const [slug,spec] of Object.entries(calculationExperiments)){
  const l=lessons[slug],index=l.editorExperiment.index;
  assert.equal(l.editorExperiment.mode,spec.mode);
  assert.equal(index,l.cases.length-1);
  assert.ok(l.cases.slice(0,index).every((f,i)=>f.id==='model-'+i));
  assert.equal(l.cases[index].id,'editor-experiment');assert.equal(l.cases[index].program,spec.source);
 }
 const release=JSON.parse(await readFile(new URL('../dist/release.json',import.meta.url),'utf8'));
 for(const path of ['calculation-experiments.mjs','cpu-runner.py'])assert.ok(release.files.some(f=>f.path===path));
});
test('six editor paths reflow in both themes and retain the independent calculation route',{timeout:90000},async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t);
 for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
  const page=await browser.newPage({viewport:{width,height:900},colorScheme:theme,hasTouch:true});
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  for(const slug of Object.keys(calculationExperiments)){
   await page.goto(base+'#lesson/'+slug);await page.getByRole('textbox',{name:'Python program source'}).waitFor();
   assert.equal(await page.locator('#architecture-model,select#case,#guided-task,[aria-label="Model steps"]').count(),0);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
   const order=await page.evaluate(()=>['source','prediction','run','console-title'].map(id=>document.getElementById(id).getBoundingClientRect().top));
   assert.ok(order.every((y,i)=>!i||y>=order[i-1]));
   assert.ok(await page.locator('a[href="#investigate/'+slug+'"]').isVisible());
  }
  assert.deepEqual(errors,[]);await page.close();
 }
});
test('actual CPU and CUDA experiments, edits, saved programs and earlier case notes',{timeout:240000},async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t),page=await browser.newPage({viewport:{width:390,height:900}});
 const id=n=>page.locator('#'+n),errors=[],requests=[];
 page.on('pageerror',e=>errors.push(e.message));page.on('request',r=>requests.push(r.url()));
 await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
 for(const [slug,spec] of Object.entries(calculationExperiments)){
  // Seed a genuine historical model note before opening the new editor.
  await page.goto(base+modelLessonHash(slug));
  const cases=id('architecture-model').getByRole('group',{name:'Model case'}).getByRole('button');
  await cases.last().click();await id('prediction').fill('Earlier case note '+slug);
  await id('work-status').filter({hasText:'Learner work saved'}).waitFor();
  await page.goto(base+'#lesson/'+slug);
  const editor=page.getByRole('textbox',{name:'Python program source'});await editor.waitFor();
  assert.equal(await id('prediction').inputValue(),'');
  let current=spec.source;
  for(const [values,edits] of checks[slug]){
   current=spec.source;for(const [old,replacement] of edits)current=current.replace(old,replacement);
   if(edits.length){await editor.press('Control+a');await page.keyboard.insertText(current);await id('work-status').filter({hasText:'Learner work saved'}).waitFor();}
   await id('run').click();
   const expectedStatus=spec.mode==='python'?'Python finished on the CPU.':'Ran in GPGPU-Sim.';
   await id('run-status').filter({hasText:expectedStatus}).waitFor({timeout:90000});
   const output=await id('run-output').textContent();for(const value of values)assert.ok(output.includes(value),slug+' missing '+value+' in '+output);
   if(slug==='mastery-inference-capstone'&&current.includes('BUDGET = 63'))assert.doesNotMatch(output,/Feasible: True/);
   if(slug==='mastery-inference-accounting')assert.ok(!requests.some(url=>/gpgpu-sim\.wasm|nvptx\.wasm|llvmlite\.zip|numba-.*\.whl|wasm-numba\.py|compile_kernel\.py/.test(url)), 'CPU experiment should not fetch CUDA runtime payloads');
   await page.waitForFunction(({slug,index,source})=>JSON.parse(localStorage.getItem('cuda-python-lab-v1')||'{}').results?.[slug]?.[index]?.source===source,{slug,index:lessons[slug].editorExperiment.index,source:current});
   const result=await page.evaluate(({slug,index})=>JSON.parse(localStorage.getItem('cuda-python-lab-v1')).results[slug][index],{slug,index:lessons[slug].editorExperiment.index});
   assert.equal(result.source,current);assert.equal(result.caseId,'editor-experiment');
   if(spec.mode==='cuda')assert.ok(result.launchReport?.launches?.length);else assert.ok(!result.launchReport);
  }
  await id('prediction').fill('New program note '+slug);await id('work-status').filter({hasText:'Learner work saved'}).waitFor();
  const [nb]=await Promise.all([page.waitForEvent('download'),id('download-notebook').click()]);
  const book=JSON.parse(await readFile(await nb.path(),'utf8'));assert.equal(book.cells.at(-1).source,current);
  assert.equal(book.metadata.accelerator,spec.mode==='cuda'?'GPU':undefined);
  await page.reload();await editor.waitFor();assert.equal(await id('prediction').inputValue(),'New program note '+slug);
  await id('editor-tools').evaluate(e=>e.open=true);
  await id('restore').click();await id('work-status').filter({hasText:'Learner work saved'}).waitFor();
  await id('editor-tools').evaluate(e=>e.open=true);await id('undo-restore').click();await id('work-status').filter({hasText:'Learner work saved'}).waitFor();
  await id('editor-tools').evaluate(e=>e.open=true);
  const [raw]=await Promise.all([page.waitForEvent('download'),id('download-source').click()]);assert.equal(await readFile(await raw.path(),'utf8'),current);
  await page.goto(base+modelLessonHash(slug));assert.equal(await id('prediction').inputValue(),'Earlier case note '+slug);
 }
 assert.deepEqual(errors,[]);await page.close();
});

test('canonical route inventory distinguishes the fixed first-launch program from editable lessons',{timeout:90000},async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t),page=await browser.newPage();
 let editable=0;const nonEditable=[];
 for(const [slug,l] of Object.entries(lessons)){
  await page.goto(base+'#lesson/'+slug);
  await page.getByRole('heading',{name:l.title,exact:true}).waitFor();
  const editor=page.getByRole('textbox',{name:'Python program source'});
  if(await editor.count())editable++;else nonEditable.push(slug);
 }
 assert.equal(editable,46);
 assert.deepEqual(nonEditable.sort(),['first-launch','mastery-benchmark','mastery-atomic-ordering','mastery-graph-replay','jetson-memory','jetson-edge-inference','jetson-capstone','distributed-topology'].sort());
});
test('downloaded release runs the six new experiments offline after reload',{timeout:180000},async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t),context=await browser.newContext({viewport:{width:390,height:900}});
 await context.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
 const page=await context.newPage(),id=n=>page.locator('#'+n);
 await page.goto(base+'?download=1#lesson/mastery-inference-accounting');
 await id('app-status-dialog').waitFor({state:'visible'});await id('app-status-close').click();
 await id('app-status-open').click();await id('download-update').filter({hasText:'Save offline copy'}).click();
 await id('version-status').filter({hasText:'Downloaded and ready to use offline'}).waitFor({timeout:90000});await id('app-status-close').click();
 await context.setOffline(true);
 try{
  for(const [slug,spec] of Object.entries(calculationExperiments)){
   await page.goto(base+'#lesson/'+slug);await page.reload();await page.getByRole('textbox',{name:'Python program source'}).waitFor();
   await id('run').click();await id('run-status').filter({hasText:spec.mode==='python'?'Python finished on the CPU.':'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});
   const output=await id('run-output').textContent();for(const value of checks[slug][0][0])assert.ok(output.includes(value));
  }
 }finally{await context.setOffline(false);}
});
