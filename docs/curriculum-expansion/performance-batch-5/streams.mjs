export const title="When can transfers and kernels overlap?";
export const prerequisite=["transfers","warp-eligibility","mastery-stable-compaction"];
export const explanation=`A stream is an ordered queue of GPU work. An event marks completion of earlier work in a stream; another stream can wait on that event before consuming its result. Upload copies host data to device memory; a kernel reads that data; download copies results back. Do not overwrite or free a buffer before all operations using it have completed. Pinned host memory is memory kept resident for DMA transfers; asynchronous transfer and overlap depend on actual hardware, memory and runtime support.

In this calculated schedule assume one upload engine, one compute engine and one download engine, each can handle one operation at a time. Each batch has a separate buffer and upload/kernel/download durations 2/3/2 abstract ticks. A single stream serializes both batches (14 ticks). Two streams preserve each batch's order but can overlap different resources; the model finishes at 10 ticks. Predict when B's kernel can start, and why it must wait for the compute engine as well as its upload. The deliberately invalid early reuse is diagnosed by a separate calculated lifetime check, never run as unsafe GPU code. Held out: predict a third batch with durations 1/4/1 and compare finish times. Rows are revealed in start-time order; overlapping intervals share ticks but not engines. This is not measured overlap or a trace.

Run two identical-work launches in the browser: transform A then B, or B then A, with distinct buffers, gather results in a fixed order. The host bridge provides synchronous functional launches and a no-op synchronize; it does not expose host stream/event creation or pinned allocation on the pinned source. The example proves arithmetic only, not stream overlap. Change the factor for the safe negative, then restore. Held out: complete the blank transform for two unseen arrays. Native follow-up uses real streams and events on a supported GPU, pinned host input/output and completed event waits; report measured overlap only with attributable evidence.`;
export function timeline(batches,durations,streams){
 if(!Number.isInteger(batches)||batches<1||batches>3||![1,2].includes(streams)||durations.length!==3||durations.some(v=>!Number.isInteger(v)||v<1||v>8))throw RangeError("bounded schedule");
 const engines=[0,0,0],queues=Array(streams).fill(0),rows=[];
 for(let i=0;i<batches;i++){
  const stream=i%streams;let ready=queues[stream];
  for(let j=0;j<3;j++){
   const start=Math.max(ready,engines[j]),end=start+durations[j];
   rows.push({batch:String.fromCharCode(65+i),stream:stream+1,operation:["Upload","Kernel","Download"][j],startTick:start,endTick:end});
   engines[j]=end;ready=end;
  }
  queues[stream]=ready;
 }
 return rows;
}
export function reuseAllowed(rows,batch,tick){
 if(!Number.isInteger(tick)||tick<0)throw RangeError("nonnegative tick");
 const last=rows.find(r=>r.batch===batch&&r.operation==="Download");
 if(!last)throw Error("unknown buffer");
 return tick>=last.endTick;
}
const summary=(n,d,s)=>{const rows=timeline(n,d,s);return [...rows].sort((a,b)=>a.startTick-b.startTick).concat([{operation:"Completion",endTick:Math.max(...rows.map(r=>r.endTick)),reuseAAtTick5:reuseAllowed(rows,"A",5)}]);};
export const scenarios=[
 {label:"One stream",question:"A and B each take 2/3/2 ticks. Predict completion and whether A can be reused at tick 5.",rows:()=>summary(2,[2,3,2],1)},
 {label:"Two streams",question:"Same two batches, one stream each. Predict B kernel start and final tick.",rows:()=>summary(2,[2,3,2],2)},
 {label:"Held out",question:"A, B, C each take 1/4/1 ticks; two streams. Predict completion.",rows:()=>summary(3,[1,4,1],2)}
];
const a=[2,-1,4],b=[0,5,-3];
export const fixtures=[{id:"a-then-b",a,b},{id:"b-then-a",a,b,reverse:true},{id:"wrong-factor",a,b,counterexample:true},{id:"held-out",a:[8,-4,0,3,1],b:[-7,6,2],reverse:true}];
export function expected(f){
 const out=[...f.a,...f.b].map(v=>2*v+1),oracle={out,shape:[out.length],dtype:"int32"};
 return {oracle,observed:f.counterexample?{...oracle,out:[...f.a,...f.b].map(v=>3*v+1)}:oracle};
}
export function program(f){return `import numpy as np
from numba_cuda_mlir import cuda

A = ${JSON.stringify(f.a)}
B = ${JSON.stringify(f.b)}

@cuda.jit
def transform(values, out, n):
    i = cuda.grid(1)
    if i < n:
        out[i] = ${f.counterexample?3:2} * values[i] + 1

n = len(A)
assert 1 <= n <= 8 and 1 <= len(B) <= 8
a = cuda.to_device(np.array(A, dtype=np.int32))
b = cuda.to_device(np.array(B, dtype=np.int32))
oa = cuda.to_device(np.full(n, -9999, dtype=np.int32))
ob = cuda.to_device(np.full(len(B), -9999, dtype=np.int32))
${f.reverse?"transform[1, 8](b, ob, len(B))\\ntransform[1, 8](a, oa, n)":"transform[1, 8](a, oa, n)\\ntransform[1, 8](b, ob, len(B))"}
result = np.concatenate((oa.copy_to_host(), ob.copy_to_host()))
print("out =", result.tolist())
print("shape =", list(result.shape))
print("dtype =", str(result.dtype))
`.replaceAll("\\n","\n");}
