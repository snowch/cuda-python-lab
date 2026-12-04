export default {
 lab:'kv-cache',kernel:'decode',summary:'Calculate cache grouping and payload, then run a bounded scalar decode reference.',
 heading:'Predict group, payload and decoded output',
 labels:{worked:'Worked · four query heads',append:'Guided · append token','wrong-head':'Counterexample · wrong KV group','held-out':'Independent · six query heads, width four'},
 modelCase:{worked:'Worked decode',append:'Append token','wrong-head':'Wrong head'},
 question:'Predict the KV group for each head and every decoded component. What must change when another stored token is appended?',
 challenge:'Fill the blank scalar decode kernel for six Q heads, three KV heads, width four, and three stored tokens of capacity four.',
 domain:'Keep packed data, stored length, capacity, dimensions and the float32 scale divisor, signature and eight-thread launch. Only the optional local rename denom to total is accepted. Select the append case to compare a different stored length.',
 constraints:'Keep t < h*d. Assign head = t//d, col = t%d. Derive the contiguous KV group and base, use range(length) (not capacity), preserve stable numerator and denominator, and write one component of each query.',
 patterns:['Use the consistent local name total instead of denom if desired.','Within the guard, head = t//d, col = t%d, group = head//(h//g), base = group*capacity. Set maximum, denom, numer to 0.0. For j in range(length), set score = 0.0, add data[head,z]*data[h+base+j,z] over z in range(d), then score /= scale_divisor.','Set newmax = score; when denom > 0.0 and maximum > score, retain maximum. Start factor = 0.0; if denom > 0.0, factor = math.exp(float32(maximum-newmax)). Set weight = math.exp(float32(score-newmax)). Update denom = denom*factor+weight and numer = numer*factor+weight*data[h+g*capacity+base+j,col]; set maximum = newmax.','After the loop write out[head,col] = numer/denom. The fixed fixtures have at least one stored token. For the safe wrong-head variant, change only group = head//(h//g) to group = head%g.'],
 hint:'First map contiguous groups of query heads, then stay within each group’s stored length rather than allocated capacity.',
 explain:'Compare every output component with independent unpadded CPU recomputation. Logical bytes and ideal reads are model quantities, not measured traffic.',
 native:'Optional native notebook is unverified on physical NVIDIA hardware. Only the supplied small scalar browser cases are qualified; the generic 64-bit integer-to-float conversion remains unsupported.'
};
