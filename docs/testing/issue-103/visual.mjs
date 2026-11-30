import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {chromium} from 'playwright-core';
import {serveBuild,launchChromium} from '../../../tests/browser-support.mjs';
const [out,axe]=process.argv.slice(2),clean=[],matrix=[],zoom=[],runs=[];
const t={after:f=>clean.unshift(f),diagnostic:console.log};
await mkdir(out,{recursive:true});
const url=await serveBuild(t),browser=await launchChromium(t);
const get=(page,id)=>page.locator('#'+id);
const event=(page,name)=>get(page,'timeline-events').getByRole('button',{name:new RegExp(name)}).first();
async function capture(page,name,loc){await loc.evaluate(el=>el.scrollIntoView({block:'start'}));await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await page.screenshot({path:join(out,name+'.jpg'),type:'jpeg',quality:86});}
async function layout(page){
 const data=await page.evaluate(()=>{
   const panel=document.querySelector('#execution-timeline'),buttons=[...panel.querySelectorAll('.timeline-event')];
   return {width:innerWidth,root:document.documentElement.scrollWidth,panel:panel.clientWidth,panelScroll:panel.scrollWidth,minHeight:Math.min(...buttons.map(b=>b.getBoundingClientRect().height)),overflow:buttons.filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>b.textContent),theme:document.documentElement.dataset.theme};
 });
 assert.equal(data.root,data.width);assert.ok(data.panelScroll<=data.panel+1);assert.ok(data.minHeight>=44);assert.deepEqual(data.overflow,[]);return data;
}
async function open(page){
 await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
 await page.goto(url+'#lesson/vector-add');await get(page,'map-foundations').waitFor();
 if(!await get(page,'execution-timeline').evaluate(el=>el.open))await get(page,'execution-timeline').locator('summary').click();
}
async function run(page,name,expected){
 await get(page,'prediction').fill('Expected '+expected);
 await get(page,'run').click();await get(page,'timeline-status').filter({hasText:'Run finished'}).waitFor({timeout:90000});
 await page.waitForFunction(()=>JSON.parse(localStorage.getItem('cuda-python-lab-v1')).results?.['vector-add']?.[0]?.executionTrace?.complete);
 const result=await page.evaluate(()=>JSON.parse(localStorage.getItem('cuda-python-lab-v1')).results['vector-add'][0]);
 assert.equal(result.output,expected);assert.equal(result.executionTrace.complete,true);runs.push({name,result});
}
try{
 const p=await browser.newPage({viewport:{width:390,height:844},colorScheme:'light',hasTouch:true,reducedMotion:'reduce'});
 await p.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
 // Course context and Lesson 1 reference. Actual current app, not a screenshot mock.
 for(const width of [390,820])for(const theme of ['light','dark']){
   await p.setViewportSize({width,height:width===390?844:1180});await p.emulateMedia({colorScheme:theme});
   await p.goto(url+'#course');await p.getByRole('link',{name:/One thread, one element/}).first().waitFor();
   await capture(p,'outline-'+width+'-'+theme,p.getByRole('link',{name:/One thread, one element/}).first());
   await p.goto(url+'#lesson/first-value');await get(p,'worked-python').waitFor();for(let i=0;i<10;i++)await get(p,'walkthrough').locator('[data-next]').press('Enter');
   await capture(p,'lesson1-'+width+'-'+theme,get(p,'worked-python'));
   await p.goto(url+'#lesson/grid-stride');await get(p,'stride-body').waitFor();
   await capture(p,'next-'+width+'-'+theme,get(p,'stride-body'));
 }
 await p.setViewportSize({width:390,height:844});await p.emulateMedia({colorScheme:'light'});await open(p);
 await capture(p,'fresh-390-light',get(p,'execution-timeline').locator('summary'));
 await run(p,'cold','out = [11.0, 22.0, 33.0]');
 assert.equal(runs.at(-1).result.executionTrace.events[0].kind,'runtimeLoad');
 await p.addScriptTag({path:axe});
 for(const width of [320,390,820,1024,1440])for(const theme of ['light','dark']){
   await p.setViewportSize({width,height:width===390?844:width===820?1180:960});await p.emulateMedia({colorScheme:theme});
   await p.waitForFunction(theme=>document.documentElement.dataset.theme===theme,theme);
   const b=event(p,'Compile kernel');await b.scrollIntoViewIfNeeded();const y=await p.evaluate(()=>scrollY);
   if(await b.getAttribute('aria-expanded')==='true')await b.press('Enter');
   await b.tap();assert.equal(await b.getAttribute('aria-expanded'),'true');assert.equal(await b.evaluate(el=>document.activeElement===el),true);
   const after=await p.evaluate(()=>scrollY);assert.ok(Math.abs(after-y)<=2,JSON.stringify({y,after,width,theme}));
   const data=await layout(p);
   const violations=await p.evaluate(async()=>{const r=await window.axe.run(document.querySelector('#execution-timeline'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}});return r.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}));});
   assert.deepEqual(violations,[]);
   await capture(p,'timeline-'+width+'-'+theme,b);
   if([390,820].includes(width))await capture(p,'intro-'+width+'-'+theme,get(p,'execution-timeline').locator('summary'));
   await b.press('Enter');assert.equal(await b.getAttribute('aria-expanded'),'false');
   matrix.push({width,theme,data,focus:true,scrollBefore:y,scrollAfter:after,violations});
 }
 await p.setViewportSize({width:390,height:844});await p.emulateMedia({colorScheme:'dark'});
 await run(p,'warm','out = [11.0, 22.0, 33.0]');assert.equal(runs.at(-1).result.executionTrace.events[0].kind,'runtimeReuse');
 await capture(p,'warm-390-dark',event(p,'Reuse toolchain'));
 await get(p,'map-small-launch').getByRole('button',{name:'1 × 2',exact:true}).tap();await get(p,'map-apply').click();await get(p,'timeline-status').filter({hasText:'program changed'}).waitFor();await capture(p,'stale-390-dark',get(p,'execution-timeline').locator('summary'));
 await run(p,'changed','out = [11.0, 22.0, 0.0]');
 const launch=event(p,'Execute simulator launch');await launch.tap();await capture(p,'changed-390-dark',launch);
 await capture(p,'changed-console-390-dark',get(p,'console-title'));
 await p.close();
 const profile=await mkdtemp(join(tmpdir(),'timeline-zoom-'));clean.unshift(()=>rm(profile,{recursive:true,force:true}));
 const context=await chromium.launchPersistentContext(profile,{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,viewport:{width:1440,height:960},args:['--disable-gpu']});clean.unshift(()=>context.close());
 const settings=await context.newPage();await settings.goto('chrome://settings/appearance');await settings.evaluate(()=>chrome.settingsPrivate.setDefaultZoom(2));
 const z=await context.newPage();await open(z);await z.waitForFunction(()=>devicePixelRatio===2);await run(z,'zoom','out = [11.0, 22.0, 33.0]');
 for(const theme of ['light','dark']){
   await z.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});await z.waitForFunction(theme=>document.documentElement.dataset.theme===theme,theme);
   const b=event(z,'Compile kernel');if(await b.getAttribute('aria-expanded')==='false')await b.press('Enter');
   const data=await layout(z);await b.evaluate(el=>el.scrollIntoView({block:'start'}));await z.waitForTimeout(200);
   const cdp=await context.newCDPSession(z);const screenshot=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:90,fromSurface:false});await writeFile(join(out,'200-'+theme+'.jpg'),Buffer.from(screenshot.data,'base64'));zoom.push({theme,dpr:await z.evaluate(()=>devicePixelRatio),data});
 }
 console.log('Ten viewport/theme combinations, real Chromium zoom both themes, cold/warm/edited actual source, direct touch and keyboard selection and stale state verified.');
}finally{
 const release=JSON.parse(await readFile(new URL('../../../dist/release.json',import.meta.url),'utf8'));
 await writeFile(join(out,'visual.json'),JSON.stringify({commit:release.commit,matrix,zoom,runs},null,2)+'\n');
 for(const f of clean)await f();
}
