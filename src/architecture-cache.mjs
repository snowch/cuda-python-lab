const direct='    i = cuda.grid(1)\n    if i < n:\n        out[i] = values[pairs[i]] + values[pairs[n+i]]';
const reverse='    i = cuda.grid(1)\n    if i < n:\n        out[i] = values[pairs[n+i]] + values[pairs[i]]';
export default {
  lab:'cache',kernel:'pair_sum',length:f=>f.left.length,
  summary:'Compare direct-mapped and two-way reuse, then run real indexed reads.',
  intro:[
    'The gather lesson let threads read any index they choose. This lesson follows those addresses into a cache and shows when a reuse survives and when a conflict evicts it.',
    'A byte address locates data. A sector is a transfer unit; a cache line is a unit held in a cache. This sequential teaching cache uses four-byte sectors and eight-byte lines, not NVIDIA hardware. Line = address divided by eight (round down). Line modulo set count selects a set; integer division by set count gives the tag.',
    'A set has one or more slots (ways). A hit finds a resident line; a miss loads it and evicts the least recently used line if full. Cold is the first reference; capacity means a miss also in a fully associative LRU cache of the same capacity; conflict means a non-cold miss that would hit there.'
  ],
  heading:'Predict cache hits, misses and eviction',
  prereqs:[['coalescing','Memory addresses and sectors'],['gather','Indexed reads']],
  model:'<p>Direct mapped: predict the result of address 4 after 0 (one line). Next, 0 and 16 conflict in set 0. Compare Two-way at the same capacity, then Three lines. Inspect the reason, evicted line and slots in set order (least to most recently used within a set).</p><div id="architecture-model"></div>',
  labels:{reuse:'Worked · repeated indices',distinct:'Compare · distinct indices',subtract:'Guided · subtract second read','held-out':'Independent · five index pairs'},
  question:'Predict each indexed sum and count the distinct indices in LEFT and RIGHT. Which arithmetic values should match?',
  explain:'The sequential model is not a concurrent GPU trace. Unique indices and browser elapsed time do not measure cache hit rates; a hit does not mean an instruction disappeared. Native comparison would hold workload and outputs fixed and sweep working set/stride with identified hardware counters.',
  challenge:'Write the two-load guarded sum for five pairs, including duplicate and nonconsecutive indices. Explain why matching arithmetic does not establish cache retention.',
  domain:'Keep the fixed VALUES (1–16 signed integers, magnitude ≤100), LEFT/RIGHT (1–8 in-range indices), signature and four-thread covering launch.',
  constraints:'Use cuda.grid(1), guard i < n, read values[pairs[i]] and values[pairs[n+i]], and write only out[i]. Add the pair; the named minus variant is safe but incorrect.',
  patterns:['Use i = cuda.grid(1) and if i < n:. Write out[i] = values[pairs[i]] + values[pairs[n+i]] (or the operands reversed). The worked two-temporary a/b form is also accepted, and the named subtraction is admitted for diagnosis.'],
  hint:'The first n packed indices are LEFT; the next n are RIGHT. Load both before adding. Why is a cache hit different from an instruction not being issued?',
  label:i=>i,alternatives:[direct,reverse,direct.replace(' + ',' - ')],
};
