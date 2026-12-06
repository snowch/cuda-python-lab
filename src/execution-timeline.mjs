import {chromeTrace,operations,traceState} from './execution-trace.mjs';

export const timelineMarkup=(lesson='vector-add')=>`<details id="execution-timeline" class="execution-timeline">
  <summary>Inspect execution timeline</summary>
  <p>Run once, then run again without stopping the code runner. A timeline is a record of operations in time order. ${lesson==='transfers'?'With two launches, compare Copy on every launch with Keep data on the GPU. Count copy-to-device and copy-to-host requests, and inspect their bytes. Which requests disappear even though the launch count and the final array stay the same?':lesson==='compiler'?'This program launches the same kernel twice in one run. Find Compile kernel, Load PTX, Reuse compiled kernel and both Execute simulator launch records. On a separate Run, the ready toolchain can be reused, but the kernel is compiled again.':'Which operations disappear when the toolchain is reused? Change the launch from 2 × 2 to 1 × 2; compare the launch dimensions and array-copy requests.'}</p>
  <p>Elapsed times come from the browser's monotonic clock (a clock that runs forward, independent of wall-clock adjustments). They measure browser and functional simulator work, not GPU time or simulated cycles. A copy request is not necessarily a simulator copy or physical GPU transfer.</p>
  <p>Compiling translates a kernel to PTX (an intermediate GPU instruction format); loading makes it available to the simulator. A buffer is array storage. Its number links requests and simulator operations within a run.</p>
  <p id="timeline-status" role="status">Run the program to record operations.</p>
  <div id="timeline-body" hidden>
    <p id="timeline-window"></p>
    <p class="editor-note">Worker operations in order. Tap an operation, or focus it and press Enter, to inspect what happened and why. Start is time since Run was requested. Elapsed is the measured operation interval. Spacing is not proportional to time. A marker has no measured duration. A measured 0.000 ms is below clock resolution, not proof of instantaneous execution.</p>
    <ol id="timeline-events" class="timeline-events" aria-label="Observed worker operations"></ol>
    <button type="button" class="button" id="timeline-export">Download trace JSON</button>
    <p class="editor-note">Optional desktop: open the downloaded Chrome Trace Event JSON locally in <a href="https://ui.perfetto.dev/" target="_blank" rel="noopener noreferrer">Perfetto</a>, a trace viewer. This lab does not upload it or need a network connection to export it. The file contains operation metadata and a source hash, not Python, arrays or stdout. Browser tracks share translated clock origins; do not infer GPU overlap.</p>
    <p id="timeline-export-status" role="status"></p>
  </div>
</details>`;

const ms = us => (us/1000).toLocaleString('en-US',{minimumFractionDigits:3,maximumFractionDigits:3});
function detail(event){
  const items=[];
  if(event.bytes!==undefined)items.push(`Buffer ${event.buffer}: ${event.bytes} bytes`);
  if(event.compileId!==undefined)items.push(`Compilation ${event.compileId}`);
  if(event.launch!==undefined)items.push(`Attempt ${event.launch}: grid (${event.grid.join(', ')}), block (${event.block.join(', ')})`);
  if(event.outcome==='failed')items.push('Operation failed');
  return items.join(' · ');
}
export function mountTimeline(panel,{runState,source,caseId}){
  const get=id=>panel.querySelector('#'+id),status=get('timeline-status'),body=get('timeline-body'),list=get('timeline-events'),exportButton=get('timeline-export'),exportStatus=get('timeline-export-status');
  let key,current;
  const messages={
    pending:'Run in progress. The trace will appear when this attempt ends.',
    empty:'Run the program to record operations.',
    stale:'The program changed. Run it again to inspect a current trace.',
    unavailable:'No trace was recorded for this saved result. Run again.',
  };
  function update(){
    const next=traceState(runState(),source(),caseId());current=next;
    const nextKey=next.trace?.runId??next.state;
    if(key===nextKey)return;
    key=nextKey;exportStatus.textContent='';list.replaceChildren();body.hidden=!next.trace;
    if(!next.trace){status.textContent=messages[next.state];return;}
    const t=next.trace;
    status.textContent=(t.status==='completed'?'Run finished.':t.status==='failed'?'Run failed; see the Console.':'Run stopped; the previous output is kept. This interrupted trace is available until the next run or leaving the lesson.')+
      (t.complete?' Worker record received.':' Incomplete trace: only received operations are shown.')+
      (t.overflow?' Recording limit reached.':'');
    get('timeline-window').textContent=`Window request elapsed: ${ms(t.elapsedUs)} ms (includes waiting, worker execution and reply delivery, not GPU time).`;
    if(!t.events.length){
      const li=document.createElement('li');li.textContent='No worker operations were received.';list.append(li);
    }
    for(const e of t.events){
      const li=document.createElement('li'),button=document.createElement('button'),explanation=document.createElement('div');
      const [name,why,category]=operations[e.kind];
      button.type='button';button.className='timeline-event';button.setAttribute('aria-expanded','false');
      button.setAttribute('aria-controls',`timeline-detail-${e.seq}`);
      const label=document.createElement('strong'),time=document.createElement('span');
      label.textContent=name;time.textContent=`Start ${ms(e.ts)} ms · ${e.dur===undefined?'marker':ms(e.dur)+' ms elapsed'}`;
      button.append(label,time);
      if(detail(e)){const info=document.createElement('span');info.textContent=detail(e);button.append(info);}
      const what=document.createElement('p'),reason=document.createElement('p');
      what.textContent=`What: ${category === "request" ? "A request was recorded, not a timed transfer." : e.dur===undefined ? "A point in the worker sequence, without a duration." : "A measured worker call took "+ms(e.dur)+" ms."} ${detail(e)}`;
      reason.textContent='Why: '+why;
      explanation.id=`timeline-detail-${e.seq}`;explanation.className='timeline-detail';explanation.hidden=true;explanation.append(what,reason);
      button.onclick=()=>{
        const open=explanation.hidden;
        for(const other of list.querySelectorAll('.timeline-event'))other.setAttribute('aria-expanded','false');
        for(const other of list.querySelectorAll('.timeline-detail'))other.hidden=true;
        explanation.hidden=!open;button.setAttribute('aria-expanded',String(open));
      };
      li.append(button,explanation);list.append(li);
    }
  }
  exportButton.onclick=async()=>{
    const selected=current;
    if(!selected?.trace)return;
    exportButton.disabled=true;
    try{
      const file=await chromeTrace(selected.trace,selected.source);
      if(current?.trace?.runId!==selected.trace.runId||source()!==selected.source){exportStatus.textContent='Program changed; run it again to export a current trace.';return;}
      const url=URL.createObjectURL(new Blob([JSON.stringify(file,null,2)],{type:'application/json'}));
      const a=document.createElement('a');a.href=url;a.download='cuda-execution-trace.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
      exportStatus.textContent='Trace exported.';
    }catch{exportStatus.textContent='Trace export unavailable. The browser could not create the source hash or file.';}
    finally{exportButton.disabled=false;}
  };
  update();return {update};
}
