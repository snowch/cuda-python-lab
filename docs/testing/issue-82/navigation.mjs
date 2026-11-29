import assert from 'node:assert/strict';
import {launchChromium,serveBuild} from '../../../tests/browser-support.mjs';
const after=[],harness={after:fn=>after.unshift(fn),diagnostic:console.log};
try{
  const origin=await serveBuild(harness),browser=await launchChromium(harness);
  const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.goto(origin+'#course');
  await page.locator('h1').waitFor();
  assert.ok(await page.locator('a[href="#lesson/gather"]').count()>0);
  console.log('Course outline links to Gather.');
  for(const slug of ['softmax','gather','stencil']){
    await page.goto(origin+'#lesson/'+slug);
    const heading=await page.locator('h1').innerText();
    assert.ok(await page.locator('#run').isVisible());
    console.log(slug,heading);
  }
  await page.goto(origin+'#lesson/gather');
  const guide=page.locator('#guided-task');
  const labels=await guide.locator('option').allTextContents();
  assert.equal(labels.length,6);
  await guide.selectOption('direct');
  assert.match(await page.locator('#task-action').innerText(),/Replace values\[indices\[i\]\] with values\[i\] and rerun/);
  await page.locator('#task-line').click();
  const editor=page.getByRole('textbox',{name:'Python program source'});
  assert.ok(await editor.evaluate(el=>el===document.activeElement));
  assert.equal(await editor.evaluate(()=>getSelection().toString()),'indices[i]');
  console.log('Guided tasks:',labels.join(' | '));
  console.log('Edit focus:',await editor.evaluate(()=>getSelection().toString()));
  const resources=page.locator('#walkthrough > summary');
  console.log('Gather recording:',(await resources.innerText()).trim());
}finally{for(const done of after)await done();}
