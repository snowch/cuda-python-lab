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
  const url=await serveBuild(t,{prefix:'/cuda-python-lab/',directory:()=>directory});
  const browser=await launchChromium(t),ctx=await browser.newContext({viewport:{width:390,height:844}});
  await ctx.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  const vector=await ctx.newPage(),stride=await ctx.newPage();
  await vector.goto(url+'#lesson/vector-add');await editor(vector).waitFor();await install(vector);
  await stride.goto(url+'#lesson/grid-stride');await editor(stride).waitFor();
  await vector.locator('#case').selectOption('1');await saved(vector);
  const vectorSource=(await source(vector)).replace('kernel[3, 16]','kernel[1, 32]');
  const strideSource=(await source(stride)).replace('kernel[2, 8]','kernel[2, 4]');
  await edit(vector,vectorSource);await edit(stride,strideSource);
  await vector.locator('#prediction').fill('The 33rd value is untouched.');
  await stride.locator('#prediction').fill('Thread 3 visits indices 3, 11, 19 and 27.');
  await vector.locator('#complete').check();await saved(vector);await saved(stride);
  assert.ok((await media(vector,old.id)).includes('vector-add/walkthrough.mp4'));
  await ctx.setOffline(true);
  await vector.reload();await editor(vector).waitFor();
  const beforeVector=await run(vector);
  assert.equal(JSON.parse(beforeVector.slice(6)).at(-1),0);
  await vector.locator('#walkthrough > summary').click();
  const caption=await play(vector,'vector-add',40);
  assert.match(caption,/writes ninety-nine/);
  await ctx.setOffline(false);
  directory=dir(newBuild);
  await openStatus(vector);await vector.locator('#check-update').click();
  await vector.locator('#version-status').filter({hasText:'Update available'}).waitFor({timeout:90000});
  await vector.locator('#download-update').click();
  await vector.locator('#restart-update').waitFor({timeout:90000});
  assert.equal(await release(vector),old.id);assert.equal(await release(stride),old.id);
  await ctx.setOffline(true);
  assert.match(await play(vector,'vector-add',40),/writes ninety-nine/);
  const beforeStride=await run(stride);
  assert.equal(JSON.parse(beforeStride.slice(6)).at(-1),70);
  events.push({beforeRestart:{bothTabs:old.id,beforeVector,beforeStride,caption}});
  await vector.locator('#restart-update').click();
  for(const page of [vector,stride]){
    await page.waitForFunction(id=>document.querySelector('meta[name="gpu-release"]')?.content===id,next.id,{timeout:90000});
    await editor(page).waitFor();
  }
  assert.equal(await source(vector),vectorSource);assert.equal(await source(stride),strideSource);
  assert.equal(await vector.locator('#case').inputValue(),'1');
  assert.equal(await vector.locator('#prediction').inputValue(),'The 33rd value is untouched.');
  assert.equal(await stride.locator('#prediction').inputValue(),'Thread 3 visits indices 3, 11, 19 and 27.');
  assert.equal(await vector.locator('#complete').isChecked(),true);
  assert.equal(await run(vector),beforeVector);assert.equal(await run(stride),beforeStride);
  await vector.locator('#walkthrough').evaluate(el=>el.open=true);
  assert.equal(await vector.locator('#walkthrough-transcript h3:visible').count(),4);
  assert.equal(await vector.locator('video').count(),0);
  assert.equal(await stride.locator('#stride-apply').isVisible(),true);
  await stride.locator('#stride-rule').selectOption('block');
  await stride.locator('#stride-kind').selectOption('count');
  await stride.locator('#stride-apply').click();
  await stride.locator('#prediction-prompt').filter({hasText:'visit counter'}).waitFor();
  const counter=await run(stride);
  assert.deepEqual(JSON.parse(counter.slice(6)),[1,1,1,1,...Array(31).fill(2)]);
  await stride.locator('#walkthrough > summary').click();
  const gridCaption=await play(stride,'grid-stride',40);
  const retained=await media(stride,next.id);
  assert.equal(retained.length,45);assert.ok(retained.every(name=>!name.startsWith('vector-add/')));
  events.push({afterRestart:{bothTabs:next.id,counter,gridCaption,sourcePreserved:true,notesPreserved:true,completed:true,retained}});
  await ctx.setOffline(false);
  const fresh=await browser.newContext(), freshPage=await fresh.newPage(),requests=[];
  fresh.on('request',request=>{if(request.url().includes('/media/'))requests.push(request.url());});
  await freshPage.goto(url+'#lesson/vector-add');await editor(freshPage).waitFor();await install(freshPage);
  assert.deepEqual(await media(freshPage,next.id),retained);
  assert.ok(requests.every(s=>!s.includes('/media/vector-add/')));
  events.push({cleanInstall:{release:next.id,media:retained.length,vectorMediaRequests:0}});
  console.log('Verified both old tabs, the offline restart, byte-exact work, the offline atomic run, retained captions and clean media inventory.');
} finally {
  await writeFile(join(out,'offline.json'),JSON.stringify(events,null,2)+'\n');
  for(const close of after)await close();
}
