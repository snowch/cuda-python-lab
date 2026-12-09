const alternative='    i = cuda.grid(1)\n    if i < n:\n        x = values[i]\n        for j in range(steps):\n            x = x + x + 1.0\n        out[i] = x';
export default {
 lab:'roofline',kernel:'repeat',block:8,launches:1,
 summary:'Calculate arithmetic intensity and a hypothetical ceiling, then run a bounded recurrence.',
 intro:[
  'A kernel is limited by memory bandwidth, by compute, or by neither. The roofline calculates which ceiling binds, from a kernel’s work per byte, before any measurement.',
  'Arithmetic intensity is floating-point operations (FLOPs) per byte transferred at a named memory level. Count addition or multiplication as one FLOP; fused multiply-add counts as two by convention. Reading and writing one float32 value (32 bits, four bytes) costs eight useful bytes in an idealized global-memory model, ignoring transactions, cache effects, spills and other traffic. Four multiply-add updates count as eight FLOPs, giving intensity one FLOP/byte.',
  'A roofline is an upper bound: the smaller of compute peak (FLOP/s) and bandwidth (byte/s) × intensity (FLOP/byte). At hypothetical 100 GB/s and 400 GFLOP/s (decimal units), the ridge where ceilings meet is 4 FLOP/byte. The format is held fixed in the model; these are not a GPU’s FP32 or FP64 ratings. At intensity 1 the bandwidth ceiling is 100 GFLOP/s; at 8 the compute ceiling is 400. The actual recurrence stores float32 but the compiler can use wider intermediate arithmetic (f64, 64-bit floating point). Treat the counted work as precision-neutral.'
 ],
 heading:'Predict the bandwidth and compute ceilings',
 prereqs:[['mastery-cache-reuse','Cache reuse'],['mastery-registers','Registers'],['mastery-benchmark','Fair benchmarking']],
 model:'<p>Predict the effect of increasing work at eight useful bytes, then doubling bandwidth. Calculate the held-out ridge and ceilings. The model counts algorithmic work, not measured traffic or speed.</p><div id="architecture-model"></div>',
 labels:{four:'Worked · four updates',eight:'Compare · eight updates','wrong-add':'Guided · add zero','held-out':'Independent · five updates'},
 question:'Trace each input through STEPS updates using the recurrence currently in the editor. Predict the complete output array; compare values, not elapsed time.',
 explain:'Each thread reads and writes float32 storage. The accepted compilation emitted cvt.f64.f32, add.rn.f64 and cvt.rn.f32.f64: f64 intermediates, not FP32 arithmetic. Inspect current emitted PTX for attributable instruction types. Count the algorithmic two FLOPs/update, not actual instruction count or physical memory traffic.',
 challenge:'Fill the guarded recurrence for the five unseen values and step count. Explain why reducing actual traffic could help and why a ceiling does not predict latency.',
 domain:'Keep the supplied float32 input/output, fixed STEPS (1–8), signature, host and eight-thread launch.',
 constraints:'Guard i < n, load x, use for j in range(steps) with x = 2.0 * x + 1.0, and store x after the loop. The safe negative adds 0.0 instead.',
 patterns:['After the guarded load, loop for j in range(steps): with x = 2.0 * x + 1.0 (or x = x + x + 1.0). After the loop, write out[i] = x. Use the exact named zero-add negative for comparison.'],
 hint:'Start with each input, double it and add the constant in your current source at each update, then store the final value. Useful bytes are an assumption; compare the currently emitted PTX rather than equating storage dtype and intermediate precision.',
 label:i=>i,alternatives:[alternative],
 native:'Optional: measure actual DRAM bytes and elapsed kernel time for identical work, label GPU/version/memory level. Do not plot a hypothetical point as measured.'
};
