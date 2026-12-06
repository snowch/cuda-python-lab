import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {lessons} from '../src/course.mjs';
import {standaloneProgram} from '../src/host-program.mjs';
import {guides,variant} from '../src/guided-experiments.mjs';
import {serveBuild,launchChromium,reviewPreparation,selectMemoryCase,memorySlugs} from './browser-support.mjs';
import {measureCompactFlow,freshRun} from './compact-experiment-support.mjs';

const directory=process.env.CUDA127_EVIDENCE;
const tasks={matmul:'reuse',softmax:'lane',gather:'spaced',stencil:'tail'};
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

test('Lessons 11–14 keep the named task and compact experiment usable across layouts', {timeout:180000}, async t=>{
  const base=await serveBuild(t),browser=await launchChromium(t),records=[];
  if(directory)await mkdir(directory,{recursive:true});
  for(const width of widths)for(const theme of themes){
    const page=await browser.newPage({viewport:{width,height:900},hasTouch:true,colorScheme:theme,reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    if(width===390||width===820){
      for(const slug of ['first-value','vector-add','tiled-transpose','precision']){
        await page.goto(base+'#lesson/'+slug);await page.locator('#run').waitFor();
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
        if(directory){await page.locator('#run').evaluate(el=>el.scrollIntoView({block:'center'}));await page.screenshot({path:join(directory,`${width}-${theme}-context-${slug}.jpg`),type:'jpeg',quality:70});}
      }
    }
    for(const [slug,task] of Object.entries(tasks).filter(([s])=>!memorySlugs.includes(s))){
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

const matrix=(values,rows,cols)=>Array.from({length:rows},(_,r)=>values.slice(r*cols,(r+1)*cols));
function multiply(a,b){
  const transposed=b[0].map((_,c)=>b.map(row=>row[c]));
  return a.map(row=>transposed.map(col=>row.reduce((sum,value,k)=>sum+value*col[k],0)));
}
function normalize(rows){
  return rows.map(row=>{
    const pivot=Math.max(...row);
    const weights=row.map(v=>Math.exp(v-pivot));
    const norm=weights.reduce((sum,v)=>sum+v,0);
    return weights.map(v=>v/norm);
  });
}
function stencil(values,omit=false){
  return values.map((v,i)=>v+(omit&&i%8===0?0:values[i-1]??0)+(values[i+1]??0));
}
function compare(actual,expected,soft){
  if(Array.isArray(expected)){
    assert.ok(Array.isArray(actual));assert.equal(actual.length,expected.length);
    expected.forEach((v,i)=>compare(actual[i],v,soft));
  }else if(soft){
    assert.ok(Number.isFinite(actual)&&actual>=0&&actual<=1);
    assert.ok(Math.abs(actual-expected)<=1e-7+1e-5*Math.abs(expected),`${actual} versus ${expected}`);
  }else assert.equal(actual,expected);
}
function parseArray(line){
  assert.match(line,/^out = /);
  return JSON.parse(line.slice(6).replace(/-?Infinity|-?Inf|NaN/gi,token=>JSON.stringify(token)));
}

test('Lessons 11–14 actual CUDA experiments, held-out inputs, downloadable source and current Console', {timeout:360000}, async t=>{
  const base=await serveBuild(t),browser=await launchChromium(t),records=[],geometry=[],ids=new Set();
  if(directory)await mkdir(directory,{recursive:true});
  for(const slug of Object.keys(tasks)){
    const lesson=lessons[slug],kernel=await kernelOf(slug);
    const page=await browser.newPage({viewport:{width:390,height:900},hasTouch:true,colorScheme:'light',reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
    await page.goto(base+'#lesson/'+slug);
    const id=n=>page.locator('#'+n),editor=page.getByRole('textbox',{name:'Python program source'});
    const saved=()=>id('work-status').filter({hasText:'Learner work saved'}).waitFor();
    let index=0;
    const fixture=()=>lesson.cases[index],starter=()=>standaloneProgram(kernel,fixture());
    async function download(n){
      const [file]=await Promise.all([page.waitForEvent('download'),id(n).click()]);
      return readFile(await file.path(),'utf8');
    }
    async function edit(py){
      await editor.press('Control+a');await page.keyboard.insertText(py);await saved();
    }
    async function choose(i){if(memorySlugs.includes(slug))await selectMemoryCase(page,i);else await id('case').selectOption(String(i));index=i;await saved();}
    async function task(name){
      if(memorySlugs.includes(slug)){if(['reuse','lane'].includes(name))await choose(1);return;}
      await reviewPreparation(page);await id('guided-task').selectOption(name);
      index=Number(await id('case').inputValue());await saved();
      await id('program-options').locator('summary').click();
      assert.equal(await id('task-action').isVisible(),true);
    }
    async function restore(){await id('editor-tools').evaluate(e=>e.open=true);await id('restore').click();await saved();}
    async function captureFresh(label,runId){
      for(const width of widths)for(const theme of themes){
        await page.setViewportSize({width,height:900});await page.emulateMedia({colorScheme:theme});
        const g=memorySlugs.includes(slug)?await page.evaluate(()=>({scrollWidth:document.documentElement.scrollWidth,output:!document.querySelector('#run-output').hidden})):await measureCompactFlow(page);if(memorySlugs.includes(slug))assert.equal(g.scrollWidth,width);else assertFlow(g,width);assert.ok(g.output);
        geometry.push({slug,width,theme,label,runId,...g});
        if(directory&&(width===390||width===1440)){
          await id('run').evaluate(el=>el.scrollIntoView({block:'center'}));
          await page.screenshot({path:join(directory,`${width}-${theme}-${slug}-result.jpg`),type:'jpeg',quality:75});
        }
      }
      await page.setViewportSize({width:390,height:900});await page.emulateMedia({colorScheme:'light'});
    }
    async function run(label,py,expected,{extra=[],overflow=false,exported=null,geometrySample=false,informationalProbe=true}={}){
      const output=await freshRun(page,slug,index,fixture(),py,()=>id('run').tap());
      const [line,...lines]=output.visibleOutput.split('\n');
      const actual=parseArray(line);
      if(overflow){
        const [rows,cols]=fixture().buffers.out.shape;
        assert.equal(actual.length,rows);assert.ok(actual.every(row=>row.length===cols));
        assert.ok(actual.flat().some(v=>typeof v==='string'));
        assert.ok(actual.flat().every(v=>typeof v==='string'||(Number.isFinite(v)&&v>=0&&v<=1)));
        assert.equal(lines.length,2);assert.equal(lines.at(-1),'False');
        assert.equal(lines[0].replace(/[\[\]]/g,'').trim().split(/\s+/).length,rows);
      }else{
        compare(actual,expected,slug==='softmax');
        if(slug==='softmax'){
          for(const row of actual)assert.ok(Math.abs(row.reduce((s,v)=>s+v,0)-1)<=2e-6);
          if(lines.length){
            assert.equal(lines.length,1);
            const sums=lines[0].replace(/[\[\]]/g,'').trim().split(/\s+/).map(Number);
            assert.equal(sums.length,actual.length);assert.ok(sums.every(v=>Math.abs(v-1)<=2e-6));
          }
        }else assert.deepEqual(lines,extra);
      }
      assert.ok(!ids.has(output.result.runId));ids.add(output.result.runId);
      const launch=output.result.launchReport.launches;
      const dims=entries=>[...entries,...Array(3-entries.length).fill(1)];
      assert.equal(launch.length,1);
      assert.deepEqual(launch[0].grid,dims(fixture().blocks));assert.deepEqual(launch[0].block,dims(fixture().threads));
      const record={slug,label,sourceSha256:hash(py),...output,actual,expected};
      records.push(record);
      await save('runs.json',records);
      if(geometrySample)await captureFresh(label,output.result.runId);
      if(exported){
        await id('editor-tools').evaluate(e=>e.open=true);
        assert.equal(await download('download-source'),py);
        await id('editor-tools').evaluate(e=>e.open=false);
        const awaitedTask=await id('guided-task').inputValue();
        const raw=await download('download-notebook'),book=JSON.parse(raw);
        assert.equal(book.cells[4].source.split('\n').slice(1).join('\n'),py);
        if(memorySlugs.includes(slug))assert.ok(book.cells[3].source.includes(fixture().label));else assert.match(book.cells[0].source,exported);
        assert.equal(book.cells[4].metadata.cuda_lab.case,fixture().id);
        if(!memorySlugs.includes(slug)){const selected=guides[slug].find(g=>g.id===awaitedTask);assert.ok(selected&&selected.fixture===fixture().id);assert.ok(book.cells[3].source.includes('Selected task at export: **'+selected.title+'**'));if(py!==starter())assert.match(book.cells[0].source,/Starter case \(reference only\)/);}
        if(directory){await writeFile(join(directory,slug+'-'+label+'.ipynb'),raw);await writeFile(join(directory,slug+'-'+label+'.py'),py);}
      }
      if(informationalProbe){
        // Repeat the same kernel and host path with a final host metadata print.
        const probeSource=py+'\nprint("shape =", list(actual.shape))\nprint("dtype =", actual.dtype)\n';
        await edit(probeSource);
        const probe=await freshRun(page,slug,index,fixture(),probeSource);
        assert.ok(!ids.has(probe.result.runId));ids.add(probe.result.runId);
        assert.equal(probe.visibleOutput,output.visibleOutput+'\nshape = '+JSON.stringify(fixture().buffers.out.shape).replaceAll(',',', ')+'\ndtype = float32');
        record.probe=probe;
        await edit(py);
      }
      await save('runs.json',records);await save('fresh-geometry.json',geometry);
      return record;
    }
    const note='I will predict from the inputs before comparing the Console.';
    if(!memorySlugs.includes(slug))await id('continue-to-prediction').tap();await id('prediction').fill(note);await saved();
    const input=()=>fixture().buffers.values.values;
    if(slug==='matmul'){
      const expected=()=>{
        const {m,k,n}=fixture().scalars,{a,b}=fixture().buffers;
        return multiply(matrix(a.values,m,k),matrix(b.values,k,n));
      };
      await task('passes');
      await run('rectangular',starter(),expected(),{geometrySample:true});
      const corner=starter().replace('    return result','    print(result[4, 6])\n    return result');
      await edit(corner);
      await run('corner',corner,expected(),{extra:['6.5'],exported:/extra print line.*result\[4, 6\]/});
      await task('reuse');
      await run('square',starter(),expected());
    }else if(slug==='softmax'){
      const p=()=>normalize(matrix(input(),fixture().scalars.rows,fixture().scalars.cols));
      await run('extreme',starter(),p(),{geometrySample:true});
      await task('sums');
      const sums=variant(starter(),['sumRows']);await edit(sums);
      const stable=await run('sums',sums,p(),{exported:/two row sums will the program print/});
      assert.equal(stable.actual[0][0],stable.actual[0][2]);
      await task('overflow');
      const raw=variant(starter(),['sumRows','unshift','finite']);await edit(raw);
      await run('unshifted',raw,null,{overflow:true,exported:/finiteness check print True or False/});
      await task('lane');await restore();
      const wide=await run('wide',starter(),p());
      const shifted=starter().replace('    values = cuda.to_device','    values_host += np.float32(32)\n    values = cuda.to_device');
      await edit(shifted);
      const shift=await run('common-shift',shifted,p(),{exported:/edited program to print/});
      compare(shift.actual,wide.actual,true);
    }else if(slug==='gather'){
      const gathered=()=>fixture().buffers.indices.values.map(i=>input()[i]);
      await run('consecutive',starter(),gathered());
      await task('spaced');await run('spaced',starter(),gathered(),{geometrySample:true});
      await task('direct');
      const direct=variant(starter(),['direct']);await edit(direct);
      await run('direct',direct,input().slice(0,8),{exported:/With values\[i\]/});
      await restore();
      const indices=[3,9,3,9,3,9,3,9];
      const repeated=starter().replace('    indices = cuda.to_device','    indices_host[:] = ['+indices.join(', ')+']\n    indices = cuda.to_device');
      await edit(repeated);
      await id('gather-model').waitFor({state:'hidden'});
      await run('repeated-index',repeated,indices.map(i=>input()[i]),{exported:/edited program print/});
    }else{
      await run('direct',starter(),stencil(input()));
      await task('compare');await run('shared',starter(),stencil(input()));
      await task('omit');
      const omitted=variant(starter(),['halo']);await edit(omitted);
      await run('omitted-halo',omitted,stencil(input(),true),{exported:/tile\[0\] = 0.0.*out\[8\]/});
      await task('tail');await restore();
      const tail=await run('tail',starter(),stencil(input()),{geometrySample:true});
      const changed=starter().replace('    values = cuda.to_device','    values_host[-1] = np.float32(20)\n    values = cuda.to_device');
      await edit(changed);
      await run('changed-boundary',changed,stencil([...input().slice(0,-1),20]),{exported:/edited program print/});
      await restore();
      await id('editor-tools').evaluate(e=>e.open=true);await id('undo-restore').click();await saved();
      await id('stencil-model').waitFor({state:'hidden'});
      await restore();
      await page.context().setOffline(true);
      try{
        const offline=await run('tail-offline',starter(),stencil(input()),{informationalProbe:false});
        assert.ok(offline.previousId);
        assert.equal(offline.visibleOutput,tail.visibleOutput);
      }finally{await page.context().setOffline(false);}
    }
    await choose(0);
    assert.equal(await id('prediction').inputValue(),note);
    await page.reload();
    assert.equal(await id('prediction').inputValue(),note);
    assert.deepEqual(errors,[]);
    await page.close();
  }
});
