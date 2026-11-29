import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {lessons} from '../src/course.mjs';
import {softmaxVariant,variant} from '../src/guided-experiments.mjs';
import {standaloneProgram} from '../src/host-program.mjs';
import {softmaxRow,unshiftedRow} from '../src/softmax-model.mjs';
import {parseSoftmaxOutput,stableOutputMatches} from '../src/softmax-trace.mjs';
import {launchChromium,reviewPreparation,serveBuild} from './browser-support.mjs';

const [extreme,wide]=lessons.softmax.cases;
const close=(actual,expected)=>assert.ok(Math.abs(actual-expected)<=2e-7+2e-6*Math.abs(expected),`${actual} vs ${expected}`);

test('softmax models all 84 outputs, lane ownership, neutrals and both shared trees',()=>{
  for(const fixture of [extreme,wide]){
    const {cols,rows}=fixture.scalars;
    for(let r=0;r<rows;r++){
      const scores=fixture.buffers.values.values.slice(r*cols,(r+1)*cols);
      const model=softmaxRow(scores);
      const biggest=Math.max(...scores);
      const exp=scores.map(x=>Math.exp(x-biggest));
      const denominator=exp.reduce((a,b)=>a+b,0);
      assert.equal(model.max,biggest);
      assert.ok(model.denominator>=1);
      close(model.denominator,denominator);
      close(model.probabilities.reduce((a,b)=>a+b,0),1);
      assert.ok(model.probabilities.every(x=>Number.isFinite(x)&&x>=0&&x<=1));
      for(const [column,value] of model.probabilities.entries()){
        close(value,exp[column]/denominator);
        assert.deepEqual(model.visits.flatMap((visit,lane)=>visit.includes(column)?[lane]:[]),[column%32]);
        const earlier=scores.indexOf(scores[column]);
        assert.equal(value,model.probabilities[earlier]);
      }
      const columns=Array.from({length:cols},(_,i)=>i);
      for(let lane=0;lane<32;lane++){
        const owned=columns.filter(i=>i%32===lane);
        assert.deepEqual(model.visits[lane],owned);
        assert.equal(model.initialMax[lane],Math.max(...owned.map(i=>scores[i])));
        close(model.initialSum[lane],owned.reduce((s,i)=>s+exp[i],0));
      }
      for(const kind of ['max','sum']){
        const steps=model.stages.filter(stage=>stage.kind===kind);
        assert.deepEqual(steps.map(x=>x.distance),[16,8,4,2,1]);
        let last=kind==='max'?model.initialMax:model.initialSum;
        for(const step of steps){
          assert.deepEqual(step.before,last);
          assert.equal(step.after.length,32);
          for(let lane=0;lane<32;lane++){
            if(lane>=step.distance){assert.equal(step.after[lane],last[lane]);continue;}
            const group=columns.filter(col=>col%step.distance===lane);
            if(kind==='max')assert.equal(step.after[lane],Math.max(...group.map(i=>scores[i])));
            else close(step.after[lane],group.reduce((sum,i)=>sum+exp[i],0));
          }
          last=step.after;
        }
      }
      const [initial,,,,,,capture,overwrite]=model.stages;
      assert.deepEqual(initial.before,Array(32).fill(null));
      assert.equal(capture.kind,'capture');
      assert.equal(overwrite.kind,'seedSum');
      assert.deepEqual(capture.before,capture.after);
      assert.deepEqual(overwrite.before,capture.after);
      assert.deepEqual(overwrite.after,model.initialSum);
      assert.equal(model.stages.at(-1).after[0],model.denominator);
    }
  }
  const [a,b]=[0,5].map(i=>extreme.buffers.values.values.slice(i,i+5));
  const first=softmaxRow(a),second=softmaxRow(b);
  assert.deepEqual(first.shifted,[0,-1,0,-3,-2000]);
  assert.equal(first.exp[0],1);
  assert.equal(first.probabilities[4],0);
  assert.equal(second.max,-1000);
  assert.equal(second.probabilities[2],second.probabilities[3]);
  assert.deepEqual(first.initialMax.slice(5),Array(27).fill(-Infinity));
  assert.deepEqual(first.initialSum.slice(5),Array(27).fill(0));
  assert.deepEqual(unshiftedRow(a).exp,[Infinity,Infinity,Infinity,Infinity,0]);
  assert.deepEqual(unshiftedRow(a).probabilities,[NaN,NaN,NaN,NaN,0]);
  assert.deepEqual(unshiftedRow(b).exp,[0,0,0,0,0]);
  assert.ok(unshiftedRow(b).probabilities.every(Number.isNaN));
  const wideRow=softmaxRow(wide.buffers.values.values.slice(0,37));
  assert.deepEqual(wideRow.visits[0],[0,32]);
  assert.equal(wideRow.visits.filter(x=>x.length===2).length,5);
});

test('softmax source identity and output checks preserve nonfinite stdout tokens',async()=>{
  const kernel=await readFile(new URL('../src/kernels/softmax.py',import.meta.url),'utf8');
  const source=standaloneProgram(kernel,extreme);
  assert.equal(softmaxVariant(source,source),'stable');
  assert.equal(softmaxVariant(variant(source,['sumRows']),source),'sums');
  assert.equal(softmaxVariant(variant(source,['unshift']),source),'raw');
  assert.equal(softmaxVariant(variant(source,['sumRows','unshift']),source),'raw');
  assert.equal(softmaxVariant(variant(source,['unshift','finite']),source),'raw-finite');
  assert.equal(softmaxVariant(variant(source,['sumRows','unshift','finite']),source),'raw-finite');
  assert.equal(softmaxVariant(source.replace(' - row_max',''),source),null);
  assert.equal(softmaxVariant(source+'# comment\n',source),null);
  const parsed=parseSoftmaxOutput('out = [[nan, inf, -inf, 0.0]]\nFalse');
  assert.deepEqual(parsed,{matrix:[['NaN','Inf','-Inf',0]],extra:['False']});
  assert.equal(stableOutputMatches(parsed.matrix,extreme),false);
  assert.equal(stableOutputMatches([extreme.expected.slice(0,5),extreme.expected.slice(5)],extreme),true);
  assert.equal(parseSoftmaxOutput('no output'),null);
});

test('softmax reveals on demand and traces direct scratch, lane and column selections on a phone',async t=>{
  const [browser,url]=await Promise.all([launchChromium(t),serveBuild(t)]);
  const page=await browser.newPage({viewport:{width:320,height:740},hasTouch:true,reducedMotion:'reduce'});
  await page.goto(url+'#lesson/softmax');
  const get=id=>page.locator('#'+id);
  const cell=(group,i)=>get('soft-'+group).locator(`[data-index="${i}"]`);
  const reveal=get('soft-reveal').locator(':scope > summary'),next=get('soft-reveal').locator('[data-next]');
  await reveal.waitFor();
  assert.ok(await get('run').isVisible());
  assert.match(await get('soft-shift-rule').innerText(),/subtracts the largest score in the selected row from each score.*exp\(0\) = 1/);
  assert.equal(await get('soft-shift-rule').evaluate(el=>el.nextElementSibling.id),'soft-question');
  assert.equal(await get('soft-normalization').isVisible(),false);
  assert.equal(await get('soft-probabilities').isVisible(),false);
  assert.equal(await get('soft-scratch').getByRole('button').count(),0);
  await cell('columns',2).tap();
  await reveal.press('Enter');
  assert.ok(await reveal.evaluate(el=>el===document.activeElement));
  assert.match(await get('soft-normalization').innerText(),/maximum 1000.*Column 2 gives probability/);
  await next.press('Enter');
  await cell('scratch',0).tap();
  assert.match(await get('soft-stage').innerText(),/distance 16/);
  assert.match(await get('soft-scratch-note').innerText(),/compares with slot 16.*−Inf/);
  assert.equal(await cell('scratch',16).getAttribute('data-partner'),'true');
  for(let i=0;i<5;i++)await next.press('Enter');
  assert.equal(await get('soft-count').innerText(),'7 / 14');
  assert.match(await get('soft-scratch-note').innerText(),/saves row_max = 1000 privately.*extra barrier/);
  assert.deepEqual(await get('softmax-code').locator('.current-line').allTextContents(),['    row_max = scratch[0]','    cuda.syncthreads()']);
  await cell('lanes',8).tap();
  await next.press('Enter');
  assert.match(await get('soft-lane-note').innerText(),/has no columns.*−Inf.*zero/);
  assert.match(await get('soft-scratch-note').innerText(),/Slot 8 goes from −Inf to 0/);
  await cell('rows',1).press('Enter');
  assert.match(await get('soft-normalization').innerText(),/maximum −1000/);
  await get('soft-reveal').locator('[data-prev]').press('Enter');
  assert.match(await cell('scratch',4).innerText(),/−1004 → −1004/);
  await get('soft-raw-comparison').locator('summary').press('Space');
  assert.match(await get('soft-raw').innerText(),/exponential is 0.*denominator is 0.*quotient is NaN/);
  await get('case').selectOption('1');
  await cell('columns',0).press('End');
  assert.ok(await cell('columns',36).evaluate(el=>el===document.activeElement));
  assert.match(await get('soft-lane-note').innerText(),/Lane 4 visits columns 4 and 36/);
  await cell('lanes',0).tap();
  assert.match(await get('soft-lane-note').innerText(),/Lane 0 visits columns 0 and 32/);

  await get('case').selectOption('0');
  const kernel=await readFile(new URL('../src/kernels/softmax.py',import.meta.url),'utf8');
  const starter=standaloneProgram(kernel,extreme);
  const wideStarter=standaloneProgram(kernel,wide);
  const editor=page.getByRole('textbox',{name:'Python program source'});
  async function edit(text){await editor.press('Control+a');await page.keyboard.insertText(text);}
  const prompt=()=>get('prediction-prompt').innerText();
  assert.match(await prompt(),/1000.*printed probabilities will be equal/);
  assert.doesNotMatch(await prompt(),/flag|check print|will print True/);
  await get('prediction').fill('Both stable row sums should be near one.');
  await edit(variant(starter,['sumRows']));
  assert.match(await get('soft-identity').innerText(),/row-sum print/);
  assert.match(await prompt(),/two row sums will the program print/);
  await edit(variant(starter,['sumRows','unshift']));
  assert.match(await prompt(),/print nonfinite probabilities.*original scores/);
  assert.doesNotMatch(await prompt(),/True|False|flag/);
  await edit(variant(starter,['sumRows','unshift','finite']));
  await get('soft-model').waitFor({state:'hidden'});
  assert.match(await get('soft-identity').innerText(),/Unshifted Python/);
  assert.match(await prompt(),/nonfinite probabilities.*check print True or False/);
  assert.ok(await get('run').isVisible());
  assert.equal(await get('soft-observed').isVisible(),false);
  await get('case').selectOption('1');
  await get('editor-tools').evaluate(el=>el.open=true);
  await get('restore').click();
  assert.match(await prompt(),/37 columns/);
  await get('prediction').fill('The second wide row may overflow.');
  await edit(variant(wideStarter,['unshift']));
  assert.match(await prompt(),/print nonfinite probabilities.*original scores/);
  assert.doesNotMatch(await prompt(),/sum to|True|False/);
  await get('case').selectOption('0');
  await edit(starter+'# learner draft\n');
  assert.match(await get('soft-identity').innerText(),/Custom Python/);
  assert.equal(await prompt(),'What do you expect your edited program to print?');
  await reviewPreparation(page);
  await get('guided-task').selectOption('sums');
  await reviewPreparation(page);
  await get('prepare-task').click();
  await get('soft-model').waitFor();
  await reviewPreparation(page);
  await get('undo-prepare').click();
  await get('soft-model').waitFor({state:'hidden'});
  await get('editor-tools').evaluate(el=>el.open=true);
  await get('restore').click();
  await get('soft-model').waitFor();
  assert.match(await prompt(),/1000.*printed probabilities will be equal/);
  assert.equal(await get('prediction').inputValue(),'Both stable row sums should be near one.');
  await page.reload();
  await editor.waitFor();
  assert.equal(await get('prediction').inputValue(),'Both stable row sums should be near one.');
  await get('case').selectOption('1');
  assert.equal(await get('prediction').inputValue(),'The second wide row may overflow.');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320);
});
