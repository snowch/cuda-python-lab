// Read-only real-rendered route/context checks. Run from repo root.
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {readFile,writeFile} from 'node:fs/promises';
import assert from 'node:assert/strict';
const {serveBuild,launchChromium}=await import(pathToFileURL(resolve('tests/browser-support.mjs')));
const {masteryLessons}=await import(pathToFileURL(resolve('dist/mastery-catalog.mjs')));
const dir=process.env.CUDA136_EVIDENCE;
const hooks=[],t={after:f=>hooks.push(f),diagnostic:console.log};
const base=await serveBuild(t),browser=await launchChromium(t);
try{
  const release=JSON.parse(await readFile('dist/release.json','utf8'));assert.equal(release.commit,'4fb2d84338a22cc73f369b31ea8e6955ff445468');
  console.log('Release',release.id,release.commit);
  const page=await browser.newPage({viewport:{width:390,height:900},hasTouch:true,reducedMotion:'reduce'});
  const records=[];
  await page.goto(base+'#course');const part=page.locator('#section-5');await part.waitFor();
  assert.equal(await page.locator('a[data-progress-lesson]').count(),22);
  assert.match(await part.innerText(),/Part 1 independent practice/);
  assert.deepEqual(await part.locator('a[data-progress-lesson]').evaluateAll(es=>es.map(e=>e.dataset.progressLesson)),Object.keys(masteryLessons));
  await part.evaluate(e=>e.scrollIntoView({block:'center'}));await page.screenshot({path:join(dir,'390-light-outline.jpg'),type:'jpeg',quality:78});
  records.push({outline:await part.innerText(),routes:22});
  for(const [slug,l] of Object.entries(masteryLessons)){
    await page.goto(base+'#lesson/'+slug);const id=n=>page.locator('#'+n);await id('source').locator('.cm-content').waitFor();
    const index=l.cases.findIndex(f=>f.challenge),f=l.cases[index];await id('case').selectOption(String(index));
    await id('work-status').filter({hasText:'Learner work saved'}).waitFor();
    assert.ok(await id('mastery-model').isHidden());assert.ok(await id('mastery-hint').isHidden());
    await id('editor-tools').evaluate(e=>e.open=true);const [file]=await Promise.all([page.waitForEvent('download'),id('download-source').click()]);
    const py=await readFile(await file.path(),'utf8');assert.equal(py,f.program);assert.match(py,/Independent practice: fill the blank kernel body/);assert.doesNotMatch(py,/Read README\.md|Worked program/);
    await id('editor-tools').evaluate(e=>e.open=false);
    const footer=await page.locator('.lesson-footer').innerText();
    records.push({slug,case:f.id,heading:await page.locator('h1').textContent(),footer,task:await id('mastery-challenge').innerText(),patterns:await id('mastery-supported').innerText(),blankSource:py,modelHidden:true,hintHidden:true});
    if(!['mastery-volume','mastery-scatter','mastery-block-choice'].includes(slug))continue;
    await id('mastery-challenge').evaluate(e=>e.scrollIntoView({block:'center'}));await page.screenshot({path:join(dir,'390-light-'+slug+'-blank-task.jpg'),type:'jpeg',quality:78});
    await id('editor-tools').evaluate(e=>e.open=true);await id('show-target').click();await id('source').evaluate(e=>e.scrollIntoView({block:'center'}));
    await page.screenshot({path:join(dir,'390-light-'+slug+'-blank-editor.jpg'),type:'jpeg',quality:78});
  }
  await writeFile(join(dir,'context-ui.json'),JSON.stringify(records,null,2));console.log('22 routes, preceding/next footer context, five real blank current-source downloads, three screenshots per task flow; no extra simulator run.');
}finally{for(const fn of hooks.reverse())await fn();}
