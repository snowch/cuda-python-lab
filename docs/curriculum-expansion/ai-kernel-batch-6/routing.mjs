import {header,result,pair,seq} from "./common.mjs";
export const title="Route tokens without losing their original order";
export const prerequisite=["mastery-stable-compaction","scan","gemm"];
export const explanation=`A mixture-of-experts layer assigns tokens to expert networks. Start with top-1: each token has exactly one expert ID, every token is kept, and no expert capacity truncation is applied. Count how many tokens each expert receives. Exclusive starts are the cumulative counts of preceding experts, so the first expert starts at zero. A token's stable rank is the number of earlier tokens assigned to the same expert. Its output slot is start[expert] + rank. Scatter means writing to that calculated slot. Stable means that tokens sharing an expert retain their original relative order.

Worked assignments [2,0,2,0,2] with four experts leave experts 1 and 3 empty. Counts [2,0,3,0], starts [0,2,2,5]; token 2 has expert 2, rank 1, slot 3. Predict token 3's slot. Step counts, starts, then step to a token's row and trace its scatter; slots contain original token indices. The complete GPU reference first computes counts in a separate launch, then exclusive starts, then each token computes its rank and writes one slot. Each launch completes before the next reads its results in this synchronous browser host. No block barrier is used as a grid barrier. Recomputing each rank by scanning preceding tokens is deliberately simple, not a scalable routing algorithm. The safe negative writes token IDs in original order instead of expert order, not colliding writes. Guided: change only the final assignment from 2 to 1; predict the counts, starts and permutation. Held out: implement the scatter body for a skewed seven-token case; unchanged host supplies counts and starts kernels. Compare all fields, including empty experts and within-expert order, not just a sum. Top-k may duplicate tokens and requires a defined weighting/capacity policy; this exercise has no drops, no duplicate assignments per token, no native throughput claim.`;
function validate(a,e){if(!Array.isArray(a)||a.length<1||a.length>16||!Number.isInteger(e)||e<1||e>8||a.some(x=>!Number.isInteger(x)||x<0||x>=e))throw RangeError("bounded expert assignments");}
export function routing(a,e){validate(a,e);const groups=seq(e).map(g=>seq(a.length).filter(i=>a[i]===g)),counts=groups.map(g=>g.length),starts=seq(e).map(g=>counts.slice(0,g).reduce((s,x)=>s+x,0));return {groups,counts,starts,permutation:groups.flat()};}
export function routingRows(a,e){const r=routing(a,e),slots=Array(a.length).fill(null);return [{Stage:"Count","Expert counts":r.counts},{Stage:"Exclusive starts","Expert counts":r.counts,"Expert starts":r.starts},...a.map((expert,i)=>{const rank=r.groups[expert].indexOf(i),slot=r.starts[expert]+rank;slots[slot]=i;return {Stage:"Scatter","Original token":i,Expert:expert,"Stable rank":rank,"Output slot":slot,Permutation:slots.map(x=>x===null?"Empty":x)};})];}
const a=[2,0,2,0,2],guided=[2,0,2,0,1],held=[3,3,0,3,2,3,3];
export const fixtures=[{id:"worked",a,e:4},{id:"guided",a:guided,e:4},{id:"wrong-order",a,e:4,counterexample:true},{id:"held-out",a:held,e:4}];
export const scenarios=[{label:"Worked",question:"Four experts, assignments 2,0,2,0,2. Predict token 3's slot.",rows:()=>routingRows(a,4)},{label:"Change last token",question:"Token 4 changes from expert 2 to 1. Predict new counts and starts.",rows:()=>routingRows(guided,4)},{label:"Held out",question:"Assignments 3,3,0,3,2,3,3. Predict stable output order.",rows:()=>routingRows(held,4)}];
export function expected(f){const r=routing(f.a,f.e),o={...result(r.permutation,[f.a.length],"int32"),counts:r.counts,counts_shape:[f.e],counts_dtype:"int32",starts:r.starts,starts_shape:[f.e],starts_dtype:"int32"};return pair(o,f.counterexample?{...o,out:seq(f.a.length)}:o);}
export function program(f){expected(f);return header+`ASSIGNMENTS = ${JSON.stringify(f.a)}
E = ${f.e}
N = len(ASSIGNMENTS)

@cuda.jit
def count_experts(a,counts,n,e):
    expert = cuda.grid(1)
    if expert < e:
        count = 0
        for j in range(n):
            if a[j] == expert:
                count += 1
        counts[expert] = count

@cuda.jit
def prefix(counts,starts,e):
    expert = cuda.grid(1)
    if expert < e:
        start = 0
        for j in range(expert):
            start += counts[j]
        starts[expert] = start

@cuda.jit
def scatter(a,starts,out,n):
    # LEARNER_BODY_BEGIN
    i = cuda.grid(1)
    if i < n:
        expert = a[i]
        rank = 0
        for j in range(i):
            if a[j] == expert:
                rank += 1
        slot = ${f.counterexample?"i":"starts[expert]+rank"}
        out[slot] = i
    # LEARNER_BODY_END

assert 1 <= N <= 16 and 1 <= E <= 8
a = cuda.to_device(np.array(ASSIGNMENTS,dtype=np.int32))
counts = cuda.to_device(np.full(E,-9999,dtype=np.int32))
starts = cuda.to_device(np.full(E,-9999,dtype=np.int32))
out = cuda.to_device(np.full(N,-9999,dtype=np.int32))
count_experts[1,8](a,counts,N,E)
prefix[1,8](counts,starts,E)
scatter[(N+7)//8,8](a,starts,out,N)
result = out.copy_to_host()
count_result = counts.copy_to_host()
start_result = starts.copy_to_host()
print("out =",result.tolist())
print("shape =",list(result.shape))
print("dtype =",str(result.dtype))
print("counts =",count_result.tolist())
print("counts_shape =",list(count_result.shape))
print("counts_dtype =",str(count_result.dtype))
print("starts =",start_result.tolist())
print("starts_shape =",list(start_result.shape))
print("starts_dtype =",str(start_result.dtype))
`;}
