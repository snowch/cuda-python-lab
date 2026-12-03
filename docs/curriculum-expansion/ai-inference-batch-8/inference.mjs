export const title="Prefill versus decode: account for work and bytes";
export const prerequisite=["mastery-kv-cache","mastery-roofline","mastery-gemm"];
export const intro="Prefill processes a prompt together; decode produces one new token per sequence per step, dependent on the previous token. Batch B is the number of equal-length sequences. Grouped-query attention shares KV heads among query heads. This model counts causal query–key pairs (only current and earlier positions), not a timing trace.";
export const domain="One layer, head dimension D, Hq query heads and Hkv dividing Hq. KV element e bytes; P scalar weight parameters of w bytes. Each query–key pair costs 4D FLOPs (dot and weighted value, multiply-add counted twice); simplified dense projection costs 2P per token. Ignore softmax, other layers, activation/workspace capacity, logits, allocator overhead. Count logical K/V reads once per query head per pair (no reuse), KV writes once per new token, weights read once per whole batch step (ideal reuse). These are selected logical payloads, not physical traffic. Capacity is weights + stored KV only. Hypothetical ceilings 400 GFLOP/s and 100 GB/s; no tokens/sec or latency prediction.";
export const reference=["NVIDIA TensorRT-LLM v0.12.0 GPT attention (context/generation and KV cache)","https://github.com/NVIDIA/TensorRT-LLM/blob/v0.12.0/docs/source/advanced/gpt-attention.md"];
export function account(f){const {B,T,Hq,Hkv,D,e,P,w,budget,mode}=f;
 if(![B,T,Hq,Hkv,D,e,P,w,budget].every(Number.isSafeInteger)||B<1||B>16||T<1||T>128||Hq<1||Hq>16||Hkv<1||Hq%Hkv||D<1||D>64||![1,2,4].includes(e)||P<1||P>1000000||![1,2,4].includes(w)||budget<0||budget>1e9||!["prefill","decode"].includes(mode))throw RangeError("bounded inference model");
 const n=mode==="prefill"?T:1,pairs=B*Hq*(mode==="prefill"?T*(T+1)/2:T),perToken=2*Hkv*D*e,weights=P*w,kv=B*T*perToken,write=B*n*perToken,read=pairs*2*D*e,flops=pairs*4*D+2*P*B*n,bytes=weights+read+write,intensity=flops/bytes;
 return {newTokens:B*n,pairs,weights,kvBefore:kv-write,kv,write,read,flops,bytes,intensity,capacity:weights+kv,fits:weights+kv<=budget,roofline:Math.min(400,100*intensity)};
}
export const base={B:1,T:4,Hq:4,Hkv:2,D:2,e:2,P:32,w:2,budget:128,mode:"prefill"};
const held={B:2,T:3,Hq:4,Hkv:1,D:2,e:2,P:32,w:2,budget:112,mode:"decode"};
function rows(f){const x=account(f);return [{"Mode":f.mode,"New tokens":x.newTokens,"Causal pairs":x.pairs},{"Weight bytes":x.weights,"KV before bytes":x.kvBefore,"KV write bytes":x.write,"KV after bytes":x.kv},{"FLOPs":x.flops,"Logical KV read bytes":x.read,"Selected logical bytes":x.bytes,"FLOP/byte":x.intensity},{"Capacity bytes":x.capacity,"Fits budget":x.fits,"Hypothetical ceiling GFLOP/s":x.roofline}];}
export const scenarios=[
 {label:"Prefill four",question:"B=1, T=4, Hq=4, Hkv=2, D=2, e=2, P=32, w=2, budget 128 bytes. Predict causal pairs and KV after. Then decode depends on the first generated token.",rows:()=>rows(base)},
 {label:"Decode fifth",question:"Same model, T=5 including the new token. One new token rather than all five; predict KV before and after. Does it fit 128 bytes?",rows:()=>rows({...base,T:5,mode:"decode"})},
 {label:"One token",question:"T=1: compare prefill and decode with an empty cache. Why are counts identical?",rows:()=>rows({...base,T:1})},
 {label:"Independent",question:"Decode, B=2, T=3 including new token, Hq=4, Hkv=1, D=2, e=2, P=32, w=2; budget 112 bytes. Enter KV after bytes, KV write bytes, capacity bytes, fits (yes/no).",check:s=>/^\s*48\s*,\s*16\s*,\s*112\s*,\s*yes\s*$/i.test(s),hint:"KV counts KV heads, not query heads; include weights in capacity and equality fits.",rows:()=>rows(held),teachBack:"Explain why logical reads and hypothetical roofline do not measure latency."}
];
