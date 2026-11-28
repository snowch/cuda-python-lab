import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
import {resolve,join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {launchChromium,serveBuild} from '../../../tests/browser-support.mjs';

const [out,baseline]=process.argv.slice(2);
await mkdir(out,{recursive:true});
const cleanup=[], t={after:fn=>cleanup.unshift(fn),diagnostic:console.log};
try {
  const url=await serveBuild(t), browser=await launchChromium(t);
  const old=baseline && await serveBuild(t,{directory:pathToFileURL(resolve(baseline)+'/')});
  for(const [width,height] of [[320,740],[390,844],[820,1180],[1440,960]]) for(const theme of ['light','dark']){
    const page=await browser.newPage({viewport:{width,height},colorScheme:theme,reducedMotion:'reduce'});
    const walk=async (base,prefix,includeAll)=>{
      await page.goto(base+'#lesson/first-value');
      const architecture=page.locator('#worked-architecture');
      const next=page.locator('#walkthrough [data-next]');
      await architecture.waitFor();
      assert.equal(await page.locator('#walkthrough .worked-source + .worked-toolbar').count(),1);
      await page.evaluate(()=>document.fonts.ready);
      for(let stage=1;stage<=11;stage++){
        if(stage===9 || includeAll){
          await architecture.screenshot({path:join(out,`${prefix}${width}-${theme}-${stage}.png`)});
        }
        if(stage<11) await next.press('Enter');
      }
    };
    await walk(url,'',true);
    if(old && width===820) await walk(old,'previous-',false);
    await page.close();
  }
} finally {
  for(const close of cleanup) await close();
}
