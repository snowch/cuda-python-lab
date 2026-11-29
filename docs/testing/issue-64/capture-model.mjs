import assert from 'node:assert/strict';
import {mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {launchChromium,serveBuild} from '../../../tests/browser-support.mjs';
const out=process.argv[2],clean=[],t={after:f=>clean.unshift(f),diagnostic:console.log},states=[];
await mkdir(out,{recursive:true});
try{
 const url=await serveBuild(t),browser=await launchChromium(t);
 const page=await browser.newPage({viewport:{width:820,height:1180},hasTouch:true,reducedMotion:'reduce'});
 await page.goto(url+'#lesson/coalescing');
 const id=n=>page.locator('#'+n);
 async function capture(name,read,write){
  assert.equal(await id('sector-read-count').textContent(),read);
  if(write)assert.equal(await id('sector-write-count').textContent(),write);
  await id('sector-code').evaluate(el=>el.scrollIntoView({block:'start'}));
  await page.screenshot({path:join(out,name+'.jpg'),type:'jpeg',quality:80});
  states.push({name,read,write,inspected:await id('sector-lane').innerText(),readAddress:await id('sector-read-address').innerText(),writeAddress:write?await id('sector-write-address').innerText():null});
 }
 await id('sector-lanes').getByRole('button',{name:'Lane 7, active',exact:true}).tap();
 await capture('wide-eight-read','8 active lanes · 1 sector',null);
 await id('sector-reveal').click();await capture('wide-eight-reveal','8 active lanes · 1 sector','8 active lanes · 8 sectors');
 await id('sector-group').selectOption('32');await capture('wide-full','32 active lanes · 4 sectors','32 active lanes · 32 sectors');
 await id('sector-example').selectOption('narrow');await id('sector-block-x').selectOption('1');await id('sector-block-y').selectOption('1');
 await id('sector-lanes').getByRole('button',{name:'Lane 5, guarded',exact:true}).tap();
 await capture('narrow-guard','5 active lanes · 2 sectors','5 active lanes · 4 sectors');
 await writeFile(join(out,'model-states.json'),JSON.stringify(states,null,2)+'\n');
}finally{for(const f of clean)await f();}
