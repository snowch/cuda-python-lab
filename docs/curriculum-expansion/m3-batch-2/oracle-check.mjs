import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {cases,expected,program,launch,reference} from "./cases.mjs";
const known=[
 [0,2,4,6,8,15,17,19,21,23,110,112,114,116,118,125,127,129,131,133,220,222,224,226,228,235,237,239,241,243],
 [0,2,4,6,8,15,17,19,21,23,110,112,114,116,118,125,127,129,131,133,...Array(10).fill(-9999)],
 [-5,2,10,15,29,18,107,101,112,112,112,124],
 [4,9,28],
 [0,10,0,1,0],[0,12,0,1,0],[8,0,1,0,-8,0],[5,0,2,-3]
];
for(let i=0;i<cases.length;i++){
 const c=cases[i],{oracle,observed}=expected(c);
 assert.deepEqual(observed.out,known[i],c.id);
 assert.equal(JSON.stringify(oracle)===JSON.stringify(observed),!c.negative,c.id);
 const s=program(readFileSync(new URL(c.lab+".py",import.meta.url),"utf8"),c);
 assert.ok(s.includes("INPUT = "+JSON.stringify(c.input)));
 assert.ok(launch(c).grid.every(n=>n>0));
 if(c.lab==="scatter"){
  assert.equal(oracle.out.reduce((a,b)=>a+b,0),c.input.reduce((a,b)=>a+b,0));
 }
}
for(const c of [{...cases[0],shape:[0,2,5]},{...cases[4],dest:[5,1,3,1,3]},{...cases[4],input:[101]}])assert.throws(()=>reference(c));
console.log("8 independent expected outcomes and 3 invalid-domain cases passed");
