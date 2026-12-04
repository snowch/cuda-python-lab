// Source-derived fields, not a debugger capture or a simulator scheduling trace.
// Keep dimensions and logical focus separate from physical schematic and stdout.
export function launchStatistics({blocks,width,n}) {
  return {kernel:'kernel',grid:[blocks,1,1],block:[width,1,1],threadsPerBlock:width,
    launched:blocks*width,inBounds:Math.min(n,blocks*width),skips:Math.max(0,blocks*width-n)};
}

export const inspectorIntroduction=`<div id="map-foundations" class="inspector-foundations">
  <h3>From one thread to many</h3>
  <p>In Lesson 1, <code>kernel[1, 1](out)</code> ran one thread: one copy of the GPU function. Now each of three array positions needs its own addition. All threads run the same kernel; each needs a different position to work on.</p>
  <p>A <strong>block</strong> is a group of threads. The first number in the launch brackets counts blocks; the second counts threads per block. The <strong>grid</strong> is all the blocks in one launch. Block numbers start at zero, and thread numbers restart at zero within each block (local thread numbers).</p>
  <p id="inspector-inputs"></p>
  <p>The launch passes those device arrays and their length as arguments to the kernel.</p>
  <p class="editor-note">Launch from the open Python · source-derived, not captured runner metadata</p>
  <pre class="inspector-launch"><code id="inspector-launch"></code></pre>
  <p><strong>What happens?</strong> <span id="inspector-total"></span> <strong>Why?</strong> We want a thread for each array position.</p>
  <h3>Where blocks can run</h3>
  <p>The CPU (host) launches the grid on the GPU (device). The GPU contains streaming multiprocessors (<strong>SMs</strong>), hardware units that execute threads. Each block is assigned to one SM for execution. Several blocks can be resident on an SM if its resources allow; blocks may also execute at different times.</p>
  <div class="inspector-host"><strong>CPU · host</strong><span>Launch the grid specified above on the GPU.</span></div>
  <div id="inspector-placement" class="inspector-placement" aria-label="Illustrative alternative placements of the open launch"></div>
  <p class="editor-note">Physical placement schematic only: these are possible placements, not observed SM numbers or execution order. The threads drawn here are logical threads, not one thread per physical CUDA core. Moving a block does not change its logical numbers.</p>
  <h3>Give each thread its own index</h3>
  <p>In the 2 × 2 starter, local thread 0 appears in both blocks. Using only its local number would make both work on position 0. Each launched thread needs its own index across the grid.</p>
  <p>This example uses only one direction, x, to number blocks and threads.</p>
  <dl class="inspector-definitions"><div><dt><code>cuda.blockIdx.x</code></dt><dd>The block's number.</dd></div><div><dt><code>cuda.blockDim.x</code></dt><dd>The number of threads per block.</dd></div><div><dt><code>cuda.threadIdx.x</code></dt><dd>The thread's number within its block.</dd></div></dl>
  <p>To count threads in earlier blocks, multiply the block number by the block width. Add the local thread number. This gives a unique zero-based index across the whole grid, independent of SM placement.</p>
  <pre class="inspector-launch"><code>i = cuda.blockIdx.x * cuda.blockDim.x + cuda.threadIdx.x</code></pre>
  <p>For example, in the starter, Block 1, local thread 0 has global index 1 × 2 + 0 = 2.</p>
  <p>CUDA provides <code>cuda.grid(1)</code> as shorthand for that calculation. The <code>1</code> means one-dimensional indexing (the x direction), not one thread or one block.</p>
  <h3>Match threads to array positions</h3>
  <p><code>n</code> is the number of array elements, so valid indices are 0 through n − 1. <span id="inspector-coverage"></span> The test <code>if i &lt; n:</code> (the bounds guard) allows only valid threads to read <code>a[i]</code> and <code>b[i]</code> and store their sum in <code>out[i]</code>.</p>
  <p>Now select a thread or an output position in the logical grid. Compare its coordinate values to the source line and the array values.</p>
</div>`;

export const inspectorFields=`<div id="inspector-fields">
  <h3 id="inspector-focus-title">Selected logical thread · source-level model</h3>
  <dl id="inspector-values" class="inspector-values inspector-local" aria-labelledby="inspector-focus-title"></dl>
  <p id="inspector-no-owner" hidden></p>
  <p class="editor-note">Source model, not captured debugger state. The highlighted line explains the source, not instruction stepping.</p>
  <details id="inspector-statistics"><summary>Launch Statistics · source-derived</summary>
    <p>The launch uses only x. CUDA also has y and z dimensions; unused dimensions have size 1. Dimensions are shown as (x, y, z).</p>
    <dl id="inspector-launch-values" class="inspector-values"></dl>
    <p>Counts are calculated from the recognized source, not captured by the runner. The bounds-true count is a source-level count, not a hardware measurement.</p>
  </details>
  <details><summary>Use the same information on a real GPU (optional)</summary>
    <p>CUDA-GDB displays logical block and thread coordinates and can inspect variables in a supported debug build. Nsight Compute Launch Statistics reports Grid Size (number of blocks) and Block Size (threads per block). Compare those counts with the dimensions above; a profiler measures more than this browser model.</p>
    <p>See <a href="https://docs.nvidia.com/cuda/archive/12.8.1/cuda-gdb/index.html">CUDA-GDB 12.8.1</a> (CUDA thread focus and info cuda threads) and <a href="https://docs.nvidia.com/nsight-compute/2025.1/ProfilingGuide/index.html">Nsight Compute 2025.1 Profiling Guide</a> (Launch Statistics). Native availability depends on GPU, driver, OS, toolkit and target support; Jetson/ARM64 support is version- and platform-specific. The browser path needs none of these tools. No native run is verified here.</p>
  </details>
</div>`;

const escapeHTML=value=>String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function fields(root,rows){root.innerHTML=rows.map(([label,value])=>`<div><dt>${escapeHTML(label)}</dt><dd>${escapeHTML(value)}</dd></div>`).join('');}
function blockCard(block,width){return `<div class="inspector-block"><strong>Block ${block}</strong><span>Local threads ${Array.from({length:width},(_,i)=>i).join(', ')}</span></div>`;}
function placement(p,grouped){
  const ids=Array.from({length:p.blocks},(_,i)=>i);
  const places=grouped?[ids,[]]:p.blocks===1?[[],ids]:[[ids[0]],ids.slice(1)];
  return `<div class="inspector-gpu"><strong>GPU · possibility ${grouped?'A':'B'}</strong><div class="inspector-sms">${places.map(blocks=>`<div class="inspector-sm"><strong>SM</strong>${blocks.length?blocks.map(i=>blockCard(i,p.width)).join(''):'<span>Other work / idle</span>'}</div>`).join('')}</div></div>`;
}
export function renderInspector(root,p,cell){
  const get=id=>root.querySelector('#'+id);
  const stats=launchStatistics(p);
  get('inspector-launch').textContent=p.launch;
  get('inspector-total').textContent=`${p.blocks} × ${p.width} = ${stats.launched} launched threads for ${p.n} elements.`;
  get('inspector-placement').innerHTML=placement(p,true)+placement(p,false);
  get('inspector-inputs').textContent=`The open program supplies a = [${p.a.join(', ')}], b = [${p.b.join(', ')}], and out initially [${Array(p.n).fill(p.initial).join(', ')}].`;
  get('inspector-coverage').textContent=stats.launched>p.n?`There are ${stats.launched} launched threads but only ${p.n} positions; the last thread (index ${stats.launched-1}) has no valid destination.`:stats.launched<p.n?`Only ${stats.launched} ${stats.launched===1?'thread launches':'threads launch'}. Output ${p.n-stats.launched===1?'index':'indices'} ${Array.from({length:p.n-stats.launched},(_,i)=>i+stats.launched).join(', ')} ${p.n-stats.launched===1?'has':'have'} no launched owner; unlike a thread whose guard is false, no thread even reaches the guard for those positions.`:`Every launched thread has a valid destination.`;
  fields(get('inspector-launch-values'),[['Kernel',stats.kernel],['Grid dimensions',`(${stats.grid.join(', ')})`],['Block dimensions',`(${stats.block.join(', ')})`],['Threads per block',stats.threadsPerBlock],['Total launched threads',stats.launched],['In bounds',stats.inBounds],['Skip access',stats.skips]]);
  if (!cell) return;
  const owner=cell.block!==null;
  get('inspector-focus-title').textContent=owner?'Selected logical thread · source-level model':`Selected output ${cell.index} · no launched owner`;
  get('inspector-values').hidden=!owner;
  get('inspector-no-owner').hidden=owner;
  get('inspector-no-owner').textContent=owner?'':`No thread-local coordinates or guard were evaluated for this position. The launch-wide dimensions are in Launch Statistics.`;
  fields(get('inspector-values'),owner?[['blockIdx.x',cell.block],['blockDim.x',p.width],['threadIdx.x',cell.local],['i / cuda.grid(1)',cell.index],['n',p.n],['i < n',String(cell.guard)]]:[]);
}

// Actual runner records are independent of the recognized source model.
export const observedLaunchMarkup=`<details id="observed-launch-panel">
  <summary>Launches observed by the functional runner</summary>
  <p id="observed-launch-status" role="status"></p>
  <ol id="observed-launch-list" class="observed-launch-list" hidden></ol>
  <p id="observed-launch-comparison" hidden></p>
  <p class="editor-note">These are the launch arguments accepted by the functional simulator, not physical SM placement, occupancy, instruction counts or elapsed time. A completed launch does not prove the output is correct; inspect the printed array.</p>
</details>`;

export function renderObservedLaunches(panel, state, model) {
  const status=panel.querySelector('#observed-launch-status'),list=panel.querySelector('#observed-launch-list'),
    compare=panel.querySelector('#observed-launch-comparison');
  const messages={
    pending:'Run in progress. Waiting for completed launch observations.',
    failed:'The run failed. No completed-program launch observations are shown.',
    cancelled:'Run stopped. No new launch observations; previous program output may remain.',
    empty:'Run Python to observe its completed CUDA launches.',
    stale:'The previous run belongs to different Python or a different case. Run the open program to observe its launches.',
    unavailable:'Launch observations are unavailable for this saved result. Run again to capture them.',
    zero:'Python finished without a completed CUDA launch.',
    observed:`${state.launches?.length} completed CUDA launch${state.launches?.length===1?'':'es'} in this run. Grid counts blocks; block counts threads per block. Dimensions are (x, y, z); unused directions have size 1.`
  };
  if(status.textContent!==messages[state.state])status.textContent=messages[state.state];
  const launches=state.launches??[];
  list.hidden=!launches.length;
  list.replaceChildren(...launches.map(r=>{
    const li=document.createElement('li'),title=document.createElement('strong'),values=document.createElement('span');
    title.textContent=r.kernel;
    values.textContent=`Grid (${r.grid.join(', ')}); block (${r.block.join(', ')}); ${r.totalThreads} logical thread${r.totalThreads===1?'':'s'}.`;
    li.append(title,values);return li;
  }));
  compare.hidden=!launches.length;
  if(!launches.length){compare.textContent='';return;}
  if(!model){compare.textContent='The open Python has no recognized source map. These launch records still come from its actual run.';return;}
  const expected=launchStatistics(model),r=launches[0];
  const same=launches.length===1&&r.kernel===expected.kernel&&r.grid.every((n,i)=>n===expected.grid[i])&&r.block.every((n,i)=>n===expected.block[i]);
  compare.textContent=same
    ? `Matches the source prediction: ${model.blocks} block${model.blocks===1?'':'s'} × ${model.width} thread${model.width===1?'':'s'} per block = ${r.totalThreads} logical thread${r.totalThreads===1?'':'s'}. Equal totals (2 × 2 and 1 × 4) can have different groups.`
    : 'The observed launches differ from the source prediction. Compare the kernel, grid and block dimensions separately, not only the total.';
}
