import {chromium} from '/workspace/cuda-python-lab/node_modules/playwright-core/index.mjs';
import {strict as assert} from 'node:assert';
import {writeFile} from 'node:fs/promises';
const base='https://snowch.github.io/cuda-python-lab/', sha='fadf317157dd091f7e27c2c2304c0cc028387d8d', release='59901bc16f9d5c14f322ef4ebc4f1deca8fbeaf9e848b7f3509c1aba179c26ab', out='/tmp/cuda174-publication';
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',headless:true});
const context=await browser.newContext({viewport:{width:390,height:900},hasTouch:true,reducedMotion:'reduce',colorScheme:'light'});
await context.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
const page=await context.newPage(), runner=page.locator('#code-runner-open'), offline=page.locator('#app-status-open'), status=page.locator('#run-status'), editor=page.getByRole('textbox',{name:'Python program source'});
const records=[],errors=[],capture=async(name)=>{await page.locator('header').first().screenshot({path:out+'/'+name+'.png'});};
page.on('pageerror',e=>errors.push(e.message));
const assertBadge=async(el,state)=>{
 await page.waitForFunction(({id,state})=>document.querySelector('#'+id+' .lab-header-badge')?.dataset.badge===state,{id:await el.getAttribute('id'),state},{timeout:120000});
 records.push({event:'badge',tool:await el.getAttribute('id'),state,label:await el.getAttribute('aria-label'),title:await el.getAttribute('title'),at:new Date().toISOString()});
};
const ready=()=>page.waitForFunction(()=>window.cudaPythonCodeRunner?.state==='ready',null,{timeout:120000});
try{
 const response=await page.goto(base+'#lesson/first-value',{waitUntil:'domcontentloaded'});assert.equal(response.status(),200);await editor.waitFor();
 assert.equal(await page.locator('meta[name="gpu-release"]').getAttribute('content'),release);
 const manifest=await page.evaluate(async()=>await(await fetch('release.json',{cache:'no-store'})).json());assert.equal(manifest.commit,sha);assert.equal(manifest.id,release);
 await writeFile(out+'/release.json',JSON.stringify(manifest,null,2));
 records.push({event:'publication',url:page.url(),browser:browser.version(),sha,release,files:manifest.files.length,bytes:manifest.bytes});
 await assertBadge(runner,'neutral');await capture('initial');
 await runner.tap();await page.locator('[data-runner-start]').tap();await assertBadge(runner,'busy');await page.keyboard.press('Escape');await capture('initialising');
 await ready();await assertBadge(runner,'ready');await capture('ready');
 await page.locator('#run').tap();await assertBadge(runner,'busy');await capture('running');
 await status.filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:120000});await assertBadge(runner,'ready');
 const first=await page.locator('#run-output').textContent();assert.equal(first,'out = [42.0]');records.push({event:'actual run',output:first});
 await page.evaluate(()=>location.hash='lesson/vector-add');await page.getByRole('heading',{name:'One thread, one element',exact:true}).waitFor();await assertBadge(runner,'ready');
 await page.evaluate(()=>location.hash='lesson/first-value');await editor.waitFor();await page.waitForFunction(()=>document.querySelector('#run-output')?.textContent==='out = [42.0]');records.push({event:'route-return',output:await page.locator('#run-output').textContent()});
 await editor.press('ControlOrMeta+a');await page.keyboard.insertText('raise ValueError("published learner error")');await page.locator('#run').tap();
 await page.locator('#run-output').filter({hasText:'published learner error'}).waitFor({timeout:120000});await assertBadge(runner,'ready');records.push({event:'learner error',status:await status.textContent(),output:await page.locator('#run-output').textContent()});await capture('program-error-ready');
 // Reset source through the actual editor control? Preserve real draft/error as proof.
 await page.locator('#prediction').fill('Published status verification saved offline');
 await page.locator('#work-status').filter({hasText:'Learner work saved'}).waitFor();
 for(const width of [320,360,390,820,1440])for(const theme of ['light','dark']){
  await page.setViewportSize({width,height:900});
  if(await page.evaluate(()=>document.documentElement.dataset.theme)!==theme)await page.locator('#theme').tap();
  await page.waitForFunction(theme=>document.documentElement.dataset.theme===theme,theme);
  const geometry=await page.evaluate(()=>{
   const box=el=>{const {x,y,width,height}=el.getBoundingClientRect();return{x,y,width,height};};const controls=[...document.querySelectorAll('header .site-nav button')];
   return {innerWidth,scrollWidth:document.documentElement.scrollWidth,theme:document.documentElement.dataset.theme,controls:controls.map(el=>({id:el.id,...box(el),label:el.querySelector('.lab-runner-label,.lab-header-label')?.textContent,badge:el.querySelector('.lab-header-badge')?.dataset.badge,icon:box(el.querySelector('.lab-header-visual')),overlay:el.querySelector('.lab-header-badge')?box(el.querySelector('.lab-header-badge')):null}))};
  });
  assert.equal(geometry.innerWidth,width);assert.equal(geometry.scrollWidth,width);assert.equal(geometry.theme,theme);assert.deepEqual(geometry.controls.map(c=>c.label),['Code runner','Offline','Theme']);
  for(const c of geometry.controls){assert.ok(c.width>=48&&c.height>=48);assert.ok(c.x>=0&&c.x+c.width<=width+0.5);if(c.overlay){assert.equal(c.overlay.width,15);assert.equal(c.overlay.height,15);assert.ok(Math.abs(c.overlay.x+c.overlay.width-c.icon.x-c.icon.width-5)<1);assert.ok(Math.abs(c.overlay.y+c.overlay.height-c.icon.y-c.icon.height-3)<1);}}
  for(let i=0;i<geometry.controls.length;i++)for(let j=i+1;j<geometry.controls.length;j++){const a=geometry.controls[i],b=geometry.controls[j];assert.ok(a.x+a.width<=b.x+0.5||b.x+b.width<=a.x+0.5||a.y+a.height<=b.y+0.5||b.y+b.height<=a.y+0.5);}
  await runner.focus();await page.keyboard.press('Enter');await page.locator('#code-runner-dialog').waitFor();await page.keyboard.press('Escape');assert.equal(await runner.evaluate(el=>el===document.activeElement),true);
  await capture('responsive-'+width+'-'+theme);records.push({event:'responsive',...geometry});
 }
 await page.setViewportSize({width:390,height:900});if(await page.evaluate(()=>document.documentElement.dataset.theme)!=='light')await page.locator('#theme').tap();
 await runner.tap();await page.locator('[data-runner-free]').tap();await assertBadge(runner,'neutral');await page.keyboard.press('Escape');await capture('released');
 await runner.tap();await page.locator('[data-runner-start]').tap();await assertBadge(runner,'busy');await page.locator('[data-runner-stop]').tap();await assertBadge(runner,'neutral');await page.keyboard.press('Escape');await capture('cancelled');
 // Real online service-worker save, then a disconnected reload.
 await page.waitForFunction(()=>!!navigator.serviceWorker.controller,null,{timeout:60000});await offline.tap();
 await page.locator('#download-update').filter({hasText:'Save offline copy'}).waitFor({timeout:60000});
 await page.locator('#download-update').tap();await assertBadge(offline,'busy');await page.screenshot({path:out+'/offline-saving.png'});
 await page.locator('#version-status').filter({hasText:'Downloaded and ready to use offline'}).waitFor({timeout:180000});await assertBadge(offline,'saved');
 await page.locator('#app-status-close').tap();await capture('offline-saved');
 await context.setOffline(true);await page.reload();await editor.waitFor({timeout:60000});
 assert.equal(await page.locator('meta[name="gpu-release"]').getAttribute('content'),release);await assertBadge(offline,'saved');
 assert.equal(await page.locator('#prediction').inputValue(),'Published status verification saved offline');assert.match(await page.locator('#run-output').textContent(),/published learner error/);
 await capture('offline-reload');records.push({event:'actual disconnected reload',online:await page.evaluate(()=>navigator.onLine),result:await page.locator('#run-output').textContent(),prediction:await page.locator('#prediction').inputValue()});
 assert.equal(await page.evaluate(()=>navigator.onLine),false);
 assert.deepEqual(errors,[]);
 console.log('PUBLICATION_BROWSER_PASS',records.length);
} catch(error) {
 console.error(error);await page.screenshot({path:out+'/failed.png'}).catch(()=>{});process.exitCode=1;
} finally {await writeFile(out+'/records.json',JSON.stringify({records,errors},null,2));await browser.close();}
