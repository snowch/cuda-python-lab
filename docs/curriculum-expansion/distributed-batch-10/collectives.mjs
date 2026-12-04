import {matchesNumericAnswer as match} from "./numeric-answer.mjs";
export const title="Follow chunks through ring all-reduce";
export const prerequisite=["mastery-hierarchical-reduction","distributed-partition","distributed-topology"];
export const intro="A collective coordinates participating ranks. Broadcast copies one root's input to all ranks. All-gather concatenates each rank's contribution in rank order at every rank. Reduce-scatter sums corresponding entries across ranks, leaving each rank one chunk of the result. All-reduce leaves the full reduction at every rank. All participants must agree on collective order, count and dtype (and root where applicable); mismatches can stall or fail.";
export const domain="This arithmetic model uses a logical directed ring r→(r+1) mod p, p=1,2,4. Each rank starts with the same number of integer elements, 4 B each; divide equally into p chunks, reject non-divisible lengths rather than padding. Zero elements allowed as an algebraic empty identity, not a claim about a library call. Each step reads a snapshot of all previous values before applying receives. Sum exact small integers here; real floating-point sums can differ by reduction order, compare with a justified tolerance. No NCCL trace, deadlock detection or timing.";
export const reference=["NCCL 2.26.5: collective operations","https://docs.nvidia.com/deeplearning/nccl/archives/nccl_2265/user-guide/docs/usage/collectives.html"];
export function ring(input){
 if(!Array.isArray(input))throw RangeError("rank input");
 const p=input.length;if(![1,2,4].includes(p)||!Array.isArray(input[0]))throw RangeError("rank count");
 const n=input[0].length;if(n>32||n%p||!input.every(a=>Array.isArray(a)&&a.length===n&&a.every(x=>Number.isInteger(x)&&Math.abs(x)<=1000)))throw RangeError("equal shape and divisible chunks required");
 const size=n/p;let state=input.map(a=>Array.from({length:p},(_,c)=>a.slice(c*size,(c+1)*size)));
 const steps=[];
 for(const phase of ["reduce-scatter","all-gather"])for(let s=0;s<p-1;s++){
  const before=state.map(a=>a.map(c=>c.slice())),next=before.map(a=>a.map(c=>c.slice())),messages=[];
  for(let r=0;r<p;r++){
   const c=(r-s+(phase==="all-gather"?1:0)+p)%p,to=(r+1)%p,payload=before[r][c];
   next[to][c]=phase==="reduce-scatter"?before[to][c].map((x,j)=>x+payload[j]):payload.slice();
   messages.push({from:r,to,chunk:c,values:payload.slice(),bytes:4*size});
  }
  state=next;steps.push({phase,step:s+1,before,messages,after:state});
 }
 const sent=steps.reduce((total,s)=>total+s.messages.filter(m=>m.from===0).reduce((n,m)=>n+m.bytes,0),0);
 return {steps,output:state.map(a=>a.flat()),sent,received:sent,aggregate:sent*p};
}
export function collective(kind,input,root=0){
 if(!Array.isArray(input)||![1,2,4].includes(input.length)||!input.every(a=>Array.isArray(a)&&a.length===input[0].length&&a.length<=32&&a.every(x=>Number.isInteger(x)&&Math.abs(x)<=1000))||!Number.isInteger(root)||root<0||root>=input.length)throw RangeError("equal rank shapes");
 const p=input.length,n=input[0].length;
 if(kind==="broadcast")return input.map(()=>input[root].slice());
 if(kind==="all-gather")return input.map(()=>input.flat());
 if(kind==="all-reduce")return ring(input).output;
 if(kind==="reduce-scatter"){if(n%p)throw RangeError("equal chunks");const final=ring(input).output[0];return input.map((_,r)=>final.slice(r*n/p,(r+1)*n/p));}
 throw RangeError("unknown collective");
}
export const fixtures=[[[1,3,5,7]],[[1,2],[10,20]],[[1,2,3,4],[5,6,7,8],[9,10,11,12],[13,14,15,16]],[[],[]],[[2,4,6,8],[1,3,5,7],[10,20,30,40],[0,1,0,1]]];
function rows(f){const a=ring(f);return [{"Before any messages":JSON.stringify(f),"Chunk width":f[0].length/f.length},...a.steps.map(s=>({"Phase and step":s.phase+" "+s.step,"Before (rank × chunk)":JSON.stringify(s.before),"Send → receive":s.messages.map(m=>m.from+" → "+m.to+": chunk "+m.chunk+" "+JSON.stringify(m.values)+" ("+m.bytes+" B)").join("; "),"After (rank × chunk)":JSON.stringify(s.after)})),{"Every rank output":JSON.stringify(a.output),"Sent / received bytes per rank":a.sent+" / "+a.received,"Aggregate sent bytes":a.aggregate}];}
export const scenarios=fixtures.map((f,i)=>({label:["One rank","Two ranks","Four ranks","Empty","Independent"][i],question:"Rank inputs "+JSON.stringify(f)+". "+(i===4?"Enter the four sums at rank 0, sent bytes per rank and aggregate sent bytes (six comma-separated integers).":"Predict output at each rank and per-rank sent bytes."),rows:()=>rows(f),visual:step=>{const a=ring(f);return step>0&&step<=a.steps.length?{type:"ring",...a.steps[step-1]}:null;},...(i===4?{check:s=>match(s,[13,28,41,56,24,96].map(expected=>({kind:"integer",expected}))),hint:"Sum each column. Each rank sends one 4 B chunk in each of three reduce-scatter and three all-gather steps.",teachBack:"Why must a receive use the prior step's values? Why are sent and received counts not added when reporting aggregate sent traffic?"}:{})}));

const pair=[[1,2],[10,20]];
scenarios.splice(1,0,{label:"Compare four collectives",question:"Ranks 0 and 1 each hold two numbers: [1,2] and [10,20]. Predict which operations change the output length, and which add numbers.",rows:()=>[{"Rank inputs":JSON.stringify(pair)},...["broadcast","all-gather","reduce-scatter","all-reduce"].map(kind=>({"Operation":kind,"Output by rank":JSON.stringify(collective(kind,pair)),"Meaning":({"broadcast":"Copy root 0","all-gather":"Concatenate contributions","reduce-scatter":"Sum then assign rank-ordered chunks","all-reduce":"Sum and replicate"})[kind]}))]});
