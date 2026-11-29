import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {launchChromium,serveBuild} from '../../../tests/browser-support.mjs';

const [out]=process.argv.slice(2);
await mkdir(out,{recursive:true});
const close=[],results=[],t={after:fn=>close.unshift(fn),diagnostic:console.log};
const routes=['#course','#course/section-0','#lesson/first-value','#gpu','#compiler'];
try{
  const [browser,url]=await Promise.all([launchChromium(t),serveBuild(t)]);
  for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
    const page=await browser.newPage({viewport:{width,height:820},colorScheme:theme});
    const errors=[];page.on('pageerror',error=>errors.push(error.message));
    const trigger=page.locator('#course-nav > summary');
    for(const route of routes){
      await page.goto(url+route);
      await page.locator('#course-location [aria-current="page"]').waitFor();
      assert.equal(await trigger.innerText(),'Course lessons');
      await trigger.press('Enter');await page.locator('#lesson-nav').waitFor({state:'visible'});
      assert.equal(await trigger.innerText(),'Course lessons');
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
      await page.locator('#lesson-nav a').first().focus();await page.keyboard.press('Escape');
      await page.locator('#lesson-nav').waitFor({state:'hidden'});
      assert.ok(await trigger.evaluate(el=>el===document.activeElement));
    }
    await page.goto(url+'#lesson/first-value');
    await page.locator('#complete').check();
    await page.locator('#work-status').filter({hasText:'Learner work saved'}).waitFor();
    await page.reload();assert.equal(await page.locator('#complete').isChecked(),true);
    await page.goto(url+'#course');await trigger.press('Enter');
    const completed=page.locator('#lesson-nav a[href="#lesson/first-value"]').getByRole('img',{name:'Complete',exact:true});
    await completed.waitFor();
    const bar=page.getByRole('progressbar',{name:'Course progress'});
    assert.equal(await bar.evaluate(el=>el.value),1);
    assert.equal(await trigger.innerText(),'Course lessons');
    assert.deepEqual(errors,[]);
    if([390,820].includes(width))await page.screenshot({path:join(out,`${width}-${theme}-outline.jpg`),type:'jpeg',quality:83});
    results.push({width,theme,routes,summary:'Course lessons',expandedCompletion:await bar.evaluate(el=>[el.value,el.max]),keyboardFocusRestored:true});
    await page.close();
  }
}finally{
  const {commit}=JSON.parse(await readFile(new URL('../../../dist/release.json',import.meta.url),'utf8'));
  await writeFile(join(out,'browser.json'),JSON.stringify({commit,results},null,2)+'\n');
  for(const done of close)await done();
}
