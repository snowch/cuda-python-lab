import assert from 'node:assert/strict';
import test from 'node:test';
import {readFile} from 'node:fs/promises';
import {lessons} from '../src/course.mjs';
import {splitProgram,standaloneProgram} from '../src/host-program.mjs';
import {supportedTransfers,transferObservation} from '../src/transfer-model.mjs';

const fixtures=lessons.transfers.cases;
const kernel=await readFile(new URL('../src/kernels/transfers.py',import.meta.url),'utf8');

test('prepared affine programs keep allocations and accesses separate from copy payload',()=>{
  for (const [index,fixture] of fixtures.entries()) {
    const starter=standaloneProgram(kernel,fixture);
    const n=[33,8][index], size=[132,32][index];
    const programs=supportedTransfers(starter,fixture);
    assert.equal(programs.size,8);
    for (const p of programs.values()) {
      const count=p.policy==='every'?p.launches:1;
      assert.deepEqual(p.counts,{
        bytes:size,upload:2*size*count,download:size*count,total:3*size*count,
        reads:2*n*p.launches,writes:n*p.launches,
      });
      assert.equal(splitProgram(p.source).kernel,splitProgram(starter).kernel);
      assert.equal([...p.source.matchAll(/cuda\.device_array/g)].length,1);
      assert.equal([...p.source.matchAll(/cuda\.to_device/g)].length,2);
      if(p.format==='counts')assert.ok(p.source.includes(`range(${p.launches})`));
      const output='out = '+JSON.stringify(Array.from({length:n},(_,i)=>1+0.75*i));
      const instrument=p.format==='counts'?`\nlogical bytes = ${2*size*count} ${size*count}`
        : p.format==='sizes'?`\n${size} ${size} ${size}`:'';
      assert.match(transferObservation(p,output+instrument,fixture),/matches the affine calculation/);
      assert.match(transferObservation(p,output.replace('[1,','[2,')+instrument,fixture),/differs/);
      assert.match(transferObservation(p,output+instrument+'\nunexpected',fixture),/differs/);
    }
    assert.equal(programs.has(starter+'# My edit\n'),false);
  }
});

// Replaced dashboard UI: see memory-execution-review.test.mjs and lesson-batch-one.test.mjs for canonical layout, actual runs and recovery.
