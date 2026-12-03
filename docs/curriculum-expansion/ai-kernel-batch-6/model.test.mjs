import {test} from "node:test";
import assert from "node:assert/strict";
import {chapters,cases,browserCases,capability,expected,program,blankProgram,close} from "./chapters.mjs";
import {tileRows} from "./mma.mjs";
import {counts} from "./gemm.mjs";
import {onlineRows} from "./attention.mjs";
import {cacheRows,calculatedDecode,decodeRows,checkHeldOut} from "./kv-cache.mjs";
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

test("packed attention and cached decode preserve exact fixture coordinates and compact argument footprints",()=>{
 const literal=(source,name)=>{
  const line=source.split("\n").find(s=>s.startsWith(name+" = "));
  assert.ok(line,name+" exact source literal");
  return JSON.parse(line.slice(name.length+3));
 };
 // Independent materialized weighted average; no online recurrence or compiler simulation.
 const average=(q,k,v,divisor)=>{
  if(!k.length)return Array(v.width).fill(0);
  const scores=k.map(row=>row.reduce((sum,x,z)=>sum+x*q[z],0)/divisor);
  const max=Math.max(...scores),weights=scores.map(x=>Math.exp(x-max));
  const sum=weights.reduce((a,b)=>a+b,0);
  return v.rows[0].map((_,col)=>Math.fround(v.rows.reduce((acc,row,j)=>acc+weights[j]*row[col],0)/sum));
 };
 for(const f of cases.filter(f=>["attention","kv-cache"].includes(f.lab))){
  const source=program(f),divisor=literal(source,"SCALE_DIVISOR");
  assert.equal(1/divisor,f.scale);
  assert.ok(source.includes("score /= scale_divisor"));
  const Q=literal(source,"Q");
  assert.deepEqual(Q,f.q);
  if(f.lab==="attention"){
   const M=literal(source,"M"),N=literal(source,"N"),D=literal(source,"D"),W=literal(source,"W");
   const K=literal(source,"K"),V=literal(source,"V"),pos=literal(source,"POS");
   assert.deepEqual([K,V,pos],[f.k,f.v,f.pos]);
   assert.deepEqual([M,N,D,W],[Q.length,K.length,Q[0].length,V[0].length]);
   const packed=[...Q,...K,...V].map(row=>[...row,...Array(Math.max(D,W)-row.length).fill(0)]);
   assert.equal(packed.length,M+2*N);
   assert.ok(packed.every(row=>row.length===Math.max(D,W)));
   assert.ok(source.includes("packed = np.zeros((M+2*N,max(D,W)),dtype=np.float32)"));
   for(const line of ["packed[:M,:D] = Q","packed[M:M+N,:D] = K","packed[M+N:,:W] = V",
    "def online(data,pos,out,m,n,d,w,scale_divisor):","score += data[row,z]*data[m+j,z]","weight*data[m+n+j,col]",
    "](data,pos,out,M,N,D,W,SCALE_DIVISOR)"])assert.ok(source.includes(line),line);
   assert.equal((source.match(/cuda\.to_device\(/g)||[]).length,3);
   assert.equal(9+7+9+5,30);
   assert.ok(source.includes(f.counterexample?"numer = numer*1.0+":"numer = numer*factor+"));
   const unpacked=Q.map((_,i)=>{
    const n=pos[i]+1,keys=packed.slice(M,M+n).map(row=>row.slice(0,D));
    const values=packed.slice(M+N,M+N+n).map(row=>row.slice(0,W));
    return [...average(packed[i].slice(0,D),keys,{rows:values,width:W},divisor),Number(n>0)];
   });
   assert.ok(close(unpacked,expected(f).oracle.out),f.id+" unpacked materialized attention");
  }else{
   const H=literal(source,"H"),G=literal(source,"G"),D=literal(source,"D"),C=literal(source,"CAPACITY"),L=literal(source,"LENGTH");
   const K=literal(source,"K_CACHE"),V=literal(source,"V_CACHE");
   assert.equal(K.length,G*C);assert.equal(V.length,G*C);
   for(let g=0;g<G;g++){
    assert.deepEqual(K.slice(g*C,g*C+L),f.k[g]);
    assert.deepEqual(V.slice(g*C,g*C+L),f.v[g]);
    for(const row of [...K.slice(g*C+L,(g+1)*C),...V.slice(g*C+L,(g+1)*C)])assert.deepEqual(row,Array(D).fill(0));
   }
   const packed=[...Q,...K,...V];
   assert.equal(packed.length,H+2*G*C);assert.ok(packed.every(row=>row.length===D));
   for(const line of ["packed = np.zeros((H+2*G*CAPACITY,D),dtype=np.float32)","packed[:H,:] = Q",
    "packed[H:H+G*CAPACITY,:] = K_CACHE","packed[H+G*CAPACITY:,:] = V_CACHE",
    "def decode(data,out,length,capacity,h,g,d,scale_divisor):","score += data[head,z]*data[h+base+j,z]",
    "weight*data[h+g*capacity+base+j,col]","](data,out,LENGTH,CAPACITY,H,G,D,SCALE_DIVISOR)"])assert.ok(source.includes(line),line);
   assert.equal((source.match(/cuda\.to_device\(/g)||[]).length,2);
   assert.equal(9+9+6,24);
   const unpacked=Q.map((_,i)=>{
    const group=f.counterexample?i%G:Math.floor(i/(H/G)),base=group*C;
    return average(packed[i],packed.slice(H+base,H+base+L),{rows:packed.slice(H+G*C+base,H+G*C+base+L),width:D},divisor);
   });
   assert.ok(close(unpacked,expected(f).observed.out),f.id+" unpacked cached decode");
  }
 }
});

test("attention calculated-only capability, independent challenge and full calculated outputs",()=>{
 assert.equal(capability.attention,"calculated-only");
 assert.equal(capability["kv-cache"],"calculated-only");
 assert.equal(browserCases.length,12);
 assert.ok(browserCases.every(f=>["mma","gemm","routing"].includes(f.lab)));
 const challenge=chapters.attention.scenarios.at(-1);
 const answer=(2+8*Math.exp(-2))/(1+Math.exp(-2));
 assert.equal(challenge.check(answer.toFixed(3)),true);
 for(const wrong of [""," ","Infinity","NaN","8","7","2"])assert.equal(challenge.check(wrong),false);
 assert.ok(close(challenge.rows().at(-1).Output,answer));
 for(const f of chapters.attention.fixtures){
  const actual=f.q.map((q,i)=>{
   const scores=f.k.map(k=>f.scale*q.reduce((sum,x,z)=>sum+x*k[z],0)),valid=scores.map((_,j)=>j<=f.pos[i]);
   const values=f.v[0].map((_,col)=>onlineRows(scores,f.v.map(v=>v[col]),valid,f.counterexample?1:2,Boolean(f.counterexample)).at(-1).Output);
   return [...values,Number(valid.some(Boolean))];
  });
  assert.ok(close(actual,chapters.attention.expected(f).observed.out),f.id+" complete calculated output");
 }
});

test("KV calculated-only exact cases, append, wrong head and independent unseen challenge",()=>{
 const c=chapters["kv-cache"], [worked,append,wrong,held]=c.fixtures;
 assert.deepEqual(browserCases.map(f=>f.lab+"--"+f.id),cases.filter(f=>["mma","gemm","routing"].includes(f.lab)).map(f=>f.lab+"--"+f.id));
 for(const f of c.fixtures){
  const actual=calculatedDecode(f);
  assert.ok(close(actual.out,c.expected(f).observed.out),f.id);
  assert.equal(close(actual.out,c.expected(f).oracle.out),!f.counterexample,f.id);
  assert.deepEqual(decodeRows(f)[1]["Independent causal recomputation"],c.expected(f).oracle.out);
  assert.deepEqual(decodeRows(f)[1]["Calculated output (Q-head order)"],actual.out);
 }
 assert.deepEqual(calculatedDecode(worked).groups,[0,0,1,1]);
 assert.deepEqual(calculatedDecode(wrong).groups,[0,1,0,1]);
 assert.deepEqual(calculatedDecode(held).groups,[0,0,1,1,2,2]);
 assert.equal(calculatedDecode(worked).out[1][0],1);
 assert.equal(calculatedDecode(append).out[1][0],2);
 assert.equal(calculatedDecode(wrong).out[1][0],5);
 for(const bad of [{...worked,length:4},{...worked,qHeads:3},{...worked,d:0},{...worked,scale:NaN}])assert.throws(()=>calculatedDecode(bad),RangeError);
 const challenge=c.scenarios.at(-1);
 assert.equal(checkHeldOut("1, 120, reject"),true);
 for(const bad of ["","1, 120, append","0, 120, reject","1, 240, reject","1, 120, reject, 0"])assert.equal(checkHeldOut(bad),false);
 const rows=challenge.rows();
 assert.equal(rows[1]["KV head"],1);assert.equal(rows[1]["Logical bytes"],120);assert.equal(rows[1]["Unused payload bytes"],0);assert.equal(rows[1].Action,"Capacity full; reject append");
});
