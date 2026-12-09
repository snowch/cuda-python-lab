// Source-derived fields, not a debugger capture or a simulator scheduling trace.
// Keep dimensions and logical focus separate from physical schematic and stdout.
export function launchStatistics({blocks,width,n}) {
  return {kernel:'kernel',grid:[blocks,1,1],block:[width,1,1],threadsPerBlock:width,
    launched:blocks*width,inBounds:Math.min(n,blocks*width),skips:Math.max(0,blocks*width-n)};
}

export const inspectorIntroduction=(diagnostics=false)=>`<div id="map-foundations" class="inspector-foundations">
  <p>The first lesson wrote one value. Here each thread adds <code>a[i] + b[i]</code> and writes the sum to <code>out[i]</code>.</p>
  ${diagnostics?"":'<p class="editor-note">Fixed worked example · 2 blocks of 2 threads. Editing Python below does not change this diagram.</p>'}
  <p>A <strong>block</strong> groups threads; the <strong>grid</strong> is all blocks in a launch. In <code>kernel[2, 2]</code>, the first number counts blocks, the second counts threads per block. Each thread has a local number within its block and a unique global index across the grid.</p>
  <figure class="launch-architecture" aria-label="Logical CUDA launch hierarchy">
    <div class="launch-host">
      <h4>CPU <span>Host</span></h4>
      <code id="inspector-launch"></code>
      <div class="launch-parameters">
        <span class="launch-parameter-block"><strong id="inspector-block-count"></strong><span id="inspector-block-unit">blocks</span></span>
        <span class="launch-parameter-thread"><strong id="inspector-thread-count"></strong><span id="inspector-thread-unit">threads per block</span></span>
      </div>
    </div>
    <div class="architecture-flow" aria-label="CPU launches the kernel on the GPU"><span aria-hidden="true" class="architecture-arrow">↓</span><span>Kernel launch</span></div>
    <div class="launch-device">
      <h4>GPU <span>Device · logical work</span></h4>
      <div class="launch-grid">
        <div class="launch-grid-heading"><strong>Grid</strong><span id="inspector-total"></span></div>
        <div id="map-blocks" class="addition-blocks" role="group" aria-label="Launch grid by block"></div>
        <p id="map-counts" class="foundation-stat"></p>
      </div>
    </div>
    <figcaption>${diagnostics?"Select a thread or array column to follow its work. Arrow keys move between tiles. ":""}The grid shows logical work, not physical GPU cores.</figcaption>
  </figure>
  ${diagnostics ? `<div id="map-array" class="logical-tiles addition-lanes" role="group" aria-label="Array positions and their owning threads"></div>` : `<table id="map-array" class="fixed-addition-table" aria-label="Thread-to-array mapping in the fixed example">
    <thead><tr><th scope="col">Array index</th><th scope="col">0</th><th scope="col">1</th><th scope="col">2</th></tr></thead>
    <tbody><tr><th scope="row">Global thread</th><td>0</td><td>1</td><td>2</td></tr>
    <tr><th scope="row"><code>a</code></th><td>1</td><td>2</td><td>3</td></tr>
    <tr><th scope="row"><code>b</code></th><td>10</td><td>20</td><td>30</td></tr>
    <tr><th scope="row"><code>out</code> before</th><td>0</td><td>0</td><td>0</td></tr>
    <tr class="fixed-addition-result"><th scope="row"><code>out</code> after</th><td>11</td><td>22</td><td>33</td></tr></tbody></table>`}
  <p><code>cuda.grid(1)</code> gives each launched thread its own number, counted across the whole launch: 0, 1, 2, 3. The kernel stores it in <code>i</code> and uses it as the element index. The count is block number × threads per block + local thread number. <code>n</code> is the array length; <code>if i &lt; n</code> skips numbers outside it.</p>
  ${diagnostics ? `<div id="map-inspection" class="addition-result" aria-live="polite" aria-atomic="true">
    <span id="map-architecture-focus"></span>
    <p id="map-equation"></p>
    <p id="map-guard"></p>
    <p id="map-selected-work"></p>
    <small>Calculated from the open Python, not a simulator result.</small>
  </div>` : `<p>For block 1, local thread 0, <code>i = 1 * 2 + 0 = 2</code>. Global thread 3 has <code>i = 3</code>; <code>3 &lt; 3</code> is false, so it skips the addition.</p>`}
</div>`;

export const inspectorPlacementDetails=(diagnostics=false)=>`<section class="physical-architecture" aria-labelledby="physical-placement-title">
  <h3 id="physical-placement-title">How blocks map to GPU hardware</h3>
  <p>The GPU assigns each block to a <strong>streaming multiprocessor (SM)</strong>, a hardware unit that executes threads. An SM can execute multiple blocks if it has capacity. The thread’s global index does not depend on the SM.</p>
  <figure class="placement-architecture" aria-label="Illustrative physical placements of the logical grid">
    <div class="placement-source"><span>Logical blocks from the launch above</span><div id="inspector-placement-blocks"></div></div>
    <div class="architecture-flow" aria-label="GPU scheduling assigns blocks to streaming multiprocessors"><span aria-hidden="true" class="architecture-arrow">↓</span><span>GPU assigns blocks to SMs</span></div>
    <div id="inspector-placement" class="inspector-placement" aria-label="Illustrative alternative placements of the ${diagnostics?"open launch":"fixed launch"}"></div>
    <figcaption>Illustrative placement, not measured scheduling. Blocks may run at different times; SMs contain CUDA cores. A thread is not a dedicated physical core.</figcaption>
  </figure>
</section>`;

export const inspectorFields=`<div id="inspector-fields">
  <h3 id="inspector-focus-title">Selected thread</h3>
  <p>In one dimension, <code>cuda.blockIdx.x</code> is the block number, <code>cuda.blockDim.x</code> is threads per block, and <code>cuda.threadIdx.x</code> is the local thread number.</p>
  <p><code>i = cuda.blockIdx.x * cuda.blockDim.x + cuda.threadIdx.x</code></p>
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
function blockCard(block,width){return `<div class="inspector-block" data-physical-block="${block}"><strong>Block ${block}</strong><span>${width} logical thread${width===1?'':'s'}</span></div>`;}
function placement(p,grouped){
  const ids=Array.from({length:p.blocks},(_,i)=>i);
  const places=grouped?[ids,[]]:p.blocks===1?[[],ids]:[[ids[0]],ids.slice(1)];
  const title=p.blocks===1?(grouped?'Block on SM A':'Block on SM B'):grouped?'Blocks share an SM':'Blocks on separate SMs';
  return `<div class="inspector-gpu" data-placement="${grouped?'a':'b'}"><strong class="physical-placement-heading">Physical GPU · example ${grouped?'A':'B'}</strong><span class="physical-placement-subtitle">${title}</span><div class="inspector-sms">${places.map((blocks,i)=>`<div class="inspector-sm" data-sm="${i}"><strong>SM ${i===0?'A':'B'}</strong>${blocks.length?blocks.map(i=>blockCard(i,p.width)).join(''):'<span>Other work / idle</span>'}</div>`).join('')}</div></div>`;
}
export function renderInspector(root,p,cell){
  const get=id=>root.querySelector('#'+id);
  const stats=launchStatistics(p);
  const launch=get('inspector-launch'),blockNumber=document.createElement('span'),threadNumber=document.createElement('span');
  blockNumber.className='launch-block-number';blockNumber.textContent=String(p.blocks);
  threadNumber.className='launch-thread-number';threadNumber.textContent=String(p.width);
  launch.replaceChildren(p.launch.slice(0,p.launch.indexOf('[')+1),blockNumber,', ',threadNumber,p.launch.slice(p.launch.indexOf(']')));
  get('inspector-block-count').textContent=String(p.blocks);
  get('inspector-thread-count').textContent=String(p.width);
  get('inspector-block-unit').textContent=p.blocks===1?'block':'blocks';
  get('inspector-thread-unit').textContent=p.width===1?'thread per block':'threads per block';
  get('inspector-total').textContent=`${p.blocks} × ${p.width} = ${stats.launched} thread${stats.launched===1?'':'s'} total`;
  get('map-blocks').style.setProperty('--launch-blocks',p.blocks);
  get('inspector-placement-blocks').innerHTML=Array.from({length:p.blocks},(_,i)=>`<span data-source-block="${i}">Block ${i}</span>`).join('');
  get('inspector-placement').innerHTML=placement(p,true)+(p.blocks>1?placement(p,false):'');

  if(!get('inspector-launch-values'))return;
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
