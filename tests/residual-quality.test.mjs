import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {lessons} from '../src/course.mjs';
import {standaloneProgram} from '../src/host-program.mjs';
import {firstValuePrograms,firstValuePrediction} from '../src/first-value-model.mjs';
import {makeNotebook} from '../src/notebook.mjs';
import {chapters as advanced} from '../src/advanced-model.mjs';
import {chapters as inference} from '../src/inference-model.mjs';
import {advancedContent,buildAdvancedCatalog} from '../src/mastery-advanced.mjs';
import {inferenceContent,buildInferenceCatalog} from '../src/mastery-inference.mjs';
import {serveBuild,launchChromium,holdTransaction} from './browser-support.mjs';
import {workKey} from '../src/learner-work.mjs';

const evidence=process.env.CUDA119_EVIDENCE;
const widths=[320,390,820,1440],themes=['light','dark'];
const lesson=lessons['first-value'],fixture=lesson.cases[0];
const kernel=await readFile(new URL('../src/kernels/first-value.py',import.meta.url),'utf8');
const starter=standaloneProgram(kernel,fixture);
const runtime=await readFile(new URL('../src/notebook-runtime.py',import.meta.url),'utf8');
const programs=firstValuePrograms(starter);
const slug='first-value';
const bookFor=source=>makeNotebook({slug,lesson,fixture,kernel,source,runtime});
const currentPrompt='**Predict the output of your exported program.**';

test('first-value notebook predicts the actual recognized program, or leaves custom Python uninferred',()=>{
  const baseline=bookFor(starter);
  assert.equal(programs.size,8);
  for(const source of [...programs.keys(),starter+'# custom edit\n']){
    const model=programs.get(source),book=bookFor(source);
    const first=book.cells[0].source;
    assert.ok(first.includes(currentPrompt+' '+firstValuePrediction(model)));
    assert.equal(first.split(currentPrompt).length,2);
    assert.doesNotMatch(first,/\*\*Predict for the starter case\.\*\*/);
    if(source!==starter){
      assert.match(first,/\*\*Starter case \(reference only\)\*\*/);
      assert.match(book.cells[3].source,/\*\*Starter case \(reference only\)\*\*/);
      assert.doesNotMatch(first,/\*\*Your exported case\*\*/);
    }
    if(model?.printed){
      assert.match(first,/Predict both printed arrays in order: the copied result, then the original host array/);
      assert.ok(first.includes('host starts at '+model.host+' and the kernel stores '+model.store));
    }
    if(!model){
      assert.match(first,/What do you expect your program to print\? Follow your own print statements/);
      assert.doesNotMatch(first,/host starts at|kernel stores/);
    }
    assert.deepEqual(book.cells[4].metadata.cuda_lab,{case:fixture.id,task:'exported'});
    assert.equal(book.cells[4].source,'%%experiment first-value one exported\n'+source);
    assert.deepEqual(book.cells.slice(5),baseline.cells.slice(5),'authored starter experiments remain identical');
  }
});

const catalog={...buildAdvancedCatalog(),...buildInferenceCatalog()};
const independentAnswers={
  'mastery-instruction-dependencies': ['D','6'],
  'mastery-atomic-ordering': [null,'no, yes'],
  'mastery-buffer-lifetimes': [null,'copy, 6144'],
  'mastery-graph-replay': [null,'individual, 4'],
  'mastery-quantisation': [null,'-2,2,127,0,8'],
  'mastery-inference-accounting': [null,'48,16,112,yes'],
  'mastery-moe-execution': [null,'1,4,3,0,0'],
  'mastery-inference-capstone': [null,'coarse,0.125,capacity']
};
const models=Object.fromEntries([
  ...Object.entries(advancedContent).map(([route,s])=>[route,advanced[s.lab]]),
  ...Object.entries(inferenceContent).map(([route,s])=>[route,inference[s.lab]])
]);

// Wait for the transaction owning the actual selected case, not merely for
// the earlier note save. Read the durable IndexedDB checkpoint and its mirror
// after the UI reports the save complete (not the in-memory prediction value).
const saved=page=>page.locator('#work-status').filter({hasText:'Learner work saved'}).waitFor();
async function committedWork(page,route,caseId){
  await saved(page);
  const result=await page.evaluate(async({route,caseId,key})=>{
    const checkpoint=await new Promise((resolve,reject)=>{
      const open=indexedDB.open('cuda-python-lab-work',1);
      open.onerror=()=>reject(open.error);open.onsuccess=()=>{
        const db=open.result,tx=db.transaction('work'),get=tx.objectStore('work').get('current');
        tx.oncomplete=()=>{db.close();resolve(get.result);};
        tx.onerror=()=>{db.close();reject(tx.error);};
        tx.onabort=()=>{db.close();reject(tx.error);};
      };
    });
    const snapshot=record=>({revision:record.workRevision,caseIndex:record.cases[route]??null,note:record.caseAnswers[route]?.[caseId]});
    return {checkpoint:snapshot(checkpoint),mirror:snapshot(JSON.parse(localStorage.getItem(key)))};
  },{route,caseId,key:workKey});
  assert.deepEqual(result.mirror,result.checkpoint,route+' checkpoint agrees with mirror');
  assert.ok(Number.isInteger(result.checkpoint.revision)&&result.checkpoint.revision>0);
  return result.checkpoint;
}

test('eight advanced and inference lessons teach visible notation, units and setup before model questions', {timeout:180000}, async t=>{
  const base=await serveBuild(t),browser=await launchChromium(t),records=[];
  if(evidence)await mkdir(evidence,{recursive:true});
  for(const width of widths)for(const theme of themes){
    const context=await browser.newContext({viewport:{width,height:900},colorScheme:theme,hasTouch:true,reducedMotion:'reduce'});
    const page=await context.newPage();
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    if(evidence){
      await page.goto(base+'#lesson/first-value');
      await page.getByRole('textbox',{name:'Python program source'}).waitFor();
      await page.evaluate(()=>window.scrollTo(0,0));
      await page.screenshot({path:join(evidence,'lesson1-'+width+'-'+theme+'.jpg'),type:'jpeg',quality:74,fullPage:true});
    }
    for(const [route,c] of Object.entries(models)){
      await page.goto(base+'#lesson/'+route);
      await page.getByRole('heading',{name:catalog[route].title,exact:true}).waitFor();
      const model=page.locator('#architecture-model'),choices=model.getByRole('group',{name:'Model case'});
      await choices.waitFor();
      await choices.getByRole('button',{name:c.scenarios[0].label,exact:true}).tap();
      const prep=model.locator('.advanced-assumptions');
      assert.ok(await prep.isVisible()&&await prep.getByRole('heading',{name:'Model assumptions and vocabulary'}).isVisible());
      assert.ok((await prep.innerText()).includes(c.intro),route+' introduction');
      assert.ok((await prep.innerText()).includes(c.domain),route+' assumptions');
      assert.equal(await prep.locator('details').count(),0);
      const geometry=await model.evaluate((root,question)=>{
        const setup=root.querySelector('.advanced-assumptions'),cases=root.querySelector('[aria-label="Model case"]');
        const questionElement=[...root.children].find(e=>e.textContent===question);
        if(!questionElement)throw Error('No first question matching the actual scenario');
        const steps=root.querySelector('[aria-label="Model steps"]'),rect=e=>{const r=e.getBoundingClientRect();return {top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
        return {width:innerWidth,scrollWidth:document.documentElement.scrollWidth,readsBeforeChoice:!!(setup.compareDocumentPosition(cases)&Node.DOCUMENT_POSITION_FOLLOWING),readsBeforeQuestion:!!(setup.compareDocumentPosition(questionElement)&Node.DOCUMENT_POSITION_FOLLOWING),readsBeforeSteps:!!(setup.compareDocumentPosition(steps)&Node.DOCUMENT_POSITION_FOLLOWING),setup:rect(setup),question:rect(questionElement),cases:rect(cases),targets:[...cases.querySelectorAll('button')].map(el=>({name:el.textContent,...rect(el)}))};
      },c.scenarios[0].question);
      assert.equal(geometry.width,width);assert.equal(geometry.scrollWidth,width);
      assert.ok(geometry.readsBeforeChoice&&geometry.readsBeforeQuestion&&geometry.readsBeforeSteps,route);
      assert.ok(geometry.setup.bottom<=geometry.cases.top&&geometry.cases.bottom<=geometry.question.top,route);
      assert.ok(geometry.targets.every(b=>b.width>=44&&b.height>=44),route);
      assert.match(await model.locator('[data-model-summary]').innerText(),/No row revealed yet/);
      // Preserve the meaningful capability split: four real scalar workbenches,
      // four calculated-only routes with no artificial Run or Console.
      if(catalog[route].conceptual){
        assert.equal(await page.locator('#run,#source,#run-output,#download-notebook').count(),0);
      }else{
        assert.ok(await page.locator('#run').isVisible());
        await page.getByRole('textbox',{name:'Python program source'}).waitFor();
      }
      if(evidence){
        // The sticky header is intentionally rendered in the page. Capture
        // the full page from the top, not an element screenshot scrolled under it.
        await page.evaluate(()=>window.scrollTo(0,0));
        await page.screenshot({path:join(evidence,route+'-'+width+'-'+theme+'.jpg'),type:'jpeg',quality:74,fullPage:true});
      }
      const record={route,width,theme,firstQuestion:c.scenarios[0].question,geometry};
      if(width===390&&theme==='light'){
        const independent=c.scenarios.find(s=>s.check);assert.ok(independent);
        await choices.getByRole('button',{name:independent.label,exact:true}).focus();
        await page.keyboard.press('Enter');
        const input=model.locator('input[type="text"]'),scope=model.locator('#advanced-answer-scope,#inference-answer-scope');
        assert.ok(await scope.isVisible());assert.equal(await input.getAttribute('aria-describedby'),await scope.getAttribute('id'));
        assert.match(await scope.innerText(),/Model answers reset when you change model cases or reload/);
        const check=model.getByRole('button',{name:'Check answer',exact:true}),next=model.getByRole('button',{name:'Next',exact:true});
        const [choice,correct]=independentAnswers[route];
        if(choice)await model.getByRole('group',{name:'Choose eligible instruction'}).getByRole('button',{name:choice,exact:true}).tap();
        assert.ok(await next.isDisabled());
        await input.fill('wrong');await check.tap();
        assert.ok(await next.isDisabled());
        assert.match(await model.locator('[data-model-summary]').innerText(),/No row revealed yet/);
        await input.fill(correct);await check.tap();
        assert.equal(await next.isDisabled(),false);
        await next.focus();await next.press('Enter');
        assert.match(await model.locator(':scope > p[role="status"]').innerText(),/^Step 1 of /);
        assert.equal(await next.evaluate(el=>document.activeElement===el),true);
        await input.fill('Transient draft');
        assert.ok(await next.isDisabled());
        record.independentWrongAndCorrectGate=true;
        const note='Persisted explanation or program prediction '+route;
        const conceptual=catalog[route].conceptual;
        const caseIndex=conceptual?c.scenarios.indexOf(independent):Number(await page.locator('#case').inputValue());
        const caseId=catalog[route].cases[caseIndex].id;
        await page.locator('#prediction').fill(note);
        const noteSaved=await committedWork(page,route,caseId);
        assert.equal(noteSaved.note,note);
        assert.equal(noteSaved.caseIndex??0,caseIndex);
        await choices.getByRole('button',{name:c.scenarios[0].label,exact:true}).tap();
        // Force the exact adverse schedule observed on hosted CI: the first
        // case has committed but another tab delays saving the reselect. The
        // note stays durable even while the current selection is unsaved.
        const delayed=route==='mastery-graph-replay';
        const locker=delayed?await page.context().newPage():null;
        let beforeReload;
        try{
          if(locker){
            const first=await committedWork(page,route,caseId);
            assert.equal(first.caseIndex,0);assert.equal(first.note,note);
            await locker.goto(base+'#course');
            await locker.getByRole('heading',{name:'CUDA Python Lab',exact:true}).waitFor();
            await holdTransaction(locker);
          }
          await choices.getByRole('button',{name:independent.label,exact:true}).tap();
          assert.equal(await input.inputValue(),'');
          assert.equal(await page.locator('#prediction').inputValue(),note);
          await input.fill('Transient again');
          if(locker){
            await page.locator('#work-status').filter({hasText:'Saving learner work'}).waitFor();
            const pending=await page.evaluate(({route,caseId,key})=>{
              const persisted=JSON.parse(localStorage.getItem(key));
              return {revision:persisted.workRevision,caseIndex:persisted.cases[route],note:persisted.caseAnswers[route][caseId]};
            },{route,caseId,key:workKey});
            assert.equal(pending.caseIndex,0);assert.equal(pending.note,note);
            record.delayedSelectionWhileNoteDurable=pending;
            await locker.evaluate(()=>window.releaseSaveLock());
          }
          // Reload only once the selected case as well as the note is durable.
          beforeReload=await committedWork(page,route,caseId);
          assert.equal(beforeReload.caseIndex??0,caseIndex);
          assert.equal(beforeReload.note,note);
          if(delayed)assert.ok(beforeReload.revision>record.delayedSelectionWhileNoteDurable.revision);
        }finally{if(locker)await locker.close();}
        await page.reload();await choices.waitFor();
        // Calculated notes restore the saved model case directly. Functional
        // model selection is independent from the restored Python case.
        if(conceptual){
          assert.equal(await choices.getByRole('button',{name:independent.label,exact:true}).getAttribute('aria-pressed'),'true');
          assert.ok((await page.locator('#prediction-label').innerText()).endsWith(independent.label));
        }else{
          assert.equal(await page.locator('#case').inputValue(),String(caseIndex));
          await choices.getByRole('button',{name:independent.label,exact:true}).tap();
        }
        assert.equal(await input.inputValue(),'');
        assert.equal(await page.locator('#prediction').inputValue(),note);
        const afterReload=await committedWork(page,route,caseId);
        assert.deepEqual(afterReload,beforeReload,route+' exact durable revision restored');
        record.persistedWork={caseId,beforeReload,afterReload};
        record.transientModelAnswerResetAndSavedNotePreserved=true;
        if(evidence){
          await scope.evaluate(el=>el.scrollIntoView({block:'center'}));
          await page.screenshot({path:join(evidence,route+'-answer-scope.jpg'),type:'jpeg',quality:80});
        }
      }
      records.push(record);
    }
    assert.deepEqual(errors,[]);
    if(evidence)await writeFile(join(evidence,'layouts.json'),JSON.stringify(records,null,2));
    await context.close();
  }
  assert.equal(records.length,64);
});
