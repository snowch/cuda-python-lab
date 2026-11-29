import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {launchChromium,serveBuild} from '../../../tests/browser-support.mjs';

const [out,axe,baseline]=process.argv.slice(2);
await mkdir(out,{recursive:true});
const clean=[], checks=[], zoom=[], comparisons=[];
const t={after:f=>clean.unshift(f),diagnostic:console.log};
try {
  const url=await serveBuild(t),browser=await launchChromium(t);
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  await context.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  const page=await context.newPage();
  const id=name=>page.locator('#'+name);
  const editor=page.getByRole('textbox',{name:'Python program source'});
  const view=(locator)=>locator.evaluate(el=>el.scrollIntoView({block:'start'}));
  const snap=(name,fullPage=false)=>page.screenshot({path:join(out,name+'.jpg'),type:'jpeg',quality:80,fullPage});
  const saved=()=>id('work-status').filter({hasText:'Learner work saved'}).waitFor();
  const sequence=[];
  for(const [hash,ready] of [['#course','.course-modules'],['#lesson/grid-stride','#stride-body'],
    ['#lesson/transfers','#transfer-code'],['#lesson/coalescing','#source']]){
    await page.goto(url+hash);await page.locator(ready).waitFor();
    sequence.push({hash,title:await page.locator('main h1').innerText()});
  }
  if(baseline){
    const old=await serveBuild(t,{directory:pathToFileURL(resolve(baseline)+'/')});
    await page.goto(old+'#lesson/transfers');await editor.waitFor();await snap('baseline-390-light',true);
  }
  await page.goto(url+'#lesson/transfers');
  await id('transfer-code').waitFor();
  assert.equal(await id('program-options').evaluate(el=>el.open),false);
  assert.equal(await id('transfer-apply').isVisible(),true);
  await view(id('guided-title'));await snap('390-fresh-task');
  await view(id('transfer-title'));
  const next=page.getByRole('button',{name:'Next transfer step'});
  await next.evaluate(el=>el.scrollIntoView({block:'center'}));
  const position=await page.evaluate(()=>scrollY);
  await next.tap();
  assert.equal(await page.evaluate(()=>scrollY),position);
  assert.equal(await id('transfer-total').innerText(),'132 bytes');
  await id('transfer-launches').selectOption('2');
  await id('transfer-comparison-question').filter({hasText:'2 launches'}).waitFor();
  for(const policy of ['resident','every']){
    await id('transfer-policy').selectOption(policy);
    assert.match(await id('transfer-preview').textContent(),/for launch_index in range\(2\)/);
    await id('transfer-apply').click();
    await id('prediction-prompt').filter({hasText:'2 launches'}).waitFor();
    assert.equal(await id('transfer-observed').isVisible(),false);
    if(policy==='every') assert.match(await id('run-status').innerText(),/Previous run/i);
    await id('prediction').fill('The outputs will agree. Repeating copies should double the byte counts.');
    await saved();
    await id('run').click();
    await id('run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});
    await id('transfer-observed').waitFor();
    const stdout=await id('run-output').innerText();
    const copies=policy==='resident'?1:2;
    assert.equal(stdout.split('\n')[1],`logical bytes = ${264*copies} ${132*copies}`);
    assert.deepEqual(JSON.parse(stdout.split('\n')[0].slice(6)),Array.from({length:33},(_,i)=>1+0.75*i));
    const note=await id('transfer-observed').innerText();
    assert.match(note,/132 source-level reads and 66 writes/);
    comparisons.push({policy,stdout,note});
    await view(id('console-title'));await snap('390-'+policy+'-result');
  }
  for(const [width,height] of [[320,740],[390,844],[820,1180],[1024,1366],[1440,960]]) for(const theme of ['light','dark']){
    await page.setViewportSize({width,height});await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
    await page.reload();await id('transfer-observed').waitFor();
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    assert.match(await id('prediction').inputValue(),/will agree/);
    assert.equal(await id('transfer-policy').inputValue(),'every');
    await id('transfer-step').selectOption({label:'5 / 10 · Allocate out'});
    assert.match(await id('transfer-device').innerText(),/out \(132 bytes\)/);
    assert.equal(await id('transfer-total').innerText(),'264 bytes');
    const highlighted=await id('transfer-code').locator('.current-line').innerText();
    assert.match(highlighted,/device_array\(33, dtype=np.float32\)/);
    await snap(width+'-'+theme+'-page',true);
    await view(id('transfer-code-panel'));await snap(width+'-'+theme+'-allocate');
    await view(id('guided-title'));await snap(width+'-'+theme+'-task');
    await view(id('source'));await snap(width+'-'+theme+'-editor');
    await view(id('console-title'));await snap(width+'-'+theme+'-result');
    const violations=axe?(await page.addScriptTag({path:axe}),await page.evaluate(async()=>{
      const result=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});
      return result.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}));
    })):null;
    if(axe)assert.deepEqual(violations,[]);
    checks.push({width,height,theme,violations});
  }
  await page.setViewportSize({width:390,height:844});
  await page.evaluate(()=>{
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,val){
      if(key==='cuda-python-lab-v1')throw new DOMException('Injected storage fault','QuotaExceededError');
      return set.call(this,key,val);
    };
    window.restoreStorage=()=>{Storage.prototype.setItem=set;};
  });
  const failedNote='Inference from the final array alone cannot count the copies.';
  await id('prediction').fill(failedNote);
  await id('work-status').filter({hasText:'could not be saved'}).waitFor();
  assert.ok(await id('transfer-apply').isDisabled());
  await view(id('work-status'));await snap('390-failed-save');
  const [backup]=await Promise.all([page.waitForEvent('download'),id('export-work').click()]);
  const exported=JSON.parse(await readFile(await backup.path(),'utf8'));
  assert.equal(exported.tab.caseAnswers.transfers['affine-33'],failedNote);
  assert.match(exported.tab.programs.transfers[0],/x.copy_to_device/);
  await page.evaluate(()=>window.restoreStorage());
  await id('retry-save').click();await saved();
  await page.reload();await id('transfer-observed').waitFor();
  assert.equal(await id('prediction').inputValue(),failedNote);
  await editor.press('Control+End');await page.keyboard.insertText('\ninvalid Python!\n');
  assert.match(await id('prediction-prompt').innerText(),/your edited program/);
  assert.match(await id('run-status').innerText(),/Previous run/);
  assert.equal(await id('transfer-observed').isVisible(),false);
  await id('run').click();
  await id('run-status').filter({hasText:'Execution stopped with an error.'}).waitFor({timeout:90000});
  assert.match(await id('run-output').innerText(),/SyntaxError/);
  assert.equal(await id('transfer-observed').isVisible(),false);
  await view(id('console-title'));await snap('390-failed-run');

  const profile=await mkdtemp(join(tmpdir(),'transfers-zoom-'));
  clean.unshift(()=>rm(profile,{recursive:true,force:true}));
  const full=await chromium.launchPersistentContext(profile,{headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,viewport:null,args:['--window-size=1440,960']});
  clean.unshift(()=>full.close());
  const settings=await full.newPage();await settings.goto('chrome://settings/appearance');
  await settings.evaluate(()=>chrome.settingsPrivate.setDefaultZoom(2));
  for(const theme of ['light','dark']){
    const tab=await full.newPage();await tab.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
    await tab.goto(url+'?zoom='+theme+'#lesson/transfers');await tab.locator('#transfer-step').waitFor();
    await tab.waitForFunction(()=>devicePixelRatio===2);
    const dimensions=await tab.evaluate(()=>({width:innerWidth,content:document.documentElement.scrollWidth,scale:devicePixelRatio}));
    assert.equal(dimensions.width,dimensions.content);
    await tab.locator('#transfer-step').focus();await tab.keyboard.press('Tab');
    const step=tab.getByRole('button',{name:'Next transfer step'});
    assert.equal(await step.evaluate(el=>el===document.activeElement),true);
    await tab.keyboard.press('Enter');assert.match(await tab.locator('#transfer-what').innerText(),/copies 132 bytes/);
    await tab.locator('#transfer-code-panel').evaluate(el=>el.scrollIntoView({block:'start'}));await tab.bringToFront();
    const cdp=await full.newCDPSession(tab);
    const screenshot=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:80,fromSurface:false});
    await writeFile(join(out,'200-percent-'+theme+'.jpg'),Buffer.from(screenshot.data,'base64'));await cdp.detach();
    zoom.push({theme,...dimensions});await tab.close();
  }
  console.log('Verified fresh and saved journeys, two actual comparisons, stale and failed runs, save recovery, ten viewport/theme pairs and native 200% zoom.');
  await writeFile(join(out,'sequence.json'),JSON.stringify(sequence,null,2)+'\n');
} finally {
  const release=JSON.parse(await readFile(new URL('../../../dist/release.json',import.meta.url)));
  await writeFile(join(out,'rendered.json'),JSON.stringify({commit:release.commit,checks,zoom,comparisons},null,2)+'\n');
  for(const close of clean)await close();
}
