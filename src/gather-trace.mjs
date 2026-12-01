import {renderPythonLines} from './editor.mjs';
import {gatherAccesses,gatherOutputMatches} from './gather-model.mjs';
import {gatherQuestion,gatherVariant} from './guided-experiments.mjs';
import {splitProgram} from './host-program.mjs';
import {visualSelection} from './visual-selection.mjs';

const grid=(name,label)=>`<div id="gather-${name}" class="gather-grid" role="group" aria-label="${label}"></div>`;

export const gatherMarkup=`<section class="value-trace gather-trace" aria-labelledby="gather-title">
  <h2 id="gather-title">Follow an index through the gather</h2>
  <div id="gather-choice"></div>
  <p id="case-note" class="editor-note">Each case saves its host code and prediction. Kernel edits are shared.</p>
  <p id="gather-identity" role="status"></p>
  <div id="gather-model">
    <p id="gather-inputs"></p>
    <p>Lane <code>i</code> owns <code>out[i]</code>. It first reads <code>indices[i]</code> and uses that position for a second read from <code>values</code>. The index must be inside the values array before the second read is safe.</p>
    <p>Each entry takes four bytes. Byte offsets start at zero in each array. Assume each array starts on a 32-byte boundary. A sector covers eight entries, starting with entries 0–7 in sector 0. Count sectors separately for index reads, value reads and output writes.</p>
    <p id="gather-question"></p>
    <details id="gather-reveal">
      <summary>Reveal the dependencies and sectors</summary>
      <div class="worked-example gather-worked">
        <pre id="gather-code-panel" class="worked-source" tabindex="0" aria-label="Worked gather kernel"><code id="gather-code"></code></pre>
        <div id="gather-path" class="worked-toolbar" role="status"></div>
        <div class="gather-body">
          <p id="gather-launch"></p>
          <p><strong>What happens?</strong> <span id="gather-what"></span></p>
          <p><strong>Why?</strong> <span id="gather-why"></span></p>
          <p>Select a lane or an array entry. Use the arrow keys within a grid. Selecting a value highlights every lane that reads it.</p>
          <p id="gather-sectors"></p>
          <h3>Lanes</h3>
          ${grid('lanes','Lanes in the launched block')}
          <h3>Index entries</h3>
          <div id="gather-index-read">${grid('indices','Indices array entries')}</div>
          <p id="gather-no-index" hidden>The direct expression uses <code>i</code> as the position in <code>values</code>. It leaves the index array unread.</p>
          <h3>Value entries</h3>
          <p class="editor-note">Each group of eight entries is one modeled sector. The top number is the position in <code>values</code>. An underline marks each entry the program reads.</p>
          ${grid('values','Values array entries, eight per sector')}
          <h3>Output entries</h3>
          ${grid('outputs','Output array entries')}
        </div>
      </div>
      <p class="editor-note">The sector counts group requested addresses. To measure memory traffic or timing, use a hardware experiment.</p>
    </details>
  </div>
  <details id="gather-repeat">
    <summary>Explore a repeated index in a separate example</summary>
    <p>This model leaves the open Python alone. Suppose the eight index entries alternate between 3 and 9. Choose a value to see which lanes read it and where they write.</p>
    ${grid('repeat-values','Value positions in the repeated-index example')}
    <p id="gather-repeat-path" role="status"></p>
    <p>Several lanes can read the same address at once. They write to distinct output addresses.</p>
  </details>
</section>`;

export const gatherPractical=`<ol id="gather-experiment">
  <li>Run <strong>Consecutive positions</strong>, then <strong>Spaced positions</strong>. Before each run, use <code>indices_host[1]</code> to predict <code>out[1]</code>. Use the trace to compare index reads, value reads and output writes separately.</li>
  <li>Keep <strong>Spaced positions</strong>. Replace <code>values[indices[i]]</code> with <code>values[i]</code>. Predict the full output and the modeled value sectors, then run and compare. Changing the expression changes which elements the program reads.</li>
  <li>Restore the starter. In <code>main()</code>, set <code>indices_host[:] = [3, 9, 3, 9, 3, 9, 3, 9]</code> immediately before the index transfer. First predict the output using the separate repeated-index example above. Run and explain why repeated reads can still produce separate output writes.</li>
</ol>`;
export const gatherConsole='<p id="gather-observed" role="status" hidden></p>';

function tiles(root,entries){
  const buttons=entries.map(({index,label,title,value,read})=>{
    const button=document.createElement('button');
    const key=document.createElement('strong'),number=document.createElement('small');
    button.type='button';button.dataset.index=index;button.setAttribute('aria-label',label);
    if(read)button.dataset.read='true';
    key.textContent=title;number.textContent=value;button.append(key,' ',number);
    return button;
  });
  root.replaceChildren(...buttons);
}

const list=items=>items.join(', ');
const sectorList=items=>items.length?`${items.length} (${list(items)})`:'0';

export function mountGather({find,lesson,fixture,starter,source,runState}){
  const get=id=>find('gather-'+id);
  const show=(id,value)=>{const node=get(id);if(node.textContent!==value)node.textContent=value;};
  let model,renderedProgram,renderedCase,lanes=[1],position=0,inverse=false;
  const laneSelection=visualSelection(get('lanes'),chooseLane);
  const indexSelection=visualSelection(get('indices'),chooseLane);
  const valueSelection=visualSelection(get('values'),index=>{
    position=index;lanes=model.consumers[index];inverse=true;drawPath();
  });
  const outputSelection=visualSelection(get('outputs'),chooseLane);

  function chooseLane(lane){
    lanes=[lane];position=model.lanes[lane].read.word;inverse=false;drawPath();
  }

  function drawPath(){
    const current=model.lanes[lanes[0]];
    laneSelection.refresh(lanes);indexSelection.refresh(current?.index?lanes:[]);
    valueSelection.refresh([position]);outputSelection.refresh(lanes);
    if(inverse){
      const value=fixture().buffers.values.values[position];
      show('path',`values[${position}] holds ${value} at byte ${position*4}. `+
        (lanes.length?`Readers: ${list(lanes.map(i=>`lane ${i}`))}. Output positions: ${list(lanes)}.`:'No active lanes read this entry.'));
      return;
    }
    const {lane,index,read,write,value}=current;
    const prefix=index?`Lane ${lane} reads indices[${lane}] at byte ${index.byte} and gets ${read.word}. `:`Lane ${lane} uses i = ${lane}. `;
    show('path',`${prefix}It reads values[${read.word}] at byte ${read.byte} (sector ${read.sector}) and writes ${value} to out[${lane}] at byte ${write.byte}.`);
  }

  function draw(program,config,direct){
    const {values,indices}=config.buffers;
    const activeLanes=model.lanes.filter(lane=>lane.active);
    const kernel=splitProgram(program).kernel;
    const code=get('code');code.replaceChildren();
    const lines=renderPythonLines(kernel.trimEnd(),code);
    lines.find(line=>line.textContent.includes('out[i] ='))?.classList.add('current-line');

    tiles(get('lanes'),activeLanes.map(({lane})=>({index:lane,title:`${lane}`,value:'',label:`Lane ${lane}`})));
    get('index-read').hidden=direct;get('no-index').hidden=!direct;
    tiles(get('indices'),direct?[]:indices.values.map((value,index)=>({index,title:`${index}`,value,label:`indices[${index}] holds ${value}`})));
    tiles(get('values'),values.values.map((value,index)=>{
      const read=model.consumers[index].length>0;
      return {index,title:`${index}`,value,read,label:`values[${index}] holds ${value}, sector ${Math.floor(index/8)}${read?', read by this program':''}`};
    }));
    tiles(get('outputs'),model.output.map((value,index)=>({index,title:`${index}`,value,label:`out[${index}] holds ${value}`})));
    show('inputs',`The selected case supplies indices [${list(indices.values)}] and 64 values. The value at position j is 100 + j.`);
    show('question',direct?'With the direct expression, which value does lane 1 write to out[1]?':
      'What value should lane 1 write to out[1]? How many different sectors of values will the eight lanes read?');
    show('launch',`One block launches ${model.lanes.length} threads. All eight lanes pass i < n. A thread with i ≥ n skips the assignment.`);
    show('what',direct?'Each lane reads values at its own output position.':'Each lane reads an index entry, uses its contents to locate a value, and writes the value to its own output position.');
    show('why',direct?'Using i removes the dependent read. It changes the meaning of the program, and in Spaced positions it changes the result.':
      'Both starters read the same eight positions in indices. The contents of those entries determine whether the reads from values are close together or spread across sectors.');
    show('sectors',`Modeled sectors touched. Indices reads ${sectorList(model.indexSectors)}. Values reads ${sectorList(model.valueSectors)}. Output writes ${sectorList(model.outputSectors)}.`);
    chooseLane(lanes[0]??1);
  }

  const repeatedIndices=[3,9,3,9,3,9,3,9];
  const example=gatherAccesses({values:fixture().buffers.values.values,indices:repeatedIndices,n:8,threads:8});
  const repeated=visualSelection(get('repeat-values'),chooseRepeated);
  function chooseRepeated(index){
    const readers=example.consumers[index],location=example.lanes[readers[0]].read;
    repeated.refresh([index]);
    show('repeat-path',`Lanes ${list(readers)} all read values[${index}] at byte ${location.byte} and write ${example.output[readers[0]]} to separate outputs at positions ${list(readers)}. The eight value reads touch ${example.valueSectors.length} modeled sectors.`);
  }
  tiles(get('repeat-values'),[3,9].map(index=>({index,title:`values[${index}]`,value:'',label:`Show reads of values[${index}]`})));
  chooseRepeated(3);

  function update(){
    const config=fixture(),program=source(),kind=gatherVariant(program,starter()),direct=kind==='direct';
    const changed=renderedProgram!==program||renderedCase!==config.id;
    if(changed){
      model=kind?gatherAccesses({values:config.buffers.values.values,indices:config.buffers.indices.values,
        n:config.scalars.n,threads:config.threads[0],direct}):null;
      get('model').hidden=!model;
      if(model)draw(program,config,direct);
      renderedProgram=program;renderedCase=config.id;
    }
    const scope=model?(direct?'Direct-index program.':'Gather starter program.'):
      'Trace unavailable for this source. To reopen a matching trace, choose Editor tools → Restore starter.';
    show('identity',`${config.label} · ${scope}`);
    const prompt=find('prediction-prompt'),question=gatherQuestion(kind,lesson,config);
    if(prompt.textContent!==question)prompt.textContent=question;

    const {busy,failure,result}=runState();
    const current=model&&!busy&&!failure&&!result?.error&&result?.source===program&&result.caseId===config.id&&result.status==='Ran in GPGPU-Sim.';
    get('observed').hidden=!current;
    if(current){
      const match=gatherOutputMatches(result.output,model.output);
      show('observed',match?`All eight outputs match the CPU reference. out[1] = ${model.output[1]}, from values[${model.lanes[1].read.word}].`:
        'The printed values differ from the CPU reference. Check the Console output.');
    }
  }
  update();
  return {update};
}
