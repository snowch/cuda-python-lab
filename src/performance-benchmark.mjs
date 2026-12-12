export default {
 lab:'benchmark',conceptual:true,
 summary:'Predict distributions and reject mismatched timing boundaries without inventing hardware measurements.',
 intro:[
  'Two kernels can produce the same output at different speeds, and an unfair timing can rank them backwards. This lesson fixes the boundaries, warmup and statistics that make a comparison mean something.',
  'Correctness comes first: compare complete outputs on the same inputs. Warmup runs let compilation and initialization finish; exclude them from steady-state measurements. A CUDA event before and after work in the same stream measures that device interval; wait for the ending event. A host monotonic clock (one that does not go backwards) measures elapsed wall time between defined boundaries, including synchronization when GPU work is asynchronous.',
  'Compare the same units, boundaries, work, correctness and sample count. Allocation, transfer and launch overhead may be inside or outside the host interval. A profiler may perturb execution. Median is the middle sorted value (mean of the middle pair for even counts); range is minimum to maximum. For example, samples [9, 15, 12] and [5, 4, 3] ms sort to [9, 12, 15] and [3, 4, 5], so the medians are 12 and 4 and speedup = baseline/candidate = 3.'
 ],
 heading:'Predict and compare illustrative samples',
 prereqs:[['mastery-warp-eligibility','Waiting warps'],['mastery-streams','Streams and events'],['mastery-cache-reuse','Cache reuse']],
 model:'<p>These are invented teaching samples, not measurements. Compare kernel-only and end-to-end intervals separately. Predict before revealing rows, then reject the mismatched boundary and evaluate the held-out outlier.</p><div id="architecture-model"></div>',
 explain:'The held-out medians are 9 and 8 ms, ranges 7–90 and 6–70 ms, ratio 1.125. A few outliers do not establish significance. Test the counter-hypothesis that only measurement noise changed.',
 native:'The downloadable script compares identical inputs and complete CPU-reference outputs before timing, preallocates arrays for event samples, warms both kernels, alternates order, records raw CUDA-event and host-wall samples separately, and reports hardware/software metadata. Host wall interval includes allocations, transfer, launch and synchronization; excludes deallocation and correctness comparison. It stops if Numba’s CUDA simulator (CUDASIM) is active. No native measurements have been made.'
};
