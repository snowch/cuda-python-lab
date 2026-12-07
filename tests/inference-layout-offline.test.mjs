import {modelLessonHash} from './browser-support.mjs';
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
// The canonical responsive lesson journey is covered in practice-review.test.mjs.

test('46 routes and inference notes offline, two real supported runs',{timeout:180000},async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t),context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true});
 await context.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
 const page=await context.newPage(),id=n=>page.locator('#'+n);await page.goto(base+'?download=1#lesson/first-value');await page.getByRole('textbox',{name:'Python program source'}).waitFor();
 await id('app-status-dialog').waitFor({state:'visible'});await id('app-status-close').click();await id('app-status-open').click();await id('download-update').filter({hasText:'Save offline copy'}).click();await id('version-status').filter({hasText:'Downloaded and ready to use offline'}).waitFor({timeout:90000});await id('app-status-close').click();
 const release=await page.locator('meta[name="gpu-release"]').getAttribute('content');
 for(const slug of inferenceModule.lessons.filter(s=>inferenceLessons[s].conceptual)){
  await page.goto(base+modelLessonHash(slug));await ready(page,slug);await id('architecture-model').getByRole('button',{name:'Independent',exact:true}).tap();
  await id('prediction').fill('Saved conceptual note '+slug);await id('work-status').filter({hasText:'Learner work saved'}).waitFor();await id('complete').check();await id('completion-note').filter({hasText:'Progress saved in this browser.'}).waitFor();
  await page.reload();await ready(page,slug);assert.equal(await id('prediction').inputValue(),'Saved conceptual note '+slug);assert.ok(await id('complete').isChecked());await gate(page);
 }
 await context.setOffline(true);const all={...core,...masteryLessons,...architectureLessons,...performanceLessons,...aiLessons,...advancedLessons,...inferenceLessons},records=[];
 try{for(const [slug,l] of Object.entries(all)){await page.goto(base+modelLessonHash(slug));await page.getByRole('heading',{name:l.title,exact:true}).waitFor();assert.equal(await page.locator('meta[name="gpu-release"]').getAttribute('content'),release);if(slug==='first-launch')await page.locator('#run').waitFor();else if(l.conceptual)await gate(page);else await page.getByRole('textbox',{name:'Python program source'}).waitFor();if(inferenceLessons[slug]?.conceptual){assert.equal(await id('prediction').inputValue(),'Saved conceptual note '+slug);assert.ok(await id('complete').isChecked());}else if(inferenceLessons[slug]){const f=l.cases[0],r=await freshRun(page,slug,0,f,f.program);assert.deepEqual(evaluateMastery(slug,f,f.program,r.result).fields,f.oracle);records.push({slug,release,...r});}}}finally{await context.setOffline(false);}
 assert.equal(Object.keys(all).length,46);assert.equal(records.length,2);await save('offline.json',{release,routes:Object.keys(all),runs:records});
});
