// Worked comparisons, not configuration dashboards. Each optional investigation
// uses a fixed scenario and one real editable program with local evidence.
import {transposeWarp,sectors,laneAccesses} from './coalescing-model.mjs';
import {traceState,chromeTrace} from './execution-trace.mjs';
import {ptxEvidence} from './divergence-model.mjs';
import {memoryReviewMount} from './memory-execution-review.mjs';

export const investigationDefault={transfers:1,coalescing:1,divergence:0};
export const investigationTitle={
  transfers:['Investigate repeated transfers','Compare two ways of running the same kernel twice.'],
  coalescing:['Investigate sector boundaries','See why consecutive addresses can cross an aligned sector boundary.'],
  divergence:['Investigate warp paths','Connect source-level lane masks to the actual compiled instructions.']
};
export const investigationTakeaway={
  transfers:'Keeping unchanged arrays on the device avoids repeated copy requests. Count requested payload separately from kernel launches and physical GPU traffic.',
  coalescing:'Count sectors from addresses, not the number of active lanes. Even consecutive addresses can cross an aligned boundary.',
  divergence:'Lane masks describe which source paths each warp takes. The compiled instructions can implement the condition using branches or predicates; neither establishes native execution time.'
};
const escape=s=>s.replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
const code=s=>`<pre class="memory-snippet"><code>${escape(s)}</code></pre>`;
const indent=s=>s.split('\n').map(line=>'    '+line).join('\n');
const launchLine=program=>program.split('\n').find(x=>x.trim().startsWith('kernel[')).trim();
const countLine='print(np.count_nonzero(result[:32] < 0), np.count_nonzero(result[32:] < 0))';
const rows=(entries)=>entries.map(([label,...values])=>`<tr><th scope="row">${label}</th>${values.map(v=>`<td>${v}</td>`).join('')}</tr>`).join('');
const table=(label,head,body)=>`<table class="mem-investigation-table" aria-label="${label}"><thead><tr>${head.map(h=>`<th scope="col">${h}</th>`).join('')}</tr></thead><tbody>${rows(body)}</tbody></table>`;
export const transferTail=(program,every=false)=>{
  const launch=launchLine(program);
  return [launch,...(every?['result = out.copy_to_host()','x.copy_to_device(x_host)','y.copy_to_device(y_host)']:[]),launch,'result = out.copy_to_host()','print("out =", result.tolist())','return result'].join('\n');
};
export function investigationWorked(slug,program){
  if(slug==='transfers')return `<section class="memory-worked relationship-example" aria-labelledby="memory-title">
    <h2 id="memory-title">Same launches, different copies</h2>
    <p>Eight float32 values occupy 32 bytes in each array. Both launches run the same kernel on the same inputs and replace every output. Only the final result is needed on the CPU.</p>
    <figure class="mem-policy-figure" aria-label="Two identical launches with data kept on the GPU versus copies before and after each launch">
      <div class="mem-arrangement"><h3>Keep data on GPU</h3><div class="mem-policy-copy">Copy x, y → GPU<br><strong>64 B</strong></div><div class="mem-policy-run">Launch 1</div><div class="mem-policy-gap">No copies</div><div class="mem-policy-run">Launch 2</div><div class="mem-policy-copy">Copy result → CPU<br><strong>32 B</strong></div></div>
      <div class="mem-arrangement"><h3>Copy every time</h3><div class="mem-policy-copy">Copy x, y → GPU<br><strong>64 B</strong></div><div class="mem-policy-run">Launch 1</div><div class="mem-policy-copy">Result → CPU · 32 B<br>x, y → GPU · 64 B</div><div class="mem-policy-run">Launch 2</div><div class="mem-policy-copy">Copy result → CPU<br><strong>32 B</strong></div></div>
      <figcaption>Each launch still reads 16 values and writes eight. The requested copy payload differs, not the kernel's computation.</figcaption>
    </figure>
    <p>The first upload creates the input arrays on the GPU. To copy into an existing device array, use the call shown below.</p>
    ${code('x.copy_to_device(x_host)')}
    <p>This updates the existing device buffer rather than allocating another array. Copying unchanged inputs again is unnecessary here.</p>
  </section>`;
  if(slug==='coalescing'){
    const lanes=transposeWarp({rows:5,cols:13,width:8,height:4,blockX:1,blockY:1}).slice(0,8);
    const used=lanes.filter(l=>l.active),read=sectors(used.map(l=>l.read)),write=sectors(used.map(l=>l.write));
    return `<section class="memory-worked relationship-example" aria-labelledby="memory-title">
      <h2 id="memory-title">Five neighboring lanes, two read sectors</h2>
      <p>Input: 5 rows × 13 columns. The output has 13 rows × 5 columns. Block (1, 1) has eight threads across x and four along y. Its first row maps to input row 4, columns 8–15. Only columns 8–12 are valid.</p>
      <figure class="mem-edge-figure" aria-label="Block 1, 1 first eight lanes mapped to input columns 8 through 15">
        ${table('Fixed edge block address calculation',['Lane','Input col','Read word → sector','Write word → sector'],lanes.map(l=>[l.lane,l.col,l.active?`${l.read.word} → <strong class="mem-sector-number s${l.read.sector%2}">${l.read.sector}</strong>`:'—',l.active?`${l.write.word} → <strong class="mem-sector-number s${l.write.sector%2}">${l.write.sector}</strong>`:'—']))}
        <figcaption>Five valid accesses; lanes 5–7 fail the column guard. The other 24 lanes of the warp fail the row guard. With aligned arrays the reads touch sectors ${read.join(' and ')}; writes touch ${write.join(', ')}. Sector numbers are relative to each array.</figcaption>
      </figure>
      <p>Words 60–63 are in sector 7; word 64 is in sector 8. This contiguous five-word range crosses a boundary. The transpose writes to different output rows.</p>
      <h3>Alignment and stride</h3>
      <p>Compare eight lanes reading 4-byte words. Stride is the distance in words between consecutive lanes. The base offset is measured from a 32-byte boundary.</p>
      ${table('Calculated sectors for eight active lanes',['Stride (words)','Aligned base','Base +4 B'],[1,2,4,8,32].map(stride=>[stride,sectors(laneAccesses(8,stride,0)).length,sectors(laneAccesses(8,stride,4)).length]))}
      <p class="editor-note">These are calculated distinct sector counts. Actual GPU transactions and caching depend on compiled code and hardware.</p>
      <h3>Calculate a new case</h3>
      ${code('word = row * columns + col\nsector = (base + 4 * word) // 32')}
      <p>For independent exploration, substitute any valid row, column, row length and base. Count distinct sector numbers for the lanes.</p>
    </section>`;
  }
  return `<section class="memory-worked relationship-example" aria-labelledby="memory-title">
    <h2 id="memory-title">A mask identifies lanes taking a path</h2>
    <p>A mask has one bit per lane. Read these strings left to right from lane 0 to lane 31. A 1 marks a lane that takes the negative path. The other path uses the complementary mask because all lanes are active in this example.</p>
    ${table('Negative-path masks for two arrangements',['Arrangement','Block 0','Block 1'],[
      ['Alternating signs','<code>10101010<br>10101010<br>10101010<br>10101010</code>','<code>10101010<br>10101010<br>10101010<br>10101010</code>'],
      ['Grouped signs','<code>11111111<br>11111111<br>11111111<br>11111111</code>','<code>00000000<br>00000000<br>00000000<br>00000000</code>']
    ])}
    <p>Both arrangements contain 32 negative values; the masks differ in each warp. They describe paths through the source, not observed instruction scheduling.</p>
    <h3>What does the compiler emit?</h3>
    <p>PTX describes GPU instructions. A branch changes control flow; a predicated instruction executes only when its condition holds. A bounds check can also produce either kind of instruction. Inspect the actual emitted instructions after running, but do not infer native scheduling or timing from this functional simulator.</p>
  </section>`;
}
export function investigationPractical(slug,program){
  if(slug==='transfers')return `<ol class="memory-exercises"><li><strong>Keep the arrays on the GPU.</strong><p>In main(), replace the lines from the first kernel launch through return result with the indented code below. Predict the number and bytes of copy requests, then Run.</p>${code(indent(transferTail(program,false)))}</li><li><strong>Repeat the copies.</strong><p>Insert these three lines between the two launches, with the same indentation. Predict which request counts change, then Run.</p>${code(indent('result = out.copy_to_host()\nx.copy_to_device(x_host)\ny.copy_to_device(y_host)'))}<p>Compare the final array and observed request counts. What would happen with a third launch if the copies remained outside the repeated work?</p></li></ol>`;
  if(slug==='coalescing')return `<ol class="memory-exercises"><li><strong>Check the narrow transpose.</strong><p>In main(), replace the array print with the line below. Predict the five values that move from the input row 4, columns 8–12 to the output column 4. Run.</p>${code('print(result[8:13, 4])')}</li><li><strong>Calculate a different row.</strong><p>Use the address formula above for input row 3, columns 8–12. How many sectors cover these reads? Does the printed transpose alone establish the number of memory transactions?</p></li></ol>`;
  return `<ol class="memory-exercises"><li><strong>Inspect the compiled condition.</strong><p>Run the program. In the Console, read the actual predicate and branch instruction excerpt. These instructions include bounds checks; a branch line alone does not prove how the sign condition is implemented.</p></li><li><strong>Change only the input order.</strong><p>In main(), add <code>values_host.sort()</code> immediately before the device copy if it is absent, or remove it if it is present. Keep the kernel unchanged. Predict which source paths change and whether new kernel code is needed. Run and compare the emitted instruction lines.</p><p>To print the two path counts rather than the full array, replace the existing array print with this line:</p>${code(countLine)}</li></ol>`;
}
export function investigationConsole(slug){
  if(slug==='transfers')return `<section id="copy-observation" hidden class="memory-observation"><h3>Recorded copy requests</h3><p id="copy-observed-values"></p><p class="editor-note">Counts and requested bytes from the actual browser worker record, not physical GPU transfers or GPU time.</p><button class="button" type="button" id="copy-trace-export">Download trace JSON</button><p class="editor-note" id="copy-trace-status" role="status"></p></section>`;
  if(slug==='divergence')return `<section id="memory-ptx-observation" class="memory-observation" hidden><h3>Emitted predicate and branch lines</h3><pre tabindex="0" id="memory-ptx-lines" aria-label="Actual compiled instruction excerpt"></pre><p class="editor-note">From this exact run. Bounds checks can generate these instructions too; not a trace of active lanes or native GPU timing.</p></section>`;
  return '';
}
export function mountMemoryInvestigation(options){
  const {slug,find,source,fixture,runState}=options;
  const base=memoryReviewMount(options);
  let currentTrace,traceId;
  function update(){
    base.update();
    const state=runState(),codeText=source(),f=fixture();
    const valid=!state.busy&&!state.failure&&!state.cancelled&&!state.result?.error&&state.result?.source===codeText&&state.result.caseId===f.id&&state.result.status==='Ran in GPGPU-Sim.';
    find('prediction-prompt').textContent={
      transfers:'Predict copy-to-device and copy-to-host request counts and bytes for this program. Will the final values change?',
      coalescing:'Predict the five printed values and how many read sectors contain them.',
      divergence:'Which source masks should change when the input order changes? Will the sign condition need different compiled instructions?'
    }[slug];
    if(slug==='transfers'){
      const {trace}=traceState(state,codeText,f.id);
      currentTrace=trace?.complete&&trace.status==='completed'?trace:null;
      const panel=find('copy-observation');panel.hidden=!currentTrace;
      if(traceId!==currentTrace?.runId){traceId=currentTrace?.runId;find('copy-trace-status').textContent='';}
      if(currentTrace){
        const events=currentTrace.events;
        const uploads=events.filter(e=>['toDevice','uploadRequest'].includes(e.kind));
        const downloads=events.filter(e=>e.kind==='readRequest');
        const launches=events.filter(e=>e.kind==='launch');
        const bytes=es=>es.reduce((a,e)=>a+e.bytes,0);
        find('copy-observed-values').textContent=`${launches.length} launches · ${uploads.length} host-to-device request${uploads.length===1?"":"s"} (${bytes(uploads)} B) · ${downloads.length} device-to-host request${downloads.length===1?"":"s"} (${bytes(downloads)} B). Total requested payload: ${bytes(uploads)+bytes(downloads)} B.`;
      }
    }else if(slug==='coalescing'&&valid&&codeText===options.starter().replace('print("out =", result.tolist())','print(result[8:13, 4])')){
      const note=find('memory-observed');
      note.hidden=false;note.textContent=state.result.output.trim()==='[61. 62. 63. 64. 65.]'?'The printed values match the five input positions at the edge. This checks results, not physical memory traffic.':'The printed values differ from the fixed narrow-case reference; inspect the result.';
    }else if(slug==='divergence'){
      const excerpt=valid?ptxEvidence(state.result.ptx??''):[];
      find('memory-ptx-observation').hidden=!excerpt.length;
      find('memory-ptx-lines').textContent=excerpt.join('\n');
    }
  }
  if(slug==='transfers')find('copy-trace-export').onclick=async()=>{
    if(!currentTrace)return;
    const trace=currentTrace,text=source();
    try{
      const file=await chromeTrace(trace,text);
      if(trace!==currentTrace)return;
      const url=URL.createObjectURL(new Blob([JSON.stringify(file,null,2)],{type:'application/json'}));
      const link=document.createElement('a');link.href=url;link.download='cuda-copy-trace.json';document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(url),60000);
      find('copy-trace-status').textContent='Recorded trace exported.';
    }catch{find('copy-trace-status').textContent='Could not export the current trace.';}
  };
  update();return {update};
}

export function investigationNotebookPlan(slug,program,lesson){
  const instructions={
    transfers:`1. Keep the arrays on the GPU: replace the first launch through return result in main() with the following lines (maintain the indentation in main()).

\`\`\`python
${indent(transferTail(program,false))}
\`\`\`

2. Repeat the copies: insert the three lines below between the two launches. Predict requested copy counts and payload; compare the final array after both runs. On native hardware use a profiler if you need measured transfers; NumPy array size is not a bus measurement.

\`\`\`python
    result = out.copy_to_host()
    x.copy_to_device(x_host)
    y.copy_to_device(y_host)
\`\`\``,
    coalescing:`1. With the 5 × 13 input, replace the array print with \`print(result[8:13, 4])\`. Predict the five values. Run.
2. Calculate word offsets for row 3, columns 8–12, using \`word = row * columns + col\` and \`sector = (base + 4 * word) // 32\`. Assume a sector-aligned base. Compare with row 4. The printed program verifies values, not sector counts.`,
    divergence:`1. Run the authored kernel. Its source uses a sign condition; inspect the compiled instructions in the optional native investigation.
2. Add or remove \`values_host.sort()\` before the device copy. Keep the kernel unchanged. To print both negative output counts, replace the array print with:

\`\`\`python
${countLine}
\`\`\`

Predict the two counts and which warps contain both source paths. Compiled code is not a measured mask or time trace.`
  }[slug];
  return {title:investigationTitle[slug][0],summary:investigationTitle[slug][1],instructions,takeaway:investigationTakeaway[slug],native:(slug==="transfers"?"For later study, after learning streams. ":slug==="coalescing"?"For later study, after learning tiled transpose and profiling. ":"")+lesson.native};
}
