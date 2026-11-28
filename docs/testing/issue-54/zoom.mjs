import assert from 'node:assert/strict';
import {mkdir, mkdtemp, rm, writeFile} from 'node:fs/promises';
import {resolve, join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {serveBuild} from '../../../tests/browser-support.mjs';
const [build, out] = process.argv.slice(2);
await mkdir(out,{recursive:true});
const clean=[], output=[];
const t={after:f=>clean.unshift(f),diagnostic:console.log};
const profile=await mkdtemp('/tmp/cuda54-zoom-');
try {
 const url=await serveBuild(t,{directory:pathToFileURL(resolve(build)+'/')});
 const browser=await chromium.launchPersistentContext(profile,{headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,viewport:null,args:['--window-size=1440,960']});
 clean.unshift(()=>browser.close());
 const settings=await browser.newPage();
 await settings.goto('chrome://settings/appearance');
 const tab=await browser.newPage();
 for (const theme of ['light','dark']) {
  await tab.emulateMedia({colorScheme:theme});
  await tab.goto(url+'?zoom-check='+theme+'#lesson/first-value');
  await tab.locator('#worked-python').waitFor();
  for (const factor of [1,1.5,2]){
   await settings.evaluate(f=>chrome.settingsPrivate.setDefaultZoom(f),factor);
   await tab.waitForFunction(f=>devicePixelRatio===f,factor);
   const metrics=await tab.evaluate(()=>({width:innerWidth,content:document.documentElement.scrollWidth,text:getComputedStyle(document.querySelector('.worked-source')).fontSize,dpr:devicePixelRatio}));
   assert.equal(metrics.width,metrics.content);
   output.push({theme,factor,...metrics});
  }
  await tab.locator('.worked-explanations').evaluate(el=>el.scrollIntoView({block:'start'}));
  const next=tab.locator('#walkthrough [data-next]');
  for(let i=0;i<6;i++)await next.press('Enter');
  assert.match(await tab.locator('#worked-stage').textContent(),/Load/);
  await tab.bringToFront();
  const cdp=await browser.newCDPSession(tab);
  const screen=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:76,fromSurface:false});
  await writeFile(join(out,'zoom-'+theme+'.jpg'),Buffer.from(screen.data,'base64'));
 }
} finally {
 await writeFile(join(out,'zoom.json'),JSON.stringify(output,null,2)+'\n');
 for(const f of clean)await f();
 await rm(profile,{recursive:true,force:true});
}
