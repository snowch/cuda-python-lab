import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {masteryLessons} from '../dist/mastery-catalog.mjs';
import {admitMastery,evaluateMastery} from '../src/mastery.mjs';
import {budget,machine} from '../src/mastery-budget.mjs';
import * as batch2 from '../docs/curriculum-expansion/m3-batch-2/cases.mjs';
import * as batch3 from '../docs/curriculum-expansion/m3-batch-3/cases.mjs';
import {serveBuild,launchChromium} from './browser-support.mjs';
import {measureCompactFlow,freshRun} from './compact-experiment-support.mjs';

const routes=['mastery-volume','mastery-scatter','mastery-block-choice'];
const evidence=process.env.CUDA136_EVIDENCE;
const save=async(name,data)=>{if(evidence){await mkdir(evidence,{recursive:true});await writeFile(join(evidence,name),JSON.stringify(data,null,2));}};
const widths=[320,390,820,1440],themes=['light','dark'];
const sha=s=>createHash('sha256').update(s).digest('hex');
const volume=routes[0],scatter=routes[1],choice=routes[2];
const choiceOrder=['worked-32','compare-64','omit-final-block','held-out-129'];
const outputOf=fields=>Object.entries(fields).map(([key,v])=>key+' = '+(key.endsWith('dtype')?v:JSON.stringify(v))).join('\n');
const descriptor=source=>source.replace(/^"""[\s\S]*?"""/,'"""Independent practice: fill the blank kernel body in the course task."""');
async function referenceSource(slug,f){
  const lab=slug.slice(8),batch=slug===choice?3:2,api=batch===3?batch3:batch2;
  const fixture=api.cases.find(c=>c.id===f.id&&(batch===3||c.lab===lab));
  const base=await readFile(new URL('../docs/curriculum-expansion/m3-batch-'+batch+'/'+lab+'.py',import.meta.url),'utf8');
  return descriptor(api.program(base,fixture));
}
function solution(slug,f){
  if(slug===volume){
    const [d,h,w]=f.shape;
    const threads=d===1?[1,1,1]:[1,2,2],grid=[w,Math.ceil(h/threads[1]),Math.ceil(d/threads[2])];
    return f.program.replace('    pass','    col, row, sl = cuda.grid(3)\n    if col < width and row < height and sl < depth:\n        flat = (sl * height + row) * width + col\n        out[flat] = values[flat] + col + 10 * row + 100 * sl')
      .replace(/^    threads = .*$/m,'    threads = ('+threads.join(', ')+')').replace(/^    blocks = .*$/m,'    blocks = ('+grid.join(', ')+')');
  }
  if(slug===scatter)return f.program.replace('    pass','    idx = cuda.grid(1)\n    if idx < n:\n        target = destinations[idx]\n        if target >= 0 and target < bins:\n            cuda.atomic.add(out, target, values[idx])');
  return f.program.replace('WIDTH = 32','WIDTH = 64').replace('    pass','    idx = cuda.grid(1)\n    if idx < n:\n        out[idx] = values[idx] * 3 - 2');
}
function wrong(slug,f,source){
  const py=slug===volume?source.replace('100 * sl','100 * sl + 1'):slug===scatter?source.replace('values[idx])','values[idx] + 1)'):source.replace('out[idx] = values[idx] * 3 - 2','out[idx] = values[idx] * 3 - 1');
  assert.notEqual(py,source,'wrong test must change executable source');
  if(slug===choice)assert.match(py,/^        out\[idx\] = values\[idx\] \* 3 - 1$/m);
  const out=slug===scatter?f.oracle.out.map((v,i)=>v+f.dest.filter(d=>d===i).length):f.oracle.out.map(v=>v+1);
  return {py,fields:{...f.oracle,out}};
}
function blankFields(slug,f){return {...f.oracle,out:f.oracle.out.map(()=>slug===scatter?0:-9999)};}

test('Extended admission, logical shape, bin feedback, exact run and launch identity',async()=>{
  assert.deepEqual(masteryLessons[choice].cases.map(f=>f.id),choiceOrder);
  for(const slug of routes)for(const f of masteryLessons[slug].cases){
    const api=slug===choice?batch3:batch2,staged=api.cases.find(c=>c.id===f.id&&(slug===choice||c.lab===slug.slice(8)));
    assert.deepEqual(f.oracle,api.expected(staged).oracle);assert.deepEqual(f.observed,api.expected(staged).observed);
    assert.ok(!admitMastery(slug,f,f.program).error,f.id);
    if(f.guided)assert.ok(!admitMastery(slug,f,f.guided).error);
    if(!f.challenge)continue;
    const py=solution(slug,f),a=admitMastery(slug,f,py);
    assert.ok(!a.error,JSON.stringify(a));assert.equal(a.blank,false);assert.equal(a.known,false);
    assert.equal(admitMastery(slug,f,f.program).blank,true);
    assert.ok(!admitMastery(slug,f,await referenceSource(slug,f)).error);
    const result=fields=>({source:py,caseId:f.id,status:'Ran in GPGPU-Sim.',runId:'unit-test',launchReport:{runId:'unit-test',launches:a.launches.map((l,i)=>({...l,ordinal:i+1}))},output:outputOf(fields)});
    assert.equal(evaluateMastery(slug,f,py,result(f.oracle)).passed,true);
    for(const field of ['shape','dtype',...(slug===volume?['logical_shape']:[])]){
      const r=evaluateMastery(slug,f,py,result({...f.oracle,[field]:field==='dtype'?'float32':[99]}));
      assert.equal(r.passed,false);assert.match(r.message,/expected/i);
    }
    const fields={...f.oracle,out:f.oracle.out.map((v,i)=>i===0?v+1:v)};
    const r=evaluateMastery(slug,f,py,result(fields));
    assert.equal(r.passed,false);
    if(slug===volume)assert.match(r.message,/Flat index 0 refers to voxel/);
    if(slug===scatter){assert.match(r.message,/Bin 0 contributors/);assert.match(r.message,/Conservation: input total/);}
    assert.equal(evaluateMastery(slug,f,py+'\n',result(f.oracle)),null);
    const invalidLaunch=result(f.oracle);invalidLaunch.launchReport.launches[0].grid=[999,1,1];
    assert.equal(evaluateMastery(slug,f,py,invalidLaunch).passed,false);
  }
  const v=masteryLessons[volume].cases[0],s=masteryLessons[scatter].cases[0],b=masteryLessons[choice].cases[0];
  const bad=[
    [volume,v,v.program.replace(' and z < depth','')],
    [volume,v,v.program.replace('(z * height + y) * width + x','(z * height + y) * width + x + 1')],
    [volume,v,v.program.replace('values[i]','values[i + 1]')],
    [volume,v,v.program.replace('out[i]','out[i + 1]')],
    [volume,v,v.program.replace('threads = (2, 2, 2)','threads = (0, 2, 2)')],
    [volume,v,v.program.replace(/^    blocks = .*$/m,'    blocks = (1, 1, 1)')],
    [volume,v,v.program.replace(/^    blocks = .*$/m,'    blocks = (99, 99, 99)')],
    [volume,v,v.program.replace(/^SHAPE = .*$/m,'SHAPE = [1,1,1]')],
    [scatter,s,s.program.replace(/^DEST = .*$/m,'DEST = [99,1,3,1,3]')],
    [scatter,s,s.program.replace('0 <= d and d < bins','d < bins')],
    [scatter,s,s.program.replace('cuda.atomic.add(out, d, values[i])','out[d] += values[i]')],
    [scatter,s,s.program.replace('destinations[i]','destinations[i+1]')],
    [choice,b,b.program.replace('WIDTH = 32','WIDTH = 0')],
    [choice,b,b.program.replace('OMIT_LAST_BLOCK = False','OMIT_LAST_BLOCK = True')],
  ];
  const smaller=v.program.replace('threads = (2, 2, 2)','threads = (1, 2, 2)');
  assert.match(admitMastery(volume,v,smaller).error,/divides each dimension by 2/);
  const larger=v.program.replace('threads = (2, 2, 2)','threads = (3, 2, 2)');
  const covering=admitMastery(volume,v,larger);
  assert.equal(covering.error,undefined);
  assert.deepEqual(covering.launches[0].grid,[3,1,2]);
  assert.deepEqual(covering.launches[0].block,[3,2,2]);
  const rejected=bad.map(([slug,f,py])=>{assert.notEqual(py,f.program);const a=admitMastery(slug,f,py);assert.ok(a.error,py);return {slug,case:f.id,sourceSha256:sha(py),error:a.error,executed:false};});
  await save('admission-rejections.json',rejected);
});
test('Accepted hypothetical budget: independent enumeration, all cap ties, finite grids, warp rounding and invalid model inputs',()=>{
  for(const [width,sharedBytes,blocks,want,warps,groups] of [[32,256,3,4,4,1],[32,512,5,2,2,2],[64,256,2,2,4,1],[64,0,1,2,4,1],[32,0,9,4,4,2],[33,0,5,2,4,2],[32,1025,5,0,0,null],[129,0,1,0,0,null],[64,512,5,2,4,2]]){
    const b=budget({width,sharedBytes,blocks});
    let enumerated=0;for(let k=0;k<=machine.slots;k++)if(k*width<=machine.threads&&k*Math.ceil(width/32)<=machine.warps&&k*sharedBytes<=machine.sharedBytes)enumerated=k;
    assert.equal(b.residentBlocks,enumerated);assert.equal(b.residentBlocks,want);assert.equal(b.residentWarps,warps);assert.equal(b.minimumToyGroups,groups);assert.equal(b.finiteGridUpperBound,Math.min(blocks,2*want));
  }
  assert.deepEqual(budget({width:32,sharedBytes:256,blocks:3}).limiting,['threads','warps','slots','shared']);
  assert.equal(budget({width:64,sharedBytes:0,blocks:1}).bounds.shared,null);
  assert.deepEqual(budget({width:64,sharedBytes:512,blocks:5}).limiting,['threads','warps','shared']);
  for(const c of [{width:0,sharedBytes:0,blocks:1},{width:32,sharedBytes:-1,blocks:1},{width:32,sharedBytes:0,blocks:0},{width:32.5,sharedBytes:0,blocks:1}])assert.throws(()=>budget(c));
});
function assertFlow(g,width){
  assert.equal(g.scrollWidth,width);assert.ok(g.task.bottom<=g.continuation.top&&g.continuation.bottom<=g.prompt.top);
  assert.ok(g.prompt.bottom<=g.prediction.top&&g.prediction.bottom<=g.source.top);
  assert.ok(g.editorToRun>=0&&g.editorToRun<=44,JSON.stringify(g));assert.ok(g.run.bottom<=g.console.top);
}
async function capture(page,name,element){
  if(!evidence)return;await mkdir(evidence,{recursive:true});await page.locator(element).evaluate(el=>el.scrollIntoView({block:'center'}));await page.screenshot({path:join(evidence,name+'.jpg'),type:'jpeg',quality:72});
}
test('New practice models and compact task flow at all widths in both themes', {timeout:180000},async t=>{
  const base=await serveBuild(t),browser=await launchChromium(t),records=[];
  for(const width of widths)for(const theme of themes){
    const page=await browser.newPage({viewport:{width,height:900},hasTouch:true,colorScheme:theme,reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    if(width===390||width===820){
      await page.goto(base+'#lesson/first-value');await page.locator('#source .cm-content').waitFor();
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      await capture(page,`${width}-${theme}-first-value`,'#run');
    }
    for(const slug of routes){
      await page.goto(base+'#lesson/'+slug);await page.locator('#source .cm-content').waitFor();
      const id=n=>page.locator('#'+n),g=await measureCompactFlow(page);assertFlow(g,width);records.push({slug,width,theme,...g});
      if(slug===volume){
        const wording=await id('mastery-supported').innerText();assert.match(wording,/divides each dimension by 2 for threads \(2, 2, 2\)/);assert.match(wording,/explicit covering block triples unless the unchanged formula still covers every axis/);
        await capture(page,`${width}-${theme}-volume-patterns`,'#mastery-supported');
        await id('mastery-slice').selectOption('2');const cells=id('mastery-coordinates').locator('button');await cells.first().tap();await cells.first().press('End');
        assert.match(await id('mastery-coordinate').textContent(),/flat offset 29/);
        assert.equal(await cells.last().getAttribute('aria-pressed'),'true');
      }else if(slug===scatter){
        const cells=id('mastery-coordinates').locator('button');await cells.nth(1).tap();
        assert.match(await id('mastery-coordinate').textContent(),/input\[0\] = 5, input\[1\] = -2, input\[3\] = 7/);
        await cells.nth(1).press('End');assert.match(await id('mastery-coordinate').textContent(),/no contributions/);
      }else{
        const optionLabels=await id('case').locator('option').allTextContents();
        assert.deepEqual(optionLabels,choiceOrder.map(caseId=>masteryLessons[choice].cases.find(f=>f.id===caseId).label));
        assert.deepEqual(await id('guided-task').locator('option').evaluateAll(es=>es.map(e=>e.value)),['explore','worked','compare','omit','held']);
        records.at(-1).optionLabels=optionLabels;
        const editorSource=await id('source').innerText(),runStatus=await id('run-status').textContent();
        for(const [value,shared,blocks,message] of [[64,512,5,/capacity 4; finite-grid bound 4; minimum toy groups 2/],[33,0,5,/capacity 4/],[32,1025,5,/capacity 0/]]){
          await id('budget-width').fill(String(value));await id('budget-shared').fill(String(shared));await id('budget-blocks').fill(String(blocks));
          assert.match(await id('budget-summary').textContent(),message);
        }
        assert.match(await id('budget-status').textContent(),/Impossible/);
        await capture(page,`${width}-${theme}-budget-impossible`,'#budget-results');
        await id('budget-width').fill('0');assert.ok(await id('budget-results').isHidden());
        assert.match(await id('budget-status').textContent(),/No program was run/);
        assert.equal(await id('source').innerText(),editorSource);assert.equal(await id('run-status').textContent(),runStatus);
        await id('budget-width').fill('32');await id('budget-shared').fill('256');await id('budget-blocks').fill('3');
        await capture(page,`${width}-${theme}-budget-worked`,'#budget-results');
      }
      await capture(page,`${width}-${theme}-${slug}-model`,'#mastery-model');
      await id('continue-to-prediction').tap();assert.equal(await page.locator(':focus').getAttribute('id'),'prediction');
      await capture(page,`${width}-${theme}-${slug}-flow`,'#run');
    }
    assert.deepEqual(errors,[]);await page.close();
  }
  await save('geometry.json',records);
});
test('All prescribed integrated cases plus blank, wrong and independent correct real simulator submissions', {timeout:600000},async t=>{
  const base=await serveBuild(t),browser=await launchChromium(t),records=[],ids=new Set(),freshGeometry=[];
  for(const slug of routes){
    const l=masteryLessons[slug],page=await browser.newPage({viewport:{width:390,height:900},hasTouch:true,reducedMotion:'reduce'});
    await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
    const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.goto(base+'#lesson/'+slug);
    const id=n=>page.locator('#'+n),editor=page.getByRole('textbox',{name:'Python program source'});
    const saved=()=>id('work-status').filter({hasText:'Learner work saved'}).waitFor();
    async function edit(py){await editor.press('Control+a');await page.keyboard.insertText(py);await saved();}
    async function download(n){const [f]=await Promise.all([page.waitForEvent('download'),id(n).click()]);return readFile(await f.path(),'utf8');}
    async function exports(py,f,label){
      await id('editor-tools').evaluate(e=>e.open=true);const actual=await download('download-source');assert.equal(actual,py);await id('editor-tools').evaluate(e=>e.open=false);
      const raw=await download('download-notebook'),book=JSON.parse(raw);assert.equal(book.cells.at(-1).source,py);assert.equal(book.metadata.cuda_lab.case,f.id);
      if(evidence){const path=join(evidence,slug+'--'+f.id+'--'+label);await writeFile(path+'.py',actual);await writeFile(path+'.ipynb',raw);}
      return {sourceSha256:sha(actual),notebookSourceSha256:sha(book.cells.at(-1).source),notebookFileSha256:sha(raw)};
    }
    let guidedChoice,independentChoice;
    const selectIdentity=async caseId=>{
      const f=l.cases.find(c=>c.id===caseId),index=l.cases.findIndex(c=>c.id===caseId);
      assert.ok(f);await id('case').selectOption({label:f.label});await saved();
      assert.equal(await id('case').inputValue(),String(index));
      assert.equal(await id('case').locator('option:checked').textContent(),f.label);
      return {f,index};
    };
    for(const f of l.cases){
      const {index}=await selectIdentity(f.id);
      if(slug===choice&&f.id==='omit-final-block'){
        assert.equal(await id('guided-task').inputValue(),'omit');
        assert.match(await id('task-action').textContent(),/OMIT_LAST_BLOCK = True/);
        await capture(page,'block-choice-guided-task','#task-action');
      }
      if(slug===choice&&f.id==='held-out-129'){
        assert.ok(guidedChoice,'guided diagnostic must have executed before independent');
        assert.equal(await id('guided-task').inputValue(),'held');
        assert.match(await id('task-action').textContent(),/Choose WIDTH 32 or 64 for N=129/);
        assert.equal(await id('prediction').inputValue(),'');
        assert.ok(await id('mastery-result-table').isHidden());
        await capture(page,'block-choice-independent-task','#task-action');
      }
      const run=async(label,source,expected,pass)=>{
        try{
          const response=await freshRun(page,slug,index,f,source,()=>id('run').tap());
          assert.ok(!ids.has(response.result.runId));ids.add(response.result.runId);
          const a=evaluateMastery(slug,f,source,response.result);assert.ok(a,JSON.stringify(response.result));assert.equal(a.passed,pass,a.message);assert.deepEqual(a.fields,expected);
          assert.equal(await id('mastery-verdict').textContent(),a.message);
          if(slug===volume)assert.match(a.message,/Observed axis extents/);
          if(slug===choice)assert.match(a.message,/Observed launch: .*logical threads/);
          if(slug===scatter)assert.match(a.message,/Conservation: input total/);
          for(const [i,l] of a.launches.entries())assert.equal(await id('mastery-launches').locator('li').nth(i).textContent(),`${l.kernel}: grid (${l.grid.join(', ')}), block (${l.block.join(', ')}).`);
          const exported=await exports(source,f,label);
          records.push({slug,fixture:f.id,label,...response,assessment:a,...exported});await save('runs.json',records);return response;
        }catch(err){
          const failure={slug,fixture:f.id,label,source,error:String(err),console:await id('run-output').textContent().catch(()=>null),status:await id('run-status').textContent().catch(()=>null),stored:await page.evaluate(()=>localStorage.getItem('cuda-python-lab-v1')).catch(()=>null)};
          await save('first-failure.json',failure);await capture(page,'first-failure','#run-output').catch(()=>{});throw err;
        }
      };
      if(f.challenge){
        assert.ok(await id('mastery-model').isHidden());assert.ok(await id('mastery-hint').isHidden());
        await id('complete').check();await saved();assert.doesNotMatch(await id('mastery-verdict').textContent(),/passed/);
        await capture(page,slug+'--'+f.id+'--blank','#source');
        await run('blank',f.program,blankFields(slug,f),false);assert.ok(await id('mastery-hint').isVisible());
        await id('mastery-hint').locator('summary').click();
        const accepted=await referenceSource(slug,f);await edit(accepted);await run('staged-reference',accepted,f.oracle,true);
        const py=solution(slug,f),bad=wrong(slug,f,py);assert.notEqual(py,accepted);
        await edit(bad.py);assert.ok(await id('mastery-result-table').isHidden());await run('wrong',bad.py,bad.fields,false);
        await edit(py);const correctRun=await run('independent-correct',py,f.oracle,true);
        if(slug===choice)independentChoice={caseId:f.id,index,source:py,runId:correctRun.result.runId,output:correctRun.result.output};
        if(index===l.cases.findIndex(c=>c.challenge)){
          for(const width of widths)for(const theme of themes){
            await page.setViewportSize({width,height:900});await page.emulateMedia({colorScheme:theme});const g=await measureCompactFlow(page);assertFlow(g,width);
            assert.ok(g.output);assert.equal(await id('mastery-result-table').evaluate(e=>e.scrollWidth<=e.clientWidth+1),true);
            freshGeometry.push({slug,fixture:f.id,width,theme,...g});await capture(page,`${width}-${theme}-${slug}-result`,'#mastery-feedback');
          }
          await page.setViewportSize({width:390,height:900});await page.emulateMedia({colorScheme:'light'});
        }
        await id('editor-tools').evaluate(e=>e.open=true);await id('restore').click();await saved();assert.ok(await id('mastery-result-table').isHidden());
        await id('editor-tools').evaluate(e=>e.open=true);await id('undo-restore').click();await saved();await page.reload();
        await id('mastery-verdict').filter({hasText:'Independent case passed'}).waitFor();
        const unsafe=slug===volume?py.replace('out[flat]','out[flat + 1]'):slug===scatter?py.replace('cuda.atomic.add(out, target, values[idx])','out[target] += values[idx]'):py.replace('WIDTH = 64','WIDTH = 0');
        await edit(unsafe);await id('run').click();await id('run-status').filter({hasText:'Program not run'}).waitFor();
        assert.ok(await id('mastery-result-table').isHidden());await id('mastery-review-patterns').click();assert.equal(await page.locator(':focus').evaluate(e=>e.parentElement.id),'mastery-supported');
        await edit(py);await id('prediction').fill('Independent prediction '+f.id);await saved();
      }else if(f.guided){
        await edit(f.guided);const guidedRun=await run('guided-negative',f.guided,f.observed,false);
        if(slug===choice){guidedChoice={caseId:f.id,index,source:f.guided,runId:guidedRun.result.runId,output:guidedRun.result.output};await id('prediction').fill('Guided omission leaves six sentinels');await saved();}
        await capture(page,slug+'--'+f.id+'--negative','#mastery-feedback');
      }else await run('worked',f.program,f.oracle,true);
    }
    const first=l.cases.find(f=>f.challenge);
    if(slug===choice){
      // Reopen both by identity; exact run and separate draft/prediction must survive.
      assert.ok(guidedChoice&&independentChoice);
      const readStored=async c=>page.evaluate(({slug,index})=>{
        const s=JSON.parse(localStorage.getItem('cuda-python-lab-v1'));return {result:s.results[slug][index],program:s.programs[slug][index]};
      },{slug,index:c.index});
      await selectIdentity(guidedChoice.caseId);
      assert.equal(await id('prediction').inputValue(),'Guided omission leaves six sentinels');
      assert.equal(await id('run-output').textContent(),guidedChoice.output);
      assert.match(await id('mastery-verdict').textContent(),/Inspect the difference/);
      const guidedStored=await readStored(guidedChoice);
      assert.equal(guidedStored.result.caseId,guidedChoice.caseId);assert.equal(guidedStored.result.runId,guidedChoice.runId);assert.equal(guidedStored.program,guidedChoice.source);
      await capture(page,'block-choice-guided-revisit','#mastery-verdict');
      await selectIdentity(independentChoice.caseId);
      const independentStored=await readStored(independentChoice);
      assert.equal(independentStored.result.caseId,independentChoice.caseId);assert.equal(independentStored.result.runId,independentChoice.runId);assert.equal(independentStored.program,independentChoice.source);
      assert.match(await id('mastery-verdict').textContent(),/Independent case passed/);
      await capture(page,'block-choice-independent-revisit','#mastery-verdict');
      await save('block-choice-identity-transition.json',{displayedOrder:await id('case').locator('option').allTextContents(),fixtureOrder:l.cases.map(f=>f.id),guidedChoice,independentChoice,guidedStored,independentStored});
    }else await selectIdentity(first.id);
    assert.equal(await id('prediction').inputValue(),'Independent prediction '+first.id);
    await exports(solution(slug,first),first,'revisited');
    assert.deepEqual(errors,[]);await page.close();
  }
  await save('fresh-geometry.json',freshGeometry);
});
test('All three new routes execute after a downloaded offline reload', {timeout:180000},async t=>{
  const base=await serveBuild(t),browser=await launchChromium(t),context=await browser.newContext({viewport:{width:390,height:900}});
  await context.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  const page=await context.newPage();await page.goto(base+'?download=1#lesson/'+volume);
  const id=n=>page.locator('#'+n);
  await id('app-status-dialog').waitFor({state:'visible'});await id('app-status-close').click();
  await id('app-status-open').click();await id('download-update').filter({hasText:'Save offline copy'}).click();
  await id('version-status').filter({hasText:'Downloaded and ready to use offline'}).waitFor({timeout:90000});await id('app-status-close').click();
  await context.setOffline(true);const records=[];
  try{for(const slug of routes){await page.goto(base+'#lesson/'+slug);await page.reload();await page.getByRole('textbox',{name:'Python program source'}).waitFor();const f=masteryLessons[slug].cases[0],r=await freshRun(page,slug,0,f,f.program);assert.deepEqual(evaluateMastery(slug,f,f.program,r.result).fields,f.oracle);records.push({slug,...r});}}
  finally{await context.setOffline(false);}
  await save('downloaded-offline.json',records);
});

test('Each new route retains exact current source during quota failure and retry', async t=>{
  const base=await serveBuild(t),browser=await launchChromium(t),records=[];
  for(const slug of routes){
    const page=await browser.newPage(),id=n=>page.locator('#'+n);
    await page.goto(base+'#lesson/'+slug);
    const l=masteryLessons[slug],index=l.cases.findIndex(f=>f.challenge),f=l.cases[index],py=solution(slug,f);
    const editor=page.getByRole('textbox',{name:'Python program source'});
    await editor.waitFor();await id('case').selectOption(String(index));
    await id('work-status').filter({hasText:'Learner work saved'}).waitFor();
    await page.evaluate(()=>{
      const set=Storage.prototype.setItem;
      Storage.prototype.setItem=function(key,value){if(key==='cuda-python-lab-v1')throw new DOMException('Injected quota failure','QuotaExceededError');return set.call(this,key,value);};
      window.enableWrites=()=>{Storage.prototype.setItem=set;};
    });
    await editor.press('Control+a');await page.keyboard.insertText(py);await id('prediction').fill('Recovery retains '+slug);
    await id('work-status').filter({hasText:'could not be saved'}).waitFor();
    const download=async n=>{const [file]=await Promise.all([page.waitForEvent('download'),id(n).click()]);return readFile(await file.path(),'utf8');};
    const backup=JSON.parse(await download('export-work'));
    assert.equal(backup.tab.programs[slug][index],py);assert.equal(backup.tab.caseAnswers[slug][f.id],'Recovery retains '+slug);
    await page.evaluate(()=>window.enableWrites());await id('retry-save').click();await id('work-status').filter({hasText:'Learner work saved'}).waitFor();
    await page.reload();await id('prediction').waitFor();assert.equal(await id('prediction').inputValue(),'Recovery retains '+slug);
    await id('editor-tools').evaluate(e=>e.open=true);assert.equal(await download('download-source'),py);
    records.push({slug,case:f.id,source:py,backup,restoredPrediction:await id('prediction').inputValue()});
    await page.close();
  }
  await save('recovery.json',records);
});
