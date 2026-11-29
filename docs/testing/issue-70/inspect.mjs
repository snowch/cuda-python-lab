import assert from 'node:assert/strict';
import {mkdir,mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {launchChromium,serveBuild} from '../../../tests/browser-support.mjs';

const [out,axe,baseline]=process.argv.slice(2),clean=[],checks=[],runs=[],zoom=[];
const t={after:fn=>clean.unshift(fn),diagnostic:console.log};
await mkdir(out,{recursive:true});
const cases=[
  {id:'full-16',n:16,width:8,blocks:2,total:136,partials:[36,100]},
  {id:'tail-19',n:19,width:8,blocks:3,total:190,partials:[36,100,54]},
  {id:'wide-39',n:39,width:32,blocks:2,total:780,partials:[528,252]},
];
try{
  const url=await serveBuild(t),old=await serveBuild(t,{directory:pathToFileURL(resolve(baseline)+'/')}),browser=await launchChromium(t);
  for(const [width,height] of [[320,740],[390,844],[820,1180],[1024,768],[1440,960]])for(const theme of ['light','dark']){
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,reducedMotion:'reduce',colorScheme:theme});
    page.on('pageerror',error=>console.error(error.stack));
    await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
    const id=name=>page.locator('#'+name),slot=index=>id('reduction-slots').locator(`button[data-index="${index}"]`),block=index=>id('reduction-blocks').locator(`button[data-index="${index}"]`);
    const next=page.locator('.reduction-trace [data-next]'),prev=page.locator('.reduction-trace [data-prev]');
    const view=loc=>loc.evaluate(el=>el.scrollIntoView({block:'start'}));
    const snap=async(name,fullPage=false)=>{
      // Wait for the scrolled panel and sticky toolbar to paint before capture.
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      await page.screenshot({path:join(out,`${width}-${theme}-${name}.jpg`),type:'jpeg',quality:78,fullPage});
    };
    const important=width===390||width===820;
    await page.goto(old+'#lesson/reduction');await id('case').waitFor();if(important){await snap('before-page',true);await view(id('guided-title'));await snap('before-experiment');}
    await page.goto(url+'#lesson/divergence');await id('divergence-model').waitFor();if(width===820)await snap('preceding-page',true);
    await page.goto(url+'#lesson/histogram');await id('case').waitFor();if(width===820)await snap('following-page',true);
    if(important){
      await page.goto(url+'#lesson/first-value');await id('worked-python').waitFor();
      await page.locator('#walkthrough [data-next]').press('Enter');
      await view(page.locator('#walkthrough .worked-toolbar'));await snap('lesson1-interaction');
      await snap('lesson1-page',true);
    }
    await page.goto(url+'#lesson/reduction');await id('reduction-model').waitFor();
    assert.equal(await page.locator('.reduction-trace select').count(),1);
    assert.equal(await page.locator('.reduction-trace [data-prev]').count(),1);
    assert.ok(await id('reduction-question').isVisible());
    assert.equal(await id('reduction-answer').isVisible(),false);
    assert.equal(await id('reduction-slots').locator('button[data-role="Unset"]').count(),8);
    if(important){await view(id('reduction-choice'));await snap('prediction');}
    await id('reduction-check').locator('summary').press('Enter');
    assert.ok(await id('reduction-answer').isVisible());
    await id('reduction-check').locator('summary').press('Enter');

    const measured=[];
    async function tapStable(locator){
      await locator.scrollIntoViewIfNeeded();
      const before=await page.evaluate(()=>scrollY),rect=await locator.boundingBox();
      await page.touchscreen.tap(rect.x+rect.width/2,rect.y+rect.height/2);
      assert.equal(await page.evaluate(()=>scrollY),before);
      assert.equal(await locator.getAttribute('aria-pressed'),'true');
      const after=await locator.boundingBox();assert.equal(after.y,rect.y);
    }
    async function step(){
      await next.scrollIntoViewIfNeeded();await next.focus();
      const before=await page.evaluate(()=>scrollY),grid=await id('reduction-slots').boundingBox();
      await next.press('Enter');
      assert.equal(await page.evaluate(()=>scrollY),before,'local phase change keeps root scroll');
      const after=await id('reduction-slots').boundingBox();
      assert.equal(after.y,grid.y,'slot positions are fixed through phases');
      assert.equal(await next.evaluate(el=>document.activeElement===el),true);
      const source=await id('reduction-code-panel').evaluate(panel=>{
        const bounds=panel.getBoundingClientRect();
        const active=[...panel.querySelectorAll('.current-line')].map(el=>el.getBoundingClientRect());
        return active.length>0 && active.every(r=>r.top>=bounds.top-1 && r.bottom<=bounds.bottom+1);
      });
      assert.ok(source,'all selected source statements fit inside local code region');
      assert.ok(await id('reduction-slots').locator('button').evaluateAll(es=>es.every(el=>el.scrollHeight<=el.clientHeight&&el.scrollWidth<=el.clientWidth)),'slot labels fit in every phase');
    }
    async function recordState(name){
      if(important||width===320){
        await view(id('reduction-code-panel'));await snap(name+'-code');
        await view(id('reduction-block-title'));await snap(name+'-slots');
        if(name.startsWith('wide-39')){await view(id('reduction-slots'));await snap(name+'-grid');}
      }
    }
    const save=()=>id('work-status').filter({hasText:'Learner work saved'}).waitFor();
    for(const [i,config] of cases.entries()){
      if(i>0){
        const selection=id('case');await selection.focus();const before=await page.evaluate(()=>scrollY);
        await selection.press('ArrowDown');assert.equal(await selection.inputValue(),String(i));
        assert.equal(await page.evaluate(()=>scrollY),before);assert.equal(await selection.evaluate(el=>el===document.activeElement),true);
        assert.equal(await id('reduction-answer').isVisible(),false);
      }
      const widthOfCase=config.width;
      assert.equal(await id('reduction-slots').locator('button').count(),widthOfCase);
      const sizes=await id('reduction-slots').locator('button').evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return [r.width,r.height]}));
      assert.ok(sizes.every(([w,h])=>w>=44&&h>=44));
      assert.ok(await id('reduction-slots').locator('button').evaluateAll(es=>es.every(el=>el.scrollHeight<=el.clientHeight&&el.scrollWidth<=el.clientWidth)));
      await tapStable(block(i===0?0:config.blocks-1));
      await tapStable(slot(i===0?1:widthOfCase-1));
      if(i===2&&important){
        await id('reduction-check').locator('summary').tap();assert.match(await id('reduction-answer').innerText(),/Lane 17/);
        await id('reduction-check').locator('summary').tap();
      }
      await recordState(config.id+'-allocate');
      await step();assert.match(await id('reduction-stage').innerText(),/Load inputs/);
      assert.equal(await id('reduction-slots').locator('[data-role="Zero pad"]').count(),i===0?0:widthOfCase-config.n%widthOfCase);
      if(i!==0)assert.match(await id('reduction-selected').innerText(),/outside the array/);
      await recordState(config.id+'-load');
      await step();assert.match(await id('reduction-stage').innerText(),/Initial barrier/);
      assert.equal(await id('reduction-slots').locator('[data-role="Barrier"]').count(),widthOfCase);
      assert.deepEqual(await id('reduction-code').locator('.current-line').allTextContents(),['    cuda.syncthreads()']);
      const definition=id('reduction-explanations').locator('.worked-explanation[aria-hidden="false"]');
      assert.ok(await definition.isVisible());
      const text=await definition.innerText();
      assert.match(text,/each thread waits until every thread in its block arrives/);
      assert.ok(text.includes(`All ${widthOfCase} lanes participate`));
      assert.match(text,/Afterward, threads in this block can see the earlier shared-memory writes/);
      assert.match(text,/Each block has its own barrier/);
      await recordState(config.id+'-first-barrier');
      if(important&&i===0){await view(definition);await snap('barrier-definition');}
      if(i===0){await tapStable(slot(1));}
      await step();assert.match(await id('reduction-stage').innerText(),new RegExp('distance '+widthOfCase/2));
      assert.equal(await id('reduction-slots').locator('[data-role="Add"]').count(),widthOfCase/2);
      if(i===0){assert.match(await id('reduction-selected').innerText(),/2 \+ 6 = 8/);assert.equal(await slot(5).getAttribute('data-partner'),'true');}
      await recordState(config.id+'-add');
      await step();assert.equal(await id('reduction-slots').locator('[data-role="Barrier"]').count(),widthOfCase);
      assert.deepEqual(await id('reduction-code').locator('.current-line').allTextContents(),['        cuda.syncthreads()']);
      await recordState(config.id+'-post-add-barrier');
      await prev.press('Enter');assert.match(await id('reduction-stage').innerText(),/Add at distance/);
      await step();
      while(await next.getAttribute('aria-disabled')!=='true')await step();
      assert.match(await id('reduction-total').innerText(),new RegExp(String(config.total)));
      assert.equal(await id('reduction-count').innerText(),i===2?'14 / 14':'10 / 10');
      for(const [index,partial] of config.partials.entries())assert.match(await block(index).innerText(),new RegExp('\\b'+partial+'\\b'));
      await recordState(config.id+'-store');
      if(i===0&&important)await snap('after-page',true);
      if(i===2&&important)await snap('wide-page',true);
      await slot(widthOfCase-1).press('ArrowLeft');assert.equal(await slot(widthOfCase-2).evaluate(el=>el===document.activeElement),true);
      await view(id('guided-title'));if(important||width===320)await snap('experiment');
      assert.match(await id('reduction-experiment').innerText(),/16 values.*19 values.*39 values/s);
      assert.ok(await id('run').evaluate(el=>el.closest('.workbench-controls').previousElementSibling.matches('.prediction')));
      await view(id('prediction-label'));if(important)await snap('output-predict');
      if(width===390&&theme==='light'){
        await id('prediction').fill('Expected '+config.partials.join(', '));await save();
        await id('run').click();await id('run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});
        const output=await id('run-output').innerText();
        const reference=Array.from({length:config.blocks},(_,b)=>{
          const first=b*config.width+1,last=Math.min(config.n,(b+1)*config.width);
          return (last-first+1)*(first+last)/2;
        });
        assert.deepEqual(JSON.parse(output.slice(6)),reference);
        const interpretation=await id('reduction-observed').innerText();assert.match(interpretation,new RegExp('CPU sum of all '+config.n+' inputs is '+config.total));
        const d=page.waitForEvent('download');await id('editor-tools').evaluate(el=>el.open=true);await id('download-source').click();
        const source=await readFile(await(await d).path(),'utf8');
        await id('editor-tools').evaluate(el=>el.open=false);
        runs.push({caseId:config.id,source,output,interpretation,ptx:await id('ptx-output').textContent()});
        await view(id('console-title'));await snap(config.id+'-console');
      }
      measured.push({caseId:config.id,steps:i===2?14:10,tiles:sizes.length,minWidth:Math.min(...sizes.map(s=>s[0])),minHeight:Math.min(...sizes.map(s=>s[1]))});
    }
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    let violations=null;
    if(axe){await page.addScriptTag({path:axe});violations=await page.evaluate(async()=>{const r=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});return r.violations.map(v=>({id:v.id,targets:v.nodes.map(n=>n.target)}));});assert.deepEqual(violations,[]);}
    checks.push({width,height,theme,measured,violations,localStepScrollAndFocus:true,selectionStable:true,caseSwitchStable:true});
    await page.close();
  }
  const profile=await mkdtemp(join(tmpdir(),'cuda70-zoom-'));clean.unshift(()=>rm(profile,{recursive:true,force:true}));
  const full=await chromium.launchPersistentContext(profile,{headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,viewport:null,args:['--window-size=1440,960']});
  clean.unshift(()=>full.close());
  const settings=await full.newPage();await settings.goto('chrome://settings/appearance');await settings.evaluate(()=>chrome.settingsPrivate.setDefaultZoom(2));
  for(const theme of ['light','dark']){
    const p=await full.newPage();await p.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});await p.goto(url+'#lesson/reduction');
    await p.locator('#reduction-model').waitFor();await p.waitForFunction(()=>devicePixelRatio===2);
    await p.locator('#case').selectOption('2');
    const next=p.locator('.reduction-trace [data-next]');await next.press('Enter');await next.press('Enter');
    const last=p.locator('#reduction-slots [data-index="31"]');await last.focus();await last.press('ArrowLeft');
    assert.equal(await p.locator('#reduction-slots [data-index="30"]').getAttribute('aria-pressed'),'true');
    const geometry=await p.evaluate(()=>({width:innerWidth,content:document.documentElement.scrollWidth,scale:devicePixelRatio}));
    assert.equal(geometry.width,geometry.content);zoom.push({theme,...geometry});
    await p.locator('#reduction-slots').evaluate(el=>el.scrollIntoView({block:'start'}));await p.bringToFront();
    const cdp=await full.newCDPSession(p),shot=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:80,fromSurface:false});await writeFile(join(out,`200-percent-${theme}.jpg`),Buffer.from(shot.data,'base64'));await cdp.detach();await p.close();
  }
  console.log('Verified all ten responsive journeys, three real starter runs, stage/selection geometry, keyboard/touch and native zoom.');
}finally{
  const release=JSON.parse(await readFile(new URL('../../../dist/release.json',import.meta.url)));
  await writeFile(join(out,'rendered.json'),JSON.stringify({commit:release.commit,checks,zoom,runs},null,2)+'\n');
  for(const fn of clean)await fn();
}
