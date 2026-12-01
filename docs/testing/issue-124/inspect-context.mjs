// Context and zoom-equivalent checks; run after npm run build.
import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {serveBuild,launchChromium} from '../../../tests/browser-support.mjs';
const root=dirname(fileURLToPath(import.meta.url)),clean=[];
const t={after:fn=>clean.unshift(fn),diagnostic:console.log};
const url=await serveBuild(t),browser=await launchChromium(t),records=[];
try{
  for(const theme of ['light','dark']){
    // 720 CSS pixels at DPR2 approximate the space of a 1440px screen at 200%.
    // This is viewport emulation, not a claim of native browser or OS zoom.
    const page=await browser.newPage({viewport:{width:720,height:900},deviceScaleFactor:2,colorScheme:theme,reducedMotion:'reduce',hasTouch:true});
    const errors=[];page.on('pageerror',e=>errors.push(e.message));
    for(const slug of ['vector-add','divergence','reduction','histogram','scan','tiled-transpose','matmul']){
      await page.goto(url+'#lesson/'+slug);await page.locator('#run').waitFor();
      const data=await page.evaluate(()=>{
        const main=document.querySelector('main'),visible=el=>el.getClientRects().length>0;
        const model=Array.from(main.querySelectorAll('h1,h2,h3,p')).filter(visible).map(el=>[el.tagName,el.innerText]).slice(0,55);
        const actions=Array.from(main.querySelectorAll('button,input,textarea,select')).filter(visible).filter(el=>!el.closest('.logical-tiles,.sector-lanes,.sector-matrix,.cm-editor'));
        const names=actions.map(el=>({tag:el.tagName,id:el.id,name:el.getAttribute('aria-label')||el.textContent.trim()||el.labels?.[0]?.innerText||el.getAttribute('title')||''}));
        return {title:main.querySelector('h1').innerText,model,names,width:document.documentElement.scrollWidth,viewport:innerWidth,dpr:devicePixelRatio,theme:document.documentElement.dataset.theme};
      });
      assert.equal(data.width,720);assert.equal(data.viewport,720);assert.equal(data.dpr,2);assert.equal(data.theme,theme);
      records.push({slug,...data});
      await page.locator('h1').evaluate(el=>el.scrollIntoView({block:'start'}));
      await page.screenshot({path:join(root,'context-720-'+theme+'-'+slug+'.jpg'),type:'jpeg',quality:76});
    }
    assert.deepEqual(errors,[]);await page.close();
  }
  await writeFile(join(root,'context-zoom.json'),JSON.stringify(records,null,2));
}finally{for(const close of clean)await close();}
