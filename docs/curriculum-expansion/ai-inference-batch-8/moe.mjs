export const title="Mixture of experts: dispatch, capacity and combine";
export const prerequisite=["mastery-routing","mastery-gemm"];
export const intro="An expert is a separate function. A router chooses k experts per token; top-2 makes two assignments per token, not two tokens. Rank by descending positive integer score, ties by smaller expert ID. The selected weights are score divided by their selected sum. Dispatch in original token order then rank order; each expert accepts up to C assignments. Drop excess contributions without renormalising, reroute or padding. Combine accepted outputs by original token and their original weights.";
export const domain="1–8 tokens, 2–4 experts, k=1 or 2, capacity C=0…8 per expert. Scores 1…8; scalar x and expert multiplier m integers −8…8. Expert(x)=m×x, exact weighted result in rational form (floating display tolerance 1e−12). Requested load and accepted load are separate; max accepted load is a workload count, not parallel latency. No actual network traffic or native distributed dispatch; the separate scalar combine fixture is pending WASM acceptance.";
export const reference=["Switch Transformers (JMLR 2022, expert capacity and routing)","https://jmlr.org/papers/v23/21-0998.html"];
export function dispatch({x,scores,m,k,C}){const E=m.length,N=x.length,valid=v=>Number.isInteger(v)&&Math.abs(v)<=8;
 if(E<2||E>4||N<1||N>8||!x.every(valid)||!m.every(valid)||![1,2].includes(k)||!Number.isInteger(C)||C<0||C>8||scores.length!==N||scores.some(a=>a.length!==E||a.some(v=>!Number.isInteger(v)||v<1||v>8)))throw RangeError("bounded MoE");
 const requested=Array(E).fill(0),accepted=Array(E).fill(0),assignments=[],out=Array(N).fill(0);
 x.forEach((v,t)=>{const ids=Array.from({length:E},(_,e)=>e).sort((a,b)=>scores[t][b]-scores[t][a]||a-b).slice(0,k),den=ids.reduce((s,e)=>s+scores[t][e],0);
 ids.forEach(e=>{requested[e]++;const keep=accepted[e]<C,numerator=scores[t][e]*m[e]*v;if(keep){accepted[e]++;out[t]+=numerator/den;}assignments.push({token:t,expert:e,weight:scores[t][e]+"/"+den,status:keep?"Accepted":"Dropped",contribution:keep?numerator+"/"+den:"0"});});});
 return {requested,accepted,assignments,out,max:Math.max(...accepted),total:accepted.reduce((a,b)=>a+b,0),dropped:N*k-accepted.reduce((a,b)=>a+b,0)};
}
export const base={x:[2,4,6],scores:[[3,1,1],[3,1,1],[1,3,1]],m:[1,2,-1],k:1,C:2};
export const held={x:[2,4,6],scores:[[2,2,1],[3,1,1],[1,3,1]],m:[1,2,-1],k:2,C:1};
function rows(f){const x=dispatch(f);return [...x.assignments,{"Requested":x.requested.join(", "),"Accepted":x.accepted.join(", "),"Maximum accepted":x.max,"Total accepted":x.total,"Dropped":x.dropped},{"Combined output":x.out.join(", ")}];}
export const scenarios=[
 {label:"Top-1",question:"x=[2,4,6], multipliers [1,2,−1], score rows [3,1,1]; [3,1,1]; [1,3,1], C=2. Predict expert loads and combined values.",rows:()=>rows(base)},
 {label:"Top-2",question:"Same scores and capacity, choose two experts. Predict assignments and dropped contributions. Weights keep their original denominator after drops.",rows:()=>rows({...base,k:2})},
 {label:"No capacity",question:"Top-2 with C=0. Predict combined output and requested counts.",rows:()=>rows({...base,k:2,C:0})},
 {label:"Independent",question:"x=[2,4,6], multipliers [1,2,−1], score rows [2,2,1]; [3,1,1]; [1,3,1]. Top-2, C=1. Enter maximum accepted load, dropped assignments, and three combined outputs (comma-separated).",check:s=>/^\s*1\s*,\s*4\s*,\s*3\s*,\s*0\s*,\s*0\s*$/.test(s),hint:"The first token takes both expert slots, tied by lower ID. Later tokens cannot use those full experts; dropped contributions stay zero.",rows:()=>rows(held),teachBack:"Why does max load differ from total assignments and why is it not measured latency?"}
];

// Scalar combine candidate: packed expert-order accepted rows, original IDs,
// and already calculated dyadic weights. Not a distributed dispatch kernel.
export const fixtures=[
 {id:"worked",n:3,ids:[0,2,0,1],values:[2,6,4,8],weights:[.5,.5,.5,.25]},
 {id:"safe-negative",n:3,ids:[2,0,2,1],values:[8,2,4,6],weights:[.5,.5,.5,.25],wrong:true},
 {id:"held-out",n:4,ids:[3,0,3,2,0],values:[-4,6,8,2,-2],weights:[.5,.25,.5,.5,.75]}
];
export function expected(f){const oracle={out:Array.from({length:f.n},(_,i)=>f.ids.flatMap((id,j)=>id===i?[f.values[j]*f.weights[j]]:[]).reduce((a,b)=>a+b,0)),shape:[f.n],dtype:"float32"};const observed={...oracle,out:f.blank?Array(f.n).fill(-9999):f.wrong?Array.from({length:f.n},(_,i)=>f.ids.flatMap((id,j)=>id===i?[f.values[j]]:[]).reduce((a,b)=>a+b,0)):oracle.out};return {oracle,observed};}
export function program(f){const body=f.blank?"    pass":"    i = cuda.grid(1)\n    if i < n:\n        total = 0.0\n        for j in range(count):\n            if ids[j] == i:\n                total += values[j]"+(f.wrong?"":" * weights[j]")+"\n        out[i] = total";
return "import numpy as np\nfrom numba import cuda\n\n@cuda.jit\ndef combine(ids, values, weights, out, n, count):\n"+body+"\n\nids = np.array("+JSON.stringify(f.ids)+", dtype=np.int32)\nvalues = np.array("+JSON.stringify(f.values)+", dtype=np.float32)\nweights = np.array("+JSON.stringify(f.weights)+", dtype=np.float32)\nout = np.array("+JSON.stringify(Array(f.n).fill(-9999))+", dtype=np.float32)\ndids = cuda.to_device(ids)\ndvalues = cuda.to_device(values)\ndweights = cuda.to_device(weights)\ndout = cuda.to_device(out)\ncombine[1, 8](dids, dvalues, dweights, dout, "+f.n+", "+f.ids.length+")\nout = dout.copy_to_host()\nprint('out =', out.tolist())\nprint('shape =', list(out.shape))\nprint('dtype =', out.dtype)\n";}
