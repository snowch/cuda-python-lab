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
  const before=files(old), after=files(next);
  const retired=Object.keys(before).filter(name=>!after[name]).sort();
  assert.deepEqual(retired,[]);
  const added=Object.keys(after).filter(name=>!before[name]).sort();
  assert.deepEqual(added,['softmax-model.mjs','softmax-trace.mjs']);
  const retainedFiles=Object.keys(after).filter(name=>name.startsWith('media/'));
  for(const name of retainedFiles) assert.deepEqual(after[name],before[name]);
  events.push({manifest:{old:old.id,new:next.id,before:old.bytes,after:next.bytes,
    gross:retired.reduce((sum,name)=>sum+before[name].bytes,0),net:old.bytes-next.bytes,
    removed:retired,added,retained:Object.fromEntries(retainedFiles.map(name=>[name,after[name].sha256]))}});
  const url=await serveBuild(t,{prefix:'/cuda-python-lab/',directory:()=>directory});
  const browser=await launchChromium(t),ctx=await browser.newContext({viewport:{width:390,height:844}});
  await ctx.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  const page=await ctx.newPage();
  await page.goto(url+'#lesson/softmax');await editor(page).waitFor();await install(page);
  await page.locator('#case').selectOption('1');await saved(page);
  const starter=await source(page);
  const oldSource=starter.replace('    return result','    print(result.shape)\n    return result')+'# My saved probability draft\n';
  await edit(page,oldSource);
  const note='Both wide rows should sum to about one.';
  await page.locator('#prediction').fill(note);await page.locator('#complete').check();await saved(page);
  await ctx.setOffline(true);await page.reload();await editor(page).waitFor();
  const oldOutput=await run(page);
  const reference=Array.from({length:2},(_,row)=>{
    const scores=Array.from({length:37},(_,i)=>row===0?i%9-4:800+i%5);
    const max=Math.max(...scores);
    const exp=scores.map(score=>Math.exp(score-max));
    const denominator=exp.reduce((sum,value)=>sum+value,0);
    return exp.map(value=>value/denominator);
  });
  checkOutput(oldOutput);
  assert.equal(oldOutput.split('\n')[1],'(2, 37)');
  function checkOutput(stdout){
    const matrix=JSON.parse(stdout.split('\n')[0].slice(6));
    assert.equal(matrix.length,2);
    matrix.forEach((row,i)=>{
      assert.equal(row.length,37);
      row.forEach((value,j)=>assert.ok(Number.isFinite(value)&&Math.abs(value-reference[i][j])<=2e-7+2e-6*reference[i][j]));
    });
  }
  await page.locator('#walkthrough').evaluate(el=>el.open=true);const caption=await play(page,'softmax',2);
  await ctx.setOffline(false);directory=dir(newBuild);await openStatus(page);
  await page.locator('#check-update').click();await page.locator('#version-status').filter({hasText:'Update available'}).waitFor({timeout:90000});
  await page.locator('#download-update').click();await page.locator('#restart-update').waitFor({timeout:90000});assert.equal(await release(page),old.id);
  await page.locator('#app-status-close').click();await ctx.setOffline(true);
  assert.equal(await source(page),oldSource);assert.equal(await run(page),oldOutput);
  events.push({beforeRestart:{commit:old.commit,release:old.id,oldSource,note,oldOutput,caption}});
  await openStatus(page);await page.locator('#restart-update').click();
  await page.waitForFunction(id=>document.querySelector('meta[name="gpu-release"]')?.content===id,next.id,{timeout:90000});
  await editor(page).waitFor();
  assert.equal(await source(page),oldSource);
  assert.equal(await page.locator('#prediction').inputValue(),note);
  assert.equal(await page.locator('#case').inputValue(),'1');
  assert.equal(await page.locator('#complete').isChecked(),true);
  assert.equal(await page.locator('#run-output').innerText(),oldOutput);
  assert.match(await page.locator('#soft-identity').innerText(),/Custom Python/);
  assert.equal(await page.locator('#soft-model').isVisible(),false);
  assert.equal(await page.locator('#soft-observed').isVisible(),false);
  await page.locator('#soft-identity').evaluate(el=>el.scrollIntoView({block:'start'}));
  await page.screenshot({path:join(out,'old-draft-after-upgrade.jpg'),type:'jpeg',quality:82});
  const options=page.locator('#program-options');
  await options.evaluate(el=>el.open=true);await page.locator('#guided-task').selectOption('lane');
  await options.evaluate(el=>el.open=true);await page.locator('#prepare-task').click();
  await page.locator('#soft-model').waitFor({state:'visible'});await saved(page);
  assert.equal(await source(page),starter);
  assert.match(await page.locator('#run-status').innerText(),/Previous run/);
  assert.equal(await page.locator('#run-output').innerText(),oldOutput);
  assert.equal(await page.locator('#soft-observed').isVisible(),false);
  await options.evaluate(el=>el.open=true);await page.locator('#undo-prepare').click();
  await page.locator('#soft-model').waitFor({state:'hidden'});await saved(page);
  assert.equal(await source(page),oldSource);assert.equal(await page.locator('#run-output').innerText(),oldOutput);
  await page.locator('#editor-tools').evaluate(el=>el.open=true);await page.locator('#restore').click();
  await page.locator('#soft-model').waitFor({state:'visible'});await saved(page);assert.equal(await source(page),starter);
  await page.locator('#editor-tools').evaluate(el=>el.open=true);await page.locator('#undo-restore').click();
  await page.locator('#soft-model').waitFor({state:'hidden'});await saved(page);assert.equal(await source(page),oldSource);
  await page.locator('#editor-tools').evaluate(el=>el.open=true);await page.locator('#restore').click();
  await page.locator('#soft-model').waitFor({state:'visible'});await saved(page);assert.equal(await source(page),starter);
  const newOutput=await run(page);
  checkOutput(newOutput);
  assert.equal(await page.locator('#prediction').inputValue(),note);
  assert.match(await page.locator('#soft-observed').innerText(),/match the CPU reference/);
  await page.locator('#walkthrough').evaluate(el=>el.open=true);
  assert.equal(await play(page,'softmax',2),caption);
  const cache=await media(page,next.id);assert.deepEqual(cache,retainedFiles.map(name=>name.slice(6)).sort());
  const softmaxModules=await page.evaluate(async id=>{
    const name=(await caches.keys()).find(name=>name.endsWith('release-'+id));
    return (await(await caches.open(name)).keys()).map(entry=>new URL(entry.url).pathname.split('/').at(-1)).filter(name=>/^softmax-(?:trace|model)\.mjs$/.test(name)).sort();
  },next.id);
  assert.deepEqual(softmaxModules,['softmax-model.mjs','softmax-trace.mjs']);
  await page.locator('#soft-reveal > summary').press('Enter');
  assert.equal(await page.locator('#soft-count').innerText(),'1 / 14');
  await page.locator('#soft-model [data-next]').press('Enter');
  assert.equal(await page.locator('#soft-stage').innerText(),'Reduce the maximum · distance 16');
  assert.equal(await page.locator('#complete').isChecked(),true);
  events.push({afterRestart:{commit:next.commit,release:next.id,oldSource,note,oldOutput,starter,newOutput,caption,cached:cache,softmaxModules,completion:true,case:'wide-37',undoPreparation:true,undoRestore:true,modelWithdrawal:true}});
  await page.locator('#console-title').evaluate(el=>el.scrollIntoView({block:'start'}));
  await page.screenshot({path:join(out,'new-starter-offline.jpg'),type:'jpeg',quality:78});
  console.log('Verified actual merged-main upgrade, saved program, prediction, completion, prior stdout, model withdrawal, explicit preparation/undo, restore/undo, real offline probabilities and all media.');
}finally{
  await writeFile(join(out,'offline.json'),JSON.stringify(events,null,2)+'\n');
  for(const close of after)await close();
}
