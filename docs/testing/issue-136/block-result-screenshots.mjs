// Separate actual run to capture the block-choice Console/assessment rather
// than the long worksheet section in the primary full-height screenshots.
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFile,writeFile} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import assert from 'node:assert/strict';
const {serveBuild,launchChromium}=await import(pathToFileURL(resolve('tests/browser-support.mjs')));
const {freshRun}=await import(pathToFileURL(resolve('tests/compact-experiment-support.mjs')));
const {masteryLessons}=await import(pathToFileURL(resolve('dist/mastery-catalog.mjs')));
const {evaluateMastery}=await import(pathToFileURL(resolve('src/mastery.mjs')));
const dir=process.env.CUDA136_EVIDENCE,rows=JSON.parse(await readFile(join(dir,'runs.json'),'utf8')),slug='mastery-block-choice';
const prior=rows.find(r=>r.slug===slug&&r.label==='independent-correct'),l=masteryLessons[slug],index=l.cases.findIndex(f=>f.challenge),f=l.cases[index];
const hooks=[],t={after:f=>hooks.push(f),diagnostic:console.log};
const base=await serveBuild(t),browser=await launchChromium(t);
try{
  const page=await browser.newPage({viewport:{width:390,height:900},hasTouch:true,reducedMotion:'reduce'});
  await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  await page.goto(base+'#lesson/'+slug);await page.locator('#case').selectOption(String(index));
  const editor=page.getByRole('textbox',{name:'Python program source'});await editor.press('Control+a');await page.keyboard.insertText(prior.result.source);
  await page.locator('#work-status').filter({hasText:'Learner work saved'}).waitFor();
  const report=await freshRun(page,slug,index,f,prior.result.source),a=evaluateMastery(slug,f,prior.result.source,report.result);
  assert.equal(a.passed,true);assert.deepEqual(a.fields,f.oracle);assert.ok(!rows.some(r=>r.result.runId===report.result.runId));
  const hash=createHash('sha256').update(report.result.source).digest('hex');assert.equal(hash,prior.sourceSha256);
  for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
    await page.setViewportSize({width,height:900});await page.emulateMedia({colorScheme:theme});
    await page.locator('#mastery-verdict').evaluate(e=>e.scrollIntoView({block:'center'}));
    await page.screenshot({path:join(dir,`${width}-${theme}-mastery-block-choice-actual.jpg`),type:'jpeg',quality:73});
  }
  await writeFile(join(dir,'supplemental-block-run.json'),JSON.stringify({slug,fixture:f.id,sourceSha256:hash,primaryExportRunId:prior.result.runId,...report,assessment:a},null,2));
  console.log('Supplemental real run',report.result.runId,'129 values, exact primary export source, eight actual-feedback screenshots');
}finally{for(const fn of hooks.reverse())await fn();}
