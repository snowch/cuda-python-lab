import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {windowTrace,workerTrace,traceLimit,validateExecutionTrace,traceState,chromeTrace} from '../src/execution-trace.mjs';
import {serveBuild,launchChromium,reviewMapperConfiguration} from './browser-support.mjs';

test('bounded, ordered traces have actual measured intervals, identities and terminal status',async()=>{
  let time=1000000;const now=()=>time,main=windowTrace('one','three',now);
  const worker=workerTrace('one',main.originUs,r=>main.receive(r),now);
  time+=10;worker.mark('runtimeReuse');time+=20;
  worker.span('compile',{compileId:1},()=>{time+=800;});
  time+=20;worker.mark('finish',{outcome:'ok'});time+=10;
  const trace=main.finish('completed',worker.summary());
  assert.equal(trace.complete,true);
  assert.deepEqual(trace.events.map(e=>[e.kind,e.ts,e.dur]),[['runtimeReuse',10,undefined],['compile',30,800],['finish',850,undefined]]);
  assert.equal(trace.elapsedUs,860);
  assert.equal(validateExecutionTrace(trace,'other','three'),null);
  assert.equal(validateExecutionTrace(trace,'one','other'),null);
  const corrupt=structuredClone(trace);corrupt.events[1].dur=-1;
  assert.equal(validateExecutionTrace(corrupt,'one','three'),null);
  const source='print(1)';
  assert.equal(traceState({result:{source,caseId:'three',runId:'one',executionTrace:trace}},source+'\n','three').state,'stale');
  assert.equal(traceState({result:{source,caseId:'three',runId:'one'}},source,'three').state,'unavailable');
  assert.equal(traceState({result:{source,caseId:'three',runId:'one',error:true,executionTrace:trace}},source,'three').state,'unavailable');
  const exported=await chromeTrace(trace,source);
  assert.equal(exported.metadata.sourceSha256,createHash('sha256').update(source).digest('hex'));
  assert.equal(exported.traceEvents.find(e=>e.name==='Compile kernel').dur,800);
  assert.equal(exported.traceEvents.find(e=>e.name==='Compile kernel').tid,2);
  assert.equal(exported.traceEvents.find(e=>e.name==='Run request').dur,860);
  assert.equal(JSON.stringify(exported).includes(source),false);
  const bounded=windowTrace('two','three',now),w=workerTrace('two',bounded.originUs,r=>bounded.receive(r),now);
  for(let n=0;n<traceLimit+2;n++){time++;w.mark('runtimeReuse');}
  const partial=bounded.finish('completed',w.summary());assert.equal(partial.events.length,traceLimit);assert.equal(partial.overflow,true);assert.equal(partial.complete,false);
  const failed=windowTrace('three','three',now),f=workerTrace('three',failed.originUs,r=>failed.receive(r),now);
  assert.throws(()=>f.span('compile',{compileId:1},()=>{time+=30;throw Error('failure');}));
  f.mark('finish',{outcome:'failed'});assert.equal(failed.finish('failed',f.summary()).complete,true);
  assert.equal(failed.finish('cancelled').complete,false);
  const wrong=windowTrace('four','three',now);wrong.receive({runId:'old',traceEvent:{seq:1,kind:'runtimeReuse',ts:0}});
  assert.equal(wrong.finish('cancelled').events.length,0);
});

test('real Lesson 2 timeline: cold/warm, launch edit, requests, cache reuse, failures, cancellation and local JSON',async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t),page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
  await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  await page.goto(url+'#lesson/vector-add');
  const get=id=>page.locator('#'+id),editor=page.getByRole('textbox',{name:'Python program source'});
  await get('map-foundations').waitFor();
  await get('execution-timeline').locator('summary').click();
  assert.match(await get('timeline-status').innerText(),/Run the program/);
  const source=async()=>{await get('editor-tools').evaluate(el=>el.open=true);const [d]=await Promise.all([page.waitForEvent('download'),get('download-source').click()]);const s=await readFile(await d.path(),'utf8');await get('editor-tools').evaluate(el=>el.open=false);return s;};
  const starter=await source(),ids=new Set(),evidence=[];
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('cuda-python-lab-v1')).results?.['vector-add']?.[0]);
  async function edit(s){await editor.press('Control+a');await page.keyboard.insertText(s);}
  async function exportTrace(){
    const [d]=await Promise.all([page.waitForEvent('download'),get('timeline-export').click()]);
    return JSON.parse(await readFile(await d.path(),'utf8'));
  }
  function checkExport(trace,code){
    assert.equal(trace.metadata.sourceSha256,createHash('sha256').update(code).digest('hex'));
    assert.ok(!JSON.stringify(trace).includes(code));assert.equal(trace.metadata.caseId,'three');
    const slices=trace.traceEvents.filter(e=>e.tid===2&&e.ph!=='M');
    let previous=-Infinity;
    for(const event of slices){assert.ok(Number.isSafeInteger(event.ts));assert.ok(event.ts>=previous);
      if(event.ph==='X')assert.ok(Number.isSafeInteger(event.dur)&&event.dur>=0);else assert.equal(event.ph,'i');
      previous=event.ts+(event.dur??0);assert.equal(event.args.runId,trace.metadata.runId);
    }
    const window=trace.traceEvents.find(e=>e.name==='Run request');assert.ok(window.dur>=0);
    assert.ok(previous<=window.dur+1000);return slices;
  }
  async function run(name,code,stdout,first,status='completed'){
    await get('run').click();await get('timeline-status').filter({hasText:status==='failed'?'Run failed':'Run finished'}).waitFor({timeout:90000});
    await page.waitForFunction(({code,ids})=>{const r=JSON.parse(localStorage.getItem('cuda-python-lab-v1')).results?.['vector-add']?.[0];return r?.source===code&&!ids.includes(r.runId)}, {code,ids:[...ids]});
    const result=await saved(),trace=result.executionTrace;assert.equal(trace.runId,result.runId);assert.equal(trace.caseId,'three');assert.equal(trace.complete,true);assert.equal(trace.status,status);
    assert.equal(trace.events[0].kind,first);ids.add(result.runId);
    assert.match(result.output,stdout);const file=await exportTrace();assert.equal(file.metadata.runId,result.runId);assert.equal(file.metadata.status,status);
    assert.equal(checkExport(file,code).length,trace.events.length);
    evidence.push({name,result,file});
    return trace.events;
  }
  try{
    const cold=await run('cold',starter,/^out = \[11.0, 22.0, 33.0\]$/,'runtimeLoad');
    assert.deepEqual(cold.map(e=>e.kind),['runtimeLoad','toDevice','toDevice','toDevice','compile','load','allocateSim','uploadSim','allocateSim','uploadSim','allocateSim','uploadSim','launch','readRequest','downloadSim','finish']);
    assert.deepEqual(cold.filter(e=>e.kind==='toDevice').map(e=>[e.buffer,e.bytes]),[[0,12],[1,12],[2,12]]);
    assert.deepEqual(cold.find(e=>e.kind==='launch').grid,[2,1,1]);assert.deepEqual(cold.find(e=>e.kind==='launch').block,[2,1,1]);
    const button=get('timeline-events').getByRole('button',{name:/Copy-to-device request/}).first();
    await button.scrollIntoViewIfNeeded();await button.tap();assert.equal(await button.getAttribute('aria-expanded'),'true');assert.match(await get('timeline-events').locator('.timeline-detail:visible').innerText(),/staged.*not a physical DMA/);
    await button.press('Enter');assert.equal(await button.getAttribute('aria-expanded'),'false');assert.equal(await button.evaluate(el=>el===document.activeElement),true);
    await run('warm',starter,/^out = \[11.0, 22.0, 33.0\]$/,'runtimeReuse');
    await reviewMapperConfiguration(page);
    await get('map-small-launch').getByRole('button',{name:'1 × 2',exact:true}).tap();await get('map-apply').click();
    await get('timeline-status').filter({hasText:'program changed'}).waitFor();assert.equal(await get('timeline-export').isVisible(),false);
    const small=starter.replace('kernel[2, 2]','kernel[1, 2]');
    const smallEvents=await run('changed',small,/^out = \[11.0, 22.0, 0.0\]$/,'runtimeReuse');
    assert.deepEqual(smallEvents.find(e=>e.kind==='launch').grid,[1,1,1]);assert.deepEqual(smallEvents.find(e=>e.kind==='launch').block,[2,1,1]);
    const twice=starter.replace(/(    kernel\[2, 2\][^\n]*)/,'$1\n$1');
    await edit(twice);await get('timeline-status').filter({hasText:'program changed'}).waitFor();
    const repeat=await run('repeated',twice,/^out = \[11.0, 22.0, 33.0\]$/,'runtimeReuse');
    assert.equal(repeat.filter(e=>e.kind==='compile').length,1);assert.equal(repeat.filter(e=>e.kind==='compileReuse').length,1);assert.equal(repeat.filter(e=>e.kind==='launch').length,2);
    // A caught compilation failure must not reuse the correlation ID of a subsequent kernel.
    const compileFailure=starter.replace('def main():','@cuda.jit\ndef broken(out):\n    out[0] = undefined_variable\n\ndef main():')
      .replace(/(    kernel\[2, 2\][^\n]*)/,'    try:\n        broken[1, 1](out)\n    except Exception:\n        print("caught compile failure")\n$1');
    await edit(compileFailure);
    const caught=await run('caught-compile-failure',compileFailure,/caught compile failure[\s\S]*out = \[11.0, 22.0, 33.0\]/,'runtimeReuse');
    assert.deepEqual(caught.filter(e=>e.kind==='compile').map(e=>[e.compileId,e.outcome]),[[1,'failed'],[2,'ok']]);
    assert.equal(caught.find(e=>e.kind==='launch').compileId,2);
    const staged='from numba_cuda_mlir import cuda\nimport numpy as np\nx = cuda.device_array(3, dtype=np.float32)\nx.copy_to_device(np.array([4,5,6], dtype=np.float32))\nprint(x.copy_to_host().tolist())\n';
    await edit(staged);
    const noLaunch=await run('staged-no-launch',staged,/^\[4.0, 5.0, 6.0\]$/,'runtimeReuse');
    assert.deepEqual(noLaunch.map(e=>e.kind),['runtimeReuse','allocate','uploadRequest','readRequest','finish']);
    const failure=starter+'\nraise ValueError("after completed launch")\n';
    await edit(failure);const errors=await run('failure',failure,/after completed launch/,'runtimeReuse','failed');assert.equal(errors.at(-1).outcome,'failed');
    const infinite=starter+'\nwhile True:\n    pass\n';
    await edit(infinite);await get('run').click();await get('run-status').filter({hasText:'Running PTX'}).waitFor({timeout:90000});await page.waitForTimeout(500);await get('stop').click();
    await get('timeline-status').filter({hasText:'Run stopped'}).waitFor();const cancelled=await exportTrace();
    assert.equal(cancelled.metadata.status,'cancelled');assert.equal(cancelled.metadata.complete,false);assert.ok(checkExport(cancelled,infinite).length>0);assert.equal((await saved()).source,failure);
    evidence.push({name:'cancelled',source:infinite,file:cancelled});
    await edit(starter);await run('recovered',starter,/^out = \[11.0, 22.0, 33.0\]$/,'runtimeLoad');
    await page.reload();if(!await get('execution-timeline').evaluate(el=>el.open))await get('execution-timeline').locator('summary').click();await get('timeline-status').filter({hasText:'Run finished'}).waitFor();
    assert.equal((await exportTrace()).metadata.runId,evidence.at(-1).result.runId);
  }finally{
    if(process.env.TIMELINE_EVIDENCE){const dir=process.env.TIMELINE_EVIDENCE;await mkdir(dir,{recursive:true});await writeFile(join(dir,'runs.json'),JSON.stringify(evidence,null,2)+'\n');for(const e of evidence)await writeFile(join(dir,e.name+'.json'),JSON.stringify(e.file,null,2)+'\n');}
  }
});
