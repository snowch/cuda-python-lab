import {debugComparison,coverage,describeCellObservation,locateThread,mapPrediction,vectorPrograms} from './thread-map-model.mjs';
import {renderPythonLines} from './editor.mjs';
import {splitProgram} from './host-program.mjs';
import {visualSelection,drawThreads} from './visual-selection.mjs';
import {inspectorIntroduction,inspectorFields,renderInspector,renderObservedLaunches} from './cuda-inspector.mjs';

import {observationState} from './launch-observation.mjs';

export const mapperMarkup=`<section class="value-trace thread-map" aria-labelledby="trace-title">
  <header><h2 id="trace-title" tabindex="-1">Give each addition a thread</h2>
  </header>
  <p id="map-identity"></p><p id="map-unavailable" hidden>The open Python is outside this map. You can still edit, predict and run it, or prepare a supported comparison below.</p>
  <div id="map-body" class="worked-example">
    ${inspectorIntroduction}
    <section class="debug-vocabulary" aria-labelledby="debug-vocabulary-title">
      <h3 id="debug-vocabulary-title">How a debugger helps</h3>
      <dl class="inspector-definitions">
        <div><dt>Breakpoint</dt><dd>Pauses a program in a real debugger at a chosen location.</dd></div>
        <div><dt>Stepping</dt><dd>Advances from a pause to another source line or instruction.</dd></div>
        <div><dt>Thread focus</dt><dd>Chooses which GPU thread to inspect, for example Block 1, Thread 0.</dd></div>
        <div><dt>Local variable and watch</dt><dd>A local variable such as <code>i</code> has a value for that thread. A watch displays a chosen variable or expression, such as <code>i &lt; n</code>.</dd></div>
      </dl>
      <p>Here, select a tile to examine a worked source line and calculated values. This is not a paused program or live stepping.</p>
    </section>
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
      ${inspectorFields}
    </div>
  </div>
</section>`;

export const mapperPractical=`<div id="map-inputs">
  <h3>Debug · diagnose a missing write</h3>
  <p>A bug is a difference between what you intend and what the program does. Use the same method each time: reproduce the problem, state the expected result, find the first difference, inspect the cause, change one thing, then rerun against an independent reference.</p>
  <ol id="map-small-tasks">
    <li><strong>Establish a reference.</strong> Predict the three sums, then Run the three-element starter. In the Console, check the CPU-style addition reference against the printed array. If you have edited Python, prepare 2 × 2 with starter inputs and zero initialization first.</li>
    <li>Choose <strong>1 × 4</strong>, select <strong>Apply edits to Python</strong>, predict the output, then select <strong>Run</strong>. The same four global indices are grouped differently. Does the printed array change? Select thread i = 3 above and inspect its false bounds guard.</li>
    <li>Choose <strong>1 × 2</strong>, select <strong>Apply edits to Python</strong>, predict the output, then select <strong>Run</strong>. Which output still has its initial value because it has no launched owner? Find the first difference in the Console, then select that output tile above. Check the highlighted launch, logical owner, guard and values. Unlike thread i = 3, the missing thread never evaluates a guard.</li>
    <li>After each run, open <strong>Launches observed by the functional runner</strong> in the Console. Compare its grid and block dimensions with the source prediction. Which two launches have the same number of logical threads but different groups?</li>
    <li><strong>Fix and verify.</strong> Change only the launch back to 2 × 2, apply and Run. Check that all three printed sums match the independent reference and every output has an owner.</li>
  </ol>
  <div id="map-small-launch" class="inspector-launch-options" role="group" aria-label="Choose a launch to prepare"></div>
  <div class="map-selectors">
    <details id="map-diagnostic"><summary>Optional · can zero hide a missing write?</summary><p id="map-diagnostic-note">Zero can be a correct sum or an unchanged initial value. After trying the insufficient launch, make the last input pair sum to zero. Run with output starting at zero, then use −1 as a marker (sentinel). Compare with a launch that covers all three positions.</p><label>Last input pair<select id="map-pair"><option value="starter">Starter values</option><option value="cancel">Opposite values (sum zero)</option></select></label>
    <label>Initial output per element<select id="map-initial"><option value="0">0</option><option value="-1">−1 (sentinel)</option></select></label></details></div>
  <p id="map-preview" tabindex="-1"></p><button class="button" type="button" id="map-apply">Apply edits to Python</button>
  <p>Choosing a launch previews the proposed edit; Python is unchanged until you select Apply edits to Python. Undo preparation can reopen your previous program.</p>
  <button type="button" class="trace-link" id="map-undo" hidden>Review undo scope</button>
  <h4>Try a new faulty launch</h4>
  <p>With the starter inputs and zero initialization, edit <code>kernel[2, 2]</code> in <code>main()</code> to <code>kernel[1, 1]</code> below. Predict which elements will have no owner and what the output will be. Run, locate the first difference, inspect the corresponding tile, then change back to <code>kernel[2, 2]</code> and rerun. Use the Console comparison to check your prediction and repair. Your prediction is optional and saved.</p>
</div>`;

export const debugConsole = `<section id="debug-comparison" class="debug-comparison" aria-labelledby="debug-comparison-title">
  <h3 id="debug-comparison-title">Check the result against an independent reference</h3>
  <p>For the recognized vector program, the reference adds each input pair on the CPU without using the launch. Compare it with the array printed by the current GPGPU-Sim run.</p>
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
  }
  for(const control of [pair,initial])control.oninput=preview;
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
      el('map-identity').textContent=current?'Three-element program · source-level model':'Three-element program · Custom Python';
      onPredictionContext(mapPrediction(current));
      setChoices(f,changed);if(current){index=0;selection='element';render();}
    }
    preview();observe();
  }
  update();return {update};
}
