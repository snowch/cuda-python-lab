import assert from 'node:assert/strict';
import {test} from 'node:test';
import {normalizeDimensions,launchRecord,snapshotLaunches,validateLaunchReport,bindLaunchReport,observationState} from '../src/launch-observation.mjs';
import {openDevice} from '../dist/gpgpu-device.mjs';
import {launchChromium,serveBuild} from './browser-support.mjs';
import {readFile} from 'node:fs/promises';

test('dimensions, schema, safe counts, identity, snapshots and terminal states',()=>{
  assert.deepEqual(normalizeDimensions(2),[2,1,1]);
  assert.deepEqual(normalizeDimensions([2,3]),[2,3,1]);
  assert.deepEqual(normalizeDimensions([2,3,4]),[2,3,4]);
  for(const value of [[],[0],[1.2],[1,2,3,4],['2'],[Infinity],[-1],[4097]])assert.throws(()=>normalizeDimensions(value));
  assert.throws(()=>launchRecord(1,'k',[4096,4096,4096],[4096,4096,4096]));
  const grid=[2],r=launchRecord(1,'k',grid,[2]); grid[0]=9;
  assert.deepEqual(r,{ordinal:1,kernel:'k',grid:[2,1,1],block:[2,1,1],totalThreads:4});
  const report=snapshotLaunches([r,launchRecord(2,'other',[1],[4])]);r.grid[0]=9;
  assert.equal(report.launches[0].grid[0],2);
  const reply={runId:'run-1',launched:2,launchReport:report};
  const bound=bindLaunchReport(reply,'run-1');assert.equal(bound.runId,'run-1');
  report.launches[0].grid[0]=9;assert.equal(bound.launches[0].grid[0],2);
  assert.equal(bindLaunchReport(reply,'run-2'),null);
  assert.equal(bindLaunchReport(reply,'run-1'),null);
  const good={...reply,launchReport:bound};
  for(const extra of [{error:'failure'},{programError:true},{cancelled:true},{launched:1}])assert.equal(bindLaunchReport({...good,...extra},'run-1'),null);
  assert.equal(validateLaunchReport({...bound,version:2}),null);
  assert.equal(validateLaunchReport({...bound,launches:[{...bound.launches[0],ordinal:2}]}),null);
  assert.equal(validateLaunchReport({...bound,launches:[{...bound.launches[0],grid:[2]}]}),null);
  const result={source:'a',caseId:'three',runId:'run-1',launchReport:bound};
  const state=(more={},source='a',caseId='three')=>observationState({result,...more},source,caseId).state;
  assert.equal(state(),'observed');assert.equal(state({},'b'),'stale');assert.equal(state({},'a','old'),'stale');
  for(const [props,expected] of [[{busy:true},'pending'],[{failure:true},'failed'],[{cancelled:true},'cancelled'],[{result:null},'empty'],[{result:{...result,error:true}},'failed'],[{result:{...result,runId:'other'}},'unavailable'],[{result:{source:'a',caseId:'three'}},'unavailable'],[{result:{...result,launchReport:{version:1,runId:'run-1',launches:[]}}},'zero']])assert.equal(state(props),expected);
});

test('device records only successful actual ABI arguments, in order, with defensive reports',()=>{
  const actual=[],heap=new Uint8Array(4096);let fail=false,linkFail=false,compileFail=false;
  const mod={HEAPU8:heap,_malloc:()=>32,_free:()=>{},_load_module:()=>Number(linkFail),
    _launch_kernel:(...args)=>{actual.push(args.slice(-6));return Number(fail);}};
  const device=openDevice(null,({kernel})=>{if(compileFail)throw Error('compile failed');return {ptx:'.entry '+kernel+'() {}',entry:kernel}},()=>{},()=>mod);
  const run=(kernel,grid,block)=>device.launch(JSON.stringify({source:'',signature:[],args:[],kernel,grid,block}));
  assert.deepEqual(device.report(),{ptx:'',launched:0,launchReport:{version:1,launches:[]}});
  compileFail=true;assert.throws(()=>run('bad',2,2),/compile failed/);compileFail=false;
  linkFail=true;assert.throws(()=>run('bad',2,2),/rejected/);linkFail=false;
  assert.throws(()=>run('bad',2,2048),/1,024/);
  assert.throws(()=>run('huge',[4096,4096,4096],[4096,4096,4096]),/1,024/);assert.equal(actual.length,0);
  run('add',2,2);fail=true;assert.throws(()=>run('bad',1,4),/could not launch/);fail=false;
  run('next',[1,2,1],[2,1]);
  const report=device.report();
  assert.equal(report.launched,2);assert.match(report.ptx,/\.entry add/);
  assert.deepEqual(actual,[[2,1,1,2,1,1],[1,1,1,4,1,1],[1,2,1,2,1,1]]);
  assert.deepEqual(report.launchReport.launches,[launchRecord(1,'add',actual[0].slice(0,3),actual[0].slice(3)),launchRecord(2,'next',actual[2].slice(0,3),actual[2].slice(3))]);
  report.launchReport.launches[0].grid[0]=99;assert.equal(device.report().launchReport.launches[0].grid[0],2);
});

test('real tiny functional runs and exact source/case/run identity, including custom, error, cancel and zero', {timeout:240000},async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t);
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true});
  await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  await page.goto(url+'#lesson/vector-add');
  const get=id=>page.locator('#'+id),editor=page.getByRole('textbox',{name:'Python program source'});
  await get('map-foundations').waitFor();const panel=get('observed-launch-panel');
  await panel.locator('summary').press('Enter');
  assert.match(await get('observed-launch-status').innerText(),/Run Python/);
  const source=async()=>{await get('editor-tools').evaluate(el=>el.open=true);const [d]=await Promise.all([page.waitForEvent('download'),get('download-source').click()]);const s=await readFile(await d.path(),'utf8');await get('editor-tools').evaluate(el=>el.open=false);return s;};
  const starter=await source(),ids=new Set();
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('cuda-python-lab-v1')).results?.['vector-add']?.[0]);
  async function edit(s){await editor.press('Control+a');await page.keyboard.insertText(s);}
  async function execute(expected,stdout,runSource){
    await get('run').click();
    await get('observed-launch-status').filter({hasText:/completed CUDA launch|Python finished without/}).waitFor({timeout:90000});
    await page.waitForFunction(({runSource,ids})=>{const r=JSON.parse(localStorage.getItem('cuda-python-lab-v1')).results?.['vector-add']?.[0];return r?.source===runSource&&!ids.includes(r.runId)}, {runSource,ids:[...ids]});
    const r=await saved();assert.equal(r.caseId,'three');assert.equal(r.source,runSource);assert.ok(r.runId);assert.equal(r.runId,r.launchReport.runId);ids.add(r.runId);
    assert.deepEqual(r.launchReport.launches,expected);assert.equal(r.output,stdout);if(expected.length)assert.match(r.ptx,/\.entry/);
    if(process.env.LAUNCH_EVIDENCE)t.diagnostic(JSON.stringify(r));
    return r;
  }
  await execute([launchRecord(1,'kernel',2,2)],'out = [11.0, 22.0, 33.0]',starter);
  assert.match(await get('observed-launch-comparison').innerText(),/Matches the source prediction/);
  for(const [label,block,stdout] of [['1 × 4',4,'out = [11.0, 22.0, 33.0]'],['1 × 2',2,'out = [11.0, 22.0, 0.0]']]){
    await get('map-small-launch').getByRole('button',{name:label,exact:true}).tap();await get('map-apply').click();
    await get('observed-launch-status').filter({hasText:'different Python'}).waitFor();
    assert.equal(await get('observed-launch-list').isVisible(),false);
    await execute([launchRecord(1,'kernel',1,block)],stdout,starter.replace('kernel[2, 2]',`kernel[1, ${block}]`));
  }
  // Same sum of zero can hide a missing write. The marker exposes it.
  await get('map-diagnostic').locator('summary').click();
  await get('map-pair').selectOption('cancel');
  await get('map-apply').click();
  const missingZero=starter.replace('kernel[2, 2]','kernel[1, 2]').replace('    b = cuda.to_device(b_host)','    b_host[-1] = -a_host[-1]\n    b = cuda.to_device(b_host)');
  await execute([launchRecord(1,'kernel',1,2)],'out = [11.0, 22.0, 0.0]',missingZero);
  assert.match(await get('map-observed').innerText(),/comparing this element alone would pass/);
  await get('map-initial').selectOption('-1');await get('map-apply').click();
  const marker=missingZero.replace('np.zeros(3, dtype=np.float32)','np.full(3, -1, dtype=np.float32)');
  await execute([launchRecord(1,'kernel',1,2)],'out = [11.0, 22.0, -1.0]',marker);
  assert.match(await get('map-observed').innerText(),/unchanged initial value differs/);
  await get('map-small-launch').getByRole('button',{name:'2 × 2',exact:true}).click();await get('map-apply').click();
  await execute([launchRecord(1,'kernel',2,2)],'out = [11.0, 22.0, 0.0]',marker.replace('kernel[1, 2]','kernel[2, 2]'));
  const custom=starter.replaceAll(/\bkernel\b/g,'add_values').replace(/(    add_values\[2, 2\][^\n]*)/,'$1\n'+starter.match(/    kernel\[2, 2\][^\n]*/)[0].replace('kernel[2, 2]','add_values[1, 4]'));
  await edit(custom);await get('map-unavailable').waitFor();await execute([launchRecord(1,'add_values',2,2),launchRecord(2,'add_values',1,4)],'out = [11.0, 22.0, 33.0]',custom);
  assert.match(await get('observed-launch-comparison').innerText(),/no recognized source map/);
  await edit(custom.replace(/(    add_values\[1, 4\][^\n]*)/,'$1\n    raise ValueError("after launch")'));
  await get('run').click();await get('observed-launch-status').filter({hasText:'run failed'}).waitFor({timeout:90000});
  assert.equal(await get('observed-launch-list').isVisible(),false);assert.match(await get('run-output').innerText(),/after launch/);
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('cuda-python-lab-v1')).results?.['vector-add']?.[0]?.error);
  assert.equal((await saved()).launchReport,undefined);
  if(process.env.LAUNCH_EVIDENCE)t.diagnostic(JSON.stringify({failed:await saved()}));
  const zero='print("no CUDA")\n';await edit(zero);await execute([],'no CUDA',zero);
  await edit('while True:\n    pass\n');await get('run').click();assert.match(await get('observed-launch-status').textContent(),/Run in progress/);
  await get('stop').click();assert.match(await get('observed-launch-status').textContent(),/Run stopped/);
  assert.equal(await get('observed-launch-list').isVisible(),false);
  assert.equal((await saved()).source,zero);
  if(process.env.LAUNCH_EVIDENCE)t.diagnostic(JSON.stringify({cancelled:{source:'while True:\n    pass\n',status:await get('observed-launch-status').innerText(),retained:await saved()}}));
  await page.reload();await get('map-unavailable').waitFor();
  await panel.locator('summary').evaluate(el=>el.parentElement.open=true);
  assert.match(await get('observed-launch-status').textContent(),/different Python|Run stopped/);
});
