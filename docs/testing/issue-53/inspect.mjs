import assert from 'node:assert/strict';
import {mkdtemp,mkdir,readFile,rm,writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {launchChromium,serveBuild} from '../../../tests/browser-support.mjs';

const [out,axe]=process.argv.slice(2);
await mkdir(out,{recursive:true});
const clean=[],checks=[],zoom=[],comparisonRuns=[],t={after:f=>clean.unshift(f),diagnostic:console.log};

async function verifyExcerpt(page) {
  const excerpt=page.locator('.stride-worked .worked-source');
  assert.match(await excerpt.textContent(),/for i in range\(first, n, stride\):/);
  const visible=await excerpt.evaluate(pre=>{
    const bounds=pre.getBoundingClientRect(), range=document.createRange();
    range.selectNodeContents(pre.querySelector('.current-line'));
    return Array.from(range.getClientRects()).every(r=>r.left>=bounds.left-1 && r.right<=bounds.right+1);
  });
  assert.equal(visible,true,'The whole highlighted line fits inside the worked excerpt');
}

try{
  const url=await serveBuild(t),browser=await launchChromium(t);
  const context=await browser.newContext({viewport:{width:390,height:844},hasTouch:true,reducedMotion:'reduce'});
  await context.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  const page=await context.newPage(),id=name=>page.locator('#'+name);
  const editor=page.getByRole('textbox',{name:'Python program source'});
  await page.goto(url+'#lesson/grid-stride');
  await id('stride-thread').selectOption('3');await id('stride-step').selectOption('2');
  assert.match(await id('stride-guard').textContent(),/19 < 35 is true.*40/);
  await page.getByRole('button',{name:'Next visit'}).tap();
  assert.match(await id('stride-guard').textContent(),/35 < 35 is false/);
  assert.equal(await id('stride-full-comparison').isVisible(),true);
  assert.equal(await id('program-options').evaluate(el=>el.open),false);
  assert.equal(await id('stride-apply').isVisible(),true);
  assert.equal(await id('stride-observed').evaluate(el=>el.closest('.run-console')!==null),true);
  await id('guided-title').evaluate(el=>el.scrollIntoView({block:'start'}));
  await page.screenshot({path:join(out,'390-fresh-comparison.jpg'),type:'jpeg',quality:82});
  const saved=()=>id('work-status').filter({hasText:'Learner work saved'}).waitFor();
  for(const kind of ['multiply','count']) for(const rule of ['grid','block']){
    const stride=rule==='grid'?8:4;
    await id('stride-width').selectOption('4');await id('stride-rule').selectOption(rule);await id('stride-kind').selectOption(kind);
    assert.match(await id('stride-preview').textContent(),kind==='count'?/count_visits\[2, 4\]/:/kernel\[2, 4\]/);
    await id('stride-apply').click();
    await id('prediction-prompt').filter({hasText:'stride '+stride}).waitFor();
    await saved();
    assert.equal(await id('stride-observed').isVisible(),false,'A previous run cannot interpret an applied change');
    if(comparisonRuns.length) assert.match(await id('run-status').innerText(),/Previous run/i);
    await id('prediction').fill(`For stride ${stride}, I expect out[7] = ${kind==='multiply'?16:rule==='grid'?1:2}.`);
    await id('run').click();
    await id('run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});
    await id('stride-observed').waitFor();
    const output=await id('run-output').textContent();
    const expected=Array.from({length:35},(_,i)=>kind==='multiply'?2*(i+1):rule==='block' && i>=4?2:1);
    assert.deepEqual(JSON.parse(output.slice(6)),expected);
    const interpretation=await id('stride-observed').innerText();
    assert.match(interpretation,new RegExp(`2 × 4 launch, stride ${stride}`));
    if(kind==='count')assert.match(interpretation,/source model also counts/);
    if(kind==='multiply' && rule==='block')assert.match(interpretation,/competing stores form a data race/);
    comparisonRuns.push({kind,rule,stride,output,interpretation});
    await id('console-title').evaluate(el=>el.scrollIntoView({block:'start'}));
    await page.screenshot({path:join(out,`390-${kind}-${rule}-output.jpg`),type:'jpeg',quality:82});
  }
  const printed=comparisonRuns.at(-1).output;

  for(const [width,height] of [[320,740],[390,844],[820,1180],[1024,1366],[1440,960]]) for(const theme of ['light','dark']){
    await page.setViewportSize({width,height});
    await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
    await page.reload();
    await id('stride-context').filter({hasText:'Visit counter'}).waitFor();
    const screenshot=(state,fullPage=false)=>page.screenshot({path:join(out,width+'-'+theme+'-'+state+'.jpg'),type:'jpeg',quality:78,fullPage});
    const show=locator=>locator.evaluate(el=>el.scrollIntoView({block:'start'}));
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    assert.equal(await id('run-output').textContent(),printed);
    await screenshot('page',true);
    await id('stride-step').selectOption('2');
    await verifyExcerpt(page);
    await show(page.locator('.stride-worked'));await screenshot('trace');
    const numberOfSteps=await id('stride-step').locator('option').count();
    await id('stride-step').selectOption({index:numberOfSteps-1});
    await verifyExcerpt(page);
    if(width<=390)await screenshot('condition');
    await show(id('stride-array'));await screenshot('overlap');
    await show(id('guided-title'));await screenshot('task');
    await show(id('source'));await screenshot('editor');
    await show(id('console-title'));await screenshot('result');
    const violations=axe?(await page.addScriptTag({path:axe}),await page.evaluate(async()=>{
      const result=await window.axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});
      return result.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}));
    })):[];
    assert.deepEqual(violations,[]);
    checks.push({width,height,theme,violations});
  }

  await page.setViewportSize({width:390,height:844});
  await id('stride-rule').selectOption('grid');
  await page.evaluate(()=>{
    const set=Storage.prototype.setItem;
    Storage.prototype.setItem=function(key,val){
      if(key==='cuda-python-lab-v1')throw new DOMException('Injected storage fault','QuotaExceededError');
      return set.call(this,key,val);
    };
    window.restoreStorage=()=>{Storage.prototype.setItem=set;};
  });
  const failedNote='This prediction survives the failed save.';
  await id('prediction').fill(failedNote);
  await id('work-status').filter({hasText:'could not be saved'}).waitFor();
  assert.equal(await id('stride-apply').isDisabled(),true);
  await id('work-status').evaluate(el=>el.scrollIntoView({block:'center'}));
  await page.screenshot({path:join(out,'390-recovery.jpg'),type:'jpeg',quality:79});
  const [backup]=await Promise.all([page.waitForEvent('download'),id('export-work').click()]);
  const exported=JSON.parse(await readFile(await backup.path(),'utf8'));
  assert.equal(exported.tab.caseAnswers['grid-stride']['stride-16'],failedNote);
  assert.match(exported.tab.programs['grid-stride'][0],/count_visits\[2, 4\]/);
  await page.evaluate(()=>window.restoreStorage());
  await id('retry-save').click();await saved();
  await page.reload();await id('stride-thread').waitFor();
  assert.equal(await id('prediction').inputValue(),failedNote);
  await editor.press('Control+End');await page.keyboard.insertText('\nbroken Python!\n');
  await id('stride-unavailable').waitFor();
  assert.match(await id('run-status').textContent(),/Previous run/);
  assert.equal(await id('stride-observed').isVisible(),false);
  await id('run').click();
  await id('run-status').filter({hasText:'Execution stopped with an error.'}).waitFor({timeout:90000});
  assert.match(await id('run-output').textContent(),/SyntaxError/);
  assert.equal(await id('stride-observed').isVisible(),false);
  await id('console-title').evaluate(el=>el.scrollIntoView({block:'start'}));
  await page.screenshot({path:join(out,'390-syntax-error.jpg'),type:'jpeg',quality:79});

  const profile=await mkdtemp(join(tmpdir(),'grid-stride-zoom-'));
  clean.unshift(()=>rm(profile,{recursive:true,force:true}));
  const full=await chromium.launchPersistentContext(profile,{headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,viewport:null,args:['--window-size=1440,960']});
  clean.unshift(()=>full.close());
  const settings=await full.newPage();await settings.goto('chrome://settings/appearance');
  await settings.evaluate(()=>chrome.settingsPrivate.setDefaultZoom(2));
  for(const theme of ['light','dark']){
    const tab=await full.newPage();await tab.emulateMedia({colorScheme:theme});
    await tab.goto(url+'?zoom='+theme+'#lesson/grid-stride');await tab.locator('#stride-step').waitFor();
    await tab.waitForFunction(()=>devicePixelRatio===2);
    const dimensions=await tab.evaluate(()=>({width:innerWidth,content:document.documentElement.scrollWidth,scale:devicePixelRatio}));
    assert.equal(dimensions.width,dimensions.content);
    await tab.locator('#stride-step').focus();await tab.keyboard.press('Tab');
    const next=tab.getByRole('button',{name:'Next visit'});
    assert.equal(await next.evaluate(el=>el===document.activeElement),true);
    await tab.keyboard.press('Enter');assert.match(await tab.locator('#stride-guard').textContent(),/3 < 35 is true/);
    await verifyExcerpt(tab);
    await tab.locator('#stride-step').selectOption({index:3});
    await verifyExcerpt(tab);
    await tab.locator('.stride-worked').evaluate(el=>el.scrollIntoView({block:'start'}));await tab.bringToFront();
    const cdp=await full.newCDPSession(tab);
    const screenshot=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:80,fromSurface:false});
    await writeFile(join(out,'200-percent-'+theme+'.jpg'),Buffer.from(screenshot.data,'base64'));await cdp.detach();
    zoom.push({theme,...dimensions});await tab.close();
  }
  console.log('Verified both themes at all five sizes, actual result, stale and failed results, and native 200% zoom.');
}finally{
  const release=JSON.parse(await readFile(new URL('../../../dist/release.json',import.meta.url)));
  await writeFile(join(out,'rendered.json'),JSON.stringify({commit:release.commit,checks,zoom,comparisonRuns},null,2)+'\n');
  for(const close of clean)await close();
}
