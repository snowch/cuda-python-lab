import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {aiLessons,aiModule,masteryLessons,architectureLessons,performanceLessons,advancedLessons,inferenceLessons} from '../dist/mastery-catalog.mjs';
import {lessons as core} from '../src/course.mjs';
import {serveBuild,launchChromium} from './browser-support.mjs';
import {measureCompactFlow,freshRun} from './compact-experiment-support.mjs';
import {evaluateMastery} from '../src/mastery.mjs';
import {chapters,close} from '../src/ai-model.mjs';
const ev=process.env.CUDA153_EVIDENCE;
const save=async(name,x)=>{if(ev){await mkdir(ev,{recursive:true});await writeFile(join(ev,name),JSON.stringify(x,null,2));}};
const shot=async(page,name,selector)=>{if(ev){await mkdir(ev,{recursive:true});if(selector)await page.locator(selector).scrollIntoViewIfNeeded();await page.screenshot({path:join(ev,name+'.jpg'),type:'jpeg',quality:75});}};
const gate=async page=>{
 for(const locator of ['#run','#source','#run-output','#run-status','#download-notebook','#download-source'])assert.equal(await page.locator(locator).count(),0,locator);
 assert.equal(await page.getByRole('button',{name:'Run',exact:true}).count(),0);
};
const ready=async(page,slug)=>{
 await page.getByRole('heading',{name:aiLessons[slug].title,exact:true}).waitFor();
 await page.locator('#architecture-model').waitFor();
 if(aiLessons[slug].conceptual)await gate(page);else await page.getByRole('textbox',{name:'Python program source'}).waitFor();
};
test('AI five-chapter actual integrated responsive journeys, model checks and gated affordances', {timeout:180000},async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t),records=[];
 for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
  const page=await browser.newPage({viewport:{width,height:900},hasTouch:true,colorScheme:theme,reducedMotion:'reduce'}),id=n=>page.locator('#'+n);
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  await page.goto(base+'#course');await id('part-advanced-ai-outline-jump').waitFor();await id('part-advanced-ai-outline-jump').tap();
  assert.equal(await page.locator('.course-module').filter({has:page.getByRole('heading',{name:aiModule.title,exact:true})}).locator('[data-progress-lesson]').count(),5);
  if([390,820].includes(width)){await page.goto(base+'#lesson/first-value');await page.locator('.relationship-example').waitFor();await shot(page,width+'-'+theme+'-lesson1','.relationship-example');}
  for(const slug of aiModule.lessons){
   // Direct contents navigation using keyboard and touch; each lesson uses same page.
   await page.goto(base+'#lesson/first-value');await page.getByRole('textbox',{name:'Python program source'}).waitFor();
   await page.locator('#course-nav > summary').tap();await id('part-advanced-ai-contents-jump').waitFor({state:'visible'});
   await id('part-advanced-ai-contents-jump').focus();await page.keyboard.press('Enter');
   await page.waitForFunction(()=>document.activeElement?.id==='contents-part-advanced-ai-title');
   assert.equal(await id('lesson-nav').locator('.lesson-link').count(),54);
   assert.equal(await id('contents-ai').locator('.lesson-link').count(),5);
   await id('contents-ai').locator('a[href="#lesson/'+slug+'"]').tap();await ready(page,slug);
   const name=width+'-'+theme+'-'+slug;
   const model=id('architecture-model'),next=model.getByRole('button',{name:'Next',exact:true}),prev=model.getByRole('button',{name:'Previous',exact:true});
   const choices=model.getByRole('group',{name:'Model case'});
   const jump=id('mastery-task-jump');await jump.tap();await page.waitForFunction(()=>document.activeElement?.id==='guided-title');
   let flow=null;
   if(!aiLessons[slug].conceptual){flow=await measureCompactFlow(page);assert.ok(flow.editorToRun>=0&&flow.editorToRun<=12,JSON.stringify(flow));assert.equal(await choices.getByRole('button',{name:'Held out',exact:true}).count(),0);}
   await next.focus();await next.press('Enter');assert.match(await model.locator(':scope > p[role="status"]').innerText(),/^Step 1 of/);
   await next.tap();await prev.tap();assert.match(await model.locator(':scope > p[role="status"]').innerText(),/^Step 1 of/);
   if(slug==='mastery-kv-cache'){
     await choices.getByRole('button',{name:'Larger decode',exact:true}).tap();await next.tap();await next.tap();
     const labels=['Calculated output (Q-head order)','Independent causal recomputation'];
     const wanted=chapters['kv-cache'].scenarios.find(s=>s.label==='Larger decode').rows()[1];
     for(const label of labels){
       const section=model.getByRole('group',{name:label+' by query head',exact:true});
       assert.equal(await section.locator('[data-q-head]').count(),6);
       for(let h=0;h<6;h++){
         const row=section.locator('[data-q-head="'+h+'"]');assert.match(await row.innerText(),new RegExp('Q'+h+' / KV'+Math.floor(h/2)));
         assert.equal(await row.locator('[data-component]').count(),4);
         const vals=await row.locator('[data-component]').evaluateAll(cs=>cs.map(c=>Number(c.title)));assert.deepEqual(vals,wanted[label][h]);
       }
     }
     await shot(page,name+'-larger','#architecture-model');
   }
   if(['mastery-attention','mastery-kv-cache'].includes(slug)){
     // Keep the independent calculated challenge, separate from the real blank CUDA case.
     await choices.getByRole('button',{name:'Model challenge',exact:true}).tap();
     assert.ok(await next.isDisabled());const input=model.getByRole('textbox',{name:slug.endsWith('attention')?/Predicted final output/:/KV head, logical bytes/});
     assert.equal(await input.getAttribute('aria-describedby'),'ai-model-answer-scope');
     assert.match(await model.locator('#ai-model-answer-scope').innerText(),/resets on case selection or reload/);
     await input.fill('wrong');await model.getByRole('button',{name:'Check answer'}).tap();assert.ok(await next.isDisabled());assert.match(await model.innerText(),/No row revealed yet/);
     const answer=slug.endsWith('attention')?'2.715':'1, 120, reject';
     await input.fill(answer);await model.getByRole('button',{name:'Check answer'}).tap();assert.equal(await next.isDisabled(),false);await next.tap();
     await shot(page,name+'-challenge','#architecture-model');
     await model.getByRole('button',{name:'Reset',exact:true}).tap();assert.equal(await input.inputValue(),'');assert.ok(await next.isDisabled());
     // Inspect an actual executable program, not a faux reference control.
     assert.ok(await id('run').isVisible());assert.ok(await id('download-notebook').isVisible());
     await choices.getByRole('button',{name:slug.endsWith('attention')?'Maximum rises':'Worked decode',exact:true}).tap();
   }
   if(aiLessons[slug].conceptual)await gate(page);
   else{
     await shot(page,name+'-model','#architecture-model');await jump.tap();await shot(page,name+'-task','#guided-title');
     const f=aiLessons[slug].cases.at(-1);await id('case').selectOption({label:f.label});assert.ok(await model.isHidden());assert.ok(await id('mastery-recipe-body').isHidden());
     await id('case').selectOption('0');
   }
   const geometry=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,targets:[...document.querySelectorAll('#architecture-model button,#architecture-model input,#architecture-model summary')].filter(e=>e.getClientRects().length).map(e=>({name:e.innerText||e.tagName,w:e.getBoundingClientRect().width,h:e.getBoundingClientRect().height}))}));
   assert.equal(geometry.scroll,width);assert.ok(geometry.targets.every(x=>x.w>=44&&x.h>=44),JSON.stringify(geometry));assert.deepEqual(errors,[]);
   records.push({width,theme,slug,flow,geometry});await save('layout.json',records);
  }
  await page.close();
 }
 assert.equal(records.length,40);
});
test('AI notes survive reload, other gated routes remain non-executable offline, supported actual offline runs', {timeout:180000},async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t),context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true});
 await context.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
 const page=await context.newPage(),id=n=>page.locator('#'+n),records=[];
 const saved=()=>id('work-status').filter({hasText:'Learner work saved'}).waitFor();
 await page.goto(base+'?download=1#lesson/first-value');await page.getByRole('textbox',{name:'Python program source'}).waitFor();
 await id('app-status-dialog').waitFor({state:'visible'});await id('app-status-close').click();await id('app-status-open').click();
 await id('download-update').filter({hasText:'Save offline copy'}).click();await id('version-status').filter({hasText:'Downloaded and ready to use offline'}).waitFor({timeout:90000});await id('app-status-close').click();
 const release=await page.locator('meta[name="gpu-release"]').getAttribute('content');
 for(const slug of ['mastery-attention','mastery-kv-cache']){
   await page.goto(base+'#lesson/'+slug);await ready(page,slug);
   const model=id('architecture-model');await model.getByRole('button',{name:'Model challenge',exact:true}).tap();
   const transient=model.getByRole('textbox');await transient.fill('unsaved model answer');
   await id('prediction').fill('Saved analysis '+slug);await saved();await page.reload();await ready(page,slug);
   assert.equal(await id('prediction').inputValue(),'Saved analysis '+slug);
   await model.getByRole('button',{name:'Model challenge',exact:true}).tap();assert.equal(await transient.inputValue(),'');
 }
 await context.setOffline(true);
 try{
   const all={...core,...masteryLessons,...architectureLessons,...performanceLessons,...aiLessons,...advancedLessons,...inferenceLessons};
   for(const [slug,l] of Object.entries(all)){
     await page.goto(base+'#lesson/'+slug);await page.getByRole('heading',{name:l.title,exact:true}).waitFor();
     if(slug==='first-launch')await page.locator('#run').waitFor();else if(l.conceptual)await gate(page);else await page.getByRole('textbox',{name:'Python program source'}).waitFor();
     assert.equal(await page.locator('meta[name="gpu-release"]').getAttribute('content'),release);
     if(aiLessons[slug]?.conceptual){await gate(page);}
     else if(aiLessons[slug]){
       const f=l.cases[0],r=await freshRun(page,slug,0,f,f.program),assessment=evaluateMastery(slug,f,f.program,r.result);
       assert.ok(assessment?.passed);
       if(['mastery-attention','mastery-kv-cache'].includes(slug)){assert.ok(close(assessment.fields,f.oracle));assert.equal(await id('prediction').inputValue(),'Saved analysis '+slug);}
       else assert.deepEqual(assessment.fields,f.oracle);
       records.push({slug,release,...r});await save('offline-runs.json',records);
     }
   }
 }finally{await context.setOffline(false);}
 assert.equal(records.length,5);
});
test('AI draft and separate prediction/model response stay independent across tabs and recover after refused save',async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t),context=await browser.newContext();
 await context.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
 const a=await context.newPage(),b=await context.newPage(),get=(page,n)=>page.locator('#'+n);
 const saved=page=>get(page,'work-status').filter({hasText:'Learner work saved'}).waitFor();
 await a.goto(base+'#lesson/mastery-mma');await ready(a,'mastery-mma');
 await b.goto(base+'#lesson/mastery-kv-cache');await ready(b,'mastery-kv-cache');
 await get(b,'architecture-model').getByRole('button',{name:'Model challenge',exact:true}).click();
 await get(b,'architecture-model').getByRole('textbox').fill('1,120,reject');
 await get(b,'prediction').fill('Independent conceptual note');await saved(b);
 const f=aiLessons['mastery-mma'].cases.at(-1);await get(a,'case').selectOption({label:f.label});await saved(a);
 const py=f.program.replace('    pass','    # My own draft\n    pass');
 await a.evaluate(()=>{const original=Storage.prototype.setItem;Storage.prototype.setItem=function(key,value){if(key==='cuda-python-lab-v1')throw new DOMException('Test quota refusal','QuotaExceededError');return original.call(this,key,value);};window.restoreWrites=()=>Storage.prototype.setItem=original;});
 const editor=a.getByRole('textbox',{name:'Python program source'});await editor.press('Control+a');await a.keyboard.insertText(py);await get(a,'prediction').fill('Recovered independent MMA prediction');
 await get(a,'work-status').filter({hasText:'could not be saved'}).waitFor();
 const [file]=await Promise.all([a.waitForEvent('download'),get(a,'export-work').click()]);const backup=JSON.parse(await readFile(await file.path(),'utf8'));assert.equal(backup.tab.programs['mastery-mma'][3],py);
 await a.evaluate(()=>window.restoreWrites());await get(a,'retry-save').click();await saved(a);
 await a.reload();await a.getByRole('heading',{name:aiLessons['mastery-mma'].title,exact:true}).waitFor();await editor.waitFor();assert.ok(await get(a,'architecture-model').isHidden());assert.equal(await get(a,'prediction').inputValue(),'Recovered independent MMA prediction');
 await get(a,'editor-tools').evaluate(e=>e.open=true);const [raw]=await Promise.all([a.waitForEvent('download'),get(a,'download-source').click()]);assert.equal(await readFile(await raw.path(),'utf8'),py);
 await b.reload();await ready(b,'mastery-kv-cache');assert.equal(await get(b,'prediction').inputValue(),'Independent conceptual note');await get(b,'architecture-model').getByRole('button',{name:'Model challenge',exact:true}).click();assert.equal(await get(b,'architecture-model').getByRole('textbox').inputValue(),'');assert.ok(await get(b,'run').isVisible());
 await save('two-tab-recovery.json',{retainedDraft:py,retainedMMA:await get(a,'prediction').inputValue(),retainedKV:await get(b,'prediction').inputValue()});
});
