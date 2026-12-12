// Chapter 4: fixed relationships, exact source, and direct Python tasks.
import {anchoredSource} from './foundation-relationships.mjs';
import {lessons} from './course.mjs';
export const reuseSlugs=['tiled-transpose','matmul','softmax'];
export const reuseInvestigationTitle={
 'tiled-transpose':['Compare padded and unpadded tiles','Calculate shared-memory bank addresses; check an incomplete tile.'],
 matmul:['Change one reused value','See how one input value affects an entire output row.'],
 softmax:['Handle wider softmax rows','Follow grid-stride columns and compare shifted and unshifted exponentials.']
};
const fixture=(slug,extra)=>lessons[slug].cases[extra?1:0];
const matrix=(data,cols,active=-1)=>`<div class="rr-matrix" style="--cols:${cols}">${data.map((v,i)=>`<span class="${i===active?'rr-active':''}">${v}</span>`).join('')}</div>`;
const matrixArrow=label=>`<span class="rr-matrix-arrow" role="img" aria-label="${label}">→</span>`;
const arrow=(label)=>`<div class="rr-arrow"><span aria-hidden="true">↓</span> ${label}</div>`;
function tiled(program,extra){
 const vals=[1,2,3,9,10,11,17,18,19],trans=[1,9,17,2,10,18,3,11,19];
 if(!extra)return `<section class="relationship-example memory-worked reuse-worked" aria-labelledby="memory-title"><h2 id="memory-title">Load a row, write a row</h2>
 <p>A <strong>tile</strong> is a small rectangular region of a matrix. A block loads an 8 × 8 tile into shared memory. After a barrier, the threads read it with swapped coordinates and write the transpose. Both loads and stores can then be grouped along rows in global memory.</p>
 <figure class="rr-figure" aria-label="Value 17 starts at input row 2 column 0, goes through shared tile row 2 column 0 and is written to output row 0 column 2.">
 <div class="rr-matrices"><div><h3>Input</h3><small>Top-left 3 × 3</small>${matrix(vals,3,6)}<p>Load by (0, 2)</p></div>
 ${matrixArrow('Load into shared memory')}
 <div><h3>Shared tile</h3><small>Same slots</small>${matrix(vals,3,6)}<p>Wait at barrier</p></div>
 ${matrixArrow('Read with swapped coordinates')}
 <div><h3>Output</h3><small>Top-left 3 × 3</small>${matrix(trans,3,2)}<p>Write by (2, 0)</p></div></div>
 <figcaption>Top-left 3 × 3 subset of the actual 8 × 8 starter. Thread coordinates are (x, y); array indices are [row, column]. Thread (0, 2) loads 17 at input[2, 0]; thread (2, 0) reads tile[2, 0] and writes out[0, 2] after the barrier. Fixed model, not a hardware trace.</figcaption></figure>
 ${anchoredSource(program,[['TILE = 8','TILE_STRIDE = TILE + PADDING','Each shared row gets one unused extra slot, so the 8 × 8 tile is stored in an 8 × 9 array. Shared memory is split into 32 <strong>banks</strong>; threads in a warp that read different words in the same bank must wait for each other, a <strong>bank conflict</strong>. The swapped read below walks down a tile column, and the extra slot moves each row’s start to a different bank.'],['tile = cuda.shared.array((TILE, TILE_STRIDE), dtype=float32)','row = cuda.blockIdx.y * TILE + ty','The shape <code>(TILE, TILE_STRIDE)</code> makes a two-dimensional shared array. In a two-dimensional block each thread has an x and a y local number, and each block has an x and a y block number. The kernel builds its global column and row from them by hand because it needs the block numbers again, swapped, for the output.'],['if row < rows and col < cols:','cuda.syncthreads()','The block and local coordinates identify an input element. Adjacent x coordinates load adjacent columns into shared memory. Every thread reaches the barrier before any reads.'],['out_row = cuda.blockIdx.x * TILE + ty','out_col = cuda.blockIdx.y * TILE + tx','Swap the block coordinates so each output tile goes to its transposed position.'],['if out_row < cols and out_col < rows:','out[out_row, out_col] = tile[tx, ty]','Read the swapped shared coordinates. Adjacent x coordinates write adjacent output columns.']],'Read the shared tile')}
 </section>`;
 const bank=(pad)=>Array.from({length:8},(_,x)=>(x*(8+pad))%32);
 const full=(pad)=>{const counts=Array(32).fill(0);for(let y=0;y<4;y++)for(let x=0;x<8;x++)counts[(x*(8+pad)+y)%32]++;return Math.max(...counts);};
 return `<section class="relationship-example memory-worked reuse-worked" aria-labelledby="memory-title"><h2 id="memory-title">Padding changes the shared-memory addresses</h2>
 <p>Shared memory has independently accessible <strong>banks</strong>. In the model of 32 banks and four-byte words, bank number = word offset modulo 32. An extra unused word at the end of each tile row changes the address pattern, but not the matrix shape.</p>

 <figure class="rr-figure"><h3>First eight lanes · shared read</h3><div class="rr-row">${Array.from({length:8},(_,i)=>`<span>${i}</span>`).join('')}</div>
 ${[0,1].map(p=>`<p class="rr-label">PADDING = ${p} · stride ${8+p} words</p><div class="rr-row">${bank(p).map(v=>`<span class="rr-bank">B${v}</span>`).join('')}</div><p class="rr-small">First eight lanes: ${p===0?2:1} distinct word${p===0?'s':''} per busiest bank. Full warp: ${full(p)}.</p>`).join('')}
 <figcaption>Calculated bank numbers (B0–B31) for the first full tile. Padding improves these eight lanes, but the busiest bank over the full warp still contains two words in both layouts. Different words in the same bank can require additional service steps; these are not measured conflicts or time.</figcaption></figure>
 <figure class="rr-figure"><h3>Why padding can help a wider tile</h3><div class="rr-pass"><p class="rr-label">32-word row stride</p><p>For a 32-lane column read, bank = (lane × 32) % 32 = 0. All 32 distinct words map to bank 0.</p></div><div class="rr-pass"><p class="rr-label">33-word row stride</p><p>Bank = (lane × 33) % 32 = lane. Each lane maps to a different bank.</p></div><figcaption>Separate 32-wide illustration, not the 8-wide runnable kernel. The busiest bank falls from 32 words to one in this model.</figcaption></figure>
 ${anchoredSource(program,[['TILE = 8','TILE_STRIDE = TILE + PADDING','The shared tile has eight rows with either eight or nine words per row. PADDING changes the shared row stride, not the global input or output.'],['out_row = cuda.blockIdx.x * TILE + ty','out[out_row, out_col] = tile[tx, ty]','The first eight lanes in block (0, 0) read tile[x, 0] for x = 0–7. The word offset is x × TILE_STRIDE.']],'Calculate the shared addresses')}
 <p>The 11 × 13 input also has incomplete tiles. The last value, 143 at input[10, 12], appears at output[12, 10]. Both guards restrict global accesses; the barrier remains outside the load guard.</p></section>`;
}
function matmul(program,extra){
 const f=fixture('matmul',extra),{k,n}=f.scalars,a=f.buffers.a.values.slice(0,k),b=Array.from({length:k},(_,i)=>f.buffers.b.values[i*n]),products=a.map((v,i)=>v*b[i]),total=products.reduce((x,y)=>x+y,0);
 const partial=(start)=>products.slice(start,start+4).reduce((x,y)=>x+y,0);
 const bRow=f.buffers.b.values.slice(0,n);
 return `<section class="relationship-example memory-worked reuse-worked" aria-labelledby="memory-title"><h2 id="memory-title">${extra?'One shared value, several output columns':'One output accumulates a row–column dot product'}</h2>
 <p>A matrix product uses a row of A and a column of B. Multiply matching entries and sum them; this is a <strong>dot product</strong>. The inner dimension k is the number of columns of A and rows of B (here ${k}). Each pass uses four inner indices. The shared 4 × 4 tiles let threads reuse inputs for different outputs.</p>
 <figure class="rr-figure"><h3>Thread (0, 0) computes out[0, 0]</h3>
 ${Array.from({length:Math.ceil(k/4)},(_,p)=>{const start=p*4,indices=Array.from({length:4},(_,i)=>start+i);return `<div class="rr-pass"><h4>Pass ${p+1} · inner indices ${start}–${start+3}</h4>
 <p class="rr-label">A row 0</p>${matrix(indices.map(i=>a[i]??'0*'),4)}
 <p class="rr-label">B column 0</p>${matrix(indices.map(i=>b[i]??'0*'),4)}
 <p class="rr-label">Products</p>${matrix(indices.map(i=>products[i]??0),4)}
 <p class="rr-partial">Add ${partial(start)} to the running total.</p></div>`;}).join('')}
 <p class="rr-result">out[0, 0] = ${total}</p>
 <figcaption>${k%4?'* Zero-filled positions beyond the inner dimension k = '+k+'. ':''}The thread accumulates one total across the passes. A block barrier separates loading and use of each pair of tiles.</figcaption></figure>
 <figure class="rr-figure"><h3>Reuse A[0, 0] across output row 0</h3><div class="rr-reuse-value">${a[0]} in shared tile A</div>${arrow('Four threads read the same shared value')}
 <div class="rr-row">${Array.from({length:4},(_,i)=>`<span>out[0,${i}]</span>`).join('')}</div>
 <figcaption>Each thread multiplies the same staged A value by its own B value. Likewise, one staged B value can serve four output rows. ${extra?'Increasing A[0, 0] by one adds B row 0 ('+bRow.join(', ')+') to output row 0.':''}</figcaption></figure>
 ${anchoredSource(program,[['total = float32(0)','b_row = start + ty','<code>float32(0)</code> is a typed zero, so the running total stays in the same four-byte format as the inputs. TILE is 4. Each pass stages four consecutive inner indices.'],['tile_a[ty, tx] = a[row, a_col] if row < m and a_col < k else 0','cuda.syncthreads()','Out-of-range positions contribute zero. All threads reach the barrier before using the loaded tiles.'],['for offset in range(TILE):','cuda.syncthreads()','Each thread accumulates four products in its own total. The second barrier prevents the next load from overwriting inputs still in use.'],['if row < m and col < n:','out[row, col] = total','Each valid thread writes one output after all inner indices have been processed.']],'Load once, use in several products')}
 </section>`;
}
const fmt=v=>Math.abs(v)<0.00005?'0':Number(v.toFixed(4)).toString();
function softmax(program,extra){
 const f=fixture('softmax',extra),cols=f.scalars.cols;
 if(extra)return `<section class="relationship-example memory-worked reuse-worked" aria-labelledby="memory-title"><h2 id="memory-title">One block handles a whole row</h2><p>For 37 columns and 32 threads, a thread visits its first column, then advances by 32. Each row has its own maximum and sum of exponentials.</p><figure class="rr-figure"><h3>Block 1 · row 1</h3><div class="rr-strides"><div>Lane 0 <b>0 → 32</b></div><div>Lane 1 <b>1 → 33</b></div><div>Lane 4 <b>4 → 36</b></div><div>Lane 5 <b>5 → stop</b></div></div><figcaption>Each lane visits columns that differ by the block width. All lanes participate in both shared reductions; each valid column has one writer.</figcaption></figure>
 <p>The row's scores range from 800 to 804. In float32, exp(800) overflows. Subtracting the maximum, 804, gives shifted scores −4 to 0; their exponentials are finite and at most one.</p>
 ${anchoredSource(program,[['local_max = -math.inf','cuda.syncthreads()','Each lane scans its columns and writes its local maximum; the shared reduction finds the row maximum.'],['row_max = scratch[0]','scratch[lane] = local_sum','Save the maximum before reusing scratch. Each lane sums its own shifted exponentials; the following reduction combines these into the denominator.'],['out[row, col] = math.exp(values[row, col] - row_max) / scratch[0]','out[row, col] = math.exp(values[row, col] - row_max) / scratch[0]','The same column stride is used for the maximum, sum and final store. Divide by the row sum, not one lane’s local sum.']],'A stride within one row')}</section>`;
 const row=f.buffers.values.values.slice(0,cols),max=Math.max(...row),shifted=row.map(x=>x-max),exp=shifted.map(Math.exp),sum=exp.reduce((a,b)=>a+b,0);
 return `<section class="relationship-example memory-worked reuse-worked" aria-labelledby="memory-title"><h2 id="memory-title">Shift the scores before taking exponentials</h2><p>Subtract the row maximum first: every shifted score is then zero or negative, so no exponential exceeds one.</p>
 <figure class="rr-figure"><h3>Row 0 · five scores</h3>
 ${[['Scores',row],['Subtract maximum (1000)',shifted],['Exponentials',exp.map(fmt)],['Divide by sum ≈ '+fmt(sum),exp.map(x=>fmt(x/sum))]].map(([label,values],i)=>`<p class="rr-label">${label}</p>${matrix(values,5,i===3?-1:-1)}`).join('')}
 <figcaption>Rounded values; the very small exponential of −2000 underflows to zero in float32. Equal scores have equal probabilities; the sum is approximately one. This is a calculated example, not a timing measurement.</figcaption></figure>
 <p>Subtracting the same number from all scores multiplies all exponentials by the same factor in exact arithmetic, so their ratios remain unchanged.</p>
 ${anchoredSource(program,[['row, lane = cuda.blockIdx.x, cuda.threadIdx.x','cuda.syncthreads()','Each block handles one row. A block with no row returns before any barrier; all its threads leave together, so none waits at a barrier the others skip. Each lane starts at its own column and steps by the block width, <code>cuda.blockDim.x</code>, so the lanes of one block share a row. Lanes without a valid column contribute negative infinity to the maximum; the first shared reduction finds the row maximum.'],['scratch[lane] = max(scratch[lane], scratch[lane + distance])','scratch[lane] = max(scratch[lane], scratch[lane + distance])','Use the halving pattern from the reduction lesson, but combine maxima instead of adding.'],['row_max = scratch[0]','cuda.syncthreads()','Each lane saves the maximum. The barrier prevents overwriting it before all lanes have read it.'],['local_sum += math.exp(values[row, col] - row_max)','local_sum += math.exp(values[row, col] - row_max)','Each lane sums its shifted exponentials. Lanes without a column contribute zero.'],['scratch[lane] += scratch[lane + distance]','scratch[lane] += scratch[lane + distance]','The second reduction uses addition to combine local sums into the row denominator.'],['out[row, col] = math.exp(values[row, col] - row_max) / scratch[0]','out[row, col] = math.exp(values[row, col] - row_max) / scratch[0]','Each lane divides by the same denominator from the sum reduction.']],'Two reductions, then normalization')}
 </section>`;
}
export const reuseWorked=(slug,program,extra)=>({'tiled-transpose':tiled,matmul,softmax})[slug](program,extra);
const tasks={
 'tiled-transpose':[['Run the transpose.','Run the starter and compare the input’s first column with the first output row.'],['Check a value outside the diagram.','In main(), add <code>print(result[2, 5])</code> before <code>return result</code>, with the same indent. Which input position does it come from? Predict the printed value and Run.']],
 matmul:[['Run the matrix product.','The diagram works out <code>out[0, 0]</code>. Predict <code>out[0, 1]</code> from row 0 of A and column 1 of B in main(). Run and inspect the second value of the first output row.'],['Check one dot product on the CPU.','In main(), add this line just before <code>return result</code>, with the same indent:<pre>print(result[0, 1], a_host[0] @ b_host[:, 1])</pre><code>a_host[0]</code> is row 0 of A; <code>b_host[:, 1]</code> is column 1 of B, since <code>:</code> takes every row. <code>@</code> multiplies them as a dot product. Run and compare the GPU value with NumPy’s.']],
 softmax:[['Run the stable version.','Row 1 of <code>values_host</code> holds −1002, −1001, −1000, −1000 and −1004. Predict which of its entries get the largest probability, then Run and inspect the second row of <code>out</code>.'],['Check normalization.','In main(), add <code>print(result.sum(axis=1))</code> before <code>return result</code>, with the same indent. NumPy sums each row across columns. Run and check how close the two sums are to one.']]
};
const extraTasks={
 'tiled-transpose':[['Check the incomplete tile.','In main(), add <code>print(result[12, 10])</code> before <code>return result</code>, with the same indent. Predict, then Run.'],['Change the shared row stride.','Keep the print and change <code>PADDING = 1</code> to <code>PADDING = 0</code> above the kernel. Predict whether the last value changes, then Run. Compare the calculated bank patterns above; output equality is not a performance measurement.']],
 matmul:[['Run the square product.','Run the 4 × 4 starter. Record the first output row.'],['Change a reused input.','In main(), add this line just before <code>a_host</code> is copied to the GPU, with the same indent:<pre>a_host[0, 0] += 1</pre>Predict the change to each element of the first output row from B row 0. Run and compare.']],
 softmax:[['Check finite probabilities.','In main(), add this line just before <code>return result</code>, with the same indent:<pre>print(np.isfinite(result).all())</pre>Predict the Boolean value and Run.'],['Compare the unshifted formula.','Keep that print. In the kernel, remove <code>- row_max</code> from both <code>math.exp</code> calls, so each reads:<pre>math.exp(values[row, col])</pre>Run and inspect the finiteness check. Restore both shifted expressions and rerun.']]
};
export function reusePractical(slug,extra){return `<ol class="memory-exercises">${(extra?extraTasks:tasks)[slug].map(([title,body])=>`<li><strong>${title}</strong><div>${body}</div></li>`).join('')}</ol>`;}
const takeaway={'tiled-transpose':'A shared tile lets neighboring threads load neighboring input columns and store neighboring output columns, even though the data is transposed.','matmul':'Shared tiles let a block reuse staged inputs. Each thread owns one running dot product and writes one output.','softmax':'Subtracting the row maximum preserves relative probabilities while keeping every exponential at most one. Normalize by the sum of the shifted exponentials.'};
const extraTakeaway={'tiled-transpose':'Padding changes shared-memory address grouping without changing the mathematical transpose. Measure actual bank conflicts separately.','matmul':'Reusing an A value across output columns means changing that value changes an entire output row; B values similarly contribute to multiple output rows.','softmax':'The block-stride loop covers rows wider than the block, while subtracting the maximum keeps exponentials finite. An unshifted formula can produce nonfinite probabilities.'};
export const reuseTakeaway=(slug,extra)=>(extra?extraTakeaway:takeaway)[slug];
const add=(s,line,before='    return result')=>s.replace(before,'    '+line+'\n'+before);
export function mountReuse({slug,find,source,starter,fixture,runState,investigation}){
 const note=find('memory-observed'),prompt=find('prediction-prompt');
 const prompts={'tiled-transpose':investigation?'Predict the last element before and after padding changes.':'Which input value appears at out[2, 5]?','matmul':investigation?'Which output row changes, and by how much?':'Predict the result at out[0, 1].','softmax':investigation?'Will all output values be finite with and without the shift?':'Which entries of row 1 get the largest probability? What should the row sums be?'};
 function update(){
  prompt.textContent=prompts[slug];let message='';const base=starter(),code=source(),f=fixture(),{busy,failure,cancelled,result}=runState();
  if(!busy&&!failure&&!cancelled&&!result?.error&&result?.source===code&&result.caseId===f.id&&result.status==='Ran in GPGPU-Sim.'){
   const [first,...rest]=result.output.trim().split('\n');let values;try{values=JSON.parse(first.slice(first.indexOf(' = ')+3)).flat();}catch{}
   const compare=(actual,expected)=>Array.isArray(actual)&&actual.length===expected.length&&actual.every((v,i)=>Math.abs(v-expected[i])<=1e-5*Math.max(1,Math.abs(expected[i])));
   let expected=[...f.expected];
   if(slug==='tiled-transpose'){
    const printed=add(base,investigation?'print(result[12, 10])':'print(result[2, 5])');
    if([base,printed,printed.replace('PADDING = 1','PADDING = 0')].includes(code)){
     const val=investigation?143:43;
     message=compare(values,expected)&&(code===base||Number(rest[0])===val)?'The matrix matches the transpose.'+(code!==base?' The printed coordinate is '+val+'.':'')+' Correct values do not measure memory traffic.':'The printed matrix or coordinate differs from the reference.';
    }
   }else if(slug==='matmul'){
    const edit=investigation?add(base,'a_host[0, 0] += 1','    a = cuda.to_device(a_host)'):add(base,'print(result[0, 1], a_host[0] @ b_host[:, 1])');
    if(code===base||code===edit){
     if(investigation&&code===edit)for(let i=0;i<f.scalars.n;i++)expected[i]+=f.buffers.b.values[i];
     const dots=rest[0]?.split(/\s+/).map(Number);
     message=compare(values,expected)&&(investigation||code===base||compare(dots,[expected[1],expected[1]]))?'The matrix matches the reference.'+(code===edit?(investigation?' Only row 0 changes, by B row 0.':' The GPU and CPU dot products agree.'):''):'The result differs from the reference.';
    }
   }else{
    const edit=add(base,investigation?'print(np.isfinite(result).all())':'print(result.sum(axis=1))'),raw=edit.replaceAll('math.exp(values[row, col] - row_max)','math.exp(values[row, col])');
    if(code===raw&&investigation)message=rest.at(-1)==='False'?'The finiteness check is False. Removing the shift produced nonfinite probabilities in this run.':'Inspect the actual finiteness check.';
    if(code===base||code===edit){
     let sumOK=true;if(code===edit)sumOK=investigation?rest.at(-1)==='True':compare(rest[0]?.slice(1,-1).trim().split(/\s+/).map(Number),[1,1]);
     message=compare(values,expected)&&sumOK?'The probabilities match the reference.'+(code===edit?(investigation?' All values are finite.':' Both row sums are approximately one.'):''):'The output differs from the reference.';
    }
   }
  }
  note.hidden=!message;note.textContent=message;
 }
 update();return {update};
}
const plain=html=>html.replace(/<pre>([\s\S]*?)<\/pre>/g,'\n\n```python\n$1\n```\n\n').replace(/<code>(.*?)<\/code>/g,'`$1`').replace(/<[^>]+>/g,'');
export function reuseNotebookPlan(slug,lesson,extra){return {title:extra?reuseInvestigationTitle[slug][0]:lesson.title,summary:extra?reuseInvestigationTitle[slug][1]:lesson.summary,instructions:(extra?extraTasks:tasks)[slug].map(([title,body],i)=>`${i+1}. **${title}** ${plain(body)}`).join('\n\n'),takeaway:reuseTakeaway(slug,extra),native:slug==='softmax'?(lesson.native+' With the stable kernel restored, add values_host += np.float32(32) before the copy to device and compare probabilities with the previous row within float32 rounding.'):lesson.native};}
