export const title = "What runs while a warp waits?";
export const prerequisite = ["vector-add","grid-stride","divergence"];
export const explanation = `A block contains threads. An SM (streaming multiprocessor) holds blocks; a warp groups up to 32 threads for instruction execution. A resident warp has resources assigned. An eligible warp has its next instruction ready. An issued warp has been selected to execute an instruction.

This teaching model holds one or two resident warps, with one instruction issue opportunity per slot. Each warp issues a load, waits for two intervening slots, then issues an add dependent on that load. A load in slot 0 is ready in slot 3. Round-robin chooses an eligible warp. Slots are teaching units, not GPU cycles; placement and actual memory latency are not measured.

Select One warp. Predict the number of unused issue opportunities, then click Next. Read resident, eligible, waiting, issued and completed. Previous revisits a row; Reset returns to the first slot. Select Two warps and compare unused opportunities, not equal-work runtime (two warps do twice the work). Challenge: set wait to four slots, predict a slot in which neither warp is eligible, then step to check.

Run Chain in the real editor, then Tree. Each thread sums four small signed integers. The tree has two independent first sums; the chain has serial dependencies. Predict the same output. The compiler may reassociate these expressions; inspect PTX before claiming different instructions. A functional run checks arithmetic, not warp scheduling. In Chain change the final + to - and run; compare the entire output to the independent sum. Restore. In Held out, write the four-term sum from scratch, including the partial block. Explain why a correct sum does not prove latency hiding.`;
export function schedule(warps,wait){
  if(![1,2].includes(warps)||![0,2,4].includes(wait))throw RangeError("Unsupported teaching case");
  const states=Array.from({length:warps},()=>({pc:0,ready:0})); let cursor=0;const rows=[];
  for(let slot=0;states.some(s=>s.pc<2);slot++){
    const eligible=[],waiting=[],completed=[];
    states.forEach((s,i)=>(s.pc===2?completed:s.ready<=slot?eligible:waiting).push(i));
    let issued=null,instruction=null;
    for(let j=0;j<warps;j++){
      const i=(cursor+j)%warps;if(!eligible.includes(i))continue;
      const s=states[i];issued=i;instruction=s.pc===0?"load":"add";
      if(s.pc===0)s.ready=slot+wait+1;
      s.pc++;cursor=(i+1)%warps;break;
    }
    rows.push({slot,resident:states.map((_,i)=>i),eligible,waiting,completed,issued,instruction});
  }
  return rows;
}
export const scenarios=[
  {label:"One warp",rows:()=>schedule(1,2)},
  {label:"Two warps",rows:()=>schedule(2,2)},
  {label:"Two warps, no wait",rows:()=>schedule(2,0)},
  {label:"Two warps, four-slot wait",rows:()=>schedule(2,4)}
];
const terms=[[1,-2,4],[2,3,-1],[3,-4,5],[4,5,-2]];
export const fixtures=[
  {id:"chain",terms,tree:false},
  {id:"tree",terms,tree:true},
  {id:"subtract",terms,tree:false,counterexample:true},
  {id:"held-out",terms:[[3,0,-1,8,4],[-4,1,2,3,-2],[2,4,5,-1,-2],[6,-5,0,2,3]],tree:false}
];
export function expected(f){
  const out=f.terms[0].map((_,i)=>f.terms.reduce((s,v)=>s+v[i],0));
  const oracle={out,shape:[out.length],dtype:"int32"};
  return {oracle,observed:f.counterexample?{...oracle,out:out.map((v,i)=>v-2*f.terms[3][i])}:oracle};
}
export function program(f){
  return `import numpy as np
from numba_cuda_mlir import cuda

TERMS = ${JSON.stringify(f.terms)}
TREE = ${f.tree?"True":"False"}

@cuda.jit
def packed_sum(values, out, n, tree):
    i = cuda.grid(1)
    if i < n:
        if tree:
            left = values[i] + values[n+i]
            right = values[2*n+i] + values[3*n+i]
            out[i] = left + right
        else:
            x = values[i] + values[n+i]
            y = x + values[2*n+i]
            out[i] = y ${f.counterexample?"-":"+"} values[3*n+i]

n = len(TERMS[0])
assert 1 <= n <= 8 and len(TERMS) == 4
assert all(len(v) == n for v in TERMS)
assert all(abs(x) <= 100 for v in TERMS for x in v)
# Four consecutive groups, each of length n.
device = cuda.to_device(np.array(TERMS, dtype=np.int32).reshape(-1))
out = cuda.to_device(np.full(n, -9999, dtype=np.int32))
packed_sum[(n+3)//4, 4](device, out, n, TREE)
result = out.copy_to_host()
print("out =", result.tolist())
print("shape =", list(result.shape))
print("dtype =", str(result.dtype))
`;
}
