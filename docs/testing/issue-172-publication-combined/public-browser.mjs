import {chromium} from '/workspace/cuda-python-lab/node_modules/playwright-core/index.mjs';
import {readFile,writeFile,appendFile,mkdir,mkdtemp,rm} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
import {createHash} from 'node:crypto';
const out=new URL('./',import.meta.url).pathname;
const root='https://snowch.github.io/cuda-python-lab/';
const id='59901bc16f9d5c14f322ef4ebc4f1deca8fbeaf9e848b7f3509c1aba179c26ab';
const expectedCommit='fadf317157dd091f7e27c2c2304c0cc028387d8d';
const manifest=JSON.parse(await readFile(out+'release-'+id+'.json','utf8'));
assert.equal(manifest.commit,expectedCommit);
const local=out+'releases/'+id+'/';
const core=await import(local+'course.mjs'),catalog=await import(local+'mastery-catalog.mjs');
const groups=['mastery','architecture','performance','ai','advanced','inference','jetson','distributed'];
const all={...core.lessons,...Object.assign({},...groups.map(g=>catalog[g+'Lessons']))};
const expected=`first-value vector-add grid-stride transfers coalescing divergence reduction histogram scan tiled-transpose matmul softmax gather stencil precision sync-debug fusion mastery-rectangular mastery-adversarial mastery-volume mastery-scatter mastery-block-choice mastery-hierarchical-reduction mastery-stable-compaction
mastery-warp-eligibility mastery-cache-reuse mastery-mixed-precision mastery-registers mastery-primitives mastery-streams mastery-benchmark mastery-roofline
mastery-mma mastery-gemm mastery-attention mastery-kv-cache mastery-routing mastery-instruction-dependencies mastery-atomic-ordering mastery-buffer-lifetimes mastery-graph-replay mastery-quantisation mastery-inference-accounting mastery-moe-execution mastery-inference-capstone
jetson-memory jetson-power jetson-edge-inference jetson-capstone
distributed-partition distributed-topology distributed-collectives distributed-scaling`.trim().split(/\s+/);
const events=[],badRequests=[],errors=[];
await mkdir(out+'screens',{recursive:true});
const log=async(type,data={})=>{const row={time:new Date().toISOString(),type,...data};events.push(row);console.log(JSON.stringify(row));await appendFile(out+'public-browser-events.jsonl',JSON.stringify(row)+'\n');};
const waitRelease=page=>page.waitForFunction(id=>document.querySelector('meta[name="gpu-release"]')?.content===id,id);
async function capture(page,name){await page.screenshot({path:out+'screens/'+name+'.jpg',type:'jpeg',quality:82});}
function monitor(page) {
 page.on('pageerror',error=>errors.push([page.url(),error.message]));
 page.on('request',request=>{if(!request.url().startsWith(root)&&!request.url().startsWith('blob:')&&!request.url().startsWith('data:'))badRequests.push([request.method(),request.url()]);});
}
async function geometry(page,theme){
 await page.locator('#code-runner-open .lab-header-badge').waitFor();
 const result=await page.evaluate(()=>{
  const header=document.querySelector('header'),els=Array.from(header.querySelectorAll('.site-nav button'));
  const box=el=>{const {x,y,width,height}=el.getBoundingClientRect();return {x,y,width,height};};
  return {innerWidth,dpr:devicePixelRatio,documentWidth:document.documentElement.scrollWidth,headerWidth:header.clientWidth,headerScrollWidth:header.scrollWidth,theme:document.documentElement.dataset.theme,
   controls:els.map(el=>({id:el.id,...box(el),label:el.querySelector('.lab-runner-label,.lab-header-label')?.textContent,badge:el.querySelector('.lab-header-badge')?.dataset.badge,name:el.getAttribute('aria-label'),badgeSize:el.querySelector('.lab-header-badge')?box(el.querySelector('.lab-header-badge')):null}))};
 });
 assert.equal(result.theme,theme);assert.equal(result.documentWidth,result.innerWidth);assert.ok(result.headerScrollWidth<=result.headerWidth);
 assert.deepEqual(result.controls.map(c=>c.label),['Code runner','Offline','Theme']);
 for(const c of result.controls){assert.ok(c.width>=48&&c.height>=48);assert.ok(c.x>=0&&c.x+c.width<=result.innerWidth+0.5);assert.ok(c.name);}
 for(let i=0;i<result.controls.length;i++)for(let j=i+1;j<result.controls.length;j++){const a=result.controls[i],b=result.controls[j];assert.ok(a.x+a.width<=b.x+0.5||b.x+b.width<=a.x+0.5||a.y+a.height<=b.y+0.5||b.y+b.height<=a.y+0.5);}
 for(const c of result.controls.slice(0,2)){assert.equal(c.badgeSize.width,15);assert.equal(c.badgeSize.height,15);}
 return result;
}
async function outlineChecks(page,theme,width) {
 await page.locator('#course-start-action').waitFor();
 assert.equal(await page.locator('#course-start-action').innerText(),'Start learning');
 assert.deepEqual(await page.locator('.course-module a[data-progress-lesson]').evaluateAll(a=>a.map(x=>x.dataset.progressLesson)),expected);
 assert.deepEqual(await page.locator('.course-part h2 .section-count').allTextContents(),['24 lessons','8 lessons','13 lessons','4 lessons','4 lessons']);
 assert.equal(await page.locator('.course-module h3').count(),13);
 assert.ok(await page.evaluate(()=>{const ids=[...document.querySelectorAll('[id]')].map(e=>e.id);return ids.length===new Set(ids).size;}));
 const links=page.locator('.course-parts a');assert.equal(await links.count(),5);
 assert.ok(await links.evaluateAll(nodes=>nodes.every(a=>Boolean(document.getElementById(a.hash.slice('#course/'.length))))));
 for(const link of await links.all())assert.ok((await link.boundingBox()).height>=44);
 await capture(page,'outline-'+width+'-'+theme);
 await links.nth(2).tap();await page.waitForFunction(()=>document.activeElement?.id==='part-advanced-ai-title');
 await page.locator('#course-nav > summary').tap();await page.locator('#course-part-links').waitFor();
 assert.deepEqual(await page.locator('#lesson-nav .lesson-link').evaluateAll(a=>a.map(x=>x.hash.slice(8))),expected);
 assert.ok(await page.locator('#course-part-links a').evaluateAll(nodes=>nodes.every(a=>Boolean(document.getElementById(a.dataset.contentsTarget)))));
 const targets=await page.locator('#course-part-links a,#lesson-nav .lesson-link').evaluateAll(a=>a.map(x=>x.getBoundingClientRect().height));
 assert.equal(targets.length,58);assert.ok(targets.every(v=>v>=44));
 const jump=page.locator('#part-embedded-contents-jump');await jump.focus();await jump.press('Enter');await page.waitForFunction(()=>document.activeElement?.id==='contents-part-embedded-title');
 await capture(page,'drawer-'+width+'-'+theme);
 await page.keyboard.press('Escape');assert.equal(await page.locator('#course-nav > summary').evaluate(e=>e===document.activeElement),true);
 await page.evaluate(()=>scrollTo(0,0));
 return {minDrawerTarget:Math.min(...targets)};
}
async function goLesson(page,slug){
 await page.goto(root+'#lesson/'+slug);
 await page.waitForFunction(title=>document.querySelector('h1')?.textContent===title,all[slug].title);
 if(all[slug].conceptual)await page.locator('#architecture-model').waitFor();
 else await page.getByRole('textbox',{name:'Python program source'}).waitFor();
 await waitRelease(page);
}
const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});
try{
 await log('browser',{version:browser.version(),id,expectedCommit});
 for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
  const context=await browser.newContext({viewport:{width,height:900},hasTouch:true,colorScheme:theme,reducedMotion:'reduce'});
  try{
   const page=await context.newPage();monitor(page);await page.goto(root+'#course');await waitRelease(page);await page.locator('#course-start-action').waitFor();await page.evaluate(()=>document.fonts.ready);
   const result=await geometry(page,theme);assert.equal(result.controls[0].badge,'neutral');assert.equal(result.controls[1].badge,'neutral');
   await log('layout',{width,theme,...result,...await outlineChecks(page,theme,width)});
   await goLesson(page,'first-value');await page.evaluate(()=>scrollTo(0,0));await capture(page,'lesson-first-'+width+'-'+theme);
   for(const pair of [['#code-runner-open','#code-runner-dialog'],['#app-status-open','#app-status-dialog']]){
    let button=page.locator(pair[0]),dialog=page.locator(pair[1]);
    await button.focus();await button.press('Enter');await dialog.waitFor({state:'visible'});assert.ok(await dialog.evaluate((e,id)=>e.matches(id==='#code-runner-open'?':popover-open':':modal'),pair[0]));
    await page.keyboard.press('Escape');await dialog.waitFor({state:'hidden'});assert.equal(await button.evaluate(e=>e===document.activeElement),true);
   }
   assert.equal(await page.locator('#code-runner-open .lab-header-badge').getAttribute('data-badge'),'neutral');
   if(width===390)for(const slug of ['mastery-inference-accounting','mastery-moe-execution','mastery-atomic-ordering']){
    await goLesson(page,slug);await page.evaluate(()=>scrollTo(0,0));await capture(page,slug+'-'+theme+'-intro');const model=page.locator(all[slug].conceptual?'#architecture-model':'#mastery-model');await model.evaluate(e=>e.scrollIntoView({block:'start'}));await capture(page,slug+'-'+theme+'-model');await log('advanced-render',{slug,theme,modelText:await model.innerText(),controls:await model.locator('button').allTextContents(),runCount:await page.getByRole('button',{name:'Run',exact:true}).count(),editorCount:await page.getByRole('textbox',{name:'Python program source'}).count()});assert.equal(await page.getByRole('button',{name:'Run',exact:true}).count(),all[slug].conceptual?0:1);
   }
  }finally{await context.close();}
 }
 const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true,colorScheme:'light'});
 try{
  await context.route('**/*',route=>{const request=route.request();if(request.method()!=='GET'||!request.url().startsWith(root)){badRequests.push([request.method(),request.url()]);return route.abort();}return route.continue();});
  const page=await context.newPage();monitor(page);
  await page.goto(root+'#course');await waitRelease(page);
  assert.equal(await page.locator('#course-start-action').getAttribute('href'),'#lesson/first-value');
  await page.locator('#course-start-action').tap();await page.getByRole('textbox',{name:'Python program source'}).waitFor();
  for(const slug of expected){await goLesson(page,slug);await log('online-route',{slug,title:all[slug].title,release:await page.locator('meta[name="gpu-release"]').getAttribute('content')});}
  await goLesson(page,'first-value');
  await page.getByRole('button',{name:'Run',exact:true}).click();
  await page.locator('#code-runner-intro-dialog').waitFor({state:'visible'});await capture(page,'runner-intro');await page.locator('[data-intro-back]').click();
  await page.locator('#run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:120000});
  const output=await page.locator('#run-output').textContent();assert.equal(output,'out = [42.0]');
  await page.waitForFunction(()=>document.querySelector('#code-runner-open .lab-header-badge')?.dataset.badge==='ready');
  await log('starter-output',{output,status:await page.locator('#run-status').textContent(),badge:await page.locator('#code-runner-open .lab-header-badge').getAttribute('data-badge')});await capture(page,'runner-ready-starter');
  // The first-value result, current saved copy, and runtime readiness are distinct.
  await page.locator('#app-status-open').click();await page.locator('#download-update').filter({hasText:'Save offline copy'}).click();
  await page.locator('#version-status').filter({hasText:'Downloaded and ready to use offline'}).waitFor({timeout:180000});
  await page.locator('#app-status-close').click();await page.waitForFunction(()=>document.querySelector('#app-status-open .lab-header-badge')?.dataset.badge==='saved');await log('offline-saved',{badge:'saved'});
  await page.locator('#prediction').fill('Published smoke saved prediction');
  await page.locator('#work-status').filter({hasText:'Learner work saved'}).waitFor();
  await page.locator('#complete').check();await page.locator('#completion-note').filter({hasText:'Progress saved in this browser.'}).waitFor();
  await context.setOffline(true);
  await page.reload();await waitRelease(page);await page.getByRole('textbox',{name:'Python program source'}).waitFor();
  assert.equal(await page.locator('#prediction').inputValue(),'Published smoke saved prediction');assert.ok(await page.locator('#complete').isChecked());
  const starter=(JSON.parse(await readFile(local+'starters.json','utf8')))['first-value'];
  // Match real visible source (first-value kernel, known unchanged fixture).
  const edited=await page.getByRole('textbox',{name:'Python program source'}).evaluate(e=>e.innerText);
  assert.match(edited,/out\[0\] = 42/);
  const changed=edited.replace('out[0] = 42','out[0] = 73');
  const editor=page.getByRole('textbox',{name:'Python program source'});await editor.press('Control+a');await page.keyboard.insertText(changed);
  await page.getByRole('button',{name:'Run',exact:true}).click();await page.locator('#run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:120000});
  assert.equal(await page.locator('#run-output').textContent(),'out = [73.0]');
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator('#download-notebook').click()]);const notebook=await readFile(await download.path());
  await writeFile(out+'public-offline-notebook.ipynb',notebook);
  await log('offline-edited-output',{status:await page.locator('#run-status').textContent(),output:await page.locator('#run-output').textContent(),notebookSha256:createHash('sha256').update(notebook).digest('hex'),sourceSha256:createHash('sha256').update(changed).digest('hex')});await capture(page,'offline-edited-console');
  for(const slug of expected){await goLesson(page,slug);await page.reload();await waitRelease(page);await page.waitForFunction(title=>document.querySelector('h1')?.textContent===title,all[slug].title);
   if(all[slug].conceptual)await page.locator('#architecture-model').waitFor();else await page.getByRole('textbox',{name:'Python program source'}).waitFor();
   await log('offline-route',{slug,title:all[slug].title});
  }
  await page.goto(root+'#course');await page.locator('#course-start-action').waitFor();assert.equal(await page.locator('#course-start-action').innerText(),'Continue learning');assert.equal(await page.locator('#course-start-action').getAttribute('href'),'#lesson/vector-add');
  await log('offline-resume',{href:await page.locator('#course-start-action').getAttribute('href')});
 }finally{await context.close();}
 assert.deepEqual(errors,[]);assert.deepEqual(badRequests,[]);
}finally{await browser.close();}
// Real Chromium browser zoom; not CSS zoom.
for(const physicalWidth of [780,1440]){
 const profile=await mkdtemp('/tmp/cuda-publication-zoom-');
 const context=await chromium.launchPersistentContext(profile,{headless:true,executablePath:'/usr/bin/chromium',viewport:null,args:['--window-size='+physicalWidth+',1000']});
 try{
  const page=await context.newPage();await goLesson(page,'first-value');
  const settings=await context.newPage();await settings.goto('chrome://settings/appearance');await settings.locator('#zoomLevel').selectOption({label:'200%'});
  await page.waitForFunction(()=>devicePixelRatio>=2);await page.bringToFront();
  for(const theme of ['light','dark']){
   if(await page.evaluate(()=>document.documentElement.dataset.theme)!==theme)await page.locator('#theme').click();
   await page.waitForFunction(t=>document.documentElement.dataset.theme===t,theme);
   const data=await geometry(page,theme);assert.equal(data.dpr,2);assert.equal(data.innerWidth,physicalWidth/2);
   await page.evaluate(()=>scrollTo(0,0));
   const cdp=await context.newCDPSession(page);const screenshot=async name=>{const {data}=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true});await writeFile(out+'screens/'+name+'.png',Buffer.from(data,'base64'));};
   await screenshot('native-zoom-'+physicalWidth+'-'+theme);
   await page.locator('#course-nav > summary').focus();await page.keyboard.press('Enter');await page.locator('#course-part-links').waitFor();await page.locator('#part-embedded-contents-jump').focus();await page.keyboard.press('Enter');await page.waitForFunction(()=>document.activeElement?.id==='contents-part-embedded-title');
   await screenshot('native-zoom-drawer-'+physicalWidth+'-'+theme);
   await page.keyboard.press('Escape');assert.equal(await page.locator('#course-nav > summary').evaluate(e=>e===document.activeElement),true);await cdp.detach();await log('native-zoom',{physicalWidth,theme,...data});
  }
 }finally{await context.close();await rm(profile,{recursive:true,force:true});}
}
await log('PASS',{onlineRoutes:events.filter(e=>e.type==='online-route').length,offlineRoutes:events.filter(e=>e.type==='offline-route').length,errors,badRequests});
await writeFile(out+'public-browser-results.json',JSON.stringify({id,expectedCommit,events,errors,badRequests},null,2));
