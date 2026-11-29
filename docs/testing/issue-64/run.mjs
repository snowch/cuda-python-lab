import assert from 'node:assert/strict';
import {readFile,writeFile,mkdir} from 'node:fs/promises';
import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {launchChromium,serveBuild} from '../../../tests/browser-support.mjs';
import {lessons} from '../../../src/course.mjs';
import {standaloneProgram} from '../../../src/host-program.mjs';
import {variant} from '../../../src/guided-experiments.mjs';

const out=process.argv[2], cases=lessons.coalescing.cases;
const kernel=await readFile(new URL('../../../src/kernels/coalescing.py',import.meta.url),'utf8');
const clean=[],records=[],t={after:f=>clean.unshift(f),diagnostic:console.log};
const hash=s=>createHash('sha256').update(s).digest('hex');
await mkdir(join(out,'programs'),{recursive:true});
try {
  const url=await serveBuild(t), browser=await launchChromium(t), page=await browser.newPage();
  await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  await page.goto(url+'#lesson/coalescing');
  const id=n=>page.locator('#'+n),editor=page.getByRole('textbox',{name:'Python program source'});
  for(const [index,fixture] of cases.entries()){
    await id('case').selectOption(String(index));
    const {rows,cols}=fixture.scalars;
    const input=Array.from({length:rows},(_,r)=>Array.from({length:cols},(_,c)=>1+r*cols+c));
    const expected=Array.from({length:cols},(_,c)=>input.map(row=>row[c]));
    for(const slice of [false,true]){
      const source=variant(standaloneProgram(kernel,fixture),slice?['column']:[]);
      await editor.press('Control+a');await page.keyboard.insertText(source);
      await id('prediction').fill(index?'Five active reads cover two sectors.':'Writes reach more sectors; row 0 becomes column 0.');
      await id('run').click();
      await id('run-status').filter({hasText:'Ran in GPGPU-Sim.'}).waitFor({timeout:90000});
      const stdout=await id('run-output').textContent(),lines=stdout.split('\n');
      assert.deepEqual(JSON.parse(lines[0].slice(6)),expected);
      if(slice)assert.deepEqual(lines[1].slice(1,-1).trim().split(/\s+/).map(Number),input[0].slice(0,8));
      else assert.equal(lines.length,1);
      const observation=await id('coalescing-observed').innerText();
      assert.match(observation,/match(?:es)? the independent CPU reference/);
      const saved=await page.waitForFunction(({index,source})=>{
        const result=JSON.parse(localStorage.getItem('cuda-python-lab-v1')).results?.coalescing?.[index];
        return result?.source===source&&result;
      },{index,source});
      const {ptx,status}=await saved.jsonValue();
      assert.match(ptx,/\.entry/);
      const name=fixture.id+(slice?'-column':'-starter');
      await writeFile(join(out,'programs',name+'.py'),source);
      records.push({name,case:fixture.id,stdout,status,observation,sourceSha256:hash(source),ptxSha256:hash(ptx)});
      console.log(name,'verified',rows,cols,lines[1]??'matrix');
    }
  }
}finally{
  await writeFile(join(out,'experiments.json'),JSON.stringify(records,null,2)+'\n');
  for(const close of clean)await close();
}
