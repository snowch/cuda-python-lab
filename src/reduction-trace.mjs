import {renderPythonLines} from './editor.mjs';
import {splitProgram} from './host-program.mjs';
import {caseQuestion} from './guided-experiments.mjs';
import {mountSteps,workedToolbar} from './step-controller.mjs';
import {visualSelection} from './visual-selection.mjs';
import {reductionTrace,reductionReference,checkReduction} from './reduction-model.mjs';

export const reductionMarkup=`<section class="value-trace reduction-trace" aria-labelledby="reduction-title">
  <h2 id="reduction-title">Follow the values through shared memory</h2>
  <div id="reduction-choice"></div>
  <p id="case-note" class="editor-note">Each case saves its host code and prediction. Kernel edits are shared.</p>
  <p id="reduction-identity" role="status"></p>
  <div id="reduction-model">
    <p>Each block has its own scratch array, temporary shared storage with 32 float32 slots. Each thread’s index within its block is called its lane. This halving algorithm needs a power-of-two block size of at most 32 threads. Every launched lane writes its slot, using zero when its input is outside the array. All lanes participate in each block barrier: the first orders the starting writes before partner reads, and later barriers order each addition round before the next.</p>
    <p id="reduction-question">In Block 0, which lane writes the first partner value that Lane 1 will read? What must happen before Lane 1 reads it?</p>
    <details id="reduction-check"><summary>Check the first partner</summary><p id="reduction-answer"></p></details>
    <div class="worked-example">
      <pre id="reduction-code-panel" class="worked-source" tabindex="0" aria-label="Worked reduction kernel and launch"><code id="reduction-code"></code></pre>
      ${workedToolbar('reduction','Previous reduction step','Next reduction step')}
      <div class="worked-body">
        <div id="reduction-explanations" class="worked-explanations"></div>
        <h3>Block partials · modeled</h3>
        <p class="editor-note">Select a block to inspect its scratch array.</p>
        <div id="reduction-blocks" class="logical-tiles" role="group" aria-label="Select a block"></div>
        <p id="reduction-total"></p>
        <section class="logical-block">
          <h3 id="reduction-block-title"></h3>
          <p class="editor-note">Each slot number is also its lane number. Select a slot to inspect its value and original input indices. Use the arrow keys to move between slots.</p>
          <div id="reduction-slots" class="logical-tiles" role="group" aria-label="Select a scratch slot"></div>
          <p id="reduction-capacity" class="editor-note"></p>
          <p id="reduction-selected" aria-live="polite"></p>
          <p id="reduction-origins"></p>
        </section>
      </div>
    </div>
    <p class="editor-note">The selected step shows the state of each block independently. In a real run, blocks can be at different phases. The trace does not measure hardware scheduling.</p>
  </div>
</section>`;

export const reductionPractical=`<div id="reduction-experiment">
  <ol>
    <li>Choose <strong>16 values · 8 threads per block</strong>. Predict both block partials and run. In the trace, select Block 0 and Lane 1 at distance 4. Identify the two producers before the first barrier, then compare their sum.</li>
    <li>Choose <strong>19 values · partial block</strong>. Inspect Block 2 at the load, add and barrier steps. Predict its partial sum and run. Explain which lanes load zero, and why they still reach every barrier.</li>
    <li>Choose <strong>39 values · 32 threads</strong>. Inspect Block 1 and step through the distances from 16 to 1. Predict the two partials and their overall sum, then run and compare with the CPU sum.</li>
  </ol>
  <p><strong>Diagnose a wrong padding value safely.</strong> Return to <strong>19 values · partial block</strong> and restore the starter if edited. Change only <code>else 0.0</code> in the scratch assignment to <code>else 1.0</code>. Predict which partial will change and by how much; Run. The five padded lanes now each contribute one. The starter model is withdrawn for this edit; compare the actual Console with the CPU sum of the original inputs. Correct the padding to zero and rerun. Do not skip a barrier.</p>
  <p>Each run prints one partial for each block. The CPU can add these partials to get one sum. A GPU-wide sum needs a separate kernel launch over the partials or another valid global coordination method. The block barrier is not a grid-wide barrier; the browser run does not measure GPU timing.</p>
  <details><summary>Try a new partial block</summary><p>For values 1 through 10 and blocks of eight, how many lanes load zero in the second block? Predict both partials.</p><details><summary>Check your reasoning</summary><p>Six lanes load zero. The partials are 36 and 19, and the CPU combines them to 55.</p></details></details>
</div>`;
export const reductionConsole='<p id="reduction-observed" role="status" hidden></p>';

function explanation(stage,width) {
  switch(stage.kind){
    case 'allocate':return ['Each block reserves space for 32 float32 values. None of the slots has been written yet.', 'Threads within the same block can read and write this shared array. Every block has its own copy.'];
    case 'load':return [`Each lane writes its own slot from values[i], or writes 0.0 if i is beyond the input array.`, 'Zero is the additive identity. It contributes nothing to a sum and gives every lane a valid starting value.'];
    case 'add':return [`Lanes 0–${stage.distance-1} add the value ${stage.distance} slots away, using the values from before this step. The other lanes retain their slots.`, 'Only the low slots need a new sum. Retained high slots may already have contributed to a low slot.'];
    case 'barrier': {
      const participation = `All ${width} lanes participate, including padded and non-adding lanes.`;
      if (stage.distance === undefined) {
        return [
          `At cuda.syncthreads(), the lanes in this reduction all reach the same block barrier. ${participation}`,
          'Afterward, threads in this block can see the earlier shared-memory writes. A lane that adds can now read its partner’s starting value. Each block has its own barrier.',
        ];
      }
      return [
        participation,
        stage.distance === 1
          ? 'The loop still contains this barrier at the final distance. After it, distance becomes zero and Lane 0 stores the partial.'
          : 'Every addition at this distance must finish before a lane reads a result at the next distance.',
      ];
    }
    case 'store':return ['Lane 0 in each block writes scratch[0] to the output at its block index.', 'The kernel has reduced each block independently. The output contains block partials. A separate CPU sum or a globally coordinated GPU operation combines them.'];
  }
}

function phaseLines(stage,lines,width) {
  const matches=text=>lines.map((line,index)=>line.textContent.trim()===text?index:-1).filter(index=>index>=0);
  switch(stage.kind){
    case 'allocate':return [...matches('scratch = cuda.shared.array(32, dtype=float32)'),...matches('lane = cuda.threadIdx.x'),...matches('i = cuda.grid(1)')];
    case 'load':return matches('scratch[lane] = values[i] if i < n else 0.0');
    case 'add':return [
      ...matches(stage.distance===width/2?'distance = cuda.blockDim.x // 2':'distance //= 2'),
      ...matches('while distance > 0:'),...matches('if lane < distance:'),
      ...matches('scratch[lane] += scratch[lane + distance]'),
    ].sort((a,b)=>a-b);
    case 'barrier':return [matches('cuda.syncthreads()')[stage.distance===undefined?0:1]];
    case 'store':return [...matches('if lane == 0:'),...matches('out[cuda.blockIdx.x] = scratch[0]')];
  }
}

function button(root,index) {
  const element=document.createElement('button');
  element.type='button';element.dataset.index=index;
  element.append(document.createElement('strong'),' ',document.createElement('span'),' ',document.createElement('small'));
  root.append(element);
  return element;
}
function showButton(element,title,value,role,label) {
  element.children[0].textContent=title;
  element.children[1].textContent=value;
  element.children[2].textContent=role;
  element.setAttribute('aria-label',`${title} ${value} ${role}. ${label}`);
}

export function mountReduction({find,lesson,fixture,starter,source,runState}) {
  const blocks=find('reduction-blocks'),slots=find('reduction-slots'),panel=find('reduction-code-panel');
  const show=(id,text)=>{const el=find(id);if(el.textContent!==text)el.textContent=text;};
  let model,lines,stage,identity,block=0,lane=0,blockButtons=[],slotButtons=[],explanations=[];
  const blockSelection=visualSelection(blocks,index=>{block=index;renderDiagram();});
  const slotSelection=visualSelection(slots,index=>{lane=index;renderDiagram();});
  const controller=mountSteps(find('reduction-model'),[],index=>{
    stage=model.stages[index];
    const active=phaseLines(stage,lines,model.width);
    lines.forEach((line,i)=>line.classList.toggle('current-line',active.includes(i)));
    const top=lines[active[0]].getBoundingClientRect().top-panel.getBoundingClientRect().top;
    const bottom=lines[active.at(-1)].getBoundingClientRect().bottom-panel.getBoundingClientRect().top;
    if(top<0 || bottom>panel.clientHeight)panel.scrollTop+=top-8;
    explanations.forEach((element,i)=>element.setAttribute('aria-hidden',String(i!==index)));
    renderDiagram();
  });
  function renderDiagram(){
    const {width,values}=model;
    blockButtons.forEach((el,index)=>{
      const start=index*width,end=Math.min(values.length,start+width)-1,value=stage.partials?.[index];
      showButton(el,`Block ${index}`,value===undefined?'Pending':String(value),`inputs ${start}–${end}`,value===undefined?'Partial not written.':'Block partial sum.');
    });
    blockSelection.refresh([block]);
    show('reduction-total',stage.partials?`CPU overall sum: ${model.reference.total}. The partials add to ${model.partials.reduce((a,b)=>a+b,0)}.`:'The block partials appear after Lane 0 writes the output.');
    show('reduction-block-title',`Block ${block} · scratch slots`);
    const cells=stage.slots[block];
    const partner=stage.kind==='add'?(lane<stage.distance?lane+stage.distance:lane<2*stage.distance?lane-stage.distance:-1):-1;
    slotButtons.forEach((el,index)=>{
      const cell=cells[index],global=block*width+index;
      const role=stage.kind==='allocate'?'Unset':stage.kind==='load'?(global<values.length?'Load':'Zero pad'):stage.kind==='barrier'?'Barrier':stage.kind==='add'?(index<stage.distance?'Add':'Keep'):(index===0?'Store':'Keep');
      el.dataset.role=role;
      el.dataset.partner=String(index===partner);
      const value=cell.value===null?'—':String(cell.value);
      showButton(el,String(index),value,role,`Block ${block}, lane and scratch slot ${index}.`);
    });
    slotSelection.refresh([lane]);
    show('reduction-capacity',width===32?'All 32 slots have lanes.':`Slots ${width}–31 are unused capacity. This block has ${width} lanes.`);
    const global=block*width+lane,cell=cells[lane],prefix=`Lane ${lane} · global index ${global}. `;
    let detail;
    if(stage.kind==='allocate')detail='Scratch is reserved. This slot has no defined value.';
    else if(stage.kind==='load')detail=global<values.length?`Writes values[${global}] = ${values[global]} to scratch[${lane}].`:`Index ${global} is outside the array. Writes 0 to scratch[${lane}].`;
    else if(stage.kind==='barrier')detail=`Reaches the barrier. scratch[${lane}] retains ${cell.value}.`;
    else if(stage.kind==='add' && lane<stage.distance){
      const before=stage.before[block];
      detail=`Reads scratch[${lane}] = ${before[lane].value} and scratch[${partner}] = ${before[partner].value} before adding. Writes ${before[lane].value} + ${before[partner].value} = ${cell.value}.`;
    }else if(stage.kind==='add'){
      detail=`Retains ${cell.value}. ${partner<0?'No lane reads this slot at this distance.':`Lane ${partner} reads this slot for its addition.`} This lane still reaches the next barrier.`;
    }else detail=lane===0?`Writes out[${block}] = ${cell.value}.`:`Retains ${cell.value}. Only Lane 0 writes the output.`;
    show('reduction-selected',prefix+detail);
    show('reduction-origins',cell.value===null?'No inputs have been loaded.':cell.origins.length?`Original input indices in this slot: ${cell.origins.join(', ')}.`:'This slot contains only zero padding.');
  }
  function draw(f){
    model=reductionTrace(f);
    block=Math.min(block,model.blockCount-1);lane=Math.min(lane,model.width-1);
    find('reduction-check').open=false;
    show('reduction-answer',`Lane ${1+model.width/2} writes the partner at the first load. The initial barrier ensures that slot is ready before Lane 1 reads it.`);
    blocks.replaceChildren();slots.replaceChildren();
    blockButtons=Array.from({length:model.blockCount},(_,index)=>button(blocks,index));
    slotButtons=Array.from({length:model.width},(_,index)=>button(slots,index));
    const code=find('reduction-code');code.replaceChildren();
    lines=renderPythonLines(splitProgram(starter()).kernel.trimEnd()+`\n\n# Host launch\nkernel[${f.blocks[0]}, ${f.threads[0]}](values, out, ${f.scalars.n})`,code);
    const descriptions=find('reduction-explanations');
    descriptions.replaceChildren();
    explanations=model.stages.map(step=>{
      const element=document.createElement('div');element.className='worked-explanation';
      const [what,why]=explanation(step,model.width);
      for(const [label,value] of [['What happens?',what],['Why?',why]]){
        const p=document.createElement('p'),strong=document.createElement('strong');
        strong.textContent=label;p.append(strong,' '+value);element.append(p);
      }
      descriptions.append(element);return element;
    });
    controller.setSteps(model.stages.map(step=>step.title));
  }
  function update(){
    const f=fixture(),known=source()===starter();
    show('reduction-identity',known?`Open Python · ${f.label}.`:'Custom Python is open. The starter trace is hidden because your program may use different inputs, launch settings or synchronization. Run it or explicitly prepare the starter.');
    find('reduction-model').hidden=!known;
    if(known && identity!==f.id){identity=f.id;draw(f);}
    if(!known)identity=undefined;
    show('prediction-prompt',known?caseQuestion('reduction',lesson,f):'Predict what your open program will print. Does it still produce one partial per block?');
    const {busy,failure,result}=runState();
    const valid=known&&!busy&&!failure&&!result?.error&&result?.source===source()&&result.caseId===f.id&&result.status==='Ran in GPGPU-Sim.';
    find('reduction-observed').hidden=!valid;
    if(valid){
      const reference=reductionReference(f.buffers.values.values,f.threads[0]);
      show('reduction-observed',checkReduction(result.output,reference)?`The printed block partials match the independent CPU reference: [${reference.partials.join(', ')}]. The CPU sum of all ${f.scalars.n} inputs is ${reference.total}. The current kernel writes only one partial per block.`:'The printed output does not match the independent CPU reference for this starter. Inspect the Console before drawing conclusions.');
    }
  }
  update();
  return {update};
}
