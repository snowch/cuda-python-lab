import assert from 'node:assert/strict';
import {mkdir,mkdtemp,readFile,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {chromium} from 'playwright-core';
import {launchChromium,serveBuild} from '../../../tests/browser-support.mjs';
import {lessons} from '../../../src/course.mjs';
import {variant} from '../../../src/guided-experiments.mjs';
import {standaloneProgram} from '../../../src/host-program.mjs';

const [out,axe,baseline]=process.argv.slice(2);
const clean=[],matrix=[],zoom=[],runs=[];
const harness={after:fn=>clean.unshift(fn),diagnostic:console.log};
const route='#lesson/softmax';
const sizes=[[320,740],[390,844],[820,1180],[1024,768],[1440,960]],themes=['light','dark'];
const settle=page=>page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
const get=(page,id)=>page.locator('#'+id);
const cell=(page,group,index)=>get(page,'soft-'+group).locator(`[data-index="${index}"]`);
const summary=page=>get(page,'soft-reveal').locator(':scope > summary');
const code=page=>get(page,'soft-code-panel');
const next=page=>get(page,'soft-reveal').locator('[data-next]');
const activeFits=panel=>{
  const r=panel.getBoundingClientRect(),lines=[...panel.querySelectorAll('.current-line')];
  return lines.length>0&&lines.every(el=>{
    const a=el.getBoundingClientRect();
    return a.top>=r.top-1&&a.bottom<=r.bottom+1&&a.left>=r.left-1&&a.right<=r.right+1;
  });
};
const geometry=page=>page.evaluate(()=>{
  const cells=[...document.querySelectorAll('.soft-grid button,.soft-table th,.soft-table td')];
  const visible=cells.filter(el=>el.checkVisibility());
  const buttons=visible.filter(el=>el.tagName==='BUTTON');
  return {root:document.documentElement.scrollWidth,minTarget:Math.min(...buttons.map(el=>el.getBoundingClientRect().width)),
    clipped:visible.filter(el=>el.scrollWidth>el.clientWidth+1||el.scrollHeight>el.clientHeight+1).map(el=>el.textContent)};
});
await mkdir(out,{recursive:true});

try{
  const origin=await serveBuild(harness);
  const base=await serveBuild(harness,{directory:pathToFileURL(resolve(baseline)+'/')});
  const browser=await launchChromium(harness);
  for(const [width,height] of sizes)for(const theme of themes){
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,colorScheme:theme,reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    const captures=[390,820].includes(width);
    async function checkGeometry(){
      const record=await geometry(page);
      assert.equal(record.root,width);
      assert.ok(record.minTarget>=24);
      assert.deepEqual(record.clipped,[]);
      return record;
    }
    async function snap(name,target,block='center'){
      if(!captures)return;
      await target.evaluate((el,block)=>el.scrollIntoView({block}),block);
      await settle(page);
      await page.screenshot({path:join(out,`${width}-${theme}-${name}.jpg`),type:'jpeg',quality:82});
    }
    async function checkPrediction(){
      const rule=get(page,'soft-shift-rule');
      assert.ok(await rule.isVisible());
      assert.match(await rule.innerText(),/subtracts the largest score.*exp\(0\) = 1/);
      assert.equal(await rule.evaluate(el=>el.nextElementSibling.id),'soft-question');
      assert.equal(await get(page,'soft-normalization').isVisible(),false);
      assert.equal(await get(page,'soft-probabilities').isVisible(),false);
    }
    if(captures){
      await page.goto(base+'#lesson/first-value');
      const worked=page.locator('#walkthrough .worked-example');
      await worked.locator('[data-next]').press('Enter');
      await snap('lesson1',worked,'start');
    }
    await page.goto(origin+route);
    await summary(page).waitFor();
    await checkPrediction();
    assert.equal(await get(page,'soft-scratch').getByRole('button').count(),0);
    assert.equal(await get(page,'prediction').inputValue(),'');
    assert.ok(await get(page,'run').isVisible());
    assert.equal(await page.locator('.softmax-trace select').count(),1);
    assert.equal(await page.locator('#soft-reveal [data-next], #soft-reveal [data-prev]').count(),2);
    const fresh=await checkGeometry();
    await snap('prediction',get(page,'soft-shift-rule'));
    await summary(page).scrollIntoViewIfNeeded();
    await summary(page).focus();
    const startY=await page.evaluate(()=>scrollY);
    await summary(page).press('Enter');
    assert.equal(await page.evaluate(()=>scrollY),startY);
    assert.ok(await summary(page).evaluate(el=>el===document.activeElement));
    await settle(page);
    assert.ok(await code(page).evaluate(activeFits));
    assert.match(await get(page,'soft-normalization').innerText(),/maximum 1000.*Denominator 2.4177.*0.41362/);
    await snap('normalize',get(page,'soft-normalization'));
    await snap('lane-maxima',code(page),'start');

    async function step(){
      const button=next(page);
      await button.scrollIntoViewIfNeeded();
      await button.focus();
      const y=await page.evaluate(()=>scrollY),pos=await get(page,'soft-lanes').boundingBox();
      await button.press('Enter');
      assert.equal(await page.evaluate(()=>scrollY),y);
      assert.equal((await get(page,'soft-lanes').boundingBox()).y,pos.y);
      assert.ok(await button.evaluate(el=>el===document.activeElement));
      assert.ok(await code(page).evaluate(activeFits));
      await checkGeometry();
    }
    async function tap(button){
      await button.evaluate(el=>el.scrollIntoView({block:'center'}));
      await settle(page);
      assert.ok(await button.evaluate(el=>{
        const r=el.getBoundingClientRect();
        return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest('button')===el;
      }));
      const box=await button.boundingBox();
      await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
      assert.equal(await button.getAttribute('aria-pressed'),'true');
      assert.ok(await button.evaluate(el=>el===document.activeElement));
    }
    await step();
    await tap(cell(page,'scratch',0));
    assert.match(await get(page,'soft-scratch-note').innerText(),/compares with slot 16.*−Inf/);
    assert.equal(await cell(page,'scratch',16).getAttribute('data-partner'),'true');
    await snap('max-tree',get(page,'soft-scratch-note'));
    for(let i=0;i<5;i++)await step();
    assert.equal(await get(page,'soft-count').innerText(),'7 / 14');
    assert.match(await get(page,'soft-scratch-note').innerText(),/row_max = 1000 privately.*extra barrier/);
    await snap('capture-barrier',code(page),'start');
    await tap(cell(page,'lanes',8));
    await step();
    assert.match(await get(page,'soft-scratch-note').innerText(),/Slot 8 goes from −Inf to 0/);
    await snap('overwrite',get(page,'soft-scratch-note'));
    await tap(cell(page,'lanes',0));
    await step();
    assert.match(await get(page,'soft-stage').innerText(),/denominator · distance 16/);
    assert.match(await get(page,'soft-scratch-note').innerText(),/adds slot 16/);
    await snap('sum-tree',get(page,'soft-scratch-note'));
    for(let i=0;i<5;i++)await step();
    assert.match(await get(page,'soft-scratch-note').innerText(),/denominator is ready.*recomputes/);
    await snap('division',code(page),'start');
    await cell(page,'rows',1).press('Enter');
    assert.match(await get(page,'soft-normalization').innerText(),/maximum −1000/);
    await get(page,'soft-raw-comparison').locator('summary').press('Space');
    assert.match(await get(page,'soft-raw').innerText(),/denominator is 0.*quotient is NaN/);
    await snap('negative-raw',get(page,'soft-raw'));
    const extreme=await checkGeometry();

    await summary(page).press('Enter');
    await get(page,'case').selectOption('1');
    await checkPrediction();
    await snap('wide-prediction',get(page,'soft-shift-rule'));
    await summary(page).press('Enter');
    await cell(page,'columns',0).press('End');
    assert.ok(await cell(page,'columns',36).evaluate(el=>el===document.activeElement));
    assert.match(await get(page,'soft-lane-note').innerText(),/Lane 4 visits columns 4 and 36/);
    await tap(cell(page,'lanes',0));
    assert.match(await get(page,'soft-lane-note').innerText(),/Lane 0 visits columns 0 and 32/);
    await snap('wide-lanes',get(page,'soft-lanes'));
    await snap('wide-visits',get(page,'soft-lane-note'));
    const wide=await checkGeometry();
    for(let i=0;i<13;i++){
      await step();
      if(i===7)await snap('wide-sum',get(page,'soft-scratch-note'));
    }
    await page.addScriptTag({path:axe});
    const violations=await page.evaluate(async()=>{
      const {violations}=await axe.run(document,{runOnly:{type:'tag',values:['wcag2a','wcag2aa','wcag21a','wcag21aa']}});
      return violations.map(({id,nodes})=>({id,targets:nodes.map(node=>node.target)}));
    });
    assert.deepEqual(violations,[]);
    assert.deepEqual(errors,[]);
    matrix.push({width,height,theme,fresh,extreme,wide,violations,stageGeometry:true,shiftRuleBeforePrediction:true,predictionHidden:true,localFocus:true,keyboard:true,touch:true,reducedMotion:true});
    await page.close();
  }

  const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  await page.goto(origin+route);
  const editor=page.getByRole('textbox',{name:'Python program source'});
  await editor.waitFor();
  const kernel=await readFile(new URL('../../../src/kernels/softmax.py',import.meta.url),'utf8');
  const cases=lessons.softmax.cases;
  const plans=[
    {name:'extreme-stable',index:0,edits:[]},
    {name:'extreme-sums',index:0,edits:['sumRows']},
    {name:'unshifted-finite',index:0,edits:['sumRows','unshift','finite']},
    {name:'wide-restored',index:1,edits:[]},
  ];
  for(const {name,index,edits} of plans){
    const fixture=cases[index],{rows,cols}=fixture.scalars;
    const source=variant(standaloneProgram(kernel,fixture),edits);
    if(index){
      await get(page,'case').selectOption(String(index));
      await get(page,'editor-tools').evaluate(el=>el.open=true);
      await get(page,'restore').click();
    } else if(edits.length) {
      await editor.press('Control+a');await page.keyboard.insertText(source);
    }
    if(runs.length)assert.equal(await get(page,'soft-observed').isVisible(),false);
    if(name==='unshifted-finite'){
      await get(page,'soft-identity').filter({hasText:'Unshifted Python is open'}).waitFor();
      assert.equal(await get(page,'soft-model').isVisible(),false);
    } else await get(page,'soft-model').waitFor({state:'visible'});
    await get(page,'editor-tools').evaluate(el=>el.open=true);
    const [download]=await Promise.all([page.waitForEvent('download'),get(page,'download-source').click()]);
    assert.equal(await readFile(await download.path(),'utf8'),source);
    await get(page,'editor-tools').evaluate(el=>el.open=false);
    await get(page,'run').click();
    await get(page,'run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});
    const stdout=await get(page,'run-output').innerText();
    const [first,...extra]=stdout.split('\n');
    const reference=Array.from({length:rows},(_,row)=>{
      const scores=fixture.buffers.values.values.slice(row*cols,(row+1)*cols);
      const peak=scores.reduce((a,b)=>a>b?a:b);
      const exp=scores.map(value=>Math.E**(value-peak));
      const denominator=exp.reduce((a,b)=>a+b,0);
      return exp.map(value=>value/denominator);
    });
    const actual=JSON.parse(first.slice(6).replace(/\bnan\b/g,'"NaN"'));
    assert.equal(actual.length,rows);
    assert.ok(actual.every(row=>row.length===cols));
    assert.ok(source.includes(`np.zeros((${rows}, ${cols}), dtype=np.float32)`));
    const observation=await get(page,'soft-observed').innerText();
    if(edits.includes('unshift')){
      assert.deepEqual(actual,[['NaN','NaN','NaN','NaN',0],Array(5).fill('NaN')]);
      assert.deepEqual(extra,['[nan nan]','False']);
      assert.match(observation,/9 nonfinite probabilities.*False/);
    } else {
      actual.forEach((row,i)=>{
        assert.ok(Math.abs(row.reduce((a,b)=>a+b,0)-1)<=2e-6);
        row.forEach((value,j)=>assert.ok(Number.isFinite(value)&&value>=0&&Math.abs(value-reference[i][j])<=2e-7+2e-6*reference[i][j]));
      });
      if(index===0){
        assert.equal(actual[0][0],actual[0][2]);
        assert.equal(actual[0][4],0);
        assert.equal(actual[1][2],actual[1][3]);
      }
      if(edits.includes('sumRows')){
        const sums=extra[0].slice(1,-1).trim().split(/\s+/).map(Number);
        assert.equal(sums.length,2);
        assert.ok(sums.every(sum=>Math.abs(sum-1)<=2e-6));
      } else assert.deepEqual(extra,[]);
      assert.match(observation,/match the CPU reference/);
    }
    const ptx=await get(page,'ptx-output').textContent();
    assert.ok((ptx.match(/\bbar\.sync\b/g)||[]).length>=5);
    const prediction=await get(page,'prediction-prompt').innerText();
    runs.push({name,source,stdout,ptx,reference,shape:[rows,cols],outputType:'float32',observation,prediction,
      nonfinite:actual.flat().filter(value=>typeof value!=='number')});
    if(name==='unshifted-finite'||name==='wide-restored')for(const [width,height] of sizes.filter(([w])=>[390,820].includes(w)))for(const theme of themes){
      await page.setViewportSize({width,height});
      await page.emulateMedia({colorScheme:theme,reducedMotion:'reduce'});
      await get(page,'console-title').evaluate(el=>el.scrollIntoView({block:'start'}));
      await settle(page);
      await page.screenshot({path:join(out,`${width}-${theme}-${name}-console.jpg`),type:'jpeg',quality:82});
    }
  }
  await page.close();

  const profile=await mkdtemp(join(tmpdir(),'cuda80-zoom-'));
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
    await summary(page).press('Enter');
    for(let i=0;i<6;i++)await next(page).press('Enter');
    const g=await page.evaluate(()=>({width:document.documentElement.clientWidth,content:document.documentElement.scrollWidth,scale:devicePixelRatio}));
    assert.equal(g.width,g.content);
    assert.ok(await code(page).evaluate(activeFits));
    zoom.push({theme,...g});
    await get(page,'soft-stage').evaluate(el=>el.scrollIntoView({block:'center'}));
    await settle(page);await page.bringToFront();
    const cdp=await context.newCDPSession(page);
    const shot=await cdp.send('Page.captureScreenshot',{format:'jpeg',quality:82,fromSurface:false});
    await writeFile(join(out,`200-percent-${theme}.jpg`),Buffer.from(shot.data,'base64'));
    await cdp.detach();await page.close();
  }
  console.log('Verified ten rendered softmax journeys, four real simulator runs, and native 200% zoom in both themes.');
}finally{
  const release=JSON.parse(await readFile(new URL('../../../dist/release.json',import.meta.url)));
  await writeFile(join(out,'rendered.json'),JSON.stringify({commit:release.commit,matrix,zoom,runs},null,2)+'\n');
  for(const done of clean)await done();
}
