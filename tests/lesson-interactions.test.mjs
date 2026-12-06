import assert from 'node:assert/strict';
import test from 'node:test';
import {launchChromium,serveBuild,reviewMapperConfiguration,reviewStrideConfiguration,chooseMapperLaunch} from "./browser-support.mjs";

test('direct tablet exploration highlights actual relationships without menu or page jumps',async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t),page=await browser.newPage({viewport:{width:820,height:1180},hasTouch:true,reducedMotion:'reduce'});
  const id=n=>page.locator('#'+n),tiles=(n,i)=>id(n).locator('button[data-index="'+i+'"]');
  const selected=n=>id(n).locator('[aria-pressed="true"]').evaluateAll(els=>els.map(e=>Number(e.dataset.index)));
  async function tap(n,i){
    const button=tiles(n,i);await button.scrollIntoViewIfNeeded();
    const before=await page.evaluate(()=>scrollY);await button.tap();
    assert.equal(await page.evaluate(()=>scrollY),before);
  }
  await page.goto(url+'#investigate/vector-add');await id('map-body').waitFor();
  assert.equal(await id('map-body').locator('select').count(),0);
  assert.equal(await id('map-body').locator('[data-prev],[data-next]').count(),0);
  for(const i of [0,1,2,3]){
    await tap('map-blocks',i);assert.deepEqual(await selected('map-blocks'),[i]);
    assert.deepEqual(await selected('map-array'),i<3?[i]:[]);
  }
  await tap('map-array',1);assert.deepEqual(await selected('map-blocks'),[1]);
  assert.match(await id('map-equation').innerText(),/0 × 2 \+ 1 = 1/);
  await tiles('map-array',1).press('ArrowRight');assert.deepEqual(await selected('map-blocks'),[2]);
  assert.equal(await tiles('map-array',2).evaluate(e=>e===document.activeElement),true);
  assert.equal(await id('map-array').locator('button[tabindex="0"]').count(),1);
  assert.equal(await id('map-inputs').isVisible(),true);
  await reviewMapperConfiguration(page);
  await chooseMapperLaunch(page,'1 × 2');await id('map-diagnostic').locator('summary').click();await id('map-pair').selectOption('cancel');await id('map-initial').selectOption('-1');await id('map-apply').click();
  // The launch is unchanged by this input edit, so its prediction and the
  // previous saved status may already match before the asynchronous
  // preparation replaces the tiles. Wait for the newly applied model first.
  await tiles('map-array',2).and(page.locator('[aria-label$="initial out -1"]')).waitFor();
  await id('map-preview').filter({hasText:'Controls match the open Python.'}).waitFor();
  await id('work-status').filter({hasText:'Learner work saved'}).waitFor();
  await tap('map-array',2);assert.deepEqual(await selected('map-blocks'),[]);
  assert.match(await id('map-selected-work').innerText(),/stays -1/);
  assert.equal(await id('map-code').locator('.current-line').textContent(),'kernel[1, 2](a, b, out, 3)');

  await page.goto(url+'#investigate/grid-stride');await id('stride-body').waitFor();await reviewStrideConfiguration(page,true);
  assert.equal(await id('stride-body').locator('select').count(),0);
  assert.equal(await id('stride-body').locator('[data-prev],[data-next]').count(),2);
  for(const i of [2,5,12]){
    await tap('stride-blocks',i);assert.deepEqual(await selected('stride-blocks'),[i]);
    assert.deepEqual(await selected('stride-array'),Array.from({length:35},(_,j)=>j).filter(j=>j>=i&&(j-i)%16===0));
  }
  await tap('stride-array',19);assert.deepEqual(await selected('stride-blocks'),[3]);
  await id('stride-width').selectOption('4');await id('stride-rule').selectOption('block');await id('stride-apply').click();
  await id('prediction-prompt').filter({hasText:'stride 4'}).waitFor();
  await tap('stride-array',7);assert.deepEqual(await selected('stride-blocks'),[3,7]);
  assert.equal(await id('stride-owner-paths').locator('li').count(),2);
  assert.equal(await id('stride-stage').innerText(),'Inspect owners');
  await tap('stride-blocks',7);assert.deepEqual(await selected('stride-array'),[7,11,15,19,23,27,31]);
  await page.getByRole('button',{name:'Next visit'}).press('Enter');
  assert.equal(await id('stride-array').locator('.stride-current').getAttribute('data-index'),'7');
  assert.equal(await id('stride-count').innerText(),'2 / 9');
  // Put the next focus target behind the sticky toolbar, then navigate by key.
  // An already-visible target must not scroll, but an obscured target must.
  const nextTarget=tiles('stride-blocks',4),from=tiles('stride-blocks',3);
  await from.evaluate(el=>el.focus({preventScroll:true}));
  await nextTarget.evaluate(el=>window.scrollBy(0,el.getBoundingClientRect().top-5));
  await page.keyboard.press('ArrowRight');
  assert.equal(await nextTarget.evaluate(el=>el===document.activeElement),true);
  const geometry=await nextTarget.evaluate(el=>({tile:el.getBoundingClientRect().top,toolbar:el.closest('.worked-example').querySelector('.worked-toolbar').getBoundingClientRect().bottom}));
  assert.ok(geometry.tile>=geometry.toolbar,'keyboard focus is not concealed by the sticky toolbar');
});

// Replaced dashboard UI: see memory-execution-review.test.mjs and lesson-batch-one.test.mjs for canonical layout, actual runs and recovery.
