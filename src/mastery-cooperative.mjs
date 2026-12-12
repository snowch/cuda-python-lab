// Bounded cooperative exercises. Only these barrier-uniform, bounded source
// patterns are admitted. The staged programs and independent oracles stay read-only.
import {visualSelection} from './visual-selection.mjs';

export const reductionRoute='mastery-hierarchical-reduction', compactionRoute='mastery-stable-compaction';
export const isCooperative=slug=>slug===reductionRoute||slug===compactionRoute;
export const cooperativeArrays=slug=>slug===reductionRoute?['partials','out']:['local','totals','prefix','out'];
export const shapeKey=(slug,name)=>name==='out'&&slug!==compactionRoute?'shape':name+'_shape';
export const dtypeKey=(slug,name)=>name==='out'&&slug!==compactionRoute?'dtype':name+'_dtype';

// Match a deliberately bounded grammar, with consistently renamed locals.
// Literal names of parameters, CUDA/Python primitives and the other locals
// are reserved: renaming cannot shadow a parameter or change an address.
const reserved=new Set('values partials out n count flags local totals prefix cuda int32 np range True False None and or not if else elif while for in def return pass break continue class import from as try except finally with yield global nonlocal lambda assert del raise is async await match case type'.split(' '));
const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,'\\$&');
function matches(lines,pattern){
  const seen=new Set();
  const regex=pattern.split(/(\$[A-Za-z]+)/).map(x=>{
    if(!x.startsWith('$'))return escape(x);
    const name=x.slice(1);
    if(seen.has(name))return '\\k<'+name+'>';
    seen.add(name);return '(?<'+name+'>[A-Za-z][A-Za-z0-9_]*)';
  }).join('');
  const m=lines.join('\n').match(new RegExp('^'+regex+'$'));
  if(!m)return false;
  const names=Object.values(m.groups??{});
  return names.length===new Set(names).size&&names.every(n=>!reserved.has(n));
}
const reducePattern=`    $lane = cuda.threadIdx.x
    $index = cuda.grid(1)
    $scratch = cuda.shared.array(4, dtype=int32)
    $scratch[$lane] = values[$index] if $index < n else 0
    cuda.syncthreads()
    $distance = 2
    while $distance > 0:
        if $lane < $distance:
            $scratch[$lane] += $scratch[$lane + $distance]
        cuda.syncthreads()
        $distance //= 2
    if $lane == 0:
        partials[cuda.blockIdx.x] = $scratch[0]`;
const combinePattern=(count,delta='')=>`    $total = 0
    for $index in range(${count}):
        $total += partials[$index]
    out[0] = $total${delta}`;
const combineDirect=`    out[0] = 0
    for $index in range(count):
        out[0] += partials[$index]`;
const localPattern=`    $lane = cuda.threadIdx.x
    $index = cuda.grid(1)
    $scratch = cuda.shared.array(4, dtype=int32)
    $scratch[$lane] = flags[$index] if $index < n else 0
    cuda.syncthreads()
    $distance = 1
    while $distance < 4:
        $previous = $scratch[$lane - $distance] if $lane >= $distance else 0
        cuda.syncthreads()
        if $lane >= $distance:
            $scratch[$lane] += $previous
        cuda.syncthreads()
        $distance *= 2
    if $index < n:
        local[$index] = $scratch[$lane]
    if $lane == 3:
        totals[cuda.blockIdx.x] = $scratch[$lane]`;
const fixupPattern=(skip=false,delta='')=>`    $index = cuda.grid(1)
    $block = cuda.blockIdx.x
    if $index < n${skip?' and $block == 0':''}:
        $offset = 0
        for $j in range($block):
            $offset += totals[$j]
        prefix[$index] = $offset + local[$index]${delta}`;
const fixupDirect=`    $index = cuda.grid(1)
    $block = cuda.blockIdx.x
    if $index < n:
        $rank = local[$index]
        for $j in range($block):
            $rank += totals[$j]
        prefix[$index] = $rank`;
const scatterPattern=`    $index = cuda.grid(1)
    if $index < n and flags[$index] == 1:
        $position = prefix[$index]
        if $position > 0 and $position <= n:
            out[$position - 1] = values[$index]`;

export function admitCooperative(slug,f,source,current,original,bodyLines){
  const error=message=>({error:message});
  if(!current||!original||/[\r\u0000-\u0008\u000b\u000c]/.test(source))return error('Keep the supplied complete program and ordinary line breaks.');
  if(current.header!==original.header||current.host!==original.host)return error('Keep the supplied inputs, imports, allocations, ordered launches and host fixed. Each block has four lanes; the combine kernel has one.');
  const reduction=slug===reductionRoute;
  const signatures=reduction?['block_sum(values, partials, n)','combine(partials, out, count)']:['local_scan(flags, local, totals, n)','fixup(local, totals, prefix, n)','scatter(values, flags, prefix, out, n)'];
  const kernels=current.kernels.split(/(?:^|\n)@cuda\.jit\n/).slice(1);
  if(kernels.length!==signatures.length)return error('Keep all supplied kernel signatures in order.');
  const bodies=kernels.map((k,i)=>k.startsWith('def '+signatures[i]+':\n')?bodyLines(k.slice(('def '+signatures[i]+':\n').length)):null);
  if(bodies.includes(null))return error('Keep all supplied kernel signatures in order.');
  const blank=bodies.map(l=>l.length===1&&l[0]==='    pass');
  const accepts=(i,...patterns)=>blank[i]||patterns.some(p=>matches(bodies[i],p));
  let skip='';
  if(reduction){
    if(!accepts(0,reducePattern))return error('Use four shared slots, zero padding, distance 2 then 1 and unconditional block barriers. Lane 0 writes its block partial. Do not guard or remove a barrier.');
    const firstOnly=f.id==='first-partial-only'&&matches(bodies[1],combinePattern('1'));
    if(!firstOnly&&!accepts(1,combinePattern('count'),combineDirect,combinePattern('count',' + 1'),combinePattern('count',' - 1')))return error('Combine with a serial loop over range(count), then write out[0]. Only the named diagnostic may use range(1).');
    if(firstOnly)skip='The named diagnostic combines only partial 0.';
  }else{
    if(!accepts(0,localPattern))return error('Use the four-slot inclusive scan with zero padding, distance 1 then 2, and both unconditional barriers per distance. Keep the guarded local write and lane 3 total.');
    const firstOnly=f.id==='skip-later-blocks'&&matches(bodies[1],fixupPattern(true));
    if(!firstOnly&&!accepts(1,fixupPattern(),fixupDirect,fixupPattern(false,' + 1'),fixupPattern(false,' - 1')))return error('Compute the prefix from the matching local rank and all preceding block totals. Only the named diagnostic may omit later blocks.');
    if(!accepts(2,scatterPattern))return error('Guard i < n and flag == 1 before reading rank; guard 0 < position <= n before writing values[i] to out[position - 1]. Do not change the destination or remove either guard.');
    if(firstOnly)skip='The named fixup omits later blocks. Their poisoned ranks cannot be used as destinations.';
  }
  // With a blank local_scan, both local and totals remain negative sentinels,
  // so guarded scatter cannot write. A blank fixup also leaves negative ranks.
  // Uniform ±1 offsets preserve distinct positive ranks, with guard clipping.
  const grid=[Math.ceil(f.input.length/4),1,1],block=[4,1,1];
  const launches=signatures.map((s,i)=>reduction&&i===1?{kernel:'combine',grid:[1,1,1],block:[1,1,1]}:{kernel:s.split('(')[0],grid,block});
  return {oracle:f.oracle,input:f.input,known:!f.challenge&&(source===f.program||source===f.guided),blank:blank.some(Boolean),coverage:true,skip,launches};
}

const patternNote='Use consistent distinct local variable names (or the names in the worked example), four-space indentation and the matching signatures. Each kernel can be blank (pass). The supplied host and constants stay fixed.';
export const cooperativeContent={
  [reductionRoute]:{
    heading:'Explore the partial sums',prereqs:[['reduction','Reduction'],['sync-debug','Block barriers'],['mastery-block-choice','Block width']],
    question:'Predict every partial and the final single value, including zero padding.',
    model:'<p>Choose a block to inspect its four input slots, padding and partial. This is a source-derived reference, not a measured execution order.</p><div id="mastery-coordinates" role="group" aria-label="Select a block"></div><p id="mastery-coordinate" role="status"></p><p id="mastery-launch-model"></p>',
    challenge:'Write block_sum and combine. Pad the partial block with zero; reduce four shared values at distances 2 and 1 with unconditional barriers. Lane 0 stores its block partial. The serial combine kernel sums every partial.',
    domain:'The fixed input has 1–16 signed integers from −100 to 100. Four threads per block; the fixed ceiling launch covers the input. The second launch is exactly one thread. No input, launch, allocation or host edits.',
    constraints:'Keep the signatures; use a four-element int32 shared array, guarded input load with zero padding, a distance-halving loop with unconditional barriers, and a lane-0 partial write. The serial combine uses a bounded loop over partials.',
    patterns:[
      'block_sum: use lane = cuda.threadIdx.x, i = cuda.grid(1), scratch = cuda.shared.array(4, dtype=int32), scratch[lane] = values[i] if i < n else 0 and a barrier. Set distance = 2; while distance > 0, add scratch[lane + distance] to scratch[lane] only if lane < distance. All lanes call cuda.syncthreads() after that if, then halve distance (//= 2). If lane == 0 write partials[cuda.blockIdx.x] = scratch[0].',
      'combine: initialize total = 0, loop for j in range(count): total += partials[j], then out[0] = total. Alternatively initialize out[0] = 0 and accumulate there in the serial loop. A final total + 1 or total - 1 is admitted for comparison but should fail. Only the named diagnostic allows range(1).',
      patternNote,
    ],
    guided:'Select Guided · combine only the first partial. Change range(count) to range(1) in combine. Predict both partials and the incomplete total.',
    hint:'Every lane reaches every shared-memory barrier. Explain why the final partial may include padding, and why an ordinary block barrier cannot replace the second launch.',
    label:i=>String(i),
  },
  [compactionRoute]:{
    heading:'Explore local ranks and block totals',prereqs:[['scan','Inclusive scan'],[reductionRoute,'Partial sums'],['mastery-scatter','Scatter']],
    question:'Predict local ranks, block totals, global prefix and the capacity buffer, including unused slots.',
    model:'<p>Choose a block to inspect its flags, local ranks, preceding total and global prefix. This is source-derived reference arithmetic, not a measured trace.</p><div id="mastery-coordinates" role="group" aria-label="Select a block"></div><p id="mastery-coordinate" role="status"></p><p id="mastery-launch-model"></p>',
    challenge:'Write local_scan, fixup and scatter. Keep all lanes at each barrier, carry preceding block totals into the prefix, and write each kept value at index global prefix − 1 if that index is in range.',
    domain:'The fixed equal-length arrays have 1–16 signed values from −100 to 100 and flags 0 or 1. Every launch uses four threads per block and the fixed ceiling grid. Keep the inputs, allocations, launches and host unchanged.',
    constraints:'Keep the signatures; use a four-element int32 shared array and a distance-doubling scan with unconditional read/update barriers. Compute ranks from preceding totals in a bounded loop; scatter only kept values with an in-range rank.',
    patterns:[
      'local_scan: use lane = cuda.threadIdx.x, i = cuda.grid(1), scratch = cuda.shared.array(4, dtype=int32), scratch[lane] = flags[i] if i < n else 0 and a barrier. Set distance = 1; while distance < 4, read previous = scratch[lane - distance] if lane >= distance else 0, then all lanes wait with cuda.syncthreads(). If lane >= distance add previous to scratch[lane]; all lanes wait again, then distance *= 2. If i < n write local[i] = scratch[lane]; if lane == 3 write totals[cuda.blockIdx.x] = scratch[lane].',
      'fixup: get i = cuda.grid(1) and block = cuda.blockIdx.x, guard i < n, set offset = 0 and sum totals[j] for j in range(block) into offset, then prefix[i] = offset + local[i]. Alternatively initialize rank = local[i], add each preceding total directly and assign prefix[i] = rank. Uniform + 1 or - 1 on the computed prefix is admitted for comparison but should fail; only the named diagnostic permits and block == 0.',
      'scatter: get i = cuda.grid(1), guard i < n and flags[i] == 1; read position = prefix[i]; require position > 0 and position <= n, then write out[position - 1] = values[i]. This bounds guard does not prove the ranks are correct.',
      patternNote,
    ],
    guided:'Select Guided · omit later-block fixup. In fixup only, change if i < n: to if i < n and block == 0:. Predict which ranks remain −9999 and which kept values never reach the output.',
    hint:'Ranks include every preceding block, including zero-total blocks. Why does subtracting one from an inclusive rank give a zero-based destination? Why do the separate launches matter?',
    label:i=>String(i),
  },
};

export function mountCooperativeModel({slug,find}){
  let f,a;
  const coords=find('mastery-coordinates');
  const selected=visualSelection(coords,select);
  function select(block){
    selected.refresh([block]);
    const start=block*4,values=f.input.slice(start,start+4);
    const pads=4-values.length;
    if(slug===reductionRoute){
      const slots=[...values,...Array(pads).fill(0)];
      find('mastery-coordinate').textContent=`Block ${block}: slots [${slots.join(', ')}]${pads?' ('+pads+' padding zero'+(pads===1?'':'s')+')':''}. Distance 2: lanes 0/1 hold ${slots[0]+slots[2]} and ${slots[1]+slots[3]}; distance 1: lane 0 writes ${f.oracle.partials[block]}.`;
    }else{
      const flags=f.flags.slice(start,start+4),preceding=f.oracle.totals.slice(0,block).reduce((s,v)=>s+v,0);
      find('mastery-coordinate').textContent=`Block ${block}: values [${values.join(', ')}], flags [${flags.join(', ')}]${pads?' (pad '+pads+' absent lanes with zero)':''}; local ranks [${f.oracle.local.slice(start,start+4).join(', ')}]; total ${f.oracle.totals[block]}; preceding total ${preceding}; global prefix [${f.oracle.prefix.slice(start,start+4).join(', ')}]. ${a.skip&&block>0?'Named fixup omits this block; ranks stay poisoned.':'Each kept value goes to index global prefix − 1.'}`;
    }
  }
  return (admitted,fixture)=>{
    a=admitted;f=fixture;
    const count=Math.ceil(f.input.length/4);
    coords.style.gridTemplateColumns=`repeat(${Math.min(4,count)}, minmax(0, 1fr))`;
    coords.replaceChildren(...Array.from({length:count},(_,i)=>{const b=document.createElement('button');b.type='button';b.dataset.index=i;b.textContent='Block '+i;return b;}));
    select(0);
    find('mastery-launch-model').textContent=slug===reductionRoute?
      `Reference partials [${f.oracle.partials.join(', ')}]; combine all gives ${f.oracle.out[0]}. ${a.skip?'The named edit consumes only partial 0.':''} Conceptual launch: ${count} blocks × 4 lanes, then 1 block × 1 lane.`:
      `Reference block totals [${f.oracle.totals.join(', ')}]. ${f.flags.reduce((s,v)=>s+v,0)} values kept in input order. Conceptual launches: local_scan, fixup and scatter, each ${count} blocks × 4 lanes.`;
  };
}
