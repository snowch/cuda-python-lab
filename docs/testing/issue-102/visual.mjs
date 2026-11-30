import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright-core';
import {launchChromium,serveBuild,reviewPreparation} from '../../../tests/browser-support.mjs';
import {lessons} from '../../../src/course.mjs';
import {standaloneProgram} from '../../../src/host-program.mjs';
import {vectorPrograms} from '../../../src/thread-map-model.mjs';
const [out,baseline,axe]=process.argv.slice(2),clean=[],matrix=[],zoom=[],runs=[];
const t={after:f=>clean.unshift(f),diagnostic:console.log};
const fixture=lessons['vector-add'].cases.find(c=>c.id==='three');
const kernel=await readFile(new URL('../../../src/kernels/vector-add.py',import.meta.url),'utf8');
const starter=standaloneProgram(kernel,fixture),variants=[...vectorPrograms(starter,fixture).values()];
const get=(page,id)=>page.locator('#'+id),editor=page=>page.getByRole('textbox',{name:'Python program source'});
const hash=s=>createHash('sha256').update(s).digest('hex');
const program=(b,w,cancel=false,initial=0)=>variants.find(p=>p.blocks===b&&p.width===w&&p.cancel===cancel&&p.initial===initial).source;
await mkdir(out,{recursive:true});
async function shot(page,name,id){await get(page,id).evaluate(el=>el.scrollIntoView({block:'start'}));await page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await page.screenshot({path:join(out,name+'.jpg'),type:'jpeg',quality:82});}
async function download(page,id){const [d]=await Promise.all([page.waitForEvent('download'),get(page,id).click()]);return readFile(await d.path(),'utf8');}
async function source(page){await get(page,'editor-tools').evaluate(el=>el.open=true);const actual=await download(page,'download-source');await get(page,'editor-tools').evaluate(el=>el.open=false);return actual;}
async function layout(page){const result=await page.evaluate(()=>{const buttons=[...document.querySelectorAll('#map-blocks button,#map-array button,#map-small-launch button')];return {width:innerWidth,root:document.documentElement.scrollWidth,minTarget:Math.min(...buttons.map(b=>b.getBoundingClientRect().height)),labelOverflow:buttons.filter(b=>b.scrollWidth>b.clientWidth+1).map(b=>b.textContent),sourceLineOverflow:document.querySelector('#map-code').scrollWidth,sourceWidth:document.querySelector('#map-code').clientWidth};});assert.equal(result.root,result.width);assert.deepEqual(result.labelOverflow,[]);assert.ok(result.minTarget>=44);return result;}
async function open(page,url){await page.goto(url+'#lesson/vector-add');await editor(page).waitFor();await get(page,'map-foundations').waitFor();}
async function apply(page,b,w,options={}){if(options.cancel!==undefined){await get(page,'map-diagnostic').evaluate(el=>el.open=true);await get(page,'map-pair').selectOption(options.cancel?'cancel':'starter');await get(page,'map-initial').selectOption(String(options.initial??0));}await get(page,'map-small-launch').getByRole('button',{name:`${b} × ${w}`,exact:true}).click();await get(page,'map-apply').click();await get(page,'inspector-launch').filter({hasText:`kernel[${b}, ${w}]`}).waitFor();await page.waitForFunction(()=>document.querySelector('#map-apply').disabled);}
try{
 const url=await serveBuild(t),base=await serveBuild(t,{directory:pathToFileURL(resolve(baseline)+'/')}),browser=await launchChromium(t);
 for(const width of [320,390,820,1024,1440])for(const theme of ['light','dark']){
   const page=await browser.newPage({viewport:{width,height:width===390?844:width===820?1180:900},colorScheme:theme,hasTouch:true,reducedMotion:'reduce'});const errors=[];page.on('pageerror',e=>errors.push(e.message));
   const capture=[390,820].includes(width);
   if(capture){await page.goto(base+'#lesson/vector-add');await get(page,'map-body').waitFor();await shot(page,`before-${width}-${theme}`,'guided-title');await page.goto(url+'#lesson/first-value');await get(page,'worked-python').waitFor();for(let i=0;i<10;i++)await page.locator('#walkthrough [data-next]').press('Enter');await shot(page,`lesson1-${width}-${theme}`,'worked-python');await page.locator('.lesson-next').click();await get(page,'map-foundations').waitFor();}else await open(page,url);
   assert.equal(await get(page,'case').inputValue(),'0');assert.equal(await get(page,'map-blocks').locator('button').count(),4);
   assert.equal(await get(page,'case').isVisible(),false);assert.equal(await get(page,'guided-task').isVisible(),false);assert.equal(await get(page,'walkthrough').count(),0);assert.equal(await get(page,'map-diagnostic').evaluate(el=>el.open),false);
   const fresh=await layout(page);assert.equal(await get(page,'map-foundations').locator('details').count(),0);
   const first=await get(page,'map-foundations').innerText();assert.match(first,/block.*group of threads[\s\S]*grid.*all the blocks[\s\S]*SMs[\s\S]*cuda\.blockIdx\.x[\s\S]*cuda\.grid\(1\)[\s\S]*bounds guard/);
   if(capture)for(const id of ['trace-title','inspector-placement','map-code','map-blocks','inspector-values','guided-title','map-small-tasks'])await shot(page,`${id}-${width}-${theme}`,id);
   const thread=get(page,'map-blocks').locator('[data-index="2"]');await thread.scrollIntoViewIfNeeded();const y=await page.evaluate(()=>scrollY);await thread.tap();assert.equal(await page.evaluate(()=>scrollY),y);assert.match(await get(page,'map-equation').innerText(),/1 × 2 \+ 0 = 2/);assert.match(await get(page,'map-cells').innerText(),/3.*30.*33/s);
   await thread.press('ArrowRight');assert.match(await get(page,'map-guard').innerText(),/false/);assert.equal(await get(page,'map-blocks').locator('[data-index="3"]').evaluate(el=>el===document.activeElement),true);
   if(capture)await shot(page,`guard-${width}-${theme}`,'map-blocks');
   await apply(page,1,4);const regroup=await layout(page);await apply(page,1,2);const missing=await layout(page);await get(page,'map-array').locator('[data-index="2"]').tap();assert.match(await get(page,'map-equation').innerText(),/no launched owner/);assert.match(await get(page,'map-cells').innerText(),/stays 0/);
   if(capture)await shot(page,`missing-${width}-${theme}`,'map-blocks');
   await page.addScriptTag({path:axe});const violations=await page.evaluate(async()=>{const r=await window.axe.run(document.querySelector('.lab-layout'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}});return r.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}))});assert.deepEqual(violations,[]);assert.deepEqual(errors,[]);matrix.push({width,theme,fresh,regroup,missing,violations});await page.close();
 }
 const page=await browser.newPage({viewport:{width:390,height:844}});await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));await open(page,url);
 for(const [name,b,w,cancel,initial,expected] of [['starter',2,2,false,0,[11,22,33]],['regroup',1,4,false,0,[11,22,33]],['insufficient',1,2,false,0,[11,22,0]],['zero-missing',1,2,true,0,[11,22,0]],['sentinel-missing',1,2,true,-1,[11,22,-1]],['sentinel-covered',2,2,true,-1,[11,22,0]]]){
   if(name!=='starter'){await apply(page,b,w,{cancel,initial});assert.equal(await get(page,'map-observed').isVisible(),false);assert.match(await get(page,'run-status').innerText(),/Previous run/);}
   const exact=program(b,w,cancel,initial);assert.equal(await source(page),exact);const book=JSON.parse(await download(page,'download-notebook'));assert.ok(book.cells[0].source.includes(await get(page,'prediction-prompt').innerText()));assert.equal(book.cells.find(c=>c.metadata.cuda_lab?.task==='exported').source,'%%experiment vector-add three exported\n'+exact);
   await get(page,'prediction').fill('Predict '+JSON.stringify(expected));
   await get(page,'run').click();await get(page,'run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});
   await page.waitForFunction(exact=>{const r=JSON.parse(localStorage.getItem('cuda-python-lab-v1')).results?.['vector-add']?.[0];return r?.source===exact&&r.launchReport?.launches?.length===1},exact);
   const saved=await page.evaluate(()=>JSON.parse(localStorage.getItem('cuda-python-lab-v1')).results['vector-add'][0]);assert.deepEqual(saved.launchReport.launches[0].grid,[b,1,1]);assert.deepEqual(saved.launchReport.launches[0].block,[w,1,1]);
   const stdout=await get(page,'run-output').innerText(),ptx=await get(page,'ptx-output').textContent(),observation=await get(page,'map-observed').innerText();assert.deepEqual(JSON.parse(stdout.slice(6)),expected);assert.match(ptx,/\.entry/);assert.ok(observation.includes('GPGPU-Sim printed'));
   if(!await get(page,'observed-launch-panel').evaluate(el=>el.open))await get(page,'observed-launch-panel').locator('summary').press('Enter');
   assert.match(await get(page,'observed-launch-comparison').innerText(),/Matches the source prediction/);
   runs.push({name,launchReport:saved.launchReport,source:exact,sourceSha256:hash(exact),stdout,ptx,expected,observation,launch:[b,w],cancel,initial});await shot(page,`console-${name}`,'console-title');
 }
 const exact=program(2,2,true,-1);await editor(page).press('Control+a');await page.keyboard.insertText(exact+'\nnot valid Python !\n');await get(page,'map-unavailable').waitFor();assert.equal(await get(page,'map-observed').isVisible(),false);await get(page,'run').click();await page.waitForFunction(()=>{const s=document.querySelector('#run-status').textContent;return /error|failed/i.test(s)},null,{timeout:90000});assert.equal(await get(page,'map-observed').isVisible(),false);await page.close();
 const profile=await mkdtemp(join(tmpdir(),'inspector-zoom-'));clean.unshift(()=>rm(profile,{recursive:true,force:true}));const context=await chromium.launchPersistentContext(profile,{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,viewport:{width:1440,height:960},args:['--disable-gpu']});clean.unshift(()=>context.close());const settings=await context.newPage();await settings.goto('chrome://settings/appearance');await settings.evaluate(()=>chrome.settingsPrivate.setDefaultZoom(2));
 for(const theme of ['light','dark']){const p=await context.newPage();await p.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});await open(p,url);await p.waitForFunction(()=>devicePixelRatio===2);zoom.push({theme,dpr:await p.evaluate(()=>devicePixelRatio),...await layout(p)});await p.locator('#map-blocks button').first().focus();await p.waitForTimeout(300);const cdp=await context.newCDPSession(p);const capture=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:90,fromSurface:false});await writeFile(join(out,`200-${theme}.jpg`),Buffer.from(capture.data,'base64'));await p.close();}
 console.log('All ten viewport/theme combinations, actual 200% zoom, six real runs and failed source gate verified.');
}finally{
 const release=JSON.parse(await readFile(new URL('../../../dist/release.json',import.meta.url),'utf8'));await writeFile(join(out,'rendered.json'),JSON.stringify({commit:release.commit,matrix,zoom,runs},null,2)+'\n');
 for(const f of clean)await f();
}
