import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {launchChromium,serveBuild} from '../../../tests/browser-support.mjs';
const c=[],t={after:f=>c.unshift(f),diagnostic:console.log},u=await serveBuild(t),b=await launchChromium(t),records=[];
try{for(const width of [320,390,820,1024,1440])for(const theme of ['light','dark']){
  const p=await b.newPage({viewport:{width,height:844},colorScheme:theme,hasTouch:true,reducedMotion:'reduce'});await p.goto(u+'#lesson/divergence');
  const loc=p.locator('#case'),reveal=p.locator('#divergence-check summary'),total=p.locator('#divergence-total');await reveal.press('Enter');assert.ok(await total.isVisible());await loc.focus();const start=await p.evaluate(()=>scrollY);await loc.press('ArrowDown');assert.equal(await loc.inputValue(),'1');const end=await p.evaluate(()=>scrollY);assert.equal(end,start);assert.equal(await loc.evaluate(e=>document.activeElement===e),true);
  const targets=await p.locator('#divergence-warps button').evaluateAll(es=>es.map(e=>{const r=e.getBoundingClientRect();return [r.width,r.height]}));assert.equal(targets.length,64);assert.ok(targets.every(([w,h])=>w>=44&&h>=44));assert.equal(await total.isVisible(),false);await reveal.tap();assert.ok(await total.isVisible());assert.equal(await total.innerText(),'0 of 2 warps contain both paths. Across all 64 inputs: 32 negative, 32 positive.');
  records.push({width,theme,start,end,focus:'case',minWidth:Math.min(...targets.map(a=>a[0])),minHeight:Math.min(...targets.map(a=>a[1]))});await p.close();
}await writeFile(process.argv[2],JSON.stringify(records,null,2)+'\n');console.log('Ten keyboard case switches preserved root scroll and case focus; every visible tile at least 44×44 CSS px.');}finally{for(const f of c)await f();}
