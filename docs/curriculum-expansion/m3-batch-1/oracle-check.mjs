import assert from "node:assert/strict";
import { cases, reference, expected } from "./cases.mjs";

// Manually enumerated worked cases independently check the reference implementation.
assert.deepEqual(reference("rectangular",cases[0].input).out,[[1,3,5,7,9],[16,18,20,22,24],[31,33,35,37,39]]);
assert.deepEqual(reference("adversarial",[3,-2,0,0,0]).out,[6,-4,0,0,0]);
assert.deepEqual(reference("hierarchical-reduction",[3,-2,5,1,-4,8,2]).partials,[7,6]);
assert.deepEqual(reference("hierarchical-reduction",[3,-2,5,1,-4,8,2]).out,[13]);
const c=reference("stable-compaction",[9,-3,9,6,2,7,-4],[1,0,1,0,1,1,0]);
assert.deepEqual(c.local,[1,1,2,2,1,2,2]);
assert.deepEqual(c.totals,[2,2]);
assert.deepEqual(c.prefix,[1,1,2,2,3,4,4]);
assert.deepEqual(c.out,[9,9,2,7,-9999,-9999,-9999]);
assert.deepEqual(reference("stable-compaction",[4,-1,5,5,1,9,7,8,2],[1,0,1,1,0,0,0,0,1]).out,[4,5,5,2,-9999,-9999,-9999,-9999,-9999]);
assert.deepEqual(reference("stable-compaction",[1,1,-4,2,3],[0,0,0,0,0]).out,Array(5).fill(-9999));
for(const c of cases){
  const {oracle,observed}=expected(c);
  assert.equal(JSON.stringify(oracle)===JSON.stringify(observed),!c.counterexample,c.id);
}
console.log(cases.length+" CPU reference cases; manually enumerated checks passed (not GPU execution)");
