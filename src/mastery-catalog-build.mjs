// Production catalog consumes accepted staged chapters without modifying their sources.
import {readFile} from 'node:fs/promises';
import * as batch1 from '../docs/curriculum-expansion/m3-batch-1/cases.mjs';
import * as batch2 from '../docs/curriculum-expansion/m3-batch-2/cases.mjs';
import * as batch3 from '../docs/curriculum-expansion/m3-batch-3/cases.mjs';

const details={
  rectangular:{
    title:'Own a rectangular output cell',
    summary:'Choose a launch, guard both axes, then write an independent kernel for a different rectangle.',
    intro:['The global x coordinate identifies a column and y identifies a row. A ceiling launch rounds each block count up to cover the entire matrix. Threads outside either axis must skip the array access.'],
    prerequisites:['vector-add','grid-stride','coalescing'],
    labels:{worked:'Worked · 3 rows × 5 columns','floor-grid':'Guided · floor division','held-out-tall':'Independent · 5 rows × 2 columns','held-out-thin':'Independent · 1 row × 3 columns'},
    explain:'The row-major array uses row, column indexing. Coverage depends on both launch dimensions; the final block may contain extra threads.',
    sourceTarget:'def kernel(',
  },
  adversarial:{
    title:'Design a test that exposes a missing write',
    summary:'Compare values, launch coverage and a separate atomic visit-count experiment.',
    intro:['A zero-initialized output can hide missing writes when the correct value is zero. A sentinel is a value outside the expected result range. Atomic addition makes each counter increment indivisible, so repeated visits can be counted.'],
    prerequisites:['vector-add','grid-stride','histogram'],
    labels:{worked:'Worked · five signed values','masked-missing-writes':'Guided · masked missing writes','sentinel-reveals':'Guided · sentinel reveals the gap','duplicate-visits':'Guided · repeated atomic visits','held-out':'Independent · seven signed values'},
    explain:'The diagnostic kernel is a separate launch. Matching its counts does not establish the output kernel’s visits or race freedom. A correct result is evidence for this tested case.',
    sourceTarget:'def double(',
  },
  volume:{
    title:'Own a cell in a three-dimensional volume',
    summary:'Choose a covering three-axis launch, calculate a flat offset and detect an omitted slice.',
    intro:['A voxel is one cell in a volume, at a depth (z), row (y) and column (x). C-contiguous order stores x fastest, then y, then z. A flat buffer has one dimension even when the logical shape has three. Each earlier slice holds height × width cells; each earlier row holds width cells. For depth z, row y and column x, the flat index is (z × height + y) × width + x. In the worked 3 × 2 × 5 volume, (z=1, y=1, x=2) has flat offset (1 × 2 + 1) × 5 + 2 = 17. cuda.grid(3) gives the global x, y and z coordinates.'],
    prerequisites:['mastery-rectangular','vector-add','coalescing'],
    labels:{worked:'Worked · depth 3 × height 2 × width 5','skip-last-slice':'Guided · omit the last slice','held-out-noncubic':'Independent · 2 × 3 × 2 volume','held-out-single-depth':'Independent · 1 × 3 × 1 volume'},
    explain:'A three-axis guard skips extra threads on any axis. A covering launch alone cannot prove that every in-bounds thread wrote; the sentinel can reveal an omitted slice.',
    sourceTarget:'def volume(',batch:2,
  },
  scatter:{
    title:'Sum contributions into destination bins',
    summary:'Use atomic addition for repeated destinations and compare each bin, not just the total.',
    intro:['Gather reads values from selected input addresses. Scatter sends each input contribution to a destination bin, so different input indices may target one bin. A bin is an output position that accumulates values. Atomic addition updates one bin indivisibly: even when multiple threads target it, each signed contribution is included. A destination guard prevents writes outside the allocated bins.'],
    prerequisites:['gather','histogram','mastery-adversarial'],
    labels:{worked:'Worked · repeated and unused bins','skip-one-contribution':'Guided · omit contribution 1','held-out-mixed':'Independent · mixed signs and repeated bins','held-out-distinct':'Independent · distinct destinations'},
    explain:'Conservation compares the sum of input contributions with the sum of the bins. Equal totals alone cannot prove that the contributions reached the correct bins; compare each bin with its independently grouped reference.',
    sourceTarget:'def scatter(',batch:2,
  },
  'block-choice':{
    title:'Choose a block width and reason about resource limits',
    summary:'Compare actual covering launches, then calculate hypothetical whole-block admission bounds.',
    intro:['A block is a group of threads, not a streaming multiprocessor (SM). CUDA groups threads in warps of 32 lanes. A partial warp still needs a warp slot. A ceiling launch rounds the number of blocks up to cover an input; extra threads must skip their work under a bounds guard.'],
    prerequisites:['vector-add','divergence','mastery-volume'],
    labels:{'worked-32':'Worked · 70 values, width 32','compare-64':'Compare · 70 values, width 64','held-out-129':'Independent · 129 values, choose width','omit-final-block':'Guided · omit the final block'},
    explain:'Different launch widths can produce the same output. Resource budgets constrain simultaneous resident blocks; actual placement, occupancy, and speed need other evidence. The hypothetical worksheet is not a measurement of this map kernel.',
    sourceTarget:'def map_values(',batch:3,
  },
  'hierarchical-reduction':{
    title:'Combine partial block sums',
    summary:'Reduce four lanes per block, then combine every partial in a separate kernel.',
    intro:['A partial sum is the sum of one block’s inputs. Four threads load one value each into shared memory (scratch space for that block); an extra lane loads zero. In the worked seven-value input, block 0 sums 3, −2, 5, 1 to 7. Block 1 sums −4, 8, 2 and a padding zero to 6. The final sum is 7 + 6 = 13.',
      'A reduction combines several values into one. Within a block, cuda.syncthreads() makes every thread wait until the others reach the same barrier. Starting at distance 2, lanes 0 and 1 add their partners; after the barrier, lane 0 adds lane 1 at distance 1. All four lanes reach each barrier, even padded lanes. Lane 0 writes one partial for its block.',
      'An ordinary block barrier cannot wait for other blocks. The next kernel is launched after the first in the same stream (an ordered queue of GPU work). One thread reads all partials using a loop that includes every block. The second launch consumes completed partials, not another block’s shared memory.'],
    prerequisites:['reduction','sync-debug','mastery-block-choice'],
    labels:{worked:'Worked · seven values','first-partial-only':'Guided · combine only the first partial','held-out-three-blocks':'Independent · nine values, three blocks','held-out-one':'Independent · one negative value'},
    explain:'Predict both partials and the single final value. Padding with zero keeps the sum unchanged while all lanes reach the barriers. The second kernel must consume every partial, including a final partial block.',
    sourceTarget:'def block_sum(',
  },
  'stable-compaction':{
    title:'Compact kept values in their original order',
    summary:'Scan keep flags within blocks, add preceding block totals, then scatter to unique ranks.',
    intro:['Compaction keeps selected values and packs them into consecutive output slots. A flag of 1 keeps its value; 0 discards it. Stable compaction preserves input order, including repeated values. In the worked input [9, −3, 9, 6, 2, 7, −4] with flags [1, 0, 1, 0, 1, 1, 0], the kept values are [9, 9, 2, 7].',
      'An inclusive scan sums flags up to and including the current index. The local scan first computes these ranks within each block of four, padding absent lanes with zero. For flags [1, 0, 1, 0], the local ranks are [1, 1, 2, 2] and the block total is 2. At distances 1 and 2, read the previous scratch value before all lanes reach a barrier; update after that barrier and wait again before the next distance.',
      'The next launch adds the totals of all preceding blocks to each local rank. An empty middle block has total zero: later ranks still include earlier kept values. Finally a separate scatter launch writes only kept values at global rank minus one. Each kept input has a different rank, so the writes do not collide. Ordinary block barriers cannot coordinate different blocks; the ordered launches make the preceding results available.'],
    prerequisites:['scan','mastery-hierarchical-reduction','mastery-scatter'],
    labels:{worked:'Worked · seven values with repeats','skip-later-blocks':'Guided · omit later-block fixup','held-out-empty-middle-block':'Independent · empty middle block','held-out-all-discarded':'Independent · all flags zero'},
    explain:'Compare local ranks, block totals, global prefix and the full capacity buffer. Sentinel −9999 marks unused slots; a fixed capacity of N slots is not the number kept. With all flags zero, totals and ranks are zero and no scatter writes occur.',
    sourceTarget:'def local_scan(',
  },
};
function blank(source){
  // Preserve accepted imports, signatures, input and host, replacing every body.
  return source.replace(/(^def (?:kernel|double|count_visits|volume|scatter|map_values|block_sum|combine|local_scan|fixup)\([^\n]+\):\n)[\s\S]*?(?=\n\n(?:@cuda\.jit|def main\(\):))/gm,'$1    pass');
}
export async function buildMasteryCatalog(){
  const result={};
  for(const [lab,info] of Object.entries(details)){
    const batch=info.batch??1, api=[null,batch1,batch2,batch3][batch];
    const base=await readFile(new URL('../docs/curriculum-expansion/m3-batch-'+batch+'/'+lab+'.py',import.meta.url),'utf8');
    const slug='mastery-'+lab;
    const blockChallenge=batch===3?await readFile(new URL('../docs/curriculum-expansion/m3-batch-3/challenge.py',import.meta.url),'utf8'):null;
    const description=(source,challenge)=>source.replace(/^"""[\s\S]*?"""/,challenge?'"""Independent practice: fill the blank kernel body in the course task."""':'"""Course practice: read the selected task and predict before Run."""');
    // The production learning path puts the diagnostic before independent work.
    // Preserve the accepted staged source/case identity; only order its presentation.
    const ordered=batch===3?['worked-32','compare-64','omit-final-block','held-out-129'].map(id=>{
      const fixture=api.cases.find(f=>f.id===id);
      if(!fixture)throw new Error('Missing accepted block-choice case '+id);
      return fixture;
    }):api.cases.filter(f=>f.lab===lab);
    const fixtures=ordered.map(f=>{
      const canonicalCase=batch===1?{...f,edits:[]}:batch===2?{...f,edit:undefined}:{...f,negative:false};
      const challenge=f.id.startsWith('held-out');
      const canonical=description(api.program(base,canonicalCase),challenge);
      const guided=(f.edits||f.edit||f.negative)?description(api.program(base,f),false):null;
      const {oracle,observed}=api.expected(f);
      return {...f,id:f.id,label:info.labels[f.id],challenge,program:challenge?(blockChallenge?description(api.program(blockChallenge,{...f,width:64,negative:false}),true):blank(canonical)):canonical,
        guided,oracle,observed};
    });
    result[slug]={title:info.title,summary:info.summary,intro:info.intro,prerequisites:info.prerequisites,
      explain:info.explain,sourceTarget:info.sourceTarget,native:'Optional native export requires an independently supported NVIDIA environment. Browser practice uses GPGPU-Sim.',
      exercise:[],predict:'Predict the complete output before running.',cases:fixtures};
  }
  return result;
}
