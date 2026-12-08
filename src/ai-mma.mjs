export default {
 lab:'mma',kernel:'mma_scalar',summary:'Accumulate a matrix tile from a nonzero starting matrix, then run a scalar reference.',
 intro:'The matmul lesson computed one output per thread with ordinary multiply and add. Hardware instead accumulates whole tiles; this lesson steps a 2 × 2 tile through the same D = A × B + C before running the scalar reference.',
 heading:'Predict the next accumulator',
 labels:{worked:'Worked · nonzero C',guided:'Guided · change C[0,0]', 'wrong-c':'Counterexample · ignore C','held-out':'Independent · rectangular operands'},
 modelCase:{worked:'Worked tile',guided:'Change C','wrong-c':'Worked tile'},
 question:'Predict every D cell from C and the products across K. Which cell changes when C[0,0] changes?',
 challenge:'Fill the blank kernel for the new rectangular operands. One thread owns one D cell; add all K products to its initial C value.',
 domain:'Keep the supplied arrays, dimensions, signature and eight-thread launch. Only the named C[0,0] edit may change input.',
 constraints:'Guard i < m * n, compute row and col, start from out[row, col], loop over kdim, then store the result. The zero-start variant is a safe wrong result.',
 patterns:['You may use the consistent local name total instead of acc.','i = cuda.grid(1); guard i < m * n; row = i // n; col = i % n. Start acc = out[row, col]. For k in range(kdim), add a[row, k] * b[k, col], then write out[row, col] = acc.','For the worked case only, change C[0][0] from 5 to 8. To demonstrate the wrong-C case, change acc to 0.0, leaving the rest unchanged.'],
 hint:'Each cell begins with C, not zero. Explain why this scalar reference does not establish a cooperative matrix instruction or Tensor Core execution.',
 explain:'Compare each output coordinate and the actual launch. Float32 storage does not establish all intermediate precision or a Tensor Core instruction.',
 native:'Optional GPU notebook uses the scalar reference, not a verified native Tensor Core path.'
};
