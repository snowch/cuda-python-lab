import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {inferenceLessons,inferenceModule,masteryLessons,architectureLessons,performanceLessons,aiLessons,advancedLessons} from '../dist/mastery-catalog.mjs';
import {lessons as core} from '../src/course.mjs';
import {chapters,cases,executionSource} from '../src/inference-model.mjs';
import {serveBuild,launchChromium} from './browser-support.mjs';
import {freshRun,measureCompactFlow} from './compact-experiment-support.mjs';
import {evaluateMastery} from '../src/mastery.mjs';
const ev=process.env.CUDA162_EVIDENCE;
const save=async(n,x)=>{if(ev){await mkdir(ev,{recursive:true});await writeFile(join(ev,n),JSON.stringify(x,null,2));}};
const shot=async(p,n)=>{if(ev){await mkdir(ev,{recursive:true});await p.screenshot({path:join(ev,n+'.jpg'),type:'jpeg',quality:75});}};
const gate=async p=>assert.equal(await p.locator('#run,#source,#run-output,#download-notebook').count(),0);
const ready=async(p,slug)=>{await p.getByRole('heading',{name:inferenceLessons[slug].title,exact:true}).waitFor();await p.locator('#architecture-model').waitFor();};
const answers={quantisation:['-2,2,127,0,8','-0.5,0.5,31.75,0'],inference:['48,16,112,yes'],moe:['1,4,3,0,0','0,0,1,2'],capstone:['coarse,0.125,capacity','fine,64,0','none,64']};
const keys=['quantisation','inference','moe','capstone'];
const geometry=async p=>{
 const g=await p.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,targets:[...document.querySelectorAll('#architecture-model button,#architecture-model input,#architecture-model a')].filter(e=>e.getClientRects().length&&!e.closest('[hidden]')).map(e=>({name:e.innerText||e.tagName,w:e.getBoundingClientRect().width,h:e.getBoundingClientRect().height}))}));
 assert.equal(g.scroll,g.width);assert.ok(g.targets.every(t=>t.w>=44&&t.h>=44),JSON.stringify(g));return g;
};
test('32 production inference model journeys with prediction gating, exact source, rows and geometry',{timeout:300000},async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t),records=[];
 for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
  const page=await browser.newPage({viewport:{width,height:900},hasTouch:true,colorScheme:theme,reducedMotion:'reduce'}),id=n=>page.locator('#'+n),errors=[];
  page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  await page.goto(base+'#course');await id('part-advanced-ai-outline-jump').tap();await page.goto(base+'#lesson/first-value');await page.getByRole('textbox',{name:'Python program source'}).waitFor();
  if([390,820].includes(width)){await page.locator('.relationship-example').scrollIntoViewIfNeeded();await shot(page,`${width}-${theme}-lesson1`);}
  for(const [i,slug] of inferenceModule.lessons.entries()){
   await page.goto(base+'#lesson/first-value');await page.getByRole('textbox',{name:'Python program source'}).waitFor();
   await page.locator('#course-nav > summary').tap();await id('part-advanced-ai-contents-jump').waitFor({state:'visible'});
   await id('part-advanced-ai-contents-jump').focus();await page.keyboard.press('Enter');await page.waitForFunction(()=>document.activeElement?.id==='contents-part-advanced-ai-title');
   assert.equal(await id('lesson-nav').locator('.lesson-link').count(),54);
   await id('contents-inference').locator('a[href="#lesson/'+slug+'"]').tap();await ready(page,slug);
   const model=id('architecture-model'),next=model.getByRole('button',{name:'Next',exact:true}),reset=model.getByRole('button',{name:'Reset',exact:true}),status=model.locator(':scope > p[role="status"]'),summary=model.locator('[data-model-summary]'),input=model.locator('input[type="text"]'),scalar=model.locator('[data-scalar-source]'),lab=keys[i],l=inferenceLessons[slug],scenarios=[];let held=0;
   assert.match(await model.innerText(),/Calculated model — not a GPU trace/);assert.doesNotMatch(await model.innerText(),/execution pending|acceptance pending|pending WASM acceptance/);
   for(const [j,s] of chapters[lab].scenarios.entries()){
    await model.getByRole('group',{name:'Model case'}).getByRole('button',{name:s.label,exact:true}).tap();
    assert.equal(await summary.textContent(),'No row revealed yet');assert.ok(await next.isDisabled());
    if(s.scalarFixture){const f=cases.find(f=>f.lab===lab&&f.id===s.scalarFixture);assert.ok(await scalar.isVisible());assert.equal(await scalar.textContent(),executionSource({...f,blank:!!s.check}));}
    else assert.ok(!(await scalar.count())||await scalar.isHidden());
    if(lab==='quantisation'&&j===0){
     assert.match(await model.innerText(),/Predict the five reconstructed real values and identify which inputs were clipped/);
     assert.match(await scalar.textContent(),/q = np\.array\(\[-127,-2,2,4,127\]/);
     assert.doesNotMatch(await summary.textContent(),/-31\.75/);
     await input.scrollIntoViewIfNeeded();await shot(page,`${width}-${theme}-quantisation-prereveal`);
    }
    if(s.check){const check=model.getByRole('button',{name:'Check answer'});await input.fill('wrong');await check.tap();assert.ok(await next.isDisabled());assert.equal(await summary.textContent(),'No row revealed yet');await input.fill(answers[lab][held++]);await check.tap();}
    else {await input.fill('   ');assert.ok(await next.isDisabled());await input.fill('My prediction');assert.equal(await input.evaluate(e=>document.activeElement===e),true);}
    assert.equal(await next.isDisabled(),false);await next.focus();const before=await page.evaluate(()=>scrollY);await next.press('Enter');assert.equal(await status.innerText(),`Step 1 of ${s.rows().length}`);
    // If only one row, Next is disabled; focus stability sampled before it becomes disabled.
    if(s.rows().length>1)assert.equal(await next.evaluate(e=>document.activeElement===e),true);
    const delta=await page.evaluate(()=>scrollY)-before,observed=[await summary.locator('dt,dd').allTextContents()],gs=[await geometry(page)];
    if(j===0)await shot(page,`${width}-${theme}-${lab}-worked`);
    for(let step=2;step<=s.rows().length;step++){await next.tap();assert.equal(await status.innerText(),`Step ${step} of ${s.rows().length}`);observed.push(await summary.locator('dt,dd').allTextContents());gs.push(await geometry(page));}
    assert.deepEqual(observed,s.rows().map(row=>Object.entries(row).flatMap(([k,v])=>[k,String(v)])));
    if(s.check&&held===1)await shot(page,`${width}-${theme}-${lab}-held`);
    await input.fill(s.check?'changed':'');assert.ok(await next.isDisabled());assert.equal(await summary.textContent(),'No row revealed yet');
    await reset.tap();assert.equal(await input.inputValue(),'');assert.equal(await status.innerText(),'Before first step');assert.ok(await next.isDisabled());
    scenarios.push({case:s.label,delta,steps:gs,observed});
   }
   await id('mastery-task-jump').tap();await page.waitForFunction(()=>document.activeElement?.id==='guided-title');
   let flow=null;if(l.conceptual)await gate(page);else {flow=await measureCompactFlow(page);assert.ok(flow.editorToRun<=12&&flow.editorToRun>=0);await id('case').selectOption({label:l.cases.at(-1).label});assert.ok(await model.isHidden());assert.ok(await id('mastery-recipe-body').isHidden());}
   assert.deepEqual(errors,[]);records.push({slug,width,theme,flow,scenarios});await save('layouts.json',records);
  }
  await page.close();
 }
 assert.equal(records.length,32);
});
test('46 routes and inference notes offline, two real supported runs',{timeout:180000},async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t),context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true});
 await context.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
 const page=await context.newPage(),id=n=>page.locator('#'+n);await page.goto(base+'?download=1#lesson/first-value');await page.getByRole('textbox',{name:'Python program source'}).waitFor();
 await id('app-status-dialog').waitFor({state:'visible'});await id('app-status-close').click();await id('app-status-open').click();await id('download-update').filter({hasText:'Save offline copy'}).click();await id('version-status').filter({hasText:'Downloaded and ready to use offline'}).waitFor({timeout:90000});await id('app-status-close').click();
 const release=await page.locator('meta[name="gpu-release"]').getAttribute('content');
 for(const slug of inferenceModule.lessons.filter(s=>inferenceLessons[s].conceptual)){
  await page.goto(base+'#lesson/'+slug);await ready(page,slug);await id('architecture-model').getByRole('button',{name:'Independent',exact:true}).tap();
  await id('prediction').fill('Saved conceptual note '+slug);await id('work-status').filter({hasText:'Learner work saved'}).waitFor();await id('complete').check();await id('completion-note').filter({hasText:'Progress saved in this browser.'}).waitFor();
  await page.reload();await ready(page,slug);assert.equal(await id('prediction').inputValue(),'Saved conceptual note '+slug);assert.ok(await id('complete').isChecked());await gate(page);
 }
 await context.setOffline(true);const all={...core,...masteryLessons,...architectureLessons,...performanceLessons,...aiLessons,...advancedLessons,...inferenceLessons},records=[];
 try{for(const [slug,l] of Object.entries(all)){await page.goto(base+'#lesson/'+slug);await page.getByRole('heading',{name:l.title,exact:true}).waitFor();assert.equal(await page.locator('meta[name="gpu-release"]').getAttribute('content'),release);if(slug==='first-launch')await page.locator('#run').waitFor();else if(l.conceptual)await gate(page);else await page.getByRole('textbox',{name:'Python program source'}).waitFor();if(inferenceLessons[slug]?.conceptual){assert.equal(await id('prediction').inputValue(),'Saved conceptual note '+slug);assert.ok(await id('complete').isChecked());}else if(inferenceLessons[slug]){const f=l.cases[0],r=await freshRun(page,slug,0,f,f.program);assert.deepEqual(evaluateMastery(slug,f,f.program,r.result).fields,f.oracle);records.push({slug,release,...r});}}}finally{await context.setOffline(false);}
 assert.equal(Object.keys(all).length,46);assert.equal(records.length,2);await save('offline.json',{release,routes:Object.keys(all),runs:records});
});
