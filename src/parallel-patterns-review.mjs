// Fixed worked examples for Chapter 3; never derived from unsaved editor state.
import {anchoredSource} from './foundation-relationships.mjs';
export const parallelSlugs=['reduction','histogram','scan'];
export const parallelInvestigationTitle={
  reduction:['Reduce an incomplete block','See how zero padding lets every thread participate in a block barrier.'],
  histogram:['Investigate lost counter updates','Compare an atomic increment with a plain increment in the functional runner.'],
  scan:['Scan weighted values','Find running totals when the inputs are quantities rather than keep flags.']
};
const row=(values,cls='')=>`<div class="pp-row ${cls}">${values.map(v=>`<span>${v}</span>`).join('')}</div>`;
const laneLabels=n=>row(Array.from({length:n},(_,i)=>i),'pp-indices');
const pairRow=(values,d)=>{
  const pairs=values.slice(0,d).map((v,i)=>`<div><small>Lane ${i}</small><span>${v} + ${values[i+d]}</span><strong>${v+values[i+d]}</strong></div>`).join('');
  return `<div class="pp-stage"><h3>Distance ${d}</h3><div class="pp-pairs" style="--pairs:${d}">${pairs}</div></div>`;
};
function reduction(program,investigation){
  const inputs=investigation?[17,18,19,0,0,0,0,0]:[1,2,3,4,5,6,7,8];
  const a=inputs.slice(0,4).map((v,i)=>v+inputs[i+4]),b=a.slice(0,2).map((v,i)=>v+a[i+2]);
  return `<section class="relationship-example memory-worked parallel-worked" aria-labelledby="memory-title">
  <h2 id="memory-title">${investigation?'Every thread participates, even at the end':'Eight values become one partial sum'}</h2>
  <p>A <strong>reduction</strong> combines many values into fewer results. Each block adds its own group of inputs. <strong>Shared memory</strong> is storage shared by threads in one block. Each block gets a separate scratch array indexed by local thread number. A <strong>barrier</strong> makes every thread in the block wait for the others.</p>
  <figure class="pp-figure pp-reduction" aria-label="Eight scratch slots are reduced by adding pairs at distances four, two and one.">
    <h3>${investigation?'Block 2 · three inputs, five zeros':'Block 0 · eight inputs'}</h3>
    <p>Combine slots four positions apart, then two, then one.</p><p class="pp-label">Shared scratch index (lane)</p>${laneLabels(8)}${row(inputs,'pp-values')}
    ${pairRow(inputs,4)}${pairRow(a,2)}${pairRow(b,1)}
    <figcaption>Each box shows the two values added by that lane and the sum it writes. Every thread reaches the barrier between rounds. Lane 0 writes the partial sum. Fixed arithmetic, not a GPU instruction trace.</figcaption>
  </figure>
  ${anchoredSource(program,[['scratch = cuda.shared.array(32, dtype=float32)','cuda.syncthreads()','<code>cuda.shared.array</code> reserves 32 slots of memory shared by the block. Its <code>float32</code> is imported from <code>numba_cuda_mlir.types</code>: the compiler’s name for the same four-byte format as <code>np.float32</code>, used for arrays created inside a kernel. The variable <code>lane</code> is the local thread number. Each thread writes its value to that scratch slot, or zero if outside the input. The barrier makes the writes available before another thread reads.'],['distance = cuda.blockDim.x // 2','distance //= 2','Eight threads start four positions apart. Only the first four lanes add; the barrier sits outside the condition so every thread participates. Halving the distance repeats the process with two, then one active addition.'],['if lane == 0:','out[cuda.blockIdx.x] = scratch[0]','<code>cuda.blockIdx.x</code> is the block’s number, so lane 0 of each block writes that block’s result to its own output slot. The blocks do not share scratch or wait for each other.']],'How the kernel reduces a block')}
  <p>${investigation?'The last block starts with indices 16–18 (values 17–19); the other five lanes contribute zero.':'The same process runs separately for values 9–16 in block 1. Python receives two partial sums, rather than a single sum.'} The starter uses power-of-two block sizes up to 32, the allocated scratch length.</p>
  </section>`;
}
function histogram(program,investigation){
  const routes=investigation?`<div class="pp-routing">${[0,1,2,3].map(i=>`<div><small>Thread ${i}</small><strong>2</strong><span class="pp-down" aria-hidden="true">↓</span></div>`).join('')}</div><div class="pp-shared-counter"><code>counts[2]</code> · one counter receives all four increments</div>`:
    `<div class="pp-routing">${[0,1,2,3].map(i=>`<div><small>Threads ${i}, ${i+4}</small><strong>${i}, ${i}</strong><span class="pp-down" aria-hidden="true">↓</span><code>counts[${i}]</code></div>`).join('')}</div>`;
  return `<section class="relationship-example memory-worked parallel-worked" aria-labelledby="memory-title">
  <h2 id="memory-title">Many threads, one counter array</h2>
  <p>A <strong>histogram</strong> counts inputs in each category. Each integer token (0–3) selects one of four counters in global device memory. An <strong>atomic add</strong> reads, adds and writes as one indivisible update to that counter.</p>
  <figure class="pp-figure" aria-label="Tokens route to counters by category.">
    <h3>${investigation?'First four threads':'First eight threads'}</h3>
    ${routes}
    <p class="pp-label">Counters after all 32 tokens</p>
    ${laneLabels(4)}${row(investigation?[0,0,32,0]:[8,8,8,8],'pp-values')}
    <figcaption>Each token selects a counter by its value, not its thread number. The four counters start at zero.</figcaption>
  </figure>
  ${anchoredSource(program,[['if i < n:','cuda.atomic.add(counts, tokens[i], 1)','Each valid thread reads its token and atomically adds 1 to the selected counter: the arguments are the array, the index and the amount. Tokens and counters use <code>np.int32</code>, whole numbers, because they are categories and counts rather than measurements.']],'Update one counter')}
  <figure class="pp-figure pp-atomic" aria-label="Two increments to one counter either produce two with atomic operations or may produce one with overlapping plain operations.">
    <h3>Two threads increment the same counter</h3>
    <div class="pp-compare"><div><h4>Atomic add</h4><p class="pp-state">0 → 1 → 2</p><p>Thread A: 0 + 1<br>Thread B: 1 + 1</p></div><div><h4>Plain increment</h4><p class="pp-state">0 → 1<br>0 → 1</p><p>Both read 0, both write 1. One update is lost.</p></div></div>
    <figcaption>Illustrative possible ordering, not a recorded schedule. A plain increment may also happen to produce the correct count.</figcaption>
  </figure>
  </section>`;
}
const flags=[1,0,1,1,0,0,1,0];
function scan(program,investigation){
  const input=investigation?program.match(/values_host = np\.array\(\[([\s\S]*?)\], dtype=np.int32\)/)[1].split(',').map(x=>x.trim()).filter(Boolean).map(Number):flags.slice(0,7);
  const n=input.length, padded=[...input,...Array((investigation?16:8)-n).fill(0)];
  let values=[...padded];const stages=[];
  for(let d=1;d<values.length;d*=2){values=values.map((v,i)=>i>=d?v+values[i-d]:v);stages.push([d,values]);}
  // A wide weighted example uses a compact input/result comparison, not a 16-column phone grid.
  const scanFigure=investigation?`<div class="pp-weight-list">${input.map((v,i)=>`<div><small>Index ${i}</small><span>${v}</span><strong>${values[i]}</strong></div>`).join('')}</div>`:
    `<p class="pp-label">Shared index (lane)</p>${laneLabels(8)}<p class="pp-label">Initial values (lane 7 padded with zero)</p>${row(padded)}${stages.map(([d,vs])=>`<p class="pp-label">Distance ${d} · lane 3 ${d===1?'adds 1 + 1':d===2?'adds 2 + 1':'stays 3'}</p>${row(vs,d===4?'pp-values':'')}`).join('')}<p class="pp-label">Destination (kept only)</p>${row(padded.map((v,i)=>i<7&&v?values[i]-1:'—'),'pp-values')}`;
  return `<section class="relationship-example memory-worked parallel-worked" aria-labelledby="memory-title">
  <h2 id="memory-title">${investigation?'Running totals of quantities':'A running total at every position'}</h2>
  <p>An <strong>inclusive scan</strong> adds the input values up to and including the current index. An exclusive scan stops just before it. Unlike a reduction, the scan keeps a result for every input. ${investigation?'This example uses quantities.':'Here 1 is a keep flag and 0 means skip. A kept element’s zero-based destination is its inclusive total minus one. In each round, a lane adds the previous round’s value from a position to its left, at distances 1, 2 and 4.'}</p>
  <figure class="pp-figure pp-scan" aria-label="The scan produces each inclusive running total by combining values at increasing distances.">
    ${investigation?'<h3>Input → inclusive total</h3>':''}${scanFigure}
    <figcaption>${investigation?'Each card gives the input quantity and its inclusive total.':'Lane 3 reads lane 2, then lane 1. At distance 4 there is no earlier lane to read.'} Fixed single-block calculation, not an execution trace. ${investigation?'':'Only kept elements have destinations; the scan calculates positions, not data movement.'}</figcaption>
  </figure>
  ${anchoredSource(program,[['scratch = cuda.shared.array(32, dtype=int32)','cuda.syncthreads()','Each thread in this single block writes its input (or zero outside the input), then waits for the others. Shared scratch holds the running totals; its <code>int32</code>, imported from <code>numba_cuda_mlir.types</code>, is the kernel-side name for whole numbers, matching <code>np.int32</code> on the host.'],['distance = 1','cuda.syncthreads()','Read the old neighbor into a local variable, then wait until all lanes finish reading.'],['if lane >= distance:','distance *= 2','Add the saved value to the lane’s own entry; wait for every write before doubling the distance. Two barriers keep each round separate.'],['if lane < n:','out[lane] = scratch[lane]','Write only the valid input positions. Padded scratch slots do not become outputs.']],'Read, wait, add, wait')}
  ${investigation?'<p>The final total is the sum of the input quantities. This single-block example does not compute a scan across multiple blocks.</p>':'<p>This example scans one block. The padded eighth lane has no output element.</p>'}
  </section>`;
}
export const parallelWorked=(slug,program,investigation)=>({reduction,histogram,scan})[slug](program,investigation);
const tasks={
  reduction:[
    ['Run the two-block reduction.','Predict <code>out[0]</code> and <code>out[1]</code>, then Run. Compare the partial sums with the sum of inputs 1–8 and 9–16.'],
    ['Combine the partial sums on the CPU.','In main(), add <code>print(result.sum())</code> before <code>return result</code>, with the same indent; NumPy’s <code>sum()</code> adds every element of the array. Predict the total, then Run.']
  ],
  histogram:[
    ['Run the balanced input.','Predict the four counters for 32 tokens cycling through 0–3. Run and inspect <code>counts</code>.'],
    ['Send every token to counter 2.','In main(), add this line just before <code>tokens_host</code> is copied to the GPU, with the same indent:<pre>tokens_host.fill(2)</pre>Predict the four counts and their sum, then Run.']
  ],
  scan:[
    ['Run the scan.','Run and compare the seven printed values in <code>out</code> with the final totals in the worked diagram.'],
    ['Print the destinations of kept elements.','In main(), add this line just before <code>return result</code>, with the same indent:<pre>print(result[values_host == 1] - 1)</pre>The Boolean mask selects only the totals for flags equal to 1. Run and compare the four printed positions with the destination row.']
  ]
};
const investigationTasks={
 reduction:[
  ['Run the partial block.','Predict the three block sums for inputs 1–19, then Run. Inspect the third partial sum.'],
  ['Process one fewer input.','In main(), change the launch’s last argument from 19 to 18, so the line reads:<pre>kernel[3, 8](values, out, 18)</pre>The array still contains 19 values, but the kernel only processes the first 18. Predict the third partial sum and Run again.']
 ],
 histogram:[
  ['Run the atomic version.','Predict all four counters for the 32 tokens equal to 2. Run and inspect <code>counts[2]</code>.'],
  ['Compare the plain increment in the functional runner.','In the kernel, replace the <code>cuda.atomic.add</code> line with a plain increment, keeping the same indent:<pre>counts[tokens[i]] += 1</pre>Run several times and compare <code>counts[2]</code> with 32. A correct count does not prove the update is safe. Restore the atomic line and rerun before using native GPU timing.']
 ],
 scan:[
  ['Check the weighted scan.','Predict the final total by adding the 13 input values, then Run and inspect <code>out[12]</code>.'],
  ['Change only the first quantity.','In main(), add this line just before <code>values_host</code> is copied to the GPU, with the same indent:<pre>values_host[0] += 1</pre>Predict which output positions increase, then Run again.']
 ]
};
export function parallelPractical(slug,investigation){return `<ol class="memory-exercises">${(investigation?investigationTasks:tasks)[slug].map(([title,body])=>`<li><strong>${title}</strong><div>${body}</div></li>`).join('')}</ol>`;}
const takeaway={
  reduction:'Each block reduces its own values in shared memory. Every thread must participate in each block barrier. Lane 0 writes one partial result; the CPU can sum the partials, or a later GPU launch can reduce them.',
  histogram:'Use an atomic increment when threads can update the same counter. The expected count is independent of the order in which the atomic updates occur.',
  scan:'A scan produces a running total for each input. With binary keep flags, the inclusive total minus one gives a unique destination for each kept element.'
};
const extraTakeaway={
 reduction:'Out-of-range lanes contribute zero and still reach every barrier. The bounds guard must not prevent them from participating in shared-memory coordination.',
 histogram:'A plain increment is a read, add and write and can lose updates when these operations overlap. A correct count in one functional run does not establish race freedom.',
 scan:'An inclusive scan of quantities retains all prefix sums. Increasing one quantity changes every prefix that includes it. The single-block kernel does not scan across blocks.'
};
export const parallelTakeaway=(slug,investigation)=>(investigation?extraTakeaway:takeaway)[slug];
const addBefore=(s,before,line)=>s.replace(before,'    '+line+'\n'+before);
const editFor=(slug,base,investigation)=>{
 if(slug==='reduction')return investigation?base.replace('kernel[3, 8](values, out, 19)','kernel[3, 8](values, out, 18)'):addBefore(base,'    return result','print(result.sum())');
 if(slug==='histogram')return investigation?base.replace('cuda.atomic.add(counts, tokens[i], 1)','counts[tokens[i]] += 1'):addBefore(base,'    tokens = cuda.to_device(tokens_host)','tokens_host.fill(2)');
 return investigation?addBefore(base,'    values = cuda.to_device(values_host)','values_host[0] += 1'):addBefore(base,'    return result','print(result[values_host == 1] - 1)');
};
export function mountParallel({slug,find,source,starter,fixture,runState,investigation}){
 const note=find('memory-observed'),prompt=find('prediction-prompt');
 const prompts={
  reduction:investigation?'Predict the three partial sums before and after reducing the logical length.':'Predict the two partial sums and their combined total.',
  histogram:investigation?'Predict the atomic counts; record the actual plain-increment counts on each run.':'Predict the four counts before and after sending all tokens to counter 2.',
  scan:investigation?'Predict the final total and which prefixes change after increasing the first quantity.':'How do the final running totals determine the four destinations?'
 };
 function update(){
  prompt.textContent=prompts[slug];const code=source(),base=starter(),f=fixture(),{busy,failure,cancelled,result}=runState();let message='';
  if(!busy&&!failure&&!cancelled&&!result?.error&&result?.source===code&&result.caseId===f.id&&result.status==='Ran in GPGPU-Sim.'&&(code===base||code===editFor(slug,base,investigation))){
   const edited=code!==base, expected=[...f.expected];let extra;
   if(edited&&slug==='reduction'){if(investigation){if(f.scalars.n===19)expected[2]-=19;else {note.hidden=true;return;}}else extra=expected.reduce((a,b)=>a+b,0);}
   if(edited&&slug==='histogram'&&!investigation)expected.splice(0,4,0,0,f.scalars.n,0);
   if(edited&&slug==='scan'&&investigation)for(let i=0;i<expected.length;i++)expected[i]++;
   if(edited&&slug==='scan'&&!investigation)extra=expected.filter((_,i)=>f.buffers.values.values[i]===1).map(v=>v-1);
   const [line,second]=result.output.trim().split('\n');let actual;
   try{actual=JSON.parse(line.slice(line.indexOf(' = ')+3));}catch{}
   if(edited&&slug==='histogram'&&investigation){
    message=Array.isArray(actual)?`The plain increment printed ${actual[2]} for counts[2]. Compare with 32. A correct result only describes this run, not all possible orderings.`:'Inspect the printed counters.';
   }else{
    const match=JSON.stringify(actual)===JSON.stringify(expected) && (extra===undefined|| (Array.isArray(extra)?second?.trim().replace(/\s+/g,' ')===`[${extra.join(' ')}]`:Number(second)===extra));
    if(match)message=slug==='reduction'?`The partial sums match the block sums.${extra!==undefined?' Python’s combined total is '+extra+'.':''}`:slug==='histogram'?`The counters match; the total is ${expected.reduce((a,b)=>a+b,0)}.`:extra!==undefined?'The printed destinations match the kept elements’ positions.':'The printed totals match the inclusive scan.';
    else message='The output differs from the independent reference for this exact program. Inspect the printed values.';
   }
  }
  note.hidden=!message;note.textContent=message;
 }
 update();return {update};
}
const plainText=html=>html.replace(/<pre>([\s\S]*?)<\/pre>/g,'\n\n```python\n$1\n```\n\n').replace(/<code>(.*?)<\/code>/g,'`$1`').replace(/<[^>]+>/g,'');
export function parallelNotebookPlan(slug,lesson,investigation){
 const nativeHistogram=investigation&&slug==='histogram';
 const notebookTasks=nativeHistogram?[
 ['Run the atomic version.','If the exported kernel contains the plain increment, restore <code>cuda.atomic.add(counts, tokens[i], 1)</code> before running. Predict all four counters for 32 tokens equal to 2.'],
 ['Distribute the same number of tokens.','In main(), insert <code>tokens_host[:] = np.arange(32) % 4</code> before <code>tokens = cuda.to_device(tokens_host)</code>, with the same indent. Keep the atomic increment. Predict the four counters and their sum; run.']
 ]:(investigation?investigationTasks:tasks)[slug];
 return {title:investigation?parallelInvestigationTitle[slug][0]:lesson.title,summary:nativeHistogram?'Compare hot and balanced counters on an NVIDIA GPU using atomic increments. If your exported code contains a plain increment, restore the atomic line before running. The plain-increment comparison belongs in the browser.':investigation?parallelInvestigationTitle[slug][1]:lesson.summary,
 instructions:notebookTasks.map(([title,body],i)=>`${i+1}. **${title}** ${plainText(body)}`).join('\n\n'),
 takeaway:parallelTakeaway(slug,investigation),native:slug==='reduction'?'Use the atomic-free, barrier-safe starter or tail edit on compatible NVIDIA hardware. For synchronization diagnostics use the dedicated debugging lesson.':slug==='histogram'?'Use the atomic version on an NVIDIA GPU. For a later timing comparison reset counters before each equally sized launch.':'Run the same single-block scan on an NVIDIA GPU and compare the printed totals.'};
}
