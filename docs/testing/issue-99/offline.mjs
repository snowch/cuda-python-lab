import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join,resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import {launchChromium,serveBuild} from '../../../tests/browser-support.mjs';

const [oldBuild,newBuild,out]=process.argv.slice(2);
await mkdir(out,{recursive:true});
const old=JSON.parse(await readFile(join(oldBuild,'release.json')));
const next=JSON.parse(await readFile(join(newBuild,'release.json')));
const dir=path=>pathToFileURL(resolve(path)+'/');
let directory=dir(oldBuild);
const after=[], events=[], t={after:f=>after.unshift(f),diagnostic:console.log};
const editor=page=>page.getByRole('textbox',{name:'Python program source'});
const release=page=>page.locator('meta[name="gpu-release"]').getAttribute('content');
const saved=page=>page.locator('#work-status').filter({hasText:'Learner work saved'}).waitFor();
async function file(page,button) {
  const [download]=await Promise.all([page.waitForEvent('download'),page.locator(button).click()]);
  return readFile(await download.path(),'utf8');
}
async function source(page) {
  await page.locator('#editor-tools').evaluate(el=>el.open=true);
  const text=await file(page,'#download-source');
  await page.locator('#editor-tools').evaluate(el=>el.open=false);
  return text;
}
async function edit(page,text) {
  await editor(page).press('Control+a');await page.keyboard.insertText(text);await saved(page);
}
async function run(page) {
  await page.locator('#run').click();
  await page.locator('#run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});
  return page.locator('#run-output').textContent();
}
async function play(page,slug,time) {
  const video=page.locator(`video[data-walkthrough="${slug}"]`);
  await video.evaluate(async el=>{el.muted=true;el.textTracks[0].mode='showing';await el.play();el.pause();});
  await video.evaluate((el,time)=>el.currentTime=time,time);
  await page.waitForFunction(({slug,time})=>{
    const video=document.querySelector(`video[data-walkthrough="${slug}"]`);
    return video && !video.seeking && Math.abs(video.currentTime-time)<.15 && video.textTracks[0]?.activeCues?.length;
  },{slug,time},{timeout:25000});
  return video.evaluate(el=>el.textTracks[0].activeCues[0].text);
}
async function openStatus(page) {
  await page.locator('#app-status-open').click();
  await page.locator('#app-status-details').evaluate(el=>el.open=true);
}
async function install(page) {
  await openStatus(page);await page.locator('#download-update').filter({hasText:'Save offline copy'}).click();
  await page.locator('#version-status').filter({hasText:'Downloaded and ready to use offline'}).waitFor({timeout:90000});
  await page.locator('#app-status-close').click();
}
async function media(page,id) {
  return page.evaluate(async id=>{
    const name=(await caches.keys()).find(c=>c.endsWith('release-'+id));
    return (await (await caches.open(name)).keys()).map(r=>new URL(r.url).pathname.split('/media/')[1]).filter(Boolean).sort();
  },id);
}

try{
  const files=build=>Object.fromEntries(build.files.map(file=>[file.path,file]));
  const before=files(old),afterFiles=files(next),removed=Object.keys(before).filter(name=>!afterFiles[name]).sort(),added=Object.keys(afterFiles).filter(name=>!before[name]).sort();
  assert.deepEqual(removed,[]);assert.deepEqual(added,['sync-debug-model.mjs','sync-debug-trace.mjs']);
  const retainedFiles=Object.keys(afterFiles).filter(name=>name.startsWith('media/'));assert.equal(retainedFiles.length,42);for(const name of retainedFiles)assert.deepEqual(afterFiles[name],before[name]);
  events.push({manifest:{old:old.id,new:next.id,before:old.bytes,after:next.bytes,delta:next.bytes-old.bytes,removed,added,retained:Object.fromEntries(retainedFiles.map(name=>[name,afterFiles[name].sha256]))}});
  const url=await serveBuild(t,{prefix:'/cuda-python-lab/',directory:()=>directory});
  const browser=await launchChromium(t),ctx=await browser.newContext({viewport:{width:390,height:844}});
  await ctx.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  const page=await ctx.newPage();await page.goto(url+'#lesson/sync-debug');await editor(page).waitFor();await install(page);
  await page.locator('#case').selectOption('0');await saved(page);const starter=await source(page),oldSource=starter.replace('else -1','else -9');
  await edit(page,oldSource);const note='Block 1 lane 3 writes −9; lane 2 reads it.';await page.locator('#prediction').fill(note);await page.locator('#complete').check();await saved(page);
  await ctx.setOffline(true);await page.reload();await editor(page).waitFor();const oldOutput=await run(page);assert.equal(oldOutput,'out = [1, 2, 3, 0, 5, 6, -9]');await saved(page);
  const stored=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('cuda-python-lab-v1')).results['sync-debug'][0]);
  const prior=await stored();assert.equal(prior.source,oldSource);assert.equal(prior.caseId,'partial');assert.equal(prior.runId,prior.launchReport.runId);
  await ctx.setOffline(false);directory=dir(newBuild);await openStatus(page);await page.locator('#check-update').click();await page.locator('#version-status').filter({hasText:'Update available'}).waitFor({timeout:90000});
  await page.locator('#download-update').click();await page.locator('#restart-update').waitFor({timeout:90000});assert.equal(await release(page),old.id);
  await page.locator('#app-status-close').click();await ctx.setOffline(true);assert.equal(await source(page),oldSource);
  events.push({beforeRestart:{commit:old.commit,release:old.id,oldSource,note,oldOutput,prior}});
  await openStatus(page);await page.locator('#restart-update').click();await page.waitForFunction(id=>document.querySelector('meta[name="gpu-release"]')?.content===id,next.id,{timeout:90000});
  await page.locator('#sync-debug-model').waitFor();assert.equal(await source(page),oldSource);assert.equal(await page.locator('#prediction').inputValue(),note);assert.equal(await page.locator('#case').inputValue(),'0');assert.equal(await page.locator('#complete').isChecked(),true);assert.equal(await page.locator('#run-output').innerText(),oldOutput);assert.deepEqual(await stored(),prior);
  await page.locator('#sync-debug-observed').filter({hasText:'matches the reference'}).waitFor();await page.locator('#console-title').evaluate(el=>el.scrollIntoView({block:'start'}));await page.screenshot({path:join(out,'restored-prior-result.jpg'),type:'jpeg',quality:82});
  assert.equal(await run(page),oldOutput);await saved(page);const current=await stored();assert.notEqual(current.runId,prior.runId);assert.equal(current.source,oldSource);
  await page.locator('#editor-tools').evaluate(el=>el.open=true);await page.locator('#restore').click();await page.locator('#sync-debug-identity').filter({hasText:'Starter program'}).waitFor();await saved(page);assert.equal(await source(page),starter);assert.equal(await page.locator('#sync-debug-observed').isVisible(),false);
  await page.locator('#editor-tools').evaluate(el=>el.open=true);await page.locator('#undo-restore').click();await page.locator('#sync-debug-identity').filter({hasText:'Fallback changed'}).waitFor();await saved(page);assert.equal(await source(page),oldSource);assert.equal(await page.locator('#prediction').inputValue(),note);await page.locator('#sync-debug-observed').waitFor();
  const cache=await media(page,next.id);assert.deepEqual(cache,retainedFiles.map(name=>name.slice(6)).sort());
  events.push({afterRestart:{commit:next.commit,release:next.id,oldSource,note,oldOutput,current,case:'partial',completion:true,undoRestore:true,cached:cache}});
  await page.locator('#sync-debug-blocks').evaluate(el=>el.scrollIntoView({block:'start'}));await page.screenshot({path:join(out,'new-offline-model.jpg'),type:'jpeg',quality:78});
  console.log('Actual offline upgrade, exact previous program/result, predictions, case, completion, new run, restore/Undo and all 42 media verified.');
}finally{await writeFile(join(out,'offline.json'),JSON.stringify(events,null,2)+'\n');for(const close of after)await close();}
