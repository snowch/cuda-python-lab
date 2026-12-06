import {transposePrediction} from "./coalescing-model.mjs";

// The number links a phase to an authored instruction. Storage and selection use the named IDs.
const printBeforeReturn = expression => ['    return result', '    print(' + expression + ')\n    return result'];
export const edits = {
  write73: ['out[0] = 42', 'out[0] = 73'],
  originalHost: printBeforeReturn('out_host.tolist()'),
  tinyFour: ['kernel[2, 2]', 'kernel[1, 4]'],
  tinyTwo: ['kernel[1, 4]', 'kernel[1, 2]'],
  launch8: ['kernel[2, 8]', 'kernel[2, 4]'],
  bytes: printBeforeReturn('x_host.nbytes, y_host.nbytes, result.nbytes'),
  column: printBeforeReturn('result[:8, 0]'),
  counts: printBeforeReturn('np.count_nonzero(result[:32] < 0), np.count_nonzero(result[32:] < 0)'),
  plain: ['cuda.atomic.add(counts, tokens[i], 1)', 'counts[tokens[i]] += 1'],
  coordinate: printBeforeReturn('result[0, 2]'),
  unpad: ['PADDING = 1', 'PADDING = 0'],
  sumRows: printBeforeReturn('result.sum(axis=1)'),
  unshift: ['math.exp(values[row, col] - row_max)', 'math.exp(values[row, col])'],
  finite: printBeforeReturn('np.isfinite(result).all()'),
  direct: ['values[indices[i]]', 'values[i]'],
  halo: ['tile[0] = values[i - 1] if i > 0 else 0.0', 'tile[0] = 0.0'],
  regroup: ['a[i] + b[i]', 'a[i] + c[i]', 'first + c[i]', 'first + b[i]'],
  sentinel: ['else -1', 'else -9'],
  masteryFloor: ["blocks = ((cols + 1) // 2, (rows + 1) // 2)", "blocks = (cols // 2, (rows + 1) // 2)"],
  masteryShort: ["blocks = (n + 1) // 2", "blocks = 1"],
  masteryPoison: ["out = cuda.to_device(np.zeros(n, dtype=np.int32))", "out = cuda.to_device(np.full(n, -9999, dtype=np.int32))"],
  masterySlice: ["z < depth:", "z < depth - 1:"],
  masterySkip: ["if i < n:", "if i < n and i != 1:"],
  masteryCombine: ["for j in range(count):", "for j in range(1):"],
  masteryFixup: ["if i < n:\n        offset = 0", "if i < n and block == 0:\n        offset = 0"],
  masteryOmit: ["OMIT_LAST_BLOCK = False", "OMIT_LAST_BLOCK = True"],
  masteryOverlap: ["stride = cuda.gridDim.x * cuda.blockDim.x", "stride = cuda.blockDim.x"],
  architectureWarpMinus: ['out[i] = y + values[3*n+i]', 'out[i] = y - values[3*n+i]'],
  architectureCacheMinus: ['out[i] = a + b', 'out[i] = a - b'],
  architectureMixedMinus: ['out[i] = a[i] + b[i]', 'out[i] = a[i] - b[i]'],
  perfRegisterMinus:['out[i] = left + right','out[i] = left - right'],
  perfPredicate:['VALUES = [3,0,7,2]','VALUES = [3,1,7,2]'],
  perfPrimitiveMinus:['total = total + values[i]','total = total - values[i]'],
  perfFactor:['out[i] = 2 * values[i] + 1','out[i] = 3 * values[i] + 1'],
  inferenceScaleOmit:['out[i] = q[i] * scale','out[i] = q[i]'],
  inferenceWeightOmit:['total += values[j] * weights[j]','total += values[j]'],
  advancedSumOmit:['out[1] = r + values[4]','out[1] = r'],
  advancedReuseAdd:['out[i] = 2 * values[i]','out[i] = values[i] + 1'],
  aiMmaC:['C = [[5,1],[2,-3]]','C = [[8,1],[2,-3]]'],
  aiMmaZero:['acc = out[row, col]','acc = 0.0'],
  aiGemmOmit:['        if col+1 < n:\n            out[row,col+1] = right\n',''],
  aiAttentionNumer:['numer = numer*factor+','numer = numer*1.0+'],
  aiKVGroup:['group = head//(h//g)','group = head%g'],
  aiRoutingLast:['ASSIGNMENTS = [2,0,2,0,2]','ASSIGNMENTS = [2,0,2,0,1]'],
  aiRoutingOrder:['slot = starts[expert]+rank','slot = i'],
  perfZero:['x = 2.0 * x + 1.0','x = 2.0 * x + 0.0'],
  bypass: ['if use_temp:', 'if False:'],
};

export function variant(starter, editIds = []) {
  let program = starter;
  for (const id of editIds) {
    const pairs = edits[id];
    for (let i = 0; i < pairs.length; i += 2) {
      if (!program.includes(pairs[i])) throw Error('Missing source for guided edit ' + id);
      program = program.replaceAll(pairs[i], pairs[i + 1]);
    }
  }
  return program;
}

// Each phase can reuse an earlier authored edit. Preparation supplies its starting point;
// the learner performs the change under "instruction". A blank instruction uses the original text.
function phase(step, id, fixture, title, evidence, options = {}) {
  return {step, id, fixture, title, evidence, before:[], after:[], kind:'run', ...options};
}
const read = {kind:'reason'};
export const guides = {
 'mastery-quantisation':[
 phase(1,'worked','worked','Reconstruct supplied integer codes','Compare all reconstructed values.',{instruction:'Predict the reconstructed values and Run.'}),
 phase(2,'negative','safe-negative','Omit scale','Compare the unscaled output with the correct reconstruction.',{instruction:'Change only out[i] = q[i] * scale to out[i] = q[i]. Predict and Run.',after:['inferenceScaleOmit'],anchor:'out[i] ='}),
 phase(3,'held','held-out','Independent reconstruction','Compare all four values.',{instruction:'Fill the blank guarded reconstruction kernel.'})],
 'mastery-moe-execution':[
 phase(1,'worked','worked','Combine accepted rows','Compare weighted totals in original token order.',{instruction:'Predict every weighted total and Run.'}),
 phase(2,'negative','safe-negative','Omit weights','Compare weighted and unweighted totals.',{instruction:'Change only total += values[j] * weights[j] to total += values[j]. Predict and Run.',after:['inferenceWeightOmit'],anchor:'total +='}),
 phase(3,'held','held-out','Independent weighted combine','Compare four totals including empty token.',{instruction:'Fill the blank guarded scalar combine kernel.'})],
 'mastery-instruction-dependencies':[
 phase(1,'worked','worked','Compare equal-work sums','Compare both output values.',{instruction:'Predict both sums, then Run.'}),
 phase(2,'negative','safe-negative','Omit one operand','Compare both output values.',{instruction:'Change out[1] = r + values[4] to out[1] = r. Predict and Run.',after:['advancedSumOmit'],anchor:'out[1] ='}),
 phase(3,'held','held-out','Independent sums','Compare both output values.',{instruction:'Fill both guarded sum forms in the blank kernel.'})],
 'mastery-buffer-lifetimes':[
 phase(1,'worked','worked','Reuse the output after a copy','Compare both snapshots.',{instruction:'Predict both snapshots, then Run.'}),
 phase(2,'negative','safe-negative','Change the transform','Compare every snapshot value.',{instruction:'Change out[i] = 2 * values[i] to out[i] = values[i] + 1. Predict and Run.',after:['advancedReuseAdd'],anchor:'out[i] ='}),
 phase(3,'held','held-out','Independent transform','Compare both snapshots.',{instruction:'Fill the blank guarded doubling kernel.'})],
  'mastery-mma':[
    phase(1,'worked','worked','Accumulate from C','Compare every D cell.',{instruction:'Predict every D cell from C and the K products, then Run.'}),
    phase(2,'change','worked','Change one C cell','Only D[0,0] changes.',{instruction:'Change C[0][0] from 5 to 8. Predict and Run.',after:['aiMmaC'],anchor:'C ='}),
    phase(2,'guided','guided','Compare changed C','Compare with the worked input.',{instruction:'Predict D using the changed C, then Run.'}),
    phase(2,'negative','wrong-c','Ignore C','The output differs from D=A×B+C.',{instruction:'Change acc = out[row, col] to acc = 0.0. Predict and Run.',after:['aiMmaZero'],anchor:'acc ='}),
    phase(3,'held','held-out','Implement independent accumulation','Compare every rectangular output.',{instruction:'Fill the blank kernel; predict each cell before Run.'})
  ],
  'mastery-gemm':[
    phase(1,'naive','naive','One cell per thread','Check each value.',{instruction:'Predict all six output values; Run.'}),
    phase(2,'paired','paired','Reuse A across adjacent columns','Compare the same work and full output.',{instruction:'Predict the paired result including the last odd column; Run.'}),
    phase(2,'negative','wrong-store','Omit the second store','Observe which sentinels remain.',{instruction:'Remove only the final guarded right output store; Run and examine the sentinel.',after:['aiGemmOmit'],anchor:'out[row,col+1] = right'}),
    phase(3,'held','held-out','Implement independent pair mapping','Compare all 15 values.',{instruction:'Fill the blank guarded paired kernel.'})
  ],
  'mastery-attention':[
    phase(1,'worked','worked','Rescale both accumulators','Compare all output components and valid-row markers.',{instruction:'Predict the output and markers, then Run.'}),
    phase(2,'negative','wrong-rescale','Omit numerator rescale','Compare the safe wrong result against the correct CPU reference.',{instruction:'Change only numer*factor to numer*1.0. Predict and Run.',after:['aiAttentionNumer'],anchor:'numer = numer*'}),
    phase(2,'extreme','extreme','Compare extreme and masked rows','Check shifted output and all-masked zero row.',{instruction:'Predict both rows and markers, then Run.'}),
    phase(3,'held','held-out','Independent scalar attention','Compare all twelve components, including the markers.',{instruction:'Fill the blank guarded kernel for the new Q/K/V widths.'})
  ],
  'mastery-kv-cache':[
    phase(1,'worked','worked','Map each query head','Compare all four decoded values.',{instruction:'Predict the KV group and each decoded component, then Run.'}),
    phase(2,'append','append','Decode with another stored token','Compare the additional K/V pair in each head.',{instruction:'Predict the appended-case results and Run.'}),
    phase(2,'negative','wrong-head','Select the wrong group','Compare the deliberately wrong decoded values against independent recomputation.',{instruction:'Change group = head//(h//g) to group = head%g. Predict and Run.',after:['aiKVGroup'],anchor:'group ='}),
    phase(3,'held','held-out','Independent larger decode','Compare all 24 decoded components.',{instruction:'Fill the blank guarded scalar decode kernel.'})
  ],
  'mastery-routing':[
    phase(1,'worked','worked','Count, prefix, scatter','Compare permutation, counts and starts.',{instruction:'Predict all three arrays; Run.'}),
    phase(2,'change','worked','Change the last token','Compare each expert count, start and output slot.',{instruction:'Change final ASSIGNMENTS entry from 2 to 1. Predict and Run.',after:['aiRoutingLast'],anchor:'ASSIGNMENTS ='}),
    phase(2,'guided','guided','Compare changed assignment','Check all three arrays.',{instruction:'Predict the changed inputs and Run.'}),
    phase(2,'negative','wrong-order','Write original order','Compare stable permutation with identity order.',{instruction:'Change slot = starts[expert]+rank to slot = i. Predict and Run.',after:['aiRoutingOrder'],anchor:'slot ='}),
    phase(3,'held','held-out','Implement independent stable scatter','Compare all three arrays and the three launches.',{instruction:'Fill the blank scatter body; preserve count and prefix.'})
  ],
  'mastery-registers':[
    phase(1,'chain','chain','Predict chain sums','Compare all three values.',{instruction:'Predict all tuple sums, then Run.'}),
    phase(1,'pairs','independent','Compare independent pair sums','Same values do not establish instruction scheduling.',{instruction:'Predict the same sums; compare compiled PTX after Run.'}),
    phase(2,'minus','subtract','Subtract the right pair','Check each differing value.',{instruction:'Change left + right to left - right. Predict and Run.',after:['perfRegisterMinus'],anchor:'out[i] = left + right'}),
    phase(3,'held','held-out','Write the guarded sum','Check all five distinct tuples.',{instruction:'Fill the blank kernel and predict all five sums.'})
  ],
  'mastery-primitives':[
    phase(1,'all','all','Predict sum and count','This reference is not a ballot.',{instruction:'With mask 15, predict sum and positive count, then Run.'}),
    phase(1,'partial','partial','Compare three participating lanes','Mask 7 excludes lane 3.',{instruction:'Predict sum and count under mask 7, then Run.'}),
    phase(2,'predicate','predicate','Change one predicate','Compare with model ballot separately.',{instruction:'Change VALUES from [3,0,7,2] to [3,1,7,2]. Predict sum and count, then Run.',after:['perfPredicate'],anchor:'VALUES ='}),
    phase(2,'minus','subtract','Subtract selected values','Inspect the wrong sum, then restore addition.',{instruction:'Change total + values[i] to total - values[i]. Predict and Run.',after:['perfPrimitiveMinus'],anchor:'total = total +'}),
    phase(3,'held','held-out','Write a bounded masked aggregate','Check the sum and count on the unseen mask.',{instruction:'Fill the blank single-thread aggregate. Predict both outputs.'})
  ],
  'mastery-streams':[
    phase(1,'ab','a-then-b','Transform A then B','Compare concatenated results.',{instruction:'Predict all six values, then Run.'}),
    phase(1,'ba','b-then-a','Compare B then A','Same result, not evidence of overlapping work.',{instruction:'Predict A then B concatenation after reversed launch order.'}),
    phase(2,'factor','wrong-factor','Change the transform factor','Compare the differing values.',{instruction:'Change 2 * values[i] to 3 * values[i]. Predict and Run.',after:['perfFactor'],anchor:'out[i] = 2 *'}),
    phase(3,'held','held-out','Write the transform for two arrays','Check all eight values.',{instruction:'Fill the blank guarded transform for both arrays.'})
  ],
  'mastery-roofline':[
    phase(1,'four','four','Predict four updates','Compare the entire array and algorithmic work.',{instruction:'Predict all four outputs using the recurrence, then Run.'}),
    phase(1,'eight','eight','Compare eight updates','Do not infer throughput from browser elapsed time.',{instruction:'Predict the four outputs after eight updates.'}),
    phase(2,'zero','wrong-add','Remove the added constant','Compare the differing recurrence.',{instruction:'Change + 1.0 to + 0.0 in the recurrence. Predict and Run.',after:['perfZero'],anchor:'x = 2.0 * x + 1.0'}),
    phase(3,'held','held-out','Write the guarded recurrence','Compare all five outputs and inspect PTX.',{instruction:'Fill the blank recurrence for five updates. Predict the full array.'})
  ],
  'mastery-warp-eligibility':[
    phase(1,'chain','chain','Predict the chain sum','Compare every integer output, not timing.',{instruction:'Predict all three sums in Chain, then run.'}),
    phase(1,'tree','tree','Compare the tree sum','Check the same full output; inspect PTX before instruction claims.',{instruction:'Predict the same sums in Tree. Run and compare.'}),
    phase(2,'subtract','subtract','Change the final addition','Compare the last term’s contribution in every output.',{instruction:'Change the final + in the chain to - before Run; predict the result.',after:['architectureWarpMinus'],anchor:'out[i] = y +'}),
    phase(3,'held','held-out','Write a guarded four-term sum','Check the five outputs, including the partial block.',{instruction:'Fill the blank kernel for the supplied packed groups. Predict the full output before Run.'}),
  ],
  'mastery-cache-reuse':[
    phase(1,'reuse','reuse','Predict repeated-index sums','Compare all outputs, not measured cache rates.',{instruction:'Predict the sums and count distinct indices in LEFT/RIGHT, then run.'}),
    phase(1,'distinct','distinct','Compare distinct indices','Compare every value and the index set.',{instruction:'Predict the new sums and distinct indices, then run.'}),
    phase(2,'subtract','subtract','Subtract the second read','Check the first differing output.',{instruction:'Change a + b to a - b in pair_sum, predict, then run.',after:['architectureCacheMinus'],anchor:'out[i] = a + b'}),
    phase(3,'held','held-out','Write a two-load guarded sum','Check all five indexed pairs.',{instruction:'Fill the blank kernel. Predict each result, including repeated and nonconsecutive indices.'}),
  ],
  'mastery-mixed-precision':[
    phase(1,'original','original','Predict original FP32 sums','Compare exact binary fixture values.',{instruction:'Predict the three FP32 sums without host rounding, then run.'}),
    phase(1,'rounded','cpu-rounded','Compare CPU-rounded inputs','The device arrays and addition remain FP32.',{instruction:'Predict the sums after CPU binary16 quantization and widening, then run.'}),
    phase(2,'subtract','subtract','Subtract the rounded pair','Check full values, shape and FP32 dtype.',{instruction:'Change + to - in add, predict every result, then run.',after:['architectureMixedMinus'],anchor:'out[i] = a[i] + b[i]'}),
    phase(3,'held','held-out','Write guarded FP32 addition','Check all five rounded pairs, not FP16 device arithmetic.',{instruction:'Fill the blank kernel; predict the five sums after CPU rounding.'}),
  ],
  'mastery-rectangular':[
    phase(1,'worked','worked','Predict the rectangular output','Check row 2, column 4 and every value.',{instruction:'Predict the output at row 2, column 4, then run and compare the full matrix.'}),
    phase(2,'floor','floor-grid','Expose a missing column','Inspect the final column after the safe under-launch.',{instruction:'Change blocks = ((cols + 1) // 2, (rows + 1) // 2) to blocks = (cols // 2, (rows + 1) // 2). Predict the missing column.',after:['masteryFloor'],anchor:'blocks ='}),
    phase(3,'tall','held-out-tall','Write your own rectangular kernel','Run your submission and compare the full array.',{instruction:'The kernel is blank. Write a guarded operation for the tall matrix; preserve the supplied host.'}),
    phase(3,'thin','held-out-thin','Test a thin rectangle','Compare every output and explain the extra threads.',{instruction:'The kernel is blank for this one-row case. Write your own guarded operation and run it.'}),
  ],
  'mastery-adversarial':[
    phase(1,'worked','worked','Predict values and visits','Compare both printed arrays.',{instruction:'Predict the doubled values and the separate atomic visit counts. Run and compare each array.'}),
    phase(2,'masked','masked-missing-writes','Expose masked missing writes','Check launch coverage as well as values.',{instruction:'Change blocks = (n + 1) // 2 to blocks = 1. Predict whether zeros hide missing output writes.',after:['masteryShort'],anchor:'blocks ='}),
    phase(2,'sentinel','sentinel-reveals','Reveal the missing owners','Observe the untouched sentinel values.',{instruction:'Change blocks = (n + 1) // 2 to blocks = 1 and initialize out with np.full(n, -9999, dtype=np.int32). Predict which entries retain the sentinel.',after:['masteryShort','masteryPoison'],anchor:'out ='}),
    phase(2,'overlap','duplicate-visits','Count repeated visits','The counter alone repeats atomic increments.',{instruction:'In count_visits, change stride = cuda.gridDim.x * cuda.blockDim.x to stride = cuda.blockDim.x. Predict the counts.',after:['masteryOverlap'],anchor:'stride ='}),
    phase(3,'independent','held-out','Write both kernels','Compare values and the separate diagnostic.',{instruction:'Both kernels are blank. Write your guarded doubling and atomic counting code for seven inputs; keep the supplied host.'}),
  ],
  'mastery-volume':[
    phase(1,'worked','worked','Predict the flat volume','Compare logical shape and flat output.',{instruction:'For coordinate (z=1, y=1, x=2), predict its flat offset and value, then run.'}),
    phase(2,'slice','skip-last-slice','Omit the final slice','Find its first sentinel in the flat buffer.',{instruction:'Change z < depth to z < depth - 1. Predict the first untouched offset and run.',after:['masterySlice'],anchor:'z < depth'}),
    phase(3,'noncubic','held-out-noncubic','Write an independent volume kernel','Check each value and both shapes.',{instruction:'Fill the blank kernel for the noncubic volume. Select covering grid/block triples; keep the supplied shape and input.'}),
    phase(3,'single','held-out-single-depth','Test a volume of depth one','Explain why extra z threads cannot write.',{instruction:'Write your own guarded flat mapping for the single-depth volume. Predict and run.'}),
  ],
  'mastery-scatter':[
    phase(1,'worked','worked','Predict each bin','Compare bin values and total.',{instruction:'Use the destination array to find the contributors to bin 1. Predict every sum, including unused bins; run.'}),
    phase(2,'skip','skip-one-contribution','Omit a signed input','Check the first incorrect bin and total.',{instruction:'Change if i < n: to if i < n and i != 1:. Predict the affected bin and total.',after:['masterySkip'],anchor:'if i < n'}),
    phase(3,'mixed','held-out-mixed','Sum mixed signed inputs','Compare each bin, not just the total.',{instruction:'Fill the blank kernel using guarded atomic additions. Predict and run the mixed-sign case.'}),
    phase(3,'distinct','held-out-distinct','Check distinct destinations','Explain why unused bins remain zero.',{instruction:'Write the guarded atomic addition for the distinct destination case. Predict and run.'}),
  ],
  'mastery-block-choice':[
    phase(1,'worked','worked-32','Cover 70 inputs with width 32','Compare the expected grid and actual launch.',{instruction:'Predict grid size, extra lanes and the full output. Run width 32.'}),
    phase(2,'compare','compare-64','Compare width 64','Check the different launch and same values.',{instruction:'Run the supplied 64-thread case. Predict what changes compared with width 32.'}),
    phase(2,'omit','omit-final-block','Omit a covering block','Find the first unwritten sentinel.',{instruction:'Set OMIT_LAST_BLOCK = True and predict the first missing index. Run; then restore False.',after:['masteryOmit'],anchor:'OMIT_LAST_BLOCK ='}),
    phase(3,'held','held-out-129','Choose a width and write the map','Check the exact independent output and launch.',{instruction:'Choose WIDTH 32 or 64 for N=129, predict the covering grid and fill the blank map kernel.'}),
  ],
  'mastery-hierarchical-reduction':[
    phase(1,'worked','worked','Predict both partials and the total','Check partials and out in Console.',{instruction:'Predict both block partials and their total, then run the worked program.'}),
    phase(2,'partial','first-partial-only','Combine only the first partial','The partials are unchanged; the total is incomplete.',{instruction:'In combine, change range(count) to range(1). Predict the final value, then run.',after:['masteryCombine'],anchor:'for j in range(count)'}),
    phase(3,'three','held-out-three-blocks','Write two kernels for three blocks','Check all three partials and the final value.',{instruction:'Fill block_sum and combine for nine values. Predict the partial block and sum before Run.'}),
    phase(3,'one','held-out-one','Write two kernels for one value','Explain why padding still permits every barrier.',{instruction:'Fill both kernels for the one-value input. Predict the three padding slots and final value.'}),
  ],
  'mastery-stable-compaction':[
    phase(1,'worked','worked','Predict local and global ranks','Check local, totals, prefix and out.',{instruction:'Predict the local ranks, preceding total and kept positions for the second block; run.'}),
    phase(2,'fixup','skip-later-blocks','Omit later-block fixup','Find the poisoned ranks and missing kept values.',{instruction:'In fixup only, change if i < n: to if i < n and block == 0:. Predict and run.',after:['masteryFixup'],anchor:'offset = 0'}),
    phase(3,'empty','held-out-empty-middle-block','Write stable compaction for an empty middle block','Check that later ranks include preceding totals.',{instruction:'Fill all three kernels. Predict the zero middle total, later prefix and retained input order.'}),
    phase(3,'discard','held-out-all-discarded','Write stable compaction when nothing is kept','Check all ranks and the untouched capacity buffer.',{instruction:'Fill all three kernels for all-zero flags. Predict the local ranks, totals, prefix and capacity buffer.'}),
  ],
  'first-value': [
    phase(1,'copy','one','Find the device copy','Read the argument to cuda.to_device in main().',{...read,anchor:'cuda.to_device(out_host)'}),
    phase(2,'run','one','Run the starter','Read the value printed by main() in the Console.'),
    phase(3,'write','one','Change the device value','Compare the two Console runs.',{after:['write73'],instruction:'Change out[0] = 42 to out[0] = 73. Run and read the copied result.'}),
    phase(4,'host','one','Inspect the original host array','Compare the copied result with the original host array in the same run.',{before:['write73'],after:['originalHost'],anchor:'return result',instruction:'Keep the kernel that writes 73. Add print(out_host.tolist()) immediately before return result in main(). Predict both printed values, run again, and explain why the arrays contain different values.'}),
  ],
  'vector-add': [
    phase(1,'tiny-run','three','Run three additions','Read the three printed sums.',{instruction:'Run Three elements · 2 blocks of 2. Compare the three printed sums with your prediction.'}),
    phase(2,'tiny-regroup','three','Change the grouping','Compare the printed array, not physical placement.',{after:['tinyFour'],anchor:'kernel[2, 2]',instruction:'Change kernel[2, 2] to kernel[1, 4] in main(). Predict and run again.'}),
    phase(3,'tiny-missing','three','Launch too few threads','Check which output retains its initial value.',{before:['tinyFour'],after:['tinyTwo'],anchor:'kernel[1, 4]',instruction:'Change kernel[1, 4] to kernel[1, 2]. Predict and run. Which position has no launched owner?'}),
  ],
  'grid-stride': [
    phase(1,'small-loop','nine-4','Follow four threads across nine elements','Check the values printed at indices 1 and 5.',{instruction:'With two blocks of two threads and nine elements, predict global thread 1’s indices and doubled values. Run and compare out[1] and out[5]. Then change kernel[2, 2] to kernel[2, 1] in main(), predict the new stride and rerun. Does the printed array change?'}),
    phase(2,'visits','stride-16','Trace the sixteen-thread launch','Compare the listed indices with the printed array.'),
    phase(3,'eight','stride-16','Halve the block width','The starter launches 16 threads in total. Your edit launches 8. Compare the full array and the spacing between visits.',{after:['launch8'],anchor:'kernel[2, 8]'}),
    phase(4,'overlap','stride-16','Reason about an incorrect stride','On paper, list the visits of global threads 3 and 7 using a stride of four.',{...read,before:['launch8'],instruction:'Keep the eight-thread launch. For Thread 3 in each block, list the indices below 35 it would visit if the stride were four. What is their first shared index?'}),
  ],
  transfers: [
    phase(1,'bytes','affine-33','Measure the three array sizes','Run before and after inserting the print. Sum the three printed byte counts.',{after:['bytes'],anchor:'return result'}),
    phase(2,'traffic','affine-33','Count accesses in the kernel','Use the assignment to count reads and writes per active thread.',{...read,before:['bytes']}),
    phase(3,'short','affine-8','Repeat the byte count','Read the three byte counts and count the active threads.',{after:['bytes'],anchor:'return result',instruction:'Run the 8-element starter. In main(), insert print(x_host.nbytes, y_host.nbytes, result.nbytes) immediately before return result and rerun. Compare the total with the 33-element case. Explain the i < n guard for both launches.'}),
  ],
  coalescing: [
    phase(1,'column','wide','Read a transposed column','Compare the printed slice with the first eight input values.',{after:['column'],anchor:'return result'}),
    phase(2,'sectors','wide','Calculate sector numbers','Assume aligned arrays and 32-byte sectors. Use float32 word offsets.',{...read,before:['column']}),
    phase(3,'edge','narrow','Count sectors at the edge','Use word offsets 60–64 and eight words per sector.'),
  ],
  divergence: [
    phase(1,'negative','alternating','Trace the first negative value','Compare the first two outputs to −1 and 2.'),
    phase(2,'count','alternating','Count the two branch paths','Run after inserting the print. Read the negative count for each block.',{after:['counts'],anchor:'return result'}),
    phase(3,'group','grouped','Compare grouped signs','Compare the counts with the alternating case.',{after:['counts'],anchor:'return result',instruction:'Run Grouped signs. In main(), insert print(np.count_nonzero(result[:32] < 0), np.count_nonzero(result[32:] < 0)) before return result and rerun. In which case does a warp take both paths?'}),
  ],
  reduction: [
    phase(1,'partials','full-16','Check two block sums','Compare the hand sum with out[0].'),
    phase(2,'pair','full-16','Locate the first pair','Trace Thread 1 and the producer of scratch[5].',read),
    phase(3,'tail','tail-19','Sum the partial block','Compare out[2] with the last three inputs.'),
  ],
  histogram: [
    phase(1,'balanced','balanced','Count the balanced bins','Record counts[2] and the sum of all bins.',{instruction:'Run Balanced destinations and record its four counters. Continue with the hot-bin case in the next task.'}),
    phase(1,'hot','hot','Count one hot bin','Compare counts[2] and the total with Balanced destinations.',{instruction:'Run All tokens route to 2 with the atomic starter. Compare with the four balanced counters.'}),
    phase(2,'race','hot','Remove atomicity','Record several runs. An observed count is one simulator outcome of a race.',{after:['plain']}),
    phase(3,'restore','hot','Restore the atomic update','Check counts[2] after restoring the original line.',{before:['plain'],anchor:'counts[tokens[i]] += 1',instruction:'Replace counts[tokens[i]] += 1 with cuda.atomic.add(counts, tokens[i], 1) and rerun. Explain how two threads can lose an increment with the plain assignment.',returnsStarter:true}),
  ],
  scan: [
    phase(1,'destination','flags','Find the final destination','Subtract one from the final inclusive total.'),
    phase(2,'lane','flags','Trace Lane 6','List the source lane at each doubling distance.',read),
    phase(3,'weights','weights','Scan weighted counts','Compare the final output with the sum of all input weights.'),
  ],
  'tiled-transpose': [
    phase(1,'coordinate','square','Trace one transposed value','Compare the printed value with values_host.',{after:['coordinate'],anchor:'return result'}),
    phase(2,'padding','square','Remove tile padding','Calculate both word offsets and banks. Matching output cannot identify the padding.',{before:['coordinate'],after:['unpad']}),
    phase(3,'edges','edges','Check the padded edge tile','Use the padded starter. Locate out[12, 10] in the transposed output.'),
  ],
  matmul: [
    phase(1,'passes','rectangular','List the inner passes','Read the range in the kernel and check the product in the Console.'),
    phase(2,'zero','rectangular','Trace zero-filled tile entries','Trace the second pass against the inner dimension of six.',read),
    phase(3,'reuse','square','Identify shared tile reuse','Compare the number of passes with the rectangular case.'),
  ],
  softmax: [
    phase(1,'sums','extreme','Check row normalization','Compare columns 0 and 2 and read both printed sums.',{after:['sumRows'],anchor:'return result'}),
    phase(2,'overflow','extreme','Remove the maximum shift','Check the finiteness flag. Nonfinite probabilities are evidence for this edit.',{before:['sumRows'],after:['unshift','finite']}),
    phase(3,'lane','wide-37','Trace the stable 37-column row','Read the finite row output and derive Lane 0’s columns from the final loop.'),
  ],
  gather: [
    phase(1,'adjacent','consecutive','Match a consecutive index','Compare indices_host[1] with out[1].',{instruction:'Run Consecutive positions. Read the second entry of indices_host in main() and find the value fetched at out[1].'}),
    phase(1,'spaced','spaced','Match a spaced index','Compare the second fetched value with the consecutive case.',{instruction:'Run Spaced positions. Match indices_host[1] to out[1] and compare with Consecutive positions.'}),
    phase(2,'adjacent-sectors','consecutive','Count consecutive sectors','Use aligned 32-byte sectors and four-byte values.',read),
    phase(2,'spaced-sectors','spaced','Count spaced sectors','Compare the two sets of sector numbers.',read),
    phase(3,'direct','spaced','Remove index indirection','Compare the fetched values and calculate sectors for indices 0–7.',{after:['direct']}),
  ],
  stencil: [
    phase(1,'reads','direct','Count direct neighbor reads','Count valid input reads at endpoints and interior positions.',{instruction:'Run 16 values · direct reads. Record out[8]. Count array reads at the two endpoints and the fourteen interior positions.'}),
    phase(1,'compare','shared','Compare the shared tile','Compare all 16 outputs with the direct case.',{instruction:'Run 16 values · shared tile with the starter. Compare its output array with the direct-read run.'}),
    phase(2,'loads','shared','Trace the halo loads','Use the starter kernel to identify the input for the left neighbor of out[8].',read),
    phase(3,'omit','shared','Omit the left halo','Compare out[8] with the original shared-tile result.',{after:['halo'],instruction:'In the 16-value shared case replace tile[0] = values[i - 1] if i > 0 else 0.0 with tile[0] = 0.0. Run again and compare out[8].'}),
    phase(3,'tail','tail','Check the partial tile','Check out[8] and the last valid output.',{instruction:'Use the 13-value starter with its original left-halo load. Run and inspect the partial block, including out[8] and the last output.'}),
  ],
  precision: [
    phase(1,'round','near','Observe float32 rounding','Compare both outputs with the exact sum of one.'),
    phase(2,'regroup','near','Change the grouping','Identify which thread’s output changes.',{after:['regroup']}),
    phase(3,'small','small','Check the original grouping','Check the first addition in the source as well as both outputs.',{instruction:'Choose Smaller integers, restore the starter and predict both outputs before Run.'}),
  ],
  'sync-debug': [
    phase(1,'full','full','Read from a full block','Record out[6] and identify its producer.',{instruction:'Run 8 outputs · two full blocks. Follow the shared read that supplies out[6].'}),
    phase(1,'partial','partial','Read from a partial block','Compare out[6] and its producer with the full block.',{instruction:'Run 7 outputs · partial block. Compare out[6] with the full-block run and identify the supplying thread.'}),
    phase(2,'sentinel','partial','Change the fallback value','Locate every changed output.',{after:['sentinel']}),
    phase(3,'barrier','partial','Reason about an early return','Identify the missing producer when lane 3 exits. Contrast a still-live lane bypassing the common barrier with all slots written. Do not run the hypothetical variants.',{...read,before:['sentinel'],anchor:'cuda.syncthreads()'}),
  ],
  fusion: [
    phase(1,'store','temporary','Count temporary-array accesses','Count the logical array operations per active thread.'),
    phase(2,'keep','local','Keep the intermediate local','Compare outputs and multiply the eliminated operations by eight.'),
    phase(3,'bypass','temporary','Bypass the temporary branch','Compare the output with the eight-value keep-local run.',{after:['bypass']}),
    phase(3,'tail','tail','Check the edge threads','Compare the 13 values and count only active threads.',{instruction:'Choose 13 values · keep local, restore the starter, predict the last output and count only the 13 active threads.'}),
  ],
};

const questions = {
  'vector-add': {'three':'For the three-element starter, what will out print? Which launched thread has no valid element?'},
  'grid-stride': {'nine-4':'With four threads and nine elements, which indices does global thread 1 visit? What values does it write?', 'stride-8':'With eight threads and 35 elements, which indices does global thread 3 visit?', 'short-7':'With seven elements and sixteen launched threads, how many threads enter the loop?'},
  transfers:{'affine-33':'With 33 float32 values per array, how many logical bytes do the two input copies and one output copy request?', 'affine-8':'For eight float32 elements in each of x, y and out, how many bytes cross between host and device in total?'},
  coalescing:{narrow:transposePrediction(5,13)},
  scan:{weights:'What final running total will the program print at out[12]? Check it by adding the thirteen input weights.'},
  'tiled-transpose':{edges:'Which input value appears at out[12, 10] when the 11 × 13 input is transposed?'},
  matmul:{square:'What value will the 4 × 4 starter print at out[0, 0]?'},
  softmax:{'wide-37':'For the 37 columns case, will both printed probability rows be finite? What should each row sum to?'},
  gather:{consecutive:'In Consecutive positions, what number will the program print at out[1]? Use the second entry in indices_host to look up the value.'},
  stencil:{direct:'In 16 values · direct reads, what sum will the program print at out[8]? Add the values at positions 7, 8 and 9.',tail:'In 13 values · partial tile, what sums will the program print at out[8] and out[12]? Use zero for the neighbor outside the array.'},
  precision:{small:'In Smaller integers, what values will the original grouping print at out[0] and out[1]?'},
  'sync-debug':{full:'In Block 1, which lane writes slot[3]? Which thread reads it into out[6]? What does lane 3 read after wraparound?'},
  fusion:{local:'In 8 values · keep local, predict the output. How many temporary-array accesses do eight active threads perform?',tail:'In 13 values · keep local, predict the last output and the temporary reads and writes avoided by thirteen active threads.'},
};
export const caseQuestion = (slug,lesson,fixture) => questions[slug]?.[fixture.id] ?? lesson.predict;

export function histogramProgramQuestion(source,starter){
  if(source===variant(starter,['plain']))return 'Which bins may lose updates with plain increments? Record the actual four counts and total after Run; no single result is guaranteed. What should the atomic version print?';
  if(source===starter)return 'Predict the four atomic counts and their total from the current tokens.';
  return 'What do you expect your edited program to print?';
}

export function tiledVariant(source,starter){
  for(const print of [false,true])for(const pad of [1,0]){
    const edits=[...(print?['coordinate']:[]),...(pad===0?['unpad']:[])];
    if(source===variant(starter,edits))return {print,pad};
  }
  return null;
}

export function tiledProgramQuestion(source,starter,lesson,fixture){
  const kind=tiledVariant(source,starter);
  if(!kind)return 'What value or matrix will your edited program print?';
  return 'With PADDING = '+kind.pad+', predict the transposed matrix. '+
    (fixture.id==='edges'?'Which input appears at out[12, 10]?':'Which input appears at out[0, 2]?')+
    (kind.print?' Predict the additional printed out[0, 2] value.':' The program prints the matrix only.')+
    ' The returned values do not measure bank conflicts.';
}

export function precisionVariant(program,starter){
  if(program===starter)return 'starter';
  if(program===variant(starter,['regroup']))return 'regrouped';
  return null;
}

export function precisionQuestion(kind,lesson,fixture){
  if(kind==='regrouped')return `In ${fixture.label}, after adding a[i] and c[i] first, what values will the program print at out[0] and out[1]?`;
  if(kind==='starter')return caseQuestion('precision',lesson,fixture);
  return 'What will your edited program print? Use the code and inputs currently open.';
}

export function matmulVariant(program,starter,{m,n}){
  if(program===starter)return {printed:null};
  const match=/^    print\(result\[(\d+), (\d+)\]\)$/m.exec(program);
  if(!match)return null;
  const row=Number(match[1]),col=Number(match[2]);
  const edit=`    print(result[${row}, ${col}])\n    return result`;
  return row<m&&col<n&&program===starter.replace('    return result',edit)?{printed:{row,col}}:null;
}

export function matmulQuestion(kind,lesson,fixture){
  const coord=kind?.printed;
  if(coord)return `What value will the extra print line show for result[${coord.row}, ${coord.col}]? Predict the full matrix too.`;
  return kind?caseQuestion('matmul',lesson,fixture):'What value or matrix will your edited program print?';
}

export function stencilVariant(program,starter,caseId){
  if(program===starter)return caseId;
  if(caseId==='shared'&&program===variant(starter,['halo']))return 'omitted';
  return null;
}

export function stencilQuestion(kind,lesson,fixture){
  if(kind==='omitted')return 'With tile[0] = 0.0, what sum will the program print at out[8]? Which term becomes zero?';
  if(kind)return caseQuestion('stencil',lesson,fixture);
  return 'What will your edited program print? Use the code and inputs currently open.';
}

export function gatherVariant(program,starter){
  if(program===starter)return 'gather';
  if(program===variant(starter,['direct']))return 'direct';
  return null;
}

export function gatherQuestion(kind,lesson,fixture){
  if(kind==='gather')return caseQuestion('gather',lesson,fixture);
  if(kind==='direct')return 'With values[i] in the open program, what numbers will it print at out[1] and out[7]?';
  return 'What will your edited program print? Use the code and inputs currently open.';
}

export function softmaxVariant(program,starter){
  if(program===starter)return 'stable';
  if(program===variant(starter,['sumRows']))return 'sums';
  for(const printEdits of [[],['sumRows'],['finite'],['sumRows','finite']]){
    if(program===variant(starter,['unshift',...printEdits])){
      return printEdits.includes('finite')?'raw-finite':'raw';
    }
  }
  return null;
}

export function softmaxQuestion(kind,lesson,fixture){
  switch(kind){
    case 'stable': return caseQuestion('softmax',lesson,fixture);
    case 'sums': return 'What two row sums will the program print after the probabilities? How close will each sum be to 1?';
    case 'raw': return 'Which rows or columns, if any, will print nonfinite probabilities when the program takes the exponential of the original scores?';
    case 'raw-finite': return 'Which rows or columns, if any, will print nonfinite probabilities? Will the finiteness check print True or False?';
    default: return 'What do you expect your edited program to print?';
  }
}

export function syncDebugVariant(program,starter){
  if(program===starter)return 'starter';
  if(program===variant(starter,['sentinel']))return 'fallback';
  return null;
}
export function syncDebugQuestion(kind,lesson,fixture){
  if(!kind)return 'What will your edited program print? Use the code and inputs currently open.';
  if(kind==='starter'||fixture.id==='full')return caseQuestion('sync-debug',lesson,fixture);
  return `In Block 1, which thread writes slot[3] = ${kind==='fallback'?'−9':'−1'}? Which surviving thread reads it? What would be missing if lane 3 exited before writing?`;
}

export function fusionVariant(program,starter){
  if(program===starter)return 'starter';
  if(program===variant(starter,['bypass']))return 'bypass';
  return null;
}
export function fusionQuestion(kind,lesson,fixture){
  if(!kind)return 'What will your edited program print? Use the code and inputs currently open.';
  if(kind==='bypass')return 'With if False, predict the complete output and count the temporary-array reads and writes. Which host allocation remains?';
  return caseQuestion('fusion',lesson,fixture);
}
