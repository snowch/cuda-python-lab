import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {performanceLessons,performanceModule,masteryModule,architectureModule} from '../dist/mastery-catalog.mjs';
import {serveBuild,launchChromium} from './browser-support.mjs';
import {measureCompactFlow,freshRun} from './compact-experiment-support.mjs';
import {evaluateMastery} from '../src/mastery.mjs';
const evidence=process.env.CUDA148_EVIDENCE;
const save=async(name,data)=>{if(evidence){await mkdir(evidence,{recursive:true});await writeFile(join(evidence,name),JSON.stringify(data,null,2));}};
const shot=async(page,name,el)=>{if(evidence){if(el)await page.locator(el).evaluate(e=>e.scrollIntoView({block:'start'}));await page.screenshot({path:join(evidence,name+'.jpg'),type:'jpeg',quality:75});}};
const ready=(page,slug)=>slug==='mastery-benchmark'?page.locator('#architecture-model').waitFor():page.getByRole('textbox',{name:'Python program source'}).waitFor();
async function choose(page,base,slug){
 await page.goto(base+'#lesson/first-value');await ready(page);
 const id=n=>page.locator('#'+n);
 await page.locator('#course-nav > summary').tap();await id('part-architecture-performance-contents-jump').waitFor({state:'visible'});
 await id('part-architecture-performance-contents-jump').focus();await page.keyboard.press('Enter');
 await page.waitForFunction(()=>document.activeElement?.id==='contents-part-architecture-performance-title');
 assert.equal(await id('contents-performance').locator('.lesson-link').count(),5);
 assert.equal(await id('contents-architecture').locator('.lesson-link').count(),3);
 assert.equal(await id('contents-mastery').locator('.lesson-link').count(),7);
 await id('contents-performance').locator('a[href="#lesson/'+slug+'"]').tap();await ready(page,slug);
 await page.getByRole('heading',{name:performanceLessons[slug].title,exact:true}).waitFor();
}
test('Integrated performance models, ten existing practice links, task jumps and responsive controls', {timeout:120000},async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t),rows=[];
 for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
   const page=await browser.newPage({viewport:{width,height:900},hasTouch:true,colorScheme:theme,reducedMotion:'reduce'}),id=n=>page.locator('#'+n);
   const errors=[];page.on('pageerror',e=>errors.push(e.message));await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
   await page.goto(base+'#course');await id('part-architecture-performance-outline-jump').waitFor();await id('part-architecture-performance-outline-jump').tap();
   assert.equal(await page.locator('.course-module').filter({has:page.getByRole('heading',{name:performanceModule.title,exact:true})}).locator('[data-progress-lesson]').count(),5);
   await shot(page,width+'-'+theme+'-outline','.course-module:has(h3:text-is("Performance foundations"))');
   if([390,820].includes(width)){await page.goto(base+'#lesson/first-value');await ready(page);await shot(page,width+'-'+theme+'-lesson1','#run');}
   for(const slug of performanceModule.lessons){
     await choose(page,base,slug);await page.evaluate(()=>scrollTo(0,0));
     const name=width+'-'+theme+'-'+slug;
     const jump=await id('mastery-task-jump').boundingBox();assert.ok(jump.y>=0&&jump.y+jump.height<=900);
     const conceptual=performanceLessons[slug].conceptual;
     let g;
     if(conceptual){
       assert.equal(await id('run').count(),0);assert.equal(await id('source').count(),0);
       g=await page.evaluate(()=>({scrollWidth:document.documentElement.scrollWidth,task:{top:document.querySelector('#guided-title').getBoundingClientRect().top+scrollY}}));
     }else{
       assert.ok(await id('mastery-recipe-body').isHidden());
       g=await measureCompactFlow(page);
       assert.ok(g.editorToRun>=0&&g.editorToRun<=12,JSON.stringify(g));assert.ok(g.task.bottom<=g.continuation.top&&g.continuation.bottom<=g.prompt.top&&g.prompt.bottom<=g.prediction.top&&g.prediction.bottom<=g.source.top);
     }
     assert.equal(g.scrollWidth,width);assert.ok(g.task.top<=3000,JSON.stringify(g));
     await shot(page,name+'-cold');
     const model=id('architecture-model'),next=model.getByRole('button',{name:'Next',exact:true}),prev=model.getByRole('button',{name:'Previous',exact:true});
     await next.focus();await page.keyboard.press('Enter');assert.match(await model.locator(':scope > p[role="status"]').innerText(),/^Step 1 of/);
     await next.tap();assert.match(await model.locator(':scope > p[role="status"]').innerText(),/^Step 2 of/);await prev.tap();assert.match(await model.locator(':scope > p[role="status"]').innerText(),/^Step 1 of/);
     const choices=model.getByRole('group',{name:'Model case'});await choices.getByRole('button').last().tap();assert.match(await model.locator(':scope > p[role="status"]').innerText(),/^Before first step/);
     await next.tap();await next.tap();assert.ok(await model.getByRole('button').evaluateAll(buttons=>buttons.every(b=>b.getBoundingClientRect().height>=44)));
     const value=key=>model.getByRole('rowheader',{name:key,exact:true}).locator('..').locator('td').innerText();
     const reveal=async(label,steps)=>{await choices.getByRole('button',{name:label,exact:true}).tap();for(let i=0;i<steps;i++)await next.tap();};
     if(slug.endsWith('registers')){await reveal('Two live slots',3);assert.equal(await value('Peak live values'),'3');assert.equal(await value('Extra locations needed'),'1');}
     if(slug.endsWith('primitives')){
       await reveal('One predicate changes',2);assert.equal(await value('ballot'),'7');assert.equal(await value('Positive count'),'3');
       await shot(page,name+'-ballot','#architecture-model');
       for(let i=2;i<6;i++)await next.tap();assert.equal(await value('result'),'11');
     }
     if(slug.endsWith('streams')){
       await reveal('Event wait',7);assert.equal(await value('Producer ready (ticks)'),'5');assert.equal(await value('Consumer starts (ticks)'),'5');assert.equal(await value('Dependency satisfied?'),'Yes');
       await shot(page,name+'-event-wait','#architecture-model');
       await reveal('Missing wait',7);assert.equal(await value('Producer ready (ticks)'),'6');assert.equal(await value('Consumer starts (ticks)'),'0');assert.equal(await value('Dependency satisfied?'),'No');
     }
     if(conceptual){
       await reveal('Unfair boundary',3);assert.equal(await value('comparison'),'Do not compare');
       await choices.getByRole('button',{name:'Held out',exact:true}).tap();
       await id('prediction').fill('Held-out 9/8; compare ranges');await id('work-status').filter({hasText:'Learner work saved'}).waitFor();
       for(let i=0;i<3;i++)await next.tap();assert.equal(await value('speedup'),'1.125');
       await choices.getByRole('button',{name:'Kernel interval',exact:true}).tap();assert.equal(await id('prediction').inputValue(),'');
       await choices.getByRole('button',{name:'Held out',exact:true}).tap();assert.equal(await id('prediction').inputValue(),'Held-out 9/8; compare ranges');
       for(let i=0;i<3;i++)await next.tap();
       await shot(page,name+'-verdict','#architecture-model table');
     }
     if(slug.endsWith('roofline')){await reveal('Held out',2);assert.equal(await value('Roof (GFLOP/s)'),'240');assert.equal(await value('Ridge (FLOP/byte)'),'3');}
     assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
     await shot(page,name+'-model','#architecture-model');
     await id('mastery-task-jump').tap();assert.equal(await page.locator(':focus').getAttribute('id'),'guided-title');
     const task=await id(conceptual?'guided-title':'task-action').boundingBox(),caseBox=await id(conceptual?'prediction':'case').boundingBox();
     assert.ok(task.y>=0&&task.y+task.height<=900&&(conceptual||caseBox.y>=0));
     await shot(page,name+'-task');
     if(!conceptual){
     await id('continue-to-prediction').tap();assert.equal(await page.locator(':focus').getAttribute('id'),'prediction');
     await id('prediction').fill('Saved '+slug);await id('work-status').filter({hasText:'Learner work saved'}).waitFor();
     const old=await id('case').inputValue();await id('mastery-task-jump').focus();await page.keyboard.press('Enter');
     assert.equal(await id('case').inputValue(),old);assert.equal(await id('prediction').inputValue(),'Saved '+slug);
     await id('case').selectOption({label:performanceLessons[slug].cases.find(f=>f.challenge).label});
     assert.ok(await id('mastery-recipe-body').isHidden());await id('mastery-open-recipes').focus();await page.keyboard.press('Enter');
     assert.ok(await id('mastery-recipe-body').isVisible());assert.equal(await page.locator(':focus').evaluate(e=>e.parentElement.id),'mastery-supported');
     await id('mastery-supported').locator('summary').press('Enter');assert.ok(await id('mastery-recipe-body').isHidden());
     await shot(page,name+'-flow','#run');
     }else{await page.reload();await ready(page,slug);assert.equal(await id('prediction').inputValue(),'Held-out 9/8; compare ranges');assert.equal(await id('run').count(),0);}
     if(width===820){
       await page.evaluate(()=>document.documentElement.style.zoom='2');assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await shot(page,name+'-zoom200','#architecture-model');await page.evaluate(()=>document.documentElement.style.zoom='');
     }
     rows.push({width,theme,slug,...g,jumpTaskY:task.y,actualCaseVisible:true,conceptual});
   }
   assert.deepEqual(errors,[]);await page.close();
 }
 await save('geometry.json',rows);
});

test('Downloaded release opens all new chapters from Contents and runs exact offline programs', {timeout:120000},async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t),context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true});
 await context.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));const page=await context.newPage(),id=n=>page.locator('#'+n);
 await page.goto(base+'?download=1#lesson/first-value');await ready(page);await id('app-status-dialog').waitFor({state:'visible'});await id('app-status-close').click();
 await id('app-status-open').click();await id('download-update').filter({hasText:'Save offline copy'}).click();await id('version-status').filter({hasText:'Downloaded and ready to use offline'}).waitFor({timeout:90000});await id('app-status-close').click();
 await id('prediction').fill('Core work before performance');await id('work-status').filter({hasText:'Learner work saved'}).waitFor();
 const release=await page.locator('meta[name="gpu-release"]').getAttribute('content'),rows=[];
 await context.setOffline(true);
 try{
   await page.reload();await ready(page);assert.equal(await id('prediction').inputValue(),'Core work before performance');
   for(const slug of performanceModule.lessons){
     await choose(page,base,slug);await page.reload();await ready(page,slug);assert.equal(await page.locator('meta[name="gpu-release"]').getAttribute('content'),release);
     if(performanceLessons[slug].conceptual){
       assert.equal(await id('run').count(),0);
       const model=id('architecture-model'),choices=model.getByRole('group',{name:'Model case'});
       await choices.getByRole('button',{name:'Held out',exact:true}).tap();for(let i=0;i<3;i++)await model.getByRole('button',{name:'Next',exact:true}).tap();
       assert.equal(await model.getByRole('rowheader',{name:'speedup'}).locator('..').locator('td').innerText(),'1.125');
       const [native]=await Promise.all([page.waitForEvent('download'),page.getByRole('link',{name:'Download native-measure.py'}).click()]);
       assert.deepEqual(await readFile(await native.path()),await readFile(new URL('../docs/curriculum-expansion/performance-batch-5/native-measure.py',import.meta.url)));
       rows.push({slug,release,conceptual:true,heldOutRatio:1.125,nativeScriptExact:true});continue;
     }
     const f=performanceLessons[slug].cases[0],r=await freshRun(page,slug,0,f,f.program);assert.deepEqual(evaluateMastery(slug,f,f.program,r.result).fields,f.oracle);
     const [file]=await Promise.all([page.waitForEvent('download'),id('download-notebook').click()]);assert.equal(JSON.parse(await readFile(await file.path(),'utf8')).cells.at(-1).source,f.program);
     rows.push({slug,release,...r});
   }
 }finally{await context.setOffline(false);}
 await save('offline-runs.json',rows);
});
