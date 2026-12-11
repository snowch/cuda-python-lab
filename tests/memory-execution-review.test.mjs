import {test} from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,readFile} from 'node:fs/promises';
import {launchChromium,serveBuild} from './browser-support.mjs';
import {lessons} from '../src/course.mjs';
import {standaloneProgram} from '../src/host-program.mjs';
const slugs=['transfers','coalescing','divergence'];
const view=(url,slug)=>url+'#lesson/'+slug;
const screenshots=process.env.MEMORY_REVIEW_SCREENSHOTS;

test('memory chapter has fixed diagrams, anchored source and local experiments at each viewport',async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t);
  if(screenshots)await mkdir(screenshots,{recursive:true});
  for(const [width,height] of [[320,568],[390,844],[820,1180],[1440,900],[844,390]])for(const theme of ['light','dark']){
    const p=await browser.newPage({viewport:{width,height},colorScheme:theme,hasTouch:true});
    for(const slug of slugs){
      await p.goto(view(url,slug));await p.getByRole('textbox',{name:'Python program source'}).waitFor();
      const worked=p.locator('.memory-worked');
      assert.equal(await worked.locator('select,button,input,summary').count(),0);
      assert.equal(await p.locator('#case').isVisible(),false);
      assert.equal(await p.locator('#program-options').isVisible(),false);
      assert.equal(await p.locator('#ptx-panel,#execution-timeline').count(),0);
      assert.equal(await p.locator('#memory-case').isVisible(),false);
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
      const pairs=await p.locator('.rel-source-pair').evaluateAll(els=>els.map(el=>{
        const code=el.querySelector('pre').getBoundingClientRect(),note=el.querySelector('dd').getBoundingClientRect();
        return {height:el.getBoundingClientRect().height,available:innerHeight-document.querySelector('.site-header').getBoundingClientRect().height,adjacent:note.top-code.bottom};
      }));
      assert.ok(pairs.length>0);
      for(const pair of pairs)assert.ok(pair.adjacent>=0&&pair.adjacent<26&&pair.height<=pair.available,slug+JSON.stringify(pair));
      assert.equal(await p.locator('.memory-exercises li').count(),slug==='transfers'?3:2);
      assert.equal(await p.locator('.lesson-resources a[href="#investigate/'+slug+'"]').count(),1);
      assert.equal(await p.locator('#walkthrough,#native-investigation').count(),0);
      assert.equal(await p.locator('.lesson-next').getAttribute('href'),'#lesson/'+(slugs[slugs.indexOf(slug)+1]??'reduction'));
      const geo=await p.locator('.mem-copy').evaluateAll(links=>links.map(link=>{
        const index=[...link.parentElement.children].indexOf(link);
        const fig=link.closest('figure');
        const [a,b]=['cpu','gpu'].map(side=>fig.querySelector('.mem-domain.'+side).children[index+1].getBoundingClientRect());
        const line=link.querySelector('i').getBoundingClientRect(),label=link.querySelector('span').getBoundingClientRect(),y=line.top+1;
        return {touch:Math.abs(line.left-a.right)<=5&&Math.abs(line.right-b.left)<=5,within:y>=a.top&&y<=a.bottom&&y>=b.top&&y<=b.bottom,clear:label.bottom<line.top};
      }));
      if(slug==='transfers'){assert.equal(geo.length,3);assert.ok(geo.every(g=>g.touch&&g.within&&g.clear),JSON.stringify(geo));}
      if(slug==='coalescing')assert.deepEqual(await p.locator('.mem-word-row.write span').allTextContents(),['0S0','8S1','16S2','24S3','32S4','40S5','48S6','56S7']);
      if(slug==='divergence')assert.equal(await p.locator('.mem-warp-lanes span').count(),128);
      if(screenshots){
        await p.locator('main article').screenshot({path:screenshots+'/'+width+'-'+theme+'-'+slug+'-full.png'});
        await worked.screenshot({path:screenshots+'/'+width+'-'+theme+'-'+slug+'-worked.png'});
        if([390,820].includes(width)){
          await p.locator('#editor-tools > summary').click();await p.locator('#editor-tools').screenshot({path:screenshots+'/'+width+'-'+theme+'-'+slug+'-tools.png'});
          await p.locator('#lesson-references > summary').click();
          await p.locator('.lesson-resources').screenshot({path:screenshots+'/'+width+'-'+theme+'-'+slug+'-resources-open.png'});
        }
      }
    }
    await p.close();
  }
});
const code=async(slug,i)=>standaloneProgram(await readFile(new URL('../src/kernels/'+slug+'.py',import.meta.url),'utf8'),lessons[slug].cases[i]);
test('memory chapter edits run for real and retain exact source, results, exports and diagnostic routes',{timeout:240000},async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t),p=await browser.newPage({viewport:{width:390,height:844}});
  await p.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  const id=n=>p.locator('#'+n),editor=p.getByRole('textbox',{name:'Python program source'});
  async function edit(text){
    const before=await p.locator('.memory-worked').innerHTML();
    await editor.press('Control+a');await p.keyboard.insertText(text);
    await id('work-status').filter({hasText:'Learner work saved'}).waitFor();
    assert.equal(await p.locator('.memory-worked').innerHTML(),before);
  }
  async function run(expected,note){
    await id('run').click();await id('run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});
    assert.equal(await id('run-output').innerText(),expected);
    assert.match(await id('memory-observed').innerText(),note);
    t.diagnostic(expected);
    if(screenshots)await p.locator('.run-console').screenshot({path:screenshots+'/'+p.url().split('/').at(-1)+'-result.png'});
  }
  async function notebook(program,slug){
    const [download]=await Promise.all([p.waitForEvent('download'),id('download-notebook').click()]);
    assert.equal(download.suggestedFilename(),slug+'.ipynb');
    const book=JSON.parse(await readFile(await download.path(),'utf8'));
    assert.ok(book.cells.some(c=>c.cell_type==='code'&&(Array.isArray(c.source)?c.source.join(''):c.source).includes(program.trim())));
    assert.equal(book.cells.length,8);
    assert.match(book.cells[5].source,/Replay the worked example/);
    assert.match(book.cells[6].source,/^%%experiment .* starter/);
  }
  await p.goto(view(url,'transfers'));await editor.waitFor();
  const original=await code('transfers',1),sizes=original.replace('    return result','    print(x_host.nbytes, y_host.nbytes, result.nbytes)\n    return result'),launch=sizes.split('\n').find(l=>l.trim().startsWith('kernel[')),repeated=sizes.replace(launch,'    for launch_index in range(2):\n    '+launch+'\n        print("launch", launch_index, "ran")');
  const affine='out = [1.0, 1.75, 2.5, 3.25, 4.0, 4.75, 5.5, 6.25]\n32 32 32',twice='launch 0 ran\nlaunch 1 ran\n'+affine;
  await edit(sizes);await run(affine,/96 bytes in total/);await edit(repeated);await run(twice,/two launches request 32 reads and 16 writes/);
  const zeroCopy=repeated.replace('    out = cuda.device_array(8, dtype=np.float32)','    out_host = np.zeros(8, dtype=np.float32)\n    out = cuda.to_device(out_host)').replace('print(x_host.nbytes, y_host.nbytes, result.nbytes)','print(x_host.nbytes, y_host.nbytes, out_host.nbytes, result.nbytes)');
  assert.notEqual(zeroCopy,repeated);
  await edit(zeroCopy);await run(twice.replace('32 32 32','32 32 32 32'),/128 bytes in total, 32 more than with device_array/);
  await edit(repeated);await notebook(repeated,'transfers');
  await p.goto(view(url,'coalescing'));await editor.waitFor();
  const transpose=(await code('coalescing',0)).replace('print("out =", result.tolist())','print(result[:8, 0])');
  await edit(transpose);await run('[1. 2. 3. 4. 5. 6. 7. 8.]',/column matches/);await notebook(transpose,'coalescing');
  await p.goto(view(url,'divergence'));await editor.waitFor();
  const counts=(await code('divergence',0)).replace('print("out =", result.tolist())','print(np.count_nonzero(result[:32] < 0), np.count_nonzero(result[32:] < 0))');
  await edit(counts);await run('16 16',/2 mixed warps/);
  const sorted=counts.replace('    values = cuda.to_device(values_host)','    values_host.sort()\n    values = cuda.to_device(values_host)');
  await edit(sorted);await run('32 0',/0 mixed warps/);await notebook(sorted,'divergence');
  await p.reload();await editor.waitFor();await notebook(sorted,'divergence');
  for(const slug of slugs){
    await p.goto(url+'#investigate/'+slug);await p.locator('.memory-worked').waitFor();
    assert.equal(await p.locator('.memory-worked button,.memory-worked select,.memory-worked summary').count(),0);
    assert.equal(await p.locator('.lesson-footer').isVisible(),false);
    assert.equal(await p.locator('#walkthrough,#native-investigation').count(),2);
  }
  await p.goto(url+'#lesson/coalescing');await p.locator('.memory-worked').waitFor();assert.equal(await p.locator('.sector-lesson').count(),0);
});

test('a legacy larger starter remains open and can be recovered after selecting the fixed example',async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t),p=await browser.newPage();
  await p.goto(url+'#investigate/transfers');
  await p.locator('#editor-tools > summary').click();await p.locator('#memory-saved-case').click();
  const editor=p.getByRole('textbox',{name:'Python program source'});
  await editor.waitFor();
  const old='# Saved larger case\n'+await code('transfers',0);
  await editor.press('Control+a');await p.keyboard.insertText(old);
  await p.locator('#work-status').filter({hasText:'Learner work saved'}).waitFor();
  await p.goto(view(url,'transfers'));await p.locator('#memory-case').waitFor();
  assert.match(await editor.innerText(),/Saved larger case/);
  await p.locator('#memory-starter').click();await p.locator('#memory-case').waitFor({state:'hidden'});
  assert.equal(await p.locator('#guided-title').evaluate(e=>e===document.activeElement),true);
  assert.equal(await p.locator('#case').inputValue(),'1');
  await p.locator('#work-status').filter({hasText:'Learner work saved'}).waitFor();
  await p.goto(url+'#investigate/transfers');
  await p.locator('#editor-tools > summary').click();await p.locator('#memory-saved-case').click();assert.equal(await p.locator('#editor-tools > summary').evaluate(e=>e===document.activeElement),true);assert.equal(await p.locator('#case').inputValue(),'0');assert.match(await editor.innerText(),/Saved larger case/);
});

test('optional investigations present fixed examples without dashboards at every viewport',async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t);
  for(const [width,height] of [[320,568],[390,844],[820,1180],[1440,900],[844,390]])for(const theme of ['light','dark']){
    const p=await browser.newPage({viewport:{width,height},colorScheme:theme,hasTouch:true});
    for(const slug of slugs){
      await p.goto(url+'#investigate/'+slug);
      await p.getByRole('textbox',{name:'Python program source'}).waitFor();
      const worked=p.locator('.memory-worked');
      assert.equal(await worked.locator('button,select,input,summary').count(),0);
      assert.equal(await p.locator('#case').isVisible(),false);
      assert.equal(await p.locator('#program-options').isVisible(),false);
      assert.equal(await p.locator('#memory-case').isVisible(),false);
      assert.equal(await p.locator('.lesson-completion').isVisible(),false);
      assert.equal(await p.locator('.memory-investigation-return a').getAttribute('href'),'#lesson/'+slug);
      assert.ok(await p.locator('.memory-investigation-return').evaluate(e=>e.getBoundingClientRect().top-document.querySelector('.lesson-resources').getBoundingClientRect().bottom>=20));
      assert.equal(await p.evaluate(()=>document.documentElement.scrollWidth),width);
      assert.equal(await p.locator('.memory-exercises li').count(),2);
      assert.equal(await p.locator('.lesson-resources a[href="#investigate/'+slug+'"]').count(),0);
      assert.equal(await p.locator('#walkthrough,#native-investigation').count(),2);
      const cells=await worked.locator('th,td,.memory-snippet').evaluateAll(els=>els.filter(e=>e.scrollWidth>e.clientWidth+1).map(e=>e.textContent));
      assert.deepEqual(cells,[]);
      if(slug==='coalescing'){
        const row=p.locator('.mem-edge-figure tbody tr');
        assert.equal(await row.count(),8);
        assert.match(await row.nth(4).innerText(),/64 → 8/);
        assert.match(await row.nth(5).innerText(),/—/);
      }
      if(slug==='transfers')assert.equal(await p.locator('.mem-policy-figure .mem-arrangement').count(),2);
      if(slug==='divergence')assert.match(await worked.innerText(),/10101010/);
      if(screenshots){
        await p.locator('main article').screenshot({path:screenshots+'/'+width+'-'+theme+'-'+slug+'-investigation-full.png'});
        await worked.screenshot({path:screenshots+'/'+width+'-'+theme+'-'+slug+'-investigation-worked.png'});
        if([390,820].includes(width)){
          await p.locator('#lesson-references > summary').click();
          await p.locator('#native-investigation > summary').click();
          await p.locator('#walkthrough > summary').click();
          await p.locator('.lesson-resources').screenshot({path:screenshots+'/'+width+'-'+theme+'-'+slug+'-investigation-resources-open.png'});
        }
      }
    }
    await p.close();
  }
});

test('optional investigations run exact edits and record local copy requests and PTX',{timeout:180000},async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t),p=await browser.newPage({viewport:{width:390,height:844}});
  await p.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  const id=n=>p.locator('#'+n),editor=p.getByRole('textbox',{name:'Python program source'});
  async function edit(text){await editor.press('Control+a');await p.keyboard.insertText(text);await id('work-status').filter({hasText:'Learner work saved'}).waitFor();}
  async function run(expected){await id('run').click();await id('run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});assert.equal(await id('run-output').innerText(),expected);}
  await p.goto(url+'#investigate/transfers');await editor.waitFor();
  const base=await code('transfers',1),line=base.split('\n').find(l=>l.trim().startsWith('kernel['));
  const resident=base.replace(line,line+'\n'+line);
  const every=resident.replace(line+'\n'+line,line+'\n    result = out.copy_to_host()\n    x.copy_to_device(x_host)\n    y.copy_to_device(y_host)\n'+line);
  const expectArray='out = [1.0, 1.75, 2.5, 3.25, 4.0, 4.75, 5.5, 6.25]';
  await edit(resident);await run(expectArray);
  assert.match(await id('copy-observed-values').innerText(),/2 launches · 2 host-to-device requests \(64 B\) · 1 device-to-host request \(32 B\).*96 B/);
  if(screenshots)await p.locator('.run-console').screenshot({path:screenshots+'/transfer-resident-observed.png'});
  await edit(every);assert.equal(await id('copy-observation').isVisible(),false);await run(expectArray);
  assert.match(await id('copy-observed-values').innerText(),/2 launches · 4 host-to-device requests \(128 B\) · 2 device-to-host requests \(64 B\).*192 B/);
  const [file]=await Promise.all([p.waitForEvent('download'),id('copy-trace-export').click()]);
  const trace=JSON.parse(await readFile(await file.path(),'utf8'));assert.equal(trace.metadata.complete,true);assert.equal(trace.traceEvents.filter(e=>e.args?.kind==='launch').length,2);
  if(screenshots)await p.locator('.run-console').screenshot({path:screenshots+'/transfer-every-observed.png'});
  await p.goto(url+'#investigate/coalescing');await editor.waitFor();
  const edge=(await code('coalescing',1)).replace('print("out =", result.tolist())','print(result[8:13, 4])');
  await edit(edge);await run('[61. 62. 63. 64. 65.]');assert.match(await id('memory-observed').innerText(),/five input positions/);
  await p.goto(url+'#investigate/divergence');await editor.waitFor();
  const counts=(await code('divergence',0)).replace('print("out =", result.tolist())','print(np.count_nonzero(result[:32] < 0), np.count_nonzero(result[32:] < 0))');
  await edit(counts);await run('16 16');await id('memory-ptx-observation').waitFor();assert.ok((await id('memory-ptx-lines').innerText()).length>0);
  const sorted=counts.replace('    values = cuda.to_device(values_host)','    values_host.sort()\n    values = cuda.to_device(values_host)');
  await edit(sorted);assert.equal(await id('memory-ptx-observation').isVisible(),false);await run('32 0');await id('memory-ptx-observation').waitFor();
  if(screenshots)await p.locator('.run-console').screenshot({path:screenshots+'/divergence-ptx-observed.png'});
  const [notebook]=await Promise.all([p.waitForEvent('download'),id('download-notebook').click()]);
  const book=JSON.parse(await readFile(await notebook.path(),'utf8'));
  assert.match(book.cells[0].source,/Investigate warp paths/);assert.ok(book.cells[4].source.includes(sorted.trim()));
});
