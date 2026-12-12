const alternative='    i = cuda.grid(1)\n    if i < n:\n        out[i] = values[i] + values[i] + 1';
export default {
 lab:'streams',kernel:'transform',block:8,launches:2,
 summary:'Predict ordering, overlap and event dependencies, then compare two safe synchronous launch orders.',
 intro:[
  'Copy engines can move data while compute units run a kernel, but only if the program expresses the independence. Streams and events are how a CUDA program does that; this lesson models their ordering, then runs two safe launch orders.',
  'A stream is an ordered queue of GPU work. An event marks completion of preceding work; a second stream can wait before consuming the result. An upload copies data to device memory, a kernel reads it, and a download copies results back. Do not reuse or free a buffer before its last operation completes. Pinned host memory stays resident for direct memory access (DMA); actual overlap depends on hardware and runtime support.',
  'Assume one upload engine, one compute engine and one download engine, each serving one operation at a time. Each batch has its own buffer and takes 2/3/2 abstract ticks. One stream serializes work; two can overlap distinct engines. In the Event wait case, A uploads during ticks 0–2, then its kernel produces a result in 3 ticks. B is ready at tick 0 but must wait for A’s event. Event record/wait cost no engine time here.'
 ],
 heading:'Compare ordered work and event dependencies',
 prereqs:[['transfers','Host/device copies'],['mastery-warp-eligibility','Waiting warps'],['mastery-stable-compaction','Ordered launches']],
 model:'<p>The diagram above works through one and two streams. Predict when B can consume A’s result in Event wait, then compare Missing wait: the invalid case is calculated only, never executed. Finally, predict the held-out completion.</p><div id="architecture-model"></div>',
 labels:{'a-then-b':'Worked · A then B','b-then-a':'Compare · B then A','wrong-factor':'Guided · change factor','held-out':'Independent · two new arrays'},
 question:'Predict the concatenated A then B results, even when B launches first.',
 explain:'The browser runner performs each launch synchronously, one after the other. These separate buffers are safe in either order; the result concatenates A then B. Identical arrays do not demonstrate overlap, real streams/events or pinned allocation. Only the model calculates ticks.',
 challenge:'Fill the guarded transform for both unseen arrays. Predict all eight values in A then B order and explain why buffer lifetime and event dependencies still matter on hardware.',
 domain:'Keep both supplied arrays, separate device/output buffers, signature, launch order and host. Each array has at most eight elements; the two launches each have eight threads.',
 constraints:'Guard i < n before reading and writing. Compute 2 * values[i] + 1. A named safe negative changes 2 to 3. Do not add streams/events or any buffer reuse.',
 patterns:['Use i = cuda.grid(1), if i < n:, then out[i] = 2 * values[i] + 1. The equivalent out[i] = values[i] + values[i] + 1 and safe factor 3 are admitted.'],
 hint:'The launch order does not change host concatenation. Check each transform, then explain the model’s event wait.',
 label:i=>i,alternatives:[alternative],
 native:'Optional native follow-up: use a supported GPU, real streams and events, pinned host buffers and completed waits; measure overlap only with attributable evidence. The downloadable script in the benchmark lesson also has a separate-buffer --streams correctness check, not a concurrency measurement.'
};
