import assert from 'node:assert/strict';
import {launchChromium,serveBuild} from '../../../tests/browser-support.mjs';
const after=[],harness={after:fn=>after.unshift(fn),diagnostic:console.log};
try{
  const origin=await serveBuild(harness),browser=await launchChromium(harness);
  const page=await browser.newPage({viewport:{width:390,height:844}});
  await page.goto(origin+'#course');
  await page.locator('h1').waitFor();
  assert.ok(await page.locator('a[href="#lesson/stencil"]').count()>0);
  console.log('Course outline links to Stencil.');
  for(const slug of ['gather','stencil','precision']){
    await page.goto(origin+'#lesson/'+slug);
    const heading=await page.locator('h1').innerText();
    assert.ok(await page.locator('#run').isVisible());
    console.log(slug,heading);
  }
  await page.goto(origin+'#lesson/stencil');
  const guide=page.locator('#guided-task');
  const labels=await guide.locator('option').allTextContents();
  assert.equal(labels.length,6);
  await guide.selectOption('omit');
  assert.match(await page.locator('#task-action').innerText(),/replace tile\[0\] = values\[i - 1\] if i > 0 else 0\.0 with tile\[0\] = 0\.0/i);
  await page.locator('#task-line').click();
  const editor=page.getByRole('textbox',{name:'Python program source'});
  assert.ok(await editor.evaluate(el=>el===document.activeElement));
  assert.equal(await editor.evaluate(()=>getSelection().toString()),'tile[0] = values[i - 1] if i > 0 else 0.0');
  console.log('Guided tasks:',labels.join(' | '));
  console.log('Edit focus:',await editor.evaluate(()=>getSelection().toString()));
  const resources=page.locator('#walkthrough > summary');
  console.log('Stencil recording:',(await resources.innerText()).trim());
}finally{for(const done of after)await done();}
