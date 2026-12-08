const alternate=[
 '    if cuda.grid(1) == 0:',
 '        total = 0',
 '        positive = 0',
 '        for i in range(4):',
 '            if (mask & (1 << i)) != 0:',
 '                if values[i] > 0:',
 '                    positive += 1',
 '                total = total + values[i]',
 '        out[0] = total',
 '        out[1] = positive',
].join('\n');
export default {
 lab:'primitives',kernel:'aggregate',block:1,launches:1,
 summary:'Predict participating lanes, ballot and reduction using a model, then run a single-thread masked reference.',
 intro:[
  'Lanes in a warp execute together, so they can exchange values without shared memory or global traffic. This lesson models the operations that coordinate lanes: masks, ballots and lane reductions.',
  'A warp has 32 lanes on NVIDIA GPUs. A mask names participating lanes with bits: bit 0 names lane 0. A shuffle copies a value from a participating lane; a predicate is a true/false test, and a ballot collects its bits; votes test whether any or all participating lanes meet a predicate. Named lanes must execute the same synchronized operation with the same mask, and a shuffle source must participate.',
  'With [3, 0, 7, 2] and decimal mask 7 (binary 0111), lanes 0, 1, 2 participate. The positive ballot is 5 (bits 0 and 2). A calculated pair reduction adds lanes 0 and 1, carries lane 2, then adds that carry. In an actual synchronized exchange all named lanes must participate; a lane not combining can select itself. This model does not execute intrinsics.'
 ],
 heading:'Predict participation, predicate bits and sums',
 prereqs:[['mastery-warp-eligibility','Warps'],['mastery-hierarchical-reduction','Partial sums']],
 model:'<p>Compare Three lanes with One predicate changes. Predict which bit changes and the sum. In Guided · one predicate changes change VALUES from [3,0,7,2] to [3,1,7,2]. The model ballot is not a program output.</p><div id="architecture-model"></div>',
 labels:{all:'Worked · all four',partial:'Compare · partial mask',predicate:'Guided · one predicate changes',subtract:'Guided · subtract', 'held-out':'Independent · unseen mask'},
 question:'Predict the masked sum and number of positive participants. The actual output contains these two values, not a ballot.',
 explain:'The one-thread reference reads four bounded values, checks each mask bit and counts positives. Five separate legal full-mask probes (shuffle, ballot, all, any and active mask) were rejected by supported-function validation in the pinned backend; the executable reference is not intrinsic support. Each returned ValueError: Line 3. Use a supported CUDA, math, or Python built-in function in the kernel. The archived exact-source diagnostics are referenced in the optional native follow-up.',
 challenge:'Fill the single-thread aggregate for the unseen mask. Write the masked sum and positive count. Explain why a positive value in an excluded lane does not count.',
 domain:'Keep the four supplied signed integers, mask, one-thread launch and host. In the named predicate edit case, only the exact VALUES change [3,0,7,2] to [3,1,7,2] is permitted.',
 constraints:'Guard cuda.grid(1) == 0, loop over range(4), test the participating bit, add the selected value and count positive participants. Write only out[0] and out[1]. No intrinsic or inactive-lane read.',
 patterns:['Initialize total and positive to zero. Inside the guard, loop for i in range(4), test (mask & (1 << i)) != 0, add values[i] to total and increment positive when values[i] > 0. Store both values under the single-thread guard. The order of sum and positive count may be swapped. The safe minus variant subtracts the selected values.'],
 hint:'The mask is tested using bit i. Keep the sum and positive count separate. A ballot is a bit pattern, not the positive count.',
 label:i=>i===0?'Sum':'Positive count',alternatives:[alternate,alternate.replace('total + values[i]','total - values[i]')],
 native:'Optional supported native follow-up: try uniform legal full-mask operations with a compatible CUDA binding, then converged partial masks. Do not perform an inactive-source read. The browser validator errors establish no native capability. Exact probe sources and diagnostics: issue #145 execution evidence (PR146).'
};
