// Independent host-side reference calculations. These do not simulate GPU threads.
export const poison = -9999;
const shapeOf = value => Array.isArray(value[0]) ? [value.length, value[0].length] : [value.length];
function output(name, value, shapeKey = name + "_shape", dtypeKey = name + "_dtype") {
  return { [name]: value, [shapeKey]: shapeOf(value), [dtypeKey]: "int32" };
}
const primary = value => output("out", value, "shape", "dtype");
const chunks = a => Array.from({ length: Math.ceil(a.length / 4) }, (_, j) => a.slice(4*j, 4*j+4));
const sum = a => a.reduce((s, v) => s + v, 0);
const prefix = a => a.map((_, i) => sum(a.slice(0, i+1)));
export function reference(lab, input, flags) {
  if (lab === "rectangular") return primary(input.map((row, r) => row.map((v,c) => v + 10*r+c)));
  if (lab === "adversarial") return {...primary(input.map(v => 2*v)), ...output("visits", input.map(() => 1))};
  if (lab === "hierarchical-reduction") return {...output("partials", chunks(input).map(sum)), ...primary([sum(input)])};
  if (lab === "stable-compaction") {
    const kept = input.filter((_, i) => flags[i] === 1);
    return {...output("local", chunks(flags).flatMap(prefix)), ...output("totals", chunks(flags).map(sum)),
      ...output("prefix", prefix(flags)), ...output("out", kept.concat(Array(input.length-kept.length).fill(poison)))};
  }
  throw Error("Unknown lab: " + lab);
}

const matrix = [[1,2,3,4,5],[6,7,8,9,10],[11,12,13,14,15]];
const values = [3,-2,0,0,0];
const reduce = [3,-2,5,1,-4,8,2];
const compact = [9,-3,9,6,2,7,-4], keep = [1,0,1,0,1,1,0];
const gridEdit = ["blocks = ((cols + 1) // 2, (rows + 1) // 2)", "blocks = (cols // 2, (rows + 1) // 2)"];
const short = ["blocks = (n + 1) // 2", "blocks = 1"];
const poisonEdit = ["np.zeros(n, dtype=np.int32)", "np.full(n, -9999, dtype=np.int32)"];
const duplicate = ["stride = cuda.gridDim.x * cuda.blockDim.x", "stride = cuda.blockDim.x"];
const firstOnly = ["for j in range(count):", "for j in range(1):"];
const firstBlock = ["if i < n:\n        offset = 0", "if i < n and block == 0:\n        offset = 0"];

export const cases = [
  {lab:"rectangular",id:"worked",input:matrix},
  {lab:"rectangular",id:"floor-grid",input:matrix,edits:[gridEdit],counterexample:{out:[[1,3,5,7,poison],[16,18,20,22,poison],[31,33,35,37,poison]]}},
  {lab:"rectangular",id:"held-out-tall",input:[[-4,1],[0,2],[5,-3],[8,0],[7,4]]},
  {lab:"rectangular",id:"held-out-thin",input:[[0,-7,2]]},
  {lab:"adversarial",id:"worked",input:values},
  {lab:"adversarial",id:"masked-missing-writes",input:values,edits:[short],masked:true},
  {lab:"adversarial",id:"sentinel-reveals",input:values,edits:[short,poisonEdit],counterexample:{out:[6,-4,poison,poison,poison]}},
  {lab:"adversarial",id:"duplicate-visits",input:values,edits:[duplicate],counterexample:{visits:[1,1,2,2,2]}},
  {lab:"adversarial",id:"held-out",input:[0,1,0,-3,6,0,9]},
  {lab:"hierarchical-reduction",id:"worked",input:reduce},
  {lab:"hierarchical-reduction",id:"first-partial-only",input:reduce,edits:[firstOnly],counterexample:{out:[7]}},
  {lab:"hierarchical-reduction",id:"held-out-three-blocks",input:[0,-2,3,7,4,0,-1,8,9]},
  {lab:"hierarchical-reduction",id:"held-out-one",input:[-7]},
  {lab:"stable-compaction",id:"worked",input:compact,flags:keep},
  {lab:"stable-compaction",id:"skip-later-blocks",input:compact,flags:keep,edits:[firstBlock],
    counterexample:{prefix:[1,1,2,2,poison,poison,poison],out:[9,9,poison,poison,poison,poison,poison]}},
  {lab:"stable-compaction",id:"held-out-empty-middle-block",input:[4,-1,5,5,1,9,7,8,2],flags:[1,0,1,1,0,0,0,0,1]},
  {lab:"stable-compaction",id:"held-out-all-discarded",input:[1,1,-4,2,3],flags:[0,0,0,0,0]}
];

function replaceOnce(source, from, to) {
  const first = source.indexOf(from);
  if (first < 0 || source.indexOf(from, first + from.length) >= 0) throw Error("Expected one source anchor: " + from);
  return source.slice(0, first) + to + source.slice(first + from.length);
}
export function program(source, fixture) {
  const inputLine = source.match(/^INPUT = .*$/m)?.[0];
  if (!inputLine) throw Error("Missing INPUT assignment");
  let edited = replaceOnce(source, inputLine, "INPUT = " + JSON.stringify(fixture.input));
  if (fixture.flags) {
    const flagLine = edited.match(/^FLAGS = .*$/m)?.[0];
    if (!flagLine) throw Error("Missing FLAGS assignment");
    edited = replaceOnce(edited, flagLine, "FLAGS = " + JSON.stringify(fixture.flags));
  }
  for (const [from, to] of fixture.edits ?? []) {
    // Only the output initialization, not the visits array, is poisoned.
    if (from === poisonEdit[0]) {
      edited = replaceOnce(edited, "out = cuda.to_device(" + from + ")", "out = cuda.to_device(" + to + ")");
    } else edited = replaceOnce(edited, from, to);
  }
  return edited;
}
export function expected(fixture) {
  const oracle = reference(fixture.lab, fixture.input, fixture.flags);
  return {oracle, observed: {...oracle,...fixture.counterexample}};
}
