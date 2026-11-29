import assert from 'node:assert/strict';
import {mkdir,mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {launchChromium,serveBuild,reviewPreparation} from '../../../tests/browser-support.mjs';
import {lessons} from '../../../src/course.mjs';
import {variant} from '../../../src/guided-experiments.mjs';
import {standaloneProgram} from '../../../src/host-program.mjs';

const [out,axe,baseline]=process.argv.slice(2);
const clean=[],matrix=[],zoom=[],runs=[];
const t={after:fn=>clean.unshift(fn),diagnostic:console.log};
const sizes=[[320,740],[390,844],[820,1180],[1024,768],[1440,960]],themes=['light','dark'];
const get=(page,id)=>page.locator('#'+id);
const tile=(page,row,i)=>get(page,'stencil-'+row).locator(`[data-index="${i}"]`);
const reveal=page=>get(page,'stencil-reveal').locator('summary');
const next=page=>page.getByRole('button',{name:'Next stencil step'});
const previous=page=>page.getByRole('button',{name:'Previous stencil step'});
const editor=page=>page.getByRole('textbox',{name:'Python program source'});
const {stencil:lesson}=lessons;
const kernel=await readFile(new URL('../../../src/kernels/stencil.py',import.meta.url),'utf8');
const program=(i,omitted=false)=>variant(standaloneProgram(kernel,lesson.cases[i]),omitted?['halo']:[]);
const settle=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));

await mkdir(out,{recursive:true});
async function shot(page,tag,target,block='center'){
  await target.evaluate((el,block)=>el.scrollIntoView({block}),block);await settle(page);
  await page.screenshot({path:join(out,tag+'.jpg'),type:'jpeg',quality:82});
}
async function edit(page,source){await editor(page).press('Control+a');await page.keyboard.insertText(source);}
async function download(page,id){
  const [file]=await Promise.all([page.waitForEvent('download'),get(page,id).click()]);
  return readFile(await file.path(),'utf8');
}
async function layout(page){
  const result=await page.evaluate(()=>{
    const cells=[...document.querySelectorAll('.stencil-grid button')].filter(el=>el.checkVisibility());
    const root=document.documentElement,source=document.querySelector('#stencil-code-panel');
    const rect=source.getBoundingClientRect(),active=[...source.querySelectorAll('.current-line')];
    const visible=source.checkVisibility();
    return {width:innerWidth,root:root.scrollWidth,
      cellOverflow:cells.filter(el=>el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1).map(el=>el.getAttribute('aria-label')),
      minimumWidth:cells.length?Math.min(...cells.map(el=>el.getBoundingClientRect().width)):null,
      minimumHeight:cells.length?Math.min(...cells.map(el=>el.getBoundingClientRect().height)):null,
      sourceOverflow:visible?source.scrollWidth-source.clientWidth:0,
      activeFits:!visible||active.every(el=>{const box=el.getBoundingClientRect();return box.top>=rect.top-1&&box.bottom<=rect.bottom+1;})};
  });
  assert.equal(result.root,result.width);
  assert.deepEqual(result.cellOverflow,[]);
  assert.ok(result.sourceOverflow<=1);
  assert.equal(result.activeFits,true);
  if(result.minimumWidth!==null)assert.ok(result.minimumWidth>=44&&result.minimumHeight>=44);
  return result;
}
const step=page=>next(page).press('Enter');
const path=page=>get(page,'stencil-path').innerText();

try{
  const url=await serveBuild(t),base=await serveBuild(t,{directory:pathToFileURL(resolve(baseline)+'/')});
  const browser=await launchChromium(t);
  for(const [width,height] of sizes)for(const theme of themes){
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,colorScheme:theme,reducedMotion:'reduce'});
    const tag=width+'-'+theme,capture=[390,820].includes(width),errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    if(capture){
      await page.goto(base+'#lesson/first-value');await get(page,'worked-stage').waitFor();
      await shot(page,tag+'-lesson1',page.locator('#walkthrough .worked-example'),'start');
    }
    await page.goto(url+'#lesson/stencil');await editor(page).waitFor();
    assert.ok(await get(page,'run').isVisible());
    assert.match(await get(page,'stencil-inputs').innerText(),/16 global inputs.*1 to 16/);
    assert.match(await get(page,'stencil-question').innerText(),/print at out\[8\]/);
    assert.equal(await get(page,'stencil-outputs').isVisible(),false);
    const fresh=await layout(page);
    if(capture)await shot(page,tag+'-fresh',get(page,'stencil-title'),'start');
    await reveal(page).press('Enter');assert.ok(await reveal(page).evaluate(el=>el===document.activeElement));
    await settle(page);
    assert.match(await path(page),/values\[7\] = 8.*values\[8\] = 9.*values\[9\] = 10.*sum is 27/);
    assert.match(await get(page,'stencil-counts').innerText(),/46 global input reads/);
    assert.equal(await next(page).isVisible(),false);
    const direct=await layout(page);
    if(capture)await shot(page,tag+'-direct',get(page,'stencil-path'));
    await get(page,'case').selectOption('1');await settle(page);
    assert.equal(await get(page,'stencil-count').innerText(),'1 / 4');
    assert.equal(await tile(page,'slots',0).getAttribute('data-state'),'unset');
    const stages=[await layout(page)];
    if(capture){await shot(page,tag+'-centers',get(page,'stencil-stage'));}
    const before=await next(page).evaluate(el=>{el.focus();return scrollY;});
    await step(page);
    assert.equal(await next(page).evaluate(el=>el===document.activeElement&&scrollY),before);
    assert.equal(await get(page,'stencil-count').innerText(),'2 / 4');
    const seam=tile(page,'slots',0);await seam.evaluate(el=>el.scrollIntoView({block:'center'}));await settle(page);
    const at=await page.evaluate(()=>scrollY);
    await seam.tap();assert.equal(await page.evaluate(()=>scrollY),at);
    assert.ok(await seam.evaluate(el=>el===document.activeElement));
    assert.match(await path(page),/Lane 0 writes tile\[0\] with 8.*values\[7\] = 8.*out\[8\]/);
    stages.push(await layout(page));
    if(capture)await shot(page,tag+'-seam',get(page,'stencil-path'));
    await seam.press('ArrowRight');
    assert.ok(await tile(page,'slots',1).evaluate(el=>el===document.activeElement));
    await step(page);await settle(page);stages.push(await layout(page));
    assert.equal(await get(page,'stencil-stage').innerText(),'Wait at the barrier');
    assert.equal(await get(page,'stencil-lanes').getByRole('button',{name:/participates in the barrier/}).count(),8);
    if(capture)await shot(page,tag+'-barrier',get(page,'stencil-stage'));
    await step(page);await settle(page);stages.push(await layout(page));
    assert.equal(await tile(page,'outputs',0).getAttribute('aria-label'),'out[8], 27');
    await previous(page).press('Enter');assert.equal(await get(page,'stencil-count').innerText(),'3 / 4');
    await tile(page,'blocks',0).press('Enter');await tile(page,'slots',9).press('Enter');
    assert.match(await path(page),/Lane 7 writes tile\[9\] with 9.*values\[8\] = 9.*out\[7\]/);
    await edit(page,program(1,true));await tile(page,'blocks',1).press('Enter');await step(page);
    assert.equal(await tile(page,'slots',0).getAttribute('data-state'),'zero');
    await tile(page,'slots',0).press('Enter');assert.match(await path(page),/writes tile\[0\] with 0.*edit supplies zero/);
    const omitted=await layout(page);
    if(capture)await shot(page,tag+'-omitted',get(page,'stencil-path'));
    await get(page,'guided-task').selectOption('tail');await reviewPreparation(page);await get(page,'prepare-task').click();
    await get(page,'stencil-model').waitFor();await settle(page);
    assert.match(await get(page,'stencil-question').innerText(),/out\[12\]/);
    await step(page);await step(page);await step(page);
    await tile(page,'lanes',5).press('Enter');
    assert.match(await path(page),/Lane 5 has i = 13.*stages zero in tile\[6\] and reaches the barrier.*skips the output write/);
    assert.equal(await tile(page,'outputs',4).getAttribute('aria-label'),'out[12], 25');
    assert.match(await get(page,'stencil-counts').innerText(),/15 global input reads.*37 global input reads/);
    const tail=await layout(page);
    if(capture)await shot(page,tag+'-partial',get(page,'stencil-path'));
    await page.addScriptTag({path:axe});
    const violations=await page.evaluate(async()=>{
      const result=await window.axe.run(document.querySelector('.stencil-trace'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}});
      return result.violations.map(({id,nodes})=>({id,targets:nodes.map(node=>node.target)}));
    });
    assert.deepEqual(violations,[]);assert.deepEqual(errors,[]);
    matrix.push({width,height,theme,fresh,direct,stages,omitted,tail,violations,
      keyboard:true,touch:true,localFocus:true,localScroll:true,reducedMotion:await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)});
    await page.close();
  }

  const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  await page.goto(url+'#lesson/stencil');await editor(page).waitFor();
  for(const [name,caseIndex,omitted] of [['direct',0,false],['shared',1,false],['omitted',1,true],['partial',2,false]]){
    if(name==='shared')await get(page,'case').selectOption('1');
    if(name==='partial'){
      await get(page,'guided-task').selectOption('tail');await reviewPreparation(page);await get(page,'prepare-task').click();
      await get(page,'stencil-model').waitFor();
    }
    if(omitted){
      await edit(page,program(caseIndex,true));
      assert.match(await get(page,'run-status').innerText(),/Previous run/);
      assert.equal(await get(page,'run-output').innerText(),runs.at(-1).stdout);
    }
    assert.equal(await get(page,'stencil-observed').isVisible(),false);
    const source=program(caseIndex,omitted);
    await get(page,'editor-tools').evaluate(el=>el.open=true);
    assert.equal(await download(page,'download-source'),source);
    await get(page,'editor-tools').evaluate(el=>el.open=false);
    const notebook=JSON.parse(await download(page,'download-notebook'));
    const prediction=await get(page,'prediction-prompt').innerText();
    assert.ok(notebook.cells[0].source.includes(prediction));
    assert.equal(notebook.cells.find(cell=>cell.metadata.cuda_lab?.task==='exported').source,
      `%%experiment stencil ${lesson.cases[caseIndex].id} exported\n`+source);
    await get(page,'run').click();await get(page,'run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});
    const stdout=await get(page,'run-output').innerText(),ptx=await get(page,'ptx-output').textContent();
    const values=Array.from({length:caseIndex===2?13:16},(_,i)=>i+1);
    const reference=values.map((v,i)=>(omitted&&i===8?0:values[i-1]??0)+v+(values[i+1]??0));
    assert.match(stdout,/^out = /);assert.deepEqual(JSON.parse(stdout.slice(6)),reference);
    const afterBarrier=ptx.slice(ptx.indexOf('bar.sync'));
    const instructions={
      barriers:(ptx.match(/\bbar\.sync\b/g)??[]).length,
      sharedAddressConversions:(ptx.match(/\bcvta\.shared\.u64\b/g)??[]).length,
      wordLoadsAfterBarrier:(afterBarrier.match(/^\s+ld\.b32\s/gm)??[]).length,
      sharedDeclarations:(ptx.match(/\.shared\s+\.align/g)??[]).length,
    };
    assert.ok(ptx.includes('.entry'));
    assert.deepEqual(instructions,{barriers:1,sharedAddressConversions:4,wordLoadsAfterBarrier:3,sharedDeclarations:1});
    const observation=await get(page,'stencil-observed').innerText();assert.match(observation,/match the CPU reference/);
    if(omitted)assert.match(observation,/out\[8\] = 19.*Only out\[8\] changes/);
    runs.push({name,source,stdout,ptx,instructions,reference,observation,prediction});
    for(const [width,height] of sizes.filter(([w])=>[390,820].includes(w)))for(const theme of themes){
      await page.setViewportSize({width,height});await page.emulateMedia({colorScheme:theme});
      await shot(page,`${width}-${theme}-${name}-console`,get(page,'console-title'),'start');
    }
  }
  await edit(page,program(2)+'# Custom edit\n');
  const custom=await get(page,'prediction-prompt').innerText();
  assert.match(custom,/edited program print/);
  assert.ok(JSON.parse(await download(page,'download-notebook')).cells[0].source.includes(custom));
  assert.equal(await get(page,'stencil-observed').isVisible(),false);
  await page.close();

  const profile=await mkdtemp(join(tmpdir(),'stencil84-zoom-'));clean.unshift(()=>rm(profile,{recursive:true,force:true}));
  const context=await chromium.launchPersistentContext(profile,{headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,viewport:null,args:['--window-size=1440,960']});
  clean.unshift(()=>context.close());
  const settings=await context.newPage();await settings.goto('chrome://settings/appearance');
  await settings.evaluate(()=>chrome.settingsPrivate.setDefaultZoom(2));
  for(const theme of themes){
    const page=await context.newPage();await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
    await page.goto(url+'#lesson/stencil');await page.waitForFunction(()=>devicePixelRatio===2);
    await get(page,'case').selectOption('1');await reveal(page).press('Enter');await step(page);await settle(page);
    zoom.push({theme,dpr:await page.evaluate(()=>devicePixelRatio),...await layout(page)});
    await shot(page,'200-percent-'+theme,get(page,'stencil-stage'));await page.close();
  }
  console.log('Stencil passed ten viewport/theme combinations, 200% Chromium zoom and four genuine GPGPU-Sim runs.');
}finally{
  const release=JSON.parse(await readFile(new URL('../../../dist/release.json',import.meta.url),'utf8'));
  await writeFile(join(out,'rendered.json'),JSON.stringify({commit:release.commit,matrix,zoom,runs},null,2)+'\n');
  for(const close of clean)await close();
}
