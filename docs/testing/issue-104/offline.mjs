import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {launchChromium,serveBuild,reviewPreparation} from '../../../tests/browser-support.mjs';
const [out]=process.argv.slice(2);
await mkdir(out,{recursive:true});
const clean=[],t={after:f=>clean.unshift(f),diagnostic:console.log};
const release=JSON.parse(await readFile(new URL('../../../dist/release.json',import.meta.url),'utf8'));
const evidence={commit:release.commit,release:release.id,runs:[],traces:[]};
const url=await serveBuild(t,{prefix:'/cuda-python-lab/'}),browser=await launchChromium(t),ctx=await browser.newContext({viewport:{width:390,height:844}});
const p=await ctx.newPage(),get=id=>p.locator('#'+id),editor=p.getByRole('textbox',{name:'Python program source'});
const saved=()=>get('work-status').filter({hasText:'Learner work saved'}).waitFor();
const hash=s=>createHash('sha256').update(s).digest('hex');
async function download(id){const [d]=await Promise.all([p.waitForEvent('download'),get(id).click()]);return readFile(await d.path(),'utf8');}
async function source(){await get('editor-tools').evaluate(el=>el.open=true);const text=await download('download-source');await get('editor-tools').evaluate(el=>el.open=false);return text;}
async function run(code,expected,grid,block){
 await get('run').click();await get('run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});
 await p.waitForFunction(code=>{const r=JSON.parse(localStorage.getItem('cuda-python-lab-v1')).results?.['vector-add']?.[0];return r?.source===code&&r.launchReport?.launches?.length===1},code);
 const r=await p.evaluate(()=>JSON.parse(localStorage.getItem('cuda-python-lab-v1')).results['vector-add'][0]);
 assert.deepEqual(JSON.parse(r.output.slice(6)),expected);assert.deepEqual(r.launchReport.launches[0].grid,[grid,1,1]);assert.deepEqual(r.launchReport.launches[0].block,[block,1,1]);assert.equal(r.caseId,'three');assert.match(r.ptx,/\.entry/);
 const status=await get('debug-status').innerText();const reference=JSON.parse(await get('debug-expected').innerText());
 assert.deepEqual(reference,[11,22,33]);assert.deepEqual(JSON.parse(await get('debug-actual').innerText()),expected);
 assert.match(status,expected[2]===0?/First disagreement: out\[2\] = 0, expected 33/:/All printed values match/);
 evidence.runs.push({...r,sourceSha256:hash(code),debugStatus:status,reference});
 assert.equal(r.executionTrace.complete,true);assert.equal(r.executionTrace.runId,r.runId);
 if(!await get('execution-timeline').evaluate(el=>el.open))await get('execution-timeline').locator('summary').click();
 const trace=JSON.parse(await download('timeline-export'));
 assert.equal(trace.metadata.runId,r.runId);assert.equal(trace.metadata.sourceSha256,hash(code));assert.equal(trace.metadata.complete,true);
 evidence.traces.push(trace);
}
try{
 await ctx.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
 await p.goto(url+'#lesson/first-value');await editor.waitFor();await get('prediction').fill('Preserve the preceding lesson note');await saved();
 await p.goto(url+'#lesson/vector-add');await get('map-foundations').waitFor();
 await get('app-status-open').click();await get('app-status-details').evaluate(el=>el.open=true);
 await get('download-update').filter({hasText:'Save offline copy'}).click();
 await get('version-status').filter({hasText:'Downloaded and ready to use offline'}).waitFor({timeout:90000});await get('app-status-close').click();
 const starter=await source();await get('prediction').fill('Three sums; fourth thread skips');await get('complete').check();await saved();
 await ctx.setOffline(true);await p.reload();await get('map-foundations').waitFor();assert.equal(await source(),starter);
 assert.equal(await get('prediction').inputValue(),'Three sums; fourth thread skips');assert.equal(await get('complete').isChecked(),true);assert.equal(await get('case').isVisible(),false);
 await run(starter,[11,22,33],2,2);
 await get('map-small-launch').getByRole('button',{name:'1 × 2',exact:true}).click();await get('map-apply').click();await get('inspector-launch').filter({hasText:'kernel[1, 2]'}).waitFor();await saved();
 const missing=starter.replace('kernel[2, 2]','kernel[1, 2]');assert.equal(await source(),missing);await run(missing,[11,22,0],1,2);
 await p.reload();await get('map-foundations').waitFor();assert.equal(await source(),missing);assert.equal(await get('run-output').textContent(),'out = [11.0, 22.0, 0.0]');assert.match(await get('debug-status').innerText(),/First disagreement/);
 if(!await get('execution-timeline').evaluate(el=>el.open))await get('execution-timeline').locator('summary').click();
 assert.equal(JSON.parse(await download('timeline-export')).metadata.runId,evidence.traces.at(-1).metadata.runId);
 await get('map-undo').click();await get('undo-prepare').click();await get('inspector-launch').filter({hasText:'kernel[2, 2]'}).waitFor();await saved();assert.equal(await source(),starter);await get('timeline-status').filter({hasText:'program changed'}).waitFor();assert.equal(await get('timeline-export').isVisible(),false);assert.match(await get('debug-status').innerText(),/Previous output/);assert.equal(await get('debug-values').isVisible(),false);
 await get('map-undo').click();await get('undo-prepare').click();await get('inspector-launch').filter({hasText:'kernel[1, 2]'}).waitFor();await saved();assert.equal(await source(),missing);
 const book=JSON.parse(await download('download-notebook'));assert.deepEqual([...new Set(book.cells.flatMap(c=>c.metadata.cuda_lab?[c.metadata.cuda_lab.case]:[]))],['three']);assert.equal(book.cells.find(c=>c.metadata.cuda_lab?.task==='exported').source,'%%experiment vector-add three exported\n'+missing);
 await writeFile(join(out,'offline-export.ipynb'),JSON.stringify(book,null,2));
 await get('editor-tools').evaluate(el=>el.open=true);await get('restore').click();await get('inspector-launch').filter({hasText:'kernel[2, 2]'}).waitFor();await saved();assert.equal(await source(),starter);
 await get('editor-tools').evaluate(el=>el.open=true);await get('undo-restore').click();await get('inspector-launch').filter({hasText:'kernel[1, 2]'}).waitFor();await saved();assert.equal(await source(),missing);
 await run(missing,[11,22,0],1,2);await get('console-title').evaluate(el=>el.scrollIntoView({block:'start'}));await p.screenshot({path:join(out,'offline-console.jpg'),type:'jpeg',quality:83});
 await p.goto(url+'#lesson/first-value');await editor.waitFor();assert.equal(await get('prediction').inputValue(),'Preserve the preceding lesson note');
 await p.goto(url+'#lesson/vector-add');await get('map-foundations').waitFor();assert.equal(await source(),missing);assert.equal(await get('prediction').inputValue(),'Three sums; fourth thread skips');
 const cache=await p.evaluate(async id=>{const name=(await caches.keys()).find(n=>n.endsWith('release-'+id));return (await (await caches.open(name)).keys()).map(r=>new URL(r.url).pathname.split('/cuda-python-lab/')[1]);},release.id);
 const media=cache.filter(n=>n.startsWith('media/')).sort();assert.equal(media.length,42);assert.ok(cache.includes('execution-trace.mjs'));assert.ok(cache.includes('execution-timeline.mjs'));assert.ok(cache.includes('execution-timeline.css'));assert.ok(!media.some(n=>n.startsWith('media/vector-add/')));
 evidence.cache=cache;evidence.prediction=await get('prediction').inputValue();evidence.undoPreparation=true;evidence.undoRestore=true;evidence.unrelatedNote=true;
 console.log('Current Lesson 2 timeline downloaded, exact local trace JSON exported offline;, reloaded offline, ran 2×2 and 1×2, retained stdout, source/prediction/completion, prepare/undo, restore/undo, exported notebook, unrelated Lesson 1 note and all 42 retained media files.');
}finally{await writeFile(join(out,'offline.json'),JSON.stringify(evidence,null,2)+'\n');for(const f of clean)await f();}
