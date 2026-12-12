const viaTemps='    i = cuda.grid(1)\n    if i < n:\n        x = a[i]\n        y = b[i]\n        out[i] = x + y';
const reversed='    i = cuda.grid(1)\n    if i < n:\n        out[i] = b[i] + a[i]';
export default {
  lab:'mixed',kernel:'add',length:f=>f.a.length,
  summary:'Predict input rounding and accumulator precision; run FP32 pairwise addition.',
  intro:[
    'FP16 stores each value in half the bytes of FP32, so programs often convert inputs to save memory and transfer time. The price is rounding. In the CPU-rounded cases here, the host rounds each input to FP16 and widens it back, so the device arrays stay FP32: you see the rounding, not the saving. This lesson predicts that rounding and its effect on running totals.',
    'Binary16 (FP16) uses a sign, five exponent and ten explicit fraction bits; FP32 uses eight exponent and 23 fraction bits. Near 1, adjacent FP16 numbers differ by 2⁻¹⁰; near 2048 they differ by 2. Halfway values round to the even low significand bit (ties-to-even). Finite FP16 values extend to ±65504, with subnormal values below 2⁻¹⁴.',
    'An accumulator is a running total. Widening rounded inputs cannot recover lost bits; each addition may also round the accumulator. The model compares original FP32 inputs, FP16-rounded inputs with FP32 accumulation, and hypothetical FP16 accumulation. This runner cannot create FP16 device arrays.'
  ],
  heading:'Predict input rounding and running totals',
  prereqs:[['precision','Floating-point addition'],['vector-add','One output per thread']],
  model:'<p>Near one: predict 1 + 2⁻¹¹ added to −1 before and after rounding. Near 2048: predict 2049 − 2048. Try Odd halfway (2051), Running total and Small term; compare each addition in the complete calculation. All model values are calculated, not device FP16 execution.</p><div id="architecture-model"></div>',
  labels:{original:'Worked · original FP32','cpu-rounded':'Compare · CPU-rounded input',subtract:'Guided · subtract rounded pair','held-out':'Independent · five rounded pairs'},
  question:'Predict every FP32 sum after the supplied host rounding mode. Which input differences survive?',
  explain:'The actual kernel adds one FP32 pair per thread, not a multi-term reduction. On the CPU, FP16 conversion rounds inputs and widening makes FP32 arrays before transfer, because this runner cannot create FP16 device arrays. No FP16 device storage, arithmetic or tensor-core operation is demonstrated. Exact binary fixture values allow exact comparisons; general numerical experiments need a justified tolerance and higher-precision reference.',
  challenge:'Implement guarded FP32 addition for five fresh pairs after the supplied CPU rounding. Explain why widening cannot restore input bits.',
  domain:'Keep the fixed finite A/B pairs (1–8 entries, magnitude ≤65504), ROUNDED value, FP32 device arrays, signature and covering four-thread launch.',
  constraints:'Use cuda.grid(1), guard i < n, read only a[i] and b[i], write out[i]. Add the pair; the named subtraction is safe but should fail. Host rounding and device dtype stay fixed.',
  patterns:['Use i = cuda.grid(1) and if i < n:. Write out[i] = a[i] + b[i] (or reversed operands). Alternatively x = a[i], y = b[i], out[i] = x + y on three guarded lines; the corresponding minus form is admitted for comparison.'],
  hint:'The independent input already uses CPU rounding. A wider accumulator cannot recover bits lost before the device transfer. The running-total model is not the real pairwise kernel.',
  label:i=>i,alternatives:[viaTemps,reversed,viaTemps.replace('x + y','x - y')],
};
