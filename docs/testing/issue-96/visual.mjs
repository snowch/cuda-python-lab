import assert from 'node:assert/strict';
import {mkdir,writeFile,mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {serveBuild} from '../../../tests/browser-support.mjs';
const [out,axe]=process.argv.slice(2);await mkdir(out,{recursive:true});
const clean=[],t={after:f=>clean.unshift(f)};
const url=await serveBuild(t),browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH});clean.unshift(()=>browser.close());
const matrix=[],zoom=[];
const run=async p=>{await p.locator('#run').click();await p.locator('#run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});assert.equal(await p.locator('#run-output').innerText(),'out = [11.0, 22.0, 33.0]');};
const open=async p=>{await p.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));await p.goto(url+'#lesson/vector-add');await p.locator('#map-foundations').waitFor();};
const shot=async(p,id,name)=>{await p.locator(id).evaluate(e=>e.scrollIntoView({block:'start'}));await p.screenshot({path:join(out,name+'.jpg'),type:'jpeg',quality:85});};
async function layout(p){
  const result=await p.evaluate(()=>{const panel=document.querySelector('#observed-launch-panel');return {width:innerWidth,dpr:devicePixelRatio,root:document.documentElement.scrollWidth,panel:panel.clientWidth,content:panel.scrollWidth,focus:document.activeElement?.tagName};});
  assert.ok(result.root<=result.width+1,JSON.stringify(result));assert.ok(result.content<=result.panel+1,JSON.stringify(result));return result;
}
try{
 for(const width of [320,390,820,1024,1440])for(const theme of ['light','dark']){
   const p=await browser.newPage({viewport:{width,height:width===390?844:width===820?1180:900},colorScheme:theme,hasTouch:true,reducedMotion:'reduce'});
   const errors=[];p.on('pageerror',e=>errors.push(e.message));
   await p.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
   await p.goto(url+'#lesson/first-value');await p.locator('#worked-python').waitFor();
   if([390,820].includes(width)){for(let i=0;i<10;i++)await p.locator('#walkthrough [data-next]').press('Enter');await shot(p,'#worked-python',`lesson1-${width}-${theme}`);}
   await p.locator('.lesson-next').click();await p.locator('#map-foundations').waitFor();
   assert.equal(await p.locator('#case').inputValue(),'3');
   const summary=p.locator('#observed-launch-panel summary');await summary.scrollIntoViewIfNeeded();await summary.focus();
   const before=await p.evaluate(()=>scrollY);await summary.press('Enter');assert.equal(await summary.evaluate(e=>e===document.activeElement),true);assert.equal(await p.evaluate(()=>scrollY),before);
   assert.match(await p.locator('#observed-launch-status').innerText(),/Run Python/);
   const fresh=await layout(p);await run(p);assert.match(await p.locator('#observed-launch-list').innerText(),/Grid \(2, 1, 1\); block \(2, 1, 1\)/);
   const observed=await layout(p);await shot(p,'#console-title',`observed-${width}-${theme}`);
   await summary.tap();assert.equal(await summary.evaluate(e=>e.parentElement.open),false);await summary.tap();assert.equal(await summary.evaluate(e=>e.parentElement.open),true);
   if([390,820].includes(width)){await p.locator('#map-blocks [data-index="2"]').tap();await shot(p,'#inspector-fields',`lesson2-${width}-${theme}`);}
   await p.locator('#map-small-launch').getByRole('button',{name:'1 × 4',exact:true}).tap();await p.locator('#map-apply').click();await p.locator('#observed-launch-status').filter({hasText:'different Python'}).waitFor();
   const stale=await layout(p);assert.equal(await p.locator('#observed-launch-list').isVisible(),false);
   if([390,820].includes(width))await shot(p,'#console-title',`stale-${width}-${theme}`);
   await p.addScriptTag({path:axe});const violations=await p.evaluate(async()=>{const r=await window.axe.run(document.querySelector('#observed-launch-panel'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}});return r.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}))});assert.deepEqual(violations,[]);assert.deepEqual(errors,[]);
   matrix.push({width,theme,fresh,observed,stale,violations,errors});await p.close();console.log(width,theme,'verified');
 }
 const profile=await mkdtemp(join(tmpdir(),'launch-zoom-'));clean.unshift(()=>rm(profile,{recursive:true,force:true}));
 const context=await chromium.launchPersistentContext(profile,{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,viewport:{width:1440,height:960},args:['--disable-gpu']});clean.unshift(()=>context.close());
 const settings=await context.newPage();await settings.goto('chrome://settings/appearance');await settings.evaluate(()=>chrome.settingsPrivate.setDefaultZoom(2));
 for(const theme of ['light','dark']){
   const p=await context.newPage();await p.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});await open(p);await p.waitForFunction(()=>devicePixelRatio===2);await p.locator('#observed-launch-panel summary').press('Enter');await run(p);const dimensions=await layout(p);
   await p.locator('#console-title').evaluate(e=>e.scrollIntoView({block:'start'}));await p.waitForTimeout(200);const cdp=await context.newCDPSession(p);const result=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:88,fromSurface:false});await writeFile(join(out,`200-observed-${theme}.jpg`),Buffer.from(result.data,'base64'));zoom.push({theme,dimensions});await p.close();
 }
}finally{const release=JSON.parse(await readFile(new URL('../../../dist/release.json',import.meta.url)));await writeFile(join(out,'visual.json'),JSON.stringify({commit:release.commit,matrix,zoom},null,2)+'\n');for(const f of clean)await f();}
