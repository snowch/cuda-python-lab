import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {serveBuild,launchChromium} from '../../../tests/browser-support.mjs';
const [out]=process.argv.slice(2),clean=[],t={after:f=>clean.unshift(f),diagnostic:console.log};
await mkdir(out,{recursive:true});const url=await serveBuild(t),browser=await launchChromium(t);
const page=await browser.newPage({viewport:{width:390,height:844},colorScheme:'dark',hasTouch:true});
const get=id=>page.locator('#'+id),editor=page.getByRole('textbox',{name:'Python program source'}),records=[];
const release=JSON.parse(await readFile(new URL('../../../dist/release.json',import.meta.url),'utf8'));
async function edit(code){await editor.press('Control+a');await page.keyboard.insertText(code);}
async function capture(name){await get('timeline-status').evaluate(el=>el.scrollIntoView({block:'start'}));await page.screenshot({path:join(out,name+'.jpg'),type:'jpeg',quality:86});}
async function exportTrace(name,code){
 const [d]=await Promise.all([page.waitForEvent('download'),get('timeline-export').click()]);const file=JSON.parse(await readFile(await d.path(),'utf8'));
 assert.equal(file.metadata.sourceSha256,createHash('sha256').update(code).digest('hex'));
 await writeFile(join(out,name+'.json'),JSON.stringify(file,null,2)+'\n');records.push({name,source:code,file});return file;
}
try{
 await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
 await page.goto(url+'#lesson/vector-add');await get('map-foundations').waitFor();await get('execution-timeline').locator('summary').click();
 const overflow='from numba_cuda_mlir import cuda\nimport numpy as np\nx = cuda.device_array(3, dtype=np.float32)\nfor i in range(100):\n    x.copy_to_device(np.array([1,2,3], dtype=np.float32))\nprint(x.copy_to_host().tolist())\n';
 await edit(overflow);await get('run').click();await get('timeline-status').filter({hasText:'Recording limit reached'}).waitFor({timeout:90000});
 assert.equal(await get('run-output').textContent(),'[1.0, 2.0, 3.0]');assert.equal(await get('timeline-events').locator('li').count(),80);
 const bounded=await exportTrace('overflow',overflow);assert.equal(bounded.metadata.complete,false);assert.equal(bounded.metadata.overflow,true);assert.equal(bounded.traceEvents.filter(e=>e.tid===2&&e.ph!=='M').length,80);await capture('overflow');
 const failure='print("before failure")\nraise ValueError("demonstration")\n';
 await edit(failure);await get('run').click();await get('timeline-status').filter({hasText:'Run failed'}).waitFor({timeout:90000});
 assert.match(await get('run-output').textContent(),/before failure.*ValueError/s);
 const failed=await exportTrace('failed',failure);assert.equal(failed.metadata.status,'failed');assert.equal(failed.metadata.complete,true);await capture('failed');
 const interrupted='while True:\n    pass\n';await edit(interrupted);await get('run').click();await get('run-status').filter({hasText:'Preparing'}).waitFor({timeout:90000});await page.waitForTimeout(300);await get('stop').click();
 await get('timeline-status').filter({hasText:'Run stopped'}).waitFor();
 const stopped=await exportTrace('cancelled',interrupted);assert.equal(stopped.metadata.status,'cancelled');assert.equal(stopped.metadata.complete,false);assert.match(await get('run-output').textContent(),/before failure/);await capture('cancelled');
 console.log('Actual 80-event cap, failed terminal and incomplete cancelled state/export verified.');
}finally{await writeFile(join(out,'runs.json'),JSON.stringify({commit:release.commit,records},null,2)+'\n');for(const f of clean)await f();}
