// Supplementary read-only screenshot and navigation check of exact built release.
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
const {serveBuild,launchChromium}=await import(pathToFileURL(resolve('tests/browser-support.mjs')));
const dir=process.env.CUDA134_EVIDENCE;
const hooks=[];const t={after:f=>hooks.push(f),diagnostic:console.log};
const base=await serveBuild(t),browser=await launchChromium(t);
try{
  const release=JSON.parse(await readFile('dist/release.json','utf8'));
  console.log('Release',release.id,release.commit);
  assert.equal(release.commit,'2df95b9444636786bfd375d0787377bd0b562b15');
  const page=await browser.newPage({viewport:{width:390,height:900},hasTouch:true,reducedMotion:'reduce'});
  const record=[];
  await page.goto(base+'#course');
  const module=page.locator('#section-5');await module.waitFor();
  assert.match(await module.innerText(),/Part 1 independent practice/);
  assert.equal(await page.locator('a[data-progress-lesson]').count(),19);
  await module.evaluate(e=>e.scrollIntoView({block:'center'}));
  await page.screenshot({path:join(dir,'390-light-outline.jpg'),type:'jpeg',quality:80});
  record.push({outline:await module.innerText(),routes:await page.locator('a[data-progress-lesson]').count()});
  for(const [slug,challenge] of [['mastery-rectangular','2'],['mastery-adversarial','4']]){
    await page.goto(base+'#lesson/'+slug);
    await page.locator('#source .cm-content').waitFor();
    await page.locator('#case').selectOption(challenge);
    await page.locator('#work-status').filter({hasText:'Learner work saved'}).waitFor();
    assert.equal(await page.locator('#mastery-hint').isHidden(),true);
    assert.equal(await page.locator('#mastery-model').isHidden(),true);
    await page.locator('#mastery-challenge').evaluate(e=>e.scrollIntoView({block:'center'}));
    await page.screenshot({path:join(dir,'390-light-'+slug+'-blank-task.jpg'),type:'jpeg',quality:80});
    await page.locator('#show-target').evaluate(e=>e.closest('details').open=true);
    await page.locator('#show-target').click();
    await page.locator('#source').evaluate(e=>e.scrollIntoView({block:'center'}));
    await page.screenshot({path:join(dir,'390-light-'+slug+'-blank-editor.jpg'),type:'jpeg',quality:80});
    record.push({slug,challenge,task:await page.locator('#mastery-challenge').innerText(),modelHidden:await page.locator('#mastery-model').isHidden(),hintHidden:await page.locator('#mastery-hint').isHidden()});
  }
  await writeFile(join(dir,'context-ui.json'),JSON.stringify(record,null,2));
  console.log('Outline and both blank challenge task/editor inspected, no new runner invocation.');
}finally{for(const fn of hooks.reverse())await fn();}
