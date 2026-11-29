import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {launchChromium,serveBuild,reviewPreparation} from '../../../tests/browser-support.mjs';
const [out,axe,baseline]=process.argv.slice(2);
await mkdir(out,{recursive:true});
const clean=[],checks=[],zoom=[],t={after:f=>clean.unshift(f),diagnostic:console.log};
try{
  const url=await serveBuild(t),browser=await launchChromium(t);
  const page=await browser.newPage({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  const id=n=>page.locator('#'+n),editor=page.getByRole('textbox',{name:'Python program source'});
  const view=loc=>loc.evaluate(el=>el.scrollIntoView({block:'start'}));
  const snap=(name,fullPage=false)=>page.screenshot({path:join(out,name+'.jpg'),type:'jpeg',quality:80,fullPage});
  const saved=()=>id('work-status').filter({hasText:'Learner work saved'}).waitFor();
  if(baseline){
    const old=await serveBuild(t,{directory:pathToFileURL(resolve(baseline)+'/')});
    await page.goto(old+'#lesson/coalescing');await editor.waitFor();await snap('baseline-390-light',true);
  }
  const sequence=[];
  for(const hash of ['#course','#lesson/transfers','#lesson/coalescing','#lesson/divergence']){
    await page.goto(url+hash);await page.locator('main h1').waitFor();
    sequence.push({hash,title:await page.locator('main h1').innerText()});
  }
  await page.goto(url+'#lesson/coalescing');await id('layout-address').waitFor();
  await page.getByRole('button',{name:'7, cell 1, 2',exact:true}).tap();
  await view(id('layout-title'));await snap('390-layout');
  await id('linear-base').selectOption('4');await id('linear-count').selectOption('32');
  await view(id('linear-count'));await snap('390-alignment');
  await id('sector-quiz').getByRole('button',{name:'1',exact:true}).press('Enter');
  await view(id('sector-quiz'));await snap('390-address-prediction');
  await id('prediction').fill('Writes cover more sectors. The printed first column begins 1 through 8.');
  await id('run').click();await id('coalescing-observed').filter({hasText:/match(?:es)? the independent/}).waitFor({timeout:90000});
  await editor.press('Control+End');await page.keyboard.insertText('# My saved draft\n');await saved();
  assert.equal(await id('coalescing-observed').isVisible(),false);
  assert.match(await id('prediction-prompt').innerText(),/edited program/);
  await reviewPreparation(page);await id('guided-task').selectOption('column');await id('prepare-task').click();await saved();
  await id('undo-prepare').click();await saved();
  await id('editor-tools').evaluate(el=>el.open=true);
  const [download]=await Promise.all([page.waitForEvent('download'),id('download-source').click()]);
  assert.match(await readFile(await download.path(),'utf8'),/My saved draft/);
  await id('editor-tools').evaluate(el=>el.open=false);
  await page.reload();await id('prediction-prompt').filter({hasText:'edited program'}).waitFor();
  assert.match(await id('prediction').inputValue(),/Writes cover/);
  await id('case').selectOption('1');await id('prediction').fill('Block 1,1 reads words 60–64 in two sectors.');await saved();
  await id('run').click();await id('coalescing-observed').filter({hasText:/match(?:es)? the independent/}).waitFor({timeout:90000});
  for(const [width,height] of [[320,740],[390,844],[820,1180],[1024,1366],[1440,960]])for(const theme of ['light','dark']){
    await page.setViewportSize({width,height});await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
    await page.reload();await id('coalescing-observed').waitFor();
    await id('sector-block-x').selectOption('1');await id('sector-block-y').selectOption('1');
    await id('sector-reveal').click();await id('sector-lanes').getByRole('button',{name:'Lane 4, active',exact:true}).click();
    assert.match(await id('sector-read-address').innerText(),/word 64; byte 256; sector 8/);
    assert.match(await id('sector-read-count').innerText(),/5 active lanes · 2 sectors/);
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    assert.equal(await page.locator('.sector-code').evaluate(el=>el.scrollWidth),await page.locator('.sector-code').evaluate(el=>el.clientWidth));
    assert.match(await id('sector-code').locator('.current-line').textContent(),/out\[col, row\]/);
    await view(id('sector-code'));await snap(width+'-'+theme+'-excerpt');
    await snap(width+'-'+theme+'-page',true);
    await view(id('sector-lanes'));await snap(width+'-'+theme+'-warp');
    await view(id('source'));await snap(width+'-'+theme+'-editor');
    await view(id('console-title'));await snap(width+'-'+theme+'-console');
    const violations=axe?(await page.addScriptTag({path:axe}),await page.evaluate(async()=>{
      const result=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});
      return result.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}));
    })):null;
    checks.push({width,height,theme,violations});
    if(axe)assert.deepEqual(violations,[]);
  }
  const profile=await mkdtemp(join(tmpdir(),'coalescing-zoom-'));clean.unshift(()=>rm(profile,{recursive:true,force:true}));
  const full=await chromium.launchPersistentContext(profile,{headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,viewport:null,args:['--window-size=1440,960']});
  clean.unshift(()=>full.close());
  const settings=await full.newPage();await settings.goto('chrome://settings/appearance');await settings.evaluate(()=>chrome.settingsPrivate.setDefaultZoom(2));
  for(const theme of ['light','dark']){
    const tab=await full.newPage();await tab.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
    await tab.goto(url+'?zoom='+theme+'#lesson/coalescing');await tab.locator('#layout-address').waitFor();await tab.waitForFunction(()=>devicePixelRatio===2);
    const dimensions=await tab.evaluate(()=>({width:innerWidth,content:document.documentElement.scrollWidth,scale:devicePixelRatio}));assert.equal(dimensions.width,dimensions.content);
    await tab.getByRole('button',{name:'7, cell 1, 2',exact:true}).focus();await tab.keyboard.press('Tab');await tab.keyboard.press('Enter');
    assert.match(await tab.locator('#layout-address').innerText(),/28 bytes/);
    await tab.locator('#layout-title').evaluate(el=>el.scrollIntoView({block:'start'}));await tab.bringToFront();
    const cdp=await full.newCDPSession(tab);const shot=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:80,fromSurface:false});
    await writeFile(join(out,'200-percent-'+theme+'.jpg'),Buffer.from(shot.data,'base64'));await cdp.detach();
    zoom.push({theme,...dimensions});await tab.close();
  }
  await writeFile(join(out,'sequence.json'),JSON.stringify(sequence,null,2)+'\n');
  console.log('Verified actual runs, preservation, ten width/theme pairs, touch, keyboard and native 200% zoom.');
}finally{
  const release=JSON.parse(await readFile(new URL('../../../dist/release.json',import.meta.url)));
  await writeFile(join(out,'rendered.json'),JSON.stringify({commit:release.commit,checks,zoom},null,2)+'\n');
  for(const close of clean)await close();
}
