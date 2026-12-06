import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {lessons} from '../src/course.mjs';
import {standaloneProgram} from '../src/host-program.mjs';
import {variant} from '../src/guided-experiments.mjs';
import {makeNotebook} from '../src/notebook.mjs';
import {supportedTransfers} from '../src/transfer-model.mjs';
import {serveBuild,launchChromium,reviewPreparation,reviewStrideConfiguration,selectMemoryCase,memorySlugs} from './browser-support.mjs';

const outDir=process.env.CUDA118_EVIDENCE_DIR;
const hash=s=>createHash('sha256').update(s).digest('hex');
const slugs=['grid-stride','transfers','coalescing','divergence'];


test('current notebook questions name the exact transfer policy and divergence print',async()=>{
  for(const slug of ['transfers','divergence']){
    const lesson=lessons[slug],kernel=await readFile(new URL('../src/kernels/'+slug+'.py',import.meta.url),'utf8');
    for(const fixture of lesson.cases){
      const starter=standaloneProgram(kernel,fixture);
      const book=source=>makeNotebook({slug,lesson,kernel,source,fixture,runtime:''});
      const intro=source=>book(source).cells[0].source;
      assert.equal(book(starter).cells[4].source.split('\n').slice(1).join('\n'),starter);
      if(slug==='transfers'){
        for(const p of supportedTransfers(starter,fixture).values()){
          const markdown=intro(p.source);
          assert.match(markdown,/Starter case \(reference only\)/);
          if(p.format==='counts'){
            assert.ok(markdown.includes(p.launches+' '+(p.launches===1?'launch':'launches')));
            assert.match(markdown,/printed by this program.*inspect the printed byte counts yourself/);
            assert.ok(markdown.includes(p.policy==='every'?'Copy on every launch':'Keep data on the GPU'));
          }else if(p.format==='sizes')assert.match(markdown,/three printed array sizes/);
        }
        assert.match(intro(starter+'# custom\n'),/Custom Python.*edited program print/s);
      }else{
        assert.match(intro(starter),/starter prints the array, not per-block counts/);
        assert.match(intro(variant(starter,['counts'])),/printed negative counts for Blocks 0 and 1/);
        assert.match(intro(starter+'# custom\n'),/open program differs/);
      }
    }
  }
});

test('Lessons 3–6: actual diagnosis and correction runs, source-linked exports, and held-out safe edits', {timeout:240000}, async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t);
  const records=[];
  if(outDir)await mkdir(outDir,{recursive:true});
  for(const slug of slugs){
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,colorScheme:'light',reducedMotion:'reduce'});
    const id=name=>page.locator('#'+name),editor=page.getByRole('textbox',{name:'Python program source'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
    await page.goto(url+'#investigate/'+slug);
    if(memorySlugs.includes(slug))await selectMemoryCase(page,0);
    if(slug==='grid-stride')await reviewStrideConfiguration(page,true);
    const kernel=await readFile(new URL('../src/kernels/'+slug+'.py',import.meta.url),'utf8');
    let index=0, fixture=lessons[slug].cases[0], previousId;
    const starter=()=>standaloneProgram(kernel,fixture);
    const saved=()=>id('work-status').filter({hasText:'Learner work saved'}).waitFor();
    async function download(name){
      const [d]=await Promise.all([page.waitForEvent('download'),id(name).click()]);
      return readFile(await d.path(),'utf8');
    }
    async function source(){
      await id('editor-tools').evaluate(el=>el.open=true);
      const py=await download('download-source');
      await id('editor-tools').evaluate(el=>el.open=false);
      return py;
    }
    async function edit(code){
      await editor.press('Control+a');await page.keyboard.insertText(code);await saved();
    }
    async function choose(n){if(memorySlugs.includes(slug))await selectMemoryCase(page,n);else await id('case').selectOption(String(n));index=n;fixture=lessons[slug].cases[n];previousId=undefined;await saved();}
    function expectValues(multiplier){
      if(slug==='grid-stride')return Array.from({length:fixture.scalars.n},(_,i)=>(i+1)*(multiplier??2));
      if(slug==='transfers')return Array.from({length:fixture.scalars.n},(_,i)=>1+(multiplier??1.5)*i/2);
      if(slug==='coalescing'){
        const {rows,cols}=fixture.scalars;
        return Array.from({length:cols},(_,c)=>Array.from({length:rows},(_,r)=>r*cols+c+1));
      }
      const values=Array.from({length:64},(_,i)=>(i+1)*(i%2?1:-1));
      if(index===1)values.sort((a,b)=>(a>0)-(b>0)); // stable sign partition
      return values.map(x=>x<0?x*(multiplier??0.25):x);
    }
    async function run(label,expected,extra,exported=false){
      const py=await source();
      assert.equal(await id('case').inputValue(),String(index),slug+' / '+label);
      await id('run').click();
      await page.waitForFunction(({slug,index,py,previousId})=>{
        const r=JSON.parse(localStorage.getItem('cuda-python-lab-v1'))?.results?.[slug]?.[index];
        return r?.source===py&&r.runId!==previousId&&r.status==='Ran in GPGPU-Sim.';
      },{slug,index,py,previousId},{timeout:90000});
      const result=await page.evaluate(({slug,index})=>JSON.parse(localStorage.getItem('cuda-python-lab-v1')).results[slug][index],{slug,index});
      previousId=result.runId;
      assert.equal(result.caseId,fixture.id);assert.equal(result.launchReport.runId,result.runId);
      const [line,...rest]=result.output.split('\n');
      assert.deepEqual(JSON.parse(line.slice(6)),expected,label);
      if(extra!==undefined)assert.deepEqual(rest,extra,label);
      if(exported){
        const raw=await download('download-notebook'),book=JSON.parse(raw);
        assert.equal(book.cells[4].source.split('\n').slice(1).join('\n'),py);
        if(outDir){await writeFile(join(outDir,slug+'-'+label+'.ipynb'),raw);await writeFile(join(outDir,slug+'-'+label+'.py'),py);}
        if(memorySlugs.includes(slug))assert.ok(book.cells[3].source.includes(fixture.label));
      }
      records.push({slug,label,sourceSha256:hash(py),result,expected,extra});
      if(outDir)await writeFile(join(outDir,'runs.json'),JSON.stringify(records,null,2));
      if(outDir){
        await id('console-title').evaluate(el=>el.scrollIntoView({block:'start'}));
        await page.screenshot({path:join(outDir,slug+'-'+label+'.jpg'),type:'jpeg',quality:80});
      }
      return result;
    }
    await id('prediction').fill('Predict first, then compare with the full output.');await saved();
    await run('starter',expectValues(),[]);
    if(slug==='grid-stride'){
      await id('stride-width').selectOption('4');await id('stride-apply').click();await saved();
      await run('eight',expectValues(),[]);
      await id('stride-kind').selectOption('count');await id('stride-rule').selectOption('block');await id('stride-apply').click();await saved();
      await run('duplicate-counter',Array.from({length:35},(_,i)=>i<4?1:2),[],true);
      await id('stride-rule').selectOption('grid');await id('stride-apply').click();await saved();
      await run('corrected-counter',Array(35).fill(1),[],true);
      await edit((await source())+'\nprint(actual.shape, actual.dtype)\n');
      await run('counter-type',Array(35).fill(1),['(35,) int32']);
      await choose(2);
      await edit(starter().replace('kernel[2, 8]','kernel[3, 4]')+'\nprint(actual.shape, actual.dtype)\n');
      await run('held-out',expectValues(),['(7,) float32']);
      assert.ok(await id('stride-unavailable').isVisible());
    }else if(slug==='transfers'){
      await edit(variant(starter(),['bytes']));
      await run('sizes',expectValues(),['132 132 132']);
      for(const [policy,copies] of [['every',2],['resident',1]]){
        const prepared=[...supportedTransfers(starter(),fixture).values()].find(p=>p.launches===2&&p.policy===policy);
        await edit(prepared.source);
        const r=await run(policy,expectValues(),['logical bytes = '+264*copies+' '+132*copies],true);
        const trace=r.executionTrace;assert.equal(trace.complete,true);
        const events=trace.events;assert.equal(events.filter(e=>e.kind==='launch').length,2);
        assert.equal(events.filter(e=>['toDevice','uploadRequest'].includes(e.kind)).reduce((n,e)=>n+e.bytes,0),264*copies);
        assert.equal(events.filter(e=>e.kind==='readRequest').reduce((n,e)=>n+e.bytes,0),132*copies);
        const file=JSON.parse(await download('copy-trace-export'));
        assert.equal(file.metadata.sourceSha256,hash(r.source));assert.equal(file.metadata.runId,r.runId);assert.equal(file.metadata.caseId,fixture.id);
        if(outDir)await writeFile(join(outDir,'transfers-'+policy+'-trace.json'),JSON.stringify(file,null,2));
      }
      await page.context().setOffline(true);
      try{
        const offline=await run('resident-offline',expectValues(),['logical bytes = 264 132'],true);
        assert.equal(offline.executionTrace.events[0].kind,'runtimeReuse');
        assert.equal(JSON.parse(await download('copy-trace-export')).metadata.runId,offline.runId);
      }finally{await page.context().setOffline(false);}
      await page.reload();await id('copy-observation').waitFor();
      await edit(starter());assert.equal(await id('copy-observation').isVisible(),false);
      assert.equal(await id('prediction').inputValue(),'Predict first, then compare with the full output.');
      await choose(1);await edit(variant(starter(),['bytes']));await run('short-sizes',expectValues(),['32 32 32']);
      await edit(starter().replace('np.float32(2.5)','np.float32(3.0)')+'\nprint(actual.shape, actual.dtype)\n');
      await run('held-out',expectValues(2),['(8,) float32']);
      assert.equal(await id('memory-observed').isVisible(),false);
    }else if(slug==='coalescing'){
      await edit(variant(starter(),['column']));
      await run('slice',expectValues(),['[1. 2. 3. 4. 5. 6. 7. 8.]'],true);
      await choose(1);await run('edge',expectValues(),[]);
      await edit(starter().replace('kernel[(2, 2), (8, 4)]','kernel[(3, 3), (5, 2)]')+'\nprint(actual.shape, actual.dtype)\n');
      // A different sufficient launch is held out from the authored model.
      assert.match(await source(),/kernel\[\(3, 3\), \(5, 2\)\]/);
      await run('held-out',expectValues(),['(13, 5) float32']);
      assert.ok(await page.locator('.memory-worked').isVisible());assert.equal(await id('memory-observed').isVisible(),false);
    }else{
      await edit(variant(starter(),['counts']));await run('alternating-count',expectValues(),['16 16'],true);
      await choose(1);await run('grouped',expectValues(),[]);
      await edit(variant(starter(),['counts']));await run('grouped-count',expectValues(),['32 0'],true);
      await edit(starter().replace('x * 0.25','x * 0.5')+'\nprint(actual.shape, actual.dtype)\n');
      await run('held-out',expectValues(0.5),['(64,) float32']);
      assert.ok(await page.locator('.memory-worked').isVisible());assert.equal(await id('memory-observed').isVisible(),false);
    }
    assert.deepEqual(errors,[]);await page.close();
  }
  if(outDir)await writeFile(join(outDir,'runs.json'),JSON.stringify(records,null,2));
});

test('Lesson 1 interaction reference and Lessons 3–6: responsive task, model and keyboard checks', {timeout:180000},async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t);
  const records=[];
  for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
    const page=await browser.newPage({viewport:{width,height:900},colorScheme:theme,hasTouch:true,reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    for(const [i,slug] of ['first-value',...slugs].entries()){
      await page.goto(url+(slug==='grid-stride'?'#investigate/':'#lesson/')+slug);
      if(slug==='grid-stride')await reviewStrideConfiguration(page,true);
      const id=n=>page.locator('#'+n);
      const target=i===0?id('trace-title'):memorySlugs.includes(slug)?page.locator('.memory-worked'):id('stride-proposal');
      await target.waitFor();
      assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),theme);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      await target.evaluate(el=>el.scrollIntoView({block:'start'}));
      if(outDir)await page.screenshot({path:join(outDir,`${width}-${theme}-${slug}.jpg`),type:'jpeg',quality:78});
      let control;
      if(slug==='first-value'){assert.equal(await page.locator('.relationship-example button').count(),0);records.push({width,theme,slug,heading:await page.locator('h1').innerText(),visibleText:await target.innerText()});continue;}
      if(memorySlugs.includes(slug)){assert.equal(await target.locator('button,select,summary').count(),0);records.push({width,theme,slug,heading:await page.locator('h1').innerText(),visibleText:await target.innerText()});continue;}
      if(slug==='grid-stride')control=id('stride-array').locator('[data-index="7"]');
      await control.scrollIntoViewIfNeeded();await control.tap();await control.focus();
      const before=await page.evaluate(()=>scrollY);
      await control.press('Enter');
      assert.equal(await control.getAttribute('aria-pressed'),'true');
      assert.equal(await control.evaluate(el=>el===document.activeElement),true);
      assert.equal(await page.evaluate(()=>scrollY),before);
      if(outDir)await page.screenshot({path:join(outDir,`${width}-${theme}-${slug}-model.jpg`),type:'jpeg',quality:78});
      const heading=await page.locator('h1').innerText();
      const visibleText=await target.innerText();
      records.push({width,theme,slug,heading,visibleText});
    }
    assert.deepEqual(errors,[]);await page.close();
  }
  if(outDir)await writeFile(join(outDir,'responsive.json'),JSON.stringify(records,null,2));
});
