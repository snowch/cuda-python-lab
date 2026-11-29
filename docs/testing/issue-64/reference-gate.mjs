import assert from 'node:assert/strict';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {launchChromium,serveBuild} from '../../../tests/browser-support.mjs';

const out=process.argv[2],clean=[],checks=[],t={after:f=>clean.unshift(f),diagnostic:console.log};
await mkdir(out,{recursive:true});
try{
  const url=await serveBuild(t),browser=await launchChromium(t);
  for(const [width,height] of [[390,844],[820,1180]]) for(const theme of ['light','dark']){
    const page=await browser.newPage({viewport:{width,height},hasTouch:true,reducedMotion:'reduce',colorScheme:theme});
    const id=n=>page.locator('#'+n);
    const view=loc=>loc.evaluate(el=>el.scrollIntoView({block:'start'}));
    const shot=(slug,part,fullPage=false)=>page.screenshot({path:join(out,width+'-'+theme+'-'+slug+'-'+part+'.jpg'),type:'jpeg',quality:82,fullPage});
    await page.goto(url+'#lesson/first-value');
    await id('worked-python').waitFor();
    const strip=page.locator('.worked-toolbar');
    assert.equal(await strip.locator('[data-prev],[data-next]').count(),2);
    assert.equal(await strip.locator('select').count(),0);
    await strip.locator('[data-next]').tap();await strip.locator('[data-next]').tap();
    await view(strip);await shot('first-value','controls');
    await shot('first-value','page',true);
    const referenceCount=await id('worked-count').innerText();

    await page.goto(url+'#lesson/coalescing');await id('layout-address').waitFor();
    const lane=n=>id('linear-lanes').getByRole('button',{name:'Lane '+n,exact:true});
    await view(id('linear-lanes'));
    const y=await page.evaluate(()=>scrollY);
    await lane(3).tap();await lane(6).tap();
    assert.equal(await lane(6).getAttribute('aria-pressed'),'true');
    assert.match(await id('linear-address').innerText(),/Lane 6: word 6, byte offset 24/);
    assert.equal(await page.evaluate(()=>scrollY),y,'touch selection must not scroll');
    await lane(6).press('ArrowRight');assert.equal(await lane(7).getAttribute('aria-pressed'),'true');
    assert.equal(await lane(7).evaluate(e=>e===document.activeElement),true);
    assert.equal(await page.evaluate(()=>scrollY),y,'local keyboard selection must not scroll');
    assert.equal(await id('linear-lanes').locator('button[tabindex="0"]').count(),1);
    assert.equal(await id('linear-lane').count(),0);
    await id('linear-base').selectOption('4');
    assert.match(await id('linear-address').innerText(),/address 32, sector 1/);
    assert.equal(await id('linear-sectors').locator('.sector-selected').innerText(),'1');
    await view(id('linear-count'));await shot('coalescing','linear');
    await id('sector-example').selectOption('narrow');
    await id('sector-block-x').selectOption('1');await id('sector-block-y').selectOption('1');
    const threads=id('sector-lanes');
    await view(threads);
    const ty=await page.evaluate(()=>scrollY);
    await threads.getByRole('button',{name:'Lane 4, active',exact:true}).tap();
    await threads.getByRole('button',{name:'Lane 5, guarded',exact:true}).tap();
    assert.equal(await page.evaluate(()=>scrollY),ty);
    assert.match(await id('sector-code').locator('.current-line').innerText(),/if row < rows/);
    assert.match(await id('sector-why').innerText(),/prevents memory accesses/);
    assert.equal(await id('sector-read-address').innerText(),'No access.');
    await view(id('sector-code'));await shot('coalescing','guard');
    assert.equal(await id('sector-write').isVisible(),false);
    await id('sector-reveal').scrollIntoViewIfNeeded();
    const beforeReveal=await page.evaluate(()=>scrollY);
    await id('sector-reveal').tap();
    assert.equal(await id('sector-write').isVisible(),true);
    assert.equal(await page.evaluate(()=>scrollY),beforeReveal,'revealing the prediction must not scroll');
    await view(id('sector-read-count'));await shot('coalescing','reveal');
    await shot('coalescing','page',true);
    const configuration=await page.locator('.sector-lesson select').evaluateAll(els=>els.map(el=>el.id));
    assert.deepEqual(configuration,['linear-count','linear-stride','linear-base','sector-example','sector-block-x','sector-block-y','sector-group']);
    assert.equal(await page.locator('.sector-lesson [data-prev],.sector-lesson [data-next]').count(),0);
    assert.equal(await page.locator('.sector-lesson details').count(),1,'only optional address inventory is disclosed');
    assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width);
    checks.push({width,height,theme,referenceCount,configuration,directLane:true,guardDirect:true,stableScroll:true});
    await page.close();
  }
  console.log('Lesson 1 reference and coalescing: direct touch and roving keyboard selection, stable scroll, local reveal and configuration-only menus verified.');
}finally{
  const release=JSON.parse(await readFile(new URL('../../../dist/release.json',import.meta.url)));
  await writeFile(join(out,'comparison.json'),JSON.stringify({commit:release.commit,checks},null,2)+'\n');
  for(const f of clean)await f();
}
