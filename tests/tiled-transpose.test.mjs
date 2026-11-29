import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {lessons} from '../src/course.mjs';
import {standaloneProgram} from '../src/host-program.mjs';
import {variant} from '../src/guided-experiments.mjs';
import {groupBanks,tileBanks,tileThreads,wideReadBanks} from '../src/tiled-transpose-model.mjs';
import {launchChromium,serveBuild,reviewPreparation} from './browser-support.mjs';

test('all tile owners, edge guards, warp lanes and bank groups match a scalar oracle',()=>{
  for(const fixture of lessons['tiled-transpose'].cases){
    const {rows,cols}=fixture.scalars;
    const values=fixture.buffers.values.values;
    const visited=new Set();
    for(let by=0;by<fixture.blocks[1];by++)for(let bx=0;bx<fixture.blocks[0];bx++){
      const threads=tileThreads(rows,cols,values,bx,by);
      assert.equal(threads.length,64);
      for(let y=0;y<8;y++)for(let x=0;x<8;x++){
        const index=8*y+x,t=threads[index];
        const r=8*by+y,c=8*bx+x;
        assert.deepEqual([t.x,t.y,t.thread,t.row,t.col],[x,y,index,r,c]);
        assert.equal(t.load,r<rows&&c<cols);
        assert.equal(t.value,t.load?r*cols+c+1:null);
        const i=8*bx+y,j=8*by+x;
        assert.deepEqual([t.outRow,t.outCol],[i,j]);
        assert.equal(t.store,i<cols&&j<rows);
        if(t.store){
          const from=threads[t.loader];
          assert.equal(from.load,true);
          assert.deepEqual([from.row,from.col,from.value],[j,i,j*cols+i+1]);
          assert.equal(visited.has(i*rows+j),false);
          visited.add(i*rows+j);
        }
      }
      for(let warp=0;warp<2;warp++)for(const phase of ['load','read'])for(const pitch of [8,9]){
        const model=tileBanks(threads,warp,phase,pitch);
        const buckets=Array.from({length:32},()=>[]);
        for(let lane=0;lane<32;lane++){
          const x=lane%8,y=4*warp+(lane-x)/8;
          const [r,c]=phase==='load'?[8*by+y,8*bx+x]:[8*by+x,8*bx+y];
          const [u,v]=phase==='load'?[y,x]:[x,y];
          const word=(r<rows&&c<cols)?pitch*u+v:null;
          const bank=word===null?null:word&31;
          assert.deepEqual(model.lanes[lane],{word,bank});
          if(bank!==null)buckets[bank].push({word,lane});
        }
        const independent=buckets.map(list=>({
          words:list.map(x=>x.word).filter((w,i,array)=>array.indexOf(w)===i).sort((a,b)=>a-b),
          lanes:list.map(x=>x.lane),
        }));
        assert.deepEqual(model.banks,independent);
        assert.equal(model.used,independent.filter(bank=>bank.words.length).length);
        assert.equal(model.max,independent.reduce((max,bank)=>Math.max(max,bank.words.length),0));
      }
    }
    assert.equal(visited.size,rows*cols);
  }
  const full=tileThreads(8,8,Array.from({length:64},(_,i)=>i+1),0,0);
  const counts=model=>[model.used,model.max];
  assert.deepEqual([8,9].map(pitch=>counts(tileBanks(full,0,'read',pitch))),[[16,2],[29,2]]);
  assert.deepEqual([8,9].map(pitch=>counts(tileBanks(full,0,'load',pitch))),[[32,1],[29,2]]);
  for(const pitch of [32,33]){
    const model=wideReadBanks(pitch);
    assert.deepEqual(model.lanes.map(x=>x.bank),Array.from({length:32},(_,index)=>pitch===32?0:index));
    assert.deepEqual(model.banks.map(x=>x.words.length),Array.from({length:32},(_,index)=>pitch===33?1:index===0?32:0));
  }
  const sample=groupBanks([0,0,32,null]);
  assert.deepEqual(sample.banks[0],{words:[0,32],lanes:[0,1,2]});
  assert.deepEqual(sample.lanes[3],{word:null,bank:null});
  assert.deepEqual(counts(groupBanks([11,11,null])),[1,1]);
});

test('direct tile and bank selection, exact source variants and undo work on a phone',async t=>{
  const [browser,url]=await Promise.all([launchChromium(t),serveBuild(t)]);
  const page=await browser.newPage({viewport:{width:320,height:740},hasTouch:true,reducedMotion:'reduce'});
  await page.goto(url+'#lesson/tiled-transpose');
  const get=id=>page.locator('#'+id);
  const tile=(name,index)=>get('tile-'+name).locator(`[data-index="${index}"]`);
  const next=get('tile-model').locator('[data-next]'),prev=get('tile-model').locator('[data-prev]');
  const ownerReveal=get('tile-owner-check').locator('summary');
  const bankReveal=get('tile-bank-check').locator('summary');
  await ownerReveal.waitFor();
  assert.ok(await bankReveal.isVisible());
  assert.equal(await get('tile-selected').isVisible(),false);
  assert.equal(await get('tile-input').getByRole('button').count(),0);
  assert.equal(await get('tile-pitch-8').isVisible(),false);
  assert.equal(await get('tile-bank-lanes').getByRole('button').count(),0);
  assert.equal(await get('tile-bank-takeaway').isVisible(),false);
  assert.equal(await get('prediction').inputValue(),'');
  assert.ok(await get('run').isVisible());
  await ownerReveal.press('Enter');
  assert.ok(await ownerReveal.evaluate(el=>el===document.activeElement));
  await tile('input',16).waitFor();
  assert.equal(await get('tile-count').innerText(),'1 / 3');
  assert.match(await get('tile-selected').innerText(),/Loader \(0, 2\).*17.*writer \(2, 0\)/);
  assert.equal(await tile('shared',18).getAttribute('aria-pressed'),'true');
  assert.equal(await tile('shared',8).getAttribute('aria-disabled'),'true');
  await next.press('Enter');
  assert.equal(await get('tiled-transpose-code').locator('.current-line').textContent(),'    cuda.syncthreads()');
  assert.match(await get('tile-block-note').innerText(),/64 threads/);
  await next.press('Enter');
  assert.equal(await tile('output',2).innerText(),'17');
  await tile('output',2).press('ArrowRight');
  assert.equal(await tile('output',3).evaluate(e=>e===document.activeElement),true);
  assert.match(await get('tile-selected').innerText(),/Loader \(0, 3\).*25.*writer \(3, 0\)/);
  await prev.press('Enter');
  assert.equal(await get('tile-count').innerText(),'2 / 3');
  assert.equal(await get('tile-pitch-9').isVisible(),false);
  await bankReveal.press('Space');
  assert.ok(await bankReveal.evaluate(el=>el===document.activeElement));
  const pitch8=get('tile-pitch-8'),pitch9=get('tile-pitch-9');
  await pitch8.waitFor();
  assert.match(await pitch8.innerText(),/16 banks · max 2/);
  assert.match(await pitch9.innerText(),/29 banks · max 2/);
  assert.equal(await get('tile-bank-read').innerText(),'Transposed shared read');
  assert.equal(await get('tile-bank-write').innerText(),'Shared write (tile load)');
  const takeaway=await get('tile-bank-takeaway').innerText();
  assert.match(takeaway,/29 banks instead of 16.*two distinct words per bank at either pitch/);
  assert.match(takeaway,/shared write, the maximum rises from one to two/);
  assert.match(takeaway,/does not by itself establish less contention or faster execution/);
  await pitch8.tap();
  await tile('bank-lanes',2).tap();
  assert.match(await get('tile-bank-selected').innerText(),/Lane 2 requests word 16.*Bank 16.*2 distinct words/);
  await tile('bank-groups',16).tap();
  assert.equal(await get('tile-bank-lanes').locator('[aria-pressed=true]').count(),2);
  await get('tile-bank-write').press('Enter');
  assert.match(await pitch8.innerText(),/32 banks · max 1/);
  assert.match(await pitch9.innerText(),/29 banks · max 2/);
  await get('tile-wide-33').tap();
  assert.match(await get('tile-wide-summary').innerText(),/32 banks.*maximum 1 distinct word/);
  assert.match(await get('tile-wide-takeaway').innerText(),/modeled maximum from 32 distinct words per bank to one/);

  const source=page.getByRole('textbox',{name:'Python program source'});
  const kernel=await readFile(new URL('../src/kernels/tiled-transpose.py',import.meta.url),'utf8');
  const starter=standaloneProgram(kernel,lessons['tiled-transpose'].cases[0]);
  async function edit(text){
    await source.press('Control+a');
    await page.keyboard.insertText(text);
  }
  await get('prediction').fill('Selected output 17');
  await edit(variant(starter,['coordinate','unpad']));
  await get('tile-identity').filter({hasText:'PADDING = 0 · value print'}).waitFor();
  assert.equal(await get('tile-shared').getByRole('button').count(),64);
  await edit(starter+'\n# saved tile draft\n');
  await get('tile-model').waitFor({state:'hidden'});
  assert.equal(await get('tile-wide-summary').isVisible(),true);
  await reviewPreparation(page);
  await get('guided-task').selectOption('coordinate');
  await reviewPreparation(page);
  await get('prepare-task').click();
  await get('tile-model').waitFor();
  await reviewPreparation(page);
  await get('undo-prepare').click();
  await get('tile-model').waitFor({state:'hidden'});
  await get('editor-tools').evaluate(el=>el.open=true);
  await get('restore').click();
  await get('tile-model').waitFor();
  assert.equal(await get('prediction').inputValue(),'Selected output 17');
  await get('case').selectOption('1');
  await tile('blocks',3).tap();
  assert.match(await get('tile-block-note').innerText(),/Block \(1, 1\).*15 loads and 15 stores.*64 threads/);
  await next.press('Enter');
  await next.press('Enter');
  await tile('output',34).tap();
  assert.equal(await tile('output',34).innerText(),'143');
  await get('tile-warp-1').press('Enter');
  assert.match(await get('tile-active-lanes').innerText(),/3\/32 active/);
  assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth),320);
});
