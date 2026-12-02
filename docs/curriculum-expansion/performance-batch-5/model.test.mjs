import {test} from "node:test";
import assert from "node:assert/strict";
import {budget,liveRows} from "./registers.mjs";
import {maskRows} from "./primitives.mjs";
import {timeline,reuseAllowed,dependencySchedule} from "./streams.mjs";
import {distribution,compare} from "./benchmark.mjs";
import {ceiling} from "./roofline.mjs";
import {cases,chapters,expected,program,blankProgram,probes} from "./chapters.mjs";

test("register resource bounds and last-use arithmetic, independently enumerated",()=>{
 assert.deepEqual([4,8,16].map(n=>budget(64,4,n,4).residentGroups),[4,2,1]);
 assert.deepEqual([3,5].map(n=>budget(96,8,n,6).residentGroups),[4,2]);
 assert.equal(budget(3,4,1,4).residentGroups,0);
 assert.equal(budget(64,4,1,2).unusedSlots,56);
 assert.throws(()=>budget(0,4,1,2));
 const rows=chapters.registers.scenarios[1].rows();
 assert.deepEqual(rows.map(r=>r.peakLive),[1,2,3,3,2]);
 assert.deepEqual(rows.map(r=>r.extraLocations),[0,0,1,1,0]);
 assert.equal(rows.at(-1).after,"None");
 assert.throws(()=>liveRows([{statement:"bad",define:"z",use:["x"]}],2));
 assert.throws(()=>liveRows([{statement:"a=1",define:"a",use:[]},{statement:"read a",define:null,use:["a"]},{statement:"read again",define:null,use:["a"]}],2),/Repeated reads/);
});
test("warp participation, independent bit patterns and source legality",()=>{
 const rows=maskRows([3,0,7,2],7,2);
 assert.deepEqual(rows[1],{operation:"Ballot (positive)",ballot:5,positiveCount:2,any:true,all:false});
 assert.deepEqual(rows[2].result,[7,7,7]);assert.equal(rows.at(-1).result,10);
 assert.equal(rows[3].remaining,"Lane 0: 3; Lane 2: 7");assert.equal(rows[4].remaining,"Lane 0: 10");
 const held=maskRows([-2,6,4,9],10,1);
 assert.equal(held[1].ballot,10);assert.equal(held[1].all,true);
 assert.deepEqual(held[2].result,[6,6]);assert.equal(held.at(-1).result,15);
 const changed=chapters.primitives.scenarios.find(s=>s.label==="One predicate changes").rows();
 assert.deepEqual(changed[1],{operation:"Ballot (positive)",ballot:7,positiveCount:3,any:true,all:true});
 assert.equal(changed.at(-1).result,11);
 assert.equal(maskRows([0,-1,-2,-3],15,0)[1].any,false);
 assert.throws(()=>maskRows([3,0,7,2],7,3));
 assert.equal(probes.length,5);
 assert.ok(probes.every(p=>p.reference.out.length===32&&p.source.includes("operation[1, 32]")));
});
test("resource queue model, exact hand-scheduled intervals and reuse",()=>{
 const one=timeline(2,[2,3,2],1),two=timeline(2,[2,3,2],2);
 const times=rows=>rows.map(({startTick,endTick})=>[startTick,endTick]);
 assert.deepEqual(times(one),[[0,2],[2,5],[5,7],[7,9],[9,12],[12,14]]);
 assert.deepEqual(times(two),[[0,2],[2,5],[5,7],[2,4],[5,8],[8,10]]);
 assert.deepEqual(times(timeline(3,[1,4,1],2)),[[0,1],[1,5],[5,6],[1,2],[5,9],[9,10],[6,7],[9,13],[13,14]]);
 assert.equal(reuseAllowed(two,"A",5),false);assert.equal(reuseAllowed(two,"A",7),true);
 assert.throws(()=>timeline(2,[0,3,2],2));
});
test("cross-stream event dependency, independently enumerated intervals",()=>{
 const legal=dependencySchedule(true),missing=dependencySchedule(false);
 const interval=(rows,op)=>{const r=rows.find(r=>r.operation===op);return [r.startTick,r.endTick];};
 assert.deepEqual(["Upload","Produce","Record event","Wait for A event","Consume","Download"].map(op=>interval(legal,op)),[[0,2],[2,5],[5,5],[0,5],[5,8],[8,10]]);
 assert.deepEqual(["Upload","Produce","Record event","No event wait","Consume","Download"].map(op=>interval(missing,op)),[[0,2],[3,6],[6,6],[0,0],[0,3],[3,5]]);
 assert.deepEqual([legal.at(-1).dependencySatisfied,missing.at(-1).dependencySatisfied],[true,false]);
 assert.deepEqual([legal.at(-1).endTick,missing.at(-1).endTick],[10,6]);
 assert.deepEqual([legal.at(-1).producerReadyTick,missing.at(-1).producerReadyTick],[5,6]);
 assert.deepEqual([legal.at(-1).consumerStartTick,missing.at(-1).consumerStartTick],[5,0]);
 assert.throws(()=>dependencySchedule("false"));
});
test("fair timing comparison rejects unlike boundaries and invalid samples",()=>{
 assert.deepEqual(distribution([9,7,90,10,8]),{medianMs:9,minMs:7,maxMs:90});
 assert.equal(distribution([4,2,8,6]).medianMs,5);
 const scenarios=chapters.benchmark.scenarios;
 assert.equal(scenarios[0].rows().at(-1).speedup,2);
 assert.equal(scenarios[1].rows().at(-1).speedup,4/3);
 assert.equal(scenarios[2].rows().at(-1).speedup,"Not applicable");
 assert.equal(scenarios[3].rows().at(-1).speedup,9/8);
 const a={samples:[1,2],boundary:"Kernel",work:"same",correct:true};
 for(const b of [{...a,correct:false},{...a,work:"other"},{...a,samples:[1]}])
   assert.equal(compare(a,b).at(-1).speedup,"Not applicable");
 assert.throws(()=>distribution([0,2]));assert.throws(()=>distribution([]));
});
test("roofline units, ridge and ceilings from independent arithmetic",()=>{
 const r=ceiling(12,8,80,240);
 assert.equal(r.intensityFLOPPerByte,1.5);assert.equal(r.ridgeFLOPPerByte,3);
 assert.equal(r.roofGFLOPPerS,120);assert.equal(r.limiting,"Bandwidth");
 assert.equal(ceiling(24,8,80,240).limiting,"Ridge");
 assert.equal(ceiling(64,8,100,400).roofGFLOPPerS,400);
 assert.equal(ceiling(8,8,200,400).roofGFLOPPerS,200);
 assert.throws(()=>ceiling(12,0,80,240));
});
// Fixed independent outputs for every exact source fixture. The wrong output
// is intentionally calculated separately; never treat a counterexample as mastery.
const values={
 registers:[[10,2,6],[10,2,6],[-4,-4,8],[8,1,9,4,0]],
 primitives:[[12,3],[10,2],[-10,2],[15,2]],
 streams:[[5,-1,9,1,11,-5],[5,-1,9,1,11,-5],[7,-2,13,1,16,-8],[17,-7,1,7,3,-13,13,5]],
 roofline:[[-17,15,31,63],[-257,255,511,1023],[-32,0,16,48],[-65,95,191,31,-1]]
};
test("all 16 complete functional fixtures, held-out blank source and independent fixed outputs",()=>{
 assert.equal(cases.length,16);
 for(const [lab,rows] of Object.entries(values)){
   const fixtures=cases.filter(f=>f.lab===lab);
   assert.equal(fixtures.length,4);
   fixtures.forEach((f,i)=>{
     const {oracle,observed}=expected(f);
     assert.deepEqual(observed,{out:rows[i],shape:[rows[i].length],dtype:lab==="roofline"?"float32":"int32"});
     assert.equal(JSON.stringify(oracle)===JSON.stringify(observed),!f.counterexample);
     if(f.counterexample)assert.deepEqual(oracle.out,rows[lab==="roofline"?0:1]);
     const source=program(f);
     assert.match(source,/^import numpy as np\nfrom numba_cuda_mlir import cuda/);
     assert.match(source,/print\("dtype =", str\(result.dtype\)\)/);
     assert.ok(!source.includes("\\n"),"source has real newlines");
     if(f.id==="held-out"){
       const blank=blankProgram(f);
       assert.match(blank,/    # Write the bounded kernel here\.\n    pass\n/);
       assert.equal(blank.slice(blank.indexOf("\nn = ")),source.slice(source.indexOf("\nn = ")));
       assert.ok(!blank.includes("out[i] =")&&!blank.includes("out[0] ="));
     }
   });
 }
 for(const chapter of Object.values(chapters))for(const scenario of chapter.scenarios){
   assert.ok(scenario.question&&scenario.rows().length>=2);
 }
});
