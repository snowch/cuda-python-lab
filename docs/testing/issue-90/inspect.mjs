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
const thread=(page,i)=>get(page,'precision-threads').locator(`[data-index="${i}"]`);
const reveal=page=>get(page,'precision-reveal').locator('summary');
const next=page=>page.getByRole('button',{name:'Next rounding step'});
const editor=page=>page.getByRole('textbox',{name:'Python program source'});
const {precision:lesson}=lessons;
const kernel=await readFile(new URL('../../../src/kernels/precision.py',import.meta.url),'utf8');
const program=(i,regroup=false)=>variant(standaloneProgram(kernel,lesson.cases[i]),regroup?['regroup']:[]);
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
    const root=document.documentElement,source=document.querySelector('#precision-code-panel'),line=document.querySelector('.precision-line');
    const active=[...source.querySelectorAll('.current-line')],visible=source.checkVisibility(),rect=source.getBoundingClientRect();
    const buttons=[...document.querySelectorAll('.precision-threads button,.precision-trace .worked-controls button')].filter(el=>el.checkVisibility());
    const lineRect=line.getBoundingClientRect(),container=line.parentElement.getBoundingClientRect();
    return {width:innerWidth,root:root.scrollWidth,sourceOverflow:visible?source.scrollWidth-source.clientWidth:0,
      cellOverflow:buttons.filter(el=>el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1).map(el=>el.textContent),
      minimumHeight:Math.min(...buttons.map(el=>el.getBoundingClientRect().height)),
      activeFits:!visible||active.every(el=>{const box=el.getBoundingClientRect();return box.top>=rect.top-1&&box.bottom<=rect.bottom+1;}),
      markersFit:!visible||[...line.querySelectorAll('b')].every(el=>{
        const box=el.getBoundingClientRect();return box.left>=container.left&&box.right<=container.right&&box.top>=lineRect.top&&box.bottom<=lineRect.bottom;
      })};
  });
  assert.equal(result.root,result.width);assert.deepEqual(result.cellOverflow,[]);
  assert.ok(result.sourceOverflow<=1);assert.equal(result.activeFits,true);assert.equal(result.markersFit,true);assert.ok(result.minimumHeight>=44);
  return result;
}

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
    await page.goto(url+'#lesson/precision');await editor(page).waitFor();
    assert.ok(await get(page,'run').isVisible());
    assert.equal(await get(page,'precision-exact').isVisible(),false);
    assert.match(await thread(page,0).innerText(),/16,777,216/);
    const fresh=await layout(page);
    if(capture)await shot(page,tag+'-fresh',get(page,'precision-title'),'start');
    await reveal(page).press('Enter');assert.ok(await reveal(page).evaluate(el=>el===document.activeElement));
    await settle(page);
    assert.match(await get(page,'precision-exact').innerText(),/16,777,217/);
    assert.match(await get(page,'precision-why').innerText(),/ties-to-even/);
    assert.equal(await get(page,'precision-exact-marker').evaluate(el=>el.style.left),'50%');
    assert.equal(await get(page,'precision-result-marker').evaluate(el=>el.style.left),'0%');
    const midpoint=await layout(page);
    if(capture)await shot(page,tag+'-midpoint',get(page,'precision-exact'));
    await next(page).evaluate(el=>el.focus());
    const scroll=await page.evaluate(()=>scrollY);
    await next(page).press('Enter');assert.equal(await page.evaluate(()=>scrollY),scroll);
    assert.ok(await next(page).evaluate(el=>el===document.activeElement));
    assert.match(await get(page,'precision-chosen').innerText(),/Rounded value: 0/);
    const second=await layout(page);
    if(capture)await shot(page,tag+'-second',get(page,'precision-exact'));
    await thread(page,0).evaluate(el=>el.scrollIntoView({block:'center'}));await settle(page);
    const at=await page.evaluate(()=>scrollY);
    await thread(page,0).tap();assert.equal(await page.evaluate(()=>scrollY),at);
    await thread(page,0).press('ArrowRight');
    assert.ok(await thread(page,1).evaluate(el=>el===document.activeElement));
    assert.match(await get(page,'precision-chosen').innerText(),/Rounded value: 1/);
    await edit(page,program(0,true));await thread(page,0).press('Enter');
    assert.match(await get(page,'precision-code').locator('.current-line').innerText(),/a\[i\] \+ c\[i\]/);
    assert.match(await get(page,'precision-chosen').innerText(),/Rounded value: 0/);
    const regroupFirst=await layout(page);
    if(capture)await shot(page,tag+'-regroup-first',get(page,'precision-exact'));
    await next(page).press('Enter');
    assert.match(await get(page,'precision-chosen').innerText(),/Rounded value: 1/);
    const regroupSecond=await layout(page);
    if(capture)await shot(page,tag+'-regroup-second',get(page,'precision-exact'));
    await get(page,'guided-task').selectOption('small');await reviewPreparation(page);await get(page,'prepare-task').click();
    await get(page,'precision-model').waitFor();await settle(page);
    assert.match(await get(page,'precision-exact').innerText(),/101/);
    const small=await layout(page);
    if(capture)await shot(page,tag+'-small',get(page,'precision-exact'));
    await page.addScriptTag({path:axe});
    const violations=await page.evaluate(async()=>{
      const result=await window.axe.run(document.querySelector('.precision-trace'),{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21aa']}});
      return result.violations.map(({id,nodes})=>({id,targets:nodes.map(node=>node.target)}));
    });
    assert.deepEqual(violations,[]);assert.deepEqual(errors,[]);
    matrix.push({width,height,theme,fresh,midpoint,second,regroupFirst,regroupSecond,small,violations,keyboard:true,touch:true,localFocus:true,localScroll:true,
      reducedMotion:await page.evaluate(()=>matchMedia('(prefers-reduced-motion: reduce)').matches)});
    await page.close();
  }

  const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  await page.goto(url+'#lesson/precision');await editor(page).waitFor();
  for(const [name,caseIndex,regroup,reference] of [['near',0,false,[0,1]],['near-regroup',0,true,[1,1]],['small',1,false,[1,1]],['small-regroup',1,true,[1,1]]]){
    if(name==='small'){
      await get(page,'guided-task').selectOption('small');await reviewPreparation(page);await get(page,'prepare-task').click();
      await get(page,'precision-model').waitFor();
    }
    if(regroup){
      await edit(page,program(caseIndex,true));
      assert.match(await get(page,'run-status').innerText(),/Previous run/);
      assert.equal(await get(page,'run-output').innerText(),runs.at(-1).stdout);
    }
    assert.equal(await get(page,'precision-observed').isVisible(),false);
    const source=program(caseIndex,regroup);
    await get(page,'editor-tools').evaluate(el=>el.open=true);assert.equal(await download(page,'download-source'),source);
    await get(page,'editor-tools').evaluate(el=>el.open=false);
    const notebook=JSON.parse(await download(page,'download-notebook')),prediction=await get(page,'prediction-prompt').innerText();
    assert.ok(notebook.cells[0].source.includes(prediction));
    assert.equal(notebook.cells.find(cell=>cell.metadata.cuda_lab?.task==='exported').source,
      `%%experiment precision ${lesson.cases[caseIndex].id} exported\n`+source);
    await get(page,'run').click();await get(page,'run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});
    const stdout=await get(page,'run-output').innerText(),ptx=await get(page,'ptx-output').textContent();
    assert.match(stdout,/^out = /);assert.deepEqual(JSON.parse(stdout.slice(6)),reference);
    const observation=await get(page,'precision-observed').innerText();assert.match(observation,/match the float32 reference/);
    assert.match(observation,name==='near-regroup'?/Matches starter arithmetic: No/:/Matches starter arithmetic: Yes/);
    assert.match(observation,name==='near'?/out\[0\]: absolute 1, relative 1/:/out\[0\]: absolute 0, relative 0/);
    const additions=ptx.match(/\badd\.rn\.f32\s+[^;]+;/g)??[];
    assert.equal(additions.length,2);
    runs.push({name,source,stdout,ptx,additions,reference,observation,prediction});
    for(const [width,height] of sizes.filter(([w])=>[390,820].includes(w)))for(const theme of themes){
      await page.setViewportSize({width,height});await page.emulateMedia({colorScheme:theme});
      await shot(page,`${width}-${theme}-${name}-console`,get(page,'console-title'),'start');
    }
  }
  await edit(page,program(1,true)+'# Custom edit\n');
  const custom=await get(page,'prediction-prompt').innerText();assert.match(custom,/edited program print/);
  assert.ok(JSON.parse(await download(page,'download-notebook')).cells[0].source.includes(custom));
  assert.equal(await get(page,'precision-observed').isVisible(),false);await page.close();

  const profile=await mkdtemp(join(tmpdir(),'precision90-zoom-'));clean.unshift(()=>rm(profile,{recursive:true,force:true}));
  const context=await chromium.launchPersistentContext(profile,{headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,viewport:null,args:['--window-size=1440,960']});
  clean.unshift(()=>context.close());
  const settings=await context.newPage();await settings.goto('chrome://settings/appearance');
  await settings.evaluate(()=>chrome.settingsPrivate.setDefaultZoom(2));
  for(const theme of themes){
    const page=await context.newPage();await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
    await page.goto(url+'#lesson/precision');await page.waitForFunction(()=>devicePixelRatio===2);
    await reveal(page).press('Enter');await settle(page);
    zoom.push({theme,dpr:await page.evaluate(()=>devicePixelRatio),...await layout(page)});
    await shot(page,'200-percent-'+theme,get(page,'precision-exact'));await page.close();
  }
  console.log('Precision passed ten viewport/theme combinations, 200% Chromium zoom and four genuine GPGPU-Sim runs.');
} finally {
  const release=JSON.parse(await readFile(new URL('../../../dist/release.json',import.meta.url),'utf8'));
  await writeFile(join(out,'rendered.json'),JSON.stringify({commit:release.commit,matrix,zoom,runs},null,2)+'\n');
  for(const close of clean)await close();
}
