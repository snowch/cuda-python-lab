import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdir} from 'node:fs/promises';
import {launchChromium,serveBuild} from './browser-support.mjs';
import {lessons} from '../src/course.mjs';
import {standaloneProgram} from '../src/host-program.mjs';

const sequence=['first-value','first-launch','vector-add','grid-stride'];
const snapshot=process.env.SEQUENCE_SCREENSHOTS;
const id=(p,n)=>p.locator('#'+n);
const view=(base,slug)=>base+'#lesson/'+slug;

test('canonical foundation order, local source/explanation pairs and diagrams fit across layouts',async t=>{
  const base=await serveBuild(t),browser=await launchChromium(t);
  if(snapshot)await mkdir(snapshot,{recursive:true});
  for(const [width,height] of [[320,568],[390,844],[820,1180],[1440,900],[844,390]])for(const theme of ['light','dark']){
    const page=await browser.newPage({viewport:{width,height},colorScheme:theme,hasTouch:true});
    for(const [index,slug] of sequence.entries()){
      await page.goto(view(base,slug));
      await page.locator('.lesson-footer').waitFor();
      assert.equal(await page.locator('.lesson-next').getAttribute('href'),'#lesson/'+(sequence[index+1]??'transfers'));
      if(index)assert.equal(await page.locator('.lesson-footer .lesson-card').first().getAttribute('href'),'#lesson/'+sequence[index-1]);
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      const local=await page.locator('.rel-source-pair').evaluateAll(els=>els.map(el=>{
        const rect=el.getBoundingClientRect(),code=el.querySelector('pre').getBoundingClientRect(),note=el.querySelector('dd,p').getBoundingClientRect();
        return {height:rect.height,available:innerHeight-document.querySelector('.site-header').getBoundingClientRect().height,adjacent:note.top-code.bottom};
      }));
      assert.ok(local.length>0);
      for(const pair of local){assert.ok(pair.adjacent>=0&&pair.adjacent<26,JSON.stringify(pair));assert.ok(pair.height<=pair.available,JSON.stringify(pair));}
      if(slug==='first-value'){
        const diagram=page.locator('.rel-host-device');
        assert.equal(await diagram.locator('.rel-link').count(),3);
        const clearance=await diagram.evaluate(root=>[...root.querySelectorAll('.rel-link')].map(link=>{
          const row=link.style.gridRow,box=e=>e.getBoundingClientRect();
          const source=box(root.querySelector('.host[style="grid-row:'+row+'"]'));
          const dest=box(root.querySelector('.device[style="grid-row:'+row+'"]'));
          const shaft=box(link.querySelector('.rel-shaft')), label=box(link.querySelector('span')), y=shaft.top+shaft.height/2;
          return label.bottom<y-5 && Math.abs(shaft.left-source.right)<=5 && Math.abs(shaft.right-dest.left)<=5 &&
            y>source.top&&y<source.bottom&&y>dest.top&&y<dest.bottom;
        }));
        assert.ok(clearance.every(Boolean),'link arrows and labels clear their target cards');
        assert.doesNotMatch(await page.locator('.relationship-example').innerText(),/compil|PTX|Load code/i);
        assert.match(await page.locator('.rel-source').innerText(),/cuda.to_device.*kernel\[1, 1\].*copy_to_host/s);
      }else if(slug==='first-launch'){
        assert.match(await page.locator('.compiler-path.browser').innerText(),/CPU · Wasm.*Pyodide.*LLVM.*PTX.*GPGPU-Sim/s);
        assert.match(await page.locator('.compiler-path.native').innerText(),/CPU · native.*MLIR.*PTX.*CUDA driver.*GPU · hardware/s);
        assert.equal(await page.locator('.compiler-experiment-heading pre code').innerText(),'kernel[1, 1](out)\nkernel[1, 1](out)\nresult = out.copy_to_host()');
        assert.equal(await page.locator('#execution-timeline').count(),0);
        const resources=page.locator('#first-launch-native'), resourceHeading=resources.locator('summary');
        assert.equal(await resourceHeading.isVisible(),true);
        await resourceHeading.click();
        const r=await resources.boundingBox(),h=await resourceHeading.boundingBox(),button=await id(page,'download-compiler-notebook').boundingBox();
        assert.ok(button.y-r.y>=24 && h.y+h.height<=button.y,'native notebook button belongs below the section heading, not on its divider');
        assert.ok(await page.locator('.compiler-down').evaluateAll(arrows=>arrows.every(a=>{
          const r=a.getBoundingClientRect(),before=a.previousElementSibling.getBoundingClientRect(),after=a.nextElementSibling.getBoundingClientRect();
          const center=(r.left+r.right)/2;
          return before.bottom<=r.top&&r.bottom<=after.top&&center>=before.left&&center<=before.right&&center>=after.left&&center<=after.right;
        })),'compiler arrows remain between intended adjacent stages');
      }else{
        assert.equal(await page.locator('.relationship-example button,.relationship-example input,.relationship-example select').count(),0);
        assert.match(await page.locator('.rel-source').innerText(),/cuda.grid\(1\)/);
        if(slug==='vector-add'){
          assert.deepEqual(await page.locator('.rel-global-row th').allTextContents(),['Global index','0','1','2','3']);
          assert.deepEqual(await page.locator('.rel-output-row td').allTextContents(),['11','22','33']);
          assert.equal(await page.locator('.rel-placement-block').count(),4);
        }else{
          assert.deepEqual(await page.locator('.rel-stride td:not(.rel-stop)').evaluateAll(c=>c.map(e=>Number(e.dataset.index))),[0,1,2,3,4,5,6,7,8]);
          assert.deepEqual(await page.locator('.rel-stride .rel-stop').evaluateAll(c=>c.map(e=>Number(e.dataset.index))),[9,10,11]);
        }
      }
      const overflow=await page.locator('.rel-source-pair pre,.rel-figure td,.rel-figure th,.compiler-component').evaluateAll(els=>els.filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.textContent));
      assert.deepEqual(overflow,[],slug+' '+width+' '+theme);
      if(snapshot){
        await page.locator(slug==='first-launch'?'.compiler-paths':'.relationship-example').screenshot({path:`${snapshot}/${width}-${theme}-${slug}.png`});
        if(slug==='first-launch')await page.locator('.first-launch-source').screenshot({path:`${snapshot}/${width}-${theme}-first-launch-source.png`});
      }
    }
    await page.close();
  }
  const page=await browser.newPage();
  await page.goto(base+'#course');
  await page.locator('#section-0 ol li a').first().waitFor();
  const links=await page.locator('#section-0 ol li a').evaluateAll(a=>a.map(e=>e.hash));
  assert.deepEqual(links,sequence.map(s=>'#lesson/'+s));
  await page.goto(view(base,'first-launch'));
  await id(page,'complete').check();await id(page,'completion-note').filter({hasText:'Progress saved'}).waitFor();
  await page.reload();assert.equal(await id(page,'complete').isChecked(),true);
  await page.goto(base+'#lesson/first-value');
  assert.equal(await page.locator('.lesson-next').getAttribute('href'),'#lesson/first-launch');
  assert.equal(await page.locator('.rel-host-device .rel-link').count(),3);
  await page.goto(base+'#compiler');
  assert.equal(await page.locator('#execution-timeline').count(),1);
});

test('four sequential lessons run their actual examples and observe a real repeated-launch trace', {timeout:240000},async t=>{
  const base=await serveBuild(t),browser=await launchChromium(t),page=await browser.newPage({viewport:{width:390,height:844}});
  await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  const run=async(expected)=>{
    await id(page,'run').click();
    await id(page,'run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});
    assert.equal(await id(page,'run-output').innerText(),expected);
    t.diagnostic(expected);
  };
  const starter=async(slug,i)=>standaloneProgram(await readFile(new URL('../src/kernels/'+slug+'.py',import.meta.url),'utf8'),lessons[slug].cases[i]);
  async function edit(program){
    const fixed=await page.locator('.relationship-example').innerHTML();
    const editor=page.getByRole('textbox',{name:'Python program source'});
    await editor.press('Control+a');await page.keyboard.insertText(program);
    await id(page,'work-status').filter({hasText:'Learner work saved'}).waitFor();
    assert.equal(await page.locator('.relationship-example').innerHTML(),fixed);
  }
  await page.goto(view(base,'first-value'));
  const first=await starter('first-value',0);
  await run('out = [42.0]');
  await edit(first.replace('out[0] = 42','out[0] = 73').replace('    return result','    print(out_host.tolist())\n    return result'));
  await run('out = [73.0]\n[0.0]');
  await page.locator('.lesson-next').click();
  await run('out = [42.0]');
  await id(page,'compiler-observed').waitFor();
  assert.deepEqual(await id(page,'compiler-first-operations').locator('li').evaluateAll(els=>els.map(e=>e.dataset.operation)),['compile','load','launch']);
  assert.deepEqual(await id(page,'compiler-repeat-operations').locator('li').evaluateAll(els=>els.map(e=>e.dataset.operation)),['compileReuse','launch']);
  assert.match(await id(page,'compiler-observed').innerText(),/not physical GPU time/);
  await id(page,'ptx-panel').locator('summary').click();
  assert.match(await id(page,'ptx-output').innerText(),/\.entry|\.version/);
  const ptxLayout=await id(page,'ptx-output').evaluate(pre=>({pageWidth:document.documentElement.scrollWidth,viewWidth:innerWidth,overflow:getComputedStyle(pre).overflowX,scrollWidth:pre.scrollWidth,clientWidth:pre.clientWidth}));
  assert.equal(ptxLayout.pageWidth,ptxLayout.viewWidth);
  assert.match(ptxLayout.overflow,/auto|scroll/);
  assert.ok(ptxLayout.scrollWidth>=ptxLayout.clientWidth);
  await id(page,'ptx-panel').locator('summary').click();
  if(snapshot)await page.locator('.compiler-browser-experiment').screenshot({path:snapshot+'/observed-compiler.png'});
  await run('out = [42.0]');
  assert.match(await id(page,'compiler-runtime-observation').innerText(),/reused the already loaded toolchain/);
  assert.equal(await id(page,'compiler-first-operations').locator('li[data-operation=compile]').count(),1);
  await page.locator('#first-launch-native summary').click();
  const [file]=await Promise.all([page.waitForEvent('download'),id(page,'download-compiler-notebook').click()]);
  const notebook=JSON.parse(await readFile(await file.path(),'utf8'));
  const codeCells=notebook.cells.filter(c=>c.cell_type==='code').map(c=>c.source);
  const native=codeCells.find(c=>c.includes('first_launch_ms ='));
  assert.match(native,/kernel\[1, 1\]\(out\)/);
  assert.doesNotMatch(native,/cuda.grid\(|add_bias/);
  assert.match(native,/cuda.synchronize\(\)/);
  await page.locator('.lesson-next').click();
  const vector=await starter('vector-add',0);
  await run('out = [11.0, 22.0, 33.0]');
  await edit(vector.replace('kernel[2, 2]','kernel[1, 2]'));await run('out = [11.0, 22.0, 0.0]');
  assert.match(await id(page,'debug-status').innerText(),/out\[2\].*0.*33/);
  await edit(vector);await run('out = [11.0, 22.0, 33.0]');
  await page.locator('.lesson-next').click();
  const stride=await starter('grid-stride',3),result='out = [2.0, 4.0, 6.0, 8.0, 10.0, 12.0, 14.0, 16.0, 18.0]';
  await run(result);await edit(stride.replace('kernel[2, 2]','kernel[2, 1]'));await run(result);
  assert.match(await id(page,'stride-observed').innerText(),/stride 2.*1, 3, 5, 7/);
});
