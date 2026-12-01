import {chromium} from '/workspace/cuda119-a/node_modules/playwright-core/index.mjs';
import {lessons,modules} from '/workspace/cuda119-a/src/course.mjs';
import {appendFile} from 'node:fs/promises';
import {join} from 'node:path';
import assert from 'node:assert/strict';
const root=process.argv[2],out=join(root,'targeted'),base='http://127.0.0.1:38719/';
const browser=await chromium.launch({executablePath:'/usr/bin/chromium'});
const order=modules.flatMap(m=>m.lessons),selectors={reduction:'#reduction-blocks button',histogram:'#histogram-tokens button','tiled-transpose':'#tile-pitches button',matmul:'#mat-output button',precision:'#precision-threads button','sync-debug':'#sync-debug-blocks button'};
const color=rgb=>rgb.match(/[\d.]+/g)?.slice(0,3).map(Number);
const luminance=rgb=>rgb.map(x=>x/255).map(x=>x<=0.04045?x/12.92:((x+0.055)/1.055)**2.4).reduce((a,x,i)=>a+x*[.2126,.7152,.0722][i],0);
try{
 for(const [width,theme] of [[390,'light'],[820,'dark']]){
  const page=await browser.newPage({viewport:{width,height:900},colorScheme:theme,hasTouch:true,reducedMotion:'reduce'});
  for(const slug of [...Object.keys(selectors),'fusion','first-value']){
   if(width===390&&['reduction','histogram'].includes(slug))continue;
   await page.goto(base+'#lesson/'+slug);await page.locator('#run').waitFor();
   const i=order.indexOf(slug);
   const links=await page.locator('a.lesson-card').evaluateAll(els=>els.filter(e=>e.querySelector('.lesson-direction')).map(e=>[e.textContent.trim(),e.getAttribute('href')]));
   const expected=[i===0?'#course':'#lesson/'+order[i-1],i===order.length-1?'#course':'#lesson/'+order[i+1]];
   assert.deepEqual(links.map(x=>x[1]),expected);
   const loc=await page.locator('#course-location').innerText();
   const controls=[];
   if(selectors[slug]){
    const buttons=page.locator(selectors[slug]+':visible');
    if(await buttons.count()>1){
      const target=buttons.nth(1);await target.scrollIntoViewIfNeeded();
      const b=await target.boundingBox(),before=await page.evaluate(()=>scrollY);
      await target.tap();
      const after=await page.evaluate(()=>scrollY);
      const state=await target.evaluate(e=>({label:e.getAttribute('aria-label')||e.innerText,pressed:e.getAttribute('aria-pressed'),focus:document.activeElement===e}));
      await target.focus();await target.press('ArrowRight');
      controls.push({before,after,size:b,state,keyFocus:await page.evaluate(()=>({id:document.activeElement?.id,text:document.activeElement?.innerText,aria:document.activeElement?.getAttribute('aria-label'),scrollY}))});
      await page.screenshot({path:join(out,width+'-'+theme+'-'+slug+'-touch.jpg'),type:'jpeg',quality:78});
    }
   }
   const style=await page.locator('#run').evaluate(e=>({fg:getComputedStyle(e).color,bg:getComputedStyle(e).backgroundColor}));
   const fg=color(style.fg),bg=color(style.bg),ratio=(Math.max(luminance(fg),luminance(bg))+.05)/(Math.min(luminance(fg),luminance(bg))+.05);
   await appendFile(join(out,'interaction.jsonl'),JSON.stringify({width,theme,slug,links,location:loc,controls,runContrast:{...style,ratio},rootOverflow:await page.evaluate(()=>document.documentElement.scrollWidth-innerWidth)})+'\n');
  }
  await page.close();
 }
}finally{await browser.close();}
