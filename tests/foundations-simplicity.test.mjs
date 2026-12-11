import {workKey} from '../src/learner-work.mjs';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {launchChromium,serveBuild} from './browser-support.mjs';
import {readFile} from 'node:fs/promises';
import {lessons} from '../src/course.mjs';
import {standaloneProgram} from '../src/host-program.mjs';

const id=(page,name)=>page.locator('#'+name);
const routes=['first-value','vector-add','grid-stride'];
async function checkLaunchArchitecture(page,blocks,width){
  const total=blocks*width;
  assert.equal(await id(page,'inspector-block-count').innerText(),String(blocks));
  assert.equal(await id(page,'inspector-thread-count').innerText(),String(width));
  assert.match(await id(page,'inspector-total').innerText(),new RegExp('= '+total+' thread'));
  const groups=id(page,'map-blocks').locator('.logical-block');
  assert.equal(await groups.count(),blocks);
  for(const group of await groups.all())assert.equal(await group.locator('[data-index]').count(),width);
  assert.equal(await id(page,'map-blocks').locator('[data-guard="skip"]').count(),Math.max(0,total-3));
  assert.equal(await id(page,'inspector-placement').locator('.inspector-gpu').count(),blocks>1?2:1);
  for(const placement of await id(page,'inspector-placement').locator('.inspector-gpu').all()){
    assert.deepEqual((await placement.locator('[data-physical-block]').evaluateAll(els=>els.map(e=>Number(e.dataset.physicalBlock)))).sort((a,b)=>a-b),Array.from({length:blocks},(_,i)=>i));
    assert.equal(await placement.locator('.inspector-sm').count(),2);
  }
  // Each HTML arrow occupies its own labelled flow row between source and
  // destination, with no overlap or clipping against other objects.
  for(const figure of await page.locator('.launch-architecture, .placement-architecture').all()){
    const geometry=await figure.evaluate(f=>{
      const box=e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom,width:r.width,height:r.height};};
      const [source,flow,dest]=f.children;
      return {source:box(source),flow:box(flow),dest:box(dest),arrow:box(flow.querySelector('.architecture-arrow')),label:box(flow.lastElementChild),buttons:[...f.querySelectorAll('button[data-index]')].map(box)};
    });
    const {source,flow,dest,arrow,label,buttons}=geometry;
    assert.ok(source.bottom<=flow.top && flow.bottom<=dest.top);
    assert.ok(arrow.top>=flow.top && arrow.bottom<=flow.bottom && arrow.right<=label.left);
    const center=(arrow.left+arrow.right)/2;
    assert.ok(center>=source.left && center<=source.right && center>=dest.left && center<=dest.right);
    for(const button of buttons)assert.ok(button.width>=44 && button.height>=44);
  }
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),await page.evaluate(()=>innerWidth));
}

const run=async page=>{
  await id(page,'run').click();
  await id(page,'run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:65000});
  return id(page,'run-output').innerText();
};
const prepare=async(page,selector,context)=>{
  const button=page.locator(selector);
  await button.scrollIntoViewIfNeeded();
  const before=(await button.boundingBox()).y;
  await button.click();
  await id(page,'prediction-prompt').filter({hasText:context}).waitFor();
  await page.waitForFunction(s=>document.querySelector(s)?.getAttribute('aria-pressed')==='true',selector);
  await id(page,'work-status').filter({hasText:'Learner work saved'}).waitFor();
  assert.ok(Math.abs((await button.boundingBox()).y-before)<3,'preparation keeps the selected control in view');
  assert.equal(await button.getAttribute('aria-pressed'),'true');
};
test('simplified foundation path keeps fixed maps, direct tasks and secondary resources',async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t);
  for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
    const page=await browser.newPage({viewport:{width,height:900},colorScheme:theme,hasTouch:true});
    for(const slug of routes){
      await page.goto(url+'#lesson/'+slug);
      await page.getByRole('textbox',{name:'Python program source'}).waitFor();
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      assert.equal(await page.locator('.relationship-example button,.relationship-example select,[data-prepare-launch]').count(),0);
      assert.equal(await id(page,'program-options').isVisible(),false);
      assert.equal(await page.locator('#observed-launch-panel,#execution-timeline,#ptx-panel,#map-more-config,#stride-more-config,#stride-diagnose').count(),0);
      if(slug==='first-value'){
        assert.deepEqual(await page.locator('.first-value-exercises li:first-child strong').evaluateAll(els=>els.map(el=>getComputedStyle(el).display)),['block','inline']);
        assert.equal(await page.locator('.first-value-compare,.first-value-check').count(),0);
        assert.equal(await page.locator('.lesson-next').getAttribute('href'),'#lesson/first-launch');
        for(const name of ['lesson-references','native-investigation','editor-tools']){
          const disclosure=id(page,name);
          await disclosure.locator(':scope > summary').click();
          assert.equal(await disclosure.evaluate(el=>el.open),true);
          assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
        }
      }else if(slug==='vector-add'){
        assert.equal(await page.locator('.map-exercises li').count(),3);
        assert.equal(await page.locator('.rel-placement').isVisible(),false,'the hardware placement aside starts closed');
        await page.locator('.rel-hardware > summary').click();
        assert.equal(await page.locator('.rel-placement').isVisible(),true);
        assert.deepEqual(await page.locator('.rel-global-row th').allTextContents(),['Global index','0','1','2','3']);
        assert.deepEqual(await page.locator('.rel-output-row td').allTextContents(),['11','22','33']);
        assert.equal(await page.locator('article .hardware-locator,article a[href="#lesson/sync-debug"]').count(),0);
        assert.equal(await page.locator('.lesson-footer .lesson-next').getAttribute('href'),'#lesson/grid-stride');
        assert.equal(await page.locator('.lesson-footer .lesson-card').first().getAttribute('href'),'#lesson/first-launch');
      }else{
        assert.equal(await id(page,'stride-array').count(),0);
        assert.equal(await id(page,'stride-blocks').count(),0);
        assert.equal(await id(page,'stride-guided-main').count(),0);
        assert.deepEqual(await page.locator('.rel-stride td:not(.rel-stop)').evaluateAll(els=>els.map(e=>Number(e.dataset.index))),[0,1,2,3,4,5,6,7,8]);
        assert.deepEqual(await page.locator('.rel-stride td.rel-stop').evaluateAll(els=>els.map(e=>Number(e.dataset.index))),[9,10,11]);
      }
      assert.equal(await page.locator('.lesson-explanation').getByRole('heading').innerText(),'Key takeaway');
      assert.equal(await page.locator('.lesson-resources').isVisible(),true);
      assert.equal(await id(page,'complete').isVisible(),true);
    }
    await page.close();
  }
});
test('guided launch and stride actions run real CUDA programs and retain the nine-element case', {timeout:240000},async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t);
  const page=await browser.newPage({viewport:{width:390,height:900}});
  await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  await page.goto(url+'#lesson/first-value');
  assert.equal(await run(page),'out = [42.0]');
  await page.goto(url+'#lesson/vector-add');
  assert.equal(await run(page),'out = [11.0, 22.0, 33.0]');
  const vectorStarter=standaloneProgram(await readFile(new URL('../src/kernels/vector-add.py',import.meta.url),'utf8'),lessons['vector-add'].cases[0]);
  const vectorEditor=page.getByRole('textbox',{name:'Python program source'});
  const vectorExample=await page.locator('.relationship-example').innerHTML();
  const vectorPrompt=await id(page,'prediction-prompt').innerText();
  const editVector=async launch=>{
    const code=vectorStarter.replace('kernel[2, 2]',launch);
    await vectorEditor.press('Control+a');await page.keyboard.insertText(code);
    await id(page,'work-status').filter({hasText:'Learner work saved'}).waitFor();
    assert.equal(await id(page,'program-options').isVisible(),false,'manual edits do not add a preparation workflow');
    assert.equal(await id(page,'debug-status').isVisible(),false,'do not interpret stale output as current');
    assert.equal(await page.locator('.relationship-example').innerHTML(),vectorExample,'editing source does not change the fixed example above');
    assert.equal(await id(page,'prediction-prompt').innerText(),vectorPrompt);
  };
  await editVector('kernel[1, 2]');
  assert.equal(await page.locator('.rel-global-row th').count(),5);
  assert.equal(await run(page),'out = [11.0, 22.0, 0.0]');
  assert.match(await id(page,'debug-status').innerText(),/out\[2\].*0.*33/);
  await editVector('kernel[2, 2]');
  assert.equal(await page.locator('.rel-global-row th').count(),5);
  assert.equal(await run(page),'out = [11.0, 22.0, 33.0]');
  await page.goto(url+'#lesson/grid-stride');
  assert.equal(await run(page),'out = [2.0, 4.0, 6.0, 8.0, 10.0, 12.0, 14.0, 16.0, 18.0]');
  const strideStarter=standaloneProgram(await readFile(new URL('../src/kernels/grid-stride.py',import.meta.url),'utf8'),lessons['grid-stride'].cases[3]);
  const strideEditor=page.getByRole('textbox',{name:'Python program source'});
  const strideExample=await page.locator('.relationship-example').innerHTML();
  const stridePrompt=await id(page,'prediction-prompt').innerText();
  await strideEditor.press('Control+a');await page.keyboard.insertText(strideStarter.replace('kernel[2, 2]','kernel[2, 1]'));
  await id(page,'work-status').filter({hasText:'Learner work saved'}).waitFor();
  assert.equal(await page.locator('.relationship-example').innerHTML(),strideExample);
  assert.equal(await id(page,'prediction-prompt').innerText(),stridePrompt);
  assert.equal(await run(page),'out = [2.0, 4.0, 6.0, 8.0, 10.0, 12.0, 14.0, 16.0, 18.0]');
  assert.match(await id(page,'stride-observed').innerText(),/All 9 printed values.*stride 2.*1, 3, 5, 7/);
  await page.goto(url+'#investigate/grid-stride');
  await id(page,'stride-diagnose').locator('summary').click();
  await prepare(page,'[data-stride-prepare="count-block"]','stride 2');
  assert.equal(await run(page),'out = [1, 1, 2, 2, 2, 2, 2, 2, 2]');
  await prepare(page,'[data-stride-prepare="count-grid"]','stride 4');
  assert.equal(await run(page),'out = [1, 1, 1, 1, 1, 1, 1, 1, 1]');
  await page.reload();
  await id(page,'stride-context').filter({hasText:'9 elements'}).waitFor();
});

test('compiler lab distinguishes Wasm tooling from PTX and its browser exercise shows emitted code', {timeout:180000},async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t);
  const page=await browser.newPage({viewport:{width:390,height:900}});
  await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  await page.goto(url+'#compiler');
  assert.match(await page.locator('.browser-compiler-pipeline').innerText(),/Pyodide.*Wasm.*Numba.*LLVM IR.*LLVM.*PTX.*GPGPU-Sim.*CPU/s);
  assert.match(await page.locator('.native-compiler-pipeline').innerText(),/MLIR.*PTX.*machine code.*physical GPU/s);
  // Both diagrams fit and remain ordered at all supported widths.
  for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
    await page.setViewportSize({width,height:900});await page.emulateMedia({colorScheme:theme});
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    for(const pipeline of await page.locator('.compiler-pipeline').all()){
      const boxes=await pipeline.evaluate(figure=>[...figure.children].slice(0,7).map(e=>{const r=e.getBoundingClientRect();return {left:r.left,right:r.right,top:r.top,bottom:r.bottom};}));
      for(let i=1;i<boxes.length;i+=2){
        const [before,arrow,after]=boxes.slice(i-1,i+2);
        if(width<=900){assert.ok(before.bottom<=arrow.top&&arrow.bottom<=after.top);}
        else{assert.ok(before.right<=arrow.left&&arrow.right<=after.left);}
      }
    }
  }
  await page.setViewportSize({width:390,height:900});
  assert.equal(await run(page),'out = [42.0]');
  await id(page,'compiler-observed').waitFor();
  assert.match(await id(page,'compiler-runtime-observation').innerText(),/first loaded/);
  assert.deepEqual(await id(page,'compiler-first-operations').locator('li').evaluateAll(els=>els.map(e=>e.dataset.operation)),['compile','load','launch']);
  assert.deepEqual(await id(page,'compiler-repeat-operations').locator('li').evaluateAll(els=>els.map(e=>e.dataset.operation)),['compileReuse','launch']);
  await run(page);
  await id(page,'compiler-runtime-observation').filter({hasText:'reused the already loaded toolchain'}).waitFor();
  assert.deepEqual(await id(page,'compiler-first-operations').locator('li').evaluateAll(els=>els.map(e=>e.dataset.operation)),['compile','load','launch']);
  await id(page,'ptx-panel').locator('summary').click();
  const ptx=await id(page,'ptx-output').innerText();
  assert.match(ptx,/\.entry/);
  await page.goto(url+'#lesson/first-value');
  assert.equal(await run(page),'out = [42.0]');
  assert.equal(await id(page,'ptx-panel').count(),0);
  const starter=standaloneProgram(await readFile(new URL('../src/kernels/first-value.py',import.meta.url),'utf8'),lessons['first-value'].cases[0]);
  const editor=page.getByRole('textbox',{name:'Python program source'});
  await editor.press('Control+a');await page.keyboard.insertText(starter.replace('out[0] = 42','out[0] = 73'));
  assert.equal(await run(page),'out = [73.0]');
  assert.equal(await id(page,'ptx-panel').count(),0);
});


test('logical and illustrative physical launch diagrams track every supported grouping',async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t);
  const starter=standaloneProgram(await readFile(new URL('../src/kernels/vector-add.py',import.meta.url),'utf8'),lessons['vector-add'].cases[0]);
  for(const viewportWidth of [320,390,820,1440])for(const theme of ['light','dark']){
    const page=await browser.newPage({viewport:{width:viewportWidth,height:900},colorScheme:theme});
    await page.goto(url+'#investigate/vector-add');
    const editor=page.getByRole('textbox',{name:'Python program source'});
    await editor.waitFor();
    for(const [blocks,width] of [[2,2],[1,4],[1,2],[1,1]]){
      const code=starter.replace('kernel[2, 2]','kernel['+blocks+', '+width+']');
      await editor.press('Control+a');await page.keyboard.insertText(code);
      await id(page,'inspector-launch').filter({hasText:'kernel['+blocks+', '+width+']'}).waitFor();
      await checkLaunchArchitecture(page,blocks,width);
    }
    await page.close();
  }
});

test('routine recovery stays in editor tools; genuine save failures and stale versions remain actionable',async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t),context=await browser.newContext({viewport:{width:390,height:900}});
  const history=[{path:['caseAnswers','first-value','one'],id:'previous-answer',value:'Earlier prediction',savedAt:'2026-12-05T10:00:00Z'}];
  await context.addInitScript(({key,history})=>{if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({recoveryCopies:history}));},{key:workKey,history});
  const page=await context.newPage(),get=name=>id(page,name);
  for(const slug of routes){
    await page.goto(url+'#lesson/'+slug);
    await get('work-status').filter({hasText:'Learner work saved'}).waitFor();
    assert.equal(await page.locator('#editor-tools > summary').innerText(),'Editor tools · Recovery copies');
    assert.equal(await page.locator('#editor-work-home .work-save').count(),1);
    assert.equal(await get('export-work').isVisible(),false);
    assert.equal(await get('urgent-work-home').isVisible(),false);
    assert.equal(await get('work-recovery-link').isVisible(),false);
    assert.equal(await page.locator('.workbench-controls button:visible').count(),1);
    assert.equal(await page.locator('.lesson-resources #download-notebook').count(),1);
  }
  await page.locator('#editor-tools > summary').press('Enter');
  await get('work-copies').locator('summary').press('Enter');
  assert.equal(await get('work-copy-text').inputValue(),'Earlier prediction');
  const backup=async()=>{const [d]=await Promise.all([page.waitForEvent('download'),get('export-work').click()]);return JSON.parse(await readFile(await d.path(),'utf8'));};
  assert.equal((await backup()).recoveryCopies[0].value,'Earlier prediction');
  await page.locator('#editor-tools > summary').click();
  await page.evaluate(key=>{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(item,value){if(item===key)throw new DOMException('Injected failure','QuotaExceededError');return set.call(this,item,value);};window.enableWrites=()=>Storage.prototype.setItem=set;},workKey);
  await get('prediction').fill('Do not lose this prediction');
  await get('work-status').filter({hasText:'could not be saved'}).waitFor();
  assert.equal(await page.locator('#urgent-work-home .work-save').count(),1);
  assert.equal(await get('work-copies').evaluate(el=>el.open),false);
  assert.equal(await get('retry-save').isVisible(),true);
  assert.equal((await backup()).openLesson.prediction,'Do not lose this prediction');
  await page.evaluate(()=>window.enableWrites());
  await get('retry-save').click();
  await get('work-status').filter({hasText:'Learner work saved'}).waitFor();
  assert.equal(await get('urgent-work-home').isVisible(),false);
  assert.equal(await get('export-work').isVisible(),false);
  assert.equal(await get('prediction').inputValue(),'Do not lose this prediction');
  const other=await context.newPage();await other.goto(url+'#lesson/grid-stride');
  await id(other,'prediction').fill('Different saved prediction');
  await id(other,'work-status').filter({hasText:'Learner work saved'}).waitFor();
  await get('work-status').filter({hasText:'The open prediction differs'}).waitFor();
  assert.equal(await get('latest-version').isVisible(),true);
  await get('latest-version').locator('summary').click();
  assert.equal(await get('latest-version').locator('[data-answer]').inputValue(),'Different saved prediction');
  await get('latest-version').locator('[data-load]').click();
  await get('work-status').filter({hasText:'Learner work saved'}).waitFor();
  assert.equal(await get('prediction').inputValue(),'Different saved prediction');
  assert.equal(await get('urgent-work-home').isVisible(),false);
  await context.close();
});
