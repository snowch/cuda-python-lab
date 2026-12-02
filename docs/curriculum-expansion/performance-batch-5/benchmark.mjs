export const title="How do you measure a fair speedup?";
export const prerequisite=["warp-eligibility","streams","cache-reuse"];
export const explanation=`Correctness comes first: compare the same complete outputs on the same inputs before timing. Warmup runs let compilation and initialization finish; do not mix them into steady-state measurements. A CUDA event recorded before and after work in the same stream measures elapsed device time for that interval; wait for the ending event before reading it. A host monotonic clock measures end-to-end time only if you define the start/end boundaries and wait for the asynchronous GPU work. Allocation, copies, launch overhead and synchronization can be inside or outside that boundary. A profiler may perturb execution. Compare the same units, boundaries, inputs, operations and repetitions.

These are invented teaching samples in milliseconds, not measured GPU results. Baseline [8,10,12] and candidate [4,5,6] give medians 10 and 5 ms, hence baseline/candidate = 2 times speedup for the stated kernel interval. Median is the middle sorted value (mean of the middle pair for an even count); range gives minimum to maximum. A separate end-to-end sample may show less improvement because copies and overhead remain. Select Unfair boundary: predict whether a comparison between kernel-only and end-to-end is valid. Held out: use five samples including an outlier, calculate median and range, and test the counter-hypothesis that only timing noise changed. Small sample counts cannot establish statistical significance.

The browser's actual functional runner does not expose physical device events; do not time it to claim GPU speedup. The native script in this batch checks an independent CPU reference for both complete device outputs, uses the same fixed float32 inputs and preallocated arrays, warms both kernels, alternates execution order, records CUDA-event samples and separate end-to-end host samples. Run on a real supported NVIDIA GPU only. Compare event medians against event medians, wall medians against wall medians, inspect raw samples and device identity; no speedup is asserted before execution. Optional profiler follow-up uses Nsight Systems/Compute only with attributable capture.`;
export function distribution(samples){
 if(!Array.isArray(samples)||samples.length<1||samples.length>20||samples.some(v=>!Number.isFinite(v)||v<=0||v>10000))throw RangeError("bounded positive milliseconds");
 const sorted=[...samples].sort((a,b)=>a-b),n=sorted.length;
 return {medianMs:n%2?sorted[(n-1)/2]:(sorted[n/2-1]+sorted[n/2])/2,minMs:sorted[0],maxMs:sorted[n-1]};
}
export function compare(a,b){
 const left=distribution(a.samples),right=distribution(b.samples);
 const fair=a.boundary===b.boundary&&a.work===b.work&&a.correct===true&&b.correct===true&&a.samples.length===b.samples.length;
 return [{series:"Baseline",boundary:a.boundary,samplesMs:a.samples,...left},{series:"Candidate",boundary:b.boundary,samplesMs:b.samples,...right},
 {comparison:fair?"Comparable under stated assumptions":"Do not compare",speedup:fair?left.medianMs/right.medianMs:"Not applicable",reason:fair?"Same work, boundary, correct outputs and sample count; uncertainty remains":"Different boundary, work, correctness or sample count"}];
}
const sample=(samples,boundary="Kernel only")=>({samples,boundary,work:"same input and result",correct:true});
export const scenarios=[
 {label:"Kernel interval",question:"Baseline 8,10,12 ms; candidate 4,5,6 ms. Predict median ratio.",rows:()=>compare(sample([8,10,12]),sample([4,5,6]))},
 {label:"End to end",question:"Baseline 18,20,22 ms; candidate 14,15,16 ms. Why is speedup smaller?",rows:()=>compare(sample([18,20,22],"End to end"),sample([14,15,16],"End to end"))},
 {label:"Unfair boundary",question:"Baseline 8,10,12 kernel ms; candidate 14,15,16 end-to-end ms. Is the ratio meaningful?",rows:()=>compare(sample([8,10,12]),sample([14,15,16],"End to end"))},
 {label:"Held out",question:"Baseline 7,8,9,10,90 ms; candidate 6,7,8,9,70 ms. Predict median, range, ratio and uncertainty.",rows:()=>compare(sample([7,8,9,10,90]),sample([6,7,8,9,70]))}
];
export const fixtures=[];
