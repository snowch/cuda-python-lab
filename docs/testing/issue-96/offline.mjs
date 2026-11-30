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
  const before=files(old), after=files(next),removed=Object.keys(before).filter(name=>!after[name]).sort(),added=Object.keys(after).filter(name=>!before[name]).sort();
  assert.deepEqual(removed,[]);assert.deepEqual(added,['launch-observation.mjs']);
  const retainedFiles=Object.keys(after).filter(name=>name.startsWith('media/'));assert.equal(retainedFiles.length,42);
  for(const name of retainedFiles)assert.deepEqual(after[name],before[name]);
  events.push({manifest:{old:old.id,new:next.id,before:old.bytes,after:next.bytes,delta:next.bytes-old.bytes,removed,added,retained:Object.fromEntries(retainedFiles.map(name=>[name,after[name].sha256]))}});
  const url=await serveBuild(t,{prefix:'/cuda-python-lab/',directory:()=>directory});
  const browser=await launchChromium(t),ctx=await browser.newContext({viewport:{width:390,height:844}});
  await ctx.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  const page=await ctx.newPage();await page.goto(url+'#lesson/vector-add');await editor(page).waitFor();await install(page);
  await page.locator('#case').selectOption('1');await saved(page);const starter=await source(page);
  const oldSource=starter.replace('    return result','    print(result.shape)\n    return result')+'# My saved legacy draft\n';
  await edit(page,oldSource);const note='Legacy case: 33 elements, 3 blocks of 16.';
  await page.locator('#prediction').fill(note);await page.locator('#complete').check();await saved(page);
  await ctx.setOffline(true);await page.reload();await editor(page).waitFor();const oldOutput=await run(page);
  assert.deepEqual(JSON.parse(oldOutput.split('\n')[0].slice(6)),Array.from({length:33},(_,i)=>3*(i+1)));assert.equal(oldOutput.split('\n')[1],'(33,)');
  await ctx.setOffline(false);directory=dir(newBuild);await openStatus(page);await page.locator('#check-update').click();await page.locator('#version-status').filter({hasText:'Update available'}).waitFor({timeout:90000});
  await page.locator('#download-update').click();await page.locator('#restart-update').waitFor({timeout:90000});assert.equal(await release(page),old.id);
  await page.locator('#app-status-close').click();await ctx.setOffline(true);assert.equal(await source(page),oldSource);assert.equal(await run(page),oldOutput);
  events.push({beforeRestart:{commit:old.commit,release:old.id,oldSource,note,oldOutput,case:'partial-16'}});
  await openStatus(page);await page.locator('#restart-update').click();await page.waitForFunction(id=>document.querySelector('meta[name="gpu-release"]')?.content===id,next.id,{timeout:90000});await editor(page).waitFor();
  assert.equal(await source(page),oldSource);assert.equal(await page.locator('#prediction').inputValue(),note);assert.equal(await page.locator('#case').inputValue(),'1');assert.equal(await page.locator('#complete').isChecked(),true);assert.equal(await page.locator('#run-output').innerText(),oldOutput);assert.equal(await page.locator('#map-body').isVisible(),false);assert.equal(await page.locator('#map-observed').isVisible(),false);await page.locator('#observed-launch-panel summary').click();assert.match(await page.locator('#observed-launch-status').innerText(),/unavailable for this saved result/);
  await page.locator('#map-identity').evaluate(el=>el.scrollIntoView({block:'start'}));await page.screenshot({path:join(out,'old-draft-after-upgrade.jpg'),type:'jpeg',quality:82});
  await page.locator('#map-apply').click();await page.locator('#map-body').waitFor();await saved(page);assert.equal(await source(page),starter);assert.match(await page.locator('#run-status').innerText(),/Previous run/);assert.match(await page.locator('#observed-launch-status').textContent(),/different Python/);assert.equal(await page.locator('#run-output').innerText(),oldOutput);
  await page.locator('#program-options').evaluate(el=>el.open=true);await page.locator('#undo-prepare').click();await page.locator('#map-unavailable').waitFor();await saved(page);assert.equal(await source(page),oldSource);
  await page.locator('#editor-tools').evaluate(el=>el.open=true);await page.locator('#restore').click();await page.locator('#map-body').waitFor();await saved(page);assert.equal(await source(page),starter);
  await page.locator('#editor-tools').evaluate(el=>el.open=true);await page.locator('#undo-restore').click();await page.locator('#map-unavailable').waitFor();await saved(page);assert.equal(await source(page),oldSource);
  await page.locator('#case').selectOption('3');await page.locator('#map-foundations').waitFor();await saved(page);const tinySource=await source(page);assert.match(tinySource,/kernel\[2, 2\]\(a, b, out, 3\)/);const tiny=await run(page);assert.equal(tiny,'out = [11.0, 22.0, 33.0]');assert.match(await page.locator('#observed-launch-list').textContent(),/Grid \(2, 1, 1\); block \(2, 1, 1\); 4 logical threads/);
  await page.locator('#prediction').fill('Tiny: three additions.');await saved(page);await page.reload();await page.locator('#map-foundations').waitFor();assert.equal(await page.locator('#case').inputValue(),'3');assert.equal(await page.locator('#prediction').inputValue(),'Tiny: three additions.');assert.equal(await page.locator('#run-output').innerText(),tiny);if(!await page.locator('#observed-launch-panel').evaluate(el=>el.open))await page.locator('#observed-launch-panel summary').click();await page.locator('#observed-launch-list').filter({hasText:/Grid \(2, 1, 1\); block \(2, 1, 1\)/}).waitFor();
  await page.locator('#console-title').evaluate(el=>el.scrollIntoView({block:'start'}));await page.screenshot({path:join(out,'tiny-offline.jpg'),type:'jpeg',quality:78});
  await page.locator('#case').selectOption('1');await page.locator('#map-unavailable').waitFor();assert.equal(await source(page),oldSource);assert.equal(await page.locator('#prediction').inputValue(),note);assert.equal(await page.locator('#run-output').innerText(),oldOutput);
  const cache=await media(page,next.id);assert.deepEqual(cache,retainedFiles.map(name=>name.slice(6)).sort());const modules=await page.evaluate(async id=>{const name=(await caches.keys()).find(n=>n.endsWith('release-'+id));return (await(await caches.open(name)).keys()).map(r=>new URL(r.url).pathname.split('/').at(-1)).filter(n=>n==='launch-observation.mjs')},next.id);assert.deepEqual(modules,['launch-observation.mjs']);
  events.push({afterRestart:{commit:next.commit,release:next.id,oldSource,note,oldOutput,starter,tinySource,tiny,cached:cache,modules,completion:true,case:'partial-16',tinyCase:'three',undoPreparation:true,undoRestore:true,modelWithdrawal:true}});
  console.log('Actual merged-main offline upgrade preserved legacy selection, draft, prediction, completion, prior stdout, prepare/undo, restore/undo; tiny actual offline run and all 42 media verified.');
}finally{await writeFile(join(out,'offline.json'),JSON.stringify(events,null,2)+'\n');for(const close of after)await close();}
