import {laneMasks,olderGroupedValues,checkDivergence,ptxEvidence} from './divergence-model.mjs';
import {renderPythonLines} from './editor.mjs';
import {hostProgram,splitProgram} from './host-program.mjs';
import {caseQuestion,variant} from './guided-experiments.mjs';
import {visualSelection} from './visual-selection.mjs';

export const divergenceMarkup=`<section class="value-trace divergence-map" aria-labelledby="divergence-title">
  <h2 id="divergence-title">Which lanes take each path?</h2>
  <p>The two arrangements contain the same signed values, −1, 2, −3, 4, …, −63, 64. Only their order changes.</p>
  <div id="divergence-choice"></div>
  <p id="case-note" class="editor-note">Each case saves its host code and prediction. Both cases share kernel edits.</p>
  <p id="divergence-identity" role="status"></p>
  <div id="divergence-model">
    <p id="divergence-predict">A mask describes which lanes participate: one bit per lane, with 1 for participation and 0 otherwise. Look at the lane values below. How many lanes take the negative path in each block? Which warps contain both paths?</p>
    <details id="divergence-check">
      <summary>Check lane counts and masks</summary>
      <div id="divergence-counts"></div>
      <p id="divergence-total"></p>
      <p class="editor-note">Read each mask from lane 0 to lane 31. A 1 marks a lane that takes that path. The masks describe paths through the Python source. The simulator run does not measure when the GPU executes those paths.</p>
    </details>
    <div class="worked-example">
      <pre class="worked-source" tabindex="0" aria-label="Kernel and launch of the open Python"><code id="divergence-code"></code></pre>
      <div class="worked-body">
        <p class="divergence-selection"><strong>What happens?</strong> <span id="divergence-lane" aria-live="polite"></span></p>
        <p><strong>Why?</strong> The sign of x determines which assignment this lane reaches. Outlined lanes share that source path within the selected warp.</p>
        <p>Tap a lane or use the arrow keys. Each tile shows its lane number and input value. Dashed borders mark the negative path. Solid borders mark the other path.</p>
        <div id="divergence-warps" role="group" aria-label="Two logical warps"></div>
      </div>
    </div>
  </div>
</section>`;
export const divergencePractical=`<div id="divergence-experiment">
  <ol><li>Choose Alternating signs. Predict the first two output values beside Run, then run the starter and compare.</li>
  <li>In main(), insert this line immediately before <code>return result</code>, or use Apply count edit. Run and read the counts for Blocks 0 and 1. The slices select the first 32 and the remaining 32 outputs; np.count_nonzero counts how many entries satisfy the condition. Multiplying by positive 0.25 keeps negative inputs negative. The other path copies its input. In this kernel, counting negative outputs therefore counts the lanes that took the negative path.<pre id="divergence-count-source" tabindex="0" aria-label="Count negative outputs in both blocks">print(np.count_nonzero(result[:32] &lt; 0), np.count_nonzero(result[32:] &lt; 0))</pre></li>
  <li>A total of 32 negative values alone cannot tell which warps take both paths. Choose Grouped signs above to test that claim. Predict and run the starter, then repeat the count edit. Compare the two per-block counts and use the lane model to check which warps contain both paths.</li></ol>
  <p id="divergence-preview" tabindex="-1"></p>
  <pre id="divergence-proposal" tabindex="0" aria-label="Proposed Python change" hidden></pre>
  <div class="actions"><button id="divergence-count" type="button" class="button">Apply count edit</button><button id="divergence-prepare" type="button" class="button">Prepare comparison starter</button></div>
  <p>Apply or prepare only after reviewing the proposed change. Undo preparation keeps the previous program recoverable in the preparation options below.</p>
  <p class="editor-note">The actual per-block counts help diagnose the source path. The browser timeline measures worker operations, not which lanes execute instructions together or how quickly.</p>
  <details><summary>Try a new lane arrangement</summary>
    <p>Two 32-lane warps contain only one negative input in each warp. If the two negative inputs move into the same warp, does the overall negative count change? How many mixed warps remain?</p>
    <details><summary>Check your reasoning</summary><p>The overall count stays two. Initially both warps are mixed (1 negative, 31 other); after reordering, one warp is mixed (2 negative, 30 other) and the other is uniform.</p></details>
  </details>
</div>`;
export const divergenceConsole=`<p id="divergence-observed" role="status" hidden></p>
  <div id="divergence-ptx" hidden><h3>What did the compiler emit?</h3><p id="divergence-ptx-note"></p><pre id="divergence-ptx-lines" tabindex="0" aria-label="Predicate and branch lines from this run"></pre><p>PTX is a virtual GPU instruction set. A conditional branch can change control flow; a predicated instruction runs only for lanes whose predicate allows it. Some predicates can implement the bounds check. Native GPU machine instructions (SASS) may differ. Neither this excerpt nor functional simulator output measures timing or reconvergence.</p></div>`;

export function mountDivergence({find,lesson,fixture,starter,source,runState,canApply,apply,onApplied}){
  const root=find('divergence-warps'), show=(id,value)=>{const el=find(id);if(el.textContent!==value)el.textContent=value;};
  const check=find('divergence-check'), counts=find('divergence-counts');
  let selected=0,model,lines,identity;
  const selection=visualSelection(root,i=>{selected=i;renderSelection();});
  function renderSelection(){
    const lane=model.lanes[selected],warp=model.warps[lane.block];
    show('divergence-lane',`Block ${lane.block}, lane ${lane.lane} (i = ${lane.index}): x = ${lane.input}; x < 0 is ${lane.negative?'true':'false'}. out[${lane.index}] = ${lane.output}.`);
    selection.refresh([selected]);
    root.querySelectorAll('button').forEach(b=>{const other=model.lanes[Number(b.dataset.index)];b.dataset.related=String(other.block===warp.block&&other.negative===lane.negative);});
    lines.forEach(line=>line.classList.toggle('current-line',line.textContent.trim()===(lane.negative?'out[i] = x * 0.25':'out[i] = x')));
  }
  function draw(f){
    model=laneMasks(f.buffers.values.values);
    check.open=false;
    counts.replaceChildren();
    root.replaceChildren();
    for(const warp of model.warps){
      const section=document.createElement('section');section.className='logical-block';
      const title=document.createElement('h3');
      title.textContent=`Block ${warp.block} · warp 0`;
      const grid=document.createElement('div');grid.className='logical-tiles';grid.setAttribute('role','group');grid.setAttribute('aria-label',`Block ${warp.block}, warp 0 lanes`);
      for(const l of warp.lanes){const b=document.createElement('button'),num=document.createElement('strong'),value=document.createElement('small');b.type='button';b.dataset.index=l.index;b.dataset.path=l.negative?'negative':'nonnegative';num.textContent=`${l.lane}`;value.textContent=`${l.input}`;b.append(num,' ',value);b.setAttribute('aria-label',`${l.lane} ${l.input} · Block ${l.block}, lane ${l.lane}, global ${l.index}, ${l.negative?'negative':'nonnegative'} path`);grid.append(b);}
      section.append(title,grid);
      root.append(section);

      const answer=document.createElement('section');
      const answerTitle=document.createElement('h3');
      answerTitle.textContent=`Block ${warp.block} · warp 0 · ${warp.mixed?'mixed':'uniform'}`;
      const laneCount=document.createElement('p');
      laneCount.textContent=`${warp.negative} negative · ${warp.positive} nonnegative`;
      const mask=document.createElement('p');
      mask.className='divergence-mask';
      const bits=negative=>warp.lanes.map(l=>l.negative===negative?'1':'0').join('').match(/.{8}/g).join(' ');
      mask.textContent=`Negative mask: ${bits(true)}\nOther mask: ${bits(false)}`;
      answer.append(answerTitle,laneCount,mask);
      counts.append(answer);
    }
    show('divergence-total',`${model.mixedWarps} of 2 warps contain both paths. Across all 64 inputs: 32 negative, 32 positive.`);
    const code=find('divergence-code');code.replaceChildren();lines=renderPythonLines(splitProgram(starter()).kernel.trimEnd()+'\n\n# Host launch\nkernel[2, 32](values, out, 64)',code);renderSelection();
  }
  function state(){const f=fixture(),base=starter(),program=source(),count=variant(base,['counts']);return {f,base,program,count,known:program===base||program===count,counted:program===count};}
  function update(){
    const {f,base,program,count,known,counted}=state();
    const oldArray=hostProgram({...f,buffers:{...f.buffers,values:{...f.buffers.values,values:olderGroupedValues()}}}).split('    values = cuda.to_device')[0].split('    values_host = ')[1];
    const legacy=f.id==='grouped'&&program.includes(oldArray);
    show('divergence-identity',known?`Open Python · ${f.label}${counted?' · count edit':''}.`:legacy?'Saved older grouped input: −1 through −32, then 33 through 64. This is not the new controlled permutation. Your source and any saved notes or result are retained; the lane model is withdrawn. Prepare the new starter explicitly to compare.':'Custom Python is open. The lane model is withdrawn because the inputs, kernel or launch may differ. Run your program or explicitly prepare the comparison starter.');
    find('divergence-model').hidden=!known;
    if(!known)check.open=false;
    if(known&&identity!==f.id){identity=f.id;draw(f);}
    show('prediction-prompt',known?caseQuestion('divergence',lesson,f):'Predict the printed values for your open program. Does it still use the controlled input permutation and the same launch and condition?');
    const proposal=known&&program===base?variant(base,['counts']):base;
    const hostOnly=splitProgram(program)?.kernel===splitProgram(proposal).kernel;
    show('divergence-preview',known&&program===base?'The count edit adds only a print to this case’s host code.':known?'The count edit is open. Preparing the starter removes the extra print.':`Prepare the current ${f.label} starter, replacing this program${hostOnly?'’s host code':' and potentially the shared kernel'}.`);
    const preview=find('divergence-proposal');preview.hidden=known;show('divergence-proposal',known?'':proposal);
    find('divergence-count').disabled=!(known&&program===base&&canApply());find('divergence-prepare').disabled=program===base||!canApply();
    const {busy,failure,result}=runState(),valid=known&&!busy&&!failure&&!result?.error&&result?.source===program&&result.caseId===f.id&&result.status==='Ran in GPGPU-Sim.';
    find('divergence-observed').hidden=!valid;
    if(valid){const m=laneMasks(f.buffers.values.values);show('divergence-observed',checkDivergence(result.output,f.buffers.values.values,counted)?`Actual output matches the independent per-element reference. First two values: ${m.lanes[0].output}, ${m.lanes[1].output}. ${counted?`The printed counts are ${m.warps[0].negative} and ${m.warps[1].negative} for Blocks 0 and 1. `:'The starter prints the output array. Add the count edit to print both per-block counts. '}Use the lane model above to check which warps are mixed.`:'The printed output does not match the reference for this exact program. Inspect the Console before drawing conclusions.');}
    const excerpt=valid?ptxEvidence(result.ptx??''):[];find('divergence-ptx').hidden=!excerpt.length;
    if(excerpt.length){show('divergence-ptx-lines',excerpt.join('\n'));const branch=excerpt.some(s=>/\bbra(?:\.|\s)/.test(s));show('divergence-ptx-note',`These are actual predicate/branch lines from this exact run. ${branch?'A branch instruction appears; the excerpt includes any guarded branch and bounds predicates.':'No branch instruction appears in this excerpt; inspect the full PTX for the lowering.'}`);}
  }
  for(const [id,target] of [['divergence-count','count'],['divergence-prepare','base']])find(id).onclick=async()=>{const s=state(),next=s[target];if(!canApply()||s.program===next||(target==='count'&&!s.known))return;if(await apply(next,splitProgram(s.program)?.kernel===splitProgram(next).kernel)){onApplied();if([document.body,find(id)].includes(document.activeElement))find('divergence-preview').focus({preventScroll:true});}};
  update();return {update};
}
