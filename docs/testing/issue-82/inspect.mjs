import assert from 'node:assert/strict';
import {mkdir,mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {launchChromium,serveBuild} from '../../../tests/browser-support.mjs';
import {lessons} from '../../../src/course.mjs';
import {variant} from '../../../src/guided-experiments.mjs';
import {standaloneProgram} from '../../../src/host-program.mjs';

const [out,axe,baseline]=process.argv.slice(2);
const clean=[],matrix=[],zoom=[],runs=[];
const harness={after:fn=>clean.unshift(fn),diagnostic:console.log};
const route='#lesson/gather',sizes=[[320,740],[390,844],[820,1180],[1024,768],[1440,960]],themes=['light','dark'];
const settle=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
const get=(page,id)=>page.locator('#'+id);
const tile=(page,group,index)=>get(page,'gather-'+group).locator(`[data-index="${index}"]`);
const summary=page=>get(page,'gather-reveal').locator('summary');
const code=page=>get(page,'gather-code-panel');
const editor=page=>page.getByRole('textbox',{name:'Python program source'});
const {gather:lesson}=lessons;
const kernel=await readFile(new URL('../../../src/kernels/gather.py',import.meta.url),'utf8');
const program=(caseIndex,direct=false)=>variant(standaloneProgram(kernel,lesson.cases[caseIndex]),direct?['direct']:[]);

await mkdir(out,{recursive:true});
async function shot(page,tag,target,block='center'){
  await target.evaluate((el,block)=>el.scrollIntoView({block}),block);
  await settle(page);
  await page.screenshot({path:join(out,tag+'.jpg'),type:'jpeg',quality:82});
}
async function edit(page,text){
  await editor(page).press('Control+a');
  await page.keyboard.insertText(text);
}
async function download(page,id) {
  const [result]=await Promise.all([page.waitForEvent('download'),get(page,id).click()]);
  return readFile(await result.path(),'utf8');
}
async function checkGeometry(page){
  const result=await page.evaluate(()=>{
    const cells=[...document.querySelectorAll('.gather-grid button')].filter(el=>el.checkVisibility());
    const root=document.documentElement;
    const labelOverflow=cells.filter(el=>el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1)
      .map(el=>el.getAttribute('aria-label'));
    const source=document.querySelector('#gather-code-panel');
    return {viewport:innerWidth,root:root.scrollWidth,labelOverflow,narrowest:Math.min(...cells.map(el=>el.getBoundingClientRect().width)),
      shortest:Math.min(...cells.map(el=>el.getBoundingClientRect().height)),
      sourceOverflow:source?.checkVisibility()?source.scrollWidth-source.clientWidth:0};
  });
  assert.equal(result.root,result.viewport);
  assert.ok(result.sourceOverflow<=1);
  assert.deepEqual(result.labelOverflow,[]);
  if(result.narrowest!==Infinity)assert.ok(result.narrowest>=44&&result.shortest>=44);
  return result;
}

async function checkPathLayout(page){
  const heights=await page.evaluate(()=>{
    const path=document.querySelector('#gather-path');
    const measured=new Set([path.offsetHeight]);
    for(const button of document.querySelectorAll('#gather-lanes button,#gather-values button')){
      button.click();measured.add(path.offsetHeight);
    }
    document.querySelector('#gather-lanes [data-index="1"]').click();
    return [...measured];
  });
  assert.equal(heights.length,1);
  return heights[0];
}

try{
  const origin=await serveBuild(harness);
  const base=await serveBuild(harness,{directory:pathToFileURL(resolve(baseline)+'/')});
  const browser=await launchChromium(harness);
  for(const [width,height] of sizes)for(const theme of themes){
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,colorScheme:theme,reducedMotion:'reduce'});
    const tag=width+'-'+theme,captures=[390,820].includes(width);
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    if(captures){
      await page.goto(base+'#lesson/first-value');
      await get(page,'worked-stage').waitFor();
      await shot(page,tag+'-lesson1',page.locator('#walkthrough .worked-example'),'start');
    }
    await page.goto(origin+route);
    await editor(page).waitFor();
    assert.ok(await get(page,'run').isVisible());
    assert.equal(await get(page,'gather-outputs').isVisible(),false);
    assert.match(await get(page,'gather-inputs').innerText(),/\[0, 1, 2, 3, 4, 5, 6, 7\]/);
    assert.match(await get(page,'gather-question').innerText(),/which|what/i);
    const fresh=await checkGeometry(page);
    if(captures)await shot(page,tag+'-prediction',get(page,'gather-title'),'start');
    await summary(page).press('Enter');
    assert.equal(await summary(page).evaluate(el=>el===document.activeElement),true);
    assert.match(await get(page,'gather-sectors').innerText(),/Indices reads 1 \(0\).*Values reads 1 \(0\).*Output writes 1 \(0\)/);
    const consecutive=await checkGeometry(page);
    consecutive.pathHeight=await checkPathLayout(page);
    if(captures)await shot(page,tag+'-consecutive',code(page),'start');
    const index=tile(page,'indices',1);
    await index.evaluate(el=>el.scrollIntoView({block:'center'}));
    await settle(page);
    const y=await page.evaluate(()=>scrollY);
    await index.tap();
    assert.equal(await page.evaluate(()=>scrollY),y);
    assert.equal(await index.evaluate(el=>el===document.activeElement),true);
    assert.equal(await tile(page,'outputs',1).getAttribute('aria-pressed'),'true');
    await index.press('ArrowRight');
    assert.equal(await tile(page,'indices',2).evaluate(el=>el===document.activeElement),true);
    assert.equal(await tile(page,'outputs',2).getAttribute('aria-pressed'),'true');
    await get(page,'case').selectOption('1');
    await tile(page,'outputs',1).tap();
    assert.match(await get(page,'gather-path').innerText(),/indices\[1\] at byte 4 and gets 8.*values\[8\] at byte 32.*writes 108/);
    assert.match(await get(page,'gather-sectors').innerText(),/Indices reads 1 \(0\).*Values reads 8 \(0, 1, 2, 3, 4, 5, 6, 7\)/);
    const spaced=await checkGeometry(page);
    spaced.pathHeight=await checkPathLayout(page);
    if(captures){
      await shot(page,tag+'-spaced',get(page,'gather-sectors'));
      await shot(page,tag+'-dependency',tile(page,'values',8));
    }
    await tile(page,'values',8).press('Enter');
    assert.match(await get(page,'gather-path').innerText(),/Readers: lane 1.*Output positions: 1/);
    assert.equal(await tile(page,'indices',1).getAttribute('aria-pressed'),'true');
    assert.deepEqual(await page.locator('#gather-values button[tabindex="0"]').count(),1);
    await tile(page,'values',8).press('End');
    assert.equal(await tile(page,'values',63).evaluate(el=>el===document.activeElement),true);
    assert.match(await get(page,'gather-path').innerText(),/byte 252.*No active lanes/);
    await get(page,'gather-repeat').locator('summary').press('Enter');
    await tile(page,'repeat-values',9).tap();
    assert.match(await get(page,'gather-repeat-path').innerText(),/Lanes 1, 3, 5, 7.*byte 36.*outputs at positions 1, 3, 5, 7/);
    assert.match(await get(page,'gather-identity').innerText(),/Spaced positions.*Gather starter/);
    if(captures)await shot(page,tag+'-repeat',get(page,'gather-repeat'));
    await edit(page,program(1,true));
    assert.match(await get(page,'gather-code').locator('.current-line').innerText(),/values\[i\]/);
    assert.match(await get(page,'gather-sectors').innerText(),/Indices reads 0.*Values reads 1 \(0\)/);
    assert.ok(await get(page,'gather-no-index').isVisible());
    const direct=await checkGeometry(page);
    direct.pathHeight=await checkPathLayout(page);
    if(captures){
      await shot(page,tag+'-direct',get(page,'gather-no-index'));
      await shot(page,tag+'-direct-prompt',get(page,'prediction-prompt'));
    }
    await page.addScriptTag({path:axe});
    const violations=await page.evaluate(async()=>{
      const {violations}=await window.axe.run(document.querySelector('.gather-trace'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}});
      return violations.map(({id,nodes})=>({id,targets:nodes.map(node=>node.target)}));
    });
    assert.deepEqual(violations,[]);
    assert.deepEqual(errors,[]);
    matrix.push({width,height,theme,fresh,consecutive,spaced,direct,violations,
      keyboard:true,touch:true,localFocus:true,localScroll:true,reducedMotion:await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)});
    await page.close();
  }

  const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  await page.goto(origin+route);await editor(page).waitFor();
  const controls=[['consecutive',0,false],['spaced',1,false],['direct',1,true]];
  for(const [name,caseIndex,direct] of controls){
    if(name==='spaced')await get(page,'case').selectOption('1');
    const source=program(caseIndex,direct);
    if(direct){
      await edit(page,source);
      assert.match(await get(page,'run-status').innerText(),/Previous run/);
      assert.equal(await get(page,'run-output').innerText(),runs.at(-1).stdout);
    }
    assert.equal(await get(page,'gather-observed').isVisible(),false);
    await get(page,'editor-tools').evaluate(el=>el.open=true);
    assert.equal(await download(page,'download-source'),source);
    await get(page,'editor-tools').evaluate(el=>el.open=false);
    const notebook=JSON.parse(await download(page,'download-notebook'));
    const prediction=await get(page,'prediction-prompt').innerText();
    assert.ok(notebook.cells[0].source.includes(prediction));
    const exported=notebook.cells.find(cell=>cell.metadata.cuda_lab?.task==='exported').source;
    assert.equal(exported,`%%experiment gather ${lesson.cases[caseIndex].id} exported\n`+source);
    await get(page,'run').click();
    await get(page,'run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});
    const stdout=await get(page,'run-output').innerText(),ptx=await get(page,'ptx-output').textContent();
    const reference=Array.from({length:8},(_,i)=>100+i*(name==='spaced'?8:1));
    assert.match(stdout,/^out = \[/);
    assert.deepEqual(JSON.parse(stdout.slice(6)),reference);
    const loads=ptx.match(/^\s+ld\.(?:global\.)?[bsu]32\s/gm)??[];
    assert.equal(loads.length,direct?1:2);
    assert.match(ptx,/^\s+st\.(?:global\.)?b32\s/m);
    const observation=await get(page,'gather-observed').innerText();
    assert.match(observation,new RegExp('out\\[1\\] = '+reference[1]));
    runs.push({name,source,stdout,ptx,loads:loads.length,reference,observation,prediction});
    for(const [width,height] of sizes.filter(([w])=>[390,820].includes(w)))for(const theme of themes){
      await page.setViewportSize({width,height});await page.emulateMedia({colorScheme:theme});
      await shot(page,`${width}-${theme}-${name}-console`,get(page,'console-title'),'start');
    }
  }
  await edit(page,program(1,true)+'# Custom edit\n');
  const custom=await get(page,'prediction-prompt').innerText();
  assert.match(custom,/edited program print/);
  assert.ok(JSON.parse(await download(page,'download-notebook')).cells[0].source.includes(custom));
  assert.equal(await get(page,'gather-observed').isVisible(),false);
  await page.close();

  const profile=await mkdtemp(join(tmpdir(),'cuda82-zoom-'));
  clean.unshift(()=>rm(profile,{recursive:true,force:true}));
  const context=await chromium.launchPersistentContext(profile,{headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,viewport:null,args:['--window-size=1440,960']});
  clean.unshift(()=>context.close());
  const settings=await context.newPage();
  await settings.goto('chrome://settings/appearance');
  await settings.evaluate(()=>chrome.settingsPrivate.setDefaultZoom(2));
  for(const theme of themes){
    const page=await context.newPage();
    await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
    await page.goto(origin+route);await page.waitForFunction(()=>devicePixelRatio===2);
    await editor(page).waitFor();
    await get(page,'case').selectOption('1');
    await summary(page).press('Enter');
    await tile(page,'indices',1).press('Enter');
    assert.match(await get(page,'gather-path').innerText(),/writes 108/);
    zoom.push({theme,dpr:await page.evaluate(()=>devicePixelRatio),...await checkGeometry(page)});
    await shot(page,'200-percent-'+theme,tile(page,'values',8));
    await page.close();
  }
  console.log('Gather passed ten viewport/theme combinations, 200% Chromium zoom, and three independent GPGPU-Sim output/PTX checks.');
}finally{
  const {commit}=JSON.parse(await readFile(new URL('../../../dist/release.json',import.meta.url)));
  await writeFile(join(out,'rendered.json'),JSON.stringify({commit,matrix,zoom,runs},null,2)+'\n');
  for(const done of clean)await done();
}
