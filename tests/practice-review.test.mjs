import {modelLessonHash} from './browser-support.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import {serveBuild,launchChromium} from './browser-support.mjs';
import {practiceSlugs} from '../src/practice-relationships.mjs';
import {calculationRows} from '../src/practice-review-model.mjs';
import * as catalog from '../dist/mastery-catalog.mjs';
import {chapters as architecture} from '../src/architecture-model.mjs';
import {chapters as performance} from '../src/performance-model.mjs';
import {chapters as ai} from '../src/ai-model.mjs';
import {chapters as advanced} from '../src/advanced-model.mjs';
import {chapters as inference} from '../src/inference-model.mjs';
import {chapters as jetson,routes as jetsonRoutes} from '../src/jetson-model.mjs';
import {chapters as distributed,routes as distributedRoutes} from '../src/distributed-model.mjs';
const lessons=Object.assign({},...['mastery','architecture','performance','ai','advanced','inference','jetson','distributed'].map(x=>catalog[x+'Lessons']));
const models={};
const add=(data,keys,slugs)=>keys.forEach((key,i)=>models[slugs[i]]=data[key]);
add(architecture,['warp','cache','mixed'],['mastery-warp-eligibility','mastery-cache-reuse','mastery-mixed-precision']);
add(performance,['registers','primitives','streams','benchmark','roofline'],['mastery-registers','mastery-primitives','mastery-streams','mastery-benchmark','mastery-roofline']);
add(ai,['mma','gemm','attention','kv-cache','routing'],['mastery-mma','mastery-gemm','mastery-attention','mastery-kv-cache','mastery-routing']);
add(advanced,['instructions','atomic','lifetimes','graphs'],['mastery-instruction-dependencies','mastery-atomic-ordering','mastery-buffer-lifetimes','mastery-graph-replay']);
add(inference,['quantisation','inference','moe','capstone'],['mastery-quantisation','mastery-inference-accounting','mastery-moe-execution','mastery-inference-capstone']);
for(const [k,v] of Object.entries(jetsonRoutes))models[v]=jetson[k];
for(const [k,v] of Object.entries(distributedRoutes))models[v]=distributed[k];
const answers={
 'mastery-attention':['2.715'],'mastery-kv-cache':['1, 120, reject'],
 'mastery-instruction-dependencies':['D, 6'],'mastery-atomic-ordering':['no, yes'],'mastery-buffer-lifetimes':['copy, 6144'],'mastery-graph-replay':['individual, 4'],
 'mastery-quantisation':['-2,2,127,0,8','-0.5,0.5,31.75,0'],'mastery-inference-accounting':['48,16,112,yes'],'mastery-moe-execution':['1,4,3,0,0','0,0,1,2'],'mastery-inference-capstone':['coarse,0.125,capacity','fine,64,0','none,64'],
 'jetson-memory':['1.2e2,0.00,144.0,YES'],'jetson-power':['29.0,2.50,2.90'],'jetson-edge-inference':['96,1e-1,yes'],'jetson-capstone':['none,a,error','a,b,energy'],
 'distributed-partition':['2.0,2e0,2,1,84,1','3.0,4e0,2,4,1'],'distributed-topology':['10.0,1.6e4,4'],'distributed-collectives':['13,28,41,56,2.4e1,96'],'distributed-scaling':['17.0,32,YES']
};
test('Every remaining canonical route has a fixed relationship and a local learner path at four widths and both themes',{timeout:420000},async t=>{
 const browser=await launchChromium(t),base=await serveBuild(t);assert.equal(practiceSlugs.length,36);
 for(const width of [320,390,820,1440])for(const theme of ['light','dark']){
  const page=await browser.newPage({viewport:{width,height:900},colorScheme:theme,hasTouch:true});const errors=[];page.on('pageerror',e=>errors.push(e.message));
  for(const slug of practiceSlugs){
   const l=lessons[slug];assert.ok(l,slug);await page.goto(base+modelLessonHash(slug));
   const figure=page.locator('.practice-relationship');await figure.waitFor();const text=await figure.innerText();
   // Arrow glyphs live in the explicit gaps between boxes; never overlap a destination.
   assert.ok(await figure.evaluate(el=>{const nodes=[...el.querySelectorAll('ol li')];return nodes.slice(1).every((e,i)=>{const a=nodes[i].getBoundingClientRect(),b=e.getBoundingClientRect();return innerWidth<=850?b.top-a.bottom>=12:b.left-a.right>=12;});}),slug);
   assert.equal(await page.locator('#mastery-task-jump,#continue-to-prediction,[aria-label="Model steps"]').count(),0,slug);
   assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width,slug);
   if(l.conceptual)assert.equal(await page.locator('#run,#source,#download-notebook').count(),0,slug);
   else{
    await page.locator('#source').waitFor();const original=await page.locator('#case').inputValue();
    // Choosing a truly distinct program is local to the experiment and cannot mutate the worked picture.
    await page.locator('#case').selectOption(String(l.cases.length-1));assert.equal(await figure.innerText(),text);
    assert.ok(await page.locator('#mastery-challenge').isVisible());
    assert.ok(await page.locator('#mastery-hint').isHidden());
    await page.locator('#case').selectOption(original);
    const order=await page.evaluate(()=>['source','prediction','run','console-title'].map(id=>document.querySelector('#'+id).getBoundingClientRect().top));
    assert.ok(order.every((y,i)=>!i||y>=order[i-1]),slug);
   }
   if(models[slug]){
    const m=page.locator('#architecture-model'),summary=m.locator('[data-model-summary]'),cases=m.getByRole('group',{name:'Model case'});
    // Initial worked calculation is visible, no compulsory click through rows.
    assert.ok(await summary.isVisible(),slug);
    assert.deepEqual(JSON.parse(await summary.getAttribute('data-rows')),calculationRows(models[slug].scenarios[0].rows()),slug);
    {
     let held=0;
     const iCases=await cases.getByRole('button').allTextContents();
     const expected=models[slug].scenarios.filter(sc=>!['mastery-mma','mastery-gemm','mastery-routing','mastery-attention','mastery-kv-cache'].includes(slug)||sc.label!=='Held out').map(sc=>sc.label);assert.deepEqual(iCases,expected);
     for(const sc of models[slug].scenarios.filter(s=>iCases.includes(s.label))){
      const button=cases.getByRole('button',{name:sc.label,exact:true});await button.focus();await button.press('Enter');
      if(sc.check){
       const input=m.locator('input[type="text"]'),check=m.getByRole('button',{name:'Check answer'});
       assert.ok(await summary.isHidden());assert.equal(await summary.getAttribute('data-rows'),null);
       await input.fill('wrong');await check.tap();assert.ok(await summary.isHidden());
       let answer=answers[slug][held++];if(sc.choices){const [choice,...rest]=answer.split(',');await m.getByRole('group',{name:'Choose eligible instruction'}).getByRole('button',{name:choice,exact:true}).tap();answer=rest.join(',').trim();}
       await input.fill(answer);await check.tap();
      }else if(sc!==models[slug].scenarios[0])await m.getByRole('button',{name:'Compare calculation'}).tap();
      assert.ok(await summary.isVisible(),slug+' '+sc.label);assert.deepEqual(JSON.parse(await summary.getAttribute('data-rows')),calculationRows(sc.rows()),slug+' '+sc.label);
      assert.ok((await summary.innerText()).trim().length>0);
      if(sc.check){await m.locator('input[type="text"]').fill('changed');assert.ok(await summary.isHidden());}
      assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),width,slug+' '+sc.label);
      const smallTargets=await m.locator('button,input[type=text]').evaluateAll(es=>es.filter(e=>e.getClientRects().length&&(e.getBoundingClientRect().height<44||e.getBoundingClientRect().width<44)).map(e=>e.textContent));assert.deepEqual(smallTargets,[]);
     }
    }
   }
  }
  assert.deepEqual(errors,[]);await page.close();
 }
});

test('The independent block resource budget is local and does not alter Python',{timeout:60000},async t=>{
 const browser=await launchChromium(t),base=await serveBuild(t),page=await browser.newPage({viewport:{width:390,height:900}});
 await page.goto(base+'#lesson/mastery-block-choice');const id=n=>page.locator('#'+n);await id('source').waitFor();
 const py=await id('source').innerText(),status=await id('run-status').textContent();
 for(const [width,shared,blocks,message] of [[64,512,5,/capacity 4; finite-grid bound 4; minimum toy groups 2/],[33,0,5,/capacity 4/],[32,1025,5,/capacity 0/]]){
  await id('budget-width').fill(String(width));await id('budget-shared').fill(String(shared));await id('budget-blocks').fill(String(blocks));assert.match(await id('budget-summary').textContent(),message);
 }
 await id('budget-width').fill('0');assert.ok(await id('budget-results').isHidden());assert.match(await id('budget-status').textContent(),/No program was run/);
 assert.equal(await id('source').innerText(),py);assert.equal(await id('run-status').textContent(),status);
});
