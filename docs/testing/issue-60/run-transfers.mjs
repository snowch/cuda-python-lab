import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {mkdir,readFile,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {lessons} from '../../../src/course.mjs';
import {standaloneProgram} from '../../../src/host-program.mjs';
import {supportedTransfers} from '../../../src/transfer-model.mjs';
import {launchChromium,serveBuild} from '../../../tests/browser-support.mjs';

const out=process.argv[2];
const kernel=await readFile(new URL('../../../src/kernels/transfers.py',import.meta.url),'utf8');
const digest=text=>createHash('sha256').update(text).digest('hex');
const clean=[], runs=[], t={after:fn=>clean.unshift(fn),diagnostic:console.log};
await mkdir(join(out,'programs'),{recursive:true});
try {
  const url=await serveBuild(t), browser=await launchChromium(t), page=await browser.newPage();
  await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  await page.goto(url+'#lesson/transfers');
  const id=key=>page.locator('#'+key);
  const editor=page.getByRole('textbox',{name:'Python program source'});
  for (const [index,fixture] of lessons.transfers.cases.entries()) {
    await id('case').selectOption(String(index));
    const starter=standaloneProgram(kernel,fixture);
    for (const program of supportedTransfers(starter,fixture).values()) {
      const {n,policy,launches,source,format}=program;
      const name=[n,format,launches,policy].join('-')+'.py';
      await writeFile(join(out,'programs',name),source);
      await editor.press('Control+a');
      await page.keyboard.insertText(source);
      await id('run').click();
      await id('run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});
      const stdout=await id('run-output').textContent();
      const [array,counts]=stdout.split('\n');
      assert.deepEqual(JSON.parse(array.slice(6)),Array.from({length:n},(_,i)=>1+0.75*i));
      const copies=policy==='every'?launches:1;
      if(format==='counts') assert.equal(counts,`logical bytes = ${8*n*copies} ${4*n*copies}`);
      else if(format==='sizes') assert.equal(counts,`${4*n} ${4*n} ${4*n}`);
      else assert.equal(counts,undefined);
      const observation=await id('transfer-observed').innerText();
      assert.match(observation,/matches the affine calculation/);
      const record=await page.waitForFunction(({index,source})=>{
        const result=JSON.parse(localStorage.getItem('cuda-python-lab-v1')).results?.transfers?.[index];
        return result?.source===source && result;
      },{index,source});
      const {ptx,status}=await record.jsonValue();
      assert.match(ptx,/\.entry/);
      runs.push({name,case:fixture.id,launches,policy,format,stdout,status,observation,
        sourceSha256:digest(source),ptxSha256:digest(ptx)});
      console.log(name,counts ?? '[array only]');
    }
  }
  assert.equal(runs.length,16);
} finally {
  await writeFile(join(out,'experiments.json'),JSON.stringify(runs,null,2)+'\n');
  for(const close of clean)await close();
}
