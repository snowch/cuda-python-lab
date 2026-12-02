import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {serveBuild,launchChromium} from './browser-support.mjs';
import {measureCompactFlow} from './compact-experiment-support.mjs';
import {masteryLessons} from '../dist/mastery-catalog.mjs';
import {reductionRoute,compactionRoute} from '../src/mastery-cooperative.mjs';

const evidence=process.env.CUDA138_LAYOUT_EVIDENCE;
const routes=[reductionRoute,compactionRoute];
const capture=async(page,name)=>{if(evidence){await mkdir(evidence,{recursive:true});await page.screenshot({path:join(evidence,name+'.jpg'),type:'jpeg',quality:80});}};
const saved=page=>page.locator('#work-status').filter({hasText:'Learner work saved'}).waitFor();
const position=async(page)=>page.evaluate(()=>{
  const box=id=>{const b=document.getElementById(id).getBoundingClientRect();return {top:b.top+scrollY,bottom:b.bottom+scrollY,viewportTop:b.top,viewportBottom:b.bottom};};
  return {heading:box('guided-title'),jump:box('mastery-task-jump'),task:box('task-action'),constraints:box('mastery-constraints'),height:innerHeight,scrollY,focus:document.activeElement?.id};
});

test('Cooperative cold entry has a compact visible task path, state-safe jump and opt-in recipes', {timeout:120000},async t=>{
  const base=await serveBuild(t),browser=await launchChromium(t),records=[];
  for(const width of [320,390])for(const theme of ['light','dark'])for(const slug of routes){
    const page=await browser.newPage({viewport:{width,height:900},hasTouch:true,colorScheme:theme,reducedMotion:'reduce'}),id=n=>page.locator('#'+n);
    await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
    await page.goto(base+'#lesson/'+slug);
    const editor=page.getByRole('textbox',{name:'Python program source'});await editor.waitFor();
    const name=width+'-'+theme+'-'+slug,recipe=id('mastery-supported'),body=id('mastery-recipe-body');
    assert.equal(await id('starter-notes').count(),0);
    assert.ok(await body.isHidden()); assert.equal(await recipe.evaluate(e=>e.open),false);
    await page.evaluate(()=>scrollTo(0,0));
    const cold=await position(page),flow=await measureCompactFlow(page);
    assert.ok(cold.jump.viewportTop>=0&&cold.jump.viewportBottom<=cold.height,JSON.stringify(cold));
    // Prior task tops were 4063/4654 (320) and 3447/3838 (390).
    // Bound the absolute task distance as well as the existing local Run gap.
    assert.ok(flow.task.top<=2200,JSON.stringify(flow));
    assert.equal(flow.scrollWidth,width);assert.ok(flow.editorToRun>=0&&flow.editorToRun<=44);
    assert.ok(flow.task.bottom<=flow.continuation.top&&flow.continuation.bottom<=flow.prompt.top);
    assert.ok(flow.prompt.bottom<=flow.prediction.top&&flow.prediction.bottom<=flow.source.top);
    await capture(page,name+'-cold');
    await id('mastery-task-jump').tap();
    const touch=await position(page);assert.equal(touch.focus,'guided-title');
    const caseBox=await id('case').boundingBox();assert.ok(caseBox.y>=0&&caseBox.y+caseBox.height<=touch.height);
    assert.ok(touch.task.viewportTop>=0&&touch.task.viewportBottom<=touch.height,JSON.stringify(touch));
    await capture(page,name+'-touch-task');
    // An explicit reveal from a worked case must not leak into the independent case.
    await id('mastery-open-recipes').click();assert.equal(await recipe.evaluate(e=>e.open),true);
    assert.equal(await page.locator(':focus').evaluate(e=>e.parentElement.id),'mastery-supported');
    const challenge=masteryLessons[slug].cases.find(c=>c.challenge);
    await id('case').selectOption({label:challenge.label});await saved(page);
    assert.ok(await body.isHidden());assert.equal(await recipe.evaluate(e=>e.open),false);
    assert.ok(await id('mastery-constraints').isVisible());assert.match(await id('mastery-constraints').innerText(),/four|Four/);
    assert.ok(await id('mastery-model').isHidden());assert.ok(await id('mastery-hint').isHidden());
    const currentSource=async()=>{
      await id('editor-tools').evaluate(e=>e.open=true);
      const [file]=await Promise.all([page.waitForEvent('download'),id('download-source').click()]);
      await id('editor-tools').evaluate(e=>e.open=false);
      return readFile(await file.path(),'utf8');
    };
    assert.equal(await currentSource(),challenge.program);
    await id('mastery-task-jump').tap();assert.ok(await body.isHidden());
    await capture(page,name+'-fresh-independent');
    const draft=challenge.program+'\n# My independent draft';
    await editor.press('Control+a');await page.keyboard.insertText(draft);
    await id('prediction').fill('Keep my independent prediction');await saved(page);
    const source=await currentSource(),selected=await id('case').inputValue();assert.equal(source,draft);
    await page.evaluate(()=>scrollTo(0,0));
    await id('mastery-task-jump').focus();await page.keyboard.press('Enter');
    const keyboard=await position(page);assert.equal(keyboard.focus,'guided-title');
    assert.ok(keyboard.task.viewportTop>=0&&keyboard.task.viewportBottom<=keyboard.height,JSON.stringify(keyboard));
    assert.equal(await id('case').inputValue(),selected);assert.equal(await id('prediction').inputValue(),'Keep my independent prediction');
    assert.ok(await body.isHidden());
    await capture(page,name+'-independent-task');
    assert.equal(await currentSource(),source);
    await id('mastery-open-recipes').focus();await page.keyboard.press('Enter');
    assert.ok(await body.isVisible());assert.equal(await page.locator(':focus').evaluate(e=>e.parentElement.id),'mastery-supported');
    await capture(page,name+'-explicit-help');
    await recipe.locator('summary').press('Enter');assert.ok(await body.isHidden());
    await id('case').selectOption('0');await saved(page);await id('case').selectOption({label:challenge.label});await saved(page);
    assert.equal(await id('prediction').inputValue(),'Keep my independent prediction');assert.equal(await currentSource(),source);
    assert.ok(await body.isHidden());assert.ok(await id('mastery-hint').isHidden());
    records.push({width,theme,slug,cold,flow,touch,keyboard,case:challenge.id,recipeInitiallyClosed:true,explicitHelpFocused:true,caseSwitchClosed:true,sourceAndPredictionPreserved:true});
    await page.close();
  }
  if(evidence)await writeFile(join(evidence,'cold-layout.json'),JSON.stringify(records,null,2));
});
