import assert from 'node:assert/strict';
import {mkdir,mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {launchChromium,serveBuild} from '../../../tests/browser-support.mjs';

const [out,axe]=process.argv.slice(2),clean=[],checks=[],zoom=[],t={after:f=>clean.unshift(f),diagnostic:console.log};
await mkdir(out,{recursive:true});
try{
 const url=await serveBuild(t),browser=await launchChromium(t);
 for(const [width,height]of[[320,740],[390,844],[820,1180],[1024,1366],[1440,960]])for(const theme of ['light','dark']){
  const page=await browser.newPage({viewport:{width,height},hasTouch:true,reducedMotion:'reduce',colorScheme:theme});
  await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  const id=n=>page.locator('#'+n),view=loc=>loc.evaluate(el=>el.scrollIntoView({block:'start'}));
  const snap=(slug,state,fullPage=false)=>page.screenshot({path:join(out,`${width}-${theme}-${slug}-${state}.jpg`),type:'jpeg',quality:78,fullPage});
  const tile=(n,i)=>id(n).locator('button[data-index="'+i+'"]');
  const selected=n=>id(n).locator('[aria-pressed="true"]').evaluateAll(els=>els.map(e=>Number(e.dataset.index)));
  async function tap(loc){await loc.scrollIntoViewIfNeeded();const y=await page.evaluate(()=>scrollY),r=await loc.boundingBox();await page.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);assert.equal(await page.evaluate(()=>scrollY),y,'direct touch must not move page');}
  async function check(slug){
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
   let violations=null;
   if(axe){await page.addScriptTag({path:axe});violations=await page.evaluate(async()=>{const r=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}));});assert.deepEqual(violations,[]);}
   checks.push({width,height,theme,slug,violations});
  }
  if([390,820].includes(width)){
   await page.goto(url+'#lesson/first-value');await id('worked-python').waitFor();
   await page.locator('#walkthrough [data-next]').press('Enter');await page.locator('#walkthrough [data-next]').press('Enter');
   await snap('first-value','page',true);await view(page.locator('.worked-toolbar'));await snap('first-value','interaction');
  }
  await page.goto(url+'#lesson/vector-add');await id('map-body').waitFor();
  assert.equal(await id('map-inputs').isVisible(),true);assert.equal(await id('map-body').locator('select').count(),0);
  await snap('vector-add','page',true);
  await tap(tile('map-blocks',7));assert.deepEqual(await selected('map-array'),[7]);
  await tap(tile('map-blocks',21));assert.deepEqual(await selected('map-array'),[21]);
  await tile('map-blocks',21).press('ArrowRight');assert.deepEqual(await selected('map-array'),[22]);
  await tap(tile('map-array',32));assert.deepEqual(await selected('map-blocks'),[32]);
  await view(id('map-equation'));await snap('vector-add','interaction');
  await tap(tile('map-blocks',33));assert.match(await id('map-guard').innerText(),/false/);await view(id('map-guard'));await snap('vector-add','guard');
  await id('map-launch').selectOption('1 × 32');await id('map-pair').selectOption('cancel');await id('map-initial').selectOption('-1');await id('map-apply').click();
  await id('prediction-prompt').filter({hasText:'1 block × 32'}).waitFor();await tap(tile('map-array',32));assert.deepEqual(await selected('map-blocks'),[]);
  await view(id('map-cells'));await snap('vector-add','uncovered');
  await view(id('guided-title'));await snap('vector-add','practical');
  if(width===390&&theme==='light'){await id('prediction').fill('out[32] remains -1.');await id('run').click();await id('map-observed').filter({hasText:'printed out[32] = -1'}).waitFor({timeout:90000});await view(id('console-title'));await snap('vector-add','console');}
  await check('vector-add');

  await page.goto(url+'#lesson/grid-stride');await id('stride-body').waitFor();
  assert.equal(await id('stride-body').locator('select').count(),0);
  await snap('grid-stride','page',true);
  for(const i of [2,5,12])await tap(tile('stride-blocks',i));
  await tap(tile('stride-array',19));assert.deepEqual(await selected('stride-blocks'),[3]);
  await tap(tile('stride-blocks',3));await page.getByRole('button',{name:'Next visit'}).press('Enter');
  await view(id('stride-code'));await snap('grid-stride','interaction');
  await id('stride-width').selectOption('4');await id('stride-rule').selectOption('block');await id('stride-apply').click();await id('prediction-prompt').filter({hasText:'stride 4'}).waitFor();
  await tap(tile('stride-array',7));assert.deepEqual(await selected('stride-blocks'),[3,7]);await view(id('stride-blocks'));await snap('grid-stride','overlap');
  await view(id('stride-owner-paths'));await snap('grid-stride','paths');
  await view(id('guided-title'));await snap('grid-stride','practical');
  if(width===390&&theme==='light'){await id('stride-kind').selectOption('count');await id('stride-apply').click();await id('prediction-prompt').filter({hasText:'visit counter'}).waitFor();await id('prediction').fill('Index 7 receives two atomic increments.');await id('run').click();await id('stride-observed').filter({hasText:'printed 2'}).waitFor({timeout:90000});await view(id('console-title'));await snap('grid-stride','console');}
  await check('grid-stride');

  await page.goto(url+'#lesson/transfers');await id('transfer-code').waitFor();
  assert.equal(await page.locator('.transfer-trace select').count(),0);await snap('transfers','page',true);
  const next=page.getByRole('button',{name:'Next transfer step'});
  for(let i=1;i<10;i++){
   await tap(next);assert.equal(await id('transfer-count').innerText(),`${i+1} / 10`);
   if([1,4,8].includes(i)){await view(page.locator('.transfer-trace .worked-toolbar'));await snap('transfers',i===1?'interaction':i===4?'allocation':'copy-back');}
  }
  await view(id('guided-title'));await snap('transfers','practical');
  if(width===390&&theme==='light'){await id('transfer-policy').selectOption('every');await id('transfer-apply').click();await id('prediction').fill('528 up and 264 down; array unchanged.');await id('run').click();await id('transfer-observed').waitFor({timeout:90000});await view(id('console-title'));await snap('transfers','console');}
  await check('transfers');await page.close();
 }
 const profile=await mkdtemp(join(tmpdir(),'cuda66-zoom-'));clean.unshift(()=>rm(profile,{recursive:true,force:true}));
 const full=await chromium.launchPersistentContext(profile,{headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,viewport:null,args:['--window-size=1440,960']});clean.unshift(()=>full.close());
 const settings=await full.newPage();await settings.goto('chrome://settings/appearance');await settings.evaluate(()=>chrome.settingsPrivate.setDefaultZoom(2));
 for(const theme of ['light','dark'])for(const [slug,selector]of[['vector-add','#map-blocks'],['grid-stride','#stride-blocks'],['transfers','#transfer-stage']]){
  const tab=await full.newPage();await tab.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});await tab.goto(url+'?zoom='+theme+'#lesson/'+slug);await tab.locator(selector).waitFor();await tab.waitForFunction(()=>devicePixelRatio===2);
  const d=await tab.evaluate(()=>({width:innerWidth,content:document.documentElement.scrollWidth,scale:devicePixelRatio}));assert.equal(d.width,d.content);
  if(slug==='transfers'){await tab.getByRole('button',{name:'Next transfer step'}).press('Enter');assert.match(await tab.locator('#transfer-direction').innerText(),/Host → device/);}
  else{const b=tab.locator(selector+' button[data-index="3"]');await b.focus();await b.press('ArrowRight');assert.equal(await tab.locator(selector+' button[data-index="4"]').getAttribute('aria-pressed'),'true');}
  await tab.locator(selector).evaluate(el=>el.scrollIntoView({block:'start'}));await tab.bringToFront();
  const cdp=await full.newCDPSession(tab),shot=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:80,fromSurface:false});await writeFile(join(out,`200-percent-${theme}-${slug}.jpg`),Buffer.from(shot.data,'base64'));await cdp.detach();
  zoom.push({slug,theme,...d});await tab.close();
 }
 console.log('Verified comparative responsive journey, direct touch/keyboard, actual sentinel/overlap/transfer runs and 200% native zoom.');
}finally{
 const release=JSON.parse(await readFile(new URL('../../../dist/release.json',import.meta.url)));
 await writeFile(join(out,'rendered.json'),JSON.stringify({commit:release.commit,checks,zoom},null,2)+'\n');
 for(const f of clean)await f();
}
