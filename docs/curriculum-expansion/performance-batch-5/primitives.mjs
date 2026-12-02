export const title="How can lanes exchange values?";
export const prerequisite=["warp-eligibility","mastery-hierarchical-reduction"];
export const explanation=`A warp contains 32 lanes on NVIDIA GPUs. The active mask is a bit mask naming participating lanes (bit zero names lane zero). A shuffle copies a value from a named participating lane, a ballot collects predicate bits, and a vote answers whether any or all participating lanes satisfy a predicate. All named lanes must execute the same synchronized operation with the same mask. A shuffle source must participate; do not execute an inactive-lane read. In a four-lane model, values [3,0,7,2] with mask 7 name lanes 0,1,2. A positive predicate has ballot 5 (bits 0 and 2); any is true and all is false. Shuffle from lane 2 gives 7 to each participant. A warp sum can combine values in pairs: for lanes 0,1,2, first lane 0 adds lane 1, lane 2 carries its own value, then lane 0 adds lane 2. Every named lane would still participate in each synchronized exchange; lanes not combining select themselves as a legal source. This is a calculated reduction tree, not a claim that the browser executes a warp shuffle. A non-power-of-two active group needs care and must not assume every partner exists.

Predict the next result for All four, Three lanes and Held out. The step table is calculated, not a device trace. Compare Three lanes with One predicate changes: only lane 1 changes from 0 to 1, mask 7 stays fixed. Predict the ballot and sum. In the browser editor select the partial case, edit VALUES from [3,0,7,2] to [3,1,7,2], and Run. Independently calculate out[0] (3+1+7 = 11) and out[1] (three positive participants). The ballot 7 belongs to the model, not to this kernel's output. Explain why the partial mask excludes a lane even when its value is positive. The browser program computes the same masked sum and predicate count by reading a bounded array with one thread; it is a functional reference experiment, not a warp primitive. Restore addition after the safe negative. Held out: finish the blank guarded aggregate on the unseen mask. Separate capability probes use full 32-lane warps and uniform full masks; if compilation fails, retain the exact error and use the analytical model, not a fake intrinsic. A supported probe establishes only its exact program, not arbitrary masks or hardware timings. Native follow-up: run legal full-mask and explicitly converged partial-mask cases with an installed CUDA binding and compare full outputs.`;
export function maskRows(values,mask,source){
  if(values.length!==4||values.some(v=>!Number.isInteger(v)||Math.abs(v)>100)||!Number.isInteger(mask)||mask<1||mask>15||!Number.isInteger(source)||source<0||source>3||!(mask&(1<<source)))throw RangeError("Source lane must participate");
  const lanes=values.map((v,i)=>({v,i})).filter(({i})=>mask&(1<<i));
  const ballot=lanes.filter(x=>x.v>0).reduce((m,x)=>m|(1<<x.i),0);
  const stages=[];let active=lanes.map(x=>({lane:x.i,total:x.v}));
  while(active.length>1){
    const next=[],pairs=[];
    for(let i=0;i<active.length;i+=2){
      const left=active[i],right=active[i+1];
      pairs.push(right?"Lane "+left.lane+" adds lane "+right.lane:"Lane "+left.lane+" carries");
      next.push({lane:left.lane,total:left.total+(right?.total??0)});
    }
    stages.push({operation:"Calculated reduction round "+(stages.length+1),pairs:pairs.join("; "),remaining:next.map(x=>"Lane "+x.lane+": "+x.total).join("; ")});
    active=next;
  }
  return [{operation:"Participation",mask,lanes:lanes.map(x=>x.i).join(", ")},
    {operation:"Ballot (positive)",ballot,positiveCount:lanes.filter(x=>x.v>0).length,any:ballot!==0,all:ballot===mask},
    {operation:"Shuffle from lane "+source,result:lanes.map(()=>values[source])},
    ...stages,{operation:"Sum",result:active[0].total}];
}
export const scenarios=[
 {label:"All four",question:"Values 3, 0, 7, 2; mask 15; source lane 2. Predict the ballot and sum.",rows:()=>maskRows([3,0,7,2],15,2)},
 {label:"Three lanes",question:"Same values, mask 7; source lane 2. Which bit disappears?",rows:()=>maskRows([3,0,7,2],7,2)},
 {label:"One predicate changes",question:"Values 3, 1, 7, 2; mask 7; source lane 2. Only lane 1 changes from zero to positive. Predict ballot, positive count and sum.",rows:()=>maskRows([3,1,7,2],7,2)},
 {label:"Held out",question:"Values −2, 6, 4, 9; mask 10; source lane 1. Predict ballot, shuffle and sum.",rows:()=>maskRows([-2,6,4,9],10,1)}
];
export const fixtures=[
 {id:"all",values:[3,0,7,2],mask:15},
 {id:"partial",values:[3,0,7,2],mask:7},
 {id:"subtract",values:[3,0,7,2],mask:7,counterexample:true},
 {id:"held-out",values:[-2,6,4,9],mask:10}];
export function expected(f){
 const selected=f.values.filter((_,i)=>f.mask&(1<<i));
 const out=[selected.reduce((a,b)=>a+b,0),selected.filter(v=>v>0).length];
 const oracle={out,shape:[2],dtype:"int32"};
 return {oracle,observed:f.counterexample?{...oracle,out:[-out[0],out[1]]}:oracle};
}
export function program(f){return `import numpy as np
from numba_cuda_mlir import cuda

VALUES = ${JSON.stringify(f.values)}
MASK = ${f.mask}

@cuda.jit
def aggregate(values, out, mask):
    if cuda.grid(1) == 0:
        total = 0
        positive = 0
        for i in range(4):
            if (mask & (1 << i)) != 0:
                total = total ${f.counterexample?"-":"+"} values[i]
                if values[i] > 0:
                    positive += 1
        out[0] = total
        out[1] = positive

n = len(VALUES)
assert n == 4 and 1 <= MASK <= 15
values = cuda.to_device(np.array(VALUES, dtype=np.int32))
out = cuda.to_device(np.full(2, -9999, dtype=np.int32))
aggregate[1, 1](values, out, MASK)
result = out.copy_to_host()
print("out =", result.tolist())
print("shape =", list(result.shape))
print("dtype =", str(result.dtype))
`;}
const specs=[["shuffle","cuda.shfl_sync(0xffffffff, lane, 3)",Array(32).fill(3)],["ballot","cuda.ballot_sync(0xffffffff, lane < 4)",Array(32).fill(15)],["vote","cuda.all_sync(0xffffffff, lane < 32)",Array(32).fill(1)],["any","cuda.any_sync(0xffffffff, lane == 7)",Array(32).fill(1)],["active-mask","cuda.activemask()",Array(32).fill(-1)]];
export const probes=specs.map(([id,expr,out])=>({id,probe:true,lab:"primitives",source:`import numpy as np
from numba_cuda_mlir import cuda

@cuda.jit
def operation(out):
    lane = cuda.threadIdx.x
    out[lane] = ${expr}

out = cuda.to_device(np.full(32, -9999, dtype=np.int32))
operation[1, 32](out)
result = out.copy_to_host()
print("out =", result.tolist())
print("shape =", list(result.shape))
print("dtype =", str(result.dtype))
`,reference:{out,shape:[32],dtype:"int32"}}));
