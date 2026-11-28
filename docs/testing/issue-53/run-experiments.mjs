import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {lessons} from '../../../src/course.mjs';
import {standaloneProgram} from '../../../src/host-program.mjs';
import {stridePrograms} from '../../../src/grid-stride-model.mjs';
import {launchChromium,serveBuild} from '../../../tests/browser-support.mjs';

const [out]=process.argv.slice(2);
await mkdir(join(out,'programs'),{recursive:true});
const digest=data=>createHash('sha256').update(data).digest('hex');
const cleanup=[], runs=[], t={after:f=>cleanup.unshift(f),diagnostic:console.log};
const kernel=await readFile(new URL('../../../src/kernels/grid-stride.py',import.meta.url),'utf8');

try {
  const url=await serveBuild(t), browser=await launchChromium(t), page=await browser.newPage();
  await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  await page.goto(url+'#lesson/grid-stride');
  const id=name=>page.locator('#'+name);
  const editor=page.getByRole('textbox',{name:'Python program source'});
  for(const [index,f] of lessons['grid-stride'].cases.entries()){
    await id('case').selectOption(String(index));
    const programs=stridePrograms(standaloneProgram(kernel,f),f);
    for(const p of programs.values()){
      const name=`n${p.n}-${p.blocks}x${p.width}-${p.rule}-${p.kind}-shared-${p.sharedRule}.py`;
      await writeFile(join(out,'programs',name),p.source);
      await editor.press('Control+a');
      await page.keyboard.insertText(p.source);
      await id('stride-context').filter({hasText:`stride ${p.stride}.`}).waitFor();
      await id('run').click();
      await id('run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});
      const stdout=await id('run-output').textContent();
      const saved=await page.waitForFunction(({source,caseId,stdout})=>{
        const result=Object.values(JSON.parse(localStorage.getItem('cuda-python-lab-v1')).results['grid-stride']??{})
          .find(r=>r.source===source && r.caseId===caseId && r.output===stdout);
        return result || false;
      },{source:p.source,caseId:f.id,stdout});
      const {ptx,status}=await saved.jsonValue();
      assert.match(ptx,/\.entry/);
      if(p.kind==='count')assert.match(ptx,/\b(?:atom|red)\./);
      const observed=JSON.parse(stdout.slice('out = '.length));
      // Independent oracle. A thread visits i iff its start is at most i and
      // the nonnegative difference is divisible by the stride.
      const {n,stride,blocks,width}=p;
      const owners=Array.from({length:n},(_,i)=>Array.from({length:blocks*width},(_,thread)=>thread)
        .filter(thread=>thread<=i && (i-thread)%stride===0));
      const count=owners.map(o=>o.length), arithmetic=f.buffers.values.values.map(x=>2*x);
      assert.deepEqual(count,p.model.counts);
      if(p.kind==='count')assert.deepEqual(observed,count);
      else {
        assert.equal(observed.length,n);
        assert.ok(observed.every(Number.isFinite));
        if(count.every(c=>c===1))assert.deepEqual(observed,arithmetic);
      }
      runs.push({fixture:f.id,name,sourceSha256:digest(p.source),status,ptxSha256:digest(ptx),stdout,owners,count,
        arithmeticReference:p.kind==='multiply'?arithmetic:undefined,
        arithmeticMatches:p.kind==='multiply'?observed.every((v,i)=>v===arithmetic[i]):undefined,
        overlappingStores:p.kind==='multiply'&&count.some(c=>c>1)});
      console.log(f.id,name,observed.slice(0,8).join(','));
    }
  }
  assert.equal(runs.length,30);
} finally {
  await writeFile(join(out,'experiments.json'),JSON.stringify(runs,null,2)+'\n');
  for(const close of cleanup)await close();
}
