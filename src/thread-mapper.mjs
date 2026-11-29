import {coverage,describeCellObservation,locateThread,mapPrediction,vectorPrograms} from './thread-map-model.mjs';
import {renderPythonLines} from './editor.mjs';
import {splitProgram} from './host-program.mjs';
import {visualSelection,drawThreads} from './visual-selection.mjs';

export const mapperMarkup=`<section class="value-trace thread-map" aria-labelledby="trace-title">
  <header><h2 id="trace-title" tabindex="-1">Which thread writes this element?</h2>
    <p>A launch groups threads into blocks. A block is a group in your code. A streaming multiprocessor (SM) is hardware that can run a block. This map shows logical indices, not physical placement or execution order.</p></header>
  <p id="map-identity"></p><p id="map-unavailable" hidden>The open Python is outside this map. You can still edit, predict and run it, or prepare a supported comparison below.</p>
  <div id="map-body" class="worked-example">
    <pre class="worked-source map-code" tabindex="0" aria-label="Kernel and launch of the open Python"><code id="map-code"></code></pre>
    <div class="worked-body">
      <p><strong>What happens?</strong> <span id="map-equation"></span></p>
      <p><strong>Why?</strong> <span id="map-guard"></span></p>
      <p>Tap a thread or an output element to inspect its relationship. Use arrow keys between tiles. Thread tiles show the local number and global index i; dashed borders indicate threads that skip the write.</p>
      <div class="logical-map-pair">
      <div><div id="map-blocks" role="group" aria-label="Launch grid by block"></div><p id="map-counts"></p></div>
      <div><h3>Output elements</h3><p>Each tile shows its index and whether a thread covers it.</p>
      <div id="map-array" class="logical-tiles" role="group" aria-label="Inspect output elements"></div>
      <div id="map-inspection" aria-live="polite" aria-atomic="true">
        <table id="map-cells"><caption>Selected element · source-level model</caption>
          <thead><tr><th scope="col">Input a</th><th scope="col">Input b</th><th scope="col">Output</th></tr></thead>
          <tbody><tr><td></td><td></td><td></td></tr></tbody></table>
      </div></div></div>
    </div>
  </div>
</section>`;

export const mapperPractical=`<div id="map-inputs">
  <h3>Change the launch and test a missing write</h3>
  <ol><li>Choose a 33-element starter case. Compare 2 × 32 with 3 × 16. Apply each launch, predict the last output value and its source owner, then run it.</li>
  <li>Try 1 × 32. Choose opposite last inputs so their sum is zero. Start output at zero, apply and run. Can the printed zero alone prove a write?</li>
  <li>Keep that launch and inputs. Start output at −1, a marker outside the expected sums. Apply and run. Then change only the launch to 2 × 32 and repeat. Compare the last values.</li></ol>
  <div class="map-selectors"><label>Launch · blocks × threads per block<select id="map-launch"></select></label>
    <label>Last input pair<select id="map-pair"><option value="starter">Starter values</option><option value="cancel">Opposite values (sum zero)</option></select></label>
    <label>Initial output per element<select id="map-initial"><option value="0">0</option><option value="-1">−1 (sentinel)</option></select></label></div>
  <p id="map-preview" tabindex="-1"></p><button class="button" type="button" id="map-apply">Apply edits to Python</button>
  <p>The preview changes Python only when you apply it. Undo preparation can reopen your previous program.</p>
  <button type="button" class="trace-link" id="map-undo" hidden>Review undo scope</button>
</div>`;

export function mountThreadMapper({root,practical,observation,starter,fixture,source,runState,canApply,apply,undoControl,reviewUndo,onPredictionContext,onApplied}) {
  const el=id=>root.querySelector('#'+id)??practical.querySelector('#'+id);
  const launch=el('map-launch'), pair=el('map-pair'), initial=el('map-initial');
  let current, programs, caseId, lastText, selection='element', index=0, lines;
  const choose=(kind,i)=>{selection=kind;index=i;render();};
  const threads=visualSelection(el('map-blocks'),i=>choose('thread',i));
  const array=visualSelection(el('map-array'),i=>choose('element',i));
  function setChoices(f) {
    const n=f.scalars.n,p=current??programs.get(starter());
    launch.replaceChildren(...(n===33?['2 × 32','3 × 16','1 × 32']:['1 × 32']).map(label=>new Option(label,label)));
    launch.value=p.blocks+' × '+p.width;pair.value=p.cancel?'cancel':'starter';initial.value=String(p.initial);
    if(!current)return;
    drawThreads(el('map-blocks'),p.blocks,p.width,i=>i<n);
    const grid=el('map-array');grid.replaceChildren();
    for(let i=0;i<n;i++){
      const button=document.createElement('button'),label=document.createElement('strong'),state=document.createElement('small');
      button.type='button';button.dataset.index=i;button.dataset.guard=i<p.blocks*p.width?'active':'skip';
      label.textContent=i;state.textContent=i<p.blocks*p.width?'covered':'uncovered';
      button.setAttribute('aria-label',`${i} ${state.textContent} · Output index`);
      button.append(label," ",state);grid.append(button);
    }
    const code=el('map-code');code.replaceChildren();
    lines=renderPythonLines(splitProgram(p.source).kernel.trimEnd()+'\n\n# Host launch\n'+p.launch,code);
  }
  function observe() {
    const {busy,failure,result:r}=runState();
    let message='';
    if(current&&!busy&&!failure&&!r?.error&&r?.source===source()&&r.caseId===caseId&&r.status==='Ran in GPGPU-Sim.'){
      const match=/^out = (\[[^\n]*\])$/.exec(r.output);let values;
      try{if(match)values=JSON.parse(match[1]);}catch{}
      if(Array.isArray(values)&&values.length===current.n&&values.every(Number.isFinite)){
        const last=current.n-1;
        message=describeCellObservation(locateThread(current,'element',last),values[last]);
      }else message='The printed output differs from the array format this model expects.';
    }
    observation.textContent=message;observation.hidden=!message;
  }
  function render() {
    const p=current,c=coverage(p),cell=locateThread(p,selection,index),b=cell.block,t=cell.local;
    threads.refresh(b===null?[]:[index]);array.refresh(cell.element===null?[]:[index]);
    const eq=b===null?'Element '+index+' has no launched owner. The largest launched index is '+(c.launched-1)+'.':
      `cuda.grid(1) = ${b} × ${p.width} + ${t} = ${index}. Block ${b}, local thread ${t}.`;
    el('map-equation').textContent=eq;
    el('map-guard').textContent=b===null?'No thread evaluates the guard for this element.':`${index} < ${p.n} is ${cell.guard?'true. The thread reads both inputs and writes their sum.':'false. The launched thread skips both reads and the store.'}`;
    el('map-counts').textContent=`${c.launched} launched · ${c.active} active · ${c.skipped} skip the store · ${c.covered} elements covered · ${c.uncovered} uncovered.`;
    const cells=el('map-cells').querySelectorAll('td');
    cells[0].textContent=cell.element===null?'No read':'a['+index+'] = '+cell.a+(cell.guard?' · read':' · unread');
    cells[1].textContent=cell.element===null?'No read':'b['+index+'] = '+cell.b+(cell.guard?' · read':' · unread');
    cells[2].textContent=cell.guard?'out['+index+'] ← '+cell.expected:b===null?'out['+index+'] stays '+p.initial:'No destination';
    const target=b===null?p.launch:cell.guard?'out[i] = a[i] + b[i]':'if i < n:';
    lines.forEach(line=>line.classList.toggle('current-line',line.textContent.trim()===target));
  }
  function proposal(){return [...programs.values()].find(v=>v.blocks+' × '+v.width===launch.value&&v.cancel===(pair.value==='cancel')&&v.initial===Number(initial.value));}
  function preview(){
    const next=proposal(),changed=next&&next.source!==lastText,changes=[];
    if(next&&next.launch!==current?.launch)changes.push(next.launch);
    if(next&&next.cancel!==current?.cancel)changes.push(current?(next.cancel?'Insert before b = cuda.to_device(b_host): ':'Remove: ')+next.adjust:next.cancel?'Use opposite last inputs.':'Use starter input values.');
    if(next&&next.initial!==current?.initial)changes.push(next.init);
    const shared=next&&splitProgram(lastText)?.kernel!==splitProgram(next.source)?.kernel;
    el('map-preview').textContent=changed?(changes.join('\n')+(shared?'\nThis replaces the open program and may change the shared kernel.':'\nThis replaces this case’s host code.')+(!canApply()?'\nWait for a confirmed save or review save and recovery options.':'')):'Controls match the open Python.';
    el('map-apply').disabled=!changed||!canApply();el('map-undo').hidden=undoControl.hidden;
  }
  for(const control of [launch,pair,initial])control.oninput=preview;
  el('map-apply').onclick=async()=>{
    const next=proposal();if(!next||lastText!==source()||!canApply())return;
    if(await apply(next.source,splitProgram(lastText)?.kernel===splitProgram(next.source)?.kernel)&&root.isConnected){
      onApplied();
      if([document.body,el('map-apply')].includes(document.activeElement))el('map-preview').focus({preventScroll:true});
    }
  };
  el('map-undo').onclick=reviewUndo;
  function update(){
    const text=source(),f=fixture(),changed=f.id!==caseId;
    if(changed){caseId=f.id;programs=vectorPrograms(starter(),f);}
    if(changed||text!==lastText){
      lastText=text;current=programs.get(text);
      el('map-body').hidden=!current;el('map-unavailable').hidden=Boolean(current);
      el('map-identity').textContent='Starter case · '+f.label+(current?' | Open Python · '+current.n+' elements · '+current.blocks+' × '+current.width+' · initial output '+current.initial:' | Custom Python');
      onPredictionContext(mapPrediction(current));
      setChoices(f);if(current){index=current.n-1;selection='element';render();}
    }
    preview();observe();
  }
  update();return {update};
}
