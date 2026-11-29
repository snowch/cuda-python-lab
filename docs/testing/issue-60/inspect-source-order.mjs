import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {launchChromium,serveBuild} from '../../../tests/browser-support.mjs';

const out=process.argv[2];
await mkdir(out,{recursive:true});
const cleanup=[],observations=[],t={after:fn=>cleanup.unshift(fn),diagnostic:console.log};
try {
  const url=await serveBuild(t),browser=await launchChromium(t);
  for(const [width,height] of [[320,740],[390,844],[820,1180]])for(const theme of ['light','dark']){
    const page=await browser.newPage({viewport:{width,height},colorScheme:theme,reducedMotion:'reduce',hasTouch:width<600});
    await page.goto(url+'#lesson/transfers');
    const id=name=>page.locator('#'+name);
    await id('transfer-step').waitFor();
    for(const [index,n] of [33,8].entries()){
      await id('case').selectOption(String(index));
      const title=await id('transfer-case').innerText();
      assert.match(title,new RegExp(n+' elements'));
      const stages=[];
      for(const [step,anchor] of ['x_host =','x = cuda.to_device','y_host =','y = cuda.to_device','out = cuda.device_array'].entries()){
        await id('transfer-step').selectOption(String(step));
        const source=await id('transfer-code').locator('.current-line').allTextContents();
        assert.equal(source.length,1);
        assert.ok(source[0].trim().startsWith(anchor));
        const host=await id('transfer-host').innerText(),device=await id('transfer-device').innerText();
        const bytes=n*4, count=(names)=>names.map(name=>`${name} (${bytes} bytes)`).join(', ') || 'No buffers yet';
        assert.equal(host,count(step<2?['x_host']:['x_host','y_host']));
        const devices=[[],['x'],['x'],['x','y'],['x','y','out']];
        assert.equal(device,count(devices[step]));
        const up=await id('transfer-h2d').innerText(),down=await id('transfer-d2h').innerText(),total=await id('transfer-total').innerText();
        assert.equal(up,[0,1,1,2,2][step]*bytes+' bytes');
        assert.equal(down,'0 bytes');
        assert.equal(total,up);
        const readable=await id('transfer-code-panel').evaluate(panel=>{
          const bounds=panel.getBoundingClientRect(),line=panel.querySelector('.current-line').getBoundingClientRect();
          return line.top>=bounds.top-1 && line.bottom<=bounds.bottom+1 && line.left>=bounds.left-1 && line.right<=bounds.right+1;
        });
        assert.equal(readable,true);
        assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
        const screenshot=`${width}-${theme}-${n}-step-${step+1}.jpg`;
        // Capture from the document top so fixed navigation is outside the
        // worked-example crop, rather than overlapping the highlighted line.
        await page.evaluate(()=>window.scrollTo(0,0));
        const crop=await page.locator('.transfer-trace .worked-example').boundingBox();
        await page.screenshot({path:join(out,screenshot),type:'jpeg',quality:82,fullPage:true});
        stages.push({step:step+1,source:source[0].trim(),host,device,up,down,total,screenshot,crop});
      }
      observations.push({width,height,theme,n,stages});
    }
    await page.close();
  }
  console.log('Verified 60 early trace states with highlighted source, exact buffer names and directional copy totals.');
} finally {
  const release=JSON.parse(await readFile(new URL('../../../dist/release.json',import.meta.url),'utf8'));
  await writeFile(join(out,'source-order.json'),JSON.stringify({commit:release.commit,observations},null,2)+'\n');
  for(const close of cleanup)await close();
}
