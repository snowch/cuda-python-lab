import {anchoredSource} from './foundation-relationships.mjs';
import {lessons} from './course.mjs';
export const designSlugs=['gather','stencil','precision','sync-debug','fusion'];
export const designDefault={gather:1,stencil:1,precision:0,'sync-debug':0,fusion:0};
export const designInvestigationDefault={gather:0,stencil:2,precision:1,'sync-debug':1,fusion:2};
export const designInvestigationTitle={
 gather:['Compare gathered address patterns','Compare aligned-sector predictions for consecutive and spaced indices.'],
 stencil:['Diagnose a missing halo','Find which shared-memory producer supplies the boundary value.'],
 precision:['Compare smaller integers','Check when changing the addition order makes no difference.'],
 'sync-debug':['Distinguish two synchronization hazards','See why a missing producer and a live thread bypassing a barrier are different problems.'],
 fusion:['Count accesses in a partial block','Compare source-level access counts for 13 values with 16 launched threads.']
};
const row=(vs,highlight=-1)=>`<div class="des-row" style="--cols:${vs.length}">${vs.map((v,i)=>`<span class="${i===highlight?'des-active':''}">${v}</span>`).join('')}</div>`;
const label=(name,vs,highlight=-1)=>`<p class="des-label">${name}</p>${row(vs,highlight)}`;
const flow=(steps)=>`<div class="des-flow">${steps.map(([title,value],i)=>`<div><small>${title}</small><strong>${value}</strong></div>${i<steps.length-1?'<span class="des-arrow" aria-hidden="true">↓</span>':''}`).join('')}</div>`;
function gather(program,extra){
 const cons=[0,1,2,3,4,5,6,7],spaced=cons.map(x=>x*8);
 return `<section class="relationship-example memory-worked design-worked" aria-labelledby="memory-title"><h2 id="memory-title">${extra?'Same index-array reads, different value addresses':'An index is a value, not the thread number'}</h2>
 <p>A <strong>gather</strong> uses a separate index array to select inputs. Each GPU thread reads its own index, then reads the value at that position. Each thread writes its value to the corresponding output index.</p>
 ${!extra?`<figure class="des-figure"><h3>Thread 1 follows two array reads</h3>${flow([['Thread index','1'],['Read indices[1]','8'],['Read values[8]','108'],['Write out[1]','108']])}
 ${label('Thread / output index',cons,1)}${label('Index array',spaced,1)}${label('Gathered values',spaced.map(i=>100+i),1)}
 <figcaption>Actual spaced starter: values at indices 0–63 are 100–163. The highlight follows thread 1 through the lookup. Fixed source-level calculation.</figcaption></figure>`:
 `<figure class="des-figure"><h3>Eight threads read indices 0–7</h3><p>Assume both arrays start at 32-byte boundaries. Each int32 index and float32 value occupies four bytes, so eight fit in a sector. The sector holding a value at index j is floor(j / 8).</p>
 ${label('Consecutive values indices',cons)}${label('Sector numbers',cons.map(()=>0))}
 ${label('Spaced values indices',spaced)}${label('Sector numbers',cons)}
 <figcaption>Reading the index array itself touches one aligned sector in both cases. The subsequent values reads touch one sector versus eight. These are calculated sectors for eight active threads, not measured memory traffic.</figcaption></figure><figure class="des-figure"><h3>Repeated indices</h3>${label('Selected indices',[3,9,3,9])}${label('Values produced',[103,109,103,109])}<figcaption>Four threads can select just two distinct words in two sectors. Repeated reads do not necessarily cause separate physical transfers.</figcaption></figure>`}
 ${anchoredSource(program,[['if i < n:','out[i] = values[indices[i]]','The bounds guard protects the output and index array. The index values themselves must be valid for values; the supplied inputs are in range.']],'Read the index, then the value')}
 </section>`;
}
function stencil(program,extra){
 return `<section class="relationship-example memory-worked design-worked" aria-labelledby="memory-title"><h2 id="memory-title">${extra?'A missing halo changes the boundary result':'A block needs its neighbors’ edge values'}</h2>
 <p>Each block stages eight center values plus two extra neighbor slots (the <strong>halo</strong>) in its own shared tile.</p>
 <figure class="des-figure"><h3>Boundary between blocks 0 and 1</h3>
 <div class="des-tile-pair"><div><small>Block 0 · last center, right halo</small>${label('Input index',[7,8])}${label('Tile slots',[8,9])}${label('Shared values',[8,9],1)}</div><div><small>Block 1 · left halo, first centers</small> ${label('Input index',[7,8,9])}${label('Tile slots',[0,1,2])}${label('Shared values',[8,9,10],0)}</div></div>
 <p>For out[8], block 1 needs its left halo (input[7] = 8), its center (input[8] = 9) and its right neighbor (input[9] = 10).</p>
 <p class="des-result">8 + 9 + 10 = 27</p>
 <figcaption>Separate shared tiles; the halos are loaded from global input memory, not from another block. Every thread reaches the barrier before reading the three slots.</figcaption></figure>
 ${extra?`<figure class="des-figure"><h3>Partial block · last valid output</h3>${label('Block 1 · lane',[3,4,5])}${label('Input index',[11,12,13])}${label('Center loaded',[12,13,0],2)}<p class="des-result">out[12] = 12 + 13 + 0 = 25</p><figcaption>Lane 5 has no output but supplies the zero that lane 4 reads. The same barrier applies to the padded lanes.</figcaption></figure>`:`<figure class="des-figure"><h3>Global input reads for 16 values</h3><div class="des-compare"><div><h4>Direct reads</h4><strong>46</strong><p>3 for each interior value; 2 at each end.</p></div><div><h4>Shared tiles</h4><strong>18</strong><p>16 centers + 2 valid halos.</p></div></div><figcaption>Source-level global input reads. Shared reads, staging and the barrier add work; physical performance must be measured separately.</figcaption></figure>`}
 ${anchoredSource(program,[['tile[lane + 1] = values[i] if i < n else 0.0','tile[0] = values[i - 1] if i > 0 else 0.0','Every thread loads its center; lane 0 also supplies the left halo. The other end is loaded by the last lane. WIDTH is 8.'],['if lane == WIDTH - 1:','cuda.syncthreads()','The last lane supplies the right halo or zero. All lanes wait for tile writes.'],['if i < n:','out[i] = tile[lane] + tile[lane + 1] + tile[lane + 2]','Each valid thread reads the three prepared slots. The last launch argument, <code>use_shared</code>, chooses this shared-tile path (1) or a direct path (0) that reads neighbors from the input array.']],'Load the halo, then use it')}
 </section>`;
}
function precision(program,extra){
 const f=lessons.precision.cases[extra?1:0],a=f.buffers.a.values;
 return `<section class="relationship-example memory-worked design-worked" aria-labelledby="memory-title"><h2 id="memory-title">${extra?'Small integers fit exactly':'Rounding happens before cancellation'}</h2>
 <p>Float32 can store only certain numbers. Arithmetic rounds to the nearest representable value. At a tie, it chooses the representation whose last significand bit is zero (round to nearest, ties to even). Larger magnitudes have wider gaps.</p>
 ${!extra?`<figure class="des-figure"><h3>At 2²⁴, adjacent float32 numbers are two apart</h3><div class="des-numberline"><div><small>Representable</small><strong>16,777,216</strong><span>●</span></div><div class="des-mid"><small>Exact +1</small><strong>16,777,217</strong><span>○</span></div><div><small>Representable</small><strong>16,777,218</strong><span>●</span></div></div><p class="des-result">← Round the midpoint to 16,777,216</p><figcaption>The lower value has the even significand at this tie. Immediately below 2²⁴, 16,777,215 and 16,777,216 are one apart. At 8,388,608 (2²³), adding one is exactly representable.</figcaption></figure>`:''}
 <figure class="des-figure"><h3>Same exact sum, two rounded groupings</h3>
 ${a.slice(0,1).map((v,i)=>`<div class="des-case"><h4>Thread ${i} · a = ${v.toLocaleString('en-US')}, b = 1, c = −a</h4><div class="des-compare"><div><small>(a + b) + c</small><p>First: ${Math.fround(v+1).toLocaleString('en-US')}</p><strong>${Math.fround(Math.fround(v+1)-v)}</strong></div><div><small>(a + c) + b</small><p>First: 0</p><strong>1</strong></div></div></div>`).join('')}
 <figcaption>Thread 0 only; thread 1 uses a = ${a[1].toLocaleString('en-US')}. The exact mathematical sum is 1 in both groupings. These are calculated float32 results after rounding each addition, not a claim that one order is always better.</figcaption></figure>
 ${anchoredSource(program,[['first = float32(a[i] + b[i])','out[i] = float32(first + c[i])','The first addition is rounded to float32 before the second. Canceling a with c first avoids losing the small value for these inputs.']],'Two additions, two roundings')}
 </section>`;
}
function syncDebug(program,extra){
 return `<section class="relationship-example memory-worked design-worked" aria-labelledby="memory-title"><h2 id="memory-title">${extra?'A full block does not expose the missing producer':'The thread without an output still supplies a value'}</h2>
 <p>Each block has four threads. All four write a slot in shared memory, then wait at a barrier. A valid thread reads the next lane’s slot, wrapping from lane 3 to lane 0. The output guard controls only the store.</p>
 <figure class="des-figure"><h3>${extra?'8-output case · block 1':'7-output case · block 0'}</h3>${label('Local lane',[0,1,2,3])}${label('Global index',extra?[4,5,6,7]:[0,1,2,3])}${label('Shared slots before barrier',extra?[4,5,6,7]:[0,1,2,3],3)}
 <div class="des-barrier">All four threads reach the barrier</div>
 ${label('Output index',extra?[4,5,6,7]:[0,1,2,3])}${label('Written value',extra?[5,6,7,4]:[1,2,3,0],2)}
 <p>Lane 2 reads slot[3] and writes out[${extra?6:2}] = ${extra?7:3}.</p><figcaption>${extra?'Lane 3 has a valid output; the fallback is never used.':'Every lane in block 0 has a valid output. Block 1 covers indices 4–7, but n is 7.'} Fixed source-level calculation.</figcaption></figure>
 ${extra?'':'<p>In a partial block, a lane without an output still writes its slot. If it exited before that write, the lane that reads its slot would lose its producer. That is a missing-value problem, not automatically a barrier error.</p>'}
 ${anchoredSource(program,[['slot[lane] = i if i < n else -1','cuda.syncthreads()','The shared write and barrier happen even when the lane has no valid output.'],['if i < n:','out[i] = slot[(lane + 1) % 4]','Check the output bound only after the barrier. The modulo operation selects the next slot, wrapping at four.']],'Write, wait, then guard the output')}
 ${extra?`<figure class="des-figure"><h3>Two different problems · conceptual only</h3><div class="des-compare"><div><h4>Missing producer</h4><p>In a partial block, lane 3 exits before it writes its slot.</p><strong>Lane 2’s input is missing.</strong></div><div><h4>Barrier bypass</h4><p>All slots are written, but a still-live lane skips the common barrier.</p><strong>Synchronization is invalid.</strong></div></div><figcaption>CUDA waits for non-exited threads to reach the same block barrier or exit. Exit alone does not prove invalid barrier participation. A missing producer may remain even if a barrier releases. Do not run either faulty variant or predict a defined result or hang.</figcaption></figure>`:''}
 </section>`;
}
function fusion(program,extra){
 const n=extra?13:8;
 return `<section class="relationship-example memory-worked design-worked" aria-labelledby="memory-title"><h2 id="memory-title">Keep the intermediate in the thread</h2><p>Fusion combines operations in one kernel. Here each thread scales x, adds y, then clips negative values to zero. The kernel contains two paths, with or without a temporary device-array round trip; its last argument, <code>use_temp</code>, picks one.</p>
 <figure class="des-figure"><h3>Thread 5 · x = 1, y = 0.5</h3><div class="des-result">value = 1.5 × 1 + 0.5 = 2</div>
 <div class="des-compare"><div><h4>Store temporary</h4>${flow([['Write temp[5]','2'],['Read temp[5]','2'],['Write out[5]','2']])}</div><div><h4>Keep local</h4>${flow([['Keep value','2'],['Write out[5]','2']])}</div></div>
 <figcaption>Both paths read x and y and apply max(value, 0). Keeping the value local removes one source-level read and one write per valid thread.</figcaption></figure>
 <figure class="des-figure"><h3>${n} valid elements${extra?' · 16 launched threads':''}</h3><table class="des-table"><thead><tr><th>Access</th><th>Temporary</th><th>Local</th></tr></thead><tbody><tr><th>Reads</th><td>${3*n}</td><td>${2*n}</td></tr><tr><th>Writes</th><td>${2*n}</td><td>${n}</td></tr></tbody></table>
 <figcaption>${extra?'Three out-of-range threads do no array accesses. ':''}The host still allocates and copies temp in both versions. Counts exclude those transfers; compiler transformations and caches can change actual memory traffic.</figcaption></figure>
 ${anchoredSource(program,[['value = float32(alpha * x[i] + y[i])','out[i] = max(value, float32(0))','The temporary branch adds a store and a read; skipping it leaves the computed local value for the final max. <code>max(value, float32(0))</code> turns negatives into zero; the zero is typed so both values are float32. <code>main()</code> copies a zero-filled <code>temp</code> in both versions, so the copies stay the same and only the kernel’s reads and writes differ.']],'One intermediate, two paths')}
 </section>`;
}
export const designWorked=(slug,program,extra)=>({gather,stencil,precision,'sync-debug':syncDebug,fusion})[slug](program,extra);
const tasks={
 gather:[['Run the gather.','Run and compare out[1] with values[8] in the worked example.'],['Choose a different input for one output.','In main(), add this line just before <code>indices_host</code> is copied to the GPU, with the same indent:<pre>indices_host[1] = 3</pre>Predict out[1], then Run.']],
 stencil:[['Run the shared version.','Run and compare <code>out[8]</code> with the boundary sum in the diagram.'],['Compare direct reads.','In main(), change the launch’s last argument from 1 to 0, so the line reads:<pre>kernel[2, 8](values, out, 16, 0)</pre>The last argument, <code>use_shared</code>, now chooses the direct path. Predict whether any output changes, then Run.']],
 precision:[['Run the original grouping.','The diagram works out thread 0. Predict <code>out[1]</code> for a = 8,388,608, then Run. Compare <code>out[0]</code> with the worked rounded sum.'],['Cancel the large values first.','In the kernel, swap <code>b[i]</code> and <code>c[i]</code> in the two additions, so the lines read:<pre>first = float32(a[i] + c[i])\nout[i] = float32(first + b[i])</pre>Predict both outputs, then Run and compare.']],
 'sync-debug':[['Run the partial block.','Run and find <code>out[6]</code>. Which lane supplies it?'],['Change the fallback, not the barrier.','In the kernel, change the fallback in the <code>slot[lane]</code> assignment from <code>-1</code> to <code>-9</code>, so the line reads:<pre>slot[lane] = i if i &lt; n else -9</pre>Predict which output changes, then Run.']],
 fusion:[['Run the temporary path.','Run and record the output. Compare the eight-thread source-access totals in the diagram.'],['Keep the intermediate local.','In main(), change the launch’s last argument from 1 to 0 and leave the others unchanged, so the line reads:<pre>kernel[1, 8](x, y, temp, out, 8, np.float32(1.5), 0)</pre>Predict the output; Run and compare.']]
};
const extras={
 gather:[['Run consecutive indices.','Run and inspect the values array selected by indices 0–7. Calculate the number of sectors touched.'],['Space the selected positions apart.','In main(), add this line just before <code>indices_host</code> is copied to the GPU, with the same indent:<pre>indices_host[:] = np.arange(8) * 8</pre>, with the same indent. Predict values and sectors, then Run. Now replace <code>values[indices[i]]</code> with <code>values[i]</code> in the kernel and Run again. Compare both arrays.']],
 stencil:[['Run the partial tile.','Run and check <code>out[8]</code> and <code>out[12]</code>. Which lanes provide their left and right neighbors?'],['Replace one halo with zero.','In the kernel, replace the left halo assignment to <code>tile[0]</code> with:<pre>tile[0] = 0.0</pre>Predict out[8], then Run. Restore the original line and rerun. Keep all barriers and shared writes.']],
 precision:[['Run smaller inputs.','Run and compare the two results with the exact sum 1.'],['Change the grouping.','In the kernel, swap <code>b[i]</code> and <code>c[i]</code> in the two additions, so the lines read:<pre>first = float32(a[i] + c[i])\nout[i] = float32(first + b[i])</pre>Predict whether either result changes, then Run.']],
 'sync-debug':[['Run the full blocks.','Run and compare out[6] with the producer in the diagram.'],['Check that the fallback is unused.','Change only <code>else -1</code> to <code>else -9</code> in the shared slot assignment. Predict whether any output changes; Run. Explain the two conceptual hazards above without executing them.']],
 fusion:[['Run the partial block.','Run and inspect the thirteen values. How many launched threads pass the guard?'],['Use the temporary path.','In main(), change the launch’s last argument from 0 to 1, so the line reads:<pre>kernel[2, 8](x, y, temp, out, 13, np.float32(1.5), 1)</pre>Predict and Run. Compare source-access counts for thirteen valid threads and the output with the earlier run.']]
};
export function designPractical(slug,extra){return `<ol class="memory-exercises">${(extra?extras:tasks)[slug].map(([title,body])=>`<li><strong>${title}</strong><div>${body}</div></li>`).join('')}</ol>`;}
const takeaway={gather:'The value in the index array determines which input is read, not the thread’s own position.','stencil':'A shared tile includes halo values for neighboring threads. The barrier makes every required slot ready before use.','precision':'Changing addition order can change a rounded result. Which order is more accurate depends on the input values.','sync-debug':'An output bound does not cancel a thread’s shared-memory responsibilities. Preserve the producers and the common barrier.','fusion':'Keep an intermediate locally when no later kernel or other thread needs it. Source-level accesses can decrease while output values remain unchanged.'};
const extraTakeaway={gather:'Consecutive index-array reads can select scattered input values. The contents of indices determine the modeled value sectors.',stencil:'Zero-filling a required halo is a valid executed diagnostic that changes the boundary sum. Keep all threads at the common barrier.',precision:'When both intermediate sums are exactly representable, either grouping can produce the same answer. Float32 precision depends on magnitude.','sync-debug':'A missing value producer and a still-live thread bypassing a barrier are separate bugs. Neither a hang nor a defined faulty result is guaranteed.',fusion:'Only valid threads request array accesses. Source counts scale with valid elements, not the number of launched threads, and do not measure hardware traffic.'};
export const designTakeaway=(slug,extra)=>(extra?extraTakeaway:takeaway)[slug];
const add=(s,line,before)=>s.replace(before,'    '+line+'\n'+before);
const regroup=s=>s.replace('float32(a[i] + b[i])','float32(a[i] + c[i])').replace('float32(first + c[i])','float32(first + b[i])');
export function mountDesign({slug,find,source,starter,fixture,runState,investigation}){
 const note=find('memory-observed'),prompt=find('prediction-prompt');
 const prompts={gather:investigation?'Predict the values and calculated sectors for each address pattern.':'Which output changes when indices_host[1] changes?',stencil:investigation?'Predict out[8] and out[12] before and after the halo edit.':'Will replacing shared reads with direct reads change the output?',precision:'Which sum changes when the grouping is changed?', 'sync-debug':investigation?'Will changing an unused fallback change any output?':'Which output depends on the fallback?',fusion:investigation?'Does changing the temporary path change any output? How many source reads and writes differ?':'Does switching to the local path change any output? How many source reads and writes would it save for 13 values?'};
 function update(){
  prompt.textContent=prompts[slug];let message='';const base=starter(),code=source(),f=fixture(),{busy,failure,cancelled,result}=runState();
  if(!busy&&!failure&&!cancelled&&!result?.error&&result?.source===code&&result.caseId===f.id&&result.status==='Ran in GPGPU-Sim.'){
   let expected=[...f.expected],known=code===base;
   if(slug==='gather'){
    let indices=[...f.buffers.indices.values];const changed=add(base,investigation?'indices_host[:] = np.arange(8) * 8':'indices_host[1] = 3','    indices = cuda.to_device(indices_host)');
    if(code===changed){known=true;if(investigation)indices=indices.map((_,i)=>8*i);else indices[1]=3;}
    if(code===changed.replace('values[indices[i]]','values[i]')){known=true;indices=indices.map((_,i)=>i);}
    expected=indices.map(i=>f.buffers.values.values[i]);
   }else if(slug==='stencil'){
    if(code===base.replace('kernel[2, 8](values, out, 16, 1)','kernel[2, 8](values, out, 16, 0)'))known=true;
    if(code===base.replace('tile[0] = values[i - 1] if i > 0 else 0.0','tile[0] = 0.0')){known=true;for(let i=8;i<f.scalars.n;i+=8)expected[i]-=f.buffers.values.values[i-1];}
   }else if(slug==='precision'&&code===regroup(base)){known=true;expected=[1,1];}
   else if(slug==='sync-debug'&&code===base.replace('else -1','else -9')){known=true;if(f.scalars.n===7)expected[6]=-9;}
   else if(slug==='fusion'&&code===base.replace(/(kernel\[[^\n]+, )[01]\)/,(_,p)=>p+(1-f.scalars.use_temp)+')'))known=true;
   if(known){let actual;try{actual=JSON.parse(result.output.split(' = ')[1]);}catch{}
    message=JSON.stringify(actual)===JSON.stringify(expected)?({gather:'The output matches the selected input positions.',stencil:'The output matches the three-neighbor calculation for this source.',precision:'The two outputs match the float32 grouping calculation.', 'sync-debug':'The output matches the expected shared-slot producer values.',fusion:'The output matches the per-element formula. The access counts are calculated from source, not measured.'})[slug]:'The printed output differs from the reference for this exact source.';
   }
  }
  note.hidden=!message;note.textContent=message;
 }
 update();return {update};
}
const plain=html=>html.replace(/<pre>([\s\S]*?)<\/pre>/g,'\n\n```python\n$1\n```\n\n').replace(/<code>(.*?)<\/code>/g,'`$1`').replace(/<[^>]+>/g,'').replace(/&lt;/g,'<').replace(/&gt;/g,'>');
export function designNotebookPlan(slug,lesson,extra){return {title:extra?designInvestigationTitle[slug][0]:lesson.title,summary:extra?designInvestigationTitle[slug][1]:lesson.summary,instructions:(extra?extras:tasks)[slug].map(([title,body],i)=>`${i+1}. **${title}** ${plain(body)}`).join('\n\n'),takeaway:designTakeaway(slug,extra),native:lesson.native};}
