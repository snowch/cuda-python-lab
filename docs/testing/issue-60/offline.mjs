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
  assert.deepEqual(retired,['media/grid-stride/captions.vtt','media/grid-stride/poster.webp','media/grid-stride/walkthrough.mp4']);
  const retainedFiles=Object.keys(after).filter(name=>name.startsWith('media/'));
  for(const name of retainedFiles) assert.deepEqual(after[name],before[name]);
  events.push({manifest:{old:old.id,new:next.id,before:old.bytes,after:next.bytes,
    gross:retired.reduce((sum,name)=>sum+before[name].bytes,0),net:old.bytes-next.bytes,
    removed:retired,retained:Object.fromEntries(retainedFiles.map(name=>[name,after[name].sha256]))}});
  const url=await serveBuild(t,{prefix:'/cuda-python-lab/',directory:()=>directory});
  const browser=await launchChromium(t),ctx=await browser.newContext({viewport:{width:390,height:844}});
  await ctx.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  const grid=await ctx.newPage(),transfers=await ctx.newPage();
  await grid.goto(url+'#lesson/grid-stride');await editor(grid).waitFor();await install(grid);
  await transfers.goto(url+'#lesson/transfers');await editor(transfers).waitFor();
  await transfers.locator('#case').selectOption('1');await saved(transfers);
  const gridSource=(await source(grid)).replace('kernel[2, 8]','kernel[2, 4]');
  const transferSource=(await source(transfers))+'# My original affine draft\n';
  await edit(grid,gridSource);await edit(transfers,transferSource);
  await grid.locator('#prediction').fill('Thread 3 visits 3, 11, 19 and 27.');
  await transfers.locator('#prediction').fill('The three copies request 96 logical bytes.');
  await grid.locator('#complete').check();await saved(grid);await saved(transfers);
  assert.ok((await media(grid,old.id)).includes('grid-stride/walkthrough.mp4'));
  await ctx.setOffline(true);
  await grid.reload();await editor(grid).waitFor();
  const beforeGrid=await run(grid);
  assert.equal(JSON.parse(beforeGrid.slice(6)).at(-1),70);
  await grid.locator('#walkthrough > summary').click();
  const caption=await play(grid,'grid-stride',40);
  assert.match(caption,/visits indices three and/);
  await ctx.setOffline(false);directory=dir(newBuild);
  await openStatus(grid);await grid.locator('#check-update').click();
  await grid.locator('#version-status').filter({hasText:'Update available'}).waitFor({timeout:90000});
  await grid.locator('#download-update').click();
  await grid.locator('#restart-update').waitFor({timeout:90000});
  for(const page of [grid,transfers]) assert.equal(await release(page),old.id);
  await ctx.setOffline(true);
  assert.equal(await play(grid,'grid-stride',40),caption);
  const beforeTransfer=await run(transfers);
  assert.equal(JSON.parse(beforeTransfer.slice(6)).at(-1),6.25);
  events.push({beforeRestart:{bothTabs:old.id,beforeGrid,beforeTransfer,caption}});
  await grid.locator('#restart-update').click();
  for(const page of [grid,transfers]){
    await page.waitForFunction(id=>document.querySelector('meta[name="gpu-release"]')?.content===id,next.id,{timeout:90000});
    await editor(page).waitFor();
  }
  assert.equal(await source(grid),gridSource);assert.equal(await source(transfers),transferSource);
  assert.equal(await transfers.locator('#case').inputValue(),'1');
  assert.equal(await grid.locator('#prediction').inputValue(),'Thread 3 visits 3, 11, 19 and 27.');
  assert.equal(await transfers.locator('#prediction').inputValue(),'The three copies request 96 logical bytes.');
  assert.equal(await grid.locator('#complete').isChecked(),true);
  assert.equal(await run(grid),beforeGrid);assert.equal(await run(transfers),beforeTransfer);
  await grid.locator('#walkthrough').evaluate(el=>el.open=true);
  assert.equal(await grid.locator('#walkthrough-transcript h3:visible').count(),4);
  assert.equal(await grid.locator('video').count(),0);
  await saved(transfers);
  await transfers.locator('#transfer-policy').selectOption('every');
  await transfers.locator('#transfer-launches').selectOption('3');
  await transfers.locator('#transfer-apply').click();
  await transfers.locator('#prediction-prompt').filter({hasText:'3 launches'}).waitFor();
  const comparison=await run(transfers);
  assert.match(comparison,/logical bytes = 192 96$/);
  await transfers.locator('#walkthrough').evaluate(el=>el.open=true);
  const retainedCaption=await play(transfers,'transfers',45);
  assert.match(retainedCaption,/one hundred thirty-two/);
  const retained=await media(transfers,next.id);
  assert.deepEqual(retained,retainedFiles.map(name=>name.slice(6)).sort());
  events.push({afterRestart:{bothTabs:next.id,comparison,retainedCaption,sourcePreserved:true,notesPreserved:true,completed:true}});
  await ctx.setOffline(false);
  const fresh=await browser.newContext(), freshPage=await fresh.newPage(),requests=[];
  fresh.on('request',request=>{if(request.url().includes('/media/'))requests.push(request.url());});
  await freshPage.goto(url+'#lesson/grid-stride');await editor(freshPage).waitFor();await install(freshPage);
  assert.deepEqual(await media(freshPage,next.id),retained);
  assert.ok(requests.every(url=>!url.includes('/media/grid-stride/')));
  events.push({cleanInstall:{release:next.id,media:retained.length,gridStrideMediaRequests:0}});
  console.log('Verified both old tabs, explicit offline restart, exact learner work, actual offline comparison, retained captions and clean media.');
} finally {
  await writeFile(join(out,'offline.json'),JSON.stringify(events,null,2)+'\n');
  for(const close of after)await close();
}
