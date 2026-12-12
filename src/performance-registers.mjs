const direct=['    i = cuda.grid(1)','    if i < n:','        a = values[4*i]','        b = values[4*i+1]','        c = values[4*i+2]','        d = values[4*i+3]','        out[i] = a + b + c + d'].join('\n');
export default {
 lab:'registers',kernel:'combine',block:8,launches:1,
 summary:'Follow live values and compare two equivalent sums before inspecting the compiler’s intermediate instructions.',
 intro:[
  'A thread keeps its working values in registers, and their number is bounded per thread. This lesson follows a value from its definition to its last use and asks what happens when the budget runs out.',
  'A register holds a value private to a thread. A value is live from definition until its last use. In a + b, both inputs must be available together. A compiler can reuse an expired value’s register. A spill stores a value in thread-private local memory and reloads it later; that memory is not shared memory or on-chip registers. PTX is the compiler’s intermediate instruction representation; its virtual register names are not physical register allocations.',
  'Assume 64 register slots, four threads per teaching group and at most four groups. Four registers per thread need 16 slots per group. A real warp has 32 lanes; the model ignores other limits and allocation granularity. The Two live slots case below allows only two live values, and each named value is read only at its last use. Three live values need another location; a compiler might instead recompute or change the schedule.'
 ],
 heading:'Follow the live values and resource budget',
 prereqs:[['mastery-warp-eligibility','Warp eligibility'],['vector-add','Thread ownership'],['reduction','Partial sums']],
 model:'<p>Predict the group count and the first step exceeding two live slots. Then check the held-out budget.</p><div id="architecture-model"></div>',
 labels:{chain:'Worked · chain',independent:'Compare · independent pairs',subtract:'Guided · subtract right pair','held-out':'Independent · five tuples'},
 question:'Predict every sum from TERMS before Run. Which additions depend on earlier sums?',
 explain:'The chain adds terms in sequence; the tree computes two independent pairs first. Equal output cannot establish equal schedules, physical register use or throughput. Inspect compiled PTX: virtual register names are intermediate names, not physical allocation.',
 challenge:'Add the four terms per tuple for all five outputs. Explain why equal output does not establish how many physical registers were allocated.',
 domain:'Keep the supplied signed integer tuples, signature, host packing and fixed one-block, eight-thread launch.',
 constraints:'Use cuda.grid(1) with i < n. Each tuple occupies four entries: 4*i through 4*i+3. Load a, b, c, d, then add as a chain or two pairs. Subtracting the right pair is the safe negative.',
 patterns:['After the guarded loads of a, b, c, d use out[i] = ((a + b) + c) + d, or left = a + b; right = c + d; out[i] = left + right on separate lines. The direct sum out[i] = a + b + c + d is also admitted.'],
 hint:'Four consecutive terms belong to each thread. Compare the complete array, then explain why PTX virtual registers cannot establish physical allocation.',
 label:i=>i,alternatives:[direct,direct.replace('a + b + c + d','a + b - c - d')],
 native:'Optional: inspect native Launch Statistics register allocation, local-memory traffic and measured timing on a compatible device. No physical measurement has been made.'
};
