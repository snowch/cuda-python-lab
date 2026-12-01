import assert from 'node:assert/strict';

// Geometry uses document CSS pixels so scrolling does not invalidate comparisons.
export async function measureCompactFlow(page){
  return page.evaluate(()=>{
    const rect=id=>{
      const e=document.getElementById(id);
      if(!e||!e.getClientRects().length)return null;
      const b=e.getBoundingClientRect();
      return {top:b.top+scrollY,bottom:b.bottom+scrollY,width:b.width,height:b.height};
    };
    const task=rect('task-action'),prediction=rect('prediction'),prompt=rect('prediction-prompt'),
      source=rect('source'),run=rect('run'),console=rect('console-title'),output=rect('run-output'),
      continuation=rect('continue-to-prediction'),recovery=rect('editor-review');
    return {task,prediction,prompt,source,run,console,output,continuation,recovery,
      taskText:task?document.getElementById('task-action').innerText:null,
      disclosure:document.getElementById('program-options').open,
      selectedTask:document.getElementById('guided-task').value,
      selectedCase:document.getElementById('case').value,
      editorToRun:run.top-source.bottom,runToConsole:console.top-run.bottom,
      viewport:innerWidth,scrollWidth:document.documentElement.scrollWidth};
  });
}
export const compactTasks={reduction:'tail',histogram:'hot',scan:'weights','tiled-transpose':'edges'};

export async function freshRun(page,slug,index,fixture,py,activate=()=>page.locator('#run').click()){
  const read=({slug,index})=>JSON.parse(localStorage.getItem('cuda-python-lab-v1')||'{}')?.results?.[slug]?.[index]??null;
  const previous=await page.evaluate(read,{slug,index});
  const previousId=previous?.runId??null;
  await activate();
  await page.waitForFunction(({slug,index,py,previousId,caseId})=>{
    const r=JSON.parse(localStorage.getItem('cuda-python-lab-v1')||'{}')?.results?.[slug]?.[index];
    return r?.source===py&&r.caseId===caseId&&typeof r.runId==='string'&&r.runId.length>0
      &&r.runId!==previousId&&r.status==='Ran in GPGPU-Sim.';
  },{slug,index,py,previousId,caseId:fixture.id},{timeout:90000});
  const result=await page.evaluate(read,{slug,index});
  assert.equal(result.source,py);
  assert.equal(result.caseId,fixture.id);
  assert.ok(result.runId&&result.runId!==previousId);
  assert.equal(result.launchReport.runId,result.runId);
  await page.waitForFunction(({status,output})=>{
    const statusEl=document.querySelector('#run-status'),out=document.querySelector('#run-output');
    return statusEl?.textContent===status&&out?.textContent===output&&!out.hidden;
  },{status:result.status,output:result.output});
  const visibleStatus=await page.locator('#run-status').textContent(),visibleOutput=await page.locator('#run-output').textContent();
  assert.equal(visibleStatus,result.status);assert.equal(visibleOutput,result.output);
  return {result,previousId,visibleStatus,visibleOutput};
}
