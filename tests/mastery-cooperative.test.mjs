import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {masteryLessons,masteryModule} from '../dist/mastery-catalog.mjs';
import {admitMastery,evaluateMastery} from '../src/mastery.mjs';
import {reductionRoute as reduction,compactionRoute as compact,cooperativeArrays,shapeKey,dtypeKey} from '../src/mastery-cooperative.mjs';
import * as staged from '../docs/curriculum-expansion/m3-batch-1/cases.mjs';
import {serveBuild,launchChromium} from './browser-support.mjs';
import {measureCompactFlow,freshRun} from './compact-experiment-support.mjs';

const routes=[reduction,compact],widths=[320,390,820,1440],themes=['light','dark'];
const evidence=process.env.CUDA138_EVIDENCE;
const sha=s=>createHash('sha256').update(s).digest('hex');
const save=async(name,data)=>{if(evidence){await mkdir(evidence,{recursive:true});await writeFile(join(evidence,name),JSON.stringify(data,null,2));}};
async function capture(page,name,element){if(evidence){await mkdir(evidence,{recursive:true});await page.locator(element).evaluate(el=>el.scrollIntoView({block:'center'}));await page.screenshot({path:join(evidence,name+'.jpg'),type:'jpeg',quality:72});}}
async function referenceSource(slug,f){
 const lab=slug.slice(8),base=await readFile(new URL('../docs/curriculum-expansion/m3-batch-1/'+lab+'.py',import.meta.url),'utf8');
 const fixture=staged.cases.find(c=>c.id===f.id&&c.lab===lab);
 return staged.program(base,fixture).replace(/^"""[\s\S]*?"""/,'"""Independent practice: fill the blank kernel body in the course task."""');
}
// Independently authored kernels with different local names and a serial
// direct combine / rank accumulator, not a replacement of the staged fixture.
function solution(slug,f){
 const bodies=slug===reduction?[
 `    tx = cuda.threadIdx.x
    idx = cuda.grid(1)
    shared = cuda.shared.array(4, dtype=int32)
    shared[tx] = values[idx] if idx < n else 0
    cuda.syncthreads()
    step = 2
    while step > 0:
        if tx < step:
            shared[tx] += shared[tx + step]
        cuda.syncthreads()
        step //= 2
    if tx == 0:
        partials[cuda.blockIdx.x] = shared[0]`,
 `    out[0] = 0
    for k in range(count):
        out[0] += partials[k]`
 ]:[
 `    tx = cuda.threadIdx.x
    idx = cuda.grid(1)
    shared = cuda.shared.array(4, dtype=int32)
    shared[tx] = flags[idx] if idx < n else 0
    cuda.syncthreads()
    step = 1
    while step < 4:
        earlier = shared[tx - step] if tx >= step else 0
        cuda.syncthreads()
        if tx >= step:
            shared[tx] += earlier
        cuda.syncthreads()
        step *= 2
    if idx < n:
        local[idx] = shared[tx]
    if tx == 3:
        totals[cuda.blockIdx.x] = shared[tx]`,
 `    idx = cuda.grid(1)
    group = cuda.blockIdx.x
    if idx < n:
        rank = local[idx]
        for k in range(group):
            rank += totals[k]
        prefix[idx] = rank`,
 `    idx = cuda.grid(1)
    if idx < n and flags[idx] == 1:
        rank = prefix[idx]
        if rank > 0 and rank <= n:
            out[rank - 1] = values[idx]`
 ];
 let i=0;const source=f.program.replace(/^    pass$/gm,()=>bodies[i++]);assert.equal(i,bodies.length);return source;
}
function wrong(slug,f,py){
 if(slug===reduction){
   const source=py.replace('    out[0] = 0\n    for k in range(count):\n        out[0] += partials[k]','    sum_value = 0\n    for k in range(count):\n        sum_value += partials[k]\n    out[0] = sum_value + 1');
   assert.notEqual(source,py);
   return {source,fields:{...f.oracle,out:[f.oracle.out[0]+1]}};
 }
 const source=py.replace('        rank = local[idx]\n        for k in range(group):\n            rank += totals[k]\n        prefix[idx] = rank','        offset = 0\n        for k in range(group):\n            offset += totals[k]\n        prefix[idx] = offset + local[idx] + 1');
 assert.notEqual(source,py);
 const prefix=f.oracle.prefix.map(v=>v+1),out=f.input.map(()=>-9999);
 f.input.forEach((v,i)=>{if(f.flags[i]===1&&prefix[i]>0&&prefix[i]<=out.length)out[prefix[i]-1]=v;});
 return {source,fields:{...f.oracle,prefix,out}};
}
function blankFields(slug,f){return {...f.oracle,...Object.fromEntries(cooperativeArrays(slug).map(name=>[name,f.oracle[name].map(()=>-9999)]))};}
const outputOf=fields=>Object.entries(fields).map(([key,v])=>key+' = '+(key.endsWith('dtype')?v:JSON.stringify(v))).join('\n');
function mockResult(slug,f,source,fields){
 const admitted=admitMastery(slug,f,source);assert.ok(!admitted.error,admitted.error);
 return {source,caseId:f.id,status:'Ran in GPGPU-Sim.',runId:'unit-only',launchReport:{runId:'unit-only',launches:admitted.launches.map((l,i)=>({...l,ordinal:i+1}))},output:outputOf(fields)};
}

test('Cooperative admission bounds, intermediate arrays, named diagnostic and exact identity',async()=>{
 assert.equal(masteryModule.lessons.length,7);
 assert.deepEqual(masteryModule.lessons.slice(-2),routes);
 const rejected=[];
 for(const slug of routes){
   const lab=slug.slice(8);
   assert.deepEqual(masteryLessons[slug].cases.map(f=>f.id),staged.cases.filter(f=>f.lab===lab).map(f=>f.id));
   for(const f of masteryLessons[slug].cases){
     const st=staged.cases.find(c=>c.lab===lab&&c.id===f.id);
     assert.deepEqual(f.oracle,staged.expected(st).oracle);assert.deepEqual(f.observed,staged.expected(st).observed);
     assert.ok(!admitMastery(slug,f,f.program).error);
     if(f.guided)assert.ok(!admitMastery(slug,f,f.guided).error);
     if(!f.challenge)continue;
     assert.equal(admitMastery(slug,f,f.program).blank,true);
     const py=solution(slug,f),bad=wrong(slug,f,py),reference=await referenceSource(slug,f);
     assert.notEqual(py,reference);assert.ok(!admitMastery(slug,f,reference).error);
     const a=admitMastery(slug,f,py);assert.ok(!a.error,a.error);assert.equal(a.blank,false);assert.equal(a.known,false);
     const result=mockResult(slug,f,py,f.oracle);
     assert.equal(evaluateMastery(slug,f,py,result).passed,true);
     assert.equal(evaluateMastery(slug,f,py,{...result,caseId:'other'}),null);
     assert.equal(evaluateMastery(slug,f,py+'\n',result),null);
     assert.equal(evaluateMastery(slug,f,py,{...result,runId:'different'}).passed,false);
     const badLaunch=structuredClone(result);badLaunch.launchReport.launches.reverse();
     assert.equal(evaluateMastery(slug,f,py,badLaunch).passed,false);
     assert.equal(evaluateMastery(slug,f,bad.source,mockResult(slug,f,bad.source,bad.fields)).passed,false);
     for(const name of cooperativeArrays(slug)){
       for(const key of [shapeKey(slug,name),dtypeKey(slug,name),name]){
         const value=key===name?f.oracle[name].map((v,i)=>i===0?v+1:v):key.endsWith('dtype')?'float32':[99];
         const evaluation=evaluateMastery(slug,f,py,mockResult(slug,f,py,{...f.oracle,[key]:value}));
         assert.equal(evaluation.passed,false);assert.match(evaluation.message,new RegExp(name+'(?: shape| dtype|\\[)'));
       }
     }
     const unsafe=slug===reduction?[
       py.replace('cuda.syncthreads()','pass'),
       py.replace('        cuda.syncthreads()','            cuda.syncthreads()'),
       py.replace('shared[tx + step]','shared[tx + step + 1]'),
       py.replace('if idx < n else 0','if idx <= n else 0'),
       py.replace('range(count)','range(count + 1)'),
       py.replace('block_sum[blocks, 4]','block_sum[blocks, 8]'),
       py.replace('tx = cuda.threadIdx.x','n = cuda.threadIdx.x'),
     ]:[
       py.replace('cuda.syncthreads()','pass'),
       py.replace('        cuda.syncthreads()','            cuda.syncthreads()'),
       py.replace('shared[tx - step]','shared[tx - step - 1]'),
       py.replace('if idx < n else 0','if idx <= n else 0'),
       py.replace('for k in range(group):','for k in range(group + 1):'),
       py.replace('if rank > 0 and rank <= n:','if rank <= n:'),
       py.replace('out[rank - 1]','out[0]'),
       py.replace('scatter[blocks, 4]','scatter[blocks, 8]'),
       py.replace('prefix[idx] = rank','prefix[idx] = 1'),
     ];
     for(const source of unsafe){assert.notEqual(source,py);const r=admitMastery(slug,f,source);assert.ok(r.error,source);rejected.push({slug,case:f.id,sourceSha256:sha(source),error:r.error,executed:false});}
   }
 }
 await save('admission-rejections.json',rejected);
});
function assertFlow(g,width){
 assert.equal(g.scrollWidth,width);assert.ok(g.task.bottom<=g.continuation.top&&g.continuation.bottom<=g.prompt.top);
 assert.ok(g.prompt.bottom<=g.prediction.top&&g.prediction.bottom<=g.source.top);
 assert.ok(g.editorToRun>=0&&g.editorToRun<=44,JSON.stringify(g));assert.ok(g.run.bottom<=g.console.top);
}
const ready=page=>page.getByRole('textbox',{name:'Python program source'}).waitFor();
const firstLesson=async(page,base)=>{await page.goto(base+'#lesson/first-value');await page.getByRole('heading',{name:'Write your first GPU value',exact:true}).waitFor();await ready(page);};
const saved=page=>page.locator('#work-status').filter({hasText:'Learner work saved'}).waitFor();
async function choose(page,slug){const f=masteryLessons[slug];await page.locator('#course-nav > summary').click();const link=page.locator('#part-programming-contents-jump');await link.waitFor({state:'visible'});await link.focus();await page.keyboard.press('Enter');await page.waitForFunction(()=>document.activeElement?.id==='contents-part-programming-title');await page.locator('#contents-mastery a[href="#lesson/'+slug+'"]').click();await page.getByRole('heading',{name:f.title,exact:true}).waitFor();await ready(page);}

test('Contents gives direct touch and keyboard access to all seven active labs, and models retain compact flow', {timeout:180000}, async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t),geometry=[],nav=[];
 for(const width of widths)for(const theme of themes){
   const page=await browser.newPage({viewport:{width,height:900},hasTouch:true,colorScheme:theme,reducedMotion:'reduce'}),id=n=>page.locator('#'+n),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.goto(base+'#course');await id('part-programming-outline-jump').waitFor();
   await capture(page,`${width}-${theme}-outline-jump`,'#part-programming-outline-jump');
   await id('part-programming-outline-jump').tap();
   assert.equal(await page.locator('.course-module').filter({has:page.getByRole('heading',{name:'Mastery labs',exact:true})}).locator('[data-progress-lesson]').count(),7);
   await capture(page,`${width}-${theme}-outline-mastery`,'.course-module:has(h3:text-is("Mastery labs")) h3');
   await firstLesson(page,base);
   if([390,820].includes(width))await capture(page,`${width}-${theme}-first-value`,'#run');
   for(const slug of masteryModule.lessons){
     await firstLesson(page,base);
     await page.locator('#course-nav > summary').tap();
     const jump=id('part-programming-contents-jump');
     await jump.waitFor({state:'visible'});
     assert.match(await jump.innerText(),/25 lessons/);
     await jump.focus();await page.keyboard.press('Enter');
     await page.waitForFunction(()=>document.activeElement?.id==='contents-part-programming-title');
     assert.equal(await id('contents-mastery').locator('.lesson-link').count(),7);
     if(slug===masteryModule.lessons[0])await capture(page,`${width}-${theme}-contents-mastery`,'#contents-mastery-title');
     const link=id('contents-mastery').locator('a[href="#lesson/'+slug+'"]');
     await link.tap();await ready(page);
     await page.getByRole('heading',{name:masteryLessons[slug].title,exact:true}).waitFor();
     assert.equal(await id('course-contents').isHidden(),true);
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
     nav.push({width,theme,slug,release:await page.locator('meta[name="gpu-release"]').getAttribute('content')});
     if(!routes.includes(slug))continue;
     assert.match(await page.locator('.lesson-context').innerText(),/Ordinary block barriers|ordinary block barrier/);
     const g=await measureCompactFlow(page);assertFlow(g,width);geometry.push({slug,width,theme,...g});
     const cells=id('mastery-coordinates').locator('button'),before=await id('source').innerText();
     await cells.first().tap();await cells.first().press('End');
     assert.equal(await cells.last().getAttribute('aria-pressed'),'true');
     assert.equal(await id('source').innerText(),before);
     assert.match(await id('mastery-coordinate').innerText(),slug===reduction?/padding zero.*writes 6/:/preceding total 2.*global prefix \[3, 4, 4\]/);
     await capture(page,`${width}-${theme}-${slug}-model`,'#mastery-model');
     await id('continue-to-prediction').tap();assert.equal(await page.locator(':focus').getAttribute('id'),'prediction');
     await capture(page,`${width}-${theme}-${slug}-flow`,'#run');
   }
   assert.deepEqual(errors,[]);await page.close();
 }
 await save('geometry.json',geometry);await save('navigation.json',nav);
});

test('Every accepted cooperative case and independent blank, wrong and correct source executes in GPGPU-Sim', {timeout:180000},async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t),records=[],freshGeometry=[],ids=new Set();
 for(const slug of routes){
   const page=await browser.newPage({viewport:{width:390,height:900},hasTouch:true,reducedMotion:'reduce'}),id=n=>page.locator('#'+n),errors=[];
   page.on('pageerror',e=>errors.push(e.message));
   await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
   await page.goto(base+'#lesson/'+slug);await ready(page);
   const editor=page.getByRole('textbox',{name:'Python program source'});
   const edit=async source=>{await editor.press('Control+a');await page.keyboard.insertText(source);await saved(page);};
   const download=async n=>{const [file]=await Promise.all([page.waitForEvent('download'),id(n).click()]);return readFile(await file.path());};
   const exports=async(f,label,source)=>{
     await id('editor-tools').evaluate(e=>e.open=true);
     const raw=await download('download-source');await id('editor-tools').evaluate(e=>e.open=false);const nbraw=await download('download-notebook'),book=JSON.parse(nbraw);
     assert.equal(raw.toString(),source);assert.equal(book.metadata.cuda_lab.case,f.id);assert.equal(book.cells.at(-1).source,source);
     if(evidence){const p=join(evidence,slug+'--'+f.id+'--'+label);await writeFile(p+'.py',raw);await writeFile(p+'.ipynb',nbraw);}
     return {sourceSha256:sha(raw),notebookSourceSha256:sha(book.cells.at(-1).source),notebookFileSha256:sha(nbraw)};
   };
   const l=masteryLessons[slug];
   for(const [index,f] of l.cases.entries()){
     await id('case').selectOption({label:f.label});await saved(page);assert.equal(await id('case').inputValue(),String(index));
     const run=async(label,source,expected,passed)=>{
       try{
         const r=await freshRun(page,slug,index,f,source,()=>id('run').tap());
         assert.ok(!ids.has(r.result.runId));ids.add(r.result.runId);const a=evaluateMastery(slug,f,source,r.result);assert.ok(a,JSON.stringify(r));assert.deepEqual(a.fields,expected);assert.equal(a.passed,passed,a.message);
         assert.equal(await id('mastery-verdict').innerText(),a.message);
         assert.equal(await id('mastery-result-rows').locator('tr').count(),cooperativeArrays(slug).reduce((n,k)=>n+f.oracle[k].length,0));
         assert.deepEqual(await id('mastery-launches').locator('li').allTextContents(),a.launches.map(l=>`${l.kernel}: grid (${l.grid.join(', ')}), block (${l.block.join(', ')}).`));
         const hashes=await exports(f,label,source);records.push({slug,fixture:f.id,label,...r,assessment:a,...hashes});await save('runs.json',records);
       }catch(e){await save('first-failure.json',{slug,case:f.id,label,source,error:String(e),stored:await page.evaluate(()=>localStorage.getItem('cuda-python-lab-v1')).catch(()=>null),output:await id('run-output').innerText().catch(()=>null)});await capture(page,'first-failure','#run-output').catch(()=>{});throw e;}
     };
     if(f.challenge){
       assert.equal(await id('mastery-model').isHidden(),true);assert.equal(await id('mastery-hint').isHidden(),true);
       await id('complete').check();await saved(page);assert.doesNotMatch(await id('mastery-verdict').innerText(),/passed/);
       await capture(page,slug+'--'+f.id+'--blank','#source');
       await run('blank',f.program,blankFields(slug,f),false);
       assert.ok(await id('mastery-hint').isVisible());
       const reference=await referenceSource(slug,f);await edit(reference);await run('staged-reference',reference,f.oracle,true);
       const py=solution(slug,f),bad=wrong(slug,f,py);assert.notEqual(py,reference);
       await edit(bad.source);assert.ok(await id('mastery-result-table').isHidden());await run('wrong',bad.source,bad.fields,false);
       if(slug===compact&&f.id==='held-out-all-discarded')assert.match(await id('mastery-verdict').innerText(),/prefix\[0\]: expected 0, actual 1/);
       await edit(py);await run('independent-correct',py,f.oracle,true);
       if(index===l.cases.findIndex(c=>c.challenge)){
         for(const width of widths)for(const theme of themes){await page.setViewportSize({width,height:900});await page.emulateMedia({colorScheme:theme});const g=await measureCompactFlow(page);assertFlow(g,width);assert.ok(g.output);assert.ok(await id('mastery-result-table').evaluate(e=>e.scrollWidth<=e.clientWidth+1));freshGeometry.push({slug,fixture:f.id,width,theme,...g});await capture(page,`${width}-${theme}-${slug}-result`,'#mastery-feedback');}
         await page.setViewportSize({width:390,height:900});await page.emulateMedia({colorScheme:'light'});
       }
       await id('editor-tools').evaluate(e=>e.open=true);await id('restore').click();await saved(page);assert.ok(await id('mastery-result-table').isHidden());
       await id('editor-tools').evaluate(e=>e.open=true);await id('undo-restore').click();await saved(page);
       await page.reload();await id('mastery-verdict').filter({hasText:'Independent case passed'}).waitFor();
       const unsafe=slug===reduction?py.replace('shared[tx + step]','shared[tx + step + 1]'):py.replace('out[rank - 1]','out[0]');
       await edit(unsafe);await id('run').click();await id('run-status').filter({hasText:'Program not run'}).waitFor();
       assert.ok(await id('mastery-result-table').isHidden());await id('mastery-review-patterns').click();assert.equal(await page.locator(':focus').evaluate(e=>e.parentElement.id),'mastery-supported');
       await edit(py);await id('prediction').fill('Prediction '+f.id);await saved(page);
     }else if(f.guided){
       await id('task-action').waitFor();
       await id('task-line').click();
       await edit(f.guided);await run('guided-negative',f.guided,f.observed,false);await capture(page,slug+'--'+f.id+'--negative','#mastery-feedback');
     }else await run('worked',f.program,f.oracle,true);
   }
   const first=l.cases.find(f=>f.challenge);await id('case').selectOption({label:first.label});await saved(page);assert.equal(await id('prediction').inputValue(),'Prediction '+first.id);
   await exports(first,'revisited',solution(slug,first));
   assert.deepEqual(errors,[]);await page.close();
 }
 await save('fresh-geometry.json',freshGeometry);
});

test('Saved offline course retains every mastery Contents route, actual cooperative execution and learner work', {timeout:180000},async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t),context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true});
 await context.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
 const page=await context.newPage(),id=n=>page.locator('#'+n);
 await page.goto(base+'?download=1#lesson/first-value');await ready(page);
 await id('app-status-dialog').waitFor({state:'visible'});await id('app-status-close').click();await id('app-status-open').click();await id('download-update').filter({hasText:'Save offline copy'}).click();await id('version-status').filter({hasText:'Downloaded and ready to use offline'}).waitFor({timeout:90000});await id('app-status-close').click();
 await id('prediction').fill('Saved before going offline');await saved(page);
 const release=await page.locator('meta[name="gpu-release"]').getAttribute('content');
 const records=[],nav=[];
 await context.setOffline(true);
 try{
   await page.reload();await ready(page);assert.equal(await id('prediction').inputValue(),'Saved before going offline');
   for(const width of widths)for(const slug of masteryModule.lessons){
     await page.setViewportSize({width,height:900});await firstLesson(page,base);await choose(page,slug);await page.reload();await ready(page);
     assert.equal(await page.locator('meta[name="gpu-release"]').getAttribute('content'),release);
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);nav.push({width,slug,release});
     if(width===390&&routes.includes(slug)){const f=masteryLessons[slug].cases[0],r=await freshRun(page,slug,0,f,f.program);assert.deepEqual(evaluateMastery(slug,f,f.program,r.result).fields,f.oracle);records.push({slug,...r});}
   }
 }finally{await context.setOffline(false);}
 await save('offline-runs.json',records);await save('offline-navigation.json',nav);
});

test('Cooperative recovery exports and retries exact independent source',async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t),records=[];
 for(const slug of routes){
   const page=await browser.newPage(),id=n=>page.locator('#'+n);
   await page.goto(base+'#lesson/'+slug);await ready(page);
   const l=masteryLessons[slug],index=l.cases.findIndex(f=>f.challenge),f=l.cases[index],source=solution(slug,f),editor=page.getByRole('textbox',{name:'Python program source'});
   await id('case').selectOption({label:f.label});await saved(page);
   await page.evaluate(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='cuda-python-lab-v1')throw new DOMException('Injected quota failure','QuotaExceededError');return original.call(this,key,value);};window.enableWrites=()=>Storage.prototype.setItem=original;});
   await editor.press('Control+a');await page.keyboard.insertText(source);await id('prediction').fill('Recovery '+slug);
   await id('work-status').filter({hasText:'could not be saved'}).waitFor();
   const download=async n=>{const [file]=await Promise.all([page.waitForEvent('download'),id(n).click()]);return readFile(await file.path(),'utf8');};
   const backup=JSON.parse(await download('export-work'));assert.equal(backup.tab.programs[slug][index],source);assert.equal(backup.tab.caseAnswers[slug][f.id],'Recovery '+slug);
   await page.evaluate(()=>window.enableWrites());await id('retry-save').click();await saved(page);await page.reload();await ready(page);
   assert.equal(await id('prediction').inputValue(),'Recovery '+slug);
   await id('editor-tools').evaluate(e=>e.open=true);assert.equal(await download('download-source'),source);
   records.push({slug,case:f.id,source,backup,restoredPrediction:await id('prediction').inputValue()});await page.close();
 }
 await save('recovery.json',records);
});
