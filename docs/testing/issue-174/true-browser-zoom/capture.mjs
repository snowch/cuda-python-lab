import {chromium} from '/workspace/cuda-python-lab/node_modules/playwright-core/index.mjs';
import {writeFile,mkdtemp,rm} from 'node:fs/promises';
import {strict as assert} from 'node:assert';
const out='/tmp/cuda174-truezoom', results=[];
for(const physicalWidth of [1440,780]) {
  const profile=await mkdtemp('/tmp/cuda174-chromium-');
  const context=await chromium.launchPersistentContext(profile,{headless:true,executablePath:'/usr/bin/chromium',viewport:null,args:['--window-size='+physicalWidth+',1000']});
  try{
    const page=await context.newPage();await page.goto('http://localhost:4174/#lesson/first-value');
    await page.locator('#code-runner-open .lab-header-badge').waitFor();
    const settings=await context.newPage();await settings.goto('chrome://settings/appearance');
    await settings.locator('#zoomLevel').selectOption({label:'200%'});
    await page.waitForFunction(()=>devicePixelRatio>=2);
    await page.bringToFront();
    for(const theme of ['light','dark']){
      if(await page.evaluate(()=>document.documentElement.dataset.theme)!==theme)await page.locator('#theme').click();
      await page.waitForFunction(theme=>document.documentElement.dataset.theme===theme,theme);
      const geometry=await page.evaluate(()=>{
       const header=document.querySelector('header'),els=Array.from(header.querySelectorAll('.site-nav button'));
       return {innerWidth,innerHeight,dpr:devicePixelRatio,documentWidth:document.documentElement.scrollWidth,headerWidth:header.clientWidth,headerScrollWidth:header.scrollWidth,
        theme:document.documentElement.dataset.theme,controls:els.map(el=>{const {x,y,width,height}=el.getBoundingClientRect();return {id:el.id,x,y,width,height};})};
      });
      assert.equal(geometry.dpr,2);assert.equal(geometry.innerWidth,physicalWidth/2);
      assert.ok(geometry.documentWidth<=geometry.innerWidth);
      assert.ok(geometry.headerScrollWidth<=geometry.headerWidth);
      for(const control of geometry.controls){assert.ok(control.width>=48&&control.height>=48);assert.ok(control.x>=0&&control.x+control.width<=geometry.innerWidth+0.5);}
      results.push({physicalWidth,...geometry});
      const cdp=await context.newCDPSession(page);
      const {data}=await cdp.send('Page.captureScreenshot',{format:'png',fromSurface:true});
      await writeFile(out+'/truezoom-'+physicalWidth+'-'+theme+'.png',Buffer.from(data,'base64'));
      await cdp.detach();
    }
  } finally{await context.close();await rm(profile,{recursive:true,force:true});}
}
await writeFile(out+'/truezoom.json',JSON.stringify(results,null,2));
console.log(JSON.stringify(results,null,2));
