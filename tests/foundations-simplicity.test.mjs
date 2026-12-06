import {test} from 'node:test';
import assert from 'node:assert/strict';
import {launchChromium,serveBuild} from './browser-support.mjs';
import {inspectConnectors} from './diagram-geometry.mjs';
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
  for(const group of await groups.all())assert.equal(await group.locator('button[data-index]').count(),width);
  assert.equal(await id(page,'map-blocks').locator('button[data-guard="skip"]').count(),Math.max(0,total-3));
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
  const before=await page.evaluate(()=>scrollY);
  await button.click();
  await id(page,'prediction-prompt').filter({hasText:context}).waitFor();
  assert.equal(await page.evaluate(()=>scrollY),before,'preparation keeps the viewport');
  assert.equal(await button.getAttribute('aria-pressed'),'true');
};
test('simplified foundation path is readable, stable and retains compilation and loading in eight stages',async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t);
  for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
    const page=await browser.newPage({viewport:{width,height:900},colorScheme:theme,hasTouch:true});
    for(const slug of routes){
      await page.goto(url+'#lesson/'+slug);
      await page.getByRole('textbox',{name:'Python program source'}).waitFor();
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width,slug+' '+width+' '+theme);
      if(slug==='first-value'){
        assert.equal(await id(page,'worked-count').innerText(),'1 / 8');
        const next=page.getByRole('button',{name:'Next walkthrough step'});
        await next.scrollIntoViewIfNeeded();
        const before=await page.evaluate(()=>scrollY);
        const endpoints=[{data:[null,'out_host']},{data:['out_host','out']},{code:[null,'Compiled kernel']},{code:['Compiled kernel','Loaded kernel']},{launch:[null,null]},{code:['Loaded kernel',null],data:[null,'out']},{data:['out','result']},{data:['result',null]}];
        for(let i=0;i<8;i++){
          const geometry=await inspectConnectors(page.locator('#worked-architecture svg:visible'),endpoints[i]);
          assert.equal(geometry.connectors,i===5?2:1);
          assert.deepEqual(geometry.issues,[],slug+' '+width+' '+theme+' step '+i);
          if(i===2)assert.match(await id(page,'worked-stage').innerText(),/Compile/);
          if(i===3)assert.match(await id(page,'worked-stage').innerText(),/Load compiled code/);
          if(i<7)await next.press('Enter');
        }
        assert.equal(await id(page,'worked-count').innerText(),'8 / 8');
        assert.equal(await page.evaluate(()=>scrollY),before);
        assert.equal(await id(page,'worked-expected').innerText(),'Expected from the starter · out = [42.0]');
      }else if(slug==='vector-add'){
        assert.equal(await id(page,'map-more-config').evaluate(e=>e.open),false);
        assert.equal(await id(page,'inspector-placement').isVisible(),true);
        await checkLaunchArchitecture(page,2,2);
        const lanes=id(page,'map-array').locator('button[data-index]');
        assert.equal(await lanes.count(),3);
        for(let i=0;i<3;i++){
          const lane=lanes.nth(i);
          assert.match(await lane.innerText(),new RegExp('Thread '+i));
          assert.deepEqual(await lane.locator('.addition-value code:last-child').allTextContents(),[String(i+1),String(10*(i+1)),'0']);
        }
        const second=lanes.nth(1);
        await second.scrollIntoViewIfNeeded();
        const y=await page.evaluate(()=>scrollY);
        await second.tap();
        assert.equal(await page.evaluate(()=>scrollY),y);
        assert.match(await id(page,'map-selected-work').innerText(),/2 \+ 20 = 22/);
        assert.equal(await id(page,'map-blocks').locator('[data-index="1"]').getAttribute('aria-pressed'),'true');
        await second.press('ArrowRight');assert.match(await id(page,'map-selected-work').innerText(),/3 \+ 30 = 33/);
        const skip=id(page,'map-blocks').locator('[data-index="3"]');
        await skip.tap();assert.match(await id(page,'map-guard').innerText(),/false/);
        assert.match(await id(page,'map-selected-work').innerText(),/No fourth array element/);
        assert.equal(await id(page,'map-array').locator('[aria-pressed="true"]').count(),0);
        assert.match(await id(page,'map-architecture-focus').innerText(),/Thread 3.*skips/);
        const ending=page.locator('.lesson-explanation');
        assert.equal(await ending.getByRole('heading').innerText(),'Key takeaway');
        assert.match(await ending.innerText(),/Too few threads leave elements unwritten; extra threads must skip invalid indices/);
        assert.equal(await page.locator('article .hardware-locator').count(),0);
        assert.equal(await page.locator('article a[href="#lesson/sync-debug"]').count(),0);
        assert.equal(await page.locator('.lesson-footer .lesson-next').getAttribute('href'),'#lesson/grid-stride');
        assert.equal(await page.locator('.lesson-footer .lesson-card').first().getAttribute('href'),'#lesson/first-value');
        assert.equal(await page.locator('.lesson-resources').isVisible(),true);
        assert.equal(await id(page,'complete').isVisible(),true);

      }else{
        assert.equal(await id(page,'stride-more-config').evaluate(e=>e.open),false);
        assert.match(await id(page,'stride-context').innerText(),/9 elements · 2 blocks × 2 threads · stride 4/);
        assert.equal(await id(page,'stride-array').locator('button').count(),9);
        // A wrapped code line must not lose its leading characters on phones.
        const clipped=await id(page,'stride-code').evaluate(code=>{
          const pre=code.parentElement, bounds=pre.getBoundingClientRect();
          return [...code.querySelectorAll('.worked-line')].some(line=>{
            const walker=document.createTreeWalker(line,NodeFilter.SHOW_TEXT);
            let node; while((node=walker.nextNode())){
              const offset=node.textContent.search(/\S/);
              if(offset<0)continue;
              const range=document.createRange();range.setStart(node,offset);range.setEnd(node,offset+1);
              return range.getBoundingClientRect().left<bounds.left;
            }return false;
          });
        });
        assert.equal(clipped,false,'stride code starts inside its panel');

        const thread=id(page,'stride-blocks').locator('[data-index="0"]');await thread.tap();
        assert.match(await id(page,'stride-owners').innerText(),/0, 4, 8/);
      }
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
  await prepare(page,'[data-prepare-launch="1 × 2"]','1 block × 2');
  await checkLaunchArchitecture(page,1,2);
  assert.equal(await run(page),'out = [11.0, 22.0, 0.0]');
  await id(page,'map-array').locator('[data-index="2"]').click();
  assert.match(await id(page,'map-selected-work').innerText(),/out\[2\].*stays 0/);
  assert.match(await id(page,'map-array').locator('[data-index="2"]').innerText(),/No thread/);
  await prepare(page,'[data-prepare-launch="2 × 2"]','2 blocks × 2');
  await checkLaunchArchitecture(page,2,2);
  assert.equal(await run(page),'out = [11.0, 22.0, 33.0]');
  await page.goto(url+'#lesson/grid-stride');
  assert.equal(await run(page),'out = [2.0, 4.0, 6.0, 8.0, 10.0, 12.0, 14.0, 16.0, 18.0]');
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
  await page.locator('.compiler-lesson a[href="#lesson/first-value"]').click();
  assert.equal(await run(page),'out = [42.0]');
  await id(page,'ptx-panel').locator('summary').click();
  const ptx=await id(page,'ptx-output').innerText();
  assert.match(ptx,/\.entry/);
  const starter=standaloneProgram(await readFile(new URL('../src/kernels/first-value.py',import.meta.url),'utf8'),lessons['first-value'].cases[0]);
  const editor=page.getByRole('textbox',{name:'Python program source'});
  await editor.press('Control+a');await page.keyboard.insertText(starter.replace('out[0] = 42','out[0] = 73'));
  assert.equal(await run(page),'out = [73.0]');
  const newPtx=await id(page,'ptx-output').textContent();
  assert.match(newPtx,/\.entry/);assert.notEqual(newPtx,ptx);
});


test('logical and illustrative physical launch diagrams track every supported grouping',async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t);
  const starter=standaloneProgram(await readFile(new URL('../src/kernels/vector-add.py',import.meta.url),'utf8'),lessons['vector-add'].cases[0]);
  for(const viewportWidth of [320,390,820,1440])for(const theme of ['light','dark']){
    const page=await browser.newPage({viewport:{width:viewportWidth,height:900},colorScheme:theme});
    await page.goto(url+'#lesson/vector-add');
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
