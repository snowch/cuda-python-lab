import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import test from 'node:test';
import {lessons} from '../src/course.mjs';
import {standaloneProgram} from '../src/host-program.mjs';
import {dotProduct,matmulBlock} from '../src/matmul-model.mjs';
import {checkMatmulOutput,matmulVariant} from '../src/matmul-trace.mjs';
import {launchChromium,reviewPreparation,serveBuild} from './browser-support.mjs';

const fixtures=lessons.matmul.cases;
const a=(row,inner,k)=>(row*k+inner)%7-2;
const b=(inner,col,n)=>((inner*n+col)%5+1)/2;

test('matmul matches independent scalar ownership, FP32 totals and work counts across both cases',()=>{
  for(const fixture of fixtures){
    const {m,k,n}=fixture.scalars;
    const writes=new Map();
    assert.deepEqual(Object.values(fixture.buffers).map(x=>x.dtype),['float32','float32','float32']);
    for(let by=0;by<Math.ceil(m/4);by++)for(let bx=0;bx<Math.ceil(n/4);bx++){
      const {threads,passes}=matmulBlock(fixture,bx,by);
      const rows=Math.min(4,m-4*by),cols=Math.min(4,n-4*bx);
      assert.equal(threads.length,16);
      assert.equal(passes.length,Math.ceil(k/4));
      for(const [number,pass] of passes.entries()){
        const start=4*number,innerCount=Math.min(4,k-start);
        const useful=rows*cols*innerCount;
        const globalReads=(rows+cols)*innerCount;
        assert.equal(pass.start,start);
        assert.equal(pass.participants,16);
        assert.deepEqual(pass.counts,{
          reads:globalReads,sharedReads:128,zeroFills:32-globalReads,usefulProducts:useful,
          paddedProducts:rows*cols*(4-innerCount),outsideOutputProducts:64-rows*cols*4,naiveReads:2*useful,stores:rows*cols,
        });
        for(let index=0;index<16;index++){
          const y=index>>2,x=index&3,row=by*4+y,col=bx*4+x;
          const store=row<m&&col<n;
          assert.deepEqual(threads[index],{x,y,row,col,store});
          const ai=start+x,bi=start+y;
          const va=row<m&&ai<k,vb=bi<k&&col<n;
          assert.deepEqual(pass.a[index],{row,col:ai,valid:va,value:va?a(row,ai,k):0,producer:index,
            consumers:threads.flatMap((t,i)=>t.row===row?[i]:[])});
          assert.deepEqual(pass.b[index],{row:bi,col,valid:vb,value:vb?b(bi,col,n):0,producer:index,
            consumers:threads.flatMap((t,i)=>t.col===col?[i]:[])});
          const partial=upto=>{
            let sum=0;
            for(let i=0;store&&i<Math.min(k,upto);i++)sum+=a(row,i,k)*b(i,col,n);
            return sum;
          };
          const work=pass.work[index];
          assert.equal(work.before,partial(start));
          assert.equal(work.after,partial(start+4));
          for(const [offset,term] of work.terms.entries()){
            const i=start+offset;
            const av=row<m&&i<k?a(row,i,k):0,bv=col<n&&i<k?b(i,col,n):0;
            assert.equal(term.inner,i);
            assert.equal(term.a,av);
            assert.equal(term.b,bv);
            assert.equal(term.product,av*bv);
            assert.equal(term.total,partial(i+1));
            assert.equal(term.padded,i>=k);
          }
          if(store&&number===passes.length-1){
            const id=row*n+col;
            assert.equal(writes.has(id),false);
            writes.set(id,work.after);
            assert.deepEqual(dotProduct(fixture,row,col).map(t=>t.total),Array.from({length:k},(_,i)=>partial(i+1)));
          }
        }
      }
    }
    assert.equal(writes.size,m*n);
    assert.deepEqual(Array.from({length:m*n},(_,i)=>writes.get(i)),fixture.expected);
  }
  const [rect,square]=fixtures;
  assert.deepEqual(dotProduct(rect,0,0).map(x=>x.product),[-1,-1.5,0,1,4,1.5]);
  assert.deepEqual(dotProduct(rect,4,6).map(x=>x.product),[1,4,1.5,6,-5,-1]);
  const {counts}=matmulBlock(square,0,0).passes[0];
  assert.deepEqual([counts.naiveReads,counts.reads,counts.stores,counts.usefulProducts],[128,32,16,64]);
});

test('only exact bounded matmul source variants and matching numeric output are accepted',async()=>{
  const fixture=fixtures[0],shape=fixture.scalars;
  const kernel=await readFile(new URL('../src/kernels/matmul.py',import.meta.url),'utf8');
  const starter=standaloneProgram(kernel,fixture);
  const printed=(row,col)=>starter.replace('    return result',`    print(result[${row}, ${col}])\n    return result`);
  assert.deepEqual(matmulVariant(starter,starter,shape),{printed:null});
  for(let row=0;row<shape.m;row++)for(let col=0;col<shape.n;col++)
    assert.deepEqual(matmulVariant(printed(row,col),starter,shape),{printed:{row,col}});
  for(const invalid of [printed(5,0),printed(4,7),printed('04',6),printed(4,-1),printed(4,6)+'\n',starter+'# learner\n'])
    assert.equal(matmulVariant(invalid,starter,shape),null);
  const matrix=Array.from({length:shape.m},(_,row)=>fixture.expected.slice(row*shape.n,(row+1)*shape.n));
  const json='out = '+JSON.stringify(matrix);
  assert.equal(checkMatmulOutput(json,fixture,null),true);
  assert.equal(checkMatmulOutput(json+'\n6.5',fixture,{row:4,col:6}),true);
  assert.equal(checkMatmulOutput(json+'\n6',fixture,{row:4,col:6}),false);
  assert.equal(checkMatmulOutput(json+'\n6.5',fixture,null),false);
  assert.equal(checkMatmulOutput('out = '+JSON.stringify(matrix.slice(1)),fixture,null),false);
  matrix[0][0]='4';
  assert.equal(checkMatmulOutput('out = '+JSON.stringify(matrix),fixture,null),false);
});

// Replaced dashboard interaction tests: reuse-review.test.mjs and lesson-batch-two/three retain canonical routes and exact runs.
