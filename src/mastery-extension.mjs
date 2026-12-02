// Bounded extension of the shared mastery adapter. The accepted model is imported
// unchanged; no modeled resource request is ever passed to CUDA.
import {budget,machine} from './mastery-budget.mjs';
import {visualSelection} from './visual-selection.mjs';

export const isExtension=slug=>['mastery-volume','mastery-scatter','mastery-block-choice'].includes(slug);
const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const error=message=>({error:message});
const identifier='([a-zA-Z][a-zA-Z0-9_]*)';
const reserved=new Set(['cuda','np','values','out','destinations','depth','height','width','n','bins','range','SHAPE','INPUT','DEST','BINS','N','WIDTH','OMIT_LAST_BLOCK']);
const names=(...v)=>new Set(v).size===v.length&&v.every(n=>!reserved.has(n));
const parseTriple=(text,max)=>{const m=text?.match(/^\((\d+), *(\d+), *(\d+)\)$/);if(!m)return null;const v=m.slice(1).map(Number);return v.every(n=>Number.isSafeInteger(n)&&n>=1&&n<=max)?v:null;};
const line=(text,field)=>text.match(new RegExp('^    '+field+' = (.*)$','m'))?.[1];
const literal=(text,field)=>text.match(new RegExp('^'+field+' = (.*)$','m'))?.[1];

// All input metadata was independently checked by the staged CPU oracle at build.
// The actual editable header is fixed except the explicitly bounded width and omission
// settings. The volume host permits only two bounded launch literals.
export function admitExtension(slug,f,source,current,original,{bodyLines,expressionSafe}){
  if(!current||!original||/[\r\u0000-\u0008\u000b\u000c]/.test(source))return error('Keep the supplied program structure and line breaks.');
  let grid,block,kernel,blank=false,skip='',input=f.input,coverage=true;
  const known=!f.challenge&&(source===f.program||source===f.guided);
  if(slug==='mastery-volume'){
    if(current.header!==original.header)return error('Keep the supplied SHAPE and INPUT literals, imports and header. Each case has a fixed nonempty volume.');
    const [depth,height,width]=f.shape;
    const t=line(current.host,'threads'),b=line(current.host,'blocks');
    block=parseTriple(t,4);
    grid=b===line(original.host,'blocks')?[width,height,depth].map(n=>Math.ceil(n/2)):parseTriple(b,8);
    if(!grid||!block||grid.some((n,i)=>n*block[i]<[width,height,depth][i]))
      return error('Choose positive threads (each axis 1–4) and blocks (each axis 1–8) that cover width, height and depth. The supplied ceiling formula divides each dimension by 2 for threads (2, 2, 2); if you change the thread widths, use explicit covering block triples unless the unchanged formula still covers every axis.');
    const normalized=current.host.replace(/^    threads = .*$/m,'    threads = '+line(original.host,'threads')).replace(/^    blocks = .*$/m,'    blocks = '+line(original.host,'blocks'));
    if(normalized!==original.host)return error('Only the two named launch settings can change in the supplied host.');
    kernel='volume';
    const prefix='@cuda.jit\ndef volume(values, out, depth, height, width):\n';
    if(!current.kernels.startsWith(prefix))return error('Keep the supplied volume signature.');
    const l=bodyLines(current.kernels.slice(prefix.length));
    if(same(l,['    pass']))blank=true;
    else{
      const m=l[0]?.match(new RegExp('^    '+identifier+', *'+identifier+', *'+identifier+' = cuda\\.grid\\(3\\)$'));
      if(!m||!names(...m.slice(1))||l.length!==4)return error('Use three distinct global coordinate names, a three-axis guard, a flat index, and one guarded assignment.');
      const [,x,y,z]=m;
      const omitted=l[1]===`    if ${x} < width and ${y} < height and ${z} < depth - 1:`;
      if(l[1]!==`    if ${x} < width and ${y} < height and ${z} < depth:`&&!(omitted&&f.id==='skip-last-slice'))return error('Guard x, y and z in that order. Only the named omission case may skip the last slice.');
      const i=l[2]?.match(new RegExp('^        '+identifier+' = \\('+z+' \\* height \\+ '+y+'\\) \\* width \\+ '+x+'$'))?.[1];
      if(!i||!names(x,y,z,i))return error('Use the flat offset (z * height + y) * width + x with your coordinate names.');
      const assignment=l[3]?.match(new RegExp('^        out\\['+i+'\\] = (.+)$'));
      if(!assignment||!expressionSafe(assignment[1],[i], [x,y,z]))return error('Write only the guarded flat index. Use the matching input value and bounded integer arithmetic.');
      if(omitted)skip='The named guard omits the final slice even though the launch covers all axes.';
    }
  }else if(slug==='mastery-scatter'){
    if(current.header!==original.header||current.host!==original.host)return error('Keep the supplied INPUT, DEST, BINS, imports and host. The fixed destinations are within the output bins.');
    grid=[Math.ceil(f.input.length/2),1,1];block=[2,1,1];kernel='scatter';
    const prefix='@cuda.jit\ndef scatter(values, destinations, out, n, bins):\n';
    if(!current.kernels.startsWith(prefix))return error('Keep the supplied scatter signature.');
    const l=bodyLines(current.kernels.slice(prefix.length));
    if(same(l,['    pass']))blank=true;
    else{
      const i=l[0]?.match(new RegExp('^    '+identifier+' = cuda\\.grid\\(1\\)$'))?.[1];
      const d=i&&l[2]?.match(new RegExp('^        '+identifier+' = destinations\\['+i+'\\]$'))?.[1];
      if(!i||!d||!names(i,d)||l.length!==5)return error('Use a guarded global index, read only its destination, guard the bin, then atomically add one contribution.');
      const omitted=l[1]===`    if ${i} < n and ${i} != 1:`;
      if(l[1]!==`    if ${i} < n:`&&!(omitted&&f.id==='skip-one-contribution'))return error('Guard the input index before reading. Only the named omission case may skip contribution 1.');
      if(![`        if 0 <= ${d} and ${d} < bins:`,`        if ${d} >= 0 and ${d} < bins:`].includes(l[3]))return error('Guard the destination against both zero and bins before the update.');
      const assignment=l[4]?.match(new RegExp('^            cuda\\.atomic\\.add\\(out, '+d+', (.+)\\)$'));
      if(!assignment||!expressionSafe(assignment[1],[i]))return error('Use cuda.atomic.add(out, destination, contribution). Non-atomic writes or other destinations are not supported.');
      if(omitted)skip='The named guard skips input contribution 1.';
    }
  }else{
    const width=literal(current.header,'WIDTH'),omit=literal(current.header,'OMIT_LAST_BLOCK');
    const n=f.n;
    if(!['32','64'].includes(width)||!['True','False'].includes(omit)||omit==='True'&&(f.id!=='omit-final-block'||n<=Number(width)))return error('Choose WIDTH 32 or 64. OMIT_LAST_BLOCK=True is only allowed in the named omission case with at least two covering blocks.');
    const normalized=current.header.replace(/^WIDTH = .*$/m,'WIDTH = '+literal(original.header,'WIDTH')).replace(/^OMIT_LAST_BLOCK = .*$/m,'OMIT_LAST_BLOCK = '+literal(original.header,'OMIT_LAST_BLOCK'));
    if(normalized!==original.header||current.host!==original.host)return error('Keep the supplied N, imports, signature and host. The worksheet is separate from the program.');
    block=[Number(width),1,1];grid=[Math.ceil(n/block[0])-(omit==='True'?1:0),1,1];kernel='map_values';
    coverage=grid[0]*block[0]>=n;
    const prefix='@cuda.jit\ndef map_values(values, out, n):\n';
    if(!current.kernels.startsWith(prefix))return error('Keep the supplied map_values signature.');
    const l=bodyLines(current.kernels.slice(prefix.length));
    if(same(l,['    pass']))blank=true;
    else{
      const i=l[0]?.match(new RegExp('^    '+identifier+' = cuda\\.grid\\(1\\)$'))?.[1];
      const assignment=i&&l[2]?.match(new RegExp('^        out\\['+i+'\\] = (.+)$'));
      if(!i||!names(i)||l.length!==3||l[1]!==`    if ${i} < n:`||!assignment||!expressionSafe(assignment[1],[i]))return error('Use a named global index, guard i < n with that name, then write only its matching output index using bounded integer arithmetic.');
    }
    input=Array.from({length:n},(_,i)=>i%11-5);
  }
  return {oracle:f.oracle,input,shape:f.shape,dest:f.dest,bins:f.bins,known,blank,coverage,skip,launches:[{kernel,grid,block}]};
}

export function flatCoordinate(i,shape){
  const [,h,w]=shape;return [Math.floor(i/(h*w)),Math.floor(i/w)%h,i%w];
}
export function contributorText(f,bin,omit=false){
  const items=f.input.map((value,i)=>({value,i})).filter(({i})=>f.dest[i]===bin);
  return items.length?items.map(({value,i})=>`input[${i}] = ${value}${omit&&i===1?' (omitted by named guard)':''}`).join(', '):'no contributions';
}
export function extensionFeedback(slug,f,a,fields,valueError){
  const messages=[];
  if(slug==='mastery-volume'){
    const {grid,block}=a.launches[0], extents=grid.map((v,i)=>v*block[i]), [depth,height,width]=a.shape;
    messages.push(`Observed axis extents: x=${extents[0]} for width ${width}, y=${extents[1]} for height ${height}, z=${extents[2]} for depth ${depth}. ${extents.reduce((x,y)=>x*y,1)-a.input.length} launched threads lie outside at least one axis.`);
    if(!same(fields.logical_shape,a.shape))messages.push(`Logical shape: expected ${JSON.stringify(a.shape)}, actual ${JSON.stringify(fields.logical_shape)}.`);
    const i=Array.isArray(fields.out)?a.oracle.out.findIndex((v,i)=>v!==fields.out[i]):-1;
    if(i>=0&&valueError){const [z,y,x]=flatCoordinate(i,a.shape);messages.push(`Flat index ${i} refers to voxel (z=${z}, y=${y}, x=${x}).`);}
  }else if(slug==='mastery-scatter'){
    const i=Array.isArray(fields.out)?a.oracle.out.findIndex((v,i)=>v!==fields.out[i]):-1;
    if(i>=0&&valueError)messages.push(`Bin ${i} contributors: ${contributorText(f,i,Boolean(a.skip))}.`);
    const total=f.input.reduce((x,y)=>x+y,0);
    const actual=Array.isArray(fields.out)&&fields.out.every(Number.isFinite)?fields.out.reduce((x,y)=>x+y,0):null;
    messages.push(`Conservation: input total ${total}; observed bin total ${actual??'unavailable'}. ${actual===total?'Totals match, but that does not establish correct bins.':'Totals do not match.'}`);
  }
  if(slug==='mastery-block-choice'){const {grid,block}=a.launches[0],count=grid[0]*block[0];messages.push(`Observed launch: ${count} logical threads for ${f.n} values. ${count>=f.n?`${count-f.n} lie beyond the input.`:`${f.n-count} positions have no launched owner.`}`);}
  if(a.skip)messages.push(a.skip);
  return {messages,valid:!(slug==='mastery-volume'&&!same(fields.logical_shape,a.shape))&&!a.skip};
}

export const extensionContent={
  'mastery-volume':{
    heading:'Map a voxel to a flat cell',prereqs:[['mastery-rectangular','Rectangular cells'],['vector-add','Vector addition'],['coalescing','Coalescing']],
    question:'Predict the flat output and the logical depth, height and width. Which threads have no cell?',
    model:'<p id="mastery-launch-model"></p><label for="mastery-slice">Depth slice (z)</label> <select id="mastery-slice"></select><p>Choose a cell in the selected slice. The row is y, the column is x. This is a logical source model, not physical thread movement.</p><div id="mastery-coordinates" role="group" aria-label="Select a volume cell"></div><p id="mastery-coordinate" role="status"></p>',
    challenge:'Use cuda.grid(3), guard x, y, z and compute the flat offset. Add 100 × z + 10 × y + x to the input value. Choose covering launch triples in the supplied host.',
    domain:'The fixed volume has dimensions 1–8, at most 128 signed integer values from −100 to 100. The case fixes SHAPE, INPUT and all host code except threads and blocks. Use explicit positive triples: each thread axis 1–4, each grid axis 1–8, and grid × block covers every dimension (x is width, y is height, z is depth). The supplied ceiling formula divides each dimension by 2 for threads (2, 2, 2); if you change the thread widths, use explicit covering block triples unless the unchanged formula still covers every axis.',
    pattern:'Use three distinct coordinate names from cuda.grid(3); one if checking x < width and y < height and z < depth, in that order; assign a named flat offset (z * height + y) * width + x; write out[offset] using values[offset], the matching coordinates and +, - or *. Only the named omitted-slice case admits depth - 1.',
    guided:'Select Guided · omit the last slice. Change the z guard to z < depth - 1. Predict the first sentinel offset, then run.',
    hint:'Multiply the number of preceding slices by height × width, then add the preceding rows and columns. Why can the grid cover every voxel but an edited guard still omit a slice?',
    label:(i,f)=>`${i} (z,y,x: ${flatCoordinate(i,f.shape).join(',')})`,
  },
  'mastery-scatter':{
    heading:'Explore the contributors to each bin',prereqs:[['gather','Gather'],['histogram','Histogram'],['mastery-adversarial','Adversarial tests']],
    question:'Predict each bin, including unused bins, and the sum of the bins.',
    model:'<p>Choose an output bin to see the signed inputs targeting it. These are source-defined contributors and reference values, not measured arrival order.</p><div id="mastery-coordinates" role="group" aria-label="Select a destination bin"></div><p id="mastery-coordinate" role="status"></p>',
    challenge:'For each input, read its destination after guarding the input index. Guard both bounds of the destination. Atomically add the signed contribution to its bin.',
    domain:'The case fixes INPUT, DEST, BINS and the host. The equal-length arrays contain 1–128 signed values from −100 to 100 and their destinations; 1–16 bins are allocated and every destination is in range.',
    pattern:'Use cuda.grid(1), one if checking i < n, read d = destinations[i] inside it, then guard 0 <= d and d < bins (d >= 0 is also allowed). Use cuda.atomic.add(out, d, values[i]) or bounded +, - and * arithmetic on that matching input and index. No non-atomic updates or other destinations. Only the named omission case admits i != 1.',
    guided:'Select Guided · omit contribution 1. Add and i != 1 to the input guard. Predict the affected bin and total; compare every bin after Run.',
    hint:'Check destination bounds before updating. Why can equal input and output totals hide a wrong destination? Why must colliding additions be atomic?',
    label:i=>`Bin ${i}`,
  },
  'mastery-block-choice':{
    heading:'Compare covering launches',prereqs:[['vector-add','Vector addition'],['divergence','Warps and divergence'],['mastery-volume','Volume indexing']],
    question:'Predict the grid width, surplus threads and full result.',
    model:'<p id="mastery-launch-model"></p><p>Both widths map one input per in-bounds thread. The counts are logical, not observed placement or hardware speed.</p>',
    challenge:'For N=129 choose WIDTH 32 or 64, predict the covering grid and extra threads, then write the guarded map of 3 × input − 2. Use the separate hypothetical worksheet below to predict admission with 512 shared bytes per block; it does not alter your program.',
    domain:'Keep the supplied N (1–160), all imports and host fixed. WIDTH may be 32 or 64; OMIT_LAST_BLOCK stays False except the exact named safe omission experiment with at least two covering blocks.',
    pattern:'Use cuda.grid(1) with a distinct index name, one if testing that index < n, then one matching out[index] assignment with values[index] and bounded +, - or * arithmetic.',
    guided:'Compare the 32- and 64-thread cases. Select Guided · omit the final block and set OMIT_LAST_BLOCK = True. Predict the first missing index.',
    hint:'Round N/WIDTH upward. Use one global index and guard it before accessing either array. Explain why distinct block widths can produce the same array yet do not establish speed.',
    label:i=>String(i),
  },
};

export function mountExtensionModel({slug,find}){
  let a,f,slice=0;
  const coords=find('mastery-coordinates');
  const selected=coords&&visualSelection(coords,i=>select(i));
  function select(i){
    selected.refresh([i]);
    if(slug==='mastery-volume'){
      const [,h,w]=a.shape,x=i%w,y=Math.floor(i/w),offset=(slice*h+y)*w+x;
      find('mastery-coordinate').textContent=`Voxel (z=${slice}, y=${y}, x=${x}) · flat offset ${offset}. Input ${a.input[offset]}, reference output ${a.oracle.out[offset]}. ${a.skip&&slice===a.shape[0]-1?'The named guard omits this slice.':'The logical guard admits this cell.'}`;
    }else{
      find('mastery-coordinate').textContent=`Bin ${i}: ${contributorText(f,i,Boolean(a.skip))}. Reference sum ${a.oracle.out[i]}.`;
    }
  }
  function draw(){
    if(!coords)return;
    const count=slug==='mastery-volume'?a.shape[1]*a.shape[2]:f.bins;
    const width=slug==='mastery-volume'?a.shape[2]:Math.min(4,f.bins);
    coords.style.gridTemplateColumns=`repeat(${width}, minmax(0, 1fr))`;
    coords.replaceChildren(...Array.from({length:count},(_,i)=>{
      const b=document.createElement('button');b.type='button';b.dataset.index=i;
      b.textContent=slug==='mastery-volume'?`${i%width},${Math.floor(i/width)}`:`Bin ${i}`;
      b.setAttribute('aria-label',slug==='mastery-volume'?`Slice ${slice}, row ${Math.floor(i/width)}, column ${i%width}`:`Bin ${i}`);
      return b;
    }));
    select(0);
  }
  if(slug==='mastery-volume')find('mastery-slice').onchange=e=>{slice=Number(e.target.value);draw();};
  return (admitted,fixture)=>{
    a=admitted;f=fixture;slice=0;
    if(slug==='mastery-volume'){
      const {grid,block}=a.launches[0],launched=grid.map((v,i)=>v*block[i]).reduce((x,y)=>x*y,1);
      find('mastery-launch-model').textContent=`Conceptual launch: grid (${grid.join(', ')}), block (${block.join(', ')}); ${launched} logical threads for ${a.input.length} cells. ${launched-a.input.length} lie outside at least one axis. Axis extents: x ${grid[0]*block[0]} for width ${a.shape[2]}, y ${grid[1]*block[1]} for height ${a.shape[1]}, z ${grid[2]*block[2]} for depth ${a.shape[0]}. The flat buffer has shape [${a.input.length}], logical shape [${a.shape.join(', ')}].`;
      find('mastery-slice').replaceChildren(...Array.from({length:a.shape[0]},(_,i)=>new Option(String(i),String(i))));
    }else if(slug==='mastery-block-choice'){
      const {grid,block}=a.launches[0],n=grid[0]*block[0];
      find('mastery-launch-model').textContent=`Conceptual launch: ${grid[0]} blocks × ${block[0]} threads = ${n} threads for ${f.n} values. ${n>=f.n?`${n-f.n} extra threads skip the guard.`:`${f.n-n} values have no launched owner.`}`;
    }
    draw();
  };
}

export const budgetMarkup=`<section id="mastery-budget" aria-labelledby="mastery-budget-title">
<h3 id="mastery-budget-title">Hypothetical SM resource worksheet</h3>
<p>A resident block occupies resources on an SM while admitted. Shared memory is on-chip storage allocated per block, visible to its threads. This invented machine has 2 SMs; each has 128 threads, 4 warp slots (32 lanes each), 4 block slots and 1024 shared bytes. Registers, allocation granularity and device-specific caps are excluded.</p>
<p>Round threads per block up to whole warps. For each resource, divide its per-SM budget by the per-block demand and round down to whole blocks. Zero shared bytes imposes no shared-memory cap. The smallest cap limits simultaneous blocks; ties name every limiting resource. For example, 32 threads and 256 bytes need one warp and yield four blocks per SM under every cap.</p>
<p>For a finite grid, at most the smaller of grid size and total capacity is resident. Under a toy equal-duration, non-overlapping grouping policy, round grid blocks divided by total capacity up to obtain the minimum groups. Real blocks can finish at different times; this is not a schedule or time prediction. The theoretical resident-warp fraction is resident warp slots divided by four, not achieved occupancy.</p>
<p>Choose hypothetical values below; they never change or launch the map kernel above. Impossible choices stay model-only.</p>
<div class="mastery-budget-inputs">
<label>Threads per block <input id="budget-width" type="number" min="1" max="1024" step="1" value="32"></label>
<label>Shared bytes per block <input id="budget-shared" type="number" min="0" max="65536" step="1" value="256"></label>
<label>Grid blocks <input id="budget-blocks" type="number" min="1" max="160" step="1" value="3"></label></div>
<p id="budget-status" role="status"></p>
<div id="budget-results"><table><caption>Whole-block caps per hypothetical SM</caption><thead><tr><th scope="col">Resource</th><th scope="col">Whole blocks</th></tr></thead><tbody id="budget-caps"></tbody></table><p id="budget-summary"></p></div>

<p>Try 64 threads / 512 bytes / 5 blocks to find a cap tie. Try 33 threads to see warp rounding, 0 shared bytes to remove that constraint, and 1025 shared bytes to find an impossible request. Compare a one-block grid to the same per-SM bounds.</p>
</section>`;
export function mountBudget(find){
  const controls=['budget-width','budget-shared','budget-blocks'].map(find);
  function update(){
    const [width,sharedBytes,blocks]=controls.map(e=>e.valueAsNumber);
    let b;
    try{b=budget({width,sharedBytes,blocks});}catch{
      find('budget-results').hidden=true;find('budget-status').textContent='Enter whole numbers within the labelled ranges: width 1–1024, bytes 0–65536, blocks 1–160. No program was run.';return;
    }
    find('budget-results').hidden=false;
    find('budget-status').textContent=b.capacity===0?'Impossible hypothetical request: no whole block fits. Do not launch such a configuration.':`Each block needs ${b.warpsPerBlock} warp ${b.warpsPerBlock===1?'slot':'slots'}. Limiting resources: ${b.limiting.join(', ')}.`;
    const labels={threads:'Threads',warps:'Warp slots',slots:'Block slots',shared:'Shared bytes'};
    find('budget-caps').replaceChildren(...Object.entries(b.bounds).map(([key,value])=>{const row=document.createElement('tr'),th=document.createElement('th'),td=document.createElement('td');th.scope='row';th.textContent=labels[key];td.textContent=value??'No constraint';row.append(th,td);return row;}));
    find('budget-summary').textContent=`At most ${b.residentBlocks} blocks and ${b.residentWarps} resident warps per SM (${b.residentWarps}/${machine.warps} = ${100*b.residentWarpFraction}% theoretical resident-warp fraction). Across both SMs: capacity ${b.capacity}; finite-grid bound ${b.finiteGridUpperBound}; minimum toy groups ${b.minimumToyGroups??'not defined'}.`;
  }
  for(const e of controls)e.addEventListener('input',update);update();
}
