import assert from 'node:assert/strict';
import {mkdir,mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {launchChromium,serveBuild,reviewPreparation} from '../../../tests/browser-support.mjs';
const [out,axe,baseline]=process.argv.slice(2),clean=[],checks=[],runs=[],zoom=[],t={after:f=>clean.unshift(f),diagnostic:console.log};
await mkdir(out,{recursive:true});
try{
 const url=await serveBuild(t),old=await serveBuild(t,{directory:pathToFileURL(resolve(baseline)+'/')}),browser=await launchChromium(t);
 for(const [width,height]of[[320,740],[390,844],[820,1180],[1024,768],[1440,960]])for(const theme of ['light','dark']){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,reducedMotion:'reduce',colorScheme:theme});
  await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  const id=n=>page.locator('#'+n),tile=i=>id('divergence-warps').locator('button[data-index="'+i+'"]'),view=loc=>loc.evaluate(el=>el.scrollIntoView({block:'start'}));
  const snap=(state,fullPage=false)=>page.screenshot({path:join(out,`${width}-${theme}-${state}.jpg`),type:'jpeg',quality:78,fullPage});
  await page.goto(old+'#lesson/divergence');await id('case').waitFor();await snap('before-page',true);await view(id('guided-title'));await snap('before-experiment');
  await page.goto(url+'#lesson/coalescing');await id('sector-code').waitFor();if(width===820)await snap('preceding-page',true);
  await page.goto(url+'#lesson/reduction');await id('case').waitFor();if(width===820)await snap('following-page',true);
  if([390,820].includes(width)){await page.goto(url+'#lesson/first-value');await id('worked-python').waitFor();await page.locator('#walkthrough [data-next]').press('Enter');await snap('lesson1-page',true);await view(page.locator('.worked-toolbar'));await snap('lesson1-interaction');}
  await page.goto(url+'#lesson/divergence');await id('divergence-model').waitFor();assert.equal(await page.locator('.divergence-map select').count(),1);
  const reveal=id('divergence-check').locator('summary'),total=id('divergence-total');
  const hiddenAnswer=async()=>{
    assert.match(await id('divergence-predict').innerText(),/Which warps contain both paths/);
    assert.equal(await total.isVisible(),false);
    assert.equal(await page.getByRole('heading',{name:/warp 0 · (mixed|uniform)/}).count(),0);
    assert.equal(await id('divergence-warps').getByRole('button').count(),64);
  };
  const predictionFlow=[390,820].includes(width);
  await hiddenAnswer();
  await snap('after-page',true);
  if(predictionFlow){await view(id('divergence-choice'));await snap('alternating-predict');}
  for(const i of [7,22,31,32,63]){await tile(i).scrollIntoViewIfNeeded();const before=await page.evaluate(()=>scrollY),r=await tile(i).boundingBox();assert.ok(r.height>=44);await page.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);assert.equal(await page.evaluate(()=>scrollY),before);const after=await tile(i).boundingBox();assert.equal(after.y,r.y,'lane tile stays in place');assert.equal(await tile(i).getAttribute('aria-pressed'),'true');assert.equal(await id('divergence-warps').locator('[data-related="true"]').count(),16);}
  await tile(63).press('ArrowLeft');assert.equal(await tile(62).evaluate(e=>e===document.activeElement),true);await reveal.press('Enter');assert.ok(await total.isVisible());assert.match(await total.innerText(),/2 of 2/);
  assert.match(await id('divergence-counts').innerText(),/10101010 10101010 10101010 10101010/);
  await view(id('divergence-predict'));await snap('alternating-masks');await view(id('divergence-code'));await snap('alternating-code');
  assert.ok(await id('run').evaluate(el=>el.closest('.workbench-controls').previousElementSibling.matches('.prediction')));
  const prompt=await id('prediction-prompt').innerText();
  assert.match(prompt,/first two values.*count edit.*negative outputs/);
  assert.doesNotMatch(prompt,/mixed|mask/);
  if(predictionFlow){await view(id('prediction-label'));await snap('output-predict');}
  const save=()=>id('work-status').filter({hasText:'Learner work saved'}).waitFor();
  async function run(caseId,counted){
   const expected=Array.from({length:64},(_,i)=>caseId==='alternating'?(i%2?i+1:-i-1):i<32?-(2*i+1):2*(i-31)).map(x=>x<0?x/4:x);
   await id('run').click();await id('run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});
   const output=await id('run-output').innerText(),ptx=await id('ptx-output').textContent();assert.deepEqual(JSON.parse(output.split('\n')[0].slice(6)),expected);assert.equal(output.split('\n')[1],counted?(caseId==='alternating'?'16 16':'32 0'):undefined);assert.ok(await id('divergence-observed').isVisible());assert.ok(await id('divergence-ptx').isVisible());
   const interpretation=await id('divergence-observed').innerText();
   assert.match(interpretation,/Use the lane model above to check which warps are mixed/);
   assert.doesNotMatch(interpretation,/of 2 warps/);
   if(counted)assert.match(interpretation,caseId==='alternating'?/printed counts are 16 and 16 for Blocks 0 and 1/:/printed counts are 32 and 0 for Blocks 0 and 1/);
   else assert.match(interpretation,/starter prints the output array.*print both per-block counts/);
   const d=page.waitForEvent('download');await id('editor-tools').evaluate(el=>el.open=true);await id('download-source').click();const source=await readFile(await(await d).path(),'utf8');await id('editor-tools').evaluate(el=>el.open=false);
   runs.push({caseId,counted,source,output,ptx,interpretation});await view(id('console-title'));await snap(`${caseId}-${counted?'count':'starter'}-console`);
  }
  if(width===390&&theme==='light'){await id('prediction').fill('First values -0.25, 2. Counts 16 and 16.');await save();await run('alternating',false);await id('divergence-count').click();await save();await run('alternating',true);}
  await id('case').selectOption('1');await save();await hiddenAnswer();
  if(predictionFlow){await view(id('divergence-choice'));await snap('grouped-predict');}
  await tile(17).scrollIntoViewIfNeeded();await tile(17).tap();assert.equal(await id('divergence-warps').locator('[data-related="true"]').count(),32);await tile(47).tap();assert.equal(await id('divergence-warps').locator('[data-related="true"]').count(),32);await reveal.tap();assert.ok(await total.isVisible());assert.match(await total.innerText(),/0 of 2/);
  assert.match(await id('divergence-counts').innerText(),/11111111 11111111 11111111 11111111/);
  await view(id('divergence-predict'));await snap('grouped-masks');await snap('grouped-page',true);
  await view(id('guided-title'));await snap('experiment');
  if(width===390&&theme==='light'){await id('prediction').fill('First values -0.25, -0.75. Counts 32 and 0.');await save();await run('grouped',false);await id('divergence-count').click();await save();await run('grouped',true);await id('divergence-prepare').click();await id('run-status').filter({hasText:'Previous run'}).waitFor();await save();await reviewPreparation(page);await id('undo-prepare').click();await id('divergence-observed').waitFor({state:'visible'});await save();assert.match(await id('divergence-observed').innerText(),/printed counts are 32 and 0/);await view(id('console-title'));await snap('grouped-reopened-console');}
  const recap=page.locator('.lesson-explanation');
  assert.match(await recap.innerText(),/with the other lanes inactive.*Fewer lanes then do useful work.*A uniform warp avoids this mixed-path effect/);
  if(predictionFlow){await view(recap);await snap('recap');}
  await id('case').selectOption('0');await save();await hiddenAnswer();
  if(width===390&&theme==='light')assert.equal(await id('prediction').inputValue(),'First values -0.25, 2. Counts 16 and 16.');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
  let violations=null;if(axe){await page.addScriptTag({path:axe});violations=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}));});assert.deepEqual(violations,[]);}
  checks.push({width,height,theme,violations,firstLoadConcealed:true,caseSwitchesResetReveal:true,keyboardReveal:true,touchReveal:true,directLaneSelection:true});await page.close();
 }
 const profile=await mkdtemp(join(tmpdir(),'cuda68-zoom-'));clean.unshift(()=>rm(profile,{recursive:true,force:true}));const full=await chromium.launchPersistentContext(profile,{headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,viewport:null,args:['--window-size=1440,960']});clean.unshift(()=>full.close());const settings=await full.newPage();await settings.goto('chrome://settings/appearance');await settings.evaluate(()=>chrome.settingsPrivate.setDefaultZoom(2));
 for(const theme of ['light','dark']){const p=await full.newPage();await p.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});await p.goto(url+'#lesson/divergence');const tile=p.locator('#divergence-warps [data-index="7"]');await tile.waitFor();await p.waitForFunction(()=>devicePixelRatio===2);await tile.focus();await tile.press('ArrowRight');assert.equal(await p.locator('#divergence-warps [data-index="8"]').getAttribute('aria-pressed'),'true');const geometry=await p.evaluate(()=>({width:innerWidth,content:document.documentElement.scrollWidth,scale:devicePixelRatio}));assert.equal(geometry.width,geometry.content);zoom.push({theme,...geometry});await p.locator('#divergence-warps').evaluate(el=>el.scrollIntoView({block:'start'}));await p.bringToFront();const cdp=await full.newCDPSession(p),shot=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:80,fromSurface:false});await writeFile(join(out,`200-percent-${theme}.jpg`),Buffer.from(shot.data,'base64'));await cdp.detach();await p.close();}
 console.log('Verified ten responsive journeys, both masks, real starter/count runs, restore/undo, focus and native zoom.');
}finally{const release=JSON.parse(await readFile(new URL('../../../dist/release.json',import.meta.url)));await writeFile(join(out,'rendered.json'),JSON.stringify({commit:release.commit,checks,zoom,runs},null,2)+'\n');for(const f of clean)await f();}
