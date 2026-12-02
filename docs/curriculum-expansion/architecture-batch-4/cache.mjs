export const title="Why do repeated loads sometimes miss?";
export const prerequisite=["coalescing","gather"];
export const explanation=`A byte address locates data. A sector is a transfer unit in a named memory model; a cache line is a unit held by a cache. This small teaching cache uses four-byte sectors and eight-byte lines, not a physical NVIDIA cache. Divide an address by eight (round down) for its line. The line modulo the set count identifies a set; integer division by the set count gives its tag. A set has one or more slots (ways). A hit finds the line already in its set. A miss loads the line; if the set is full, evict the least recently used line.

Select Direct mapped (two sets, one way each). Before stepping to address 4, predict hit or miss. Inspect address, sector, line, set, tag, reason and evicted line. Addresses 0 and 4 share a line; 0 and 16 conflict in set 0. Select Two-way (one set, two ways), same total capacity. Predict which conflict disappears. Cold means first reference to a line; capacity means a miss also in a fully associative LRU cache of the same total capacity; conflict means a non-cold miss absent from that reference cache. Challenge: select Three lines, predict the capacity miss before revealing it. Explain why a hit does not mean an instruction disappeared.

Run Reuse, then Distinct. Each thread adds two indexed input values. Compare out, shape, dtype and the number of unique indices in LEFT and RIGHT. This sequential model is not a concurrent GPU trace; unique indices and browser elapsed time cannot measure cache hit rates. Change + to - in pair_sum, run the safe negative case and restore. Held out: implement the two-load sum for five pairs including duplicate and nonconsecutive indices. Explain why correct arithmetic does not establish which lines were retained. Native extension: hold outputs and workload fixed, sweep working set and stride, compare identified cache counters on a real GPU.`;
export function cacheTrace(addresses,sets,ways){
  if(!((sets===2&&ways===1)||(sets===1&&ways===2))||addresses.length>20||addresses.some(a=>!Number.isInteger(a)||a<0||a>255))throw RangeError("Unsupported teaching case");
  const slots=Array.from({length:sets},()=>[]),seen=new Set(),fully=[];
  return addresses.map(address=>{
    const line=Math.floor(address/8),set=line%sets,tag=Math.floor(line/sets),items=slots[set];
    const hit=items.includes(line),fullHit=fully.includes(line);
    const reason=hit?"hit":!seen.has(line)?"cold":fullHit?"conflict":"capacity";
    let evicted=null;
    if(hit)items.splice(items.indexOf(line),1);
    else if(items.length===ways)evicted=items.shift();
    items.push(line);
    if(fullHit)fully.splice(fully.indexOf(line),1);
    else if(fully.length===sets*ways)fully.shift();
    fully.push(line);seen.add(line);
    return {address,sector:Math.floor(address/4),line,set,tag,reason,evicted,slots:slots.map(a=>[...a])};
  });
}
const sequence=[0,4,16,0,8,24,8];
export const scenarios=[
  {label:"Direct mapped",rows:()=>cacheTrace(sequence,2,1)},
  {label:"Two-way",rows:()=>cacheTrace(sequence,1,2)},
  {label:"Three lines",rows:()=>cacheTrace([0,8,16,0],1,2)}
];
const values=[3,-2,7,1,5,-4,9,2];
const reuse={values,left:[0,0,2],right:[1,1,2]};
export const fixtures=[
  {id:"reuse",...reuse},
  {id:"distinct",values,left:[0,2,4],right:[1,3,5]},
  {id:"subtract",...reuse,counterexample:true},
  {id:"held-out",values,left:[6,2,0,7,2],right:[1,2,5,0,7]}
];
export function expected(f){
  const out=f.left.map((i,j)=>f.values[i]+f.values[f.right[j]]);
  const oracle={out,shape:[out.length],dtype:"int32"};
  return {oracle,observed:f.counterexample?{...oracle,out:out.map((v,j)=>v-2*f.values[f.right[j]])}:oracle};
}
export function program(f){
  return `import numpy as np
from numba_cuda_mlir import cuda

VALUES = ${JSON.stringify(f.values)}
LEFT = ${JSON.stringify(f.left)}
RIGHT = ${JSON.stringify(f.right)}

@cuda.jit
def pair_sum(values, pairs, out, n):
    i = cuda.grid(1)
    if i < n:
        a = values[pairs[i]]
        b = values[pairs[n+i]]
        out[i] = a ${f.counterexample?"-":"+"} b

n = len(LEFT)
assert 1 <= n <= 8 and len(RIGHT) == n
assert 1 <= len(VALUES) <= 16 and all(abs(v) <= 100 for v in VALUES)
assert all(0 <= i < len(VALUES) for i in LEFT + RIGHT)
values = cuda.to_device(np.array(VALUES, dtype=np.int32))
pairs = cuda.to_device(np.array(LEFT + RIGHT, dtype=np.int32))
out = cuda.to_device(np.full(n, -9999, dtype=np.int32))
pair_sum[(n+3)//4, 4](values, pairs, out, n)
result = out.copy_to_host()
print("out =", result.tolist())
print("shape =", list(result.shape))
print("dtype =", str(result.dtype))
`;
}
