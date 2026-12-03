// Supplemental screenshots for the explicit Q4/KV2 row labels required by #153.
import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {serveBuild,launchChromium} from './browser-support.mjs';
test('Expose both Q4/KV2 rows at all agreed responsive widths and themes',async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t),dest=process.env.CUDA153_EVIDENCE;
 if(dest)await mkdir(dest,{recursive:true});
 const records=[];
 for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
  const page=await browser.newPage({viewport:{width,height:900},colorScheme:theme,hasTouch:true});
  await page.goto(base+'#lesson/mastery-kv-cache');const model=page.locator('#architecture-model');await model.waitFor();
  await model.getByRole('button',{name:'Larger decode',exact:true}).tap();await model.getByRole('button',{name:'Next',exact:true}).tap();await model.getByRole('button',{name:'Next',exact:true}).tap();
  const groups=[];
  for(const [kind,label] of [['calc','Calculated output (Q-head order)'],['ref','Independent causal recomputation']]){
   const group=model.getByRole('group',{name:label+' by query head',exact:true});const row=group.locator('[data-q-head="4"]');await row.scrollIntoViewIfNeeded();
   assert.match(await row.innerText(),/Q4 \/ KV2/);const values=await row.locator('[data-component]').evaluateAll(cs=>cs.map(c=>Number(c.title)));assert.equal(values.length,4);
   if(dest)await group.screenshot({path:join(dest,`${width}-${theme}-${kind}.jpg`),type:'jpeg',quality:85});groups.push({kind,values});
  }
  assert.deepEqual(groups[0].values,groups[1].values);records.push({width,theme,groups});await page.close();
 }
 if(dest)await writeFile(join(dest,'rows.json'),JSON.stringify(records,null,2));
});
