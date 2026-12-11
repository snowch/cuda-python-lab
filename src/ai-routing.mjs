export default {
 lab:'routing',kernel:'scatter',summary:'Count tokens, compute exclusive starts, and scatter original IDs in stable expert order.',
 heading:'Trace one token to its stable output slot',
 labels:{worked:'Worked · four experts',guided:'Guided · change last assignment','wrong-order':'Counterexample · original order','held-out':'Independent · skew and empty experts'},
 modelCase:{worked:'Worked',guided:'Change last token','wrong-order':'Worked'},
 question:'Predict the packed permutation from the counts and exclusive starts. Compare all three arrays, including empty experts.',
 challenge:'Implement the scatter body for the unseen seven-token assignment. Keep the count and prefix kernels and launch host unchanged.',
 domain:'Keep the supplied small assignment array and expert count, auxiliary kernels and three launches. Only the named last-assignment edit may change input.',
 constraints:'Guard i < n, read expert=a[i], count earlier equal expert IDs, form starts[expert]+rank and write one unique slot. The original-ID order variant writes out[i] = i.',
 patterns:['You may use destination instead of slot consistently.','Use i = cuda.grid(1), if i < n, expert = a[i], rank = 0. For j in range(i), if a[j] == expert, rank += 1. Then slot = starts[expert]+rank and out[slot] = i.','In the worked case only change ASSIGNMENTS from [2,0,2,0,2] to [2,0,2,0,1]. For the safe negative use slot = i instead of starts[expert]+rank.'],
 hint:'Counts determine starts; the earlier-token rank gives a unique output slot. Explain why three separate launches avoid cross-block synchronization assumptions.',
 explain:'Compare all three arrays and the ordered count, prefix and scatter launches. The stable ordering is tested functional behavior, not proof of native speed or race freedom.',
 native:'Optional native investigation must compare equal work and report skew, distribution and correctness before performance.'
};
