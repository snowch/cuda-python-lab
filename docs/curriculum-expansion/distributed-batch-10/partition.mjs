import {matchesNumericAnswer as match} from "./numeric-answer.mjs";
export const title="Partition inputs, weights and layers across GPUs";
export const prerequisite=["mastery-buffer-lifetimes","mastery-streams","mastery-inference-accounting"];
export const intro="A rank is a logical participant, usually one process using one GPU in this model. Start with five input rows, three features per row and two output features. A single GPU multiplies X[5,3] by W[3,2]. Partitioning means assigning disjoint parts of that work; replication means keeping a copy. The correct output still has five rows and two columns.";
export const domain="Each scalar occupies 4 B; counts describe named live payloads only. Rank count is 1, 2 or 4. Data parallel splits input rows into contiguous chunks (first remainder ranks receive one extra row), replicates W and concatenates outputs in row order. Tensor parallel here splits the inner feature dimension, partitions matching columns of X and rows of W, and sums partial output matrices elementwise. Empty slices contribute zero; no padding. Pipeline parallel instead assigns successive layers to ranks: microbatch outputs become the next stage's inputs. It needs inter-stage transfers and may have idle fill/drain slots. Data-parallel inference needs no gradient reduction; replicated training usually combines gradients before synchronized updates. Counts exclude communication buffers and framework overhead.";
export const reference=["CUDA 12.6.3 programming guide: multi-device system","https://docs.nvidia.com/cuda/archive/12.6.3/cuda-c-programming-guide/index.html#multi-device-system"];
export function partition({n,k,m,p,mode}){
 if(![n,k,m].every(x=>Number.isInteger(x)&&x>=1&&x<=16)||![1,2,4].includes(p)||!["data","tensor"].includes(mode))throw RangeError("bounded shape/rank");
 const X=Array.from({length:n},(_,i)=>Array.from({length:k},(_,j)=>i+j+1));
 const W=Array.from({length:k},(_,j)=>Array.from({length:m},(_,h)=>j+h+1));
 const size=mode==="data"?n:k;
 const ranks=Array.from({length:p},(_,rank)=>{
  const len=Math.floor(size/p)+(rank<size%p?1:0),start=rank*Math.floor(size/p)+Math.min(rank,size%p);
  const ids=Array.from({length:len},(_,i)=>start+i);
  const rows=mode==="data"?ids:Array.from({length:n},(_,i)=>i);
  const features=mode==="tensor"?ids:Array.from({length:k},(_,i)=>i);
  return {rank,ids,input:4*rows.length*features.length,weights:4*features.length*m,output:4*rows.length*m,partial:rows.map(i=>Array.from({length:m},(_,h)=>features.reduce((s,j)=>s+X[i][j]*W[j][h],0)))};
 });
 const output=mode==="data"?ranks.flatMap(r=>r.partial):Array.from({length:n},(_,i)=>Array.from({length:m},(_,h)=>ranks.reduce((s,r)=>s+r.partial[i][h],0)));
 return {ranks,output};
}
export const fixtures=[{n:5,k:3,m:2,p:1,mode:"data"},{n:5,k:3,m:2,p:2,mode:"data"},{n:5,k:3,m:2,p:4,mode:"tensor"},{n:7,k:3,m:2,p:4,mode:"data"}];
function rows(f){const a=partition(f);return [{"Baseline":f.n+" × "+f.k+" times "+f.k+" × "+f.m+" → "+f.n+" × "+f.m,...(f.mode==="data"?{"Split":"Input rows; concatenate in original order"}:{"Split":"Inner features; add same-shaped partials"})},...a.ranks.map(r=>({"Rank":r.rank,["Owned "+(f.mode==="data"?"rows":"features")]:r.ids.join(", ")||"empty","Input / weight / output bytes":[r.input,r.weights,r.output].join(" / "),"Partial values":JSON.stringify(r.partial)})),{"Reconstruction":JSON.stringify(a.output),"Why":f.mode==="data"?"Each row appears once.":"Each feature contributes once to every output."}];}
export function pipeline(p,batches){
 if(![1,2,4].includes(p)||!Number.isInteger(batches)||batches<1||batches>8)throw RangeError("bounded pipeline");
 // p sequential layers, each maps two scalars x -> x+rank+1; 1 tick per stage, transfers assumed instantaneous between ticks.
 const slots=Array.from({length:batches+p-1},(_,t)=>Array.from({length:p},(_,rank)=>{const batch=t-rank;return batch<0||batch>=batches?null:{batch,input:[batch+rank*(rank+1)/2,batch+1+rank*(rank+1)/2],output:[batch+(rank+1)*(rank+2)/2,batch+1+(rank+1)*(rank+2)/2]};}));
 return {slots,output:slots.flatMap(s=>s[p-1]?[s[p-1].output]:[]),idle:p*slots.length-p*batches,weightsPerRank:8,transferBytes:8*batches*(p-1)};
}
export const scenarios=fixtures.map((f,i)=>({label:["One GPU","Two data ranks","Four tensor ranks","Independent"][i],question:"X has "+f.n+" rows and "+f.k+" features, W has "+f.m+" output features; "+f.p+" ranks, "+f.mode+" partition. X[i,j]=i+j+1; W[j,h]=j+h+1 (zero-based). "+(i===3?"Enter four row counts, total input bytes and reconstruction code (1=concatenate rows, 2=sum matrices), comma separated.":"Predict ownership and how to reconstruct the output."),rows:()=>rows(f),...(i===3?{check:s=>match(s,[2,2,2,1,84,1].map(expected=>({kind:"integer",expected}))),hint:"Seven rows: distribute one extra to each of the first three ranks. Each row uses 12 B. Concatenate in original order.",teachBack:"Why would summing these disjoint row outputs be wrong? What changes if feature slices are used instead?"}:{})}));

const trace=pipeline(4,3);
scenarios.splice(3,0,{label:"Four pipeline ranks",question:"Three microbatches, four successive stages. Each stage adds rank+1 to both scalars; each stage owns two 4 B parameters and takes one tick. Transfers between ticks are assumed instantaneous. Batch b starts [b,b+1]. Predict when the first batch finishes and how many stage slots are idle.",rows:()=>[{"Setup":"Four stages, three batches; each rank holds 8 B of parameters. Only adjacent stages exchange an 8 B activation."},...trace.slots.map((slot,t)=>({"Tick":t+1,"Stage slots":slot.map((s,r)=>"Rank "+r+": "+(s?"batch "+s.batch+" "+JSON.stringify(s.input)+" → "+JSON.stringify(s.output):"idle")).join("; ")})),{"Outputs in batch order":JSON.stringify(trace.output),"Idle stage slots":trace.idle,"Activation bytes across all boundaries":trace.transferBytes}],teachBack:"Why can rank 3 not work on batch 0 at tick 1? What changes if transfers take time?"});

// Counts alone do not establish that every input row has exactly one owner.
export function auditOwnership(n, assignments){
 if(!Number.isInteger(n)||n<1||n>16||!Array.isArray(assignments)||![1,2,4].includes(assignments.length)||!assignments.every(ids=>Array.isArray(ids)&&ids.every(i=>Number.isInteger(i)&&i>=0&&i<n)))throw RangeError("bounded row ownership");
 const counts=Array(n).fill(0);
 for(const ids of assignments)for(const i of ids)counts[i]++;
 return {duplicates:counts.flatMap((count,i)=>count>1?[i]:[]),missing:counts.flatMap((count,i)=>count===0?[i]:[]),counts:assignments.map(ids=>ids.length)};
}
const faulty=[[0,1],[2,3],[3,5],[6]], repair=[[0,1],[2,3],[4,5],[6]];
scenarios.push({label:"Independent · audit ownership",question:"Seven rows (IDs 0–6) on four ranks: rank 0 owns [0,1], rank 1 [2,3], rank 2 [3,5], rank 3 [6]. The counts match the expected 2,2,2,1. Enter: duplicated ID, missing ID, rank to repair (keep rank 1 unchanged), replacement ID, reconstruction code (1=concatenate in original row order, 2=sum matrices).",
 check:s=>match(s,[3,4,2,4,1].map(expected=>({kind:"integer",expected}))),
 hint:"Compare the entire list of row IDs, not just its length. Keep rank 1 unchanged and replace the repeated row on the other rank.",
 rows:()=>{const a=auditOwnership(7,faulty),b=auditOwnership(7,repair);return [{"Counts by rank":a.counts.join(", "),"Faulty assignment":faulty.map((ids,r)=>"Rank "+r+": "+ids.join(", ")).join("; ")},{"Duplicate ID":a.duplicates.join(", "),"Missing ID":a.missing.join(", ")},{"Repair":repair.map((ids,r)=>"Rank "+r+": "+ids.join(", ")).join("; "),"Duplicates after repair":b.duplicates.length,"Missing after repair":b.missing.length},{"Reconstruction":"Concatenate outputs in increasing row ID order. Exactly one output per input row."}];},
 teachBack:"Why does checking only total row counts or payload bytes miss this defect?"});
