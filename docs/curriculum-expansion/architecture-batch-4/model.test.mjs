import assert from "node:assert/strict";
import { test } from "node:test";
import { spawnSync } from "node:child_process";
import { chapters,cases,expected,program,blankProgram } from "./chapters.mjs";
import { schedule } from "./warp.mjs";
import { cacheTrace } from "./cache.mjs";
import { half,precisionRows,probe } from "./mixed.mjs";

test("warp schedules match manually enumerated issue orders and eligibility",()=>{
  const labels=rows=>rows.map(r=>r.issued===null?"idle":r.instruction+r.issued);
  for(const [warps,wait,order] of [
    [1,2,["load0","idle","idle","add0"]],
    [2,2,["load0","load1","idle","add0","add1"]],
    [2,0,["load0","load1","add0","add1"]],
    [2,4,["load0","load1","idle","idle","idle","add0","add1"]],
    [1,0,["load0","add0"]],
    [1,4,["load0","idle","idle","idle","idle","add0"]]
  ]){
    const rows=schedule(warps,wait);assert.deepEqual(labels(rows),order);
    for(const row of rows){
      assert.equal(row.eligible.length+row.waiting.length+row.completed.length,warps);
      assert.deepEqual([...row.eligible,...row.waiting,...row.completed].sort(),row.resident);
      if(row.issued!==null)assert.ok(row.eligible.includes(row.issued));
      else assert.equal(row.eligible.length,0);
    }
  }
  assert.throws(()=>schedule(3,2));assert.throws(()=>schedule(1,-1));
});
test("cache mapping, LRU and miss classification match hand-calculated traces",()=>{
  const seq=[0,4,16,0,8,24,8];
  const direct=cacheTrace(seq,2,1);
  assert.deepEqual(direct.map(r=>r.reason),["cold","hit","cold","conflict","cold","cold","conflict"]);
  assert.deepEqual(direct.map(r=>r.evicted),[null,null,0,2,null,1,3]);
  assert.deepEqual(direct.map(r=>[r.sector,r.line,r.set,r.tag]),[[0,0,0,0],[1,0,0,0],[4,2,0,1],[0,0,0,0],[2,1,1,0],[6,3,1,1],[2,1,1,0]]);
  const assoc=cacheTrace(seq,1,2);
  assert.deepEqual(assoc.map(r=>r.reason),["cold","hit","cold","hit","cold","cold","hit"]);
  assert.deepEqual(assoc.map(r=>r.evicted),[null,null,null,null,2,0,null]);
  assert.deepEqual(cacheTrace([0,8,16,0],1,2).map(r=>r.reason),["cold","cold","cold","capacity"]);
  assert.deepEqual(cacheTrace([0,8,0,16],1,2).at(-1).slots,[[0,2]]);
  assert.deepEqual(cacheTrace([],2,1),[]);
  assert.throws(()=>cacheTrace([-1],2,1));assert.throws(()=>cacheTrace([1],1,1));
});
test("binary16 nearest-even model independently compared with Python struct IEEE e",()=>{
  const xs=[0,-0,1,1+2**-11,1+3*2**-11,2049,2051,-2049,-2051,65504,
    2**-24,2**-25,3*2**-25,2**-14-2**-25,2**-14];
  // JSON loses the sign of -0; explicitly check it separately.
  assert.ok(Object.is(half(-0),-0));assert.ok(Object.is(half(-(2**-25)),-0));
  const py=spawnSync("python3",["-c","import sys,json,struct; print(json.dumps([struct.unpack('e',struct.pack('e',x))[0] for x in json.loads(sys.argv[1])]))",JSON.stringify(xs)],{encoding:"utf8"});
  assert.equal(py.status,0,py.stderr);
  const reference=JSON.parse(py.stdout);
  assert.deepEqual(xs.map(x=>half(x)||0),reference.map(x=>x||0));
  assert.equal(precisionRows(2051,-2048).at(-1).sum,4);
  assert.throws(()=>half(Infinity));assert.throws(()=>half(65505));
  console.log("IEEE reference:",JSON.stringify({inputs:xs,reference}));
});
test("all exact fixture oracles, safe counterexamples and blank program syntax",()=>{
  const independent={
    "warp/chain":[10,2,6],"warp/tree":[10,2,6],"warp/subtract":[2,-8,10],"warp/held-out":[7,0,6,12,3],
    "cache/reuse":[1,1,14],"cache/distinct":[1,8,1],"cache/subtract":[5,5,0],"cache/held-out":[7,14,-1,5,9],
    "mixed/original":[0.00048828125,1,3],"mixed/cpu-rounded":[0,0,4],"mixed/subtract":[2,4096,4100],"mixed/held-out":[0,0.001953125,0,0,0]
  };
  assert.equal(cases.length,12);
  const sources=[];
  for(const f of cases){
    const {oracle,observed}=expected(f);const id=f.lab+"/"+f.id;
    assert.deepEqual(observed.out,independent[id],id);
    assert.deepEqual(observed.shape,[observed.out.length]);assert.equal(observed.dtype,f.lab==="mixed"?"float32":"int32");
    if(f.counterexample)assert.notDeepEqual(observed,oracle);else assert.deepEqual(observed,oracle);
    sources.push(program(f));
    if(f.id==="held-out"){
      const blank=blankProgram(f);assert.match(blank,/def [^\n]+\n    # Write your guarded kernel here\.\n    pass/);
      assert.ok(!blank.includes("out[i] ="));sources.push(blank);
    }
    console.log(id,JSON.stringify({oracle,observed}));
  }
  sources.push(probe);
  const py=spawnSync("python3",["-c","import sys,json; sources=json.load(sys.stdin); [compile(s, '<fixture>', 'exec') for s in sources]; print(len(sources))"],{input:JSON.stringify(sources),encoding:"utf8"});
  assert.equal(py.status,0,py.stderr);assert.equal(py.stdout.trim(),"16");
  assert.equal(Object.keys(chapters).length,3);
});
