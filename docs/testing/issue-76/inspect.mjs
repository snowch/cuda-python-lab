import assert from 'node:assert/strict';
import {mkdir,mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {launchChromium,serveBuild} from '../../../tests/browser-support.mjs';
import {lessons} from '../../../src/course.mjs';
import {standaloneProgram} from '../../../src/host-program.mjs';

const [out,axe,baseline]=process.argv.slice(2);
const cleanup=[],matrix=[],zoom=[],runs=[];
const t={after:fn=>cleanup.unshift(fn),diagnostic:console.log};
const route='#lesson/tiled-transpose';
const comparisons=[[390,844],[820,1180]];
const settle=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
await mkdir(out,{recursive:true});

try{
  const url=await serveBuild(t);
  const base=await serveBuild(t,{directory:pathToFileURL(resolve(baseline)+'/')});
  const browser=await launchChromium(t);
  for(const [width,height] of [[320,740],...comparisons,[1024,768],[1440,960]]){
    for(const theme of ['light','dark']){
      const page=await browser.newPage({viewport:{width,height},hasTouch:true,colorScheme:theme,reducedMotion:'reduce'});
      const errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      const get=id=>page.locator('#'+id);
      const tile=(name,index)=>get('tile-'+name).locator(`[data-index="${index}"]`);
      const worked=get('tile-model').locator('.worked-example');
      const next=worked.locator('[data-next]'),prev=worked.locator('[data-prev]');
      const ownerReveal=get('tile-owner-check').locator('summary');
      const bankReveal=get('tile-bank-check').locator('summary');
      const capture=comparisons.some(([w])=>width===w);
      const snap=async (name,target,block='start')=>{
        await target.evaluate((el,block)=>el.scrollIntoView({block}),block);
        await settle(page);
        await page.screenshot({path:join(out,`${width}-${theme}-${name}.jpg`),type:'jpeg',quality:82});
      };
      if(capture){
        await page.goto(base+'#lesson/first-value');
        const first=page.locator('#walkthrough .worked-example');
        await first.locator('[data-next]').press('Enter');
        await snap('lesson1',first);
      }
      await page.goto(url+route);
      await ownerReveal.waitFor();
      assert.equal(await page.locator('.tiled-trace select').count(),1);
      assert.equal(await worked.locator('[data-next]').count(),1);
      assert.equal(await worked.locator('[data-prev]').count(),1);
      assert.ok(await get('tile-experiment').isVisible());
      assert.ok(await get('run').evaluate(el=>el.closest('.workbench-controls').previousElementSibling.matches('.prediction')));
      assert.equal(await get('tile-owner-check').evaluate(el=>el.open),false);
      assert.equal(await get('tile-bank-check').evaluate(el=>el.open),false);
      assert.equal(await worked.isVisible(),false);
      assert.equal(await get('tile-selected').isVisible(),false);
      assert.equal(await get('tile-input').getByRole('button').count(),0);
      assert.equal(await get('tile-pitches').isVisible(),false);
      assert.equal(await get('tile-bank-takeaway').isVisible(),false);
      assert.equal(await get('tile-bank-lanes').getByRole('button').count(),0);
      assert.equal(await get('prediction').inputValue(),'');
      if(capture){
        await snap('prediction',get('tile-title'));
        await snap('bank-prediction',get('tile-banks-title'));
      }
      async function reveal(summary,key,content){
        await summary.scrollIntoViewIfNeeded();
        await summary.focus();
        const y=await page.evaluate(()=>scrollY);
        await summary.press(key);
        await content.waitFor();
        assert.equal(await page.evaluate(()=>scrollY),y);
        assert.ok(await summary.evaluate(el=>el===document.activeElement));
      }
      await reveal(ownerReveal,'Enter',worked);
      const code=get('tile-code-panel');
      const activeCodeFits=panel=>{
        const r=panel.getBoundingClientRect();
        const active=[...panel.querySelectorAll('.current-line')];
        return active.length>0&&active.every(el=>{
          const a=el.getBoundingClientRect();
          return a.top>=r.top-1&&a.bottom<=r.bottom+1&&a.left>=r.left-1&&a.right<=r.right+1;
        });
      };
      await settle(page);
      assert.ok(await code.evaluate(activeCodeFits));
      async function step(button=next){
        await button.scrollIntoViewIfNeeded();
        await button.focus();
        const before=await get('tile-input').boundingBox(),pos=await button.boundingBox(),y=await page.evaluate(()=>scrollY);
        await button.press('Enter');
        assert.equal(await page.evaluate(()=>scrollY),y);
        assert.equal((await get('tile-input').boundingBox()).y,before.y);
        assert.equal((await button.boundingBox()).y,pos.y);
        assert.equal(await button.evaluate(el=>el===document.activeElement),true);
        assert.ok(await code.evaluate(activeCodeFits));
      }
      async function tap(tile){
        await tile.scrollIntoViewIfNeeded();
        const r=await tile.boundingBox(),y=await page.evaluate(()=>scrollY);
        await page.touchscreen.tap(r.x+r.width/2,r.y+r.height/2);
        assert.equal(await page.evaluate(()=>scrollY),y);
        assert.equal((await tile.boundingBox()).y,r.y);
        assert.equal(await tile.getAttribute('aria-pressed'),'true');
      }
      if(capture){
        await snap('load',code);
        await snap('input-and-shared',get('tile-input'),'center');
      }
      assert.equal(await get('tile-shared').getByRole('button',{disabled:true}).count(),8);
      await tile('input',16).press('ArrowRight');
      assert.equal(await tile('input',17).evaluate(el=>el===document.activeElement),true);
      assert.equal(await tile('shared',19).getAttribute('aria-pressed'),'true');
      await tap(tile('input',16));
      await step();
      assert.match(await get('tile-block-note').innerText(),/64 threads reach the barrier/);
      if(capture)await snap('barrier',code);
      await step();
      assert.equal(await tile('output',2).innerText(),'17');
      assert.match(await get('tile-selected').innerText(),/Loader \(0, 2\).*writer \(2, 0\).*out\[0, 2\]/);
      if(capture){
        await snap('write',code);
        await snap('square-output',get('tile-output'),'center');
      }
      await step(prev);
      assert.equal(await get('tile-count').innerText(),'2 / 3');
      assert.equal(await get('tile-pitches').isVisible(),false);
      await reveal(bankReveal,'Space',get('tile-pitches'));
      assert.equal(await get('tile-bank-write').innerText(),'Shared write (tile load)');
      assert.equal(await get('tile-bank-read').innerText(),'Transposed shared read');
      assert.match(await get('tile-pitch-8').innerText(),/16 banks · max 2/);
      assert.match(await get('tile-pitch-9').innerText(),/29 banks · max 2/);
      const takeaway=await get('tile-bank-takeaway').innerText();
      assert.match(takeaway,/29 banks instead of 16.*two distinct words per bank at either pitch/);
      assert.match(takeaway,/shared write, the maximum rises from one to two/);
      assert.match(takeaway,/does not by itself establish less contention or faster execution/);
      await tap(get('tile-pitch-8'));
      await tap(tile('bank-lanes',2));
      assert.match(await get('tile-bank-selected').innerText(),/word 16.*Bank 16.*2 distinct words/);
      await tap(tile('bank-groups',16));
      assert.equal(await get('tile-bank-lanes').locator('[aria-pressed=true]').count(),2);
      if(capture){
        await snap('actual-pitches',get('tile-pitches'),'center');
        await snap('bank-selection',get('tile-bank-selected'),'center');
      }
      await get('tile-bank-write').press('Enter');
      assert.match(await get('tile-pitch-8').innerText(),/32 banks · max 1/);
      assert.match(await get('tile-pitch-9').innerText(),/29 banks · max 2/);
      if(capture)await snap('write-pitches',get('tile-pitches'),'center');
      await get('tile-warp-1').press('Enter');
      assert.match(await get('tile-active-lanes').innerText(),/Warp 1 · 32\/32/);
      await get('case').selectOption('1');
      await tap(tile('blocks',3));
      assert.match(await get('tile-block-note').innerText(),/15 loads and 15 stores.*64 threads/);
      assert.match(await tile('shared',71).getAttribute('aria-label'),/Pad.*Unused/);
      assert.match(await tile('shared',70).getAttribute('aria-label'),/Unset/);
      await step();await step();
      await tap(tile('output',34));
      assert.equal(await tile('output',34).innerText(),'143');
      if(capture)await snap('edge-output',get('tile-output'),'center');
      await get('tile-warp-1').press('Enter');
      assert.match(await get('tile-active-lanes').innerText(),/Block \(1, 1\).*Warp 1 · 3\/32/);
      assert.equal(await get('tile-bank-lanes').locator('[data-guard=skip]').count(),29);
      if(capture)await snap('edge-banks',get('tile-active-lanes'),'center');

      assert.match(await get('tile-wide-summary').innerText(),/1 bank used.*32 distinct words/);
      if(capture)await snap('wide-32',get('tile-wide-title'));
      await tap(get('tile-wide-33'));
      assert.match(await get('tile-wide-summary').innerText(),/32 banks used.*1 distinct word/);
      assert.match(await get('tile-wide-takeaway').innerText(),/modeled maximum from 32 distinct words per bank to one/);
      if(capture)await snap('wide-33',get('tile-wide-title'));
      const geometry=await page.evaluate(()=>{
        const cells=[...document.querySelectorAll('.tile-grid button,#tile-bank-lanes button,#tile-bank-groups button')];
        return {root:document.documentElement.scrollWidth,minTileWidth:Math.min(...cells.map(x=>x.getBoundingClientRect().width)),
          clipped:cells.filter(x=>x.scrollWidth>x.clientWidth+1||x.scrollHeight>x.clientHeight+1).map(x=>x.textContent)};
      });
      assert.equal(geometry.root,width);
      assert.ok(geometry.minTileWidth>=24);
      assert.deepEqual(geometry.clipped,[]);
      await page.addScriptTag({path:axe});
      const violations=await page.evaluate(async()=>{
        const {violations}=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});
        return violations.map(({id,nodes})=>({id,targets:nodes.map(n=>n.target)}));
      });
      assert.deepEqual(violations,[]);
      assert.deepEqual(errors,[]);
      matrix.push({width,height,theme,geometry,violations,touch:true,keyboard:true,reducedMotion:true,focusAndLocalScroll:true,answersHiddenBeforeReveal:true});
      await page.close();
    }
  }

  const runPage=await browser.newPage({viewport:{width:390,height:844}});
  await runPage.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  await runPage.goto(url+route);
  const get=id=>runPage.locator('#'+id),editor=runPage.getByRole('textbox',{name:'Python program source'});
  async function edit(source){
    await editor.press('Control+a');await runPage.keyboard.insertText(source);
  }
  async function sourceFile(){
    await get('editor-tools').evaluate(el=>el.open=true);
    const d=runPage.waitForEvent('download');
    await get('download-source').click();
    const source=await readFile(await(await d).path(),'utf8');
    await get('editor-tools').evaluate(el=>el.open=false);
    return source;
  }
  async function run(name,fixture,source,printed){
    const {rows,cols}=fixture.scalars;
    const input=fixture.buffers.values.values;
    const expected=Array.from({length:cols},()=>Array(rows));
    input.forEach((value,i)=>{expected[i%cols][Math.floor(i/cols)]=value;});
    assert.equal(await sourceFile(),source);
    await get('run').click();
    await get('run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});
    const output=await get('run-output').innerText();
    const [matrix,value]=output.split('\n');
    assert.deepEqual(JSON.parse(matrix.slice(6)),expected);
    assert.equal(value===undefined?undefined:Number(value),printed?expected[0][2]:undefined);
    const interpretation=await get('tile-observed').innerText();
    assert.match(interpretation,/matches the CPU transpose/);
    const ptx=await get('ptx-output').textContent();
    assert.match(ptx,/\bbar\.sync\b/);
    runs.push({name,caseId:fixture.id,source,output,ptx,expected,interpretation});
    if(name==='square-printed'||name==='edge-padded')for(const [width,height] of comparisons)for(const theme of ['light','dark']){
      await runPage.setViewportSize({width,height});
      await runPage.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
      await get('console-title').evaluate(el=>el.scrollIntoView({block:'start'}));
      await settle(runPage);
      await runPage.screenshot({path:join(out,`${width}-${theme}-${name}-console.jpg`),type:'jpeg',quality:82});
    }
  }
  const kernel=await readFile(new URL('../../../src/kernels/tiled-transpose.py',import.meta.url),'utf8');
  const [square,edge]=lessons['tiled-transpose'].cases;
  const squareSource=standaloneProgram(kernel,square),edgeSource=standaloneProgram(kernel,edge);
  await get('prediction').fill('The extra line will print 17.');
  await run('square-starter',square,squareSource,false);
  const printed=squareSource.replace('    return result','    print(result[0, 2])\n    return result');
  await edit(printed);
  assert.equal(await get('tile-observed').isVisible(),false);
  assert.match(await get('run-status').innerText(),/Previous run/);
  await run('square-printed',square,printed,true);
  const unpadded=printed.replace('PADDING = 1','PADDING = 0');
  await edit(unpadded);
  assert.match(await get('tile-identity').innerText(),/PADDING = 0/);
  await run('square-unpadded',square,unpadded,true);
  await get('case').selectOption('1');
  assert.equal(await get('tile-observed').isVisible(),false);
  await get('editor-tools').evaluate(el=>el.open=true);
  await get('restore').click();
  await run('edge-padded',edge,edgeSource,false);
  const edgeUnpadded=edgeSource.replace('PADDING = 1','PADDING = 0');
  await edit(edgeUnpadded);
  await run('edge-unpadded',edge,edgeUnpadded,false);
  await runPage.close();

  const profile=await mkdtemp(join(tmpdir(),'cuda76-zoom-'));
  cleanup.unshift(()=>rm(profile,{recursive:true,force:true}));
  const context=await chromium.launchPersistentContext(profile,{headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,viewport:null,args:['--window-size=1440,960']});
  cleanup.unshift(()=>context.close());
  const settings=await context.newPage();
  await settings.goto('chrome://settings/appearance');
  await settings.evaluate(()=>chrome.settingsPrivate.setDefaultZoom(2));
  for(const theme of ['light','dark']){
    const page=await context.newPage();
    await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
    await page.goto(url+route);await page.waitForFunction(()=>devicePixelRatio===2);
    await page.locator('#tile-owner-check summary').press('Enter');
    await page.locator('#tile-model [data-next]').press('Enter');
    const geometry=await page.evaluate(()=>({width:document.documentElement.clientWidth,content:document.documentElement.scrollWidth,scale:devicePixelRatio}));
    assert.equal(geometry.width,geometry.content);
    zoom.push({theme,...geometry});
    await page.locator('#tile-input').evaluate(el=>{
      el.scrollIntoView({block:'center'});
      window.scrollBy(0,-28);
    });
    await settle(page);await page.bringToFront();
    const cdp=await context.newCDPSession(page);
    const shot=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:82,fromSurface:false});
    await writeFile(join(out,`200-percent-${theme}.jpg`),Buffer.from(shot.data,'base64'));
    await cdp.detach();await page.close();
  }
  console.log('Verified ten rendered transpose journeys, five genuine simulator runs, and native 200% zoom in both themes.');
}finally{
  const release=JSON.parse(await readFile(new URL('../../../dist/release.json',import.meta.url)));
  await writeFile(join(out,'rendered.json'),JSON.stringify({commit:release.commit,matrix,zoom,runs},null,2)+'\n');
  for(const fn of cleanup)await fn();
}
