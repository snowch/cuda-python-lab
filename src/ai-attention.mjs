export default {
 lab:'attention',kernel:'online',summary:'Calculate stable online softmax and run a guarded scalar attention reference.',
 intro:'The softmax lesson divided by a maximum it knew in advance. Attention computed in tiles does not: each new tile can raise the maximum, and the running numerator must be rescaled to stay stable. This lesson builds that online calculation, then runs a guarded scalar reference.',
 heading:'Predict, then check stable attention',
 labels:{worked:'Worked · maximum rises','wrong-rescale':'Counterexample · missing numerator rescale',extreme:'Guided · extreme and masked','held-out':'Independent · new widths and masked row'},
 modelCase:{worked:'Maximum rises','wrong-rescale':'Missing numerator rescale',extreme:'Extreme and masked'},
 question:'Predict every output component and the valid-row marker. When the maximum rises, what changes in the numerator and denominator?',
 challenge:'Fill the blank kernel for the new three-query input and three value components. Include the valid-row marker and all-masked zero policy.',
 domain:'Keep the supplied packed inputs, dimensions, float32 scale divisor, signature and eight-thread launch. Only the optional local rename denom to total is accepted. Compare fixtures by selecting their cases.',
 constraints:'Keep the guard t < m*(w+1), one output per thread including the marker, and the causal limit j <= pos[row]. Read Q and K only across d and V only when col < w. Rescale the two accumulators; never divide by an empty sum.',
 patterns:['Use the consistent local name total instead of denom if desired.','Within the guarded thread, row = t//(w+1), col = t%(w+1). Set maximum, denom, numer to 0.0. Loop over j in range(n) only if j <= pos[row]. Set score = 0.0, add data[row,z]*data[m+j,z] for z in range(d), then score /= scale_divisor.','Set newmax = score; when denom > 0.0 and maximum > score, retain maximum. Start factor = 0.0; if denom > 0.0, factor = math.exp(float32(maximum-newmax)). Set weight = math.exp(float32(score-newmax)). Update denom = denom*factor+weight; if col < w, numer = numer*factor+weight*data[m+n+j,col]; set maximum = newmax.','After the loop, if denom > 0.0, write numer/denom for col < w and 1.0 for the marker. Otherwise write 0.0. For the safe negative change only numer*factor to numer*1.0.'],
 hint:'A larger maximum reduces the contribution of earlier keys. Rescale their numerator and denominator together. If no keys were valid, write the zero row and zero marker.',
 explain:'Compare every component and valid-row marker against the independent CPU reference with the stated tolerance. A scalar functional simulator result is not evidence of tiling, fusion or native speed.',
 native:'Optional native notebook is unverified on physical NVIDIA hardware. Only the supplied small scalar browser cases are qualified; the generic 64-bit integer-to-float conversion remains unsupported.'
};
