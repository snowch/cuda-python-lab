import test from 'node:test';import assert from 'node:assert/strict';import {mkdir,writeFile} from 'node:fs/promises';import {join} from 'node:path';import {launchChromium,serveBuild} from '/dev/shm/cuda-e155-exec/tests/browser-support.mjs';
const out='/tmp/155-execution-a/lesson1';
test('Actual Lesson 1 reference at 390/820 in both themes, separate contexts',{timeout:120000},async t=>{
 await mkdir(out);const base=await serveBuild(t),browser=await launchChromium(t),rows=[];
 for(const width of [390,820])for(const theme of ['light','dark']){
  const page=await browser.newPage({viewport:{width,height:850},hasTouch:true,colorScheme:theme});
  try{await page.goto(base+'#lesson/first-value');const trace=page.locator('#walkthrough'),next=page.getByRole('button',{name:'Next walkthrough step'});await next.waitFor();await next.focus();
   const state=()=>page.evaluate(()=>({active:document.activeElement?.id||document.activeElement?.getAttribute('aria-label'),scrollY:scrollY,root:document.documentElement.scrollWidth,width:innerWidth,theme:document.documentElement.dataset.theme,stage:document.querySelector('#worked-stage')?.textContent,count:document.querySelector('#worked-count')?.textContent}));
   const before=await state();await next.press('Enter');const keyboard=await state();await next.tap();const touch=await state();assert.ok(keyboard.root<=width&&touch.root<=width);assert.notEqual(before.count,keyboard.count);assert.notEqual(keyboard.count,touch.count);await trace.screenshot({path:join(out,`lesson1-${width}-${theme}.png`)});rows.push({width,theme,before,keyboard,touch});
  }finally{await page.close();}
 }
 await writeFile(join(out,'comparison.json'),JSON.stringify(rows,null,2));
});
