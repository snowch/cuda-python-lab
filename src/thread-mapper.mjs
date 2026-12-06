import {debugComparison,coverage,describeCellObservation,locateThread,mapPrediction,vectorPrograms} from './thread-map-model.mjs';
import {renderPythonLines} from './editor.mjs';
import {splitProgram} from './host-program.mjs';
import {visualSelection,drawThreads} from './visual-selection.mjs';
import {inspectorIntroduction,inspectorPlacementDetails,inspectorFields,renderInspector,renderObservedLaunches} from './cuda-inspector.mjs';

import {observationState} from './launch-observation.mjs';

export const mapperMarkup=(diagnostics=false)=>`<section class="value-trace thread-map" aria-labelledby="trace-title">
  <header><h2 id="trace-title" tabindex="-1">Three additions with four threads</h2>
  </header>
  ${diagnostics?`<p id="map-unavailable" hidden>The map covers the supplied code and launch examples. You can still edit, predict and run your own program.</p>`:""}
  <div id="map-body" class="worked-example">
    ${inspectorIntroduction(diagnostics)}
    <pre class="worked-source map-code" tabindex="0" aria-label="Kernel and launch of the ${diagnostics?"open Python":"fixed example"}"><code id="map-code"></code></pre>
    <div class="worked-body">
      ${inspectorPlacementDetails(diagnostics)}
      ${diagnostics ? `<details class="foundation-extra"><summary>Further detail · thread coordinates and debugging</summary>
      <div class="inspector-supplement">
        <table id="map-cells"><caption>Selected element · source-level model</caption>
          <thead><tr><th scope="col">Input a</th><th scope="col">Input b</th><th scope="col">Output</th></tr></thead>
          <tbody><tr><td></td><td></td><td></td></tr></tbody></table>

      ${inspectorFields}</div>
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
      </details>` : ""}
    </div>
  </div>
</section>`;

export const mapperPractical=(diagnostics=false)=>`<div id="map-inputs">
  ${diagnostics ? `<p>Predict and run 2 × 2. Then choose 1 × 2, predict, and run again. Which value changes in <code>out</code>? Restore 2 × 2 and run to check your repair.</p>
  <div id="map-guided-launch" class="experiment-actions launch-choices" role="group" aria-label="Choose launch">
    <button type="button" class="button" data-prepare-launch="2 × 2"><strong>2 × 2</strong><small>2 blocks · 2 threads each</small></button>
    <button type="button" class="button" data-prepare-launch="1 × 2"><strong>1 × 2</strong><small>1 block · 2 threads</small></button>
    <button type="button" class="button" data-prepare-launch="1 × 4"><strong>1 × 4</strong><small>1 block · 4 threads</small></button>
  </div>
  <p class="editor-note">Choosing a launch updates Python and the map, not the Console. Applied input values stay unchanged.</p>` : `<ol class="map-exercises">
    <li><strong>Run the starter.</strong> Use <code>kernel[2, 2]</code> in <code>main()</code>. Predict and run.</li>
    <li><strong>Launch too few threads.</strong> Change only <code>kernel[2, 2]</code> to <code>kernel[1, 2]</code>. Predict and run. Which element remains unwritten, and why?</li>
    <li><strong>Restore coverage.</strong> Change <code>kernel[1, 2]</code> back to <code>kernel[2, 2]</code> and run again to check your repair.</li>
  </ol>`}
  <p id="map-guided-scope" class="editor-note" role="status" hidden></p>
  ${diagnostics ? `<details class="inspector-supplement" id="map-more-config"><summary>Investigate unexpected results</summary>
    <p><strong>Does grouping change the sums?</strong> Keep starter inputs. Compare 2 × 2 and 1 × 4 using the launch buttons. Predict and run each; compare <code>out</code> and the observed grid/block dimensions in the Console.</p>
    <details id="map-diagnostic"><summary>Can zero hide a missing write?</summary>
      <p id="map-diagnostic-note">Choose 1 × 2 above. Select Opposite values (sum zero) and initial 0, then Apply edits to Python, predict and Run. Select −1 (sentinel), apply and rerun. Choose 2 × 2 and rerun without changing the inputs. Compare <code>out[2]</code> after each run.</p>
      <div class="map-selectors"><label>Last input pair<select id="map-pair"><option value="starter">Starter values</option><option value="cancel">Opposite values (sum zero)</option></select></label>
      <label>Initial output per element<select id="map-initial"><option value="0">0</option><option value="-1">−1 (sentinel)</option></select></label></div>
      <p id="map-preview" tabindex="-1"></p><button class="button" type="button" id="map-apply">Apply edits to Python</button>
      <p>To return to starter inputs, select Starter values and 0, then Apply edits to Python.</p>
    </details>
    <details class="inspector-supplement"><summary>Try a different faulty launch</summary>
      <p>First use Editor tools → Restore starter if needed. In the editable <code>main()</code>, change <code>kernel[2, 2]</code> to <code>kernel[1, 1]</code>. Predict which elements will be unwritten. Run and inspect the Console. Repair by changing back to <code>kernel[2, 2]</code> and rerun.</p>
    </details>
  </details>` : ""}
</div>`;

export const debugConsole = (diagnostics=false) => diagnostics ? `<section id="debug-comparison" class="debug-comparison" aria-labelledby="debug-comparison-title">
  <h3 id="debug-comparison-title">Compare with the expected sums</h3>
  <p id="debug-status" role="status"></p>
  <dl id="debug-values" class="inspector-values" hidden>
    <div><dt>Expected sums · calculated from inputs</dt><dd id="debug-expected"></dd></div>
  </dl>
  <p id="debug-coverage" hidden></p>
  <details id="map-result-detail" hidden><summary>Inspect selected result</summary><p id="map-observed" role="status" hidden></p></details>
</section>` : `<p id="debug-status" role="status" hidden></p>`;

export function mountThreadMapper({root,practical,observation,debugPanel,launchPanel,starter,fixture,source,runState,canApply,apply,undoControl,reviewUndo,onPredictionContext,onApplied}) {
  const el=id=>root.querySelector('#'+id)??practical.querySelector('#'+id);
  const pair=el('map-pair'), initial=el('map-initial'), launchButtons=el('map-guided-launch')?.querySelectorAll('button') ?? [];
  let current, programs, caseId, lastText, chosenLaunch, selection='element', index=0, lines;
  const choose=(kind,i)=>{selection=kind;index=i;render();observe();};
  const interactive=Boolean(pair);
  const threads=interactive?visualSelection(el('map-blocks'),i=>choose('thread',i)):null;
  const array=interactive?visualSelection(el('map-array'),i=>choose('element',i)):null;
  function fixedExample(p){
    const grid=el('map-blocks');
    grid.innerHTML=Array.from({length:p.blocks},(_,block)=>`<section class="logical-block"><h4>Block ${block}</h4><div class="logical-tiles">${Array.from({length:p.width},(_,local)=>{
      const i=block*p.width+local;
      return `<div class="fixed-thread" data-index="${i}" data-guard="${i<p.n?"active":"skip"}"><strong>Thread ${i}</strong><small>local ${local}${i>=p.n?" · skip":""}</small></div>`;
    }).join('')}</div></section>`).join('');
    renderInspector(root,p,null);
    el('map-counts').textContent='4 launched · 3 write · 1 skips.';
    renderPythonLines(splitProgram(p.source).kernel.trimEnd()+'\n\n# Host launch\n'+p.launch,el('map-code'));
  }
  if(!interactive&&!root.classList.contains('relationship-example'))fixedExample(vectorPrograms(starter(),fixture()).get(starter()));
  function setChoices(f,changed) {
    const n=f.scalars.n,p=current??programs.get(starter());
    if(changed&&el('map-diagnostic'))el('map-diagnostic').open=false;
    chosenLaunch=p.blocks+' × '+p.width;if(pair){pair.value=p.cancel?'cancel':'starter';initial.value=String(p.initial);}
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
    if(!debugPanel){
      const status=el('debug-status') ?? root.closest('article').querySelector('#debug-status');
      let message='';
      if(comparison.state==='compared'){
        const {first,expected,actual,uncovered}=comparison;
        if(uncovered.length){
          const names=uncovered.map(i=>'out['+i+']').join(', ');
          message=first<0?`No launched thread covers ${names}, although the printed sums match.`:
            `No launched thread covers ${names}. At out[${first}], the printed value is ${actual[first]}; the input sum is ${expected[first]}.`;
          if(first<0)message+=' A matching value does not establish a write.';
        }else message=first<0?'All three printed values match the input sums.':`out[${first}] is ${actual[first]}; the expected sum is ${expected[first]}.`;
      }
      status.textContent=message;status.hidden=!message;
      return;
    }
    const get=id=>debugPanel.querySelector('#'+id);
    const compared=comparison.state==='compared';
    const messages={pending:'Run in progress. Wait for the new result.',failed:'The run failed; there is no new array to compare. Inspect the Console error.',cancelled:'Run stopped. No new comparison.',empty:'Run the open program to compare the output.',stale:'Previous output belongs to different Python or a different case. Rerun to compare.',custom:'This Python is outside the recognized vector program. Calculate your own expected array and inspect its output.',unavailable:'A current printed array is unavailable for this comparison. Run the recognized program again.'};
    get('debug-values').hidden=!compared;
    get('debug-expected').textContent=compared?JSON.stringify(comparison.expected):'';
    get('debug-status').textContent=compared?(comparison.first<0?'All printed values match the expected sums.':`First disagreement: out[${comparison.first}] = ${comparison.actual[comparison.first]}, expected ${comparison.expected[comparison.first]}. `):messages[comparison.state];
    get('debug-coverage').hidden=!compared||!comparison.uncovered.length;
    get('debug-coverage').textContent=!compared?'':comparison.uncovered.length?`No thread was launched for ${comparison.uncovered.map(i=>'out['+i+']').join(', ')}. A matching value alone does not establish that a write occurred.`:'Source-level coverage: all three positions have a launched owner. This is not a recorded instruction trace.';
    let message='';
    if(current&&!busy&&!failure&&!state.cancelled&&!r?.error&&r?.source===source()&&r.caseId===caseId&&r.status==='Ran in GPGPU-Sim.'){
      const match=/^out = (\[[^\n]*\])$/.exec(r.output);let values;
      try{if(match)values=JSON.parse(match[1]);}catch{}
      if(Array.isArray(values)&&values.length===current.n&&values.every(Number.isFinite)){
        message=index<current.n?describeCellObservation(locateThread(current,'element',index),values[index]):'The selected thread has no output position; the printed array is not a thread trace.';
      }else message='The printed output differs from the array format this model expects.';
    }
    observation.textContent=message;observation.hidden=!message;get('map-result-detail').hidden=!message;
  }
  function render() {
    const p=current,c=coverage(p),cell=locateThread(p,selection,index),b=cell.block,t=cell.local;
    renderInspector(root,p,cell);
    threads.refresh(b===null?[]:[index]);array.refresh(cell.element===null?[]:[index]);
    el('map-selected-work').textContent=cell.element===null?'No fourth array element: the thread skips both reads and the write.':
      b===null?`No thread writes out[${index}], so it stays ${p.initial}.`:
      `${cell.a} + ${cell.b} = ${cell.expected} → out[${index}]`;
    el('map-inspection').dataset.state=cell.guard?'write':b===null?'missing':'skip';
    el('map-architecture-focus').textContent=cell.element===null?`Thread ${index} has no array position and skips the write.`:
      b===null?`Index ${index} has no launched thread.`:`Thread ${index} (block ${b}, local ${t}) → array index ${index}.`;
    const eq=b===null?'Element '+index+' has no launched owner. The largest launched index is '+(c.launched-1)+'.':
      `i = ${b} × ${p.width} + ${t} = ${index}`;
    el('map-equation').textContent=eq;
    el('map-guard').textContent=b===null?'No thread evaluates the guard for this element.':`${index} < ${p.n} is ${cell.guard?'true. The thread reads both inputs and writes their sum.':'false. The launched thread skips both reads and the store.'}`;
    el('map-counts').textContent=`${c.launched} launched · ${c.active} write${c.skipped?" · "+c.skipped+" skip":""}${c.uncovered?" · "+c.uncovered+" unwritten":""}.`;
    const cells=el('map-cells')?.querySelectorAll('td');
    if(cells){cells[0].textContent=cell.element===null?'No read':'a['+index+'] = '+cell.a+(cell.guard?' · read':' · unread');
    cells[1].textContent=cell.element===null?'No read':'b['+index+'] = '+cell.b+(cell.guard?' · read':' · unread');
    cells[2].textContent=cell.guard?'out['+index+'] ← '+cell.expected:b===null?'out['+index+'] stays '+p.initial:'No destination';}
    const target=b===null?p.launch:cell.guard?'out[i] = a[i] + b[i]':'if i < n:';
    lines.forEach(line=>line.classList.toggle('current-line',line.textContent.trim()===target));
  }
  function proposal(){return [...programs.values()].find(v=>v.blocks+' × '+v.width===chosenLaunch&&v.cancel===(pair.value==='cancel')&&v.initial===Number(initial.value));}
  function preview(){
    if(pair){
    const next=proposal(),changed=next&&next.source!==lastText,changes=[];
    if(next&&next.launch!==current?.launch)changes.push(next.launch);
    if(next&&next.cancel!==current?.cancel)changes.push(current?(next.cancel?'Insert before b = cuda.to_device(b_host): ':'Remove: ')+next.adjust:next.cancel?'Use opposite last inputs.':'Use starter input values.');
    if(next&&next.initial!==current?.initial)changes.push(next.init);
    const shared=next&&splitProgram(lastText)?.kernel!==splitProgram(next.source)?.kernel;
    el('map-preview').textContent=changed?(changes.join('\n')+(shared?'\nThis replaces the open program, including any kernel edits.':'\nThis replaces the host code; the kernel is unchanged.')+(!canApply()?'\nWait for a confirmed save or review save and recovery options.':'')):'Controls match the open Python.';
    el('map-apply').disabled=!changed||!canApply();}
    const modifiedInputs=current&&(current.cancel||current.initial!==0);
    el('map-guided-scope').hidden=Boolean(current&&!modifiedInputs);
    el('map-guided-scope').textContent=!current?(pair?'Choosing a supplied launch replaces the custom program. Review undo preparation to recover it.':'Your edited program is open. To follow the starter exercise, use Editor tools → Restore starter.'):modifiedInputs?'Your saved input edits are active. Use Editor tools → Restore starter to return to the original inputs.':'';
    for(const button of launchButtons){
      const active=current&&current.blocks+' × '+current.width===button.dataset.prepareLaunch;
      button.setAttribute('aria-pressed',String(Boolean(active)));button.disabled=!canApply()&&!active;
    }
  }
  if(pair){for(const control of [pair,initial])control.oninput=preview;
  el('map-apply').onclick=async()=>{
    const next=proposal();if(!next||lastText!==source()||!canApply())return;
    if(await apply(next.source,splitProgram(lastText)?.kernel===splitProgram(next.source)?.kernel)&&root.isConnected){
      onApplied();
      if([document.body,el('map-apply')].includes(document.activeElement))el('map-preview').focus({preventScroll:true});
    }
  };}
  for(const button of launchButtons)button.onclick=async()=>{
    const next=[...programs.values()].find(v=>v.blocks+' × '+v.width===button.dataset.prepareLaunch&&v.cancel===(current?.cancel??false)&&v.initial===(current?.initial??0));
    if(!next||next.source===lastText||lastText!==source()||!canApply())return;
    const anchor=button.getBoundingClientRect().top;
    if(await apply(next.source,splitProgram(lastText)?.kernel===splitProgram(next.source)?.kernel)&&root.isConnected){
      onApplied();button.focus({preventScroll:true});
      window.scrollBy(0,button.getBoundingClientRect().top-anchor);
    }
  };
  function update(){
    const text=source(),f=fixture(),changed=f.id!==caseId;
    if(changed){caseId=f.id;programs=vectorPrograms(starter(),f);}
    if(changed||text!==lastText){
      lastText=text;current=programs.get(text);
      onPredictionContext(interactive?mapPrediction(current):{question:'What will out print? Which positions, if any, have no thread?',evidence:''});
      if(interactive){
      el('map-body').hidden=!current;el('map-unavailable').hidden=Boolean(current);
      el('trace-title').textContent=current?'Three additions with '+current.blocks*current.width+' threads':'Three additions · custom Python';
      setChoices(f,changed);if(current){
        const limit=selection==='thread'?current.blocks*current.width:current.n;
        if(changed||index>=limit){index=0;selection='element';}
        render();
      }}
    }
    preview();observe();
  }
  update();return {update};
}
