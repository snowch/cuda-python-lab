import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {lessons} from '../src/course.mjs';
import {standaloneProgram} from '../src/host-program.mjs';
import {variant} from '../src/guided-experiments.mjs';
import {makeNotebook} from '../src/notebook.mjs';
import {serveBuild,launchChromium,reviewPreparation} from './browser-support.mjs';
import {measureCompactFlow,compactTasks} from './compact-experiment-support.mjs';

const dir=process.env.CUDA124_EVIDENCE_DIR;
const slugs=['reduction','histogram','scan','tiled-transpose'];
const refs={reduction:'reduction-experiment',histogram:'histogram-experiment',scan:'scan-experiment','tiled-transpose':'tile-title'};
const hash=s=>createHash('sha256').update(s).digest('hex');
const kernelOf=slug=>readFile(new URL('../src/kernels/'+slug+'.py',import.meta.url),'utf8');
async function freshRun(page,slug,index,fixture,py,activate=()=>page.locator('#run').click()){
  const read=({slug,index})=>JSON.parse(localStorage.getItem('cuda-python-lab-v1')||'{}')?.results?.[slug]?.[index]??null;
  const previous=await page.evaluate(read,{slug,index});
  const previousId=previous?.runId??null;
  await activate();
  await page.waitForFunction(({slug,index,py,previousId,caseId})=>{
    const r=JSON.parse(localStorage.getItem('cuda-python-lab-v1')||'{}')?.results?.[slug]?.[index];
    return r?.source===py&&r.caseId===caseId&&typeof r.runId==='string'&&r.runId.length>0
      &&r.runId!==previousId&&r.status==='Ran in GPGPU-Sim.';
  },{slug,index,py,previousId,caseId:fixture.id},{timeout:90000});
  const result=await page.evaluate(read,{slug,index});
  assert.equal(result.source,py);
  assert.equal(result.caseId,fixture.id);
  assert.ok(result.runId&&result.runId!==previousId);
  assert.equal(result.launchReport.runId,result.runId);
  await page.waitForFunction(({status,output})=>{
    const statusEl=document.querySelector('#run-status'),out=document.querySelector('#run-output');
    return statusEl?.textContent===status&&out?.textContent===output&&!out.hidden;
  },{status:result.status,output:result.output});
  const visibleStatus=await page.locator('#run-status').textContent(),visibleOutput=await page.locator('#run-output').textContent();
  assert.equal(visibleStatus,result.status);assert.equal(visibleOutput,result.output);
  return {result,previousId,visibleStatus,visibleOutput};
}
test('Notebook prediction distinguishes current plain/atomic and actual padded/printed variants',async()=>{
  for(const slug of ['histogram','tiled-transpose']){
    const lesson=lessons[slug],kernel=await kernelOf(slug);
    for(const fixture of lesson.cases){
      const starter=standaloneProgram(kernel,fixture);
      const book=source=>makeNotebook({slug,lesson,kernel,source,fixture,runtime:''});
      for(const edits of slug==='histogram'?[[],['plain']]:[[],['coordinate'],['unpad'],['coordinate','unpad']]){
        const source=variant(starter,edits),n=book(source);
        assert.equal(n.cells[4].source.split('\n').slice(1).join('\n'),source);
        const intro=n.cells[0].source;
        if(slug==='histogram'){
          assert.match(intro,edits.length?/no single result is guaranteed/:/four atomic counts/);
          assert.ok(n.cells.some(c=>/Predict after restoring the atomic update.*all four corrected counts/s.test(c.source)));
        }else{
          assert.ok(intro.includes('PADDING = '+(edits.includes('unpad')?0:1)));
          assert.match(intro,edits.includes('coordinate')?/additional printed out\[0, 2\]/:/prints the matrix only/);
        }
      }
      assert.match(book(starter+'# custom\n').cells[0].source,/edited program (?:to )?print/);
    }
  }
});

test('Lessons 7–10 actual full arrays, safe diagnosis and correction, exact source exports, held-out edits', {timeout:360000},async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t),records=[];
  if(dir)await mkdir(dir,{recursive:true});
  for(const slug of slugs){
    const lesson=lessons[slug],kernel=await kernelOf(slug);
    const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
    await page.goto(url+'#lesson/'+slug);
    const id=n=>page.locator('#'+n),editor=page.getByRole('textbox',{name:'Python program source'});
    let index=0,fixture=lesson.cases[0];
    const starter=()=>standaloneProgram(kernel,fixture);
    const saved=()=>id('work-status').filter({hasText:'Learner work saved'}).waitFor();
    async function download(n){const [d]=await Promise.all([page.waitForEvent('download'),id(n).click()]);return readFile(await d.path(),'utf8');}
    async function source(){await id('editor-tools').evaluate(e=>e.open=true);const py=await download('download-source');await id('editor-tools').evaluate(e=>e.open=false);return py;}
    async function edit(py){await editor.press('Control+a');await page.keyboard.insertText(py);await saved();}
    async function choose(n){await id('case').selectOption(String(n));index=n;fixture=lesson.cases[n];await saved();
      if(slug==='scan'&&n===1)assert.match(await id('prediction-prompt').innerText(),/out\[12\]/);
      if(slug==='tiled-transpose'&&n===0)assert.doesNotMatch(await id('prediction-prompt').innerText(),/out\[12, 10\]/);
    }
    async function restore(){await id('editor-tools').evaluate(e=>e.open=true);await id('restore').click();await saved();}
    const prefix=xs=>xs.map((_,i)=>xs.slice(0,i+1).reduce((a,b)=>a+b,0));
    const trans=()=>Array.from({length:fixture.scalars.cols},(_,c)=>Array.from({length:fixture.scalars.rows},(_,r)=>r*fixture.scalars.cols+c+1));
    async function run(label,expected,extra=[],exported=false){
      const py=await source();
      const {result,previousId,visibleStatus,visibleOutput}=await freshRun(page,slug,index,fixture,py);
      const [line,...rest]=result.output.split('\n'),actual=JSON.parse(line.slice(line.indexOf(' = ')+3));
      if(expected!==null)assert.deepEqual(actual,expected,label);
      else {assert.equal(actual.length,4);assert.ok(actual.every(Number.isInteger));} // a race observation, not an oracle
      assert.deepEqual(rest,extra,label);
      records.push({slug,label,sourceSha256:hash(py),result,expected,actual,extra,previousId,visibleStatus,visibleOutput});
      if(dir)await writeFile(join(dir,'runs.json'),JSON.stringify(records,null,2));
      if(exported){
        const raw=await download('download-notebook'),book=JSON.parse(raw);
        assert.equal(book.cells[4].source.split('\n').slice(1).join('\n'),py);
        if(slug==='histogram')assert.match(book.cells[0].source,label==='plain'?/no single result is guaranteed/:/four atomic counts/);
        if(slug==='tiled-transpose')assert.match(book.cells[0].source,label==='unpad'?/PADDING = 0.*additional printed/s:/PADDING = 1.*additional printed/s);
        if(dir){await writeFile(join(dir,slug+'-'+label+'.ipynb'),raw);await writeFile(join(dir,slug+'-'+label+'.py'),py);}
      }
      if(dir){await id('console-title').evaluate(e=>e.scrollIntoView({block:'start'}));await page.screenshot({path:join(dir,slug+'-'+label+'.jpg'),type:'jpeg',quality:72});}
      return result;
    }
    await id('prediction').fill('Predict before running; compare all values.');await saved();
    if(slug==='reduction'){
      await run('starter',[36,100]);await choose(1);await run('tail',[36,100,54]);
      await edit(starter().replace('else 0.0','else 1.0'));
      await id('reduction-model').waitFor({state:'hidden'});
      await run('wrong-neutral',[36,100,59],[],true);
      await page.reload();assert.match(await source(),/else 1.0/);
      await restore();await run('corrected',[36,100,54]);
      await choose(2);await run('wide-held-out',[528,252]);
    }else if(slug==='histogram'){
      await run('balanced',[8,8,8,8]);await choose(1);await run('hot',[0,0,32,0]);
      await edit(variant(starter(),['plain']));await run('plain',null,[],true);
      await restore();await run('restored',[0,0,32,0],[],true);
      const tokens=[2,0,2,3,0,2];
      await edit(standaloneProgram(kernel,{...fixture,scalars:{n:6},buffers:{...fixture.buffers,tokens:{...fixture.buffers.tokens,values:tokens,shape:[6]}}}));
      await id('histogram-map').waitFor({state:'hidden'});await run('held-out',[2,0,3,1]);
    }else if(slug==='scan'){
      await run('flags',[1,1,2,3,3,3,4]);
      const flags=fixture.buffers.values.values;
      await edit(starter().replace('distance *= 2','distance *= 4'));
      await id('scan-model').waitFor({state:'hidden'});
      await run('skipped-distance',flags.map((_,i)=>[i,i-1,i-4,i-5].reduce((s,j)=>s+(flags[j]??0),0)),[],true);
      await restore();await run('corrected',[1,1,2,3,3,3,4]);
      await page.context().setOffline(true);
      try{await run('offline',[1,1,2,3,3,3,4]);}finally{await page.context().setOffline(false);}
      await choose(1);await run('weights',prefix(fixture.buffers.values.values));
      await choose(0);
      const xs=[1,0,1,0,1];
      await edit(standaloneProgram(kernel,{...fixture,scalars:{n:5},buffers:{...fixture.buffers,values:{...fixture.buffers.values,values:xs,shape:[5]},out:{...fixture.buffers.out,values:Array(5).fill(0),shape:[5]}}}));
      await run('held-out',prefix(xs));
    }else{
      await run('square',trans());
      await edit(variant(starter(),['coordinate']));await run('coordinate',trans(),['17.0'],true);
      await edit(variant(starter(),['coordinate','unpad']));await run('unpad',trans(),['17.0'],true);
      await choose(1);await restore();await run('edge',trans());
      const f=structuredClone(fixture);f.buffers.values.values[0]=777;
      const expected=trans();expected[0][0]=777;
      await edit(standaloneProgram(kernel,f));await id('tile-model').waitFor({state:'hidden'});await run('held-out',expected);
      await restore();await id('editor-tools').evaluate(e=>e.open=true);await id('undo-restore').click();await saved();
      await reviewPreparation(page);await id('guided-task').selectOption('edges');await reviewPreparation(page);await id('prepare-task').click();await saved();
      await reviewPreparation(page);await id('undo-prepare').click();await saved();
      await id('tile-model').waitFor({state:'hidden'});
      await choose(0);assert.match(await id('prediction-prompt').innerText(),/out\[0, 2\]/);
    }
    assert.deepEqual(errors,[]);await page.close();
  }
});

test('Lessons 7–10 responsive model and task inspection', {timeout:180000},async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t),records=[];
  for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
    const page=await browser.newPage({viewport:{width,height:900},colorScheme:theme,hasTouch:true,reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    for(const slug of ['first-value',...slugs]){
      await page.goto(url+'#lesson/'+slug);
      const id=n=>page.locator('#'+n),target=id(refs[slug]??'trace-title');
      await target.waitFor();
      assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),theme);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      await target.evaluate(e=>e.scrollIntoView({block:'start'}));
      if(dir)await page.screenshot({path:join(dir,width+'-'+theme+'-'+slug+'.jpg'),type:'jpeg',quality:72});
      if(slug==='tiled-transpose')await id('tile-owner-check').locator('summary').click();
      const control=slug==='first-value'?page.getByRole('button',{name:'Next walkthrough step',exact:true}):
        id({reduction:'reduction-blocks',histogram:'histogram-tokens',scan:'scan-lanes','tiled-transpose':'tile-input'}[slug]).locator('[data-index="1"]');
      await control.scrollIntoViewIfNeeded();await control.tap();await control.focus();
      const before=await page.evaluate(()=>scrollY);
      await control.press('Enter');
      if(slug!=='first-value')assert.equal(await control.getAttribute('aria-pressed'),'true');
      assert.equal(await control.evaluate(e=>e===document.activeElement),true);
      assert.equal(await page.evaluate(()=>scrollY),before);
      if(dir)await page.screenshot({path:join(dir,width+'-'+theme+'-'+slug+'-model.jpg'),type:'jpeg',quality:72});
      const bounds=await control.boundingBox();
      records.push({width,theme,slug,visibleText:await target.innerText(),selectedControl:{width:bounds.width,height:bounds.height},name:await control.getAttribute('aria-label')});
    }
    assert.deepEqual(errors,[]);await page.close();
  }
  if(dir)await writeFile(join(dir,'responsive.json'),JSON.stringify(records,null,2));
});

const correctionDir=process.env.CUDA124_CORRECTION_DIR;
function compactAssertions(g,width){
  assert.equal(g.scrollWidth,width);
  assert.ok(g.task&&g.continuation&&g.prompt&&g.prediction&&g.source&&g.run&&g.console);
  assert.ok(g.task.bottom<=g.continuation.top&&g.continuation.bottom<=g.prompt.top);
  assert.ok(g.prompt.bottom<=g.prediction.top&&g.prediction.bottom<=g.source.top);
  assert.ok(g.editorToRun>=0&&g.editorToRun<=44,'Run must follow the editor locally: '+g.editorToRun);
  assert.ok(g.run.bottom<=g.console.top);
  assert.ok(g.continuation.height>=44);
}
test('Compact task to Run layout at all widths, both themes and disclosure states', {timeout:180000},async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t),records=[];
  if(correctionDir)await mkdir(correctionDir,{recursive:true});
  for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
    const page=await browser.newPage({viewport:{width,height:900},colorScheme:theme,hasTouch:true,reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    for(const [slug,task] of Object.entries(compactTasks)){
      await page.goto(url+'#lesson/'+slug);await page.locator('#source .cm-content').waitFor();
      const measure=async state=>{
        const g=await measureCompactFlow(page);compactAssertions(g,width);
        records.push({slug,width,theme,state,...g});return g;
      };
      const initial=await measure('initial');assert.equal(initial.disclosure,false);
      await page.locator('#program-options summary').click();
      await page.locator('#guided-task').selectOption(task);
      await page.locator('#work-status').filter({hasText:'Learner work saved'}).waitFor();
      const open=await measure('selected-task-open');assert.equal(open.selectedTask,task);assert.equal(open.disclosure,true);
      await page.locator('#program-options summary').click();
      const closed=await measure('selected-task-closed');assert.equal(closed.disclosure,false);
      assert.equal(closed.taskText,open.taskText);
      assert.equal(await page.locator('#task-action').isVisible(),true);
      assert.equal(await page.locator('#task-line').isVisible(),true);
      if(correctionDir&&((width===320&&theme==='dark')||(width===390&&theme==='light')||(width===820&&theme==='dark')||(width===1440&&theme==='light'))){
        await page.locator('#task-action').evaluate(e=>e.scrollIntoView({block:'start'}));
        await page.screenshot({path:join(correctionDir,width+'-'+theme+'-'+slug+'-task.jpg'),type:'jpeg',quality:72});
      }
      const continuation=page.locator('#continue-to-prediction');
      if(width<=390)await continuation.tap();else await continuation.press('Enter');
      assert.equal(await page.locator(':focus').getAttribute('id'),'prediction');
      const prompt=await page.locator('#prediction-prompt').boundingBox();
      assert.ok(prompt.y>=0&&prompt.y+prompt.height<=900,'question remains visible after continuation');
      if(correctionDir){
        await page.screenshot({path:join(correctionDir,width+'-'+theme+'-'+slug+'-prediction.jpg'),type:'jpeg',quality:72});
        await page.locator('#run').evaluate(e=>e.scrollIntoView({block:'center'}));
        await page.screenshot({path:join(correctionDir,width+'-'+theme+'-'+slug+'-run.jpg'),type:'jpeg',quality:72});
      }
    }
    assert.deepEqual(errors,[]);await page.close();
  }
  if(correctionDir)await writeFile(join(correctionDir,'geometry.json'),JSON.stringify(records,null,2));
});

test('Compact named task journeys and fresh selected-case result after revisit, restore and offline', {timeout:180000},async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t),records=[],geometry=[];
  for(const [slug,task] of Object.entries(compactTasks)){
    const lesson=lessons[slug],kernel=await kernelOf(slug);
    const page=await browser.newPage({viewport:{width:390,height:900},hasTouch:true,reducedMotion:'reduce',colorScheme:'light'});
    const id=n=>page.locator('#'+n),editor=page.getByRole('textbox',{name:'Python program source'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
    await page.goto(url+'#lesson/'+slug);
    await id('program-options').locator('summary').tap();await id('guided-task').selectOption(task);
    await id('program-options').locator('summary').tap();
    const index=Number(await id('case').inputValue()),fixture=lesson.cases[index];
    assert.equal(fixture.id,({reduction:'tail-19',histogram:'hot',scan:'weights','tiled-transpose':'edges'})[slug]);
    const saved=()=>id('work-status').filter({hasText:'Learner work saved'}).waitFor();
    const note='Predict '+fixture.label+' before running; compare all outputs.';
    await id('continue-to-prediction').tap();await id('prediction').fill(note);await saved();
    const source=standaloneProgram(kernel,fixture);
    const expected=slug==='reduction'?[36,100,54]:slug==='histogram'?[0,0,32,0]:
      slug==='scan'?[2,6,6,9,10,15,15,15,16,18,21,25,26]:
      Array.from({length:fixture.scalars.cols},(_,c)=>Array.from({length:fixture.scalars.rows},(_,r)=>r*fixture.scalars.cols+c+1));
    async function run(label,i,f,py,values,activate){
      const r=await freshRun(page,slug,i,f,py,activate);
      assert.deepEqual(JSON.parse(r.result.output.split(' = ')[1]),values);
      records.push({slug,label,...r,sourceSha256:hash(py),expected:values});
      if(correctionDir)await writeFile(join(correctionDir,'focused-runs.json'),JSON.stringify(records,null,2));
      return r;
    }
    const first=await run('selected-task',index,fixture,source,expected,()=>id('run').tap());
    for(const width of [390,1440]){
      await page.setViewportSize({width,height:900});
      const g=await measureCompactFlow(page);compactAssertions(g,width);assert.ok(g.output);
      geometry.push({slug,width,state:'fresh-result',runId:first.result.runId,...g});
      await id('run').evaluate(e=>e.scrollIntoView({block:'center'}));
      if(correctionDir)await page.screenshot({path:join(correctionDir,width+'-'+slug+'-fresh-result.jpg'),type:'jpeg',quality:78});
    }
    await id('compare-prediction').press('Enter');assert.equal(await id('prediction').inputValue(),note);
    if(slug==='scan'){
      await id('case').selectOption('0');await saved();
      const f=lesson.cases[0],py=standaloneProgram(kernel,f),flags=[1,1,2,3,3,3,4];
      const earlier=await run('flags',0,f,py,flags);
      await id('prediction').fill('Keep this flag prediction.');await saved();
      await id('case').selectOption(String(index));await saved();
      assert.equal(await id('prediction').inputValue(),note);
      await id('case').selectOption('0');await saved();
      assert.equal(await id('prediction').inputValue(),'Keep this flag prediction.');
      const revisited=await run('revisit-same-source',0,f,py,flags,()=>id('run').press('Enter'));
      assert.equal(revisited.previousId,earlier.result.runId);
      const edited=py.replace('distance *= 2','distance *= 4');
      await editor.press('Control+a');await page.keyboard.insertText(edited);await saved();
      await run('safe-diagnostic',0,f,edited,[1,1,1,2,2,1,2]);
      await id('editor-tools').evaluate(e=>e.open=true);await id('restore').click();await saved();
      assert.equal(await id('prediction').inputValue(),'Keep this flag prediction.');
      await run('restored',0,f,py,flags);
      await page.context().setOffline(true);
      try{const offline=await run('warm-offline',0,f,py,flags);assert.ok(offline.previousId);}
      finally{await page.context().setOffline(false);}
    }
    await page.reload();await id('prediction').waitFor();
    assert.equal(await id('prediction').inputValue(),slug==='scan'?'Keep this flag prediction.':note);
    assert.deepEqual(errors,[]);await page.close();
  }
  if(correctionDir)await writeFile(join(correctionDir,'fresh-geometry.json'),JSON.stringify(geometry,null,2));
});
