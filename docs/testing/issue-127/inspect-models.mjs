import assert from 'node:assert/strict';
import {writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {launchChromium,serveBuild} from '../../../tests/browser-support.mjs';
import {measureCompactFlow} from '../../../tests/compact-experiment-support.mjs';

const evidence=process.env.CUDA127_EVIDENCE;
const cleanup=[];
const t={after:fn=>cleanup.unshift(fn),diagnostic:console.log};
const base=await serveBuild(t),browser=await launchChromium(t);
const records=[];
try{
  for(const [width,dpr] of [[320,1],[390,1],[720,2],[820,1],[1440,1]])for(const colorScheme of ['light','dark']){
    const page=await browser.newPage({viewport:{width,height:900},deviceScaleFactor:dpr,colorScheme,hasTouch:true,reducedMotion:'reduce'});
    const id=name=>page.locator('#'+name);
    const cell=(group,index)=>id(group).locator(`[data-index="${index}"]`);
    for(const [slug,reveal] of Object.entries({matmul:'mat-reveal',softmax:'soft-reveal',gather:'gather-reveal',stencil:'stencil-reveal'})){
      await page.goto(base+'#lesson/'+slug);
      await id(reveal).locator(':scope > summary').press('Enter');
      let control,status;
      if(slug==='matmul'){
        await cell('mat-outputs',34).tap();
        control=cell('mat-outputs',34);status=id('mat-dot');
        assert.match(await status.innerText(),/out\[4, 6\] = 6.5/);
        const next=id(reveal).locator('[data-next]');
        for(let i=0;i<4;i++)await next.press('Enter');
        assert.match(await id('mat-stage').innerText(),/Pass 2/);
        await cell('mat-a-shared',2).tap();
        assert.match(await id('mat-slot').innerText(),/outside.*writes zero/);
      }else if(slug==='softmax'){
        await id('case').selectOption('1');
        control=cell('soft-lanes',0);status=id('soft-lane-note');
        await control.tap();
        assert.match(await status.innerText(),/visits columns 0 and 32/);
        assert.match(await id('soft-normalization').innerText(),/maximum.*Denominator/);
      }else if(slug==='gather'){
        await id('case').selectOption('1');
        control=cell('gather-lanes',1);status=id('gather-path');
        await control.tap();
        assert.match(await status.innerText(),/values\[8\].*108/);
        assert.match(await id('gather-sectors').innerText(),/Indices reads 1.*Values reads 8/);
      }else{
        await id('case').selectOption('2');
        await cell('stencil-blocks',1).tap();
        control=cell('stencil-outputs',4);status=id('stencil-path');
        await control.tap();
        assert.match(await status.innerText(),/out\[12\]/);
      }
      await control.focus();
      const before=await page.evaluate(()=>scrollY);
      await control.press('Enter');
      assert.equal(await control.evaluate(el=>el===document.activeElement),true);
      assert.equal(await page.evaluate(()=>scrollY),before);
      const g=await measureCompactFlow(page);
      assert.equal(g.scrollWidth,width);
      assert.ok(g.editorToRun<=44);
      const description=await status.innerText();
      records.push({slug,width,dpr,colorScheme,description,scrollY:before,...g});
      if(evidence&&(width===390||width===720||width===820)){
        await status.evaluate(el=>el.scrollIntoView({block:'center'}));
        await page.screenshot({path:join(evidence,`${width}-${colorScheme}-${slug}-model.jpg`),type:'jpeg',quality:72});
      }
      if(evidence)await writeFile(join(evidence,'models.json'),JSON.stringify(records,null,2));
    }
    await page.close();
  }
}finally{for(const fn of cleanup)await fn();}
