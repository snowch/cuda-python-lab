import assert from 'node:assert/strict';
import test from 'node:test';
import {address,sectors,laneAccesses,transposeWarp,checkTranspose,transposePrediction,transposeObservation} from '../src/coalescing-model.mjs';
import {launchChromium,serveBuild,reviewPreparation} from './browser-support.mjs';
import {readFile} from 'node:fs/promises';
import {standaloneProgram} from '../src/host-program.mjs';
import {lessons} from '../src/course.mjs';
import {variant,caseQuestion} from '../src/guided-experiments.mjs';
import {makeNotebook} from '../src/notebook.mjs';

test('row-major offsets and aligned versus shifted sectors',()=>{
  assert.deepEqual(address(1,2,4),{word:6,byte:24,sector:0});
  for(const [count,stride,base,expected] of [[8,1,0,1],[8,1,4,2],[32,1,0,4],[32,1,4,5],[32,32,0,32],[8,2,4,2]]) {
    assert.equal(sectors(laneAccesses(count,stride,base)).length,expected);
  }
  assert.deepEqual(laneAccesses(8,2,4).at(-1),{lane:7,word:14,byte:56,sector:1});
});

test('transpose warp groups with actual block width, pitches and edge guard',()=>{
  const wide=transposeWarp({rows:8,cols:32,width:32,height:1,blockX:0,blockY:0});
  for(const [count,r,w] of [[8,1,8],[32,4,32]]) {
    assert.equal(sectors(wide.slice(0,count).map(l=>l.read)).length,r);
    assert.equal(sectors(wide.slice(0,count).map(l=>l.write)).length,w);
  }
  assert.equal(wide[7].write.word,56);
  const narrow=transposeWarp({rows:5,cols:13,width:8,height:4,blockX:1,blockY:1});
  const active=narrow.filter(l=>l.active);
  assert.deepEqual(active.map(l=>l.read.word),[60,61,62,63,64]);
  assert.deepEqual(active.map(l=>l.write.word),[44,49,54,59,64]);
  assert.deepEqual(sectors(active.map(l=>l.read)),[7,8]);
  assert.ok(narrow.slice(5).every(l=>l.read===null&&l.write===null));
  assert.equal(narrow[8].x,0);assert.equal(narrow[8].y,1);
  const second=transposeWarp({rows:8,cols:64,width:64,height:1,blockX:0,blockY:0,warp:1});
  assert.equal(second[0].col,32);
  const partial=transposeWarp({rows:1,cols:9,width:9,height:1,blockX:0,blockY:0});
  assert.equal(partial.filter(l=>l.exists).length,9);
});

test('complete printed values and original slice match independent CPU oracle',()=>{
  for(const [rows,cols] of [[8,32],[5,13]]) {
    const input=Array.from({length:rows},(_,i)=>Array.from({length:cols},(_,j)=>i*cols+j+1));
    const result=Array.from({length:cols},(_,j)=>input.map(row=>row[j]));
    const output='out = '+JSON.stringify(result);
    assert.ok(checkTranspose(output,rows,cols,false));
    assert.ok(checkTranspose(output+'\n[1. 2. 3. 4. 5. 6. 7. 8.]',rows,cols,true));
    assert.equal(checkTranspose(output+'\n[1. 2.]',rows,cols,true),false);
    result[0][0]=999;
    assert.equal(checkTranspose('out = '+JSON.stringify(result),rows,cols,false),false);
  }
});

test('actual output probes and notebook questions distinguish starter, slice, custom and analytical reasoning',async()=>{
  const kernel=await readFile(new URL('../src/kernels/coalescing.py',import.meta.url),'utf8');
  const lesson=lessons.coalescing;
  for(const [index,fixture] of lesson.cases.entries()) {
    const {rows,cols}=fixture.scalars;
    const expectedInput=index?'[4, 12]':'[1, 7]', expectedOutput=index?'out[12, 4] = 65':'out[7, 1] = 40';
    const starter=standaloneProgram(kernel,fixture),slice=variant(starter,['column']);
    const programOutput='out = '+JSON.stringify(Array.from({length:cols},(_,c)=>Array.from({length:rows},(_,r)=>r*cols+c+1)));
    assert.ok(transposeObservation(programOutput,rows,cols,false).includes(expectedOutput));
    assert.match(transposeObservation(programOutput+'\n[1. 2. 3. 4. 5. 6. 7. 8.]',rows,cols,true),/additional slice prints 1 through 8/);
    assert.match(transposeObservation('out = []',rows,cols,false),/differ from the independent/);
    for(const [kind,source] of [['starter',starter],['slice',slice],['custom',starter+'# learner edit\n']]){
      const prompt=transposePrediction(rows,cols,kind);
      if(kind==='custom')assert.match(prompt,/edited program.*current source/);
      else assert.ok(prompt.includes(expectedInput)&&prompt.includes('printed output'));
      assert.equal(prompt.includes('additional slice'),kind==='slice');
      assert.doesNotMatch(prompt,/how many.*sectors|which access.*sectors/i);
      const book=makeNotebook({slug:'coalescing',lesson,kernel,source,fixture,runtime:''});
      const intro=book.cells[0].source;
      assert.ok(intro.includes(prompt));
      assert.match(intro,/printed values do not measure memory sectors/);
      assert.equal(intro.includes('additional slice'),kind==='slice');
      assert.ok(book.cells.some(c=>c.cell_type==='markdown'&&c.source.includes('Predict from addresses.')&&c.source.includes('not the program output')));
      assert.ok(book.cells.some(c=>c.cell_type==='markdown'&&c.source.includes('Before rerunning the edit, predict what the additional slice prints')));
      assert.ok(book.cells.some(c=>c.cell_type==='markdown'&&c.source.includes('printed matrix checks the transpose values, not sectors')));
      if(kind==='starter') assert.equal(prompt,caseQuestion('coalescing',lesson,fixture));
    }
  }
});

test('accessible model controls, case independence, prediction and real simulator interpretation',async t=>{
  const url=await serveBuild(t),browser=await launchChromium(t);
  const page=await browser.newPage({viewport:{width:320,height:844},hasTouch:true,reducedMotion:'reduce'});
  await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  await page.goto(url+'#lesson/coalescing');
  const id=name=>page.locator('#'+name);
  const editor=page.getByRole('textbox',{name:'Python program source'});
  await id('layout-address').filter({hasText:'24 bytes'}).waitFor();
  assert.match(await id('linear-count').locator('xpath=ancestor::section[1]').innerText(),/Coalescing groups a warp/);
  assert.match(await id('prediction-prompt').innerText(),/printed output receives input \[1, 7\]/);
  await page.getByRole('button',{name:'4, cell 0, 3',exact:true}).tap();
  assert.match(await id('layout-address').innerText(),/12 bytes/);
  assert.equal(await id('linear-lanes').getByRole('button').count(),8);
  const lane=(n)=>id('linear-lanes').getByRole('button',{name:'Lane '+n,exact:true});
  await lane(3).scrollIntoViewIfNeeded();
  const startScroll=await page.evaluate(()=>scrollY);
  await lane(3).tap();
  assert.match(await id('linear-address').innerText(),/Lane 3: word 3, byte offset 12/);
  assert.equal(await lane(3).getAttribute('aria-pressed'),'true');
  assert.equal(await lane(0).getAttribute('tabindex'),'-1');
  assert.equal(await page.evaluate(()=>scrollY),startScroll);
  await lane(3).press('ArrowLeft');
  assert.equal(await lane(2).getAttribute('aria-pressed'),'true');
  assert.equal(await lane(2).evaluate(el=>el===document.activeElement),true);
  assert.equal(await id('linear-lane').count(),0);
  await id('linear-base').selectOption('4');
  assert.match(await id('linear-total').innerText(),/2 distinct/);
  await id('linear-count').selectOption('32');
  assert.match(await id('linear-total').innerText(),/5 distinct/);
  await lane(31).tap();
  assert.match(await id('linear-address').innerText(),/Lane 31: word 31, byte offset 124, address 128, sector 4/);
  assert.equal(await id('linear-sectors').locator('.sector-selected').innerText(),'4');
  await id('linear-count').selectOption('8');
  assert.equal(await lane(7).getAttribute('aria-pressed'),'true');
  await id('sector-quiz').getByRole('button',{name:'1',exact:true}).press('Enter');
  assert.match(await id('sector-quiz-feedback').innerText(),/Correct.*60 bytes/);
  assert.match(await id('sector-read-count').innerText(),/1 sector$/);
  await id('sector-reveal').click();
  assert.match(await id('sector-write-count').innerText(),/8 sectors$/);
  await id('sector-group').selectOption('32');
  assert.match(await id('sector-read-count').innerText(),/4 sectors$/);
  assert.match(await id('sector-write-count').innerText(),/32 sectors$/);
  await id('sector-example').selectOption('narrow');
  await id('sector-block-x').selectOption('1');
  await id('sector-block-y').selectOption('1');
  assert.match(await id('sector-read-count').innerText(),/5 active lanes · 2 sectors/);
  await id('sector-lanes').getByRole('button',{name:'Lane 5, guarded',exact:true}).click();
  assert.match(await id('sector-lane').innerText(),/Fails guard/);
  assert.equal(await id('sector-read-address').innerText(),'No access.');
  assert.equal(await id('case').inputValue(),'0');
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320);
  const excerpt = page.locator('.sector-code');
  assert.equal(await excerpt.evaluate(el=>el.scrollWidth),await excerpt.evaluate(el=>el.clientWidth),'complete excerpt wraps without clipping');
  assert.match(await id('sector-code').locator('.current-line').textContent(),/if row < rows/);
  const kernel=await readFile(new URL('../src/kernels/coalescing.py',import.meta.url),'utf8');
  const starter=standaloneProgram(kernel,lessons.coalescing.cases[0]);
  const edited=variant(starter,['column']);
  assert.match(await id('prediction-prompt').innerText(),/input \[1, 7\]/,'analytical case switch does not change the actual program prompt');
  await id('prediction').fill('out[7, 1] = 40; the slice prints 1–8.');
  await editor.press('Control+a');await page.keyboard.insertText(edited);
  await id('prediction-prompt').filter({hasText:'additional slice'}).waitFor();
  await id('run').click();
  await id('coalescing-observed').filter({hasText:/match(?:es)? the independent CPU reference/}).waitFor({timeout:90000});
  assert.match(await id('coalescing-observed').innerText(),/out\[7, 1\] = 40.*additional slice prints 1 through 8/);
  await editor.press('Control+a');await page.keyboard.insertText(edited+'# my program\n');
  await id('coalescing-observed').waitFor({state:'hidden'});
  assert.match(await id('sector-case').innerText(),/Fixed starter model/);
  assert.match(await id('prediction-prompt').innerText(),/edited program.*current source/);
  await id('case').selectOption('1');
  assert.equal(await id('prediction').inputValue(),'');
  assert.match(await id('prediction-prompt').innerText(),/input \[4, 12\]/);
  await id('run').click();await id('coalescing-observed').filter({hasText:'out[12, 4] = 65'}).waitFor({timeout:90000});
  await id('case').selectOption('0');
  assert.match(await id('prediction').inputValue(),/slice prints/);
  assert.match(await id('prediction-prompt').innerText(),/edited program/);
  assert.match(await editor.textContent(),/my program/);
});
