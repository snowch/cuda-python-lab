export default {
 lab:'gemm',kernel:'gemm',summary:'Compare one output per thread with reuse across adjacent columns, including an odd tail.',
 heading:'Compare useful operations and requested loads',
 labels:{naive:'Worked · one output per thread',paired:'Guided · adjacent pair', 'wrong-store':'Counterexample · missing second store','held-out':'Independent · partial pair'},
 modelCase:{naive:'Odd columns',paired:'Odd columns','wrong-store':'Odd columns'},
 question:'Predict each output cell. Compare naive and paired mappings at the same dimensions; the model counts requested loads, not actual traffic.',
 challenge:'Implement the guarded adjacent-pair body for the new 3×5 output. The final pair contains one valid column.',
 domain:'Keep the supplied arrays, dimensions, signature and mapping-specific host launch; compare the naive and paired cases by selecting them.',
 constraints:'Use the prescribed one-cell or adjacent-pair indexing for this case. Guard the second B read and second output store for an odd column count. The missing-store variant is intentionally wrong but bounded.',
 patterns:['You may use cached instead of av (paired), or total instead of acc (naive), consistently.','Naive: t = cuda.grid(1); if t < m*n, row = t//n, col = t%n; acc starts at zero; loop over kdim, accumulate a[row,k]*b[k,col], then write out[row,col].','Paired: pairs = (n+1)//2; guard t < m*pairs, row=t//pairs, col=2*(t%pairs); initialize left/right. Loop over kdim loading av=a[row,k] once; accumulate left, and right only if col+1<n. Write left; write right only if col+1<n.','For the safe wrong-store case, omit only the final guarded right store. Compare the sentinel before correcting it.'],
 hint:'In the last pair, the left column exists but the right column does not. Reuse does not establish physical DRAM bytes or elapsed time.',
 explain:'Compare every value, shape and dtype. Algorithmic useful FLOPs and requested loads have stated assumptions; they are not measured traffic.',
 native:'Optional unverified native GEMM measurement script; compatible NVIDIA hardware and correctness-first measurement required.'
};
