import assert from "node:assert/strict";
import { test } from "node:test";
import { spawnSync } from "node:child_process";
import { chapters,cases,expected,program,blankProgram } from "./chapters.mjs";
import { schedule } from "./warp.mjs";
import { cacheTrace } from "./cache.mjs";
import { half,precisionRows,accumulationRows,probe } from "./mixed.mjs";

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
test("multi-term accumulator steps match hand-calculated and independent IEEE packing oracles",()=>{
  const samples=[
    {terms:[2049,1,-2048],totals:[[0,0,0],[2049,2048,2048],[2050,2049,2048],[2,1,0]]},
    {terms:[2048,2**-24,-2048],totals:[[0,0,0],[2048,2048,2048],[2048,2048,2048],[0,0,0]]},
    {terms:[-2049,-1,2048],totals:[[0,0,0],[-2049,-2048,-2048],[-2050,-2049,-2048],[-2,-1,0]]},
    {terms:[2051,1,-2048],totals:[[0,0,0],[2051,2052,2052],[2052,2053,2052],[4,5,4]]}
  ];
  // Independent format conversion via Python struct, not the JavaScript half() model.
  const script=[
    "import json,sys,struct",
    "def rnd(fmt,x): return struct.unpack(fmt,struct.pack(fmt,x))[0]",
    "def rows(terms):",
    "    a=b=c=0.0",
    "    result=[[a,b,c]]",
    "    for x in terms:",
    "        x=rnd('f',x)",
    "        h=rnd('e',x)",
    "        a=rnd('f',a+x)",
    "        b=rnd('f',b+h)",
    "        c=rnd('e',c+h)",
    "        result.append([a,b,c])",
    "    return result",
    "print(json.dumps([rows(t) for t in json.load(sys.stdin)]))"
  ].join("\n");
  const py=spawnSync("python3",["-c",script],{input:JSON.stringify(samples.map(s=>s.terms)),encoding:"utf8"});
  assert.equal(py.status,0,py.stderr);
  const reference=JSON.parse(py.stdout);
  for(const [i,s] of samples.entries()){
    const rows=accumulationRows(s.terms);
    const observed=rows.map(r=>[r.originalFP32Total,r.roundedFP32Total,r.hypotheticalFP16Total]);
    assert.deepEqual(observed,s.totals);
    assert.deepEqual(observed,reference[i]);
    assert.equal(rows[0].term,null);
    assert.deepEqual(rows.slice(1).map(r=>r.term),s.terms);
    console.log("Accumulation reference:",JSON.stringify({terms:s.terms,reference:reference[i]}));
  }
  assert.throws(()=>accumulationRows([1,2]));
  assert.throws(()=>accumulationRows([1,2,Infinity]));
  assert.throws(()=>accumulationRows([1,2,4097]));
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
