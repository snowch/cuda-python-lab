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
const clean=[],matrix=[],zoom=[],runs=[];
const harness={after:fn=>clean.unshift(fn),diagnostic:console.log};
const route='#lesson/matmul';
const sizes=[[320,740],[390,844],[820,1180],[1024,768],[1440,960]];
const themes=['light','dark'];
const settle=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
const get=(page,id)=>page.locator('#'+id);
const cell=(page,group,index)=>get(page,'mat-'+group).locator(`[data-index="${index}"]`);
const summary=page=>get(page,'mat-reveal').locator('summary');
const code=page=>get(page,'mat-code-panel');
const next=page=>get(page,'mat-reveal').locator('[data-next]');
const activeFits=panel=>{
  const r=panel.getBoundingClientRect();
  const lines=[...panel.querySelectorAll('.current-line')];
  return lines.length>0&&lines.every(el=>{
    const a=el.getBoundingClientRect();
    return a.top>=r.top-1&&a.bottom<=r.bottom+1&&a.left>=r.left-1&&a.right<=r.right+1;
  });
};
await mkdir(out,{recursive:true});

try {
  const origin=await serveBuild(harness);
  const base=await serveBuild(harness,{directory:pathToFileURL(resolve(baseline)+'/')});
  const browser=await launchChromium(harness);
  for(const [width,height] of sizes)for(const theme of themes){
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,colorScheme:theme,reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    const capture=[390,820].includes(width);
    const snap=async (name,target,block='center')=>{
      if(!capture)return;
      await target.evaluate((el,block)=>el.scrollIntoView({block}),block);
      await settle(page);
      await page.screenshot({path:join(out,`${width}-${theme}-${name}.jpg`),type:'jpeg',quality:82});
    };
    if(capture){
      await page.goto(base+'#lesson/first-value');
      const reference=page.locator('#walkthrough .worked-example');
      await reference.locator('[data-next]').press('Enter');
      await snap('lesson1',reference,'start');
    }
    await page.goto(origin+route);
    await summary(page).waitFor();
    assert.equal(await get(page,'mat-dot-terms').isVisible(),false);
    assert.equal(await get(page,'mat-threads').getByRole('button').count(),0);
    assert.equal(await get(page,'prediction').inputValue(),'');
    assert.ok(await get(page,'run').isVisible());
    assert.equal(await page.locator('.matmul-trace select').count(),1);
    assert.equal(await page.locator('#mat-reveal [data-next], #mat-reveal [data-prev]').count(),2);
    await snap('prediction-question',get(page,'mat-question'));
    await snap('prediction',summary(page));
    await summary(page).scrollIntoViewIfNeeded();
    await summary(page).focus();
    const initial=await page.evaluate(()=>scrollY);
    await summary(page).press('Enter');
    assert.equal(await page.evaluate(()=>scrollY),initial);
    assert.ok(await summary(page).evaluate(el=>el===document.activeElement));
    await settle(page);
    assert.ok(await code(page).evaluate(activeFits));
    assert.match(await get(page,'mat-dot').innerText(),/out\[0, 0\] = 4/);
    assert.equal(await get(page,'mat-a-input').locator('[data-match=true]').count(),6);
    assert.equal(await get(page,'mat-b-input').locator('[data-match=true]').count(),6);
    await snap('dot',get(page,'mat-dot'));
    await snap('stage',code(page),'start');

    async function step(){
      const button=next(page);
      await button.scrollIntoViewIfNeeded();
      await button.focus();
      const y=await page.evaluate(()=>scrollY),grid=await get(page,'mat-threads').boundingBox();
      await button.press('Enter');
      assert.equal(await page.evaluate(()=>scrollY),y);
      assert.equal((await get(page,'mat-threads').boundingBox()).y,grid.y);
      assert.ok(await button.evaluate(el=>el===document.activeElement));
      assert.ok(await code(page).evaluate(activeFits));
    }
    async function tap(button){
      await button.scrollIntoViewIfNeeded();
      const box=await button.boundingBox(),y=await page.evaluate(()=>scrollY);
      await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
      assert.equal(await page.evaluate(()=>scrollY),y);
      assert.equal(await button.getAttribute('aria-pressed'),'true');
    }
    await step();
    await snap('first-barrier',code(page),'start');
    await step();
    assert.match(await get(page,'mat-total').innerText(),/After four additions −1.5/);
    await snap('pass1',get(page,'mat-total'));
    await step();
    await snap('second-barrier',code(page),'start');
    await step();
    await cell(page,'outputs',0).press('End');
    assert.ok(await cell(page,'outputs',34).evaluate(el=>el===document.activeElement));
    assert.match(await get(page,'mat-dot').innerText(),/out\[4, 6\] = 6.5/);
    assert.match(await get(page,'mat-block').innerText(),/Block \(1, 1\).*pass 2 of 2.*16 threads/);
    await tap(cell(page,'a-shared',2));
    assert.match(await get(page,'mat-slot').innerText(),/A\[4, 6\] is outside.*writes zero/);
    assert.equal(await cell(page,'a-shared',2).innerText(),'0 pad');
    assert.equal(await get(page,'mat-threads').locator('[aria-pressed=true]').count(),4);
    assert.equal(await get(page,'mat-threads').locator('[aria-pressed=true][data-padded=true]').count(),1);
    await snap('edge-padding',get(page,'mat-slot'));
    await tap(cell(page,'b-shared',2));
    assert.match(await get(page,'mat-slot').innerText(),/Thread \(2, 0\) writes shared B\[0, 2\].*\(2, 0\), \(2, 1\), \(2, 2\), \(2, 3\)/);
    assert.equal(await get(page,'mat-threads').locator('[aria-pressed=true][data-padded=true]').count(),3);
    await snap('reuse',get(page,'mat-slot'));
    await step();await step();
    assert.match(await get(page,'mat-total').innerText(),/before this pass 12.5.*After four additions 6.5/);
    await snap('pass2',get(page,'mat-total'));
    await step();await step();
    assert.match(await get(page,'mat-total').innerText(),/Stores 6.5 at out\[4, 6\]/);
    await tap(cell(page,'threads',6));
    assert.match(await get(page,'mat-total').innerText(),/Skips out\[5, 6\]/);
    await snap('skipped-store',get(page,'mat-total'));

    await get(page,'case').selectOption('1');
    assert.equal(await get(page,'mat-count').innerText(),'1 / 5');
    assert.match(await get(page,'mat-counts').getByRole('row',{name:/Valid global input reads/}).innerText(),/128\s+32/);
    await snap('counts',get(page,'mat-counts'));
    const geometry=await page.evaluate(()=>{
      const cells=[...document.querySelectorAll('.mat-grid button,.mat-grid span,.mat-table th,.mat-table td')];
      const buttonWidths=cells.filter(el=>el.tagName==='BUTTON').map(el=>el.getBoundingClientRect().width);
      return {root:document.documentElement.scrollWidth,minTarget:Math.min(...buttonWidths),
        clipped:cells.filter(el=>el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1).map(el=>el.textContent)};
    });
    assert.equal(geometry.root,width);
    assert.ok(geometry.minTarget>=24);
    assert.deepEqual(geometry.clipped,[]);
    await page.addScriptTag({path:axe});
    const violations=await page.evaluate(async()=>{
      const {violations}=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});
      return violations.map(({id,nodes})=>({id,targets:nodes.map(node=>node.target)}));
    });
    assert.deepEqual(violations,[]);
    assert.deepEqual(errors,[]);
    matrix.push({width,height,theme,geometry,violations,predictionHidden:true,localFocus:true,keyboard:true,touch:true,reducedMotion:true});
    await page.close();
  }

  const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  await page.goto(origin+route);
  const editor=page.getByRole('textbox',{name:'Python program source'});
  const kernel=await readFile(new URL('../../../src/kernels/matmul.py',import.meta.url),'utf8');
  const cases=lessons.matmul.cases;
  const printed=(source,[r,c])=>source.replace('    return result',`    print(result[${r}, ${c}])\n    return result`);
  const plans=[[0,null],[0,[0,0]],[0,[4,6]],[1,null],[1,[0,0]]];
  for(const [caseIndex,coordinate] of plans){
    if(await get(page,'case').inputValue()!==String(caseIndex))await get(page,'case').selectOption(String(caseIndex));
    const fixture=cases[caseIndex],{m,n,k}=fixture.scalars;
    const starter=standaloneProgram(kernel,fixture);
    const source=coordinate?printed(starter,coordinate):starter;
    await editor.press('Control+a');await page.keyboard.insertText(source);
    if(runs.length)assert.equal(await get(page,'mat-observed').isVisible(),false);
    await get(page,'editor-tools').evaluate(el=>el.open=true);
    const [download]=await Promise.all([page.waitForEvent('download'),get(page,'download-source').click()]);
    assert.equal(await readFile(await download.path(),'utf8'),source);
    await get(page,'editor-tools').evaluate(el=>el.open=false);
    await get(page,'run').click();
    await get(page,'run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});
    const output=await get(page,'run-output').innerText();
    const [first,value,...extra]=output.split('\n');
    const reference=Array.from({length:m},(_,row)=>Array.from({length:n},(_,col)=>{
      let sum=0;
      for(let i=0;i<k;i++)sum+=((row*k+i)%7-2)*(((i*n+col)%5+1)/2);
      return sum;
    }));
    const actual=JSON.parse(first.slice(6));
    assert.deepEqual(actual,reference);
    assert.deepEqual(extra,[]);
    assert.equal(value===undefined?undefined:Number(value),coordinate?reference[coordinate[0]][coordinate[1]]:undefined);
    assert.ok(source.includes(`np.zeros((${m}, ${n}), dtype=np.float32)`));
    const ptx=await get(page,'ptx-output').textContent();
    assert.ok((ptx.match(/\bbar\.sync\b/g)||[]).length>=2);
    assert.match(ptx,/\b(?:fma|mul|add)\.(?:rn\.)?f32\b/);
    const observation=await get(page,'mat-observed').innerText();
    assert.match(observation,/matches the CPU product/);
    const name=fixture.id+(coordinate?'-'+coordinate.join(''):'-starter');
    runs.push({name,source,output,ptx,reference,shape:[m,n],outputType:'float32',observation});
    if(name==='rectangular-46'||name==='square-starter')for(const [width,height] of sizes.filter(([w])=>[390,820].includes(w)))for(const theme of themes){
      await page.setViewportSize({width,height});
      await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
      await get(page,'console-title').evaluate(el=>el.scrollIntoView({block:'start'}));
      await settle(page);
      await page.screenshot({path:join(out,`${width}-${theme}-${name}-console.jpg`),type:'jpeg',quality:82});
    }
  }
  await page.close();

  const profile=await mkdtemp(join(tmpdir(),'cuda78-zoom-'));
  clean.unshift(()=>rm(profile,{recursive:true,force:true}));
  const context=await chromium.launchPersistentContext(profile,{headless:true,executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH,viewport:null,args:['--window-size=1440,960']});
  clean.unshift(()=>context.close());
  const settings=await context.newPage();
  await settings.goto('chrome://settings/appearance');
  await settings.evaluate(()=>chrome.settingsPrivate.setDefaultZoom(2));
  for(const theme of themes){
    const page=await context.newPage();
    await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
    await page.goto(origin+route);await page.waitForFunction(()=>devicePixelRatio===2);
    await summary(page).press('Enter');await next(page).press('Enter');
    const geometry=await page.evaluate(()=>({width:document.documentElement.clientWidth,content:document.documentElement.scrollWidth,scale:devicePixelRatio}));
    assert.equal(geometry.width,geometry.content);
    assert.ok(await code(page).evaluate(activeFits));
    zoom.push({theme,...geometry});
    await get(page,'mat-stage').evaluate(el=>el.scrollIntoView({block:'center'}));
    await settle(page);await page.bringToFront();
    const cdp=await context.newCDPSession(page);
    const shot=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:82,fromSurface:false});
    await writeFile(join(out,`200-percent-${theme}.jpg`),Buffer.from(shot.data,'base64'));
    await cdp.detach();await page.close();
  }
  console.log('Verified ten rendered matmul journeys, five real simulator runs, and native 200% zoom in both themes.');
} finally {
  const release=JSON.parse(await readFile(new URL('../../../dist/release.json',import.meta.url)));
  await writeFile(join(out,'rendered.json'),JSON.stringify({commit:release.commit,matrix,zoom,runs},null,2)+'\n');
  for(const done of clean)await done();
}
