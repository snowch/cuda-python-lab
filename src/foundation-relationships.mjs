// Foundation diagrams teach the fixed starter's
// relationships; the editor and actual run feedback remain independent.
import {programExcerpt} from './host-program.mjs';

const escapeCode=text=>text.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
// One block per line, so a wrapped line hangs under its own indent; the text stays unchanged.
const excerptLines=text=>text.split('\n').map((line,i,all)=>{const indent=line.match(/^ */)[0];return `<span class="rel-line" style="--indent:${indent.length}">${indent?`<span class="rel-indent">${indent}</span>`:''}${escapeCode(line.slice(indent.length))}${i<all.length-1?'<span class="rel-nl">\n</span>':''}</span>`;}).join('');
// Each explanation and its smallest accurate source excerpt form one reading unit.
export const anchoredSource=(program,pairs,heading='Read the CUDA lines')=>`<section class="rel-source" aria-label="Worked source excerpts"><h3>${heading}</h3><p class="rel-source-note">Fixed starter excerpts · the full editable program follows.</p><dl>${pairs.map(([from,through,explanation])=>`<div class="rel-source-pair"><dt><pre><code>${excerptLines(programExcerpt(program,{from,through}))}</code></pre></dt><dd>${explanation}</dd></div>`).join('')}</dl></section>`;
const arrow=(kind,row,label,direction='right')=>`<div class="rel-link ${kind} ${direction}" style="grid-row:${row}" aria-label="${label}"><span>${label}</span><i class="rel-shaft" aria-hidden="true"></i></div>`;

export const hostDevice = starter => `<section class="first-value-walkthrough relationship-example" aria-labelledby="trace-title">
  <h2 id="trace-title">Where code runs and data live</h2>
  <p>The host copies its array to the device, one GPU thread changes the device copy, and the host copies the result back into a new array.</p>
  <figure class="rel-figure">
    <div class="rel-host-device" role="img" aria-label="Fixed example. CPU host launches one GPU thread. The original host array out_host contains zero; copying it creates a separate device array out. The thread writes 42 to out. Copying the result back creates a third array result containing 42. The value of out_host after the run is left as a question.">
      <div class="rel-domain host" aria-hidden="true"></div><div class="rel-domain device" aria-hidden="true"></div>
      <strong class="rel-domain-title host">CPU <small>Host</small></strong>
      <strong class="rel-domain-title device">GPU <small>Device</small></strong>
      <div class="rel-entity host" style="grid-row:3">Python</div>
      ${arrow('launch-transfer',3,'Launch')}
      <div class="rel-entity device" style="grid-row:3">One thread<small>Runs kernel</small></div>
      <div class="rel-write device" style="grid-row:4"><span aria-hidden="true">↓</span> Write 42</div>
      <div class="rel-memory host" aria-hidden="true"></div><div class="rel-memory device" aria-hidden="true"></div>
      <strong class="rel-memory-title host">Host memory</strong>
      <strong class="rel-memory-title device">Device memory <small>One array: <code>out</code></small></strong>
      <div class="rel-array host" style="grid-row:6"><code>out_host</code><strong>[0.0]</strong><small>After: ?</small></div>
      ${arrow('data-transfer',6,'Copy data')}
      <div class="rel-array device" style="grid-row:6"><small>Before</small><strong>[0.0]</strong></div>
      <div class="rel-array host" style="grid-row:7"><code>result</code><strong>[42.0]</strong></div>
      ${arrow('data-transfer',7,'Copy back','left')}
      <div class="rel-array device" style="grid-row:7"><small>After</small><strong>[42.0]</strong></div>
    </div>
    <figcaption>Fixed starter · arrows show connections, not execution order or recorded hardware activity.</figcaption>
  </figure>
  ${anchoredSource(starter,[
    ['from numba_cuda_mlir import cuda','out[0] = 42','The CUDA Python library supplies the CUDA tools. Its decorator marks this function as a GPU kernel. One thread writes 42 into the device array.'],
    ['import numpy as np','out = cuda.to_device(out_host)','<code>main()</code> makes its own imports, so the host code stands alone. NumPy creates the original CPU array: one value with <code>dtype=np.float32</code>, a four-byte decimal number, which is why 42 later prints as 42.0. The CUDA call creates a separate device copy.'],
    ['kernel[1, 1](out)','kernel[1, 1](out)','The launch brackets specify one block (a group of threads) with one thread. The argument is the device array.'],
    ['result = out.copy_to_host()','print("out =", result.tolist())','The copy waits for the device result and returns a new CPU array. <code>tolist()</code> turns it into a plain Python list for printing.']
  ])}
</section>`;

const vals=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const cell=(val,cls='')=>`<td${cls?' class="'+cls+'"':''}>${val}</td>`;
const block=(i)=>`<span class="rel-placement-block">Block ${i}</span>`;

export const vectorRelationships = starter => `<section class="value-trace thread-map relationship-example" aria-labelledby="trace-title">
  <header><h2 id="trace-title">Three additions with four threads</h2>
    <p>A <strong>block</strong> groups threads; the <strong>grid</strong> contains all the blocks in a launch. Here two blocks each contain two threads. Local thread numbers restart at zero in each block; the global index counts across blocks. Each of the first three threads adds the values at its assigned array position.</p></header>
  <figure class="rel-figure vector-rel-figure">
    <div class="rel-launch"><strong>CPU</strong> 2 blocks × 2 threads per block</div>
    <div class="rel-launch-down"><span aria-hidden="true">↓</span> Launch</div>
    <table class="rel-thread-map" aria-label="Logical grid and array positions in the fixed example. Each column follows one thread to its array element.">
      <colgroup><col class="rel-label-col"></colgroup><colgroup span="2"></colgroup><colgroup span="2"></colgroup>
      <thead>
        <tr class="rel-grid-title"><th colspan="5">GPU · Grid (2 blocks × 2 threads per block = 4 threads)</th></tr>
        <tr class="rel-block-row"><th scope="row">Block</th><th scope="colgroup" colspan="2">Block 0</th><th scope="colgroup" colspan="2">Block 1</th></tr>
        <tr class="rel-local-row"><th scope="row">Local thread</th>${vals(4,i=>cell(i%2))}</tr>
        <tr class="rel-global-row"><th scope="row">Global index</th>${vals(4,i=>`<th scope="col" class="${i===3?'rel-skipped':''}">${i}</th>`)}</tr>
      </thead>
      <tbody>
        <tr class="rel-array-index-row"><th scope="row">Array index</th>${vals(3,i=>cell(i))}<td class="rel-skipped" rowspan="5"><strong>Skip</strong><small>No element</small></td></tr>
        <tr><th scope="row"><code>a</code></th>${vals(3,i=>cell(i+1))}</tr>
        <tr><th scope="row"><code>b</code></th>${vals(3,i=>cell((i+1)*10))}</tr>
        <tr><th scope="row"><code>out</code> before</th>${vals(3,()=>cell(0))}</tr>
        <tr class="rel-output-row"><th scope="row"><code>out</code> after</th>${vals(3,i=>cell((i+1)*11))}</tr>
      </tbody>
    </table>
    <figcaption>Fixed starter · follow one column from thread to output. Three threads write; the fourth skips. This is logical work, not a map of physical GPU cores.</figcaption>
  </figure>
  ${anchoredSource(starter,[
    ['kernel[2, 2](a, b, out, 3)','kernel[2, 2](a, b, out, 3)','In the host launch, 2 × 2 means two blocks of two threads. The final argument is the array length (3).'],
    ['i = cuda.grid(1)','i = cuda.grid(1)','Each launched thread gets its own number from cuda.grid(1), counted across the whole launch: 0, 1, 2, 3. The kernel stores it in i and uses it as the element index. The count is block number × threads per block + local thread number; for block 1, local thread 0, that is 1 × 2 + 0 = 2.'],
    ['if i < n:','out[i] = a[i] + b[i]','The array length is n. Only indices below 3 are valid. Thread 3 skips the addition; the first three threads write their own positions.']
  ])}
  <details class="rel-hardware"><summary>Optional: where blocks run on the GPU</summary>
  <p>A <strong>streaming multiprocessor (SM)</strong> is a hardware unit that executes threads. Each block runs on one SM; multiple blocks may share it if resources allow.</p>
  <figure class="rel-figure">
    <table class="rel-placement" aria-label="Two possible placements of the same logical blocks on two physical streaming multiprocessors">
      <colgroup><col class="rel-label-col"><col span="2"></colgroup>
      <thead><tr><th scope="col">Placement</th><th scope="col">SM A</th><th scope="col">SM B</th></tr></thead>
      <tbody><tr><th scope="row">Together</th><td>${block(0)}${block(1)}</td><td class="rel-idle">Other work or idle</td></tr>
      <tr><th scope="row">Separate</th><td>${block(0)}</td><td>${block(1)}</td></tr></tbody>
    </table>
    <figcaption>Illustrative alternatives, not measured scheduling. The global indices stay the same. Blocks may run at different times; a logical thread is not a dedicated physical CUDA core.</figcaption>
  </figure>
  </details>
</section>`;

export const strideRelationships = starter => `<section class="value-trace stride-map relationship-example" aria-labelledby="trace-title">
  <header><h2 id="trace-title">One thread, several indices</h2>
    <p>A loop lets a thread cover several elements: start at its global index and advance by a <strong>stride</strong>, the jump to the next index.</p>
    <p>The <strong>grid stride</strong> is the total number of threads in the launch. Each thread starts at a different index but takes the same step. The <code>.x</code> in <code>cuda.gridDim.x</code> and <code>cuda.blockDim.x</code> names the first dimension; later lessons add <code>.y</code> for a second.</p>
  </header>
  <figure class="rel-figure">
    <div class="rel-launch"><strong>CPU</strong> <code>kernel[2, 2]</code></div>
    <div class="rel-launch-down"><span aria-hidden="true">↓</span> Launch</div>
    <div class="rel-hierarchy" role="img" aria-label="The launch kernel[2, 2] sets the two values the kernel reads. The grid holds 2 blocks, so cuda.gridDim.x is 2. Each block holds 2 threads, so cuda.blockDim.x is 2. Their product, 2 × 2, is 4 threads total, and that total is the grid stride.">
      <div class="rel-hierarchy-grid">
        <strong>Grid · 2 blocks <small><code>cuda.gridDim.x</code> = 2</small></strong>
        <div class="rel-hierarchy-blocks">
          <div class="rel-hierarchy-block"><strong>Block 0 <small><code>cuda.blockDim.x</code> = 2 · threads per block</small></strong><div class="rel-hierarchy-threads"><span>Thread 0</span><span>Thread 1</span></div></div>
          <div class="rel-hierarchy-block"><strong>Block 1 <small><code>cuda.blockDim.x</code> = 2 · threads per block</small></strong><div class="rel-hierarchy-threads"><span>Thread 0</span><span>Thread 1</span></div></div>
        </div>
      </div>
      <div class="rel-hierarchy-total">2 × 2 = <strong>4 threads total</strong> = the grid stride</div>
    </div>
    <figcaption>Fixed starter · the first bracket number sets the block count, the second the threads per block. Every thread reads the same two values, unlike its per-thread global index.</figcaption>
  </figure>
  <figure class="rel-figure">
    <div class="rel-stride-header"><strong>9 elements</strong> · 2 blocks × 2 threads per block = <strong>stride 4</strong></div>
    <table class="rel-stride" aria-label="Grid-stride index paths. Each column contains the indices visited by one thread; rows are loop iterations for that thread, not synchronized time steps.">
      <thead><tr>${vals(4,i=>`<th scope="col">Thread ${i}</th>`)}</tr></thead>
      <tbody>${vals(3,row=>`<tr>${vals(4,i=>{const index=row*4+i;return `<td data-index="${index}" class="${index>=9?'rel-stop':''}">${row?'<span aria-hidden="true" class="rel-stride-down">↓</span>':''}<strong>${index}</strong>${index>=9?'<small>Stop</small>':''}</td>`;})}</tr>`)}</tbody>
    </table>
    <figcaption>Fixed starter · read down each thread’s path. Rows are not simultaneous rounds. All nine valid indices have one owner.</figcaption>
  </figure>
  ${anchoredSource(starter,[
    ['first = cuda.grid(1)','stride = cuda.gridDim.x * cuda.blockDim.x','The first line gets this thread’s global index. The second multiplies the number of blocks (grid dimension in x) by the threads per block (block dimension in x). Here the product is 4.'],
    ['for i in range(first, n, stride):','out[i] = values[i] * 2','Start at the global index and advance by 4 while the index is less than the length n (9). Thread 0 stops at 12 because 12 ≥ 9. The inputs are 1 through 9; each visit writes twice its input.']
  ])}
</section>`;
