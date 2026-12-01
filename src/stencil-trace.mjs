import {renderPythonLines} from './editor.mjs';
import {stencilQuestion,stencilVariant} from './guided-experiments.mjs';
import {splitProgram} from './host-program.mjs';
import {mountSteps,workedToolbar} from './step-controller.mjs';
import {stencilAccesses,stencilOutputMatches} from './stencil-model.mjs';
import {visualSelection} from './visual-selection.mjs';

const directStage={title:'Read and write',lines:['elif i < n:', 'left =', 'right =', 'out[i] = left'],
  what:'Each valid lane reads its center and the neighbors inside the array, then writes one sum.',
  why:'The same input can supply several outputs. An outside neighbor contributes zero.'};
const sharedStages=[
  {title:'Stage the centers',lines:['tile[lane + 1] ='],
    what:'Each lane writes one center slot in its block’s shared tile. Lanes beyond the input write zero.',
    why:'Every center slot gets a value. An outside center can supply the boundary zero for a nearby output.'},
  {title:'Stage the halos',lines:['if lane ==', 'tile[0] =', 'tile[WIDTH + 1] ='],
    what:'Lane 0 writes the left halo and lane 7 writes the right halo of this block’s tile.',
    why:'Halo slots supply the two neighbors just outside the block’s eight center positions.'},
  {title:'Wait at the barrier',lines:['cuda.syncthreads()'],
    what:'All eight lanes reach the barrier, including any lanes that will skip the output write.',
    why:'Each lane can use the other lanes’ staged values once the entire block reaches the barrier.'},
  {title:'Read and write',lines:['if i < n:', 'out[i] = tile'],
    what:'A lane with i < n reads three adjacent tile slots and writes their sum to out[i].',
    why:'The guard keeps writes inside the output. Several outputs can reuse the same staged input.'},
];
const grid=(name,label)=>`<div id="stencil-${name}" class="stencil-grid" role="group" aria-label="${label}"></div>`;

export const stencilMarkup=`<section class="value-trace stencil-trace" aria-labelledby="stencil-title">
  <h2 id="stencil-title">Follow an output to its neighbors</h2>
  <div id="stencil-choice"></div>
  <p id="case-note" class="editor-note">Each case saves its host code and prediction. Kernel edits are shared.</p>
  <p id="stencil-identity" role="status"></p>
  <div id="stencil-model">
    <p id="stencil-inputs"></p>
    <p>The rule uses zero for any neighbor outside the whole input array. A block boundary is different. Output 8 still needs global input 7, even though output 7 belongs to the preceding block. Each block fetches its own neighbors from the input array.</p>
    <p>The shared case gives each block its own ten-slot tile. The two end slots are the <strong>halo</strong>. They hold neighbors of the block’s eight center positions.</p>
    <p id="stencil-question"></p>
    <details id="stencil-reveal">
      <summary>Reveal the stencil model</summary>
      <div class="worked-example">
        <pre class="worked-source" id="stencil-code-panel" tabindex="0" aria-label="Worked stencil kernel"><code id="stencil-code"></code></pre>
        ${workedToolbar('stencil','Previous stencil step','Next stencil step')}
        <div class="worked-body">
          <div class="worked-explanations" id="stencil-explanations"></div>
          <p>Select a block, lane or array entry. Use the arrow keys within a grid. “Out” marks a position outside the array.</p>
          ${grid('blocks','Blocks by output range')}
          <h3 id="stencil-block"></h3>
          <p id="stencil-path" role="status"></p>
          <h4>Global input positions</h4>
          ${grid('inputs-grid','Global input positions')}
          <div id="stencil-shared">
            <h4 id="stencil-tile-title"></h4>
            ${grid('slots','Selected block’s shared tile slots')}
            <p class="editor-note">A dash marks an unset slot. A staged zero fills a slot from an outside position or the halo edit.</p>
          </div>
          <h4>Lanes</h4>
          ${grid('lanes','Selected block’s lanes')}
          <h4>Output positions</h4>
          ${grid('outputs','Selected block’s output positions')}
          <p id="stencil-counts"></p>
          <p class="editor-note">These counts follow the source and the bounds checks. The Console reports the values from the run. Hardware traffic and timing require measurements.</p>
        </div>
      </div>
    </details>
  </div>
</section>`;

export const stencilPractical=`<ol id="stencil-experiment">
  <li>Predict and run both <strong>16 values · direct reads</strong> and <strong>16 values · shared tile</strong> with their starters. Compare every output. Count only valid reads of the global input in the two source paths.</li>
  <li>In the shared trace select Block 1, then output 8. Find the global input for its left neighbor and which slot stages it. In the editor replace the left halo assignment with <code>tile[0] = 0.0</code>. Predict which outputs change, run and compare.</li>
  <li>Choose <strong>13 values · partial tile</strong>, then use <strong>Editor tools → Restore starter</strong>. Select Block 1, then output 12. Locate the lane that supplies its right boundary zero. Predict the last sum and run.</li>
  <li>Before the input transfer in <code>main()</code>, insert <code>values_host[-1] = np.float32(20)</code>. Predict which sums change and rerun. The same zero boundary rule still applies.</li>
</ol>`;
export const stencilConsole='<p id="stencil-observed" role="status" hidden></p>';

function buttons(grid,size){
  grid.replaceChildren(...Array.from({length:size},(_,index)=>{
    const button=document.createElement('button');
    button.type='button';button.dataset.index=index;
    button.append(document.createElement('strong'),' ',document.createElement('small'));
    return button;
  }));
  return [...grid.children];
}

function label(button,title,value,description){
  button.firstElementChild.textContent=title;
  button.lastElementChild.textContent=value;
  button.setAttribute('aria-label',description);
}

const outputNames=indices=>indices.map(index=>`out[${index}]`).join(', ');
const position=entry=>`values[${entry.index}]`;

export function mountStencil({find,lesson,fixture,starter,source,runState}){
  const get=id=>find('stencil-'+id);
  const write=(id,text)=>{const element=get(id);if(element.textContent!==text)element.textContent=text;};
  const reveal=get('reveal'),panel=get('code-panel'),toolbar=reveal.querySelector('.worked-toolbar');
  const rows=['inputs-grid','slots','lanes','outputs'];
  const tiles=Object.fromEntries(rows.map(id=>[id,buttons(get(id),['inputs-grid','slots'].includes(id)?10:8)]));
  let model,config,kind,renderedSource,block=1,stage=0,lines=[],stages=[],explanations=[];
  let selection={id:'outputs',index:0};
  const shared=()=>kind!=='direct';
  const ready=entry=>stage>0||entry.kind==='center';
  const written=()=>!shared()||stage===3;
  const selectors=Object.fromEntries(rows.map(id=>[id,visualSelection(get(id),index=>{
    selection={id,index};draw();
  })]));
  const blockSelection=visualSelection(get('blocks'),index=>{block=index;selection={id:'outputs',index:0};draw();});
  const steps=mountSteps(reveal,[],index=>{stage=index;highlight();draw();});

  function scrollCode(){
    const active=[...panel.querySelectorAll('.current-line')];
    if(!reveal.open||!active.length||!panel.clientHeight)return;
    const top=panel.getBoundingClientRect().top;
    const first=active[0].getBoundingClientRect(),last=active.at(-1).getBoundingClientRect();
    if(first.top<top||last.bottom>top+panel.clientHeight)panel.scrollTop+=first.top-top-8;
  }
  reveal.addEventListener('toggle',scrollCode);

  function highlight(){
    const active=stages[stage].lines;
    lines.forEach(line=>line.classList.toggle('current-line',active.some(value=>
      value.endsWith(':')||value.endsWith('()')?line.textContent.trim()===value:line.textContent.trim().startsWith(value))));
    explanations.forEach((element,i)=>element.setAttribute('aria-hidden',String(i!==stage)));
    scrollCode();
  }

  function draw(){
    const tile=model.tiles[block],{slots,lanes}=tile;
    const {id,index}=selection;
    const isEntry=id==='slots'||id==='inputs-grid';
    const entry=isEntry?slots[index]:null;
    const lane=isEntry?null:lanes[index];
    const omittedInput=id==='inputs-grid'&&entry.reason==='omitted';
    const selectedSlots=entry?(omittedInput?[]:[entry.slot]):lane.slots;
    const produced=id==='lanes'&&shared()?slots.filter(slot=>slot.producer===index).map(slot=>slot.slot):[];
    const used=entry?(omittedInput?[]:entry.consumers):lane.active?[lane.index]:[];
    const selectedLanes=entry?(omittedInput?[]:shared()?[entry.producer]:used.map(i=>i-tile.first)):[lane.lane];
    const values=config.buffers.values.values;

    blockSelection.refresh([block]);
    write('block',`Block ${block} · ${lanes.filter(item=>item.active).length} valid outputs`);
    write('tile-title',`Block ${block}’s shared tile`);
    slots.forEach(slot=>{
      const {index,reason,value}=slot;
      const inside=index>=0&&index<values.length;
      label(tiles['inputs-grid'][slot.slot],String(index),inside?String(values[index]):'Out',
        inside?`${position(slot)} holds ${values[index]}`:`Input index ${index} is outside the array`);
      const available=ready(slot);
      const display=available?String(value):'—';
      const state=available?(reason==='omitted'?'Left halo set to zero by edit':reason?'Boundary zero':'Staged value'):'Unset';
      const sharedButton=tiles.slots[slot.slot];
      sharedButton.dataset.state=available?(reason?'zero':'staged'):'unset';
      label(sharedButton,String(slot.slot),display,`tile[${slot.slot}], ${slot.kind} slot. ${state} ${available?value:''}`.trim());
    });
    lanes.forEach(item=>{
      const laneState=item.active?'Output lane':'No output';
      label(tiles.lanes[item.lane],String(item.lane),item.active?'':'No out',
        `Lane ${item.lane}, ${laneState}${shared()?', participates in the barrier':''}`);
      const value=item.active?(written()?String(item.output):'Pending'):'Out';
      label(tiles.outputs[item.lane],String(item.index),value,`out[${item.index}], ${item.active?value:'outside the array'}`);
    });
    const relatedSlots=[...new Set([...selectedSlots,...produced])];
    selectors['inputs-grid'].refresh(id==='inputs-grid'?[index]:relatedSlots.filter(slot=>!slots[slot].reason));
    selectors.slots.refresh(relatedSlots);
    selectors.lanes.refresh(selectedLanes);
    selectors.outputs.refresh(id==='outputs'?[index]:used.map(i=>i-tile.first));

    if(entry){
      if(omittedInput){
        const input=entry.index>=0?`${position(entry)} holds ${values[entry.index]}.`:`Input index ${entry.index} is outside the array.`;
        write('path',`${input} The edited assignment supplies zero to tile[0] in this block.`);
        return;
      }
      const producer=`Lane ${entry.producer} ${ready(entry)?'writes':'will write'} tile[${entry.slot}]`;
      const origin=entry.reason==='omitted'?'The edit supplies zero.':entry.reason?`Input index ${entry.index} is outside the array and supplies zero.`:`${position(entry)} = ${entry.value}.`;
      const consumers=used.length?`${outputNames(used)} ${used.length===1?'uses':'use'} this ${shared()?'slot':'position'}.`:'This position lies beyond the neighbors needed by the valid outputs.';
      write('path',shared()?`${producer} with ${entry.value}. ${origin} ${consumers}`:`${origin} ${consumers}`);
      return;
    }
    if(!lane.active){
      const action=shared()?`It stages zero in ${produced.length?produced.map(slot=>`tile[${slot}]`).join(' and '):`tile[${lane.lane+1}]`} and reaches the barrier. `:'';
      write('path',`Lane ${lane.lane} has i = ${lane.index}, outside the array. ${action}It skips the output write.`);
      return;
    }
    const terms=selectedSlots.map(slot=>slots[slot]);
    const sources=terms.map(slot=>slot.reason==='omitted'?'zero from the edit':slot.reason?`zero outside the array at ${slot.index}`:`${position(slot)} = ${slot.value}`);
    const path=shared()?`Lane ${lane.lane} ${written()?'reads':'will read'} ${selectedSlots.map(slot=>`tile[${slot}]`).join(', ')} for out[${lane.index}]. `:`Lane ${lane.lane} computes out[${lane.index}]. `;
    const result=written()?` The sum is ${lane.output}.`:'';
    write('path',`${path}From left to right, the terms are ${sources.join(', ')}.${result}`);
  }

  function update(){
    const next=fixture(),program=source();
    if(config!==next||renderedSource!==program){
      if(config!==next){block=1;selection={id:'outputs',index:0};}
      config=next;renderedSource=program;kind=stencilVariant(program,starter(),config.id);
      const {n,use_shared}=config.scalars;
      const {values}=config.buffers.values;
      model=kind?stencilAccesses({values,n,threads:config.threads[0],blocks:config.blocks[0],shared:Boolean(use_shared),omitLeft:kind==='omitted'}):null;
      get('model').hidden=!model;
      write('identity',`${config.label} · ${kind==='omitted'?'Left halo assignment writes zero.':model?'Starter program.':'Trace unavailable for this source. Choose Editor tools → Restore starter to reopen it.'}`);
      find('prediction-prompt').textContent=stencilQuestion(kind,lesson,config);
      if(model){
        block=Math.min(block,model.tiles.length-1);
        write('inputs',`The starter supplies ${n} global inputs in values, from 1 to ${n} in order. It launches ${model.tiles.length} blocks of eight lanes.`);
        write('question',stencilQuestion(kind,lesson,config));
        get('shared').hidden=!shared();toolbar.hidden=!shared();
        const blockTiles=buttons(get('blocks'),model.tiles.length);
        model.tiles.forEach(tile=>{
          const last=Math.min(tile.first+7,n-1);
          label(blockTiles[tile.block],`Block ${tile.block}`,`out ${tile.first}–${last}`,`Block ${tile.block}, outputs ${tile.first} through ${last}`);
        });
        stages=shared()?sharedStages:[directStage];
        get('explanations').innerHTML=stages.map((phase,index)=>`<div class="worked-explanation" aria-hidden="${index!==0}">
          <p><strong>What happens?</strong> ${kind==='omitted'&&index===1?'Lane 0 writes zero to the left halo. Lane 7 still writes the right halo.':phase.what}</p>
          <p><strong>Why?</strong> ${phase.why}</p></div>`).join('');
        explanations=[...get('explanations').children];
        const code=get('code');code.replaceChildren();panel.scrollTop=0;
        lines=renderPythonLines(splitProgram(program).kernel.trimEnd(),code);
        const counts=model.counts;
        const traffic=shared()?` ${counts.sharedWrites} shared writes, including ${counts.zeroWrites} zero assignments. ${counts.sharedReads} reads from shared slots.`:'';
        const comparison=shared()?` The direct version would request ${counts.directReads} global input reads for these inputs.`:'';
        write('counts',`Modeled source counts for the entire input. ${counts.inputReads} global input reads.${traffic} ${counts.outputWrites} global output writes.${comparison}`);
        if(shared())steps.setSteps(stages.map(phase=>phase.title));
        else {stage=0;highlight();draw();}
      }
    }

    const {busy,failure,result}=runState();
    const current=model&&!busy&&!failure&&!result?.error&&result?.source===program&&result.caseId===config.id&&result.status==='Ran in GPGPU-Sim.';
    get('observed').hidden=!current;
    if(current){
      const last=model.output.length-1;
      const tail=kind==='tail'?` and out[${last}] = ${model.output[last]}`:'';
      const omission=kind==='omitted'?` Only out[8] changes from the shared starter, which prints ${config.expected[8]} at that position.`:'';
      write('observed',stencilOutputMatches(result.output,model.output)?
        `All ${model.output.length} printed values match the CPU reference. The run printed out[8] = ${model.output[8]}${tail}.${omission}`:
        'The printed values differ from the CPU reference. Check the Console output.');
    }
  }
  update();
  return {update};
}
