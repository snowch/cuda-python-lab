import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile,mkdtemp,rm} from 'node:fs/promises';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {createHash} from 'node:crypto';
import {chromium} from 'playwright-core';
import {serveBuild,launchChromium} from '../../../tests/browser-support.mjs';
const [out,axe]=process.argv.slice(2),clean=[],matrix=[],zoom=[],runs=[],journeys=[];
const t={after:f=>clean.unshift(f),diagnostic:console.log};await mkdir(out,{recursive:true});
const url=await serveBuild(t),browser=await launchChromium(t);
const release=JSON.parse(await readFile(new URL('../../../dist/release.json',import.meta.url),'utf8'));
try{const previous=JSON.parse(await readFile(join(out,'visual.json'),'utf8'));if(previous.commit===release.commit){matrix.push(...previous.matrix);zoom.push(...previous.zoom);runs.push(...previous.runs);journeys.push(...previous.journeys);}}catch{}
const get=(p,id)=>p.locator('#'+id);const hash=s=>createHash('sha256').update(s).digest('hex');
async function shot(p,label,loc){await loc.evaluate(el=>el.scrollIntoView({block:'start'}));await p.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(r))));await p.screenshot({path:join(out,label+'.jpg'),type:'jpeg',quality:84});}
async function open(p){await p.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));await p.goto(url+'#lesson/vector-add');await get(p,'map-foundations').waitFor();}
async function src(p){await get(p,'editor-tools').evaluate(e=>e.open=true);const [d]=await Promise.all([p.waitForEvent('download'),get(p,'download-source').click()]);const text=await readFile(await d.path(),'utf8');await get(p,'editor-tools').evaluate(e=>e.open=false);return text;}
const saved=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('cuda-python-lab-v1'))?.results?.['vector-add']?.[0]);
async function run(p,label,source,expected,actual,grid,block){
 const prior=(await saved(p))?.runId;
 await get(p,'run').click();
 await p.waitForFunction(({source,prior})=>{const r=JSON.parse(localStorage.getItem('cuda-python-lab-v1'))?.results?.['vector-add']?.[0];return r?.source===source&&r.runId!==prior&&!r.error},{source,prior},{timeout:90000});
 const r=await saved(p);assert.equal(r.caseId,'three');assert.deepEqual(JSON.parse(r.output.slice(6)),actual);assert.deepEqual(r.launchReport.launches[0].grid,[grid,1,1]);assert.deepEqual(r.launchReport.launches[0].block,[block,1,1]);assert.equal(r.runId,r.launchReport.runId);
 assert.deepEqual(JSON.parse(await get(p,'debug-expected').innerText()),expected);assert.deepEqual(JSON.parse(await get(p,'debug-actual').innerText()),actual);
 const status=await get(p,'debug-status').innerText(),coverage=await get(p,'debug-coverage').innerText();
 const first=expected.findIndex((v,i)=>v!==actual[i]);assert.ok(status.includes(first<0?'All printed values match':('First disagreement: out['+first+']')));
 runs.push({label,sourceSha256:hash(source),status,coverage,result:r});return r;
}
async function choose(p,launch){await get(p,'map-small-launch').getByRole('button',{name:launch,exact:true}).tap();await get(p,'map-apply').click();await get(p,'map-preview').filter({hasText:'Controls match the open Python.'}).waitFor();}
async function edit(p,s){const editor=p.getByRole('textbox',{name:'Python program source'});await editor.press('Control+a');await p.keyboard.insertText(s);}
async function select(p,id,index,keyboard=false){const tile=get(p,id).locator('[data-index="'+index+'"]');await tile.scrollIntoViewIfNeeded();const before=await p.evaluate(()=>scrollY);if(keyboard)await tile.press('Enter');else await tile.tap();const after=await p.evaluate(()=>scrollY);assert.equal(await tile.getAttribute('aria-pressed'),'true');assert.equal(await tile.evaluate(el=>document.activeElement===el),true);assert.ok(Math.abs(after-before)<=2,JSON.stringify({before,after,id,index}));return {before,after,keyboard,focused:true};}
async function layout(p){const data=await p.evaluate(()=>{const ids=['map-body','map-code','map-small-tasks','map-inputs','debug-comparison','debug-values'];return {width:innerWidth,root:document.documentElement.scrollWidth,theme:document.documentElement.dataset.theme,panels:ids.map(id=>{const e=document.getElementById(id);return {id,width:e.clientWidth,scroll:e.scrollWidth};}),tiles:[...document.querySelectorAll('#map-blocks button,#map-array button')].map(e=>({width:e.getBoundingClientRect().width,height:e.getBoundingClientRect().height}))}});assert.equal(data.root,data.width);for(const d of data.panels)assert.ok(d.scroll<=d.width+1,JSON.stringify(d));assert.ok(data.tiles.every(t=>t.height>=44));return data;}
try{
 for(const width of [390,820])for(const theme of ['light','dark']){
  if(journeys.some(j=>j.width===width&&j.theme===theme))continue;
  const p=await browser.newPage({viewport:{width,height:width===390?844:1180},colorScheme:theme,hasTouch:true,reducedMotion:'reduce'});const prefix=width+'-'+theme;
  await p.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));await p.goto(url+'#course');await p.getByRole('link',{name:/One thread, one element/}).first().waitFor();await shot(p,prefix+'-outline',p.getByRole('link',{name:/One thread, one element/}).first());
  await p.goto(url+'#lesson/first-value');await get(p,'worked-python').waitFor();for(let i=0;i<10;i++)await get(p,'walkthrough').locator('[data-next]').press('Enter');await shot(p,prefix+'-lesson1',get(p,'worked-python'));
  await p.goto(url+'#lesson/grid-stride');await get(p,'stride-body').waitFor();await shot(p,prefix+'-next',get(p,'stride-body'));
  await open(p);const starter=await src(p);await shot(p,prefix+'-definitions',get(p,'debug-vocabulary-title'));await shot(p,prefix+'-method',get(p,'map-small-tasks'));
  // Continuous phone/tablet journey; no synthetic runner output.
  await get(p,'prediction').fill('Three correct sums; 1 × 2 misses index 2; 1 × 1 misses indices 1 and 2.');
  await run(p,prefix+'-starter',starter,[11,22,33],[11,22,33],2,2);
  await get(p,'observed-launch-panel').locator('summary').click();await shot(p,prefix+'-correct',get(p,'debug-comparison'));
  await choose(p,'1 × 4');const regroup=starter.replace('kernel[2, 2]','kernel[1, 4]');await run(p,prefix+'-regroup',regroup,[11,22,33],[11,22,33],1,4);
  const falseFocus=await select(p,'map-blocks',3);assert.match(await get(p,'map-guard').innerText(),/false/);assert.match(await get(p,'map-code').locator('.current-line').innerText(),/if i < n/);await shot(p,prefix+'-false-guard',get(p,'map-code'));
  await choose(p,'1 × 2');assert.match(await get(p,'debug-status').innerText(),/Previous output/);
  const faulty=starter.replace('kernel[2, 2]','kernel[1, 2]');await run(p,prefix+'-faulty',faulty,[11,22,33],[11,22,0],1,2);
  const noOwner=await select(p,'map-array',2,true);assert.match(await get(p,'map-guard').innerText(),/No thread evaluates/);assert.match(await get(p,'map-code').locator('.current-line').innerText(),/kernel\[1, 2\]/);
  await shot(p,prefix+'-no-owner',get(p,'map-code'));await shot(p,prefix+'-selected-output',get(p,'map-array'));await shot(p,prefix+'-faulty',get(p,'debug-comparison'));
  await choose(p,'2 × 2');await run(p,prefix+'-fixed',starter,[11,22,33],[11,22,33],2,2);await shot(p,prefix+'-fixed',get(p,'debug-comparison'));
  const unseen=starter.replace('kernel[2, 2]','kernel[1, 1]');await edit(p,unseen);await get(p,'prediction-prompt').filter({hasText:'1 block × 1 thread'}).waitFor();
  await run(p,prefix+'-unseen',unseen,[11,22,33],[11,0,0],1,1);await select(p,'map-array',1);await shot(p,prefix+'-unseen',get(p,'debug-comparison'));
  const [d]=await Promise.all([p.waitForEvent('download'),get(p,'download-notebook').click()]);const book=JSON.parse(await readFile(await d.path(),'utf8'));assert.equal(book.cells.find(c=>c.metadata.cuda_lab?.task==='exported').source,'%%experiment vector-add three exported\n'+unseen);assert.match(book.cells[0].source,/1 block × 1 thread/);await writeFile(join(out,prefix+'-unseen.ipynb'),JSON.stringify(book,null,2));
  await edit(p,starter);await run(p,prefix+'-unseen-fixed',starter,[11,22,33],[11,22,33],2,2);
  await choose(p,'1 × 2');await get(p,'map-diagnostic').locator('summary').click();await get(p,'map-pair').selectOption('cancel');await get(p,'map-apply').click();await get(p,'map-preview').filter({hasText:'Controls match the open Python.'}).waitFor();
  const zero=await src(p);await run(p,prefix+'-masked',zero,[11,22,0],[11,22,0],1,2);assert.match(await get(p,'debug-coverage').innerText(),/no launched owner/);await shot(p,prefix+'-masked',get(p,'debug-comparison'));
  await get(p,'map-initial').selectOption('-1');await get(p,'map-apply').click();await get(p,'map-preview').filter({hasText:'Controls match the open Python.'}).waitFor();const sentinel=await src(p);await run(p,prefix+'-marker',sentinel,[11,22,0],[11,22,-1],1,2);await shot(p,prefix+'-marker',get(p,'debug-comparison'));
  await choose(p,'2 × 2');await run(p,prefix+'-marker-fixed',await src(p),[11,22,0],[11,22,0],2,2);
  assert.match(await get(p,'prediction').inputValue(),/misses indices/);
  journeys.push({width,theme,falseFocus,noOwner,sourceGate:true,notebook:true,notes:true});
  // Matrix includes actual faulty and correct result, direct focus and no clipping.
  if(width===390&&theme==='light'){
   await get(p,'map-pair').selectOption('starter');await get(p,'map-initial').selectOption('0');await choose(p,'1 × 2');await run(p,'matrix-fault',faulty,[11,22,33],[11,22,0],1,2);
   await p.addScriptTag({path:axe});
   for(const w of [320,390,820,1440])for(const th of ['light','dark']){
    await p.setViewportSize({width:w,height:w===390?844:w===820?1180:960});await p.emulateMedia({colorScheme:th});await p.waitForFunction(th=>document.documentElement.dataset.theme===th,th);
    const focus=await select(p,'map-array',2);const data=await layout(p);const violations=await p.evaluate(async()=>{const r=await window.axe.run(document.querySelector('article'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}});return r.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}))});assert.deepEqual(violations,[]);
    await shot(p,'matrix-'+w+'-'+th+'-model',get(p,'map-code'));await shot(p,'matrix-'+w+'-'+th+'-result',get(p,'debug-comparison'));matrix.push({width:w,theme:th,focus,data,violations});
   }
  }
  await p.close();console.log(prefix+' journey complete');
 }
 const profile=await mkdtemp(join(tmpdir(),'debug-zoom-'));clean.unshift(()=>rm(profile,{recursive:true,force:true}));
 const ctx=await chromium.launchPersistentContext(profile,{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,viewport:{width:1440,height:960},args:['--disable-gpu']});clean.unshift(()=>ctx.close());const settings=await ctx.newPage();await settings.goto('chrome://settings/appearance');await settings.evaluate(()=>chrome.settingsPrivate.setDefaultZoom(2));const z=await ctx.newPage();await open(z);await z.waitForFunction(()=>devicePixelRatio===2);
 const starter=await src(z);await edit(z,starter.replace('kernel[2, 2]','kernel[1, 2]'));await get(z,'prediction-prompt').filter({hasText:'1 block × 2'}).waitFor();await run(z,'zoom-fault',await src(z),[11,22,33],[11,22,0],1,2);
 for(const th of ['light','dark']){await z.emulateMedia({colorScheme:th});await z.waitForFunction(th=>document.documentElement.dataset.theme===th,th);const data=await layout(z);await select(z,'map-array',2,true);await get(z,'debug-comparison').evaluate(e=>e.scrollIntoView({block:'start'}));const cdp=await ctx.newCDPSession(z);const screen=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:84,fromSurface:false});await writeFile(join(out,'zoom-200-'+th+'.jpg'),Buffer.from(screen.data,'base64'));zoom.push({theme:th,dpr:await z.evaluate(()=>devicePixelRatio),data});}
 console.log('All journeys, matrix and 200% native zoom complete.');
}finally{await writeFile(join(out,'visual.json'),JSON.stringify({commit:release.commit,release:release.id,matrix,zoom,runs,journeys},null,2)+'\n');for(const f of clean)await f();}
