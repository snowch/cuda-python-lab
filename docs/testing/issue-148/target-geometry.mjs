import test from 'node:test';
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {launchChromium,serveBuild} from '/workspace/cuda-90/tests/browser-support.mjs';
import {performanceModule} from '/workspace/cuda-90/dist/mastery-catalog.mjs';
test('actual model target dimensions across integrated layouts',async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t),rows=[];
 for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
  const page=await browser.newPage({viewport:{width,height:900},hasTouch:true,colorScheme:theme});
  for(const slug of performanceModule.lessons){
   await page.goto(base+'#lesson/'+slug);const model=page.locator('#architecture-model');await model.waitFor();
   await model.getByRole('button',{name:'Next',exact:true}).tap();
   const dimensions=await model.getByRole('button').evaluateAll(bs=>bs.map(b=>({label:b.textContent,width:b.getBoundingClientRect().width,height:b.getBoundingClientRect().height})));
   assert.ok(dimensions.every(b=>b.height>=44&&b.width>=44),JSON.stringify(dimensions));
   const scroll=await page.evaluate(()=>document.documentElement.scrollWidth);assert.ok(scroll<=width);
   rows.push({slug,width,theme,scroll,dimensions,release:await page.locator('meta[name="gpu-release"]').getAttribute('content')});
  }
  await page.close();
 }
 await writeFile('/tmp/148-final/target-geometry.json',JSON.stringify(rows,null,2));
});
