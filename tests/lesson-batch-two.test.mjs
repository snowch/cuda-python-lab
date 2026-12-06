import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {lessons} from '../src/course.mjs';
import {standaloneProgram} from '../src/host-program.mjs';
import {variant} from '../src/guided-experiments.mjs';
import {makeNotebook} from '../src/notebook.mjs';
import {serveBuild,launchChromium,reviewPreparation,selectMemoryCase,memorySlugs} from './browser-support.mjs';
import {measureCompactFlow,compactTasks,freshRun} from './compact-experiment-support.mjs';

const dir=process.env.CUDA124_EVIDENCE_DIR;
const slugs=['reduction','histogram','scan','tiled-transpose'];
const refs={reduction:'reduction-experiment',histogram:'histogram-experiment',scan:'scan-experiment','tiled-transpose':'tile-title'};
const hash=s=>createHash('sha256').update(s).digest('hex');
const kernelOf=slug=>readFile(new URL('../src/kernels/'+slug+'.py',import.meta.url),'utf8');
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
    async function choose(n){if(memorySlugs.includes(slug))await selectMemoryCase(page,n);else await id('case').selectOption(String(n));index=n;fixture=lesson.cases[n];await saved();
      if(slug==='scan'&&n===1)assert.match(await id('prediction-prompt').innerText(),/prefixes change/);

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
        if(slug==='histogram')assert.match(book.cells[0].source,/atomic increment/);
        if(slug==='tiled-transpose')assert.ok(book.cells[3].source.includes(fixture.label));
        if(dir){await writeFile(join(dir,slug+'-'+label+'.ipynb'),raw);await writeFile(join(dir,slug+'-'+label+'.py'),py);}
      }
      if(dir){await id('console-title').evaluate(e=>e.scrollIntoView({block:'start'}));await page.screenshot({path:join(dir,slug+'-'+label+'.jpg'),type:'jpeg',quality:72});}
      return result;
    }
    await id('prediction').fill('Predict before running; compare all values.');await saved();
    if(slug==='reduction'){
      await run('starter',[36,100]);await choose(1);await run('tail',[36,100,54]);
      await edit(starter().replace('else 0.0','else 1.0'));
      assert.ok(await page.locator('.parallel-worked').isVisible());assert.equal(await id('memory-observed').isVisible(),false);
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
      assert.ok(await page.locator('.parallel-worked').isVisible());assert.equal(await id('memory-observed').isVisible(),false);await run('held-out',[2,0,3,1]);
    }else if(slug==='scan'){
      await run('flags',[1,1,2,3,3,3,4]);
      const flags=fixture.buffers.values.values;
      await edit(starter().replace('distance *= 2','distance *= 4'));
      assert.ok(await page.locator('.parallel-worked').isVisible());assert.equal(await id('memory-observed').isVisible(),false);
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
      await edit(standaloneProgram(kernel,f));assert.ok(await page.locator('.reuse-worked').isVisible());assert.equal(await id('memory-observed').isVisible(),false);await run('held-out',expected);
      await restore();await id('editor-tools').evaluate(e=>e.open=true);await id('undo-restore').click();await saved();
      await run('undo-restored-held-out',expected);await restore();
      await page.context().setOffline(true);try{await run('edge-offline',trans());}finally{await page.context().setOffline(false);}
      await choose(0);await restore();await run('square-revisit',trans());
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
      const id=n=>page.locator('#'+n),target=memorySlugs.includes(slug)?page.locator('.memory-worked'):id(refs[slug]??'trace-title');
      await target.waitFor();
      assert.equal(await page.evaluate(()=>document.documentElement.dataset.theme),theme);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      await target.evaluate(e=>e.scrollIntoView({block:'start'}));
      if(dir)await page.screenshot({path:join(dir,width+'-'+theme+'-'+slug+'.jpg'),type:'jpeg',quality:72});
      if(slug==='first-value'){assert.equal(await page.locator('.relationship-example button').count(),0);records.push({width,theme,slug,visibleText:await target.innerText()});continue;}
      if(memorySlugs.includes(slug)){assert.equal(await target.locator('button,select,summary').count(),0);records.push({width,theme,slug,visibleText:await target.innerText()});continue;}
      const control=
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

// The old compact guided-task controls are retired for this entire batch. Canonical chapter suites cover local Run layout and recovery.
