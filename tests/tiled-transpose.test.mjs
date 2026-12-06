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

// Replaced dashboard interaction tests: reuse-review.test.mjs and lesson-batch-two/three retain canonical routes and exact runs.
