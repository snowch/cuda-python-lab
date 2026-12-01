import {renderPythonLines} from './editor.mjs';
import {splitProgram} from './host-program.mjs';
import {caseQuestion} from './guided-experiments.mjs';
import {mountSteps,workedToolbar} from './step-controller.mjs';
import {visualSelection} from './visual-selection.mjs';
import {checkScanOutput,scanReference,scanTrace,stablePositions} from './scan-model.mjs';

export const scanMarkup=`<section class="value-trace scan-trace" aria-labelledby="scan-title">
  <h2 id="scan-title">Follow the running totals through shared memory</h2>
  <div id="scan-choice"></div>
  <p id="case-note" class="editor-note">Each case saves its host code and prediction. Kernel edits are shared.</p>
  <p id="scan-identity" role="status"></p>
  <div id="scan-model">
    <p>This starter scans one block, not a whole multi-block array. Each of this block’s threads has a lane number. Lane <code>i</code> uses slot <code>scratch[i]</code> in the block’s 32-slot shared array. Zero is the starting total before any input. At each distance, lanes first read the old scratch values into private variables; the first barrier orders those reads before writes. The second orders the writes before the next distance. The model calculates the state from the starter code. The Console below runs the compiled program.</p>
    <p>At distance 1, which slot will Lane 6 read? What has to finish before any lane can change a scratch value?</p>
    <details id="scan-check"><summary>Check your prediction</summary><p>Lane 6 reads <code>scratch[5]</code>. Every lane must finish reading the old scratch values before any lane overwrites a slot.</p></details>
    <div class="worked-example">
      <pre id="scan-code-panel" class="worked-source" tabindex="0" aria-label="Worked scan kernel and launch"><code id="scan-code"></code></pre>
      ${workedToolbar('scan','Previous scan step','Next scan step')}
      <div class="worked-body">
        <div id="scan-explanations" class="worked-explanations"></div>
        <section class="logical-block" aria-labelledby="scan-lanes-title">
          <h3 id="scan-lanes-title">Lanes and scratch slots</h3>
          <p class="editor-note">Select a lane, or use the arrow keys within the grid. Each lane’s private <code>previous</code> value appears as Prev after a read.</p>
          <p id="scan-capacity" class="editor-note"></p>
          <div id="scan-lanes" class="logical-tiles" role="group" aria-label="Select a lane"></div>
          <p id="scan-selected" aria-live="polite"></p>
        </section>
        <button class="button" id="scan-reset" type="button">Reset scan steps</button>
      </div>
    </div>
    <section id="scan-positions" class="logical-block" aria-labelledby="scan-positions-title">
      <h3 id="scan-positions-title">Keep the input order when selecting items</h3>
      <p>A flag of 1 keeps the item. Its inclusive total counts kept items through that index, so subtract one for its zero-based destination. A flag of 0 discards the item without a write.</p>
      <p>Select a flag to locate its destination. Scattering means writing each kept item at its own destination. The positions below model that separate step. The starter kernel outputs only the running totals.</p>
      <div id="scan-flags" class="logical-tiles" role="group" aria-label="Select an input flag"></div>
      <ol id="scan-destinations" aria-label="Destinations containing input indices"></ol>
      <p id="scan-destination-note" aria-live="polite"></p>
      <p id="scan-order"></p>
    </section>
    <p id="scan-weights-note" hidden>The weighted case adds quantities. A weight can contribute more than one to the total. The keep-position rule applies only to binary flags.</p>
  </div>
</section>`;

export const scanPractical=`<ol id="scan-experiment">
  <li>Choose <strong>Keep flags · 7 elements</strong>. If the starter trace is hidden, use <strong>Editor tools → Restore starter</strong>. Predict the running totals, then select <strong>Run</strong> to check <code>out</code> in the Console.</li>
  <li>Select input 6 in the flag view. Subtract one from <code>out[6]</code> and compare with its destination. Then select Lane 6 in the scratch grid. Step through the three read phases and record which scratch slot it reads each time.</li>
  <li>Keep <strong>Keep flags · 7 elements</strong>. With the starter open, change only <code>distance *= 2</code> to <code>distance *= 4</code>. Predict which contributions Lane 6 misses when distance 2 is skipped. Run and compare every output with the ordinary CPU running totals; the starter model is withdrawn for this edit. Restore <code>distance *= 2</code> and rerun. Both barriers stay in the program.</li>
  <li>Choose <strong>Weighted counts · 13 elements</strong>. Predict the last value, run, and compare <code>out[12]</code> with the CPU sum of all thirteen weights. In the trace, find the lane that writes the final total.</li>
  <li>On paper, try flags [1, 0, 1, 0, 1]. Predict the inclusive and exclusive totals and the destination of each kept input.</li>
</ol>
<details><summary>Check the new flags</summary><p>Inclusive [1, 1, 2, 2, 3]; exclusive [0, 1, 1, 2, 2]. Kept indices 0, 2 and 4 have destinations 0, 1 and 2. Each destination is unique and preserves input order. This is the one-block model; a multi-block scan needs additional coordination.</p></details>
<p class="editor-note">The model shows read/write dependencies, not observed scheduling or GPU time.</p>`;

export const scanConsole='<p id="scan-observed" role="status" hidden></p>';

function explanation(stage) {
  const {kind,distance}=stage;
  switch(kind){
    case 'load':return ['Each lane loads its input into its own scratch slot. Lanes beyond the input write zero.','Zero lets the extra lanes contribute nothing while taking part in the same block algorithm.'];
    case 'initial':return ['Every lane, including lanes that loaded zero, reaches cuda.syncthreads().','The barrier makes the scratch writes visible within this block before any lane reads. Each block has its own barrier.'];
    case 'read':return [`A lane at or above ${distance} reads scratch[lane − ${distance}] into its private previous variable. Lower lanes set previous to zero.`,'The private value holds the earlier total while the shared array is about to change.'];
    case 'readBarrier':return ['Every lane waits after the reads. The scratch values and private copies remain as they were.','A fast writer could otherwise overwrite a slot before a slower lane reads its old value.'];
    case 'update':return [`Lanes ${distance} and above add their private previous value to their scratch slot. Lower lanes keep their slot.`,'This combines adjacent groups of inputs. Higher padded lanes can also add to their scratch slots.'];
    case 'writeBarrier':return ['Every lane waits after the updates, including the lanes that kept their slots.','The writes must be visible before the next pass reads at twice the distance. The last pass also reaches this barrier.'];
    case 'store':return ['Each lane within the input length writes one inclusive running total to out. Padded lanes skip the store.','Every valid index gets its own total. All work in this starter is within one block.'];
  }
}

function phaseLines(stage,lines) {
  const matches=text=>lines.flatMap((line,index)=>line.textContent.trim()===text?[index]:[]);
  switch(stage.kind){
    case 'load':return [
      ...matches('scratch = cuda.shared.array(32, dtype=int32)'),
      ...matches('lane = cuda.threadIdx.x'),
      ...matches('scratch[lane] = values[lane] if lane < n else 0'),
    ];
    case 'initial':return [matches('cuda.syncthreads()')[0]];
    case 'read':return matches('previous = scratch[lane - distance] if lane >= distance else 0');
    case 'readBarrier':return [matches('cuda.syncthreads()')[1]];
    case 'update':return [...matches('if lane >= distance:'),...matches('scratch[lane] += previous')];
    case 'writeBarrier':return [matches('cuda.syncthreads()')[2],...matches('distance *= 2')];
    case 'store':return [...matches('if lane < n:'),...matches('out[lane] = scratch[lane]')];
  }
}

function tile(root,index,rows) {
  const button=document.createElement('button');
  button.type='button';
  button.dataset.index=index;
  button.append(...rows.flatMap(tag=>[document.createElement(tag),' ']));
  root.append(button);
  return button;
}

function labelTile(button,labels) {
  labels.forEach((label,index)=>button.children[index].textContent=label);
  button.setAttribute('aria-label',labels.join(' '));
}

function selectedDetail(stage,lane,values) {
  const {kind,scratch,reads,previous,before}=stage;
  let detail;
  if(kind==='load')detail=lane<values.length
    ? `Loads values[${lane}] = ${values[lane]} into scratch[${lane}].`
    : `Index ${lane} is outside the input. Loads zero into scratch[${lane}].`;
  else if(stage.participants)detail=`Reaches this block barrier. scratch[${lane}] stays at ${scratch[lane]}.`;
  else if(kind==='read')detail=reads[lane]===null
    ? 'Below the distance. Sets previous to 0.'
    : `Reads scratch[${reads[lane]}] = ${previous[lane]} into previous.`;
  else if(kind==='update')detail=reads[lane]===null
    ? `Below the distance. Keeps scratch[${lane}] at ${scratch[lane]}.`
    : `Writes ${before[lane]} + ${previous[lane]} = ${scratch[lane]} to scratch[${lane}].`;
  else detail=lane<values.length
    ? `Writes out[${lane}] = ${scratch[lane]}.`
    : `Index ${lane} is outside the output. Skips the write.`;
  return `Lane ${lane}. ${detail}`;
}

export function mountScan({find,lesson,fixture,starter,source,runState}) {
  const lanes=find('scan-lanes'), flags=find('scan-flags'), panel=find('scan-code-panel');
  const show=(id,text)=>{const element=find(id);if(element.textContent!==text)element.textContent=text;};
  let model,stage,lines,explanations,identity,lane=6,selectedFlag=6;
  let laneTiles=[],positions;
  const laneSelection=visualSelection(lanes,index=>{lane=index;showLanes();});
  const flagSelection=visualSelection(flags,index=>{selectedFlag=index;showDestination();});

  const controller=mountSteps(find('scan-model'),[],index=>{
    stage=model.stages[index];
    const active=phaseLines(stage,lines);
    lines.forEach((line,i)=>line.classList.toggle('current-line',active.includes(i)));
    const rect=panel.getBoundingClientRect();
    const top=lines[active[0]].getBoundingClientRect().top-rect.top;
    const bottom=lines[active.at(-1)].getBoundingClientRect().bottom-rect.top;
    if(top<0 || bottom>panel.clientHeight)panel.scrollTop+=top-8;
    explanations.forEach((element,i)=>element.setAttribute('aria-hidden',String(i!==index)));
    showLanes();
  });
  find('scan-reset').onclick=()=>controller.reset();

  function showLanes() {
    const {values}=model;
    const {scratch,previous,kind,participants,reads}=stage;
    laneTiles.forEach((button,index)=>{
      const padded=index>=values.length;
      const role=participants?'Barrier':kind==='load'?'Load':kind==='read'?reads[index]===null?'Set zero':'Read':
        kind==='update'?reads[index]===null?'Keep':'Add':padded?'Skip store':'Store';
      labelTile(button,[`Lane ${index}`,`Scratch ${scratch[index]}`,`Prev ${previous?.[index]??'—'}`,role,padded?'Pad':'Input']);
      button.dataset.padded=String(padded);
      button.dataset.partner=String(kind==='read'&&reads[lane]===index);
    });
    laneSelection.refresh([lane]);
    show('scan-selected',selectedDetail(stage,lane,values));
  }

  function showDestination(){
    const {destinations,retained}=positions;
    const slot=destinations[selectedFlag];
    flagSelection.refresh([selectedFlag]);
    [...find('scan-destinations').children].forEach((element,index)=>element.dataset.selected=String(index===slot));
    show('scan-destination-note',slot===null
      ? `Input ${selectedFlag} has flag 0 and gets no destination.`
      : `Input ${selectedFlag} has flag 1. Inclusive total ${slot+1} − 1 gives destination ${slot}.`);
    show('scan-order',`Input indices in output order [${retained.join(', ')}].`);
  }

  function draw(f){
    model=scanTrace(f);
    lane=6;
    find('scan-check').open=false;
    lanes.replaceChildren();
    laneTiles=Array.from({length:model.width},(_,index)=>tile(lanes,index,['strong','span','small','small','small']));
    const firstPad=model.values.length,lastLane=model.width-1;
    const padding=firstPad===lastLane?`Lane ${lastLane} loads zero.`:`Lanes ${firstPad}–${lastLane} load zero.`;
    show('scan-capacity',`Pad marks lanes with no input. ${padding} Slots ${model.width}–31 have no corresponding lane.`);
    const {kernel,host}=splitProgram(starter());
    const launch=host.split('\n').find(line=>line.trim().startsWith('kernel[')).trim();
    const code=find('scan-code');
    code.replaceChildren();
    lines=renderPythonLines(kernel.trimEnd()+'\n\n# Host launch\n'+launch,code);
    panel.scrollTop=0;
    const descriptions=find('scan-explanations');
    descriptions.replaceChildren();
    explanations=model.stages.map(step=>{
      const element=document.createElement('div');
      element.className='worked-explanation';
      explanation(step).forEach((text,index)=>{
        const paragraph=document.createElement('p'), label=document.createElement('strong');
        label.textContent=index===0?'What happens?':'Why?';
        paragraph.append(label,' '+text);
        element.append(paragraph);
      });
      descriptions.append(element);
      return element;
    });
    const isFlags=f.id==='flags';
    find('scan-positions').hidden=!isFlags;
    find('scan-weights-note').hidden=isFlags;
    if(isFlags){
      selectedFlag=6;
      positions=stablePositions(model.values);
      flags.replaceChildren();
      model.values.forEach((flag,index)=>{
        const button=tile(flags,index,['strong','small']);
        labelTile(button,[`Input ${index}`,`Flag ${flag}`]);
      });
      const out=find('scan-destinations');
      out.replaceChildren(...positions.retained.map((index,slot)=>{
        const cell=document.createElement('li');
        cell.textContent=`Slot ${slot} · input ${index}`;
        return cell;
      }));
      showDestination();
    }
    controller.setSteps(model.stages.map(step=>step.title));
  }

  function update(){
    const f=fixture(),program=source(),known=program===starter();
    show('scan-identity',known?`Open Python · ${f.label}.`:'Custom Python is open. Restore the starter to see the calculated scan states for this case.');
    find('scan-model').hidden=!known;
    if(known&&identity!==f.id){
      identity=f.id;
      draw(f);
    }
    if(!known)identity=undefined;
    show('prediction-prompt',known?caseQuestion('scan',lesson,f):'What running totals do you expect your edited program to print?');
    const {busy,failure,result}=runState();
    const current=known&&!busy&&!failure&&!result?.error&&result?.source===program&&result.caseId===f.id&&result.status==='Ran in GPGPU-Sim.';
    find('scan-observed').hidden=!current;
    if(current){
      const reference=scanReference(model.values);
      show('scan-observed',checkScanOutput(result.output,reference)
        ? `The running totals match the CPU reference [${reference.join(', ')}]. The last value, ${reference.at(-1)}, sums all ${model.values.length} inputs.`
        : 'The printed totals differ from the CPU reference. Inspect the Console before interpreting the result.');
    }
  }
  update();
  return {update};
}
