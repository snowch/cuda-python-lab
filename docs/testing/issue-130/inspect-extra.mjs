import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {serveBuild,launchChromium} from '../../../tests/browser-support.mjs';
const directory=process.env.CUDA130_EVIDENCE;
const cleanup=[],records=[];
const t={after:fn=>cleanup.unshift(fn),diagnostic:console.log};
try{
  const base=await serveBuild(t),browser=await launchChromium(t);
  for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
    const page=await browser.newPage({viewport:{width,height:900},colorScheme:theme,hasTouch:true,reducedMotion:'reduce'});
    await page.goto(base+'#compiler');
    const definition=page.locator('main p').filter({hasText:'virtual GPU instruction representation'}).first();
    await definition.waitFor();
    const compiler=await page.evaluate(()=>{
      const figure=document.querySelector('.compiler-pipeline');
      const prior=figure.previousElementSibling;
      return {root:document.documentElement.scrollWidth,definition:prior.textContent,
        before:prior.getBoundingClientRect().bottom<=figure.getBoundingClientRect().top,
        text:figure.innerText};
    });
    assert.equal(compiler.root,width);assert.ok(compiler.before);assert.match(compiler.definition,/Parallel Thread Execution/);
    records.push({slug:'compiler',width,theme,...compiler});
    if(width===320||width===820){await definition.evaluate(el=>el.scrollIntoView({block:'center'}));await page.screenshot({path:join(directory,`${width}-${theme}-compiler-definition.jpg`),type:'jpeg',quality:72});}
    await page.goto(base+'#lesson/precision');
    const tie=page.locator('#precision-model p').filter({hasText:'11 rounds to 12'});
    await tie.waitFor();
    assert.match(await tie.innerText(),/Both endpoints are even decimal integers/);
    const order=await tie.evaluate(el=>el.getBoundingClientRect().bottom<=document.querySelector('#precision-threads').getBoundingClientRect().top);
    assert.ok(order);
    records.push({slug:'precision',width,theme,tie:await tie.innerText(),beforeThreadSelection:order});
    if(width===320||width===820){await tie.evaluate(el=>el.scrollIntoView({block:'center'}));await page.screenshot({path:join(directory,`${width}-${theme}-precision-tie.jpg`),type:'jpeg',quality:72});}
    await page.goto(base+'#lesson/sync-debug');
    const recording=page.locator('#walkthrough');await recording.locator('summary').first().click();
    const note=recording.locator('p').first();assert.match(await note.innerText(),/missing producer even if the barrier releases/);
    const captionSrc=await recording.locator('track').getAttribute('src');
    const response=await page.request.get(captionSrc);
    assert.equal(response.status(),200);const captions=await response.text();
    assert.match(captions,/WEBVTT/);
    records.push({slug:'sync-debug',width,theme,note:await note.innerText(),captionStatus:response.status(),captionSource:captionSrc});
    if(width===390||width===820){await note.evaluate(el=>el.scrollIntoView({block:'center'}));await page.screenshot({path:join(directory,`${width}-${theme}-sync-recording-note.jpg`),type:'jpeg',quality:72});}
    await page.close();
  }
  await writeFile(join(directory,'supplemental-layout.json'),JSON.stringify(records,null,2));
  console.log('Verified',records.length,'rendered compiler, tie-rule and recording states.');
}finally{for(const fn of cleanup)await fn();}
