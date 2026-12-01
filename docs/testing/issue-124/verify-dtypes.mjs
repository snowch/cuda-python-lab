// Run after the batch-two browser test has produced runs.json.
// Each recorded safe program is executed again with one additional host print
// (never a different kernel) to independently check the returned NumPy shape/dtype.
// The original exact-source results are retained separately in runs.json.
import assert from 'node:assert/strict';
import {readFile,writeFile} from 'node:fs/promises';
import {dirname,join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {createHash} from 'node:crypto';
import {lessons} from '../../../src/course.mjs';
import {serveBuild,launchChromium} from '../../../tests/browser-support.mjs';
const root=dirname(fileURLToPath(import.meta.url)),clean=[];
const raw=JSON.parse(await readFile(join(root,process.env.CUDA124_PROBE_RECORDS || 'focused-runs.json'),'utf8'));
const t={after:fn=>clean.unshift(fn),diagnostic:console.log};
const url=await serveBuild(t),browser=await launchChromium(t),records=[];
try{
  const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce'});
  await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
  const id=n=>page.locator('#'+n),editor=page.getByRole('textbox',{name:'Python program source'});
  let lastSlug,previousId;
  for(const r of raw){
    if(r.slug!==lastSlug){
      await page.goto(url+'#lesson/'+r.slug);await editor.waitFor();lastSlug=r.slug;
    }
    const index=lessons[r.slug].cases.findIndex(c=>c.id===r.result.caseId);
    assert.ok(index>=0);
    if(await id('case').inputValue()!==String(index))await id('case').selectOption(String(index));
    const probe=r.result.source+'\nprint("returned =", actual.shape, actual.dtype)\n';
    const digest=createHash('sha256').update(probe).digest('hex');
    await editor.press('Control+a');await page.keyboard.insertText(probe);
    await id('run').click();
    await page.waitForFunction(({slug,probe,previousId})=>{
      const cases=JSON.parse(localStorage.getItem('cuda-python-lab-v1'))?.results?.[slug]??{};
      return Object.values(cases).some(r=>r.source===probe&&r.runId!==previousId&&r.status==='Ran in GPGPU-Sim.');
    },{slug:r.slug,probe,previousId},{timeout:90000});
    const result=await page.evaluate(({slug,probe})=>Object.values(JSON.parse(localStorage.getItem('cuda-python-lab-v1')).results[slug]).find(r=>r.source===probe),{slug:r.slug,probe});previousId=result.runId;assert.equal(result.caseId,r.result.caseId);
    const shape=Array.isArray(r.actual[0])?[r.actual.length,r.actual[0].length]:[r.actual.length];
    const dtype=['histogram','scan'].includes(r.slug)?'int32':'float32';
    const suffix='returned = ('+shape.join(', ')+(shape.length===1?',':'')+') '+dtype;
    if(r.expected!==null)assert.equal(result.output,r.result.output+'\n'+suffix,r.slug+' '+r.label);
    else {assert.ok(result.output.endsWith('\n'+suffix));assert.equal(JSON.parse(result.output.split('\n')[0].split(' = ')[1]).length,4);}
    records.push({slug:r.slug,label:r.label,originalRunId:r.result.runId,originalSourceSha256:r.sourceSha256,sourceSha256:digest,runId:result.runId,shape,dtype,output:result.output});
    await writeFile(join(root,'dtypes.json'),JSON.stringify(records,null,2));
    console.log(r.slug,r.label,suffix);
  }
}finally{for(const close of clean)await close();}
