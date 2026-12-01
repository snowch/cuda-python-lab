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
