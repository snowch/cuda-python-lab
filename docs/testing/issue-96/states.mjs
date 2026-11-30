import assert from 'node:assert/strict';
import {mkdir,writeFile,readFile} from 'node:fs/promises';
import {join} from 'node:path';
import {chromium} from 'playwright-core';
import {serveBuild} from '../../../tests/browser-support.mjs';
const [out]=process.argv.slice(2);await mkdir(out,{recursive:true});const clean=[],t={after:f=>clean.unshift(f)};
const url=await serveBuild(t),browser=await chromium.launch({executablePath:process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH});clean.unshift(()=>browser.close());
const results=[];
try{
 for(const [width,theme] of [[390,'light'],[820,'dark']]){
   const p=await browser.newPage({viewport:{width,height:width===390?900:1180},colorScheme:theme,hasTouch:true,reducedMotion:'reduce'});
   const get=id=>p.locator('#'+id),editor=p.getByRole('textbox',{name:'Python program source'});
   await p.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));await p.goto(url+'#lesson/vector-add');await get('map-foundations').waitFor();
   await get('editor-tools').evaluate(el=>el.open=true);const [download]=await Promise.all([p.waitForEvent('download'),get('download-source').click()]);const starter=await readFile(await download.path(),'utf8');await get('editor-tools').evaluate(el=>el.open=false);
   await get('observed-launch-panel').locator('summary').press('Enter');
   const snap=async(name)=>{
     await get('observed-launch-panel').evaluate(e=>e.scrollIntoView({block:'start'}));
     const layout=await p.evaluate(()=>{const e=document.querySelector('#observed-launch-panel');return {viewport:innerWidth,root:document.documentElement.scrollWidth,local:e.clientWidth,content:e.scrollWidth};});
     assert.ok(layout.root<=layout.viewport+1&&layout.content<=layout.local+1,JSON.stringify(layout));
     await p.screenshot({path:join(out,`${name}-${width}-${theme}.jpg`),type:'jpeg',quality:85});
     results.push({width,theme,name,layout,status:await get('observed-launch-status').innerText(),list:await get('observed-launch-list').textContent(),stdout:await get('run-output').textContent(),comparison:await get('observed-launch-comparison').textContent()});
   };
   const run=async(text)=>{await get('run').click();await get('observed-launch-status').filter({hasText:text}).waitFor({timeout:90000});};
   const edit=async(text)=>{await editor.press('Control+a');await p.keyboard.insertText(text);};
   await snap('fresh');
   await run('completed CUDA launch');await snap('2x2');
   for(const [name,choice,expected] of [['1x4','1 × 4','out = [11.0, 22.0, 33.0]'],['1x2','1 × 2','out = [11.0, 22.0, 0.0]']]){
     await get('map-small-launch').getByRole('button',{name:choice,exact:true}).tap();await get('map-apply').click();await get('observed-launch-status').filter({hasText:'different Python'}).waitFor();await run('completed CUDA launch');assert.equal(await get('run-output').textContent(),expected);await snap(name);
   }
   const custom=starter.replaceAll(/\bkernel\b/g,'sum_values').replace(/(    sum_values\[2, 2\][^\n]*)/,'$1\n'+starter.match(/    kernel\[2, 2\][^\n]*/)[0].replace('kernel[2, 2]','sum_values[1, 4]'));
   await edit(custom);await run('2 completed CUDA launches');await snap('custom-two');
   await edit(custom.replace(/(    sum_values\[1, 4\][^\n]*)/,'$1\n    raise ValueError("after launch")'));await run('run failed');await snap('failed');
   await edit('print("no CUDA")\n');await run('Python finished without');await snap('zero');
   await edit('while True:\n    pass\n');await get('run').click();await get('observed-launch-status').filter({hasText:'Run in progress'}).waitFor();await snap('pending');
   await get('stop').click();await get('observed-launch-status').filter({hasText:'Run stopped'}).waitFor();await snap('cancelled');
   await p.close();console.log(width,theme,'all states verified');
 }
}finally{await writeFile(join(out,'states.json'),JSON.stringify(results,null,2)+'\n');for(const f of clean)await f();}
