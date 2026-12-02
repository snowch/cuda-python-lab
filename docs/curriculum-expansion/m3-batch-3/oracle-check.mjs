import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {cases,expected,launch,program,firstMismatch} from "./cases.mjs";
import {budget,machine} from "./budget.mjs";
const modelCases=[
  [32,256,3,4,4,1], [32,512,5,2,2,2], [64,256,2,2,4,1],
  [64,0,1,2,4,1], [32,0,9,4,4,2], [33,0,5,2,4,2],
  [32,1025,5,0,0,null], [129,0,1,0,0,null],
  [64,512,5,2,4,2]
];
for(const [width,sharedBytes,blocks,want,warps,groups] of modelCases) {
  const b=budget({width,sharedBytes,blocks});
  // Independently enumerate every possible simultaneous whole-block count.
  let enumerated=0;
  for(let k=0;k<=machine.slots;k++) if(k*width<=machine.threads &&
     k*Math.ceil(width/32)<=machine.warps && k*sharedBytes<=machine.sharedBytes) enumerated=k;
  assert.equal(b.residentBlocks,enumerated);
  assert.equal(b.residentBlocks,want);
  assert.equal(b.residentWarps,warps);
  assert.equal(b.minimumToyGroups,groups);
  assert.equal(b.finiteGridUpperBound,Math.min(blocks,2*want));
}
assert.deepEqual(budget({width:32,sharedBytes:256,blocks:3}).limiting,["threads","warps","slots","shared"]);
assert.equal(budget({width:64,sharedBytes:0,blocks:1}).bounds.shared,null);
assert.deepEqual(budget({width:64,sharedBytes:512,blocks:5}).limiting,["threads","warps","shared"]);
for(const c of [{width:0,sharedBytes:0,blocks:1},{width:32,sharedBytes:-1,blocks:1},{width:32,sharedBytes:0,blocks:0}]) assert.throws(()=>budget(c));
const grids=[3,2,5,2];
for(const [i,c] of cases.entries()) {
 const {oracle,observed}=expected(c);
 assert.equal(launch(c).grid[0],grids[i]);
 // Independently expand input values and transform, rather than reuse the listed cycle.
 const values=Array.from({length:c.n},(_,j)=>j%11-5);
 assert.deepEqual(oracle.out,values.map(v=>v+v+v-2));
 assert.equal(firstMismatch(oracle,observed),c.negative?"index 64: expected 10, got -9999 (unwritten sentinel)":null);
 const s=program(readFileSync(new URL("block-choice.py",import.meta.url),"utf8"),c);
 assert.ok(s.includes("N = "+c.n));
 assert.ok(s.includes("WIDTH = "+c.width));
}
assert.deepEqual(expected(cases[0]).oracle,expected(cases[1]).oracle);
for(const c of [{n:0,width:32},{n:70,width:16},{n:32,width:32,negative:true}]) assert.throws(()=>expected(c));
console.log("4 map reference/negative cases, 9 model cases, 6 domain rejections and cap/zero/tie checks passed");
