import {chromium} from '/workspace/cuda-python-lab/node_modules/playwright-core/index.mjs';
import {writeFile,mkdtemp,rm} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
const out='/workspace/cuda-python-lab/docs/testing/issue-174/combined-main',results=[];
const target='http://localhost:4174/#lesson/first-value';
async function capture(page,path,mode){
 if(mode!=='truezoom'){await page.screenshot({path});return;}
 const cdp=await page.context().newCDPSession(page);
 const {data}=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true});
 await writeFile(path,Buffer.from(data,'base64'));await cdp.detach();
}
async function measure(page,{theme,mode,physicalWidth}){
 await page.locator('#code-runner-open .lab-header-badge').waitFor();await page.locator('#source').waitFor();
 await page.evaluate(()=>scrollTo(0,0));
 const result=await page.evaluate(()=>{
  const header=document.querySelector('header'),els=Array.from(header.querySelectorAll('.site-nav button'));
  const box=el=>{const {x,y,width,height}=el.getBoundingClientRect();return {x,y,width,height};};
  return {innerWidth,dpr:devicePixelRatio,documentWidth:document.documentElement.scrollWidth,headerWidth:header.clientWidth,headerScrollWidth:header.scrollWidth,
   theme:document.documentElement.dataset.theme,taskTop:document.querySelector('#task-action').getBoundingClientRect().top+scrollY, guidedTop:document.querySelector('#guided-title').getBoundingClientRect().top+scrollY, runTop:document.querySelector('#run').getBoundingClientRect().top+scrollY,
   breadcrumb:document.querySelector('#course-location [aria-current="page"]')?.textContent,
   controls:els.map(el=>({id:el.id,...box(el),label:el.querySelector('.lab-runner-label,.lab-header-label')?.textContent,badge:el.querySelector('.lab-header-badge')?.dataset.badge}))};
 });
 assert.equal(result.theme,theme);assert.equal(result.documentWidth,result.innerWidth);assert.ok(result.headerScrollWidth<=result.headerWidth);
 // The 2200px regression is the cooperative cold-entry task gate; Lesson 1
 // contains its full worked example before Try it yourself. Compare its actual
 // task/run offsets against the accepted main build rather than invent a gate.
 const base=await page.context().newPage();await base.goto(target.replace(':4174',':4175'));await base.locator('#source').waitFor();
 if(await base.evaluate(()=>document.documentElement.dataset.theme)!==theme)await base.locator('#theme').click();
 await base.evaluate(()=>scrollTo(0,0));
 const baseline=await base.evaluate(()=>({taskTop:document.querySelector('#task-action').getBoundingClientRect().top+scrollY,guidedTop:document.querySelector('#guided-title').getBoundingClientRect().top+scrollY,runTop:document.querySelector('#run').getBoundingClientRect().top+scrollY}));
 await base.close();result.baseline=baseline;
 assert.ok(result.guidedTop<=baseline.guidedTop+1&&result.runTop<=baseline.runTop+1,JSON.stringify(result));
 assert.deepEqual(result.controls.map(c=>c.label),['Code runner','Offline','Theme']);
 for(const c of result.controls){assert.ok(c.width>=48&&c.height>=48);assert.ok(c.x>=0&&c.x+c.width<=result.innerWidth+0.5);}
 for(let i=0;i<result.controls.length;i++)for(let j=i+1;j<result.controls.length;j++){
 const a=result.controls[i],b=result.controls[j];assert.ok(a.x+a.width<=b.x+0.5||b.x+b.width<=a.x+0.5||a.y+a.height<=b.y+0.5||b.y+b.height<=a.y+0.5);
 }
 assert.equal(result.controls[0].badge,'neutral');
 assert.equal(result.breadcrumb,'Write your first GPU value');
 if(mode==='truezoom'){assert.equal(result.dpr,2);assert.equal(result.innerWidth,physicalWidth/2);}
 await page.locator('header').first().screenshot({path:out+'/'+mode+'-header-'+physicalWidth+'-'+theme+'.png'});
 await page.locator('#course-nav > summary').focus();await page.keyboard.press('Enter');
 await page.locator('#course-part-links').waitFor();
 assert.equal(await page.locator('#course-part-links a').count(),5);
 assert.equal(await page.locator('#lesson-nav .lesson-link').count(),53);
 await page.locator('#part-embedded-contents-jump').focus();await page.keyboard.press('Enter');
 await page.waitForFunction(()=>document.activeElement?.id==='contents-part-embedded-title');
 await page.locator('#contents-part-embedded-title').scrollIntoViewIfNeeded();
 await capture(page,out+'/'+mode+'-drawer-'+physicalWidth+'-'+theme+'.png',mode);
 await page.keyboard.press('Escape');
 assert.equal(await page.locator('#course-nav > summary').evaluate(el=>el===document.activeElement),true);
 await page.evaluate(()=>scrollTo(0,0));
 assert.ok(await page.locator('#course-nav > summary').evaluate(el=>el.getBoundingClientRect().top>=document.querySelector('header').getBoundingClientRect().bottom));
 result.drawerFocus='restored';results.push({mode,physicalWidth,...result});
 if(mode==='truezoom'){const cdp=await page.context().newCDPSession(page);const {data}=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true});await writeFile(out+'/'+mode+'-actual-'+physicalWidth+'-'+theme+'.png',Buffer.from(data,'base64'));await cdp.detach();}
}
const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});
try {
 for(const physicalWidth of [320,360,390])for(const theme of ['light','dark']){
  const context=await browser.newContext({viewport:{width:physicalWidth,height:900},colorScheme:theme,hasTouch:true});const page=await context.newPage();
  await page.goto(target);await measure(page,{theme,mode:'css-px',physicalWidth});await context.close();
 }
}finally{await browser.close();}
for(const physicalWidth of [780,1440]){
 const profile=await mkdtemp('/tmp/cuda174-combined-profile-');
 const context=await chromium.launchPersistentContext(profile,{headless:true,executablePath:'/usr/bin/chromium',viewport:null,args:['--window-size='+physicalWidth+',1000']});
 try{
  const page=await context.newPage();await page.goto(target);
  await page.locator('#code-runner-open .lab-header-badge').waitFor();
  const settings=await context.newPage();await settings.goto('chrome://settings/appearance');await settings.locator('#zoomLevel').selectOption({label:'200%'});
  await page.waitForFunction(()=>devicePixelRatio>=2);await page.bringToFront();
  for(const theme of ['light','dark']){
   if(await page.evaluate(()=>document.documentElement.dataset.theme)!==theme)await page.locator('#theme').click();
   await page.waitForFunction(theme=>document.documentElement.dataset.theme===theme,theme);
   await measure(page,{mode:'truezoom',physicalWidth,theme});
  }
 }finally{await context.close();await rm(profile,{recursive:true,force:true});}
}
await writeFile(out+'/combined-focus.json',JSON.stringify(results,null,2));console.log(JSON.stringify(results,null,2));
