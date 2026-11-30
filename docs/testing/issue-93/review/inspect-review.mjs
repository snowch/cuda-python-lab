import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright-core';
import {launchChromium,serveBuild,reviewPreparation} from '../../../../tests/browser-support.mjs';
import {lessons} from '../../../../src/course.mjs';
import {standaloneProgram} from '../../../../src/host-program.mjs';
import {vectorPrograms} from '../../../../src/thread-map-model.mjs';
const [out,baseline,axe,mode]=process.argv.slice(2),clean=[],zoomOnly=mode==='--zoom-only';
const prior=zoomOnly?JSON.parse(await readFile(join(out,'rendered.json'),'utf8')):null;
if(prior)assert.equal(prior.commit,JSON.parse(await readFile(new URL('../../../../dist/release.json',import.meta.url),'utf8')).commit);
const matrix=prior?.matrix??[],runs=prior?.runs??[],notebooks=prior?.notebooks??[],zoom=[];
const t={after:f=>clean.unshift(f),diagnostic:console.log};
const fixture=lessons['vector-add'].cases.find(c=>c.id==='three');
const kernel=await readFile(new URL('../../../../src/kernels/vector-add.py',import.meta.url),'utf8');
const starter=standaloneProgram(kernel,fixture),variants=[...vectorPrograms(starter,fixture).values()];
const get=(page,id)=>page.locator('#'+id),editor=page=>page.getByRole('textbox',{name:'Python program source'});
const hash=s=>createHash('sha256').update(s).digest('hex');
const program=(b,w,cancel=false,initial=0)=>variants.find(p=>p.blocks===b&&p.width===w&&p.cancel===cancel&&p.initial===initial).source;
await mkdir(out,{recursive:true});
async function shot(page,name,id){await get(page,id).evaluate(el=>el.scrollIntoView({block:'start'}));await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await page.screenshot({path:join(out,name+'.jpg'),type:'jpeg',quality:82});}
async function download(page,id){const [d]=await Promise.all([page.waitForEvent('download'),get(page,id).click()]);return readFile(await d.path(),'utf8');}
async function source(page){await get(page,'editor-tools').evaluate(el=>el.open=true);const actual=await download(page,'download-source');await get(page,'editor-tools').evaluate(el=>el.open=false);return actual;}
async function layout(page){const result=await page.evaluate(()=>{const buttons=[...document.querySelectorAll('#map-blocks button,#map-array button,#map-small-launch button')],local=document.querySelector('#inspector-values'),visible=!local.hidden;return {width:innerWidth,root:document.documentElement.scrollWidth,minTarget:Math.min(...buttons.map(b=>b.getBoundingClientRect().height)),labelOverflow:buttons.filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>b.textContent),sourceLineOverflow:document.querySelector('#map-code').scrollWidth,sourceWidth:document.querySelector('#map-code').clientWidth,localHeight:local.getBoundingClientRect().height,localVisible:visible,localFieldCount:local.querySelectorAll('dd').length,localOverflow:[...local.querySelectorAll('div,dt,dd')].filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.textContent),focusTitle:document.querySelector('#inspector-focus-title').textContent};});assert.equal(result.root,result.width);assert.deepEqual(result.labelOverflow,[]);assert.ok(result.minTarget>=44);assert.ok(result.sourceLineOverflow<=result.sourceWidth+1);assert.deepEqual(result.localOverflow,[]);if(result.localVisible){assert.equal(result.localFieldCount,6);assert.ok(result.localHeight<=145,JSON.stringify(result));}else assert.equal(result.localFieldCount,0);return result;}
async function noOwner(page,touch=true){await get(page,'map-array').locator('[data-index="2"]')[touch?'tap':'click']();assert.equal(await get(page,'inspector-focus-title').innerText(),'Selected output 2 · no launched owner');assert.equal(await get(page,'inspector-values').isVisible(),false);assert.match(await get(page,'inspector-no-owner').innerText(),/No thread-local coordinates or guard were evaluated/);assert.match(await get(page,'map-cells').innerText(),/stays 0/);}
async function guardFalse(page,touch=true){await get(page,'map-blocks').locator('[data-index="3"]')[touch?'tap':'click']();assert.match(await get(page,'map-guard').innerText(),/false/);assert.match(await get(page,'inspector-focus-title').innerText(),/Selected logical thread/);assert.equal(await get(page,'inspector-no-owner').isVisible(),false);assert.equal((await get(page,'inspector-values').locator('dd').allTextContents()).at(-1),'false');}
function verifyBook(book,question,exact,name){const first=book.cells[0].source,pred=first.indexOf('**Predict the output of your exported program.**');assert.ok(pred>0);for(const term of ['A block groups threads','the grid is all blocks','Streaming multiprocessors (SMs)','local thread numbers restart','cuda.blockIdx.x','cuda.grid(1)','The bounds guard','no launched owner','fixed 2 × 2 starter example, not a description of your exported program']){const i=first.indexOf(term);assert.ok(i>=0&&i<pred,term);}assert.equal(first.match(/\*\*Predict the output of your exported program\.\*\*/g).length,1);assert.doesNotMatch(first,/Predict for the starter case|bounds check above/);assert.ok(first.slice(pred).includes(question));assert.equal(book.cells.find(c=>c.metadata.cuda_lab?.task==='exported').source,'%%experiment vector-add three exported\n'+exact);notebooks.push({name,firstMarkdown:first,actualSource:exact});}

async function open(page,url){await page.goto(url+'#lesson/vector-add');await editor(page).waitFor();await get(page,'map-foundations').waitFor();}
async function apply(page,b,w,options={}){const before=(await get(page,'map-code').textContent());if(options.cancel!==undefined){await get(page,'map-diagnostic').evaluate(el=>el.open=true);await get(page,'map-pair').selectOption(options.cancel?'cancel':'starter');await get(page,'map-initial').selectOption(String(options.initial??0));}await get(page,'map-small-launch').getByRole('button',{name:`${b} × ${w}`,exact:true}).click();assert.equal(await get(page,'map-code').textContent(),before);if(options.verifySource)assert.equal(await source(page),options.verifySource);await get(page,'map-apply').click();await get(page,'inspector-launch').filter({hasText:`kernel[${b}, ${w}]`}).waitFor();await page.waitForFunction(()=>document.querySelector('#map-apply').disabled);}

try{
 const url=await serveBuild(t),base=await serveBuild(t,{directory:pathToFileURL(resolve(baseline)+'/')}),browser=await launchChromium(t);
 if(!zoomOnly){
 for(const width of [320,390,820,1024,1440])for(const theme of ['light','dark']){
   const page=await browser.newPage({viewport:{width,height:width===390?844:width===820?1180:900},colorScheme:theme,hasTouch:true,reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
   const capture=[390,820].includes(width);
   let beforeHeight=null;if(capture){await page.goto(base+'#lesson/vector-add');await get(page,'inspector-values').waitFor();beforeHeight=await get(page,'inspector-values').evaluate(e=>e.getBoundingClientRect().height);await shot(page,`before-fields-${width}-${theme}`,'inspector-fields');await shot(page,`before-tasks-${width}-${theme}`,'map-small-tasks');await page.goto(url+'#lesson/first-value');await get(page,'worked-python').waitFor();for(let i=0;i<10;i++)await page.locator('#walkthrough [data-next]').press('Enter');await shot(page,`lesson1-${width}-${theme}`,'worked-python');await page.locator('.lesson-next').click();await get(page,'map-foundations').waitFor();}else await open(page,url);
   assert.equal(await get(page,'case').inputValue(),'3');assert.equal(await get(page,'map-blocks').locator('button').count(),4);
   const fresh=await layout(page);assert.equal(await get(page,'map-foundations').locator('details').count(),0);
   const first=await get(page,'map-foundations').innerText();assert.match(first,/block.*group of threads[\s\S]*grid.*all the blocks[\s\S]*SMs[\s\S]*cuda\.blockIdx\.x[\s\S]*cuda\.grid\(1\)[\s\S]*bounds guard/);
   if(capture)for(const id of ['trace-title','inspector-placement','map-code','map-blocks','inspector-values','map-small-tasks'])await shot(page,`${id}-${width}-${theme}`,id);
   const thread=get(page,'map-blocks').locator('[data-index="2"]');await thread.scrollIntoViewIfNeeded();const y=await page.evaluate(()=>scrollY);await thread.tap();assert.equal(await page.evaluate(()=>scrollY),y);assert.match(await get(page,'map-equation').innerText(),/1 × 2 \+ 0 = 2/);assert.match(await get(page,'map-cells').innerText(),/3.*30.*33/s);
   await thread.press('ArrowRight');assert.match(await get(page,'map-guard').innerText(),/false/);assert.equal(await get(page,'map-blocks').locator('[data-index="3"]').evaluate(el=>el===document.activeElement),true);
   const guard=await layout(page);assert.equal(await get(page,'inspector-focus-title').innerText(),'Selected logical thread · source-level model');assert.deepEqual(await get(page,'inspector-values').locator('dd').allTextContents(),['1','2','1','3','3','false']);
   if(capture)await shot(page,`guard-${width}-${theme}`,'inspector-fields');
   const tasks=await get(page,'map-small-tasks').locator('li').allInnerTexts();for(const [i,launch] of [[1,'1 × 4'],[2,'1 × 2']])assert.ok(tasks[i].includes(`Choose ${launch}, select Apply edits to Python, predict the output, then select Run.`));
   await apply(page,1,4,{verifySource:capture?starter:undefined});const regroup=await layout(page);await guardFalse(page);if(capture)await shot(page,`regroup-guard-${width}-${theme}`,'inspector-fields');
   await apply(page,1,2,{verifySource:capture?program(1,4):undefined});await noOwner(page);const missing=await layout(page);
   if(capture){await shot(page,`missing-${width}-${theme}`,'inspector-fields');await get(page,'inspector-statistics').locator('summary').click();await shot(page,`missing-statistics-${width}-${theme}`,'inspector-statistics');await get(page,'inspector-statistics').locator('summary').click();}
   await reviewPreparation(page);await get(page,'undo-prepare').click();await get(page,'inspector-launch').filter({hasText:'kernel[1, 4]'}).waitFor();if(capture)assert.equal(await source(page),program(1,4));
   await page.addScriptTag({path:axe});const violations=await page.evaluate(async()=>{const r=await window.axe.run(document.querySelector('.thread-map'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}});return r.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}))});assert.deepEqual(violations,[]);assert.deepEqual(errors,[]);matrix.push({width,theme,beforeHeight,fresh,guard,regroup,missing,violations});await page.close();
 }
 const page=await browser.newPage({viewport:{width:390,height:844}});await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));await open(page,url);
 for(const [name,b,w,cancel,initial,expected] of [['starter',2,2,false,0,[11,22,33]],['regroup',1,4,false,0,[11,22,33]],['insufficient',1,2,false,0,[11,22,0]],['zero-missing',1,2,true,0,[11,22,0]],['sentinel-missing',1,2,true,-1,[11,22,-1]],['sentinel-covered',2,2,true,-1,[11,22,0]]]){
   if(name!=='starter'){await apply(page,b,w,{cancel,initial});assert.equal(await get(page,'map-observed').isVisible(),false);assert.match(await get(page,'run-status').innerText(),/Previous run/);}
   const exact=program(b,w,cancel,initial);assert.equal(await source(page),exact);const book=JSON.parse(await download(page,'download-notebook'));verifyBook(book,await get(page,'prediction-prompt').innerText(),exact,name);
   await get(page,'run').click();await get(page,'run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});
   const stdout=await get(page,'run-output').innerText(),ptx=await get(page,'ptx-output').textContent(),observation=await get(page,'map-observed').innerText();assert.deepEqual(JSON.parse(stdout.slice(6)),expected);assert.match(ptx,/\.entry/);assert.ok(observation.includes('GPGPU-Sim printed'));
   runs.push({name,source:exact,sourceSha256:hash(exact),stdout,ptx,expected,observation,launch:[b,w],cancel,initial});await shot(page,`console-${name}`,'console-title');
 }
 const exact=program(2,2,true,-1);await editor(page).press('Control+a');await page.keyboard.insertText(exact+'\nnot valid Python !\n');await get(page,'map-unavailable').waitFor();assert.equal(await get(page,'map-observed').isVisible(),false);verifyBook(JSON.parse(await download(page,'download-notebook')),await get(page,'prediction-prompt').innerText(),exact+'\nnot valid Python !\n','custom');await get(page,'run').click();await page.waitForFunction(()=>{const s=document.querySelector('#run-status').textContent;return /error|failed/i.test(s)},null,{timeout:90000});assert.equal(await get(page,'map-observed').isVisible(),false);await page.close();
 }
 const profile=await mkdtemp(join(tmpdir(),'inspector-zoom-'));clean.unshift(()=>rm(profile,{recursive:true,force:true}));const context=await chromium.launchPersistentContext(profile,{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,viewport:{width:1440,height:960},args:['--disable-gpu']});clean.unshift(()=>context.close());const settings=await context.newPage();await settings.goto('chrome://settings/appearance');await settings.evaluate(()=>chrome.settingsPrivate.setDefaultZoom(2));
 for(const theme of ['light','dark']){const p=await context.newPage();await p.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});await open(p,url);await p.waitForFunction(()=>devicePixelRatio===2);if(!(await get(p,'inspector-launch').innerText()).includes('kernel[2, 2]'))await apply(p,2,2);const cdp=await context.newCDPSession(p);const capture=async(name,id)=>{await get(p,id).evaluate(e=>e.scrollIntoView({block:'center'}));await p.waitForTimeout(300);const shot=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:90,fromSurface:false});await writeFile(join(out,`200-${name}-${theme}.jpg`),Buffer.from(shot.data,'base64'));};await guardFalse(p,false);const guard=await layout(p);await capture('guard','inspector-fields');await apply(p,1,2);await noOwner(p,false);const missing=await layout(p);await capture('missing','inspector-fields');zoom.push({theme,dpr:await p.evaluate(()=>devicePixelRatio),guard,missing});await p.close();}

 console.log(zoomOnly?'Native 200% zoom verified both themes; retained exact same-build matrix, runs and notebook evidence.':'All ten viewport/theme combinations, actual 200% zoom, six real runs and failed source gate verified.');
}finally{
 const release=JSON.parse(await readFile(new URL('../../../../dist/release.json',import.meta.url),'utf8'));await writeFile(join(out,'rendered.json'),JSON.stringify({commit:release.commit,matrix,zoom,runs,notebooks},null,2)+'\n');
 for(const f of clean)await f();
}
