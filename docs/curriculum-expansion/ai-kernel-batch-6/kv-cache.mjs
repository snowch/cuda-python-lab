import {checkMatrix,materializedAttention,header,printResult,result,pair,seq,matrix} from "./common.mjs";
export const title="Reuse cached keys and values during decode";
export const prerequisite=["attention","cache-reuse","mixed-precision"];
export const explanation=`Prefill processes the prompt and produces keys and values for its tokens. During autoregressive decode, append the new token's K and V at its position and compute that token's Q. Earlier K/V can be reused instead of recomputing their projections. In multi-head attention (MHA), each query head has its own K/V head; grouped-query attention (GQA) shares K/V across groups of query heads. For four query heads and two KV heads, query heads 0,1 use KV head 0 and 2,3 use KV head 1. The group size is query heads / KV heads; use integer division to map a query head to its group.

For equal key/value widths, uncompressed logical cache bytes = 2 × batch × layers × stored tokens × KV heads × head width × element bytes. This excludes queries, metadata, allocator overhead and padding. A fixed capacity buffer allocates the same formula using capacity instead of tokens; the difference is unused capacity, not a measured allocator footprint. Hypothetical read volume per query head, per layer, per batch item, reading all keys and values once is 2 × tokens × width × element bytes, before caching/reuse; do not equate it to observed DRAM traffic. Model append, choose a different query head, compare MHA/GQA and compare 2 vs 4 bytes per element. Predict the group and logical bytes before stepping.

The calculated sizing scenarios use separate conceptual layouts (different capacity, width or element size); they do not predict the exact output or total payload of the CUDA fixtures. The optional unverified GPU reference uses tiny head-major rows (head × capacity + position), a fixed capacity and one query per head. Host input K/V represents the prefix and appended token; fill unused positions with zeros and restrict the loop to stored length. As in the attention lab, the host packs Q, padded K and padded V into a single two-dimensional input buffer: Q starts at row 0, K at H, V at H+G×CAPACITY. Padding remains outside the stored length. The scale for these fixtures is exactly 1 or 1/2, supplied as an integer divisor. The code converts each shifted exponent argument to float32 for the existing browser compiler's approximate single-precision exponential path; this is not a claim about all intermediate precision. The kernel computes a stable weighted average from cached K/V; it does not generate projections, allocate pages or measure bandwidth. The independent CPU oracle reconstructs attention from unpadded per-head sequences, as if all previous projections were recomputed. Browser CUDA execution is unavailable: the actual worked launch returned nonfinite output. Use the calculated exact-case comparison instead; optional GPU reference source is unverified on native hardware. Select Worked decode, predict the group and compare every calculated output with the independent recomputation. Append adds one K/V pair per head while capacity stays fixed. Wrong head uses remainder rather than group division, selecting a valid but sometimes wrong KV head. The held-out reference has a different head arrangement; the independent sizing challenge uses unseen dimensions and checks group, payload and capacity before revealing. No execution completion is claimed. Explain why unused capacity must not enter softmax and why logical cache size depends on KV heads, not Q heads.`;
export function cacheRows({batch=1,layers=2,length,capacity,qHeads,kvHeads,width,bytes,head}){
 if(![batch,layers,capacity,qHeads,kvHeads,width,bytes].every(x=>Number.isInteger(x)&&x>=1&&x<=64)||![2,4].includes(bytes)||qHeads%kvHeads||!Number.isInteger(length)||length<0||length>capacity||!Number.isInteger(head)||head<0||head>=qHeads)throw RangeError("cache shape/capacity");
 const one=2*batch*layers*kvHeads*width*bytes,make=(t,action)=>({Action:action,"Stored tokens":t,"Selected Q head":head,"KV head":Math.floor(head/(qHeads/kvHeads)),"Logical bytes":one*t,"Allocated payload bytes":one*capacity,"Unused payload bytes":one*(capacity-t),"Ideal read bytes per Q head, layer, batch item":2*t*width*bytes});
 return [make(length,"Before append"),length<capacity?make(length+1,"Append at position "+length):make(length,"Capacity full; reject append")];
}
const make=(id,length,capacity,qHeads,kvHeads,d)=>({id,length,capacity,qHeads,kvHeads,d,scale:d===4?0.5:1,
 q:matrix(qHeads,d,(h,z)=>(h+z)%3-1),
 k:seq(kvHeads).map(h=>matrix(length,d,(j,z)=>(h+2*j+z)%5-2)),
 v:seq(kvHeads).map(h=>matrix(length,d,(j,z)=>4*h+2*j-z))});
const worked=make("worked",2,3,4,2,1),guided=make("append",3,3,4,2,1),held=make("held-out",3,4,6,3,4);
export const fixtures=[worked,guided,{...worked,id:"wrong-head",counterexample:true},held];
const sizingScenarios=[{label:"GQA append",question:"Separate conceptual layout, not the CUDA fixture. Two layers, two KV heads, width 4, two bytes. At length 2, capacity 4, predict bytes and head 3's mapping.",rows:()=>cacheRows({length:2,capacity:4,qHeads:4,kvHeads:2,width:4,bytes:2,head:3})},{label:"MHA head 3",question:"Separate conceptual layout, not the CUDA fixture. Same layout except four KV heads. Predict logical bytes.",rows:()=>cacheRows({length:2,capacity:4,qHeads:4,kvHeads:4,width:4,bytes:2,head:3})},{label:"Select head 1",question:"Separate conceptual layout, not the CUDA fixture. Return to GQA and select query head 1. Does byte count change?",rows:()=>cacheRows({length:2,capacity:4,qHeads:4,kvHeads:2,width:4,bytes:2,head:1})},{label:"Four byte storage",question:"Separate conceptual layout, not the CUDA fixture. Double element size only. Predict bytes.",rows:()=>cacheRows({length:2,capacity:4,qHeads:4,kvHeads:2,width:4,bytes:4,head:3})}];
function validate(f){if(![f.length,f.capacity,f.qHeads,f.kvHeads,f.d].every(x=>Number.isInteger(x)&&x>=1&&x<=8)||f.length>f.capacity||f.qHeads%f.kvHeads||f.k.length!==f.kvHeads||f.v.length!==f.kvHeads)throw RangeError("bounded cache fixture");
 checkMatrix(f.q,f.qHeads,f.d);for(let h=0;h<f.kvHeads;h++){checkMatrix(f.k[h],f.length,f.d);checkMatrix(f.v[h],f.length,f.d);}}
export function expected(f){validate(f);const ref=wrong=>result(f.q.map((q,h)=>{const group=wrong?h%f.kvHeads:Math.floor(h/(f.qHeads/f.kvHeads));return materializedAttention([q],f.k[group],f.v[group],f.scale,()=>true)[0].out;}),[f.qHeads,f.d]);const o=ref(false);return pair(o,f.counterexample?ref(true):o);}

 // Calculated decode, not a GPU executor. Independently compare the incremental
 // weighted average with expected(), which materializes the unpadded causal scores.
export function calculatedDecode(f){
 validate(f);
 if(!Number.isFinite(f.scale)||f.scale<=0||f.scale>1)throw RangeError("scale");
 const padded=arr=>arr.flatMap(head=>[...head,...matrix(f.capacity-f.length,f.d,()=>0)]);
 const keys=padded(f.k),values=padded(f.v);
 const groups=seq(f.qHeads).map(h=>f.counterexample?h%f.kvHeads:Math.floor(h/(f.qHeads/f.kvHeads)));
 const out=f.q.map((q,h)=>{
   let maximum=-Infinity,sum=0,numerator=Array(f.d).fill(0);
   const base=groups[h]*f.capacity;
   for(let j=0;j<f.length;j++){
     const row=base+j,score=f.scale*keys[row].reduce((s,x,z)=>s+x*q[z],0);
     const next=Math.max(maximum,score),factor=sum?Math.exp(maximum-next):0,weight=Math.exp(score-next);
     sum=sum*factor+weight;
     numerator=numerator.map((x,z)=>x*factor+weight*values[row][z]);
     maximum=next;
   }
   return numerator.map(x=>Math.fround(x/sum));
 });
 return {groups,out};
}
export function decodeRows(f){
 const {groups,out}=calculatedDecode(f),reference=expected(f).oracle.out;
 const groupSize=f.qHeads/f.kvHeads;
 return [
  {"Stored tokens":f.length,"Capacity":f.capacity,"Group size":groupSize,"Query heads":seq(f.qHeads),"KV head per query":groups,"Q rows":f.q,"K rows by KV head":f.k,"V rows by KV head":f.v},
  {"KV head per query":groups,"Calculated output (Q-head order)":out,"Independent causal recomputation":reference,"Output shape":[f.qHeads,f.d],"Comparison":f.counterexample?"Wrong group rule: compare heads 1 and 2 with the independent reference.":"Compare every component with the independent reference."}
 ];
}
export function checkHeldOut(answer){
 // Independent arithmetic: two arrays × one batch × one layer × five
 // positions × two KV heads × three elements × two bytes = 120.
 if(typeof answer!=="string")return false;
 const fields=answer.split(",").map(x=>x.trim().toLowerCase());
 return fields.length===3&&fields[0]==="1"&&fields[1]==="120"&&fields[2]==="reject";
}
export const scenarios=[
 {label:"Worked decode",question:"Exact worked inputs: four Q heads, two KV heads, width 1, length 2 of capacity 3. Q=[-1,0,1,-1]; head-0 K=[-2,0], V=[0,2]; head-1 K=[-1,1], V=[4,6]. Predict the group for each query. With Q=0 all scores are equal; what is head 1's average?",rows:()=>decodeRows(worked)},
 {label:"Append token",question:"Exact append fixture: append position 2 in each KV head, fill capacity 3, and keep Q unchanged. New K values are 2 and -2; new V values are 4 and 8. Predict head 1's new average.",rows:()=>decodeRows(guided)},
 {label:"Wrong head",question:"Exact worked inputs again; use remainder (head % KV heads) instead of group division. Which query heads change their group and output?",rows:()=>decodeRows(fixtures[2])},
 {label:"Larger decode",question:"Exact larger reference fixture: six Q heads, three KV heads, width 4, length 3 of capacity 4. Predict the group for query head 4 and compare all calculated components.",rows:()=>decodeRows(held)},
 ...sizingScenarios,
 {label:"Held out",question:"Separate conceptual layout, not the CUDA fixture: one batch, one layer, 8 Q / 2 KV heads, width 3, 2 bytes per element, length 5 and capacity 5. For query head 6, enter KV head, logical bytes, and append verdict (append or reject), separated by commas.",answerLabel:"KV head, logical bytes, append verdict ",inputMode:"text",wrongFeedback:"Not yet. Divide Q heads into equal contiguous groups; count both K and V and all stored positions. At capacity, reject the append.",check:checkHeldOut,rows:()=>cacheRows({batch:1,layers:1,length:5,capacity:5,qHeads:8,kvHeads:2,width:3,bytes:2,head:6})}
];

export function program(f){expected(f);if(![1,0.5].includes(f.scale))throw RangeError("supported scale");const pad=arr=>arr.flatMap(head=>[...head,...matrix(f.capacity-f.length,f.d,()=>0)]);return header+`from numba_cuda_mlir.types import float32

Q = ${JSON.stringify(f.q)}
K_CACHE = ${JSON.stringify(pad(f.k))}
V_CACHE = ${JSON.stringify(pad(f.v))}
LENGTH = ${f.length}
CAPACITY = ${f.capacity}
H = ${f.qHeads}
G = ${f.kvHeads}
D = ${f.d}
SCALE_DIVISOR = ${1/f.scale}

@cuda.jit
def decode(data,out,length,capacity,h,g,d,scale_divisor):
    # LEARNER_BODY_BEGIN
    t = cuda.grid(1)
    if t < h*d:
        head = t//d
        col = t%d
        group = ${f.counterexample?"head%g":"head//(h//g)"}
        base = group*capacity
        maximum = 0.0
        denom = 0.0
        numer = 0.0
        for j in range(length):
            score = 0.0
            for z in range(d):
                score += data[head,z]*data[h+base+j,z]
            score /= scale_divisor
            newmax = score
            if denom > 0.0 and maximum > score:
                newmax = maximum
            factor = 0.0
            if denom > 0.0:
                factor = math.exp(float32(maximum-newmax))
            weight = math.exp(float32(score-newmax))
            denom = denom*factor+weight
            numer = numer*factor+weight*data[h+g*capacity+base+j,col]
            maximum = newmax
        out[head,col] = numer/denom
    # LEARNER_BODY_END

assert 1 <= LENGTH <= CAPACITY <= 8 and 1 <= G <= H <= 8 and H%G == 0 and 1 <= D <= 8
packed = np.zeros((H+2*G*CAPACITY,D),dtype=np.float32)
packed[:H,:] = Q
packed[H:H+G*CAPACITY,:] = K_CACHE
packed[H+G*CAPACITY:,:] = V_CACHE
data = cuda.to_device(packed)
out = cuda.to_device(np.full((H,D),-9999,dtype=np.float32))
decode[(H*D+7)//8,8](data,out,LENGTH,CAPACITY,H,G,D,SCALE_DIVISOR)
`+printResult();}
