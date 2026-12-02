export const title="Why can extra live values limit work?";
export const prerequisite=["warp-eligibility","vector-add","reduction"];
export const explanation=`A register holds a value private to a thread. A value is live from its definition until its last use. In the example a and b are both needed by the final add, so both are live together. A compiler can reuse a register after a value dies. A spill moves a value to thread-private local memory and reloads it later; local memory is not the same thing as shared memory or on-chip registers. Virtual PTX registers are names in an intermediate program, not a count of physical registers allocated by the final compiler.

In the small calculated model, assume 64 available register slots, four threads per teaching group, at most four groups, and ignore all other limits and allocation granularity. With four registers per thread, one group needs 16 slots. Predict how many groups fit with eight registers per thread. A real warp has 32 lanes; these groups are deliberately small. This is not an occupancy estimate for a real GPU. The live-value view uses one slot per named temporary and ignores input/output addresses. Every read in this small example is the last read of its named temporary; it is not a general liveness analyser for repeated reads or branches. If three slots are required but only two are available, at least one live value needs another location under these assumptions; the compiler may instead recompute or change the schedule.

Run Chain and Independent. Each thread computes (a+b)+(c+d) or ((a+b)+c)+d using bounded integers; compare full output. Equal mathematical work and equal output do not establish equal instruction schedules, physical registers or throughput. Change the final add to subtract for a safe counterexample. Held out: finish the blank kernel on five different tuples. Optional native investigation: compare compiler-emitted PTX with native Launch Statistics register allocation, local-memory traffic and measured timing; record tool versions and never count PTX names as physical registers.`;
export function budget(slots,threads,registers,limit){
  if(![slots,threads,registers,limit].every(x=>Number.isInteger(x)&&x>0&&x<=1024))throw RangeError("bounded positive integers");
  const perGroup=threads*registers,groups=Math.min(limit,Math.floor(slots/perGroup));
  return {registerSlots:slots,threadsPerGroup:threads,registersPerThread:registers,slotsPerGroup:perGroup,residentGroups:groups,unusedSlots:slots-groups*perGroup};
}
export function liveRows(steps,capacity){
  if(!Number.isInteger(capacity)||capacity<1||capacity>8||steps.length>12)throw RangeError("bounded example");
  const used=new Set(),defined=new Set();
  for(const {define,use} of steps){
    for(const x of use){if(used.has(x))throw Error("Repeated reads are outside this last-use-only model");used.add(x);}
    if(define){if(defined.has(define))throw Error("Repeated definitions are outside this model");defined.add(define);}
  }
  const live=new Set();
  return steps.map(({statement,define,use})=>{
    for(const x of use)if(!live.has(x))throw Error("value used before definition");
    // Snapshot before last-use retirement; result can reuse a retiring slot.
    const before=[...live];
    for(const x of use)live.delete(x);
    if(define)live.add(define);
    const peak=Math.max(before.length,live.size);
    return {statement,before:before.join(", ")||"None",after:[...live].join(", ")||"None",peakLive:peak,extraLocations:Math.max(0,peak-capacity)};
  });
}
const sequence=[{statement:"a = load A",define:"a",use:[]},{statement:"b = load B",define:"b",use:[]},{statement:"c = load C",define:"c",use:[]},{statement:"t = a + b",define:"t",use:["a","b"]},{statement:"out = t + c",define:null,use:["t","c"]}];
export const scenarios=[
  {label:"Register budget",question:"64 slots; 4 threads per group; maximum 4 groups. Predict how many groups fit at 4, 8 and 16 registers/thread.",rows:()=>[4,8,16].map(n=>budget(64,4,n,4))},
  {label:"Two live slots",question:"Follow the last uses of a, b and c. Predict when three live values exceed two slots.",rows:()=>liveRows(sequence,2)},
  {label:"Held-out budget",question:"96 slots; 8 threads/group; maximum 6 groups. Predict resident groups at 3 and 5 registers/thread.",rows:()=>[3,5].map(n=>budget(96,8,n,6))}
];
const terms=[[1,2,3,4],[-3,2,-1,4],[7,0,-2,1]];
export const fixtures=[{id:"chain",terms},{id:"independent",terms,tree:true},{id:"subtract",terms,tree:true,counterexample:true},{id:"held-out",terms:[[9,-4,2,1],[0,0,3,-2],[-1,-2,4,8],[5,6,-3,-4],[2,-8,7,-1]],tree:true}];
export function expected(f){
  const out=f.terms.map(v=>v.reduce((a,b)=>a+b,0));
  const oracle={out,shape:[out.length],dtype:"int32"};
  return {oracle,observed:f.counterexample?{...oracle,out:f.terms.map(([a,b,c,d])=>a+b-c-d)}:oracle};
}
export function program(f){
  return `import numpy as np
from numba_cuda_mlir import cuda

TERMS = ${JSON.stringify(f.terms)}

@cuda.jit
def combine(values, out, n):
    i = cuda.grid(1)
    if i < n:
        a = values[4*i]
        b = values[4*i+1]
        c = values[4*i+2]
        d = values[4*i+3]
        ${f.tree?"left = a + b\\n        right = c + d\\n        out[i] = left "+(f.counterexample?"-":"+")+" right":"out[i] = ((a + b) + c) + d"}

n = len(TERMS)
assert 1 <= n <= 8
values = cuda.to_device(np.array(TERMS, dtype=np.int32).reshape(-1))
out = cuda.to_device(np.full(n, -9999, dtype=np.int32))
combine[1, 8](values, out, n)
result = out.copy_to_host()
print("out =", result.tolist())
print("shape =", list(result.shape))
print("dtype =", str(result.dtype))
`.replaceAll("\\n","\n");
}
