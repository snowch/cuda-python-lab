import {renderPythonLines} from './editor.mjs';
import {splitProgram} from './host-program.mjs';
import {mountSteps,workedToolbar} from './step-controller.mjs';
import {visualSelection,drawThreads} from './visual-selection.mjs';
import {syncDebugQuestion,syncDebugVariant} from './guided-experiments.mjs';
import {syncDebugTrace,syncOutputMatches} from './sync-debug-model.mjs';

export const syncDebugMarkup=`<section class="value-trace sync-debug-trace" aria-labelledby="sync-debug-title">
  <h2 id="sync-debug-title">Follow a shared value across the barrier</h2>
  <p>Each block has four threads. The local thread number is called <strong>lane</strong> here (not a hardware warp lane). The global index is <code>i = 4 × block + lane</code>. Block 1, lane 2 therefore has index 6.</p>
  <p>Each block owns its own four shared-memory slots. A producer writes <code>slot[lane]</code>; a consumer reads <code>slot[(lane + 1) % 4]</code>. For lane 2, (2 + 1) % 4 = 3. For lane 3, (3 + 1) % 4 = 0, wrapping to the first slot of the same block. A thread with i ≥ n still writes a fallback (−1 in the starter) instead of its index, but has no output element.</p>
  <p>The barrier <code>cuda.syncthreads()</code> orders the shared writes before the dependent reads within a block. In this program all four launched threads must reach it, even when one has no output index. It does not synchronize the two blocks or create missing values.</p>
  <div id="sync-debug-choice"></div>
  <p class="editor-note">Each case keeps its host code and prediction; kernel edits are shared.</p>
  <p id="sync-debug-identity" role="status"></p>
  <div id="sync-debug-model">
    <div class="worked-example" id="sync-debug-worked">
      <pre class="worked-source" id="sync-debug-code-panel" tabindex="0" aria-label="Worked synchronization kernel"><code id="sync-debug-code"></code></pre>
      ${workedToolbar('sync-debug','Previous shared-memory step','Next shared-memory step')}
      <div class="worked-body">
        <p><strong>What happens?</strong> <span id="sync-debug-what"></span></p>
        <p><strong>Why?</strong> <span id="sync-debug-why"></span></p>
        <p class="editor-note">Source-derived logical stages, not observed thread execution order. Select a thread (tap or use arrow keys).</p>
        <div id="sync-debug-blocks" class="sync-debug-blocks" role="group" aria-label="Select a block and local thread"></div>
        <h3 id="sync-debug-slots-title"></h3>
        <p>Slot indices are local to this block; output indices refer to the device array.</p>
        <div id="sync-debug-slots" class="sync-debug-slots" aria-labelledby="sync-debug-slots-title"></div>
        <h3 id="sync-debug-selected"></h3>
        <dl id="sync-debug-detail" class="inspector-values"></dl>
      </div>
    </div>
    <h3>Conceptual examples — do not run</h3>
    <h4>1. Exit before the shared write</h4>
    <p class="editor-note">Reason about these hypothetical changes only; none is an executed program or a predicted faulty output.</p>
    <p id="sync-debug-counterexample"></p>
    <div id="sync-debug-hazards" class="sync-debug-slots" hidden><div><strong>Block 1 · lane 3</strong><span>slot[3]: missing producer</span><small>i = 7 · exited before the common barrier</small></div><div data-selected="true"><strong>Block 1 · lane 2</strong><span>Dependent read: slot[3]</span><small>i = 6 · no defined faulty result</small></div></div>
    <div id="sync-debug-contrasts" hidden>
      <h4>2. Omit a write but all four arrive</h4>
      <p id="sync-debug-missing-only"></p>
      <h4>3. Write every slot, but a live thread bypasses the barrier</h4>
      <p id="sync-debug-live-only"></p>
      <div class="sync-debug-slots"><div><strong>Block 1 · lanes 0–2</strong><span>Reach the common barrier</span><small>All four slots have been written</small></div><div data-selected="true"><strong>Block 1 · lane 3</strong><span>Still live, skips the common barrier</span><small>Separate synchronization hazard</small></div></div>
    </div>
  </div>
</section>`;

export const syncDebugPractical=`<h3>Compare the full and partial blocks</h3>
  <ol><li>Choose <strong>8 outputs · two full blocks</strong>. Select Block 1, lane 2 in the map. Predict out[6] and Run. Inspect the printed array.</li>
  <li>Choose <strong>7 outputs · partial block</strong>. Select Block 1, lane 3, then lane 2. Predict and Run. Compare out[6] with the full block.</li>
  <li>Keep the seven-output case. Change <code>else -1</code> to <code>else -9</code> in the editor. Predict out[6], Run, and compare all output positions. Use Restore starter if you need the original fallback. The guided tasks offer the same comparisons and preparation.</li>
  <li>Choose <strong>8 outputs · two full blocks</strong> and restore the starter. In <code>main()</code>, initialize <code>out_host</code> to −99 using <code>out_host.fill(-99)</code> before its device transfer. Change <code>kernel[2, 4]</code> to <code>kernel[1, 4]</code>. Predict which outputs retain −99 and Run. All four launched lanes still write their own shared slot and reach the barrier. Restore the starter afterward.</li></ol>`;
export const syncDebugConsole=`<p id="sync-debug-observed" role="status" hidden></p>`;

export function mountSyncDebug({find,lesson,fixture,starter,source,runState}){
  const get=id=>find('sync-debug-'+id);
  const show=(id,text)=>{const el=get(id);if(el.textContent!==text)el.textContent=text;};
  let kind,program,config,trace,thread=2,stage=0,lines=[];
  const selection=visualSelection(get('blocks'),i=>{thread=i;draw();});
  const steps=mountSteps(get('worked'),[],i=>{stage=i;draw();});
  function draw(){
    selection.refresh([thread]);
    const block=trace.blocks[Math.floor(thread/4)],row=block.lanes[thread%4],slot=block.slots[row.lane];
    const next=row.active?block.slots[row.readSlot]:null;
    lines.forEach(line=>line.classList.toggle('current-line',line.textContent.trim().startsWith(['slot[lane] =','cuda.syncthreads()','out[i] ='][stage])));
    show('what',stage===0?`All four lanes in Block ${block.block} write their shared slots. Lane ${row.lane} writes ${slot.value} into slot[${row.lane}].`:stage===1?`All four lanes in Block ${block.block} reach the barrier, including lane ${row.lane} (i = ${row.index}).`:row.active?`Lane ${row.lane} reads slot[${row.readSlot}] = ${next.value}, written by lane ${next.producer}, and stores out[${row.index}] = ${row.output}.`:`Lane ${row.lane} has i = ${row.index}, outside out. It skips the output read and store.`);
    show('why',stage===0?'Every slot needs a producer, even when that producer cannot write an output.':stage===1?'Consumers can now use the shared values written before the barrier. The other block has its own barrier and slots.':'Only the final output access is guarded by i < n; the shared write and barrier are not.');
    show('slots-title',`Block ${block.block} · four shared slots`);
    const cells=block.slots.map(s=>{
      const div=document.createElement('div'),strong=document.createElement('strong'),value=document.createElement('span'),label=document.createElement('small');
      strong.textContent=`slot[${s.slot}]`;value.textContent=`${s.value} · ${s.kind==='fallback'?'fallback':'index'}`;
      label.textContent=`Writer: lane ${s.producer}${stage===1?' · arrived':''}`;
      div.dataset.selected=String(s.slot===row.slot||stage===2&&s.slot===row.readSlot);
      div.append(strong,value,label);return div;
    });
    get('slots').replaceChildren(...cells);
    show('selected',`Block ${block.block}, lane ${row.lane} · global i = ${row.index}`);
    const fields=[['Producer',`lane ${row.lane} → slot[${row.slot}] = ${slot.value}`],['Barrier',stage===0?'Not reached in this modeled stage':'Arrives; all four participate'],
      ['Consumer of this slot',`lane ${(row.lane+3)%4}${block.lanes[(row.lane+3)%4].active?'':' (no output read)'}`],
      ['Output',!row.active?`Index ${row.index} outside array; store skipped`:stage<2?'Not stored in this modeled stage':`out[${row.index}] = ${row.output} (reads slot[${row.readSlot}], lane ${next.producer})`]];
    get('detail').replaceChildren(...fields.map(([k,v])=>{const d=document.createElement('div'),dt=document.createElement('dt'),dd=document.createElement('dd');dt.textContent=k;dd.textContent=v;d.append(dt,dd);return d;}));
  }
  function update(){
    const next=fixture(),text=source();
    if(next!==config||text!==program){
      if(next!==config)thread=2;
      config=next;program=text;kind=syncDebugVariant(program,starter());
      get('model').hidden=!kind;
      show('identity',config.label+' · '+(kind==='fallback'?'Fallback changed to −9.':kind?'Starter program.':'Trace unavailable for this source. Run the open program; use Restore starter to recover the authored model.'));
      find('prediction-prompt').textContent=syncDebugQuestion(kind,lesson,config);
      if(kind){
        trace=syncDebugTrace(config.scalars.n,kind==='fallback'?-9:-1);
        drawThreads(get('blocks'),2,4,i=>i<trace.n);
        for(const b of get('blocks').querySelectorAll('button')){
          const i=Number(b.dataset.index),lane=i%4,local=b.querySelector('strong');
          local.textContent='Lane '+lane;
          b.querySelector('small').textContent='i = '+i+(i>=trace.n?' · no output':'');
          b.setAttribute('aria-label',`Block ${Math.floor(i/4)}, lane ${lane}, global index ${i}, ${i>=trace.n?'no output, still writes shared slot and reaches barrier':'valid output'}`);
        }
        const code=get('code');code.replaceChildren();get('code-panel').scrollTop=0;
        lines=renderPythonLines(splitProgram(program).kernel.trimEnd(),code);
        steps.setSteps(['Write four shared slots','Reach the block barrier','Read the next slot and store']);
        const early=syncDebugTrace(trace.n,trace.fallback,'early-return'),missing=syncDebugTrace(trace.n,trace.fallback,'missing-write'),live=syncDebugTrace(trace.n,trace.fallback,'live-bypass');
        show('counterexample',early.defined?'With n = 8, all eight indices are valid. The boundary condition never fires, so this full case cannot expose these defects. Choose the seven-output case.':'With n = 7, Block 1 lane 3 would return for i = 7 and exit before writing slot[3]. Lane 2 (i = 6) needs that missing value. CUDA block barriers wait for non-exited threads to reach the same call or exit. Exit alone does not establish an invalid barrier. We do not predict whether this unexecuted barrier completes or what out[6] would contain.');
        get('hazards').hidden=early.defined;
        get('contrasts').hidden=missing.defined&&live.defined;
        show('missing-only',missing.defined?'':'If lane 3 skipped just its shared write but still reached the barrier, all four lanes would arrive. Slot[3] would still lack a defined value for lane 2. A barrier cannot initialize missing data.');
        show('live-only',live.defined?'':`Suppose all four lanes write their slots (slot[3] = ${trace.fallback}), then only lanes with i < n call the common barrier. Lane 3 remains live and does other work instead of reaching that call. The slots are all supplied, but live threads participate nonuniformly: a separate synchronization hazard. No barrier outcome or faulty output is predicted.`);
      }
    }
    const {busy,failure,result}=runState();
    const current=kind&&!busy&&!failure&&!result?.error&&result?.source===program&&result.caseId===config.id&&result.status==='Ran in GPGPU-Sim.';
    get('observed').hidden=!current;
    if(current)show('observed',syncOutputMatches(result.output,trace.output)?'The printed array matches the reference for this exact case and fallback. This confirms output values, not individual barrier arrivals.':'The printed array differs from the reference for this exact case and fallback.');
  }
  update();return {update};
}
