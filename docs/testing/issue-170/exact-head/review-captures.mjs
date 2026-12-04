import test from 'node:test';
import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {serveBuild,launchChromium} from '/workspace/cuda-python-lab/tests/browser-support.mjs';
import {chapters,routes} from '/workspace/cuda-python-lab/src/distributed-model.mjs';
test('Supplemental scroll-top visual review on exact tested build (not aggregate replacement)',{timeout:180000},async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t),out='/workspace/a170-evidence/review-captures',records=[];await mkdir(out,{recursive:true});
 for(const width of [390,820])for(const theme of ['light','dark']){
  const p=await browser.newPage({viewport:{width,height:850},colorScheme:theme,hasTouch:true,reducedMotion:'reduce'});
  for(const lab of ['partition','topology','collectives','scaling']){
   const c=chapters[lab];await p.goto(base+'#lesson/'+routes[lab]);await p.getByRole('heading',{name:c.title,exact:true}).waitFor();
   const m=p.locator('#architecture-model'),cases=m.getByRole('group',{name:'Model case'}),input=m.locator('input[type=text]'),next=m.getByRole('button',{name:'Next',exact:true});
   const indices=lab==='topology'?[0,1,2,3]:lab==='collectives'?[3]:[0];
   for(const i of indices){await cases.getByRole('button').nth(i).tap();await input.fill('prediction');
    const checkpoints=lab==='topology'?(i===1?[2,3]:[1]):lab==='collectives'?[2,5]:[1];
    for(let n=1;n<=Math.max(...checkpoints);n++){await next.tap();if(checkpoints.includes(n)){await p.evaluate(()=>scrollTo(0,0));await p.waitForFunction(()=>scrollY===0);const file=width+'-'+theme+'-'+lab+'-'+i+'-'+n+'.png';await p.screenshot({path:join(out,file),fullPage:true});records.push({width,theme,lab,case:i,step:n,file});}}
   }
  }await p.close();
 }
 assert.equal(records.length,36);await writeFile(join(out,'index.json'),JSON.stringify(records,null,2));
});
