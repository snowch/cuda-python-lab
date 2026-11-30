import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {lessons} from '../../../src/course.mjs';
import {standaloneProgram} from '../../../src/host-program.mjs';
import {makeNotebook} from '../../../src/notebook.mjs';
import {stridePrograms} from '../../../src/grid-stride-model.mjs';

const root=new URL('../../../',import.meta.url);
const baseline='77a98f3d64164af784c9c54728359c713b522016';
const original=execFileSync('git',['show',baseline+':src/notebook.mjs'],{encoding:'utf8',cwd:root});
const moduleSource=original.replace(/from "(\.\/[^"]+)"/g,(_,relative)=>
  'from "'+new URL(relative,new URL('src/',root))+'"');
const old=await import('data:text/javascript;base64,'+Buffer.from(moduleSource).toString('base64'));
const runtime=await readFile(new URL('src/notebook-runtime.py',root),'utf8');
let other=0;
let grid=0;
for(const [slug,lesson] of Object.entries(lessons)){
  const kernel=await readFile(new URL(`src/kernels/${slug}.py`,root),'utf8');
  for(const fixture of lesson.cases){
    const starter=standaloneProgram(kernel,fixture);
    if(slug!=='grid-stride'){
      const args={slug,lesson,kernel,fixture,source:starter,runtime};
      assert.deepEqual(makeNotebook(args),old.makeNotebook(args));
      other++;
      continue;
    }
    const programs=stridePrograms(starter,fixture);
    for(const source of [...programs.keys(),starter+'# custom\n']){
      const args={slug,lesson,kernel,fixture,source,runtime};
      const before=old.makeNotebook(args);
      const after=makeNotebook(args);
      assert.equal(before.cells.length,after.cells.length);
      assert.deepEqual(before.metadata,after.metadata);
      const preserved=(_,index)=>index!==0&&index!==3;
      assert.deepEqual(before.cells.filter(preserved),after.cells.filter(preserved));
      grid++;
    }
  }
}
console.log(`${other} other starter notebooks structurally identical.`);
console.log(`${grid} grid-stride notebooks differ only in first and exported-program Markdown cells.`);
