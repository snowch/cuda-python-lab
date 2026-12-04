export const title="Reuse buffers only after their last consumer";
export const prerequisite=["mastery-streams","transfers"];
export const intro="A buffer is live from allocation until release. One KiB is 1024 bytes. An alias is another name for the same allocation, not a second allocation. A consumer may still use an alias after its producer finishes. A dependency edge means the earlier operation must finish before the later one begins.";
export const domain="Illustrative completion-event dependency graph (directed edges, no cycles) with integer ticks 0–32, at most 12 events and 4 buffers. The supplied edges include same-stream order and explicit cross-stream waits; the model does not infer unlisted edges. Every use must be ordered after allocate and before free; numeric tick order alone is not a dependency. A lifetime includes its allocation tick but excludes its free tick; frees at the same tick come first. Peak live logical bytes is not reserved pool or copy traffic. An invalid dependency graph has no safe peak claim.";
export function analyze(events,buffers){
 const ids=new Map(events.map(e=>[e.id,e]));
 if(!events.length||events.length>12||ids.size!==events.length||buffers.length<1||buffers.length>4||events.some(e=>!Number.isInteger(e.tick)||e.tick<0||e.tick>32||!Array.isArray(e.after)||e.after.some(d=>!ids.has(d)||d===e.id)))throw RangeError("invalid event domain");
 const memo=new Map();
 function ancestors(id,stack=[]){if(stack.includes(id))throw RangeError("cycle");if(memo.has(id))return memo.get(id);const set=new Set();for(const d of ids.get(id).after){if(ids.get(d).tick>ids.get(id).tick)throw RangeError("time contradicts edge");set.add(d);for(const a of ancestors(d,[...stack,id]))set.add(a);}memo.set(id,set);return set;}
 events.forEach(e=>ancestors(e.id));
 const errors=[],names=new Set();
 for(const b of buffers){
  if(names.has(b.name)||!Number.isInteger(b.bytes)||b.bytes<1||b.bytes>65536||!ids.has(b.alloc)||!ids.has(b.free)||!Array.isArray(b.uses)||!b.uses.length||b.uses.some(u=>!ids.has(u.event)||typeof u.alias!=="string"))throw RangeError("invalid buffer");
  names.add(b.name);
  if(ids.get(b.alloc).tick>=ids.get(b.free).tick||!ancestors(b.free).has(b.alloc))errors.push(b.name+": allocation not ordered before release");
  for(const u of b.uses){if(!ancestors(u.event).has(b.alloc))errors.push(b.name+": "+u.alias+" use "+u.event+" not ordered after allocation");if(!ancestors(b.free).has(u.event))errors.push(b.name+": "+u.alias+" use "+u.event+" not ordered before free");}
 }
 if(errors.length)return {valid:false,errors,peak:null,rows:[{Status:"Unsafe lifetime",Reason:errors.join("; ")}]};
 const ticks=[...new Set(buffers.flatMap(b=>[ids.get(b.alloc).tick,ids.get(b.free).tick]))].sort((a,b)=>a-b);
 let peak=0;
 const rows=ticks.map(t=>{const live=buffers.filter(b=>ids.get(b.alloc).tick<=t&&t<ids.get(b.free).tick),bytes=live.reduce((s,b)=>s+b.bytes,0);peak=Math.max(peak,bytes);return {Tick:t,"Live allocations":live.map(b=>b.name).join(", ")||"None","Live bytes":bytes,"Peak so far":peak};});
 return {valid:true,errors:[],peak,rows:[...rows,{"Peak live logical bytes":peak,"Total requested bytes":buffers.reduce((s,b)=>s+b.bytes,0),"Reserved pool bytes":"Unknown","Copy bytes":"Not modelled"}]};
}
const event=(id,tick,after=[],stream="S0")=>({id,tick,after,stream});
export const buffers=[{name:"A",bytes:4096,alloc:"a",free:"f",uses:[{event:"u",alias:"A.view"}]},{name:"B",bytes:4096,alloc:"b",free:"g",uses:[{event:"v",alias:"B"}]}];
export const disjoint=[event("a",0),event("u",2,["a"]),event("f",3,["u"]),event("b",3,["f"],"S1"),event("v",4,["b"],"S1"),event("g",5,["v"],"S1")];
export const overlap=[event("a",0),event("u",2,["a"]),event("f",3,["u"]),event("b",1,[],"S1"),event("v",4,["b"],"S1"),event("g",5,["v"],"S1")];
export const heldBuffers=[{name:"X",bytes:2048,alloc:"x",free:"freeX",uses:[{event:"produce",alias:"X"},{event:"copy",alias:"X.view"}]},{name:"Y",bytes:4096,alloc:"y",free:"freeY",uses:[{event:"consumeY",alias:"Y"}]}];
export const heldEvents=[event("x",0),event("produce",1,["x"]),event("copy",4,["produce"],"S1"),event("freeX",5,["produce"]),event("y",3,[],"S2"),event("consumeY",5,["y"],"S2"),event("freeY",6,["consumeY"],"S2")];
export const repair=heldEvents.map(e=>e.id==="freeX"?{...e,after:["produce","copy"]}:e);
function inspect(events,buffers){return buffers.map(b=>({label:b.name,text:"Allocate "+b.alloc+" at "+events.find(e=>e.id===b.alloc).tick+"; uses "+b.uses.map(u=>u.alias+" at "+u.event+" ("+events.find(e=>e.id===u.event).stream+")").join(", ")+"; free "+b.free+" waits for "+events.find(e=>e.id===b.free).after.join(", ")+". "+b.bytes+" logical bytes."}));}
export const scenarios=[
 {label:"Disjoint 4 KiB buffers",question:"A alloc 0, alias use 2, free 3; B alloc 3 after A free, use 4, free 5. Predict peak logical bytes. Both buffers request 4096 bytes.",inspect:()=>inspect(disjoint,buffers),rows:()=>analyze(disjoint,buffers).rows},
 {label:"Overlap",question:"Move B allocation to tick 1 on another stream. Its use/free remain 4/5. Predict the peak. Could both simultaneously live buffers use one physical range?",inspect:()=>inspect(overlap,buffers),rows:()=>analyze(overlap,buffers).rows},
 {label:"Missing last-consumer wait",question:"A free has a later tick than its alias use but no dependency on that use. Is it safe? The model rejects it rather than executing undefined behavior.",rows:()=>analyze(disjoint.map(e=>e.id==="f"?{...e,after:["a"]}:e),buffers).rows},
 {label:"Held out",question:"X (2048 bytes) alloc 0, produce 1 and freeX 5 on S0; copy via alias 4 on S1. freeX depends only on produce. Y (4096 bytes) alloc 3, use 5, free 6 on S2. All allocation/use dependencies exist. Which operation must freeX also wait for, and what is the peak logical bytes after repair? Enter operation, bytes.",check:s=>/^copy\s*,\s*6144$/i.test(s.trim()),hint:"Follow the alias to its final consumer. X remains live through tick 4 while Y is already live.",inspect:()=>inspect(heldEvents,heldBuffers),rows:()=>[...analyze(heldEvents,heldBuffers).rows,...analyze(repair,heldBuffers).rows],teachBack:"Explain why total requested bytes and allocator reserved bytes are different."}
];
export const reference="CUDA C++ Programming Guide 12.8.1, Stream Ordered Memory Allocator: https://docs.nvidia.com/cuda/archive/12.8.1/cuda-c-programming-guide/index.html#stream-ordered-memory-allocator";
export const capability="model plus pending sequential buffer reuse functional fixture; native cudaMallocAsync/cudaFreeAsync require supported runtime and dependency ordering, no native run";

export const fixtures=[
 {id:"worked",a:[1,2,3,4],b:[-1,0,5,6]},
 {id:"safe-negative",a:[1,2,3,4],b:[-1,0,5,6],wrong:true},
 {id:"held-out",a:[3,-5,0,11],b:[9,2,-4,7]}
];
export function expected(f){
 if([f.a,f.b].some(v=>!Array.isArray(v)||v.length!==4||v.some(x=>!Number.isInteger(x)||Math.abs(x)>100)))throw RangeError("four bounded integers per input");
 const result=op=>({out:[f.a.map(op),f.b.map(op)],shape:[2,4],dtype:"int32"});
 const oracle=result(x=>2*x);
 return {oracle,observed:f.wrong?result(x=>x+1):oracle};
}
// Two snapshots from one buffer, sequential copies on the default stream.
// This exercises reuse after a completed consumer, NOT cudaMallocAsync or
// cross-stream ordering. No unsafe premature reuse variant is executed.
export function program(f,blank=false){expected(f);return `import numpy as np
from numba_cuda_mlir import cuda

@cuda.jit
def transform(values, out):
    # LEARNER_BODY_BEGIN
${blank?"    pass":`    i = cuda.grid(1)
    if i < 4:
        out[i] = ${f.wrong?"values[i] + 1":"2 * values[i]"}`}
    # LEARNER_BODY_END

a = cuda.to_device(np.array(${JSON.stringify(f.a)}, dtype=np.int32))
b = cuda.to_device(np.array(${JSON.stringify(f.b)}, dtype=np.int32))
out = cuda.to_device(np.full(4, -9999, dtype=np.int32))
transform[1, 4](a, out)
first = out.copy_to_host()
transform[1, 4](b, out)
second = out.copy_to_host()
result = np.stack((first, second))
print("out =", result.tolist())
print("shape =", list(result.shape))
print("dtype =", str(result.dtype))
`;}
