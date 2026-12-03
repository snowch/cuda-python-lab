import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {resolve} from 'node:path';
import {launchChromium,serveBuild} from '/workspace/cuda149-revised-a/tests/browser-support.mjs';
const root='/workspace/cuda149-revised-a/docs/curriculum-expansion/ai-kernel-batch-6';
const out=process.env.E149_VISUAL;
assert.ok(out);
test('Lesson 1 comparison, larger calculated KV and expanded reference; no execution',{timeout:120000},async t=>{
  await mkdir(out);
  const url=await serveBuild(t),browser=await launchChromium(t),records=[];
  const files=['chapters.mjs','common.mjs','mma.mjs','gemm.mjs','attention.mjs','kv-cache.mjs','routing.mjs'];
  for(const width of [390,820])for(const theme of ['light','dark']){
    let page=await browser.newPage({viewport:{width,height:850},hasTouch:true,colorScheme:theme});
    try{
      await page.goto(url+'#lesson/first-value');
      const trace=page.locator('#walkthrough');
      const next=page.getByRole('button',{name:'Next walkthrough step'});
      await next.waitFor();
      await next.focus();
      await next.press('Enter');
      await trace.screenshot({path:resolve(out,`lesson1-${width}-${theme}.png`)});
      records.push({kind:'Lesson 1 actual production walkthrough',width,theme,themeObserved:await page.locator('html').getAttribute('data-theme'),stage:await page.locator('#worked-stage').textContent(),count:await page.locator('#worked-count').textContent(),scroll:await page.evaluate(()=>document.documentElement.scrollWidth)});
      await page.close();
      // Separate browser context prevents production service worker intercepting the staged-only route.
      page=await browser.newPage({viewport:{width,height:850},hasTouch:true,colorScheme:theme,serviceWorkers:'block'});
      await page.route(url+'stage/**',async route=>{
        const file=new URL(route.request().url()).pathname.split('/').at(-1);
        if(file==='model.html')return route.fulfill({contentType:'text/html',body:`<!doctype html><html lang="en"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Staged model verification only</title><style>body{font:16px/1.5 system-ui;margin:12px;color:${theme==='dark'?'#e4efeb':'#193237'};background:${theme==='dark'?'#142326':'#f7faf9'}}main{max-width:720px;margin:auto}button{font:inherit;margin:4px;padding:6px 10px;max-width:100%}button:focus-visible{outline:3px solid #478baf}button[aria-pressed=true]{font-weight:bold;text-decoration:underline}table{text-align:left}th,td{padding:4px;vertical-align:top}</style><main id="model"></main></html>`});
        if(files.includes(file))return route.fulfill({contentType:'text/javascript',body:await readFile(resolve(root,file),'utf8')});
        return route.abort();
      });
      await page.goto(url+'stage/model.html');
      await page.evaluate(async url=>{const {mountModel}=await import(url+'stage/chapters.mjs');mountModel(document.querySelector('#model'),'kv-cache');},url);
      await page.getByRole('button',{name:'Larger decode',exact:true}).tap();
      await page.getByRole('button',{name:'Next',exact:true}).tap();
      await page.getByRole('button',{name:'Next',exact:true}).tap();
      const rows=await page.locator('table[data-model-summary] tbody tr').evaluateAll(items=>Object.fromEntries(items.map(r=>[r.querySelector('th').textContent,r.querySelector('td').textContent])));
      assert.equal(rows['Calculated output (Q-head order)'],rows['Independent causal recomputation']);
      assert.equal(rows['Output shape'],'6, 4');
      const g=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth}));
      assert.ok(g.scroll<=g.width);
      await page.screenshot({path:resolve(out,`kv-larger-${width}-${theme}.png`),fullPage:true});
      records.push({kind:'calculated KV larger',width,theme,rows,geometry:g});
      for(const lab of ['attention','kv-cache']){
        await page.evaluate(async ({lab,url})=>{const {mountModel}=await import(url+'stage/chapters.mjs');mountModel(document.querySelector('#model'),lab);},{lab,url});
        await page.getByText('Optional unverified GPU reference source',{exact:true}).tap();
        await page.getByText('Worked reference',{exact:true}).tap();
        const geometry=await page.evaluate(()=>({width:innerWidth,scroll:document.documentElement.scrollWidth,pre:[...document.querySelectorAll('pre')].filter(x=>x.getClientRects().length).map(p=>({clientWidth:p.clientWidth,scrollWidth:p.scrollWidth}))}));
        assert.ok(geometry.scroll<=geometry.width);
        assert.equal(await page.getByRole('button',{name:'Run',exact:true}).count(),0);
        assert.ok(geometry.pre.length);
        await page.screenshot({path:resolve(out,`${lab}-reference-${width}-${theme}.png`),fullPage:true});
        records.push({kind:'unverified external reference disclosure',lab,width,theme,geometry});
      }
    }finally{await page.close();}
  }
  await writeFile(resolve(out,'comparison.json'),JSON.stringify(records,null,2));
});
