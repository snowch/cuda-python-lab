import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {masteryLessons} from '../dist/mastery-catalog.mjs';
import {admitMastery,evaluateMastery} from '../src/mastery.mjs';
import {reference} from '../docs/curriculum-expansion/m3-batch-1/cases.mjs';
import {serveBuild,launchChromium} from './browser-support.mjs';
import {measureCompactFlow,freshRun} from './compact-experiment-support.mjs';

const evidence=process.env.CUDA134_EVIDENCE;
const save=async(name,data)=>{if(evidence){await mkdir(evidence,{recursive:true});await writeFile(join(evidence,name),JSON.stringify(data,null,2));}};
const widths=[320,390,820,1440],themes=['light','dark'];
const matrix='mastery-rectangular',vector='mastery-adversarial';
const solution=(slug,f)=>slug===matrix?
  f.program.replace('    pass','    x, y = cuda.grid(2)\n    if x < cols and y < rows:\n        out[y, x] = values[y, x] + y * 10 + x'):
  f.program.replace('    pass','    idx = cuda.grid(1)\n    if idx < n:\n        out[idx] = values[idx] + values[idx]')
    .replace('    pass','    start = cuda.grid(1)\n    step = cuda.gridDim.x * cuda.blockDim.x\n    for loc in range(start, n, step):\n        cuda.atomic.add(visits, loc, 1)');
const outputOf=fields=>Object.entries(fields).map(([key,v])=>key+' = '+(key.endsWith('dtype')?v:JSON.stringify(v))).join('\n');
test('Bounded admission, exact run identity and all mismatch fields',()=>{
  for(const [slug,l] of Object.entries(masteryLessons).filter(([slug])=>[matrix,vector].includes(slug)))for(const f of l.cases){
    assert.ok(!admitMastery(slug,f,f.program).error,f.id);
    if(f.guided)assert.ok(!admitMastery(slug,f,f.guided).error,f.id);
    if(f.challenge){
      assert.match(f.program,/    pass/);
      assert.equal(admitMastery(slug,f,f.program).blank,true);
      const source=solution(slug,f),admitted=admitMastery(slug,f,source);
      assert.equal(admitted.blank,false);
      assert.deepEqual(admitted.oracle,reference(slug.slice(8),f.input));
      const fields=admitted.oracle,make=values=>({source,caseId:f.id,status:'Ran in GPGPU-Sim.',runId:'synthetic-unit-test',launchReport:{runId:'synthetic-unit-test',launches:admitted.launches.map((l,i)=>({...l,ordinal:i+1}))},output:outputOf(values)});
      assert.equal(evaluateMastery(slug,f,source,make(fields)).passed,true);
      for(const key of Object.keys(fields)){
        const wrong={...fields,[key]:key.endsWith('dtype')?'float32':key.endsWith('shape')?[123]:fields[key].map((n,i)=>i===0?(Array.isArray(n)?n.map(v=>v+1):n+1):n)};
        const assessed=evaluateMastery(slug,f,source,make(wrong));
        assert.equal(assessed.passed,false,key);
        assert.match(assessed.message,/expected/i);
      }
      assert.equal(evaluateMastery(slug,f,source+'\n',make(fields)),null);
    }
    for(const rejected of [f.program.replace(/^INPUT = .*$/m,'INPUT = []'),f.program.replace(/^INPUT = .*$/m,'INPUT = [101]'),f.program.replace('def main():','def main():\n    print("unexpected host edit")'),f.program.replace('@cuda.jit','@cuda.jit\n# altered\ninvalid')])
      assert.ok(admitMastery(slug,f,rejected).error);
  }
});
function assertFlow(g,width){
  assert.equal(g.scrollWidth,width);
  assert.ok(g.task.bottom<=g.continuation.top&&g.continuation.bottom<=g.prompt.top);
  assert.ok(g.prompt.bottom<=g.prediction.top&&g.prediction.bottom<=g.source.top);
  assert.ok(g.editorToRun>=0&&g.editorToRun<=44,JSON.stringify(g));
  assert.ok(g.run.bottom<=g.console.top);
}
test('Practice layout, coordinate selection, keyboard and touch at all viewports', {timeout:180000},async t=>{
  const base=await serveBuild(t),browser=await launchChromium(t),records=[];
  if(evidence)await mkdir(evidence,{recursive:true});
  for(const width of widths)for(const theme of themes){
    const page=await browser.newPage({viewport:{width,height:900},hasTouch:true,colorScheme:theme,reducedMotion:'reduce'});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    for(const slug of (width===390||width===820?['first-value',matrix,vector]:[matrix,vector])){
      await page.goto(base+'#lesson/'+slug);await page.locator('#source .cm-content').waitFor();
      if(slug==='first-value'){assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);}
      else{
        const g=await measureCompactFlow(page);assertFlow(g,width);records.push({slug,width,theme,...g});
        if(slug===matrix){
          const cell=page.locator('#mastery-coordinates button').first();
          await cell.tap();await cell.press('End');
          assert.match(await page.locator('#mastery-coordinate').textContent(),/outside an axis/);
          assert.equal(await page.locator('#mastery-coordinates button').last().getAttribute('aria-pressed'),'true');
        }
        await page.locator('#continue-to-prediction').tap();
        assert.equal(await page.locator(':focus').getAttribute('id'),'prediction');
      }
      if(evidence&&slug===matrix){await page.locator('#mastery-model').evaluate(e=>e.scrollIntoView({block:'center'}));await page.screenshot({path:join(evidence,`${width}-${theme}-rectangular-model.jpg`),type:'jpeg',quality:68});}
      if(evidence){await mkdir(evidence,{recursive:true});await page.locator('#run').evaluate(e=>e.scrollIntoView({block:'center'}));await page.screenshot({path:join(evidence,`${width}-${theme}-${slug}-flow.jpg`),type:'jpeg',quality:68});}
    }
    assert.deepEqual(errors,[]);await page.close();
  }
  await save('geometry.json',records);
});
test('Actual Chromium practice runs, independent edits, restore and export', {timeout:600000},async t=>{
  const base=await serveBuild(t),browser=await launchChromium(t),records=[],ids=new Set(),freshGeometry=[];
  for(const [slug,l] of Object.entries(masteryLessons).filter(([slug])=>[matrix,vector].includes(slug))){
    const page=await browser.newPage({viewport:{width:390,height:900},hasTouch:true,reducedMotion:'reduce'});
    await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
    await page.goto(base+'#lesson/'+slug);
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    const id=n=>page.locator('#'+n),editor=page.getByRole('textbox',{name:'Python program source'});
    const saved=()=>id('work-status').filter({hasText:'Learner work saved'}).waitFor();
    async function edit(text){await editor.press('Control+a');await page.keyboard.insertText(text);await saved();}
    async function download(n){const [f]=await Promise.all([page.waitForEvent('download'),id(n).click()]);return readFile(await f.path(),'utf8');}
    for(const [index,f] of l.cases.entries()){
      await id('case').selectOption(String(index));await saved();
      const run=async(label,source,expected,pass)=>{
        const response=await freshRun(page,slug,index,f,source,()=>id('run').tap());
        assert.ok(!ids.has(response.result.runId));ids.add(response.result.runId);
        const assessment=evaluateMastery(slug,f,source,response.result);
        assert.ok(assessment,JSON.stringify(response.result));
        assert.equal(assessment.passed,pass,assessment.message);
        assert.deepEqual(assessment.fields,expected);
        assert.equal(await id('mastery-verdict').textContent(),assessment.message);
        assert.equal(await id('mastery-launches').locator('li').count(),assessment.launches.length);
        for(const [i,l] of assessment.launches.entries())assert.equal(await id('mastery-launches').locator('li').nth(i).textContent(),`${l.kernel}: grid (${l.grid.join(', ')}), block (${l.block.join(', ')}).`);
        records.push({slug,fixture:f.id,label,sha256:createHash('sha256').update(source).digest('hex'),...response,assessment});
        await save('runs.json',records);
        return response;
      };
      if(f.challenge){
        assert.ok(await id('mastery-model').isHidden());assert.ok(await id('mastery-hint').isHidden());
        await id('complete').check();await saved();assert.doesNotMatch(await id('mastery-verdict').textContent(),/passed/);
        await id('editor-tools').evaluate(e=>e.open=true);assert.equal(await download('download-source'),f.program);await id('editor-tools').evaluate(e=>e.open=false);
        const blank={...f.oracle,out:f.oracle.out.map(v=>Array.isArray(v)?v.map(()=>-9999):0)};
        if(slug===vector)blank.visits=f.oracle.visits.map(()=>0);
        await run('blank',f.program,blank,false);
        assert.ok(await id('mastery-hint').isVisible());
        const py=solution(slug,f),wrong=slug===matrix?py.replace('y * 10','y * 9').replace(' + x',' + x + 1'):py.replace('values[idx] + values[idx]','values[idx] + values[idx] + 1');
        await edit(wrong);assert.ok(await id('mastery-result-table').isHidden());
        const wrongOut=slug===matrix?f.oracle.out.map((row,r)=>row.map(v=>v-r+1)):f.oracle.out.map(v=>v+1);
        await run('wrong',wrong,{...f.oracle,out:wrongOut},false);
        await edit(py);await run('correct',py,f.oracle,true);
        await id('editor-tools').evaluate(e=>e.open=true);
        const source=await download('download-source');assert.equal(source,py);
        await id('editor-tools').evaluate(e=>e.open=false);
        const notebook=await download('download-notebook');assert.equal(JSON.parse(notebook).cells.at(-1).source,py);
        if(evidence){await writeFile(join(evidence,slug+'-'+f.id+'.py'),source);await writeFile(join(evidence,slug+'-'+f.id+'.ipynb'),notebook);
          await id('mastery-verdict').evaluate(e=>e.scrollIntoView({block:'center'}));await page.screenshot({path:join(evidence,slug+'-'+f.id+'-passed.jpg'),type:'jpeg',quality:75});}
        if(index===l.cases.findIndex(c=>c.challenge)){
          for(const width of widths)for(const theme of themes){
            await page.setViewportSize({width,height:900});await page.emulateMedia({colorScheme:theme});
            const g=await measureCompactFlow(page);assertFlow(g,width);assert.ok(g.output);
            assert.equal(await id('mastery-result-table').evaluate(e=>e.scrollWidth<=e.clientWidth+1),true,'show every expected/actual column without horizontal scrolling');
            freshGeometry.push({slug,fixture:f.id,width,theme,...g});
            if(evidence){await id('mastery-feedback').evaluate(e=>e.scrollIntoView({block:'center'}));await page.screenshot({path:join(evidence,`${width}-${theme}-${slug}-current-result.jpg`),type:'jpeg',quality:72});}
          }
          await page.setViewportSize({width:390,height:900});await page.emulateMedia({colorScheme:'light'});
        }
        await id('editor-tools').evaluate(e=>e.open=true);await id('restore').click();await saved();
        assert.ok(await id('mastery-result-table').isHidden());
        await id('editor-tools').evaluate(e=>e.open=true);await id('undo-restore').click();await saved();
        await page.reload();await id('mastery-verdict').filter({hasText:'Independent case passed'}).waitFor();
        await edit(py.replace(/^INPUT = .*$/m,'INPUT = []'));await id('run').click();
        await id('run-status').filter({hasText:'Program not run'}).waitFor();assert.ok(await id('mastery-result-table').isHidden());
        await edit(py);
        await id('complete').check();await saved();
        assert.equal(await id('complete').isChecked(),true);
        await page.context().setOffline(true);
        try{await run('offline',py,f.oracle,true);}finally{await page.context().setOffline(false);}
        await id('prediction').fill('Independent note '+f.id);await saved();
      }else if(f.guided){
        await edit(f.guided);await run('guided',f.guided,f.observed,false);
        if(evidence){await id('mastery-verdict').evaluate(e=>e.scrollIntoView({block:'center'}));await page.screenshot({path:join(evidence,slug+'-'+f.id+'-negative.jpg'),type:'jpeg',quality:75});}
        if(f.id==='masked-missing-writes'){
          const custom=f.guided.replace(/^INPUT = .*$/m,'INPUT = [3,-2,7,0,-4]');
          await edit(custom);await run('signed-input',custom,{...f.oracle,out:[6,-4,0,0,0]},false);
        }
      }else await run('worked',f.program,f.oracle,true);
    }
    // Returning to a distinct case must reopen its complete saved program and prediction.
    const firstChallenge=l.cases.findIndex(f=>f.challenge);
    await id('case').selectOption(String(firstChallenge));await saved();
    const earlier=l.cases[firstChallenge];
    assert.equal(await id('prediction').inputValue(),'Independent note '+earlier.id);
    await id('editor-tools').evaluate(e=>e.open=true);assert.equal(await download('download-source'),solution(slug,earlier));
    assert.deepEqual(errors,[]);await page.close();
  }
  await save('fresh-geometry.json',freshGeometry);
});

test('Independent practice preserves exact unsaved source in recovery export and retry', async t=>{
  const base=await serveBuild(t),browser=await launchChromium(t),page=await browser.newPage();
  await page.goto(base+'#lesson/'+matrix);
  const id=n=>page.locator('#'+n),editor=page.getByRole('textbox',{name:'Python program source'});
  const f=masteryLessons[matrix].cases[2],py=solution(matrix,f);
  await id('case').selectOption('2');
  await id('work-status').filter({hasText:'Learner work saved'}).waitFor();
  await page.evaluate(()=>{
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,value){if(key==='cuda-python-lab-v1')throw new DOMException('Injected quota failure','QuotaExceededError');return set.call(this,key,value);};
    window.enableWrites=()=>{Storage.prototype.setItem=set;};
  });
  await editor.press('Control+a');await page.keyboard.insertText(py);
  await id('prediction').fill('Recovery retains this prediction');
  await id('work-status').filter({hasText:'could not be saved'}).waitFor();
  const [file]=await Promise.all([page.waitForEvent('download'),id('export-work').click()]);
  const exportText=await readFile(await file.path(),'utf8'),backup=JSON.parse(exportText);
  assert.equal(backup.tab.programs[matrix][2],py);
  assert.equal(backup.tab.caseAnswers[matrix][f.id],'Recovery retains this prediction');
  await page.evaluate(()=>window.enableWrites());await id('retry-save').click();
  await id('work-status').filter({hasText:'Learner work saved'}).waitFor();
  await page.reload();await id('prediction').waitFor();assert.equal(await id('prediction').inputValue(),'Recovery retains this prediction');
  await id('editor-tools').evaluate(e=>e.open=true);
  const [source]=await Promise.all([page.waitForEvent('download'),id('download-source').click()]);
  assert.equal(await readFile(await source.path(),'utf8'),py);
  await save('recovery.json',{case:f.id,source:py,backup,restoredPrediction:await id('prediction').inputValue()});
});

test('Downloaded release opens both independent practice routes and runs after offline reload',{timeout:180000},async t=>{
  const base=await serveBuild(t),browser=await launchChromium(t),context=await browser.newContext({viewport:{width:390,height:900}});
  await context.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  const page=await context.newPage();await page.goto(base+'?download=1#lesson/'+matrix);
  const id=n=>page.locator('#'+n);
  await id('app-status-dialog').waitFor({state:'visible'});await id('app-status-close').click();
  await id('app-status-open').click();await id('download-update').filter({hasText:'Save offline copy'}).click();
  await id('version-status').filter({hasText:'Downloaded and ready to use offline'}).waitFor({timeout:90000});
  await id('app-status-close').click();
  await context.setOffline(true);
  const records=[];
  try{
    for(const [slug,l] of Object.entries(masteryLessons).filter(([slug])=>[matrix,vector].includes(slug))){
      await page.goto(base+'#lesson/'+slug);await page.reload();
      const editor=page.getByRole('textbox',{name:'Python program source'});await editor.waitFor();
      const f=l.cases[0],record=await freshRun(page,slug,0,f,f.program);
      assert.deepEqual(evaluateMastery(slug,f,f.program,record.result).fields,f.oracle);records.push({slug,...record});
    }
  }finally{await context.setOffline(false);}
  await save('downloaded-offline.json',records);
});
