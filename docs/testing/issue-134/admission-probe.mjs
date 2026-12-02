// Static admission probes only. None of these rejected strings is executed.
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
const {masteryLessons}=await import(pathToFileURL(resolve('dist/mastery-catalog.mjs')));
const {admitMastery}=await import(pathToFileURL(resolve('src/mastery.mjs')));
const rect='mastery-rectangular',adv='mastery-adversarial';
const r=masteryLessons[rect].cases[0],floor=masteryLessons[rect].cases[1],held=masteryLessons[rect].cases[2];
const a=masteryLessons[adv].cases[0];
const probes=[
  [rect,r,'unguarded axis',r.program.replace('if row < rows and col < cols:','if row < rows:')],
  [rect,r,'incorrect write index',r.program.replace('out[row, col]','out[row, col + 1]')],
  [rect,r,'incorrect read index',r.program.replace('values[row, col]','values[row, col + 1]')],
  [rect,r,'oversized arbitrary grid',r.program.replace('((cols + 1) // 2, (rows + 1) // 2)','(10000, 10000)')],
  [rect,r,'ragged matrix',r.program.replace(/^INPUT = .*$/m,'INPUT = [[1],[2,3]]')],
  [rect,floor,'zero grid under floor launch',floor.guided.replace(/^INPUT = .*$/m,'INPUT = [[1],[2]]')],
  [rect,held,'changed independent input',held.program.replace(/^INPUT = .*$/m,'INPUT = [[0]]')],
  [adv,a,'non-atomic visit update',a.program.replace('cuda.atomic.add(visits, i, 1)','visits[i] += 1')],
  [adv,a,'unbounded/zero stride',a.program.replace('cuda.gridDim.x * cuda.blockDim.x','0')],
  [adv,a,'too many values',a.program.replace(/^INPUT = .*$/m,'INPUT = '+JSON.stringify(Array(17).fill(1)))],
  [adv,a,'input outside range',a.program.replace(/^INPUT = .*$/m,'INPUT = [101]')],
  [adv,a,'empty input',a.program.replace(/^INPUT = .*$/m,'INPUT = []')],
  [adv,a,'unsupported exponent',a.program.replace('2 * values[i]','2 ** values[i]')],
  [adv,a,'arbitrary altered host',a.program.replace('    print("out =", result.tolist())','    print("out =", [0])')],
];
for(const [slug,f,label,source] of probes){
  assert.notEqual(source,f.program);
  const result=admitMastery(slug,f,source);
  assert.ok(result.error,label);
  console.log(JSON.stringify({slug,case:f.id,label,sha256:createHash('sha256').update(source).digest('hex'),error:result.error,executed:false}));
}
console.log('14 static rejection probes passed; no rejected program executed.');
