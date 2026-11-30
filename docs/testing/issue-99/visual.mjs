import assert from 'node:assert/strict';
import {mkdir,writeFile,mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {serveBuild} from '../../../tests/browser-support.mjs';
const [out,axe]=process.argv.slice(2);await mkdir(out,{recursive:true});
const clean=[],t={after:f=>clean.unshift(f)};
const url=await serveBuild(t),browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH});clean.unshift(()=>browser.close());
const matrix=[],zoom=[],context=[];
const get=(p,id)=>p.locator('#'+id);
const thread=(p,i)=>get(p,'sync-debug-blocks').locator(`[data-index="${i}"]`);
const open=async p=>{await p.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));await p.goto(url+'#lesson/sync-debug');await get(p,'sync-debug-model').waitFor();};
const shot=async(p,id,name)=>{await p.locator(id).evaluate(e=>e.scrollIntoView({block:'start'}));await p.screenshot({path:join(out,name+'.jpg'),type:'jpeg',quality:85});};
const step=async p=>{
 const next=p.getByRole('button',{name:'Next shared-memory step'});await next.scrollIntoViewIfNeeded();await next.focus();
 const before=await p.evaluate(()=>scrollY);await next.press('Enter');
 assert.equal(await next.evaluate(e=>e===document.activeElement),true);assert.ok(Math.abs(await p.evaluate(()=>scrollY)-before)<=2);
};
async function layout(p){
 const info=await p.evaluate(()=>{
   const code=document.querySelector('#sync-debug-code-panel'),panel=document.querySelector('#sync-debug-model'),active=document.querySelector('#sync-debug-code .current-line');
   return {width:innerWidth,dpr:devicePixelRatio,root:document.documentElement.scrollWidth,panel:panel.clientWidth,content:panel.scrollWidth,code:code.clientWidth,codeContent:code.scrollWidth,activeWidth:active?.getBoundingClientRect().width};
 });
 assert.ok(info.root<=info.width+1&&info.content<=info.panel+1&&info.codeContent<=info.code+1,JSON.stringify(info));return info;
}
async function run(p,expected){
 await get(p,'run').click();await get(p,'run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});assert.equal(await get(p,'run-output').innerText(),'out = ['+expected.join(', ')+']');await get(p,'sync-debug-observed').waitFor();
}
async function source(p){await get(p,'editor-tools').evaluate(el=>el.open=true);const [d]=await Promise.all([p.waitForEvent('download'),get(p,'download-source').click()]);const s=await readFile(await d.path(),'utf8');await get(p,'editor-tools').evaluate(el=>el.open=false);return s;}
async function journey(p,width,theme,capture){
 const screenshot=(id,name)=>capture?shot(p,id,`${name}-${width}-${theme}`):Promise.resolve();
 await get(p,'case').selectOption('1');await get(p,'sync-debug-identity').filter({hasText:'8 outputs'}).waitFor();
 await thread(p,6).tap();assert.match(await get(p,'sync-debug-what').innerText(),/writes 6/);
 const write=await layout(p);await screenshot('#sync-debug-code-panel','full-write');
 await step(p);assert.match(await get(p,'sync-debug-what').innerText(),/reach the barrier/);const barrier=await layout(p);await screenshot('#sync-debug-what','full-barrier');
 await step(p);assert.match(await get(p,'sync-debug-what').innerText(),/out\[6\] = 7/);const read=await layout(p);await screenshot('#sync-debug-blocks','full-read');
 await thread(p,6).press('ArrowRight');assert.equal(await thread(p,7).evaluate(el=>{const r=el.getBoundingClientRect(),t=el.closest('.worked-example').querySelector('.worked-toolbar').getBoundingClientRect();return el===document.activeElement&&r.top>=Math.max(0,t.bottom)-2&&r.bottom<=innerHeight+2;}),true);assert.match(await get(p,'sync-debug-what').innerText(),/out\[7\] = 4/);await screenshot('#sync-debug-blocks','keyboard-wrap');
 if(capture){await run(p,[1,2,3,0,5,6,7,4]);await screenshot('#console-title','full-console');}
 await get(p,'case').selectOption('0');await get(p,'sync-debug-identity').filter({hasText:'7 outputs'}).waitFor();await thread(p,7).tap();assert.match(await get(p,'sync-debug-what').innerText(),/writes -1/);
 const partial=await layout(p);await screenshot('#sync-debug-blocks','partial-write');
 await step(p);assert.match(await get(p,'sync-debug-what').innerText(),/reach the barrier/);await step(p);assert.match(await get(p,'sync-debug-what').innerText(),/skips the output/);
 await thread(p,6).tap();assert.match(await get(p,'sync-debug-what').innerText(),/out\[6\] = -1/);await screenshot('#sync-debug-blocks','partial-read');await screenshot('#sync-debug-selected','partial-selected-output');
 await screenshot('#sync-debug-counterexample','conceptual-counterexample');assert.match(await get(p,'sync-debug-missing-only').innerText(),/all four lanes would arrive/);
 if(capture){await run(p,[1,2,3,0,5,6,-1]);await screenshot('#console-title','partial-console');}
 const edited=(await source(p)).replace('else -1','else -9'),editor=p.getByRole('textbox',{name:'Python program source'});await editor.press('Control+a');await p.keyboard.insertText(edited);await get(p,'sync-debug-identity').filter({hasText:'Fallback changed'}).waitFor();
 assert.equal(await get(p,'sync-debug-observed').isVisible(),false);await thread(p,6).tap();await step(p);await step(p);assert.match(await get(p,'sync-debug-what').innerText(),/out\[6\] = -9/);const fallback=await layout(p);await screenshot('#sync-debug-blocks','fallback-read');
 if(capture){await run(p,[1,2,3,0,5,6,-9]);await screenshot('#console-title','fallback-console');}
 return {write,barrier,read,partial,fallback};
}
try{
 for(const width of [320,390,820,1024,1440])for(const theme of ['light','dark']){
  const p=await browser.newPage({viewport:{width,height:width===390?844:width===820?1180:900},colorScheme:theme,hasTouch:true,reducedMotion:'reduce'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));
  await p.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  const capture=[390,820].includes(width);
  if(capture){for(const route of ['course','lesson/first-value','lesson/vector-add','lesson/precision','lesson/fusion']){
    await p.goto(url+'#'+route);const heading={course:'CUDA Python Lab','lesson/first-value':'Write your first GPU value','lesson/vector-add':'One thread, one element','lesson/precision':'See how rounding changes a sum','lesson/fusion':'Remove an intermediate array'}[route];await p.locator('main h1').filter({hasText:heading}).waitFor();const id=route==='lesson/first-value'?'#worked-python':route==='lesson/vector-add'?'#inspector-values':'main h1';await p.locator(id).waitFor();await shot(p,id,`context-${route.replace('/','-')}-${width}-${theme}`);context.push({width,theme,route,headings:await p.locator('main h1, main h2, main h3').filter({visible:true}).allTextContents()});
  }}
  await open(p);
  const state=await journey(p,width,theme,capture);
  await p.addScriptTag({path:axe});const violations=await p.evaluate(async()=>{const r=await window.axe.run(document.querySelector('.sync-debug-trace'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}});return r.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}))});assert.deepEqual(violations,[]);assert.deepEqual(errors,[]);
  matrix.push({width,theme,...state,violations,errors});await p.close();console.log(width,theme,'verified');
 }
 const profile=await mkdtemp(join(tmpdir(),'sync-zoom-'));clean.unshift(()=>rm(profile,{recursive:true,force:true}));const ctx=await chromium.launchPersistentContext(profile,{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,viewport:{width:1440,height:960},args:['--disable-gpu']});clean.unshift(()=>ctx.close());const settings=await ctx.newPage();await settings.goto('chrome://settings/appearance');await settings.evaluate(()=>chrome.settingsPrivate.setDefaultZoom(2));
 for(const theme of ['light','dark']){const p=await ctx.newPage();await p.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});await open(p);await p.waitForFunction(()=>devicePixelRatio===2);
   // Each zoom pass opens the starter, not the other theme's persisted edit.
   if(await get(p,'restore').isEnabled()){await get(p,'editor-tools').evaluate(el=>el.open=true);await get(p,'restore').click();await get(p,'sync-debug-identity').filter({hasText:'Starter program'}).waitFor();}
   await get(p,'case').selectOption('0');await thread(p,6).click();await step(p);await step(p);
   const result=await layout(p);await get(p,'sync-debug-blocks').evaluate(e=>e.scrollIntoView({block:'start'}));const cdp=await ctx.newCDPSession(p);await p.waitForTimeout(200);const image=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:88,fromSurface:false});await writeFile(join(out,`200-partial-${theme}.jpg`),Buffer.from(image.data,'base64'));zoom.push({theme,result});await p.close();
 }
}finally{const release=JSON.parse(await readFile('dist/release.json'));await writeFile(join(out,'visual.json'),JSON.stringify({commit:release.commit,matrix,zoom,context},null,2)+'\n');for(const f of clean)await f();}
