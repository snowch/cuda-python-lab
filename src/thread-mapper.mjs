import {debugComparison,coverage,describeCellObservation,locateThread,mapPrediction,vectorPrograms} from './thread-map-model.mjs';
import {renderPythonLines} from './editor.mjs';
import {splitProgram} from './host-program.mjs';
import {visualSelection,drawThreads} from './visual-selection.mjs';
import {inspectorIntroduction,inspectorPlacementDetails,inspectorFields,renderInspector,renderObservedLaunches} from './cuda-inspector.mjs';

import {observationState} from './launch-observation.mjs';

export const mapperMarkup=`<section class="value-trace thread-map" aria-labelledby="trace-title">
  <header><h2 id="trace-title" tabindex="-1">Give each addition a thread</h2>
  </header>
  <p id="map-identity"></p><p id="map-unavailable" hidden>The open Python is outside this map. You can still edit, predict and run it, or prepare a supported comparison below.</p>
  <div id="map-body" class="worked-example">
    ${inspectorIntroduction}
    <pre class="worked-source map-code" tabindex="0" aria-label="Kernel and launch of the open Python"><code id="map-code"></code></pre>
    <div class="worked-body">
      <div class="foundation-explanation" aria-live="polite">
        <div class="explanation-row"><strong>What</strong><p id="map-equation"></p></div>
        <div class="explanation-row"><strong>Why</strong><p id="map-guard"></p></div>
      </div>
      <p class="foundation-hint">The highlighted source line explains the thread or array position selected above. Arrow keys move between tiles.</p>
      ${inspectorPlacementDetails}
      <details class="foundation-extra"><summary>Further detail · thread coordinates and debugging</summary>
      <details class="inspector-supplement"><summary>Inspect selected values, thread coordinates and launch statistics</summary>
        <table id="map-cells"><caption>Selected element · source-level model</caption>
          <thead><tr><th scope="col">Input a</th><th scope="col">Input b</th><th scope="col">Output</th></tr></thead>
          <tbody><tr><td></td><td></td><td></td></tr></tbody></table>

      ${inspectorFields}</details>
    <details class="debug-vocabulary inspector-supplement"><summary>Optional · how a debugger helps</summary>
      <h3 id="debug-vocabulary-title">How a debugger helps</h3>
      <dl class="inspector-definitions">
        <div><dt>Breakpoint</dt><dd>Pauses a program in a real debugger at a chosen location.</dd></div>
        <div><dt>Stepping</dt><dd>Advances from a pause to another source line or instruction.</dd></div>
        <div><dt>Thread focus</dt><dd>Chooses which GPU thread to inspect, for example Block 1, Thread 0.</dd></div>
        <div><dt>Local variable and watch</dt><dd>A local variable such as <code>i</code> has a value for that thread. A watch displays a chosen variable or expression, such as <code>i &lt; n</code>.</dd></div>
      </dl>
      <p>Here, select a tile to examine a worked source line and calculated values. This is not a paused program or live stepping.</p>
    </details>
      </details>
    </div>
  </div>
</section>`;

export const mapperPractical=`<div id="map-inputs">
  <p class="foundation-question">Does every element have a thread?</p>
  <p>Predict and run the correct launch. Then prepare the missing write, compare the output, and restore the correct launch.</p>
  <div id="map-guided-launch" class="experiment-actions" role="group" aria-label="Prepare an experiment">
    <button type="button" class="button" data-prepare-launch="2 × 2"><strong>Prepare correct launch</strong><small>2 blocks × 2 threads · cover all three positions</small></button>
    <button type="button" class="button" data-prepare-launch="1 × 2"><strong>Prepare missing write</strong><small>1 block × 2 threads · which position is missing?</small></button>
  </div>
  <p class="editor-note">Preparation changes Python, not the result. Predict, then run.</p>
  <p id="map-guided-scope" class="editor-note" role="status" hidden></p>
  <details class="inspector-supplement" id="map-more-config"><summary>Optional · compare other launch settings</summary>
    <p>Compare 2 × 2 and 1 × 4: the same number of threads in different block groups. Open Launches observed by the functional runner after a run to compare dimensions.</p>
  <div id="map-small-launch" class="inspector-launch-options" role="group" aria-label="Choose a launch to prepare"></div>
  <div class="map-selectors">
    <details id="map-diagnostic"><summary>Optional · can zero hide a missing write?</summary><p id="map-diagnostic-note">Zero can be a correct sum or an unchanged initial value. Choose 1 × 2 and make the last input pair sum to zero. Apply those edits. Run with output starting at zero, then use −1 as a marker (sentinel). Compare with a launch that covers all three positions.</p><label>Last input pair<select id="map-pair"><option value="starter">Starter values</option><option value="cancel">Opposite values (sum zero)</option></select></label>
    <label>Initial output per element<select id="map-initial"><option value="0">0</option><option value="-1">−1 (sentinel)</option></select></label></details></div>
  <p id="map-preview" tabindex="-1"></p><button class="button" type="button" id="map-apply">Apply edits to Python</button>
  <p>Choosing a launch previews the proposed edit; Python is unchanged until you select Apply edits to Python. Undo preparation can reopen your previous program.</p>
  <details class="inspector-supplement"><summary>Try a new faulty launch</summary>
  <p>With the starter inputs and zero initialization, edit <code>kernel[2, 2]</code> in <code>main()</code> to <code>kernel[1, 1]</code> below. Predict which elements will have no owner and what the output will be. Run, locate the first difference, inspect the corresponding tile, then change back to <code>kernel[2, 2]</code> and rerun. Use the Console comparison to check your prediction and repair. Your prediction is optional and saved.</p></details>
  </details>
  <button type="button" class="trace-link" id="map-undo" hidden>Undo preparation</button>
</div>`;

export const debugConsole = `<section id="debug-comparison" class="debug-comparison" aria-labelledby="debug-comparison-title">
  <h3 id="debug-comparison-title">Compare with the expected sums</h3>
  <p>The CPU reference adds each input pair independently of the GPU launch.</p>
  <p id="debug-status" role="status"></p>
  <dl id="debug-values" class="inspector-values" hidden>
    <div><dt>Expected sums (CPU-style calculation)</dt><dd id="debug-expected"></dd></div>
    <div><dt>Actual printed array (GPGPU-Sim)</dt><dd id="debug-actual"></dd></div>
  </dl>
  <p id="debug-coverage" hidden></p>
</section>`;

export function mountThreadMapper({root,practical,observation,debugPanel,launchPanel,starter,fixture,source,runState,canApply,apply,undoControl,reviewUndo,onPredictionContext,onApplied}) {
  const el=id=>root.querySelector('#'+id)??practical.querySelector('#'+id);
  const pair=el('map-pair'), initial=el('map-initial');
  let current, programs, caseId, lastText, chosenLaunch, selection='element', index=0, lines;
  const choose=(kind,i)=>{selection=kind;index=i;render();observe();};
  const threads=visualSelection(el('map-blocks'),i=>choose('thread',i));
  const array=visualSelection(el('map-array'),i=>choose('element',i));
  function setChoices(f,changed) {
    const n=f.scalars.n,p=current??programs.get(starter());
    const choices=['2 × 2','1 × 4','1 × 2'];
    if(changed)el('map-diagnostic').open=false;
    el('map-small-launch').replaceChildren(...choices.map(label=>{const b=document.createElement('button');b.type='button';b.className='button';b.textContent=label;b.dataset.launch=label;b.onclick=()=>{chosenLaunch=label;preview();};return b;}));
    chosenLaunch=p.blocks+' × '+p.width;pair.value=p.cancel?'cancel':'starter';initial.value=String(p.initial);
    if(!current)return;
    drawThreads(el('map-blocks'),p.blocks,p.width,i=>i<n);
    for(const tile of el('map-blocks').querySelectorAll('button[data-index]')){
      const global=Number(tile.dataset.index);
      tile.querySelector('strong').textContent='Thread '+global;
      tile.querySelector('small').textContent='local '+global%p.width+(global>=n?' · skip':'');
    }
    const grid=el('map-array');grid.replaceChildren();
    for(let i=0;i<n;i++){
      const button=document.createElement('button'),label=document.createElement('span'),owner=document.createElement('strong');
      const covered=i<p.blocks*p.width;
      button.type='button';button.dataset.index=i;button.dataset.guard=covered?'active':'skip';
      label.className='addition-index';label.textContent='Index '+i;
      owner.className='addition-owner';owner.textContent=covered?'Thread '+i:'No thread';
      button.setAttribute('aria-label',`Index ${i}, ${covered?'thread '+i:'no launched owner'}, a ${p.a[i]}, b ${p.b[i]}, initial out ${p.initial}`);
      const values=document.createElement('span');values.className='addition-values';
      for(const [name,value] of [['a',p.a[i]],['b',p.b[i]],['out',p.initial]]){
        const row=document.createElement('span'),key=document.createElement('code'),number=document.createElement('code');
        row.className='addition-value';row.dataset.array=name;key.textContent=name;number.textContent=String(value);
        row.append(key,number);values.append(row);
      }
      button.append(label,owner,values);grid.append(button);
    }
    const code=el('map-code');code.replaceChildren();
    lines=renderPythonLines(splitProgram(p.source).kernel.trimEnd()+'\n\n# Host launch\n'+p.launch,code);
  }
  function observe() {
    const state=runState(), {busy,failure,result:r}=state;
    if(launchPanel)renderObservedLaunches(launchPanel,observationState(state,source(),caseId),current);
    const comparison=debugComparison(current,state,source(),caseId);
    const get=id=>debugPanel.querySelector('#'+id);
    const compared=comparison.state==='compared';
    const messages={pending:'Run in progress. Wait for the new result.',failed:'The run failed; there is no new array to compare. Inspect the Console error.',cancelled:'Run stopped. No new comparison.',empty:'Run the open program to compare the output.',stale:'Previous output belongs to different Python or a different case. Rerun to compare.',custom:'This Python is outside the recognized vector program. Calculate your own expected array and inspect its output.',unavailable:'A current printed array is unavailable for this comparison. Run the recognized program again.'};
    get('debug-values').hidden=!compared;
    get('debug-expected').textContent=compared?JSON.stringify(comparison.expected):'';
    get('debug-actual').textContent=compared?JSON.stringify(comparison.actual):'';
    get('debug-status').textContent=compared?(comparison.first<0?'All printed values match the independent reference.':`First disagreement: out[${comparison.first}] = ${comparison.actual[comparison.first]}, expected ${comparison.expected[comparison.first]}. Select that output tile above to inspect its owner.`):messages[comparison.state];
    get('debug-coverage').hidden=!compared;
    get('debug-coverage').textContent=!compared?'':comparison.uncovered.length?`Source-level coverage: no launched owner for ${comparison.uncovered.map(i=>'out['+i+']').join(', ')}. A matching value alone does not establish that a write occurred.`:'Source-level coverage: all three positions have a launched owner. This is not a recorded instruction trace.';
    let message='';
    if(current&&!busy&&!failure&&!state.cancelled&&!r?.error&&r?.source===source()&&r.caseId===caseId&&r.status==='Ran in GPGPU-Sim.'){
      const match=/^out = (\[[^\n]*\])$/.exec(r.output);let values;
      try{if(match)values=JSON.parse(match[1]);}catch{}
      if(Array.isArray(values)&&values.length===current.n&&values.every(Number.isFinite)){
        const last=current.n-1;
        message=describeCellObservation(locateThread(current,'element',last),values[last]);
        if(index!==last&&index<current.n)message+=' '+describeCellObservation(locateThread(current,'element',index),values[index]);
        if(index>=current.n)message+=' The selected thread has no output position; stdout is the array, not a captured thread trace.';
      }else message='The printed output differs from the array format this model expects.';
    }
    observation.textContent=message;observation.hidden=!message;
  }
  function render() {
    const p=current,c=coverage(p),cell=locateThread(p,selection,index),b=cell.block,t=cell.local;
    renderInspector(root,p,cell);
    threads.refresh(b===null?[]:[index]);array.refresh(cell.element===null?[]:[index]);
    el('map-selected-owner').textContent=cell.element===null?'Thread '+index+' · no array position':b===null?'Index '+index+' · no launched thread':'Thread '+index+' · index '+index;
    el('map-selected-work').textContent=cell.element===null?'No fourth array element: the thread skips both reads and the write.':
      b===null?`No thread writes out[${index}], so it stays ${p.initial}.`:
      `${cell.a} + ${cell.b} = ${cell.expected} → out[${index}]`;
    el('map-inspection').dataset.state=cell.guard?'write':b===null?'missing':'skip';
    el('map-architecture-focus').textContent=cell.element===null?`Thread ${index} has no array position and skips the write.`:
      b===null?`Index ${index} has no launched thread.`:`Thread ${index} (block ${b}, local ${t}) → array index ${index}.`;
    const eq=b===null?'Element '+index+' has no launched owner. The largest launched index is '+(c.launched-1)+'.':
      `cuda.grid(1) = ${b} × ${p.width} + ${t} = ${index}. Block ${b}, local thread ${t}.`;
    el('map-equation').textContent=eq;
    el('map-guard').textContent=b===null?'No thread evaluates the guard for this element.':`${index} < ${p.n} is ${cell.guard?'true. The thread reads both inputs and writes their sum.':'false. The launched thread skips both reads and the store.'}`;
    el('map-counts').textContent=`${c.launched} launched · ${c.active} in bounds · ${c.skipped} skip the store · ${c.covered} elements covered · ${c.uncovered} uncovered.`;
    const cells=el('map-cells').querySelectorAll('td');
    cells[0].textContent=cell.element===null?'No read':'a['+index+'] = '+cell.a+(cell.guard?' · read':' · unread');
    cells[1].textContent=cell.element===null?'No read':'b['+index+'] = '+cell.b+(cell.guard?' · read':' · unread');
    cells[2].textContent=cell.guard?'out['+index+'] ← '+cell.expected:b===null?'out['+index+'] stays '+p.initial:'No destination';
    const target=b===null?p.launch:cell.guard?'out[i] = a[i] + b[i]':'if i < n:';
    lines.forEach(line=>line.classList.toggle('current-line',line.textContent.trim()===target));
  }
  function proposal(){return [...programs.values()].find(v=>v.blocks+' × '+v.width===chosenLaunch&&v.cancel===(pair.value==='cancel')&&v.initial===Number(initial.value));}
  function preview(){
    for(const button of el('map-small-launch').children)button.setAttribute('aria-pressed',String(button.dataset.launch===chosenLaunch));
    const next=proposal(),changed=next&&next.source!==lastText,changes=[];
    if(next&&next.launch!==current?.launch)changes.push(next.launch);
    if(next&&next.cancel!==current?.cancel)changes.push(current?(next.cancel?'Insert before b = cuda.to_device(b_host): ':'Remove: ')+next.adjust:next.cancel?'Use opposite last inputs.':'Use starter input values.');
    if(next&&next.initial!==current?.initial)changes.push(next.init);
    const shared=next&&splitProgram(lastText)?.kernel!==splitProgram(next.source)?.kernel;
    el('map-preview').textContent=changed?(changes.join('\n')+(shared?'\nThis replaces the open program, including any kernel edits.':'\nThis replaces the host code; the kernel is unchanged.')+(!canApply()?'\nWait for a confirmed save or review save and recovery options.':'')):'Controls match the open Python.';
    el('map-apply').disabled=!changed||!canApply();el('map-undo').hidden=undoControl.hidden;
    el('map-guided-scope').hidden=Boolean(current);
    el('map-guided-scope').textContent=current?'':'Preparing a supplied launch replaces the custom Python. Undo preparation restores the previous program.';
    for(const button of el('map-guided-launch').querySelectorAll('button')){
      const active=current&&current.blocks+' × '+current.width===button.dataset.prepareLaunch&&!current.cancel&&current.initial===0;
      button.setAttribute('aria-pressed',String(Boolean(active)));button.disabled=!canApply()&&!active;
    }
  }
  for(const control of [pair,initial])control.oninput=preview;
  el('map-apply').onclick=async()=>{
    const next=proposal();if(!next||lastText!==source()||!canApply())return;
    if(await apply(next.source,splitProgram(lastText)?.kernel===splitProgram(next.source)?.kernel)&&root.isConnected){
      onApplied();
      if([document.body,el('map-apply')].includes(document.activeElement))el('map-preview').focus({preventScroll:true});
    }
  };
  for(const button of el('map-guided-launch').querySelectorAll('button'))button.onclick=async()=>{
    const next=[...programs.values()].find(v=>v.blocks+' × '+v.width===button.dataset.prepareLaunch&&!v.cancel&&v.initial===0);
    if(!next||next.source===lastText||lastText!==source()||!canApply())return;
    if(await apply(next.source,splitProgram(lastText)?.kernel===splitProgram(next.source)?.kernel)&&root.isConnected){
      onApplied();button.focus({preventScroll:true});
    }
  };
  el('map-undo').onclick=reviewUndo;
  function update(){
    const text=source(),f=fixture(),changed=f.id!==caseId;
    if(changed){caseId=f.id;programs=vectorPrograms(starter(),f);}
    if(changed||text!==lastText){
      lastText=text;current=programs.get(text);
      el('map-body').hidden=!current;el('map-unavailable').hidden=Boolean(current);
      el('map-identity').textContent=current?'Three-element program · source-level model':'Three-element program · Custom Python';
      onPredictionContext(mapPrediction(current));
      setChoices(f,changed);if(current){
        const limit=selection==='thread'?current.blocks*current.width:current.n;
        if(changed||index>=limit){index=0;selection='element';}
        render();
      }
    }
    preview();observe();
  }
  update();return {update};
}
