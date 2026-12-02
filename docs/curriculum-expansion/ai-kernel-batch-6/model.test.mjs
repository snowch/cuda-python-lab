import {test} from "node:test";
import assert from "node:assert/strict";
import {chapters,cases,expected,program,blankProgram,close} from "./chapters.mjs";
import {tileRows} from "./mma.mjs";
import {counts} from "./gemm.mjs";
import {onlineRows} from "./attention.mjs";
import {cacheRows} from "./kv-cache.mjs";
import {routing,routingRows} from "./routing.mjs";

test("every staged case has bounded full source, reference and discriminating safe negatives",()=>{
 assert.equal(cases.length,20);
 assert.equal(new Set(cases.map(f=>f.lab+"--"+f.id)).size,20);
 for(const f of cases){
  const source=program(f),{oracle,observed}=expected(f),blank=blankProgram(f);
  assert.ok(source.includes("@cuda.jit")&&source.includes("copy_to_host()"));
  assert.ok(blank.includes("    pass\n")&&blank.includes("copy_to_host()"));
  const marker="    # LEARNER_BODY_END";
  assert.equal(blank.slice(blank.indexOf(marker)),source.slice(source.indexOf(marker)));
  assert.equal(close(observed,oracle),!f.counterexample,f.lab+" "+f.id);
 }
});
test("tile accumulator: literal nonzero starting matrix and independent full results",()=>{
 const [f,g,,held]=chapters.mma.fixtures;
 assert.deepEqual(expected({...f,lab:"mma"}).oracle.out,[[19,2],[8,-8]]);
 const rows=tileRows(f.a,f.b,f.c);
 assert.equal(rows[0]["Updated accumulator"],"7 2 / 0 -4");
 assert.equal(rows[0].tile.k,0);assert.deepEqual(rows[0].tile.a.map(r=>r[0]),[1,-1]);assert.deepEqual(rows[0].tile.b[0],[2,1]);
 assert.equal(rows[0].tile.before[0][0],5);assert.equal(rows[0].tile.after[0][0],7);
 assert.equal(rows.at(-1)["Updated accumulator"],"19 2 / 8 -8");
 assert.deepEqual(chapters.mma.expected(g).oracle.out,[[22,2],[8,-8]]);
 assert.deepEqual(chapters.mma.expected(held).oracle.out,[[0,4,-2],[8,9,1],[16,0,9]]);
});
test("MMA uses three device matrices and an owned in-place accumulator",()=>{
 for(const fixture of chapters.mma.fixtures){
  const f={...fixture,lab:"mma"};
  const source=program(f),blank=blankProgram(f),negative=Boolean(f.counterexample);
  assert.equal((source.match(/cuda\.to_device\(/g)||[]).length,3);
  assert.ok(source.includes("def mma_scalar(a, b, out, m, kdim, n):"));
  assert.ok(source.includes("out = cuda.to_device(np.array(C, dtype=np.float32))"));
  assert.ok(source.includes("mma_scalar[(M*N+7)//8, 8](a, b, out, M, K, N)"));
  assert.ok(source.includes(negative?"acc = 0.0":"acc = out[row, col]"));
  assert.ok(blank.includes("out = cuda.to_device(np.array(C, dtype=np.float32))"));
  assert.ok(source.includes("out[row, col] = acc"));
  assert.equal(close(f.c,expected(f).oracle.out),false,"blank initial C must not pass full reference");
 }
});
test("GEMM source-level counts and partial pair store",()=>{
 assert.deepEqual(counts(2,3,3).map(x=>[x["Useful FLOPs"],x["A requests"],x["B requests"]]),[[36,18,18],[36,12,18]]);
 assert.deepEqual(counts(2,3,4).map(x=>x["A requests"]),[24,12]);
 assert.deepEqual(counts(3,5,5).map(x=>x["A requests"]),[75,45]);
 assert.throws(()=>counts(2,0,3),RangeError);
 const [a,b,bad]=chapters.gemm.fixtures;
 assert.deepEqual(chapters.gemm.expected(a).oracle,chapters.gemm.expected(b).oracle);
 assert.ok(chapters.gemm.expected(bad).observed.out.every(row=>row[1]===-9999));
});
test("online attention: two tiles, increasing max, empty and extreme rows",()=>{
 const rows=onlineRows([0,1,3],[2,4,8],[1,1,1]);
 const w0=Math.exp(-3),w1=Math.exp(-2);
 assert.ok(close(rows[1]["Rescale"],Math.exp(-2)));
 assert.ok(close(rows[1]["Sum"],1+w0+w1));
 assert.ok(close(rows[1]["Numerator"],8+2*w0+4*w1));
 assert.ok(close(rows[1]["Output"],(8+2*w0+4*w1)/(1+w0+w1)));
 assert.ok(onlineRows([0,1,3],[2,4,8],[1,1,1],2,true).at(-1).Output>rows.at(-1).Output);
 const masked=onlineRows([1000,-1000,2],[1,4,7],[0,0,1]);
 assert.equal(masked[0].Valid,false);assert.equal(masked[0].Output,0);assert.equal(masked[1].Output,7);
 assert.deepEqual(chapters.attention.expected(chapters.attention.fixtures[2]).oracle.out,[[7,-2,1],[0,0,0]]);
 assert.deepEqual(chapters.attention.expected(chapters.attention.fixtures[3]).oracle.shape,[3,4]);
 assert.deepEqual(chapters.attention.expected(chapters.attention.fixtures[3]).oracle.out[2],[0,0,0,0]);
});
test("cache shape, head grouping, logical payload and full capacity",()=>{
 const f={length:2,capacity:4,qHeads:4,kvHeads:2,width:4,bytes:2,head:3};
 const rows=cacheRows(f);
 assert.equal(rows[0]["KV head"],1);assert.equal(rows[0]["Logical bytes"],128);
 assert.equal(rows[0]["Ideal read bytes per Q head, layer, batch item"],32);
 assert.equal(rows[1]["Logical bytes"],192);assert.equal(rows[1]["Allocated payload bytes"],256);
 assert.equal(cacheRows({...f,head:1})[0]["KV head"],0);
 assert.equal(cacheRows({...f,kvHeads:4})[0]["Logical bytes"],256);
 assert.equal(cacheRows({...f,bytes:4})[0]["Logical bytes"],256);
 assert.equal(cacheRows({...f,length:4})[1].Action,"Capacity full; reject append");
 assert.throws(()=>cacheRows({...f,kvHeads:3}),RangeError);
 assert.throws(()=>cacheRows({...f,length:5}),RangeError);
 const worked=chapters["kv-cache"].fixtures[0];
 // Head 1 has Q=0, so its output is the average of the two head-0 values 0 and 2.
 assert.equal(chapters["kv-cache"].expected(worked).oracle.out[1][0],1);
});
test("stable permutation including empty experts, skew and rank",()=>{
 const a=[2,0,2,0,2],r=routing(a,4);
 assert.deepEqual(r.counts,[2,0,3,0]);assert.deepEqual(r.starts,[0,2,2,5]);assert.deepEqual(r.permutation,[1,3,0,2,4]);
 assert.equal(routingRows(a,4)[4]["Stable rank"],1);
 assert.equal(routingRows(a,4)[4]["Output slot"],3);
 const held=routing([3,3,0,3,2,3,3],4);
 assert.deepEqual(held.counts,[1,0,1,5]);assert.deepEqual(held.starts,[0,1,1,2]);assert.deepEqual(held.permutation,[2,4,0,1,3,5,6]);
 assert.throws(()=>routing([4],4),RangeError);
});

test("attention and cached decode explicitly lower shifted exponential arguments to float32",()=>{
 for(const f of cases.filter(f=>["attention","kv-cache"].includes(f.lab))){
  const source=program(f);
  assert.ok(source.includes("from numba_cuda_mlir.types import float32"));
  assert.equal((source.match(/math\.exp\(/g)||[]).length,2);
  assert.ok(source.includes("math.exp(float32(maximum-newmax))"));
  assert.ok(source.includes("math.exp(float32(score-newmax))"));
  assert.ok(!source.includes("math.exp(maximum-newmax)")&&!source.includes("math.exp(score-newmax)"));
 }
});
