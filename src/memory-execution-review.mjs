// Chapter 2: fixed conceptual relationships independent of editable work.
import {anchoredSource} from './foundation-relationships.mjs';
import {variant} from './guided-experiments.mjs';
import {transferObservation,supportedTransfers,transferCounts} from './transfer-model.mjs';
import {transposeObservation,transposeReference} from './coalescing-model.mjs';
import {laneMasks,checkDivergence} from './divergence-model.mjs';

export const memoryReviewSlugs=['transfers','coalescing','divergence'];
export const memoryDefault={transfers:1,coalescing:0,divergence:0};
export const memoryTakeaway={
  transfers:'Copy only the data the kernel reads: use to_device for inputs and starting values, and device_array for an output the kernel writes in full. Launching the same kernel again can reuse the device arrays; its reads and writes still happen on every launch.',
  coalescing:'Neighboring lanes can access different memory sectors even when the values are adjacent in the input. Count distinct aligned sectors per instruction, not array values or measured GPU traffic.',
  divergence:'The distribution of paths within each warp matters, not just the total number of negative inputs. Rearranging the same inputs can change mixed warps without changing the computation for any value.'
};
const matchingLine=(program,prefix)=>program.split('\n').find(line=>line.trim().startsWith(prefix)).trim();
const arr=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join('');
const arrow=(label,dir='right')=>`<span class="mem-copy ${dir}"><span>${label}</span><i aria-hidden="true"></i></span>`;
function transfers(program){
  return `<section class="relationship-example memory-worked" aria-labelledby="memory-title">
    <h2 id="memory-title">Copy data once, compute on the device</h2>
    <p>Each array has eight <strong>float32</strong> values (four bytes per value), so one array holds 32 bytes. Each GPU thread reads from both device inputs and writes one output.</p>
    <figure class="mem-transfer-figure" aria-label="Eight-element example: two 32-byte copies to GPU memory, computation on device, and one 32-byte result copy to CPU memory">
      <div class="mem-domain cpu"><h3>CPU <small>Host memory</small></h3><div class="mem-array">x_host<small>32 B</small></div><div class="mem-array">y_host<small>32 B</small></div><div class="mem-compute-gap"></div><div class="mem-array">result<small>32 B</small></div></div>
      <div class="mem-links">${arrow('32 B')}${arrow('32 B')}<span></span>${arrow('32 B','left')}</div>
      <div class="mem-domain gpu"><h3>GPU <small>Device memory</small></h3><div class="mem-array">x<small>32 B</small></div><div class="mem-array">y<small>32 B</small></div><div class="mem-compute">Kernel ↓<small>16 reads · 8 writes</small></div><div class="mem-array">out<small>32 B</small></div></div>
      <figcaption>64 B to device + 32 B back = <strong>96 B copied</strong>. The output allocation reserves space; it copies no data. Reads and writes inside the GPU are separate from these copies. Fixed source-level calculation, not measured traffic.</figcaption>
    </figure>
    ${anchoredSource(program,[
      [matchingLine(program,'out = cuda.device_array'),matchingLine(program,'out = cuda.device_array'),'Earlier lessons made <code>out</code> by copying zeros with <code>cuda.to_device</code>. Here, <code>cuda.device_array</code> only reserves GPU memory: no copy, and no guaranteed starting values. Use <code>to_device</code> when the kernel needs starting values, such as for elements it may leave unwritten. Use <code>device_array</code> when the kernel writes every element, as all eight threads do here; that saves a 32-byte copy.'],
      ['if i < n:','out[i] = alpha * x[i] + y[i]','Eight threads pass the guard; each reads two input values and writes one result. The launch passes alpha as <code>np.float32(2.5)</code>, the same four-byte type as the arrays.'],
      [matchingLine(program,'kernel['),'result = out.copy_to_host()','The launch uses the device arrays. The copy back is separate; a second launch can use the same arrays without another copy.']
    ])}
  </section>`;
}
function coalescing(program){
  return `<section class="relationship-example memory-worked" aria-labelledby="memory-title">
    <h2 id="memory-title">One warp, two address patterns</h2>
    <p>On NVIDIA GPUs, a <strong>warp</strong> has 32 thread positions, called lanes. Lanes of the same warp access memory together when executing an array instruction. A row-major matrix stores each row contiguously, followed by the next row.</p>
    <p>A <strong>sector</strong> covers 32 aligned bytes. One word here is one float32 value (four bytes), so eight words fit in a sector. Assume both arrays start on sector boundaries.</p>
    <figure class="mem-sector-figure" aria-label="First eight lanes of block zero, row zero: the eight input word offsets zero through seven share sector zero; output offsets zero, eight, sixteen, twenty-four, thirty-two, forty, forty-eight, fifty-six occupy eight separate sectors.">
      <p class="mem-lane-name">Lane number</p><div class="mem-lane-row">${arr(8,i=>`<span>${i}</span>`)}</div>
      <div class="mem-addr-panel"><h3>Read across input row 0 <small>8 × 32 input</small></h3><div class="mem-word-row read">${arr(8,i=>`<span>${i}</span>`)}</div><p class="mem-sector-label one">Sector 0 · one sector</p></div>
      <div class="mem-transpose-arrow" aria-hidden="true">↓ Transpose: swap row and column</div>
      <div class="mem-addr-panel"><h3>Write down output column 0 <small>32 × 8 output</small></h3><div class="mem-word-row write">${arr(8,i=>`<span>${8*i}<small>S${i}</small></span>`)}</div><p class="mem-sector-label many">Eight distinct sectors</p></div>
      <figcaption>Numbers are word offsets relative to each array's start. S0–S7 are sector numbers. First eight lanes of block (0, 0); a subset of one 32-lane warp.</figcaption>
    </figure>
    <p>Word offset = row × row length + column. For lane 7 the read is row 0, column 7 → word 7; the write is row 7, column 0 → word 56. Each sector holds eight words, so their sector numbers are 0 and 7.</p>
    <p><strong>Across all 32 lanes:</strong> four read sectors, 32 write sectors. Coalescing groups nearby accesses into fewer sectors; these are calculated address counts, not measured transactions or time. Caching and compiled instructions affect actual traffic.</p>
    ${anchoredSource(program,[
      ['], dtype=np.float32).reshape(8, 32)','], dtype=np.float32).reshape(8, 32)','<code>.reshape(8, 32)</code> arranges the 256 values as 8 rows of 32 columns, indexed <code>[row, col]</code>.'],
      ['out_host = np.zeros((32, 8), dtype=np.float32)','out = cuda.to_device(out_host)','This kernel writes every element, so <code>device_array</code> would work. The output copies zeros instead, so an element missed after an edit prints as 0, not leftover memory. Later lessons do the same.'],
      ['col, row = cuda.grid(2)','out[col, row] = values[row, col]','The two-dimensional grid returns global x and y. We use x as the column and y as the row. The bounds guard skips invalid positions; the assignment swaps row and column.'],
      [matchingLine(program,'kernel['),matchingLine(program,'kernel['),'The first tuple counts blocks and the second threads per block, x before y: one block across and eight down, each block 32 threads wide. The first block covers input row 0.']
    ])}
  </section>`;
}
function warpTiles(grouped,block){
  const negatives=grouped?(block===0?32:0):16;
  return `<div class="mem-warp"><strong>Block ${block}</strong><div class="mem-warp-lanes" aria-label="${negatives} negative and ${32-negatives} nonnegative lanes">${arr(32,i=>`<span class="${(grouped?block===0:i%2===0)?'negative':'positive'}" aria-hidden="true">${(grouped?block===0:i%2===0)?'−':'+'}</span>`)}</div></div>`;
}
function divergence(program){
  return `<section class="relationship-example memory-worked" aria-labelledby="memory-title">
    <h2 id="memory-title">Same values, different warp paths</h2>
    <p>A branch chooses which code to execute. Here negative values are multiplied by 0.25; other values are copied. Each block has one 32-lane warp. <strong>Warp divergence</strong> occurs when lanes in the same warp take different paths.</p>
    <figure class="mem-warp-figure" aria-label="Alternating signs produce two mixed warps. Grouping the same values by sign produces one all-negative warp and one all-nonnegative warp.">
      <p class="mem-sign-key"><span class="negative">− Negative path</span><span class="positive">+ Other path</span></p>
      <div class="mem-arrangement"><h3>Alternating signs</h3>${warpTiles(false,0)}${warpTiles(false,1)}<strong class="mem-mixed">2 mixed warps</strong></div>
      <div class="mem-arrangement"><h3>Grouped by sign</h3>${warpTiles(true,0)}${warpTiles(true,1)}<strong class="mem-uniform">0 mixed warps</strong></div>
      <figcaption>Each tile represents one lane's source-level path. Both arrangements have 32 negative and 32 nonnegative inputs. This is not a trace of executed instructions.</figcaption>
    </figure>
    <p>If paths require different instructions, a mixed warp may execute one path while lanes taking the other path are inactive. A compiler may instead use instructions guarded by the condition. Neither this model nor the printed values measures GPU timing.</p>
    ${anchoredSource(program,[
      ['x = values[i]','out[i] = x','The input sign determines the assignment. Multiplying a negative input by positive 0.25 keeps it negative, so the printed output sign identifies its source path.'],
      [matchingLine(program,'kernel['),matchingLine(program,'kernel['),'Two blocks of 32 threads process the 64 values. Block 0 visits indices 0–31; block 1 visits 32–63.']
    ])}
  </section>`;
}
export function memoryWorked(slug,program){return ({transfers,coalescing,divergence})[slug](program);}
const transferEdits=(starter)=>variant(starter,['bytes']);
const repeated=(starter)=>{const launch=starter.split('\n').find(l=>l.trim().startsWith('kernel['));return transferEdits(starter).replace(launch,'    for launch_index in range(2):\n    '+launch+'\n        print("launch", launch_index, "ran")');};
// Step 3: copy a zero-filled starting array instead of reserving out.
const zeroCopy=program=>{const line=program.split('\n').find(l=>l.trim().startsWith('out = cuda.device_array'));const n=line.match(/device_array\((\d+)/)[1];
  return program.replace(line,`    out_host = np.zeros(${n}, dtype=np.float32)\n    out = cuda.to_device(out_host)`).replace('print(x_host.nbytes, y_host.nbytes, result.nbytes)','print(x_host.nbytes, y_host.nbytes, out_host.nbytes, result.nbytes)');};
const columnOnly=base=>base.replace('print("out =", result.tolist())','print(result[:8, 0])');
const countsOnly=base=>base.replace('print("out =", result.tolist())','print(np.count_nonzero(result[:32] < 0), np.count_nonzero(result[32:] < 0))');
const sorted=(starter)=>countsOnly(starter).replace('    values = cuda.to_device(values_host)','    values_host.sort()\n    values = cuda.to_device(values_host)');
export function memoryPractical(slug){
  const steps={
    transfers:[
      ['Print the copied array sizes.','NumPy’s <code>.nbytes</code> gives an array’s size in bytes. In main(), add this line just before <code>return result</code>, with the same indent:<pre>print(x_host.nbytes, y_host.nbytes, result.nbytes)</pre>Predict the three byte counts and their sum. Run.'],
      ['Launch twice, copy once.','Keep the print. Wrap the existing <code>kernel[…](…)</code> launch line in a loop, so that part of main() reads:<pre>for launch_index in range(2):\n    kernel[…](…)  # existing launch line, indented\n    print("launch", launch_index, "ran")</pre>Predict what the Console prints for each launch and the three byte counts. Run again.'],
      ['Copy a starting array instead.','Replace the <code>out = cuda.device_array(…)</code> line with these two lines, with the same indent:<pre>out_host = np.zeros(8, dtype=np.float32)\nout = cuda.to_device(out_host)</pre>Then add <code>out_host.nbytes</code> to the size print:<pre>print(x_host.nbytes, y_host.nbytes, out_host.nbytes, result.nbytes)</pre>Predict the output values and the total bytes copied. Run again.']
    ],
    coalescing:[
      ['Check the transpose.','In main(), replace the line that prints <code>out =</code> with:<pre>print(result[:8, 0])</pre>The slice takes rows 0–7 of column 0. Predict the eight values that moved from input row 0 to output column 0, then Run.'],
      ['Explain the address grouping.','Calculate the read and write sector numbers for lane 8 (not shown). Why does a correct transpose not prove that its memory accesses are well grouped?']
    ],
    divergence:[
      ['Count the negative outputs per block.','In main(), replace the line that prints <code>out =</code> with the line below. The first slice is block 0’s output, the second is block 1’s. <code>result[:32] &lt; 0</code> is True for each negative entry, and <code>np.count_nonzero</code> counts the Trues. Predict both counts; Run.<pre>print(np.count_nonzero(result[:32] &lt; 0), np.count_nonzero(result[32:] &lt; 0))</pre>'],
      ['Group the same values by sign.','Keep the count print. Add this line just before <code>values_host</code> is copied to the GPU, with the same indent:<pre>values_host.sort()</pre>Sorting places negatives first without changing any value. Predict both counts; Run again. Then explain why no warp stays mixed after sorting.']
    ]
  }[slug];
  return `<ol class="memory-exercises">${steps.map(([title,body])=>`<li><strong>${title}</strong><div>${body}</div></li>`).join('')}</ol>`;
}
// Feedback only for known source, exact current successful run, and independently checked evidence.
export function memoryReviewMount({slug,find,source,starter,fixture,runState}){
  const note=find('memory-observed'),prompt=find('prediction-prompt');
  function update(){
    const code=source(),base=starter(),f=fixture(),{busy,failure,cancelled,result}=runState();
    const questions={
      transfers:'Predict the three array sizes and their sum. Does running the kernel twice change these copied bytes?',
      coalescing:'Which eight values should the column print? Which access pattern touches more sectors?',
      divergence:'Predict the negative output counts for blocks 0 and 1 before and after grouping by sign. Why does grouping change which warps are mixed?'
    };
    prompt.textContent=questions[slug];
    let message='';
    if(!busy&&!failure&&!cancelled&&!result?.error&&result?.source===code&&result.caseId===f.id&&result.status==='Ran in GPGPU-Sim.'){
      if(slug==='transfers'){
        const per=transferCounts(f.scalars.n,1,1),twice=transferCounts(f.scalars.n,2,1);
        const expected=f.buffers.x.values.map((x,i)=>Math.fround(f.scalars.alpha*x+f.buffers.y.values[i]));
        const checked=list=>{let values;try{values=JSON.parse(list.replace(/^out = /,''));}catch{return false;}return list.startsWith('out = ')&&Array.isArray(values)&&values.length===expected.length&&values.every((value,i)=>value===expected[i]);};
        if(code===transferEdits(base)){
          const lines=result.output.trim().split('\n');
          message=checked(lines[0]??'')&&lines[1]===per.bytes+' '+per.bytes+' '+per.bytes&&lines.length===2?
            `The final array matches the kernel formula. The printed sizes are x, y and result: ${per.bytes} bytes each. x and y cross to the device (${per.upload} bytes) and result crosses back (${per.download} bytes), ${per.total} bytes in total. One launch requests ${per.reads} source-level reads and ${per.writes} writes.`:
            'This run differs from the expected final array or printed counts for the prepared source. Compare the exact Console lines with the prediction before interpreting the result.';
        }
        if(code===repeated(base)){
          const lines=result.output.trim().split('\n');
          message=lines[0]==='launch 0 ran'&&lines[1]==='launch 1 ran'&&checked(lines[2]??'')&&lines[3]===per.bytes+' '+per.bytes+' '+per.bytes&&lines.length===4?
            `Both launches print, the output is unchanged, and the three sizes are still ${per.bytes} bytes each. That is the finding: the second launch reuses the same device arrays and copies no extra bytes. Only the kernel’s work doubles: one launch requests ${per.reads} reads and ${per.writes} writes, so two launches request ${twice.reads} reads and ${twice.writes} writes.`:
            'This run differs from the expected Console lines for the prepared source. Compare the launch lines, the output and the three sizes with the prediction.';
        }
        if(code===zeroCopy(transferEdits(base))||code===zeroCopy(repeated(base))){
          const lines=result.output.trim().split('\n'),loop=code===zeroCopy(repeated(base)),launches=loop?['launch 0 ran','launch 1 ran']:[];
          const four=[per.bytes,per.bytes,per.bytes,per.bytes].join(' ');
          message=launches.every((l,i)=>lines[i]===l)&&checked(lines[launches.length]??'')&&lines[launches.length+1]===four&&lines.length===launches.length+2?
            `The output is unchanged: every thread passes the guard and overwrites its zero. The copies are not: x, y and out_host now cross to the device (${3*per.bytes} bytes) and result crosses back (${per.bytes} bytes), ${4*per.bytes} bytes in total, ${per.bytes} more than with device_array. The starting zeros were copied but never read.`:
            'This run differs from the expected Console lines for the prepared source. Compare the output and the four sizes with the prediction.';
        }
        const program=supportedTransfers(base,f).get(code);
        if(!message&&program)message=transferObservation(program,result.output,f).replace("affine calculation","kernel formula");
      }else if(slug==='coalescing'){
        if(code===base||code===variant(base,['column']))message=transposeObservation(result.output,f.scalars.rows,f.scalars.cols,code!==base);
        else if(code===columnOnly(base)){
          const expected=transposeReference(f.scalars.rows,f.scalars.cols).slice(0,8).map(row=>row[0]);
          let actual;try{actual=result.output.trim().slice(1,-1).trim().split(/\s+/).map(Number);}catch{}
          message=JSON.stringify(actual)===JSON.stringify(expected)&&/^\[[\d.\s]+\]$/.test(result.output.trim())?
            'The printed column matches the first eight input values. This verifies those values, not the calculated sector counts.':'The printed column differs from the expected eight values; check the Console.';
        }
      }else {
        const counted=variant(base,['counts']);
        const values=code===sorted(base)?[...f.buffers.values.values].sort((a,b)=>a-b):f.buffers.values.values;
        if([base,counted,countsOnly(base),sorted(base)].includes(code)){
          const m=laneMasks(values);
          const verified=code===countsOnly(base)||code===sorted(base)?result.output.trim()===m.warps.map(w=>w.negative).join(' '):checkDivergence(result.output,values,code!==base);
          message=verified?
            (code===base?'The array matches the per-element reference. Replace the array print with the count print to compare the warps.':`Block 0 has ${m.warps[0].negative} negative outputs; Block 1 has ${m.warps[1].negative}. The source-level paths give ${m.mixedWarps} mixed warps${m.mixedWarps?'':': each warp now holds one sign, so all its lanes take the same path'}; no GPU timing is measured.`):
            'The result differs from the independent reference for this exact program. Inspect the printed output.';
        }
      }
    }
    note.hidden=!message;note.textContent=message;
  }
  update();return {update};
}

// Use the established notebook setup/runtime and exact saved-source cell, but
// keep the normal notebook journey aligned with the direct lesson tasks.
export function memoryNotebook(book,{slug,lesson,fixture,source,starter,defaultFixture,plan}){
  const instructions=plan?.instructions??{
    transfers:`1. In main(), add \`print(x_host.nbytes, y_host.nbytes, result.nbytes)\` before \`return result\`. Predict each payload and the sum. Run.
2. Keep the size print. Wrap the existing kernel launch in a loop, so that part of main() reads:

\`\`\`python
for launch_index in range(2):
    kernel[…](…)  # existing launch line, indented
    print("launch", launch_index, "ran")
\`\`\`

Predict what each launch prints and whether the copied bytes and final array change. Run again.
3. Replace the \`out = cuda.device_array(…)\` line with these two lines, with the same indent, and add \`out_host.nbytes\` to the size print:

\`\`\`python
out_host = np.zeros(8, dtype=np.float32)
out = cuda.to_device(out_host)
\`\`\`

\`\`\`python
print(x_host.nbytes, y_host.nbytes, out_host.nbytes, result.nbytes)
\`\`\`

Predict the output values and the total bytes copied. Run again.`,
    coalescing:`1. In main(), replace the line that prints \`out =\` with the following line. Predict the eight values; run.

\`\`\`python
print(result[:8, 0])
\`\`\`

2. For the first eight lanes, compare input word offsets 0–7 with output word offsets 0, 8, …, 56. An aligned 32-byte sector holds eight four-byte words. Calculate the read and write sector numbers for lane 8. Why does a correct transpose not establish efficient address grouping?`,
    divergence:`1. In main(), replace the array print with the following line. Predict the negative output counts for the two blocks; run.

\`\`\`python
print(np.count_nonzero(result[:32] < 0), np.count_nonzero(result[32:] < 0))
\`\`\`

2. Keep the count print. Add this line just before \`values_host\` is copied to the GPU, with the same indent:

\`\`\`python
values_host.sort()
\`\`\`

Predict both counts; run. Then explain why no warp stays mixed after sorting.`
  }[slug];
  const cells=book.cells.slice(0,5);
  const same=fixture.id===defaultFixture.id && source===starter;
  cells[0].source=`# ${plan?.title??lesson.title}\n\n${plan?.summary??lesson.summary}\n\nRun **Set up this notebook** once. Your exported program preserves your open Python exactly. Run or edit the program cell with Shift+Enter. Leave its first line intact; it selects the experiment runner. An intentional custom edit may be labelled unassessed by the authored reference checker: inspect the printed evidence described in the task.\n\n${same?'Follow the steps below.':'To replay the worked example, use the separate starter cell below.'}`;
  cells[3].source=`## Your exported program\n\n${fixture.label}. This cell retains your open editor text. ${same?'Use it for these tasks:\n\n'+instructions:'Predict its printed output before running.'}`;
  if(!same){
    cells.push({cell_type:'markdown',metadata:{},source:`## Replay the worked example\n\n${defaultFixture.label}. The exported program above stays unchanged.\n\n${instructions}`});
    cells.push({...cells[4],metadata:{cuda_lab:{case:defaultFixture.id,task:'starter'}},source:`%%experiment ${slug} ${defaultFixture.id} starter\n${starter}`,execution_count:null,outputs:[]});
  }
  cells.push({cell_type:'markdown',metadata:{},source:`## Key takeaway\n\n${plan?.takeaway??memoryTakeaway[slug]}\n\n### Optional native GPU investigation\n\n${plan?.native??"Run the same edited program on an NVIDIA GPU and compare the printed evidence with the browser. The diagnostic lab provides more advanced comparisons and native profiling."} No browser timing is a native hardware measurement.`});
  book.cells=cells.map((cell,i)=>({...cell,id:slug+'-memory-'+(i+1)}));
  return book;
}
