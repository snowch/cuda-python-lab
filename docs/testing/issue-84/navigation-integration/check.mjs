import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {launchChromium,serveBuild} from '../../../../tests/browser-support.mjs';

const [out]=process.argv.slice(2);
await mkdir(out,{recursive:true});
const after=[],results=[],harness={after:fn=>after.unshift(fn),diagnostic:console.log};

try {
  const [browser,origin]=await Promise.all([launchChromium(harness),serveBuild(harness)]);
  for(const [width,height] of [[390,844],[820,1180]]) for(const theme of ['light','dark']){
    const page=await browser.newPage({viewport:{width,height},colorScheme:theme,reducedMotion:'reduce'});
    const errors=[];
    page.on('pageerror',error=>errors.push(error.message));
    await page.goto(origin+'#lesson/stencil');
    const trigger=page.locator('#course-nav > summary');
    const outline=page.locator('#lesson-nav');
    const caseSelect=page.locator('#case');
    const prediction=page.locator('#prediction');
    const path=page.locator('#stencil-path');
    const note='Block 1 stages values[7] in its own tile.';
    await caseSelect.selectOption('1');
    await prediction.fill(note);
    await page.locator('#stencil-reveal > summary').press('Enter');
    await page.getByRole('button',{name:'Next stencil step'}).press('Enter');
    const slot=page.locator('#stencil-slots [data-index="0"]');
    await slot.press('Enter');
    const seam=await path.innerText();
    assert.match(seam,/Lane 0 writes tile\[0\] with 8.*values\[7\] = 8.*out\[8\]/);
    assert.equal(await trigger.innerText(),'Course lessons');

    await trigger.press('Enter');
    await outline.waitFor({state:'visible'});
    const lesson=outline.locator('a[href="#lesson/stencil"]');
    assert.equal(await lesson.getAttribute('aria-current'),'page');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    await page.screenshot({path:join(out,`${width}-${theme}-stencil-outline.jpg`),type:'jpeg',quality:82});
    await lesson.focus();
    await page.keyboard.press('Escape');
    await outline.waitFor({state:'hidden'});
    assert.ok(await trigger.evaluate(element=>element===document.activeElement));
    assert.equal(await caseSelect.inputValue(),'1');
    assert.equal(await prediction.inputValue(),note);
    assert.equal(await page.locator('#stencil-count').innerText(),'2 / 4');
    assert.equal(await path.innerText(),seam);
    assert.deepEqual(errors,[]);
    results.push({width,theme,currentLesson:'stencil',rootWidth:width,keyboardFocusRestored:true,
      case:'shared',step:'2 / 4',prediction:note,seam});
    await page.close();
  }
} finally {
  const {commit}=JSON.parse(await readFile(new URL('../../../../dist/release.json',import.meta.url),'utf8'));
  await writeFile(join(out,'stencil-outline.json'),JSON.stringify({commit,results},null,2)+'\n');
  for(const done of after)await done();
}
