import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {createHash} from 'node:crypto';
import {aiLessons,aiModule} from '../dist/mastery-catalog.mjs';
import {admitMastery,evaluateMastery} from '../src/mastery.mjs';
import {distinctAI,aiArrays} from '../src/mastery-ai.mjs';
import {capability,cases,program,expected,close} from '../src/ai-model.mjs';
import {variant} from '../src/guided-experiments.mjs';
import {serveBuild,launchChromium} from './browser-support.mjs';
import {freshRun} from './compact-experiment-support.mjs';
const ev=process.env.CUDA153_EVIDENCE;
const sha=s=>createHash('sha256').update(s).digest('hex');
const save=async(name,x)=>{if(ev){await mkdir(ev,{recursive:true});await writeFile(join(ev,name),JSON.stringify(x,null,2));}};
const shot=async(page,name)=>{if(ev){await page.locator('#mastery-feedback').scrollIntoViewIfNeeded();await page.screenshot({path:join(ev,name+'.jpg'),type:'jpeg',quality:75});}};
const defined=(slug,f)=>cases.find(x=>x.lab===f.lab&&x.id===f.id);
const blankExpected=f=>{
 const out=f.lab==='mma'?f.c:['gemm','attention','kv-cache'].includes(f.lab)?f.oracle.out.map(r=>r.map(()=>-9999)):f.oracle.out.map(()=>-9999);
 return {...f.oracle,out};
};
const edits={'wrong-c':'aiMmaZero','wrong-store':'aiGemmOmit','wrong-order':'aiRoutingOrder','wrong-rescale':'aiAttentionNumer','wrong-head':'aiKVGroup'};
function mock(f,source,fields,slug){
 const a=admitMastery(slug,f,source);assert.ok(!a.error,a.error);
 return {source,caseId:f.id,runId:'unit-only',status:'Ran in GPGPU-Sim.',output:Object.entries(fields).map(([k,v])=>k+' = '+(k.endsWith('dtype')?v:JSON.stringify(v))).join('\n'),
 launchReport:{version:1,runId:'unit-only',launches:a.launches.map((l,i)=>({...l,ordinal:i+1,totalThreads:l.grid.reduce((a,b)=>a*b,1)*l.block.reduce((a,b)=>a*b,1)}))}};
}
test('AI catalog, capability gates, bounded source and assessment',async()=>{
 assert.deepEqual(aiModule.lessons,['mastery-mma','mastery-gemm','mastery-attention','mastery-kv-cache','mastery-routing']);
 const starters=JSON.parse(await readFile(new URL('../dist/starters.json',import.meta.url),'utf8'));
 const rejected=[];
 for(const [slug,l] of Object.entries(aiLessons)){
   if(l.conceptual){assert.ok(!Object.hasOwn(starters,slug));assert.equal(l.sourceTarget,null);for(const f of l.cases)assert.ok(admitMastery(slug,f,'anything').error);continue;}
   for(const f of l.cases){
     const raw=defined(slug,f),source=program({...raw,counterexample:false});assert.deepEqual(f.oracle,expected(raw).oracle);
     assert.ok(!admitMastery(slug,f,f.program).error);
     const actual=program(raw);assert.ok(!admitMastery(slug,f,actual).error);
     if(f.counterexample)assert.equal(variant(f.program,[edits[f.id]]),actual);
     if(f.challenge){
       assert.equal(admitMastery(slug,f,f.program).blank,true);
       const py=distinctAI(f);assert.notEqual(py,source);assert.ok(!admitMastery(slug,f,py).error);
       const result=mock(f,py,f.oracle,slug);
       assert.equal(evaluateMastery(slug,f,py,result).passed,true);
       assert.equal(evaluateMastery(slug,f,py+'\n',result),null);
       assert.equal(evaluateMastery(slug,f,py,{...result,caseId:'wrong'}),null);
       assert.equal(evaluateMastery(slug,f,py,{...result,runId:'different'}).passed,false);
       assert.equal(evaluateMastery(slug,f,py,mock(f,py,{...f.oracle,shape:[99]},slug)).passed,false);
       assert.equal(evaluateMastery(slug,f,py,mock(f,py,{...f.oracle,dtype:'bad'},slug)).passed,false);
       assert.equal(evaluateMastery(slug,f,py,mock(f,py,{...f.oracle,out:[]},slug)).passed,false);
       if(f.lab==='attention'){
         const altered=f.oracle.out.map(row=>[...row]);altered[0][altered[0].length-1]+=0.000001;
         assert.equal(evaluateMastery(slug,f,py,mock(f,py,{...f.oracle,out:altered},slug)).passed,false);
         const nonzeroMask=f.oracle.out.map(row=>[...row]);nonzeroMask.find(row=>row.at(-1)===0)[0]=0.000001;
         assert.equal(evaluateMastery(slug,f,py,mock(f,py,{...f.oracle,out:nonzeroMask},slug)).passed,false);
       }
       if(['attention','kv-cache'].includes(f.lab)){
         const altered=f.oracle.out.map(row=>[...row]);altered[0][0]=null;
         assert.equal(evaluateMastery(slug,f,py,mock(f,py,{...f.oracle,out:altered},slug)).passed,false);
         const valid=mock(f,py,{...f.oracle,out:altered},slug);
         for(const nonfinite of ['nan','inf','-inf'])assert.equal(evaluateMastery(slug,f,py,{...valid,output:valid.output.replace('null',nonfinite)}).passed,false);
         assert.ok(admitMastery(slug,f,py.replace('np.float32(SCALE_DIVISOR)','SCALE_DIVISOR')).error);

       }
       if(f.lab==='routing')assert.equal(evaluateMastery(slug,f,py,mock(f,py,{...f.oracle,starts:[0,0,0,0]},slug)).passed,false);
       for(const bad of [py+'\nprint("extra")',py.replace('cuda.grid(1)','cuda.grid(2)'),py.replace('    # LEARNER_BODY_BEGIN','    # LEARNER_BODY_BEGIN\n    while True: pass'),py.replace(/    if (i|t) < /,'    if $1 <= ')]){
         assert.notEqual(bad,py);const a=admitMastery(slug,f,bad);assert.ok(a.error,bad);rejected.push({slug,case:f.id,sha:sha(bad),reason:a.error,executed:false});
       }
     }
   }
 }
 await save('rejected-source.json',rejected);
});
test('Integrated real executable AI journeys, exact source, full output and launch assessment', {timeout:180000},async t=>{
 const base=await serveBuild(t),browser=await launchChromium(t),records=[],ids=new Set();if(ev)await mkdir(ev,{recursive:true});
 for(const [slug,l] of Object.entries(aiLessons).filter(([,l])=>!l.conceptual)){
   const page=await browser.newPage({viewport:{width:390,height:900},hasTouch:true,reducedMotion:'reduce'}),id=n=>page.locator('#'+n);
   await page.addInitScript(()=>localStorage.setItem('cuda-python-lab:code-runner-intro:3','1'));
   await page.goto(base+'#lesson/'+slug);const editor=page.getByRole('textbox',{name:'Python program source'});await editor.waitFor();
   const saved=()=>id('work-status').filter({hasText:'Learner work saved'}).waitFor();
   const edit=async source=>{await editor.press('Control+a');await page.keyboard.insertText(source);await saved();};
   for(const [index,f] of l.cases.entries()){
     await id('case').selectOption({label:f.label});await saved();
     const run=async(label,source,fields,passed)=>{
       const r=await freshRun(page,slug,index,f,source,()=>id('run').tap());assert.ok(!ids.has(r.result.runId));ids.add(r.result.runId);
       const a=evaluateMastery(slug,f,source,r.result);assert.ok(a);
       if(['attention','kv-cache'].includes(f.lab)){
         assert.deepEqual(a.fields.shape,fields.shape);assert.equal(a.fields.dtype,fields.dtype);
         assert.ok(close(a.fields.out,fields.out),JSON.stringify({actual:a.fields,expected:fields}));
         if(f.lab==='attention'){
           assert.deepEqual(a.fields.out.map(row=>row.at(-1)),fields.out.map(row=>row.at(-1)));
           fields.out.forEach((row,i)=>{if(row.at(-1)===0)assert.ok(a.fields.out[i].every(x=>x===0));});
         }
         assert.equal((r.result.ptx.match(/ex2\.approx(?:\.ftz)?\.f32/g)||[]).length,label==='blank'?0:2);
         assert.doesNotMatch(r.result.ptx,/__nv_exp|cvt\.rn\.f(?:32|64)\.s64/);
       }else assert.deepEqual(a.fields,fields);
       assert.equal(a.passed,passed,a.message);
       assert.equal(await id('mastery-verdict').innerText(),a.message);
       assert.equal(await id('mastery-result-rows').locator('tr').count(),aiArrays(slug).reduce((n,k)=>n+(Array.isArray(f.oracle[k][0])?f.oracle[k].flat().length:f.oracle[k].length),0));
       await id('editor-tools').evaluate(e=>e.open=true);
       const [raw]=await Promise.all([page.waitForEvent('download'),id('download-source').click()]);
       const actual=await readFile(await raw.path(),'utf8');await id('editor-tools').evaluate(e=>e.open=false);
       const [nb]=await Promise.all([page.waitForEvent('download'),id('download-notebook').click()]);
       const bookRaw=await readFile(await nb.path()),book=JSON.parse(bookRaw);
       assert.equal(actual,source);assert.equal(book.metadata.cuda_lab.case,f.id);assert.equal(book.cells.at(-1).source,source);
       records.push({slug,fixture:f.id,label,...r,assessment:a,sourceSHA256:sha(actual),notebookSHA256:sha(bookRaw)});
       if(ev){const prefix=join(ev,slug+'--'+f.id+'--'+label);await writeFile(prefix+'.py',actual);await writeFile(prefix+'.ipynb',bookRaw);if(r.result.ptx)await writeFile(prefix+'.ptx',r.result.ptx);}
       await save('runs.json',records);
     };
     if(f.challenge){
       assert.ok(await id('mastery-recipe-body').isHidden());assert.ok(await id('mastery-hint').isHidden());assert.ok(await id('architecture-model').isVisible());
       await run('blank',f.program,blankExpected(f),false);
       const wrong=program({...f,counterexample:true});await edit(wrong);await run('wrong',wrong,expected({...f,counterexample:true}).observed,false);await shot(page,slug+'-wrong');
       const correct=distinctAI(f);await edit(correct);assert.ok(await id('mastery-result-table').isHidden());await run('distinct-correct',correct,f.oracle,true);await shot(page,slug+'-correct');
       await id('prediction').fill('Independent prediction '+f.lab);await saved();
       await id('editor-tools').evaluate(e=>e.open=true);await id('restore').click();await saved();assert.ok(await id('mastery-result-table').isHidden());
       await id('editor-tools').evaluate(e=>e.open=true);await id('undo-restore').click();await saved();
       await page.reload();await id('mastery-verdict').filter({hasText:'Independent case passed'}).waitFor();assert.equal(await id('prediction').inputValue(),'Independent prediction '+f.lab);
       await edit(correct+'\nprint("unsupported")');await id('run').click();await id('run-status').filter({hasText:'Program not run'}).waitFor();assert.ok(await id('mastery-result-table').isHidden());
     }else if(f.counterexample){await edit(f.guided);await run('prescribed-negative',f.guided,f.observed,false);}
     else{
       await run('prescribed',f.program,f.oracle,true);
       if(f.id==='worked'&&f.guided){const changed=l.cases.find(x=>x.id==='guided');await edit(f.guided);await run('named-guided-edit',f.guided,changed.oracle,true);}
     }
   }
   await page.close();
 }
 assert.equal(records.length,32);
});
