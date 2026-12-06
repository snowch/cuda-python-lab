import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {lessons} from '../src/course.mjs';
import {standaloneProgram} from '../src/host-program.mjs';
import {guides,variant} from '../src/guided-experiments.mjs';
import {serveBuild,launchChromium,reviewPreparation} from './browser-support.mjs';
import {measureCompactFlow,freshRun} from './compact-experiment-support.mjs';

const directory=process.env.CUDA130_EVIDENCE;
const tasks={precision:'small','sync-debug':'sentinel',fusion:'tail'};
const widths=[320,390,820,1440],themes=['light','dark'];
const hash=s=>createHash('sha256').update(s).digest('hex');
const save=async(name,value)=>{if(directory)await writeFile(join(directory,name),JSON.stringify(value,null,2));};
const kernelOf=slug=>readFile(new URL('../src/kernels/'+slug+'.py',import.meta.url),'utf8');
function assertFlow(g,width){
  assert.equal(g.scrollWidth,width);
  assert.ok(g.task.bottom<=g.continuation.top&&g.continuation.bottom<=g.prompt.top);
  assert.ok(g.prompt.bottom<=g.prediction.top&&g.prediction.bottom<=g.source.top);
  assert.ok(g.editorToRun>=0&&g.editorToRun<=44,'Run must follow source');
  assert.ok(g.run.bottom<=g.console.top);
}

test('Lessons 15–17 keep the named task and compact experiment usable across layouts', {timeout:180000}, async t=>{
  const base=await serveBuild(t),browser=await launchChromium(t),records=[];
  if(directory)await mkdir(directory,{recursive:true});
  for(const width of widths)for(const theme of themes){
    const page=await browser.newPage({viewport:{width,height:900},hasTouch:true,colorScheme:theme,reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    if(width===390||width===820){
      for(const slug of ['first-value','vector-add','stencil']){
        await page.goto(base+'#lesson/'+slug);await page.locator('#run').waitFor();
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
        if(directory){await page.locator('#run').evaluate(el=>el.scrollIntoView({block:'center'}));await page.screenshot({path:join(directory,`${width}-${theme}-context-${slug}.jpg`),type:'jpeg',quality:70});}
      }
    }
    for(const [slug,task] of Object.entries(tasks)){
      await page.goto(base+'#lesson/'+slug);
      const id=n=>page.locator('#'+n);
      await id('source').locator('.cm-content').waitFor();
      const measure=async state=>{
        const g=await measureCompactFlow(page);assertFlow(g,width);
        records.push({slug,width,theme,state,...g});return g;
      };
      assert.equal((await measure('initial')).disclosure,false);
      await id('program-options').locator('summary').click();await id('guided-task').selectOption(task);
      await id('work-status').filter({hasText:'Learner work saved'}).waitFor();
      const opened=await measure('selected-open');
      assert.equal(opened.selectedTask,task);
      await id('program-options').locator('summary').click();
      const closed=await measure('selected-closed');
      assert.equal(closed.disclosure,false);
      assert.equal(closed.taskText,opened.taskText);
      assert.equal(await id('task-action').isVisible(),true);
      if(directory&&(width===390||width===820)){
        await id('task-action').evaluate(el=>el.scrollIntoView({block:'start'}));
        await page.screenshot({path:join(directory,`${width}-${theme}-${slug}-task.jpg`),type:'jpeg',quality:72});
      }
      if(width<820)await id('continue-to-prediction').tap();else await id('continue-to-prediction').press('Enter');
      assert.equal(await page.locator(':focus').getAttribute('id'),'prediction');
      const q=await id('prediction-prompt').boundingBox();
      assert.ok(q.y>=0&&q.y+q.height<=900);
    }
    assert.deepEqual(errors,[]);
    await page.close();
  }
  await save('geometry.json',records);
});


test('Lessons 15–17 execute safe authored and held-out programs with current-source exports', {timeout:360000}, async t=>{
  const base=await serveBuild(t),browser=await launchChromium(t),records=[],geometry=[],ids=new Set();
  if(directory)await mkdir(directory,{recursive:true});
  for(const slug of Object.keys(tasks)){
    const lesson=lessons[slug],kernel=await kernelOf(slug);
    const page=await browser.newPage({viewport:{width:390,height:900},hasTouch:true,colorScheme:'light',reducedMotion:'reduce'});
    await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
    await page.goto(base+'#lesson/'+slug);
    const id=n=>page.locator('#'+n),editor=page.getByRole('textbox',{name:'Python program source'});
    const saved=()=>id('work-status').filter({hasText:'Learner work saved'}).waitFor();
    let index=0;
    const fixture=()=>lesson.cases[index],starter=()=>standaloneProgram(kernel,fixture());
    async function edit(py){await editor.press('Control+a');await page.keyboard.insertText(py);await saved();}
    async function select(task){
      await reviewPreparation(page);await id('guided-task').selectOption(task);
      index=Number(await id('case').inputValue());await saved();
      await id('program-options').locator('summary').click();
    }
    async function restore(){await id('editor-tools').evaluate(e=>e.open=true);if(!await id('restore').isDisabled())await id('restore').click();await saved();}
    async function download(n){
      const [file]=await Promise.all([page.waitForEvent('download'),id(n).click()]);
      return readFile(await file.path(),'utf8');
    }
    async function capture(label,runId){
      for(const width of widths)for(const theme of themes){
        await page.setViewportSize({width,height:900});await page.emulateMedia({colorScheme:theme});
        const g=await measureCompactFlow(page);assertFlow(g,width);assert.ok(g.output);
        geometry.push({slug,width,theme,label,runId,...g});
        if(directory&&(width===390||width===1440)){await id('run').evaluate(el=>el.scrollIntoView({block:'center'}));await page.screenshot({path:join(directory,`${width}-${theme}-${slug}-${label}.jpg`),type:'jpeg',quality:75});}
      }
      await page.setViewportSize({width:390,height:900});await page.emulateMedia({colorScheme:'light'});
    }
    async function run(label,py,expected,{blocks=fixture().blocks[0],exportPrompt=null,sample=false,probe=true}={}){
      const output=await freshRun(page,slug,index,fixture(),py,()=>id('run').tap());
      assert.match(output.visibleOutput,/^out = /);const actual=JSON.parse(output.visibleOutput.slice(6));
      assert.deepEqual(actual,expected);
      const checkLaunch=r=>{
        const launch=r.result.launchReport.launches;
        assert.equal(launch.length,1);assert.deepEqual(launch[0].grid,[blocks,1,1]);assert.deepEqual(launch[0].block,[fixture().threads[0],1,1]);
        assert.ok(!ids.has(r.result.runId));ids.add(r.result.runId);
      };
      checkLaunch(output);
      const record={slug,label,sourceSha256:hash(py),...output,actual,expected};records.push(record);
      await save('runs.json',records);
      if(sample)await capture(label,output.result.runId);
      if(exportPrompt){
        await id('editor-tools').evaluate(e=>e.open=true);
        const pyFile=await download('download-source');assert.equal(pyFile,py);
        await id('editor-tools').evaluate(e=>e.open=false);
        const raw=await download('download-notebook'),book=JSON.parse(raw);
        assert.equal(book.cells[4].source.split('\n').slice(1).join('\n'),py);
        assert.match(book.cells[0].source,exportPrompt);
        assert.equal(book.cells[4].metadata.cuda_lab.case,fixture().id);
        const chosen=await id('guided-task').inputValue();
        const task=guides[slug].find(g=>g.id===chosen);
        assert.ok(task&&book.cells[3].source.includes('Selected task at export: **'+task.title+'**'));
        if(py!==starter())assert.match(book.cells[0].source,/Starter case \(reference only\)/);
        if(directory){await writeFile(join(directory,slug+'-'+label+'.ipynb'),raw);await writeFile(join(directory,slug+'-'+label+'.py'),pyFile);}
      }
      if(probe){
        const probeSource=py+'\nprint("shape =", list(actual.shape))\nprint("dtype =", actual.dtype)\n';
        await edit(probeSource);
        if(sample){
          await id("run-status").filter({hasText:"Previous run shown"}).waitFor();
          assert.equal(await id(slug+"-model").isVisible(),false);
          await capture(label+"-stale",output.result.runId);
        }
        const result=await freshRun(page,slug,index,fixture(),probeSource);
        checkLaunch(result);
        assert.equal(result.visibleOutput,output.visibleOutput+'\nshape = ['+expected.length+']\ndtype = '+fixture().buffers.out.dtype);
        record.probe=result;await edit(py);
      }
      await save('runs.json',records);await save('fresh-geometry.json',geometry);
    }
    const task=select;
    const note='Predict before comparing the actual Console.';
    await id('continue-to-prediction').tap();await id('prediction').fill(note);await saved();
    if(slug==='precision'){
      const oracle=(a,regroup=false)=>a.map(v=>regroup?Math.fround(Math.fround(v-v)+1):Math.fround(Math.fround(v+1)-v));
      await task('round');assert.match(await id('precision-model').innerText(),/11 rounds to 12/);
      await run('near',starter(),oracle([2**24,2**23]),{sample:true});
      await task('regroup');const regroup=variant(starter(),['regroup']);await edit(regroup);
      await run('regroup',regroup,oracle([2**24,2**23],true),{exportPrompt:/adding a\[i\] and c\[i\] first/});
      await task('small');await restore();await run('small',starter(),oracle([100,1000]));
      await task('round');await restore();
      const held=starter().replace('    a = cuda.to_device','    a_host[0] = np.float32(16777218)\n    a = cuda.to_device').replace('    c = cuda.to_device','    c_host[0] = -a_host[0]\n    c = cuda.to_device');
      await edit(held);await id('precision-model').waitFor({state:'hidden'});
      await run('boundary',held,oracle([2**24+2,2**23]),{exportPrompt:/edited program print/});
    }else if(slug==='sync-debug'){
      const oracle=(n,blocks=2,fallback=-1,initial=0)=>Array.from({length:n},(_,i)=>i>=blocks*4?initial:(Math.floor(i/4)*4+(i+1)%4<n?Math.floor(i/4)*4+(i+1)%4:fallback));
      await task('full');await run('full',starter(),oracle(8),{sample:true});
      await task('partial');await run('partial',starter(),oracle(7));
      await task('sentinel');const fallback=variant(starter(),['sentinel']);await edit(fallback);
      await run('fallback',fallback,oracle(7,2,-9),{exportPrompt:/slot\[3\] = −9/});
      await task('full');await restore();
      const reduced=starter().replace('    out = cuda.to_device','    out_host.fill(-99)\n    out = cuda.to_device').replace('kernel[2, 4]','kernel[1, 4]');
      await edit(reduced);await id('sync-debug-model').waitFor({state:'hidden'});
      await run('one-block',reduced,oracle(8,1,-1,-99),{blocks:1,exportPrompt:/Fixed two-block worked example[\s\S]*edited program print/});
    }else{
      const oracle=(n,alpha=1.5)=>Array.from({length:n},(_,i)=>Math.max(0,Math.fround(alpha*(i-4)+0.5)));
      await task('store');await run('temporary',starter(),oracle(8),{sample:true});
      await task('keep');await run('local',starter(),oracle(8));
      await task('bypass');const bypass=variant(starter(),['bypass']);await edit(bypass);
      await run('bypass',bypass,oracle(8),{exportPrompt:/With if False/});
      await task('tail');await restore();
      await run('tail',starter(),oracle(13));
      const changed=starter().replace('np.float32(1.5)','np.float32(2.0)');
      await edit(changed);await id('fusion-model').waitFor({state:'hidden'});
      await run('alpha',changed,oracle(13,2),{exportPrompt:/edited program print/});
      await restore();await id('editor-tools').evaluate(e=>e.open=true);await id('undo-restore').click();await saved();await id('fusion-model').waitFor({state:'hidden'});
      await restore();await page.context().setOffline(true);
      try{await run('tail-offline',starter(),oracle(13),{probe:false});}finally{await page.context().setOffline(false);}
    }
    await id('case').selectOption('0');await saved();await page.reload();await editor.waitFor();
    assert.equal(await id('prediction').inputValue(),note);
    await page.close();
  }
  await save('runs.json',records);
});

test('Compiler download orders read-only preflight, guarded program and same-type comparison',async t=>{
  const base=await serveBuild(t),browser=await launchChromium(t);
  const page=await browser.newPage({viewport:{width:390,height:900}});
  await page.goto(base+'#compiler');
  const [file]=await Promise.all([page.waitForEvent('download'),page.locator('#download-compiler-notebook').click()]);
  const raw=await readFile(await file.path(),'utf8'),book=JSON.parse(raw);
  assert.ok(book.cells[1].source.includes('%pip install --dry-run'));
  assert.ok(book.cells[2].source.includes('NATIVE_READY = lab_preflight()'));
  assert.match(book.cells[3].source,/^if not NATIVE_READY:/);
  assert.ok(book.cells.filter(c=>c.cell_type==='code').every(c=>!c.source.includes('%pip install')));
  assert.ok(book.cells.some(c=>c.source.includes('np.float32(1), np.float32(7)')));
  assert.ok(book.cells.some(c=>c.source.includes('np.float32(11)')));
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),390);
  if(directory){await writeFile(join(directory,'compiler.ipynb'),raw);await page.screenshot({path:join(directory,'compiler.jpg'),type:'jpeg',quality:75});}
  const layouts=[];
  for(const width of widths)for(const theme of themes){
    await page.setViewportSize({width,height:900});await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
    const geometry=await page.evaluate(()=>{
      const figure=document.querySelector('.compiler-pipeline');
      const bounds=el=>{const r=el.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top+scrollY,bottom:r.bottom+scrollY};};
      return {figure:bounds(figure),stages:[...figure.children].slice(0,7).map(bounds),caption:bounds(figure.querySelector('figcaption')),root:document.documentElement.scrollWidth};
    });
    assert.equal(geometry.root,width);
    for(let i=0;i<geometry.stages.length;i++){
      const box=geometry.stages[i],frame=geometry.figure;
      assert.ok(box.left>=frame.left&&box.right<=frame.right&&box.top>=frame.top&&box.bottom<=frame.bottom);
      if(i%2===1){
        const source=geometry.stages[i-1],destination=geometry.stages[i+1];
        if(width<=900){
          assert.ok(source.bottom<=box.top&&box.bottom<=destination.top);
          const center=(box.left+box.right)/2;
          assert.ok(center>=source.left&&center<=source.right&&center>=destination.left&&center<=destination.right);
        }else{
          assert.ok(source.right<=box.left&&box.right<=destination.left);
          const center=(box.top+box.bottom)/2;
          assert.ok(center>=source.top&&center<=source.bottom&&center>=destination.top&&center<=destination.bottom);
        }
      }
      assert.ok(box.bottom<=geometry.caption.top);
    }
    layouts.push({width,theme,...geometry});
    if(directory){await page.locator('.compiler-pipeline').evaluate(el=>el.scrollIntoView({block:'center'}));await page.screenshot({path:join(directory,`${width}-${theme}-compiler-pipeline.jpg`),type:'jpeg',quality:72});}
  }
  await save('compiler-geometry.json',layouts);
  await page.close();
});

test('Worked models retain one local sequence and keyboard focus or a direct lane path', {timeout:180000},async t=>{
  const base=await serveBuild(t),browser=await launchChromium(t),records=[];
  for(const [width,dpr] of [[320,1],[390,1],[720,2],[820,1],[1440,1]])for(const theme of themes){
    const page=await browser.newPage({viewport:{width,height:900},deviceScaleFactor:dpr,colorScheme:theme,hasTouch:true,reducedMotion:'reduce'});
    const id=name=>page.locator('#'+name);
    for(const slug of ['first-value','precision','sync-debug','fusion']){
      await page.goto(base+'#lesson/'+slug);
      let root,control,description;
      if(slug==='first-value'){
        root=page.locator('.relationship-example');await root.waitFor();
        assert.equal(await root.locator('button,select').count(),0);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
        records.push({slug,width,dpr,theme,description:await root.innerText()});continue;
      }else if(slug==='precision'){
        root=id('precision-reveal');await root.waitFor();await root.locator('summary').press('Enter');
        assert.match(await id('precision-model').innerText(),/11 rounds to 12/);
        control=root.locator('[data-next]');description=id('precision-chosen');
      }else if(slug==='sync-debug'){
        root=id('sync-debug-worked');await root.waitFor();
        await id('sync-debug-blocks').locator('[data-index="6"]').tap();
        control=root.locator('[data-next]');description=id('sync-debug-what');
      }else{
        root=id('fusion-model');await root.waitFor();await id('case').selectOption('2');
        control=id('fusion-threads').locator('[data-index="13"]');
        await control.tap();description=id('fusion-path');
        assert.match(await description.innerText(),/skips all array reads and writes/);
        assert.equal(await control.textContent(),'13');
        assert.equal(await control.getAttribute('aria-label'),'Thread 13');
        assert.match(await id('fusion-total').innerText(),/26 reads and 13 writes/);
      }
      assert.equal(await root.locator('select').count(),0);
      assert.equal(await root.locator('[data-prev]').count(),slug==='fusion'?0:1);
      assert.equal(await root.locator('[data-next]').count(),slug==='fusion'?0:1);
      await control.evaluate(el=>el.scrollIntoView({block:'center'}));await control.focus();
      const before=await page.evaluate(()=>scrollY);
      await control.press('Enter');
      assert.equal(await control.evaluate(el=>document.activeElement===el),true);
      assert.equal(await page.evaluate(()=>scrollY),before);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      if(slug==='fusion'){
        await control.press('ArrowLeft');
        assert.equal(await id('fusion-threads').locator('[data-index="12"]').evaluate(el=>el===document.activeElement),true);
        assert.match(await description.innerText(),/out\[12\]/);
      }
      records.push({slug,width,dpr,theme,before,description:await description.innerText()});
      if(directory&&(width===320||width===390||width===720||width===820)){
        await description.evaluate(el=>el.scrollIntoView({block:'center'}));
        await page.screenshot({path:join(directory,`${width}-${theme}-${slug}-model.jpg`),type:'jpeg',quality:72});
      }
    }
    await page.close();
  }
  await save('models.json',records);
});
