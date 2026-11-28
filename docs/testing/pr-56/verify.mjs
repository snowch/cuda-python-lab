import assert from 'node:assert/strict';
import {mkdtemp, mkdir, readFile, rm, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {launchChromium, serveBuild} from '../../../tests/browser-support.mjs';

const [out] = process.argv.slice(2);
await mkdir(out,{recursive:true});
const cleanup = [];
const t = {after:callback=>cleanup.unshift(callback), diagnostic:console.log};
const release = JSON.parse(await readFile(new URL('../../../dist/release.json',import.meta.url)));
const evidence = {commit:release.commit, viewportVisits:[], zoomVisits:[]};

const elements = {
  code:'.worked-source', bar:'.worked-toolbar', previous:'#walkthrough [data-prev]',
  next:'#walkthrough [data-next]', explanation:'.worked-explanation[aria-hidden="false"]',
  diagram:'#worked-architecture', stage:'#worked-stage', count:'#worked-count'
};

function locate(page, key) {
  return page.locator(elements[key]);
}

async function measure(page, label) {
  return page.evaluate(({selectors,label})=>{
    const rectangle = el => {
      const {left,right,top,bottom,width,height} = el.getBoundingClientRect();
      return {left,right,top,bottom,width,height};
    };
    const nodes=Object.fromEntries(Object.entries(selectors).map(([key,selector])=>[key,document.querySelector(selector)]));
    const bounds = Object.fromEntries(['code','bar','previous','next','explanation','diagram'].map(key=>[key,rectangle(nodes[key])]));
    const focus=document.activeElement;
    return {label, width:innerWidth, height:innerHeight, zoom:devicePixelRatio,
      scroll:scrollY, count:nodes.count.textContent, stage:nodes.stage.textContent,
      position:getComputedStyle(nodes.bar).position,
      focus:Object.keys(nodes).find(key=>nodes[key]===focus),
      buttonReachable:['previous','next'].map(key=>{
        const b=bounds[key];
        return nodes[key].contains(document.elementFromPoint((b.left+b.right)/2,(b.top+b.bottom)/2));
      }),
      ...bounds};
  },{selectors:elements,label});
}

async function captureZoom(context,page,path) {
  await page.bringToFront();
  const client=await context.newCDPSession(page);
  try {
    const shot=await client.send('Page.captureScreenshot',{format:'jpeg',quality:82,fromSurface:false});
    await writeFile(path,Buffer.from(shot.data,'base64'));
  } finally {
    await client.detach();
  }
}

async function align(page, key, y) {
  await locate(page,key).evaluate((el,y)=>window.scrollBy(0,el.getBoundingClientRect().top-y),y);
}

async function showCodeBottom(page) {
  await locate(page,'code').evaluate(el=>window.scrollBy(0,el.getBoundingClientRect().bottom-164));
}

function checkVisible(visit, sticky) {
  assert.equal(visit.position,sticky?'sticky':'static');
  assert.ok(visit.bar.top>=-1 && visit.bar.bottom<=visit.height);
  assert.deepEqual(visit.buttonReachable,[true,true]);
  assert.ok(visit.previous.height>=44 && visit.next.height>=44);
}

async function keyboardStep(page, count, focus) {
  const before=await measure(page,'before');
  assert.equal(before.focus,focus);
  await page.keyboard.press('Enter');
  const after=await measure(page,'after');
  assert.equal(after.count,count);
  assert.equal(after.focus,focus);
  assert.equal(after.scroll,before.scroll,'Stepping should preserve the reading position');
  assert.ok(Math.abs(after.bar.top-before.bar.top)<1);
  return after;
}

try {
  const base=await serveBuild(t);
  const browser=await launchChromium(t);
  evidence.browser=browser.version();
  for (const [width,height] of [[320,740],[390,844],[820,1180]]) for (const theme of ['light','dark']) {
    const page=await browser.newPage({viewport:{width,height},colorScheme:theme,reducedMotion:'reduce',
      isMobile:width<400,hasTouch:width<400});
    await page.goto(base+'#lesson/first-value');
    await locate(page,'code').waitFor();
    await page.locator('html[data-theme="'+theme+'"]').waitFor();
    const screenshot=step=>page.screenshot({path:join(out,width+'-'+theme+'-'+step+'.jpg'),type:'jpeg',quality:82});
    assert.equal(await locate(page,'bar').count(),1);
    assert.equal(await locate(page,'next').count(),1);
    assert.equal(await locate(page,'previous').count(),1);
    await showCodeBottom(page);
    const encounter=await measure(page,'code bottom');
    checkVisible(encounter,true);
    assert.ok(encounter.code.bottom>0 && Math.abs(encounter.code.bottom-encounter.bar.top)<=1);
    assert.ok(encounter.explanation.top>=encounter.bar.bottom);
    assert.equal(encounter.count,'1 / 11');
    await screenshot('code-bottom');

    // Start at the focusable source, then use the real tab order into the controls.
    await locate(page,'code').evaluate(el=>el.focus({preventScroll:true}));
    await page.keyboard.press('Tab');
    assert.equal((await measure(page,'tab to previous')).focus,'previous');
    await page.keyboard.press('Tab');
    assert.equal((await measure(page,'tab to next')).focus,'next');
    await keyboardStep(page,'2 / 11','next');
    for(let i=3;i<=7;i++)await keyboardStep(page,i+' / 11','next');

    const barHeight=encounter.bar.height;
    await align(page,'explanation',barHeight+8);
    const reading=await measure(page,'read What and Why');
    checkVisible(reading,true);
    assert.ok(Math.abs(reading.bar.top)<1 && reading.explanation.top>=reading.bar.bottom &&
      reading.explanation.bottom<=reading.height);
    assert.equal(reading.stage,'Load the compiled kernel');
    await screenshot('reading');
    await keyboardStep(page,'8 / 11','next');
    await page.keyboard.press('Shift+Tab');
    await keyboardStep(page,'7 / 11','previous');

    await align(page,'diagram',barHeight+8);
    const architecture=await measure(page,'inspect architecture');
    checkVisible(architecture,true);
    assert.ok(Math.abs(architecture.bar.top)<1 && architecture.diagram.top>=architecture.bar.bottom &&
      architecture.diagram.bottom<=architecture.height);
    await screenshot('diagram');
    await keyboardStep(page,'6 / 11','previous');
    await showCodeBottom(page);
    const returned=await measure(page,'return toward code');
    checkVisible(returned,true);
    assert.ok(returned.bar.top>0 && Math.abs(returned.code.bottom-returned.bar.top)<=1);
    await keyboardStep(page,'5 / 11','previous');
    await page.keyboard.press('Shift+Tab');
    const focusedCode=await measure(page,'focus source');
    assert.equal(focusedCode.focus,'code');
    assert.ok(focusedCode.code.top>=0 && focusedCode.code.top<focusedCode.height);
    assert.ok(focusedCode.bar.top>=focusedCode.code.bottom-1);
    evidence.viewportVisits.push({width,height,theme,encounter,reading,architecture,returned,focusedCode});
    await page.close();
  }

  const profile=await mkdtemp(join(tmpdir(),'lesson-toolbar-zoom-'));
  cleanup.unshift(()=>rm(profile,{recursive:true,force:true}));
  const full=await chromium.launchPersistentContext(profile,{headless:true,
    executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH, viewport:null, args:['--window-size=820,600']});
  cleanup.unshift(()=>full.close());
  const settings=await full.newPage();
  await settings.goto('chrome://settings/appearance');
  await settings.evaluate(()=>chrome.settingsPrivate.setDefaultZoom(2));
  for(const theme of ['light','dark']) {
    const page=await full.newPage();
    await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
    await page.goto(base+'?zoom='+theme+'#lesson/first-value');
    await locate(page,'code').waitFor();
    await page.waitForFunction(()=>devicePixelRatio===2 && innerHeight<=350);
    await showCodeBottom(page);
    const atBar=await measure(page,'200% zoom below code');
    checkVisible(atBar,false);
    assert.ok(Math.abs(atBar.code.bottom-atBar.bar.top)<=1);
    await locate(page,'previous').focus();
    await page.keyboard.press('Tab');
    await keyboardStep(page,'2 / 11','next');
    await captureZoom(full,page,join(out,'zoom-'+theme+'-controls.jpg'));
    await align(page,'explanation',8);
    const reading=await measure(page,'200% zoom reading');
    assert.ok(reading.bar.bottom<=reading.explanation.top && reading.bar.bottom<=0);
    assert.ok(reading.explanation.top>=0 && reading.explanation.top<reading.height);
    await captureZoom(full,page,join(out,'zoom-'+theme+'-reading.jpg'));
    await showCodeBottom(page);
    await page.keyboard.press('Shift+Tab');
    await keyboardStep(page,'1 / 11','previous');
    evidence.zoomVisits.push({theme,atBar,reading});
    await page.close();
  }
  console.log('Verified six viewport/theme pairs and both themes at native Chromium 200% zoom.');
} finally {
  await writeFile(join(out,'geometry.json'),JSON.stringify(evidence,null,2)+'\n');
  for (const close of cleanup) await close();
}
