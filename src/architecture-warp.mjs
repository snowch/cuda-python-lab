const direct='    i = cuda.grid(1)\n    if i < n:\n        out[i] = values[i] + values[n+i] + values[2*n+i] + values[3*n+i]';
const paired='    i = cuda.grid(1)\n    if i < n:\n        out[i] = (values[i] + values[n+i]) + (values[2*n+i] + values[3*n+i])';
export default {
  lab:'warp',kernel:'packed_sum',length:f=>f.terms[0].length,
  summary:'Compare ready warps in a small scheduling model, then run two equivalent integer sums.',
  intro:[
    'A GPU keeps its units busy while some warps wait: when one warp cannot issue, another ready warp takes the slot. This lesson models those issue slots and asks which additions depend on earlier results.',
    'An SM (streaming multiprocessor) holds blocks. A warp groups up to 32 threads for instruction execution. Resident warps have resources assigned; eligible warps have a next instruction ready. An issued warp has been selected; a waiting warp cannot issue yet, and a completed warp has finished its instructions.',
    'In the model, each warp issues a load, waits two intervening slots, then issues a dependent add. A load in slot 0 is ready in slot 3; round-robin chooses an eligible warp. Each row lists readiness at the start of a slot and that slot’s chosen instruction. One issue opportunity per slot is a teaching assumption, not a measured GPU cycle.'
  ],
  heading:'Predict eligible and unused issue slots',
  prereqs:[['vector-add','Threads and blocks'],['grid-stride','Indexing'],['divergence','Warps and branches']],
  model:'<p>One warp: count unused issue slots. Compare two warps and then the four-slot wait. Two warps do twice the work; compare unused issue opportunities, not equal-work runtime.</p><div id="architecture-model"></div>',
  labels:{chain:'Worked · chain','tree':'Compare · tree',subtract:'Guided · subtract final term','held-out':'Independent · five outputs'},
  question:'Predict every output for these four groups of signed terms. Which additions depend on an earlier sum?',
  explain:'A chain has serial dependencies; a tree has two independent first sums. The compiler may reassociate expressions; inspect compiled PTX before claiming different instructions. The correct sum does not establish warp scheduling, memory latency or hardware speed.',
  challenge:'Fill the guarded four-term sum for all five outputs, including the partial block. Explain why a correct sum does not prove latency hiding.',
  domain:'Keep the four supplied signed integer groups (1–8 entries each, magnitude ≤100), TREE value, signature, packed input and fixed covering launch of four threads per block.',
  constraints:'Use cuda.grid(1), guard i < n, read only the four packed terms at i, n+i, 2*n+i, 3*n+i. Use either a chain, pairwise tree or direct sum. The named minus variant is safe but should fail.',
  patterns:['Keep the starter signature. With i = cuda.grid(1) and if i < n:, use out[i] = values[i] + values[n+i] + values[2*n+i] + values[3*n+i], or group the two pairs in parentheses. The worked conditional chain/tree body is also supported; its named guided change is the final + to -.'],
  hint:'The input is four consecutive groups of length n. Each thread owns one output and reads one value from each group. Explain why unused modeled issue slots are not a measured runtime.',
  label:i=>i,alternatives:[direct,paired,direct.replace('+ values[3*n+i]','- values[3*n+i]')],
};
