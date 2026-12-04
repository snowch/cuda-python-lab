import {chromium} from '/workspace/cuda-python-lab/node_modules/playwright-core/index.mjs';
import {readFile,appendFile,writeFile} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
const out=new URL('./',import.meta.url).pathname;
const root='https://snowch.github.io/cuda-python-lab/',id='59901bc16f9d5c14f322ef4ebc4f1deca8fbeaf9e848b7f3509c1aba179c26ab';
const assets=out+'releases/'+id+'/';
const core=await import(assets+'course.mjs'),catalog=await import(assets+'mastery-catalog.mjs');
const groups=['mastery','architecture','performance','ai','advanced','inference','jetson','distributed'];
const all={...core.lessons,...Object.assign({},...groups.map(g=>catalog[g+'Lessons']))};
const {courseStructure}=await import(assets+'course-structure.mjs');
const {parts,order}=courseStructure([...core.modules,...groups.map(g=>catalog[g+'Module'])],all);
assert.equal(order.length,53);assert.equal(order.reduce((n,s)=>n+(all[s].prerequisites?.length??0),0),108);
const browser=await chromium.launch({executablePath:'/usr/bin/chromium'}),context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true,colorScheme:'dark',reducedMotion:'reduce'});
const page=await context.newPage(),events=[];
const log=async(type,data={})=>{const row={type,...data};console.log(JSON.stringify(row));events.push(row);await appendFile(out+'supplemental-events.jsonl',JSON.stringify(row)+'\n');};
const go=async slug=>{await page.goto(root+'#lesson/'+slug);await page.waitForFunction(title=>document.querySelector('h1')?.textContent===title,all[slug].title);assert.equal(await page.locator('meta[name="gpu-release"]').getAttribute('content'),id)};
const screenshot=async(name)=>page.screenshot({path:out+'screens/'+name+'.jpg',type:'jpeg',quality:82});
try{
 await context.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1')); // intro already executed in public-browser.mjs
 for(const part of parts)for(const topic of part.topics){
  const slug=topic.lessons[0],partHref='#course/'+part.id,topicHref='#course/'+topic.sectionId;
  for(const [href,heading] of [[partHref,part.id+'-title'],[topicHref,topic.id+'-title']]){
   await go(slug);const link=page.locator('#course-location a[href="'+href+'"]');assert.equal(await link.count(),1);const height=(await link.boundingBox()).height;assert.ok(height>=44);
   await link.tap();await page.waitForFunction(heading=>document.activeElement?.id===heading,heading);
   await log('breadcrumb',{slug,href,heading,height});
  }
 }
 for(const index of [23,31,44,48,52]){
  await go(order[index]);
  const next=page.locator('.lesson-next');
  assert.equal(await next.getAttribute('href'),index===52?'#course':'#lesson/'+order[index+1]);
  await next.click();
  if(index<52){await page.waitForFunction(title=>document.querySelector('h1')?.textContent===title,all[order[index+1]].title);assert.equal(await page.locator('.lesson-card').first().getAttribute('href'),'#lesson/'+order[index]);}
  else await page.locator('.course-modules').waitFor();
  await page.goBack();await page.waitForFunction(title=>document.querySelector('h1')?.textContent===title,all[order[index]].title);
  await page.goForward();if(index<52)await page.waitForFunction(title=>document.querySelector('h1')?.textContent===title,all[order[index+1]].title);else await page.locator('.course-modules').waitFor();
  await log('boundary',{index,slug:order[index],next:index===52?'course':order[index+1],backForward:true});
 }
 await go('first-value');await page.locator('#complete').check();await page.locator('#completion-note').filter({hasText:'Progress saved in this browser.'}).waitFor();
 await go('grid-stride');await page.locator('#complete').check();await page.locator('#completion-note').filter({hasText:'Progress saved in this browser.'}).waitFor();
 await page.goto(root+'#course');await page.locator('#course-start-action').waitFor();assert.equal(await page.locator('#course-start-action').innerText(),'Continue learning');assert.equal(await page.locator('#course-start-action').getAttribute('href'),'#lesson/vector-add');await log('resume-gap',{next:'vector-add'});
 // Seed remaining completion via actual persistent API as in accepted test, not 51 redundant interactions.
 await page.evaluate(async({order,id})=>{
   const {openLearnerWork}=await import(new URL('releases/'+id+'/learner-work.mjs',location.href));const work=openLearnerWork(()=>{});await work.load();
   for(const slug of order)work.change(['completed',slug],true);
   do{await work.flush()}while(work.saving||work.dirty);if(work.error)throw Error(work.error);
 },{order,id});
 await page.reload();await page.locator('#course-start-action').waitFor();assert.equal(await page.locator('#course-start-action').innerText(),'Review contents');assert.match(await page.locator('#course-start-progress').innerText(),/53 of 53/);await screenshot('all-complete');await page.locator('#course-start-action').click();await page.waitForFunction(()=>document.activeElement?.id==='course-lessons-title');await log('all-complete',{allComplete:true,reviewFocus:true});
 // Dark worked text actual computed foregrounds and paint, at tablet and desktop.
 for(const width of [820,1440]){
  await page.setViewportSize({width,height:900});await go('first-value');await page.evaluate(()=>document.fonts.ready);
  const measured=await page.locator('#worked-python').evaluate(el=>{
    const pre=el.closest('pre'),bg=getComputedStyle(pre).backgroundColor;
    const children=[...el.querySelectorAll('span')].filter(e=>e.children.length===0&&e.textContent.trim()&&e.getBoundingClientRect().width>0);
    const colors=[...new Set(children.map(e=>getComputedStyle(e).color))];
    return {source:el.textContent,codeColor:getComputedStyle(el).color,bg,colors};
  });
  const lum=rgb=>{const vals=rgb.match(/\d+(?:\.\d+)?/g).slice(0,3).map(v=>+v/255).map(v=>v<=.04045?v/12.92:((v+.055)/1.055)**2.4);return vals[0]*.2126+vals[1]*.7152+vals[2]*.0722};
  measured.contrast=measured.colors.map(c=>{let a=lum(c),b=lum(measured.bg);return [c,(Math.max(a,b)+.05)/(Math.min(a,b)+.05)]});
  assert.match(measured.source,/out\[0\] = 42/);await screenshot('dark-worked-'+width);await log('dark-worked',{width,...measured});
 }
 await page.setViewportSize({width:390,height:900});
 const runner=page.locator('#code-runner-open'),badge=runner.locator('.lab-header-badge'),editor=page.getByRole('textbox',{name:'Python program source'});
 const state=async name=>{await page.waitForFunction(name=>document.querySelector('#code-runner-open .lab-header-badge')?.dataset.badge===name,name,{timeout:90000});await log('runner-badge',{name,label:await runner.getAttribute('aria-label')});await page.locator('header').first().screenshot({path:out+'screens/supplemental-runner-'+name+'.jpg',type:'jpeg',quality:82});};
 await state('neutral');
 await runner.tap();await page.locator('[data-runner-start]').tap();await state('busy');await page.keyboard.press('Escape');await state('ready');
 await editor.press('ControlOrMeta+a');await page.keyboard.insertText('raise ValueError("learner result")');await page.locator('#run').tap();
 await page.locator('#run-output').filter({hasText:'learner result'}).waitFor({timeout:90000});await state('ready');assert.match(await page.locator('#run-status').textContent(),/error/i);await log('program-error',{status:await page.locator('#run-status').textContent(),output:await page.locator('#run-output').textContent(),runnerBadge:await badge.getAttribute('data-badge')});
 await runner.tap();await page.locator('[data-runner-free]').tap();await state('neutral');await page.keyboard.press('Escape');assert.match(await page.locator('#run-output').textContent(),/learner result/);
 await runner.tap();await page.locator('[data-runner-start]').tap();await state('busy');await page.locator('[data-runner-stop]').tap();await state('neutral');await page.keyboard.press('Escape');await log('cancelled',{badge:await badge.getAttribute('data-badge'),localOutput:await page.locator('#run-output').textContent()});
 await log('PASS',{breadcrumbs:26,boundaries:5});
 await writeFile(out+'supplemental-results.json',JSON.stringify({id,events},null,2));
}finally{await context.close();await browser.close();}
