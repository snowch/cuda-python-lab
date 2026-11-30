import assert from 'node:assert/strict';
import {mkdir,writeFile,mkdtemp,rm,readFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {serveBuild} from '../../../../tests/browser-support.mjs';
const [out,axe]=process.argv.slice(2);await mkdir(out,{recursive:true});
const cleanup=[],t={after:f=>cleanup.unshift(f)},url=await serveBuild(t);
const browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH});cleanup.unshift(()=>browser.close());
const matrix=[],zoom=[],notebooks=[];
const get=(p,id)=>p.locator('#'+id);
const open=async p=>{await p.goto(url+'#lesson/sync-debug');await get(p,'sync-debug-model').waitFor();};
const shot=async(p,id,name)=>{await get(p,id).evaluate(e=>e.scrollIntoView({block:'start'}));await p.screenshot({path:join(out,name+'.jpg'),type:'jpeg',quality:85});};
async function layout(p){
 const result=await p.evaluate(()=>{
  const panel=document.querySelector('#sync-debug-model'),contrasts=document.querySelector('#sync-debug-contrasts'),code=document.querySelector('#sync-debug-code-panel');
  return {width:innerWidth,dpr:devicePixelRatio,root:document.documentElement.scrollWidth,panel:panel.clientWidth,panelContent:panel.scrollWidth,contrasts:contrasts.clientWidth,contrastContent:contrasts.scrollWidth,code:code.clientWidth,codeContent:code.scrollWidth};
 });
 assert.ok(result.root<=result.width+1&&result.panelContent<=result.panel+1&&result.contrastContent<=result.contrasts+1&&result.codeContent<=result.code+1,JSON.stringify(result));return result;
}
async function semantic(p){
 const early=await get(p,'sync-debug-counterexample').innerText(),missing=await get(p,'sync-debug-missing-only').innerText(),live=await get(p,'sync-debug-live-only').innerText();
 assert.match(early,/exit before writing slot\[3\].*Lane 2.*missing value/);
 assert.match(early,/non-exited threads to reach the same call or exit/);
 assert.match(early,/Exit alone does not establish an invalid barrier/);
 assert.match(early,/do not predict whether this unexecuted barrier completes/);
 assert.match(missing,/all four lanes would arrive.*A barrier cannot initialize missing data/);
 assert.match(live,/all four lanes write their slots.*only lanes with i < n.*remains live and does other work/);
 assert.match(live,/separate synchronization hazard.*No barrier outcome or faulty output is predicted/);
 assert.equal(await p.getByText('In this program, all four lanes reach the block barrier before dependent shared reads.').count(),1);
 return {early,missing,live};
}
async function select(p,caseId){await get(p,'case').selectOption(caseId==='full'?'1':'0');await get(p,'sync-debug-identity').filter({hasText:caseId==='full'?'8 outputs':'7 outputs'}).waitFor();}
async function download(p,id){const [d]=await Promise.all([p.waitForEvent('download'),get(p,id).click()]);return readFile(await d.path(),'utf8');}
async function saveNotebook(p,caseId,source,label){
 const raw=await download(p,'download-notebook'),book=JSON.parse(raw);
 assert.equal(book.cells.find(c=>c.metadata.cuda_lab?.task==='exported').source,`%%experiment sync-debug ${caseId} exported\n`+source);
 assert.match(book.cells[0].source,/non-exited threads to reach the same call or exit/);
 assert.match(book.cells[0].source,/exit alone is not proof of an invalid barrier/);
 assert.match(book.cells[0].source,/all four write their slots.*lane 3 remains live and does other work/);
 assert.match(book.cells[0].source,/do not execute them or predict a barrier outcome or defined faulty result/);
 const setup=book.cells.find(c=>c.source.includes('LAB = json.loads(')).source;
 const catalog=JSON.parse(JSON.parse(setup.match(/LAB = json.loads\((.*)\)/)[1]));
 assert.deepEqual(catalog.tasks.sentinel.objective.values,[1,2,3,0,5,6,-9]);
 await writeFile(join(out,label+'.ipynb'),raw);
 notebooks.push({label,caseId,source,firstCell:book.cells[0].source});
}
async function source(p){await get(p,'editor-tools').evaluate(el=>el.open=true);const text=await download(p,'download-source');await get(p,'editor-tools').evaluate(el=>el.open=false);return text;}
try {
 for(const width of [320,390,820,1024,1440])for(const theme of ['light','dark']){
  const p=await browser.newPage({viewport:{width,height:width===390?844:width===820?1180:900},colorScheme:theme,hasTouch:true,reducedMotion:'reduce'});
  const errors=[];p.on('pageerror',e=>errors.push(e.message));await open(p);
  await select(p,'full');assert.match(await get(p,'sync-debug-counterexample').innerText(),/full case cannot expose/);assert.equal(await get(p,'sync-debug-contrasts').isVisible(),false);
  if([390,820].includes(width))await shot(p,'sync-debug-counterexample',`full-${width}-${theme}`);
  if(width===390&&theme==='light')await saveNotebook(p,'full',await source(p),'full-starter');
  await select(p,'partial');const semantics=await semantic(p);const dims=await layout(p);
  // Verify the existing valid stepper and direct selection still lead to out[6].
  const lane=get(p,'sync-debug-blocks').locator('[data-index="6"]');await lane.tap();
  const next=p.getByRole('button',{name:'Next shared-memory step'});await next.press('Enter');await next.press('Enter');assert.match(await get(p,'sync-debug-what').innerText(),/out\[6\] = -1/);
  if([390,820].includes(width)){
    await shot(p,'sync-debug-counterexample',`exit-${width}-${theme}`);
    await shot(p,'sync-debug-missing-only',`missing-write-${width}-${theme}`);
    await shot(p,'sync-debug-live-only',`live-bypass-${width}-${theme}`);
  }
  await p.addScriptTag({path:axe});const violations=await p.evaluate(async()=>{const r=await window.axe.run(document.querySelector('.sync-debug-trace'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}});return r.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}))});assert.deepEqual(violations,[]);assert.deepEqual(errors,[]);
  if(width===390&&theme==='light'){
    const edited=(await source(p)).replace('else -1','else -9'),editor=p.getByRole('textbox',{name:'Python program source'});await editor.press('Control+a');await p.keyboard.insertText(edited);await get(p,'sync-debug-identity').filter({hasText:'Fallback changed'}).waitFor();
    assert.match((await semantic(p)).live,/slot\[3\] = -9/);await saveNotebook(p,'partial',edited,'partial-edited');
    await shot(p,'sync-debug-live-only','edited-live-bypass-390-light');
  }
  matrix.push({width,theme,dims,semantics,violations,errors});await p.close();console.log(width,theme,'verified');
 }
 const profile=await mkdtemp(join(tmpdir(),'sync-review-zoom-'));cleanup.unshift(()=>rm(profile,{recursive:true,force:true}));const ctx=await chromium.launchPersistentContext(profile,{executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,viewport:{width:1440,height:960},args:['--disable-gpu']});cleanup.unshift(()=>ctx.close());const settings=await ctx.newPage();await settings.goto('chrome://settings/appearance');await settings.evaluate(()=>chrome.settingsPrivate.setDefaultZoom(2));
 for(const theme of ['light','dark']){const p=await ctx.newPage();await p.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});await open(p);await p.waitForFunction(()=>devicePixelRatio===2);await select(p,'partial');const dims=await layout(p);const semantics=await semantic(p);const cdp=await ctx.newCDPSession(p);
  for(const [name,id] of [['exit','sync-debug-counterexample'],['live','sync-debug-live-only']]){
   await get(p,id).evaluate(e=>e.scrollIntoView({block:'start'}));await p.waitForTimeout(100);const image=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:88,fromSurface:false});await writeFile(join(out,`200-${name}-${theme}.jpg`),Buffer.from(image.data,'base64'));
  }zoom.push({theme,dims,semantics});await p.close();
 }
}finally{const release=JSON.parse(await readFile('dist/release.json'));await writeFile(join(out,'visual.json'),JSON.stringify({commit:release.commit,matrix,zoom,notebooks},null,2)+'\n');for(const f of cleanup)await f();}
