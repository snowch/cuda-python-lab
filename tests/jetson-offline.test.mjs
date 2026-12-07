import {modelLessonHash} from './browser-support.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {lessons as core} from '../src/course.mjs';
import {masteryLessons,architectureLessons,performanceLessons,aiLessons,advancedLessons,inferenceLessons,jetsonLessons,jetsonModule,distributedLessons} from '../dist/mastery-catalog.mjs';
import {chapters,routes} from '../src/jetson-model.mjs';
import {admitMastery} from '../src/mastery.mjs';
import {serveBuild,launchChromium} from './browser-support.mjs';

test('Jetson catalog and offline manifest retain accepted source and calculated-only capability',async()=>{
 const starters=JSON.parse(await readFile(new URL('../dist/starters.json',import.meta.url),'utf8'));
 const release=JSON.parse(await readFile(new URL('../dist/release.json',import.meta.url),'utf8'));
 assert.deepEqual(jetsonModule.lessons,Object.values(routes));
 for(const [lab,c] of Object.entries(chapters)){
  const slug=routes[lab],lesson=jetsonLessons[slug];
  assert.equal(lesson.title,c.title);assert.deepEqual(lesson.prerequisites,c.prerequisite);
  assert.ok(lesson.conceptual);assert.ok(!Object.hasOwn(starters,slug));
  for(const f of lesson.cases)assert.ok(admitMastery(slug,f,'anything').error);
  assert.deepEqual(await readFile(new URL('../dist/jetson-stage/'+lab+'.mjs',import.meta.url)),await readFile(new URL('../docs/curriculum-expansion/jetson-batch-9/'+lab+'.mjs',import.meta.url)));
 }
 for(const name of ['chapters','memory','power','inference','capstone','numeric-answer'])assert.ok(release.files.some(f=>f.path==='jetson-stage/'+name+'.mjs'));
});

test('54 routes offline with per-case Jetson and distributed notes, completion and export',{timeout:180000},async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t),context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true});
 const page=await context.newPage(),id=n=>page.locator('#'+n);
 const ready=async(slug,l)=>{await page.getByRole('heading',{name:l.title,exact:true}).waitFor();if(slug==='first-launch')await id('run').waitFor();else if(l.conceptual)await id('architecture-model').waitFor();else await page.getByRole('textbox',{name:'Python program source'}).waitFor();};
 await page.goto(base+'?download=1#lesson/first-value');await ready('first-value',core['first-value']);
 await id('app-status-dialog').waitFor({state:'visible'});await id('app-status-close').click();await id('app-status-open').click();
 await id('download-update').filter({hasText:'Save offline copy'}).click();
 await id('version-status').filter({hasText:'Downloaded and ready to use offline'}).waitFor({timeout:90000});await id('app-status-close').click();
 const release=await page.locator('meta[name="gpu-release"]').getAttribute('content');
 const saved=()=>id('work-status').filter({hasText:'Learner work saved'}).waitFor();
 for(const [slug,l] of Object.entries({...jetsonLessons,...distributedLessons})){
  await page.goto(base+modelLessonHash(slug));await ready(slug,l);
  const choices=id('architecture-model').getByRole('group',{name:'Model case'}).getByRole('button');
  await id('prediction').fill('Worked note '+slug);await saved();
  await choices.last().tap();await id('prediction').fill('Independent note '+slug);await saved();
  await choices.first().tap();assert.equal(await id('prediction').inputValue(),'Worked note '+slug);
  await choices.last().tap();assert.equal(await id('prediction').inputValue(),'Independent note '+slug);
  await id('complete').check();await id('completion-note').filter({hasText:'Progress saved in this browser.'}).waitFor();
  const [download]=await Promise.all([page.waitForEvent('download'),id('benchmark-export-work').click()]);
  const backup=JSON.parse(await readFile(await download.path(),'utf8'));
  assert.equal(backup.openLesson.slug,slug);assert.equal(backup.openLesson.prediction,'Independent note '+slug);
  await page.reload();await ready(slug,l);assert.equal(await id('prediction').inputValue(),'Independent note '+slug);
  assert.ok(await id('complete').isChecked());
 }
 await context.setOffline(true);
 const all={...core,...masteryLessons,...architectureLessons,...performanceLessons,...aiLessons,...advancedLessons,...inferenceLessons,...jetsonLessons,...distributedLessons};
 assert.equal(Object.keys(all).length,54);
 try{for(const [slug,l] of Object.entries(all)){
  await page.goto(base+modelLessonHash(slug));await ready(slug,l);
  assert.equal(await page.locator('meta[name="gpu-release"]').getAttribute('content'),release);
  if(l.conceptual)assert.equal(await page.locator('#run,#source,#run-output,#download-notebook').count(),0);
  if(jetsonLessons[slug]||distributedLessons[slug]){
   assert.equal(await id('prediction').inputValue(),'Independent note '+slug);assert.ok(await id('complete').isChecked());
   await id('architecture-model').getByRole('group',{name:'Model case'}).getByRole('button').first().tap();
   assert.equal(await id('prediction').inputValue(),'Worked note '+slug);
   const model=id('architecture-model');assert.ok(await model.locator('[data-model-summary]').isVisible());
   assert.ok(await model.locator('[data-model-summary]').isVisible());
  }
 }}finally{await context.setOffline(false);}
});

test('Jetson and distributed reflow at 200% zoom-equivalent 720 CSS px, both themes',{timeout:60000},async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t);
 for(const theme of ['light','dark']){
  const page=await browser.newPage({viewport:{width:1440,height:1000},colorScheme:theme});
  for(const [slug,l] of Object.entries({...jetsonLessons,...distributedLessons})){
   await page.goto(base+modelLessonHash(slug));await page.getByRole('heading',{name:l.title,exact:true}).waitFor();
   // CSS zoom applies a 200% scale and reflows layout; this is not native OS magnification.
   await page.evaluate(()=>document.documentElement.style.zoom='2');
   assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=document.documentElement.clientWidth));
   const m=page.locator('#architecture-model');assert.ok(await m.locator('[data-model-summary]').isVisible());
   assert.ok(await m.locator('[data-model-summary]').isVisible());
   await page.evaluate(()=>document.documentElement.style.zoom='');
  }
  await page.close();
 }
});

test('Jetson prerequisite, chapter sequence and browser history links preserve saved notes',async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t),page=await browser.newPage({viewport:{width:390,height:900},hasTouch:true});
 const ready=async slug=>{await page.getByRole('heading',{name:jetsonLessons[slug].title,exact:true}).waitFor();await page.locator(jetsonLessons[slug].editorExperiment?'#source':'#architecture-model').waitFor();};
 const slugs=jetsonModule.lessons;
 await page.goto(base+'#lesson/'+slugs[0]);await ready(slugs[0]);
 for(let i=0;i<slugs.length;i++){
  const slug=slugs[i],note=page.locator('#prediction');
  if(jetsonLessons[slug].editorExperiment)assert.ok(await page.locator('a[href="#investigate/'+slug+'"]').isVisible());else for(const prereq of jetsonLessons[slug].prerequisites)assert.equal(await page.locator('.value-trace a[href="#lesson/'+prereq+'"]').count(),1);
  await note.fill('Sequence note '+slug);
  await page.locator('#work-status').filter({hasText:'Learner work saved'}).waitFor();
  const next=page.locator('.lesson-footer .lesson-next');
  assert.equal(await next.getAttribute('href'),i+1<slugs.length?'#lesson/'+slugs[i+1]:'#lesson/distributed-partition');
  await next.tap();
  if(i+1<slugs.length)await ready(slugs[i+1]);else await page.getByRole('heading',{name:distributedLessons['distributed-partition'].title,exact:true}).waitFor();
  await page.goBack();await ready(slug);assert.equal(await note.inputValue(),'Sequence note '+slug);
  await page.goForward();if(i+1<slugs.length)await ready(slugs[i+1]);else await page.getByRole('heading',{name:distributedLessons['distributed-partition'].title,exact:true}).waitFor();
 }
});
