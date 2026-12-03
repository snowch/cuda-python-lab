export const title="Distinguish atomicity from publication";
export const prerequisite=["histogram","mastery-warp-eligibility"];
export const intro="Atomicity protects an operation on one location within its scope; it does not automatically publish another location. Program order is the order in one thread. A release flag store synchronizes with an acquire flag load that reads that store when both scopes include both threads. Happens-before combines program order and synchronizes-with; it is the ordering guarantee used here.";
export const domain="CUDA C++ memory model; two distinct atomic int locations P and F, initialized to zero before the two threads. Writer stores P=42 relaxed then F=1. Reader loads F once, and only if it sees 1 loads P relaxed once. One writer, no resets, same GPU and memory synchronization domain. No spin, no racy non-atomic payload. Scope mismatch across blocks is invalid, not another allowed result. F=0 means reader skips P.";
export function outcomes({order,scope,relation}){
 if(!["release-acquire","relaxed"].includes(order)||!["block","device"].includes(scope)||!["same-block","different-block"].includes(relation))throw RangeError("litmus domain");
 if(scope==="block"&&relation==="different-block")return [{Step:"Scope check",Result:"Invalid: conflicting accesses are not atomic with respect to both threads. No defined outcome."}];
 const sync=order==="release-acquire";
 return [
 {Step:"Program order",Writer:"P.store(42, relaxed), then F.store(1, "+(sync?"release":"relaxed")+")",Reader:"F.load("+ (sync?"acquire":"relaxed") +"), if 1 then P.load(relaxed)"},
 {Step:"F reads 0",Result:"P not read",Reason:"No publication observed"},
 {Step:"F reads 1","Synchronizes-with":sync?"F store to F load":"None","Happens-before P store to P load":sync?"Yes":"Not established"},
 {Step:"Allowed abstract outcomes",Result:sync?"F=0, P skipped; F=1, P=42":"F=0, P skipped; F=1, P=0 or 42",Reason:sync?"P store happens before P load; no other write":"Atomic payload makes the stale read defined; no cross-location publication guarantee"}
 ];
}
const ra={order:"release-acquire",scope:"device",relation:"different-block"};
export const scenarios=[
 {label:"Release and acquire",question:"Two blocks, device scope. P=0 and F=0 initially. Predict whether F=1 with P=0 is permitted. Reveal the edges.",rows:()=>outcomes(ra)},
 {label:"Relaxed flag",question:"Keep both locations atomic and device scoped. Change flag store/load to relaxed. Does reading F=1 guarantee P=42?",rows:()=>outcomes({...ra,order:"relaxed"})},
 {label:"Block scope mismatch",question:"Two different blocks; both use block scope. Can we classify this as a defined stale-read outcome?",rows:()=>outcomes({...ra,scope:"block"})},
 {label:"Held out",question:"Two threads in the same block, both locations block scoped. Writer stores payload 42 relaxed, flag 1 release; reader loads flag acquire, sees 1. Is payload 0 permitted? If only the flag operations become relaxed, is payload 0 permitted? Enter no/yes as two comma-separated answers.",check:s=>/^no\s*,\s*yes$/i.test(s.trim()),hint:"Check scope first, then whether the flag creates a synchronizes-with edge; atomic payload is not the publication edge.",rows:()=>[...outcomes({...ra,scope:"block",relation:"same-block"}),...outcomes({...ra,scope:"block",relation:"same-block",order:"relaxed"})],teachBack:"Explain why cross-block block scope is invalid rather than merely a weaker ordering."}
];
export const reference="CUDA C++ Programming Guide 12.8.1, CUDA C++ Memory Model (thread scopes, atomicity, message passing): https://docs.nvidia.com/cuda/cuda-programming-guide/05-appendices/cuda-cpp-memory-model.html; CUDA 12.8.1 Programming Guide, B.14.1 Atomic Functions: https://docs.nvidia.com/cuda/archive/12.8.1/cuda-c-programming-guide/index.html#atomic-functions";
export const capability="calculated-only; CUDA C++ semantic reference, not executable Python or observed hardware";
