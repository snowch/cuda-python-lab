// Notes for code a practice lab uses for the first time in the course.
// Each entry is [first line, last line, note]; the lines are matched, trimmed,
// against the lab's default program. Backticks in a note mark inline code.
import {anchoredSource} from './foundation-relationships.mjs';

export const codeNotes={
  'mastery-rectangular':[
    ['host = np.array(INPUT, dtype=np.int32)','blocks = ((cols + 1) // 2, (rows + 1) // 2)','A list of lists becomes a two-dimensional array, and `host.shape` gives its size as (rows, columns), unpacked into `rows` and `cols`. Each block is 2 × 2 threads, so `(cols + 1) // 2` divides by 2 and rounds up: the ceiling launch. The x count (columns) comes first in the tuple, then the y count (rows).'],
    ['out = cuda.to_device(np.full((rows, cols), -9999, dtype=np.int32))','out = cuda.to_device(np.full((rows, cols), -9999, dtype=np.int32))','`np.full` makes an array with every element set to -9999. No correct result can be -9999, so any cell the kernel leaves unwritten shows up as -9999, a sentinel.'],
    ['print("shape =", list(result.shape))','print("dtype =", str(result.dtype))','The labs also print the output’s shape and element type, so the check confirms the rows, columns and dtype as well as the values.']
  ],
  'mastery-block-choice':[
    ['blocks = (N + WIDTH - 1) // WIDTH','blocks = (N + WIDTH - 1) // WIDTH','Adding `WIDTH - 1` before dividing rounds up: for example, 90 values at width 32 need 3 blocks, not 2.'],
    ['values = cuda.to_device(np.array([i % 11 - 5 for i in range(N)], dtype=np.int32))','values = cuda.to_device(np.array([i % 11 - 5 for i in range(N)], dtype=np.int32))','The list comprehension builds one input per index i: `i % 11 - 5` counts −5, −4, …, 5 and then repeats.']
  ],
  'mastery-stable-compaction':[
    ['if any(flag not in (0, 1) for flag in FLAGS):','if any(flag not in (0, 1) for flag in FLAGS):','`any(...)` is true if at least one flag is neither 0 nor 1, so invalid flags are rejected before anything runs.']
  ],
  'mastery-warp-eligibility':[
    ['n = len(TERMS[0])','device = cuda.to_device(np.array(TERMS, dtype=np.int32).reshape(-1))','From this lab on, the host code runs at the top level, without a `main()` function. Each `assert` stops the program if the input has the wrong size or range; `all(... for v in TERMS for x in v)` checks every value in every row. `.reshape(-1)` flattens the rows into one buffer, row after row; −1 tells NumPy to work out the length.']
  ],
  'mastery-cache-reuse':[
    ['pairs = cuda.to_device(np.array(LEFT + RIGHT, dtype=np.int32))','pairs = cuda.to_device(np.array(LEFT + RIGHT, dtype=np.int32))','`LEFT + RIGHT` joins the two lists, so `pairs` holds every left index followed by every right index. Thread i finds its left index at `pairs[i]` and its right index n places later, at `pairs[n+i]`.']
  ],
  'mastery-mixed-precision':[
    ['assert all(np.isfinite(v) and abs(v) <= 65504 for v in A+B)','assert all(np.isfinite(v) and abs(v) <= 65504 for v in A+B)','`np.isfinite` rejects infinity and NaN, and 65504 is the largest FP16 value.'],
    ['a = a.astype(np.float16).astype(np.float32)','b = b.astype(np.float16).astype(np.float32)','`astype` converts an array to another dtype. Converting to float16 and back keeps the float32 type but rounds each value to one FP16 can store.']
  ],
  'mastery-primitives':[
    ['if (mask & (1 << i)) != 0:','if (mask & (1 << i)) != 0:','`1 << i` is a number with only bit i set (1, 2, 4, 8, …). `&` keeps the bits set in both numbers, so the test is true when bit i of `mask` is 1.']
  ],
  'mastery-streams':[
    ['result = np.concatenate((oa.copy_to_host(), ob.copy_to_host()))','result = np.concatenate((oa.copy_to_host(), ob.copy_to_host()))','`np.concatenate` joins the arrays in the tuple end to end: stream A’s results, then stream B’s.']
  ],
  'mastery-mma':[
    ['import math','import math','`import math` is shared setup for this chapter; this kernel does not use it.'],
    ['# LEARNER_BODY_BEGIN','# LEARNER_BODY_BEGIN','The `LEARNER_BODY` comments mark the kernel body you may change.'],
    ['row = i // n','col = i % n','With n columns, `i // n` (division without the remainder) gives the row and the remainder `i % n` gives the column: thread 5 with n = 4 is row 1, column 1.']
  ],
  'mastery-attention':[
    ['POS = [2,-1]','POS = [2,-1]','Each query may use keys at positions up to its own. A position of −1 therefore allows no keys at all.'],
    ['packed = np.zeros((M+2*N,max(D,W)),dtype=np.float32)','packed[M+N:,:W] = V','All inputs travel in one array. A slice assignment writes a block of rows and columns: `packed[:M,:D] = Q` fills the first M rows and D columns, `M:M+N` selects the next N rows, and `M+N:` runs to the last row.']
  ],
  'mastery-buffer-lifetimes':[
    ['transform[1, 4](a, out)','result = np.stack((first, second))','`copy_to_host` waits for the launch and copies `out` to the CPU. After it returns nothing still needs `out`, so the second launch may overwrite it. `np.stack` places the two results as the rows of a 2 × 4 array.']
  ],
  'mastery-quantisation':[
    ['out[i] = q[i] * scale','out[i] = q[i] * scale','Multiplying the int32 code by `scale` produces a decimal number, which is stored as float32 in `out`.']
  ],
};

const inline=(text,escape)=>text.split('`').map((part,i)=>i%2?'<code>'+escape(part)+'</code>':escape(part)).join('');
const has=(program,line)=>program.split('\n').some(l=>l.trim()===line);

// Renders the notes whose lines appear in this program, or nothing.
export function codeNotesHTML(slug,program,escape,notes=codeNotes[slug]){
  const shown=(notes||[]).filter(([from,through])=>has(program,from)&&has(program,through));
  return shown.length?anchoredSource(program,shown.map(([from,through,note])=>[from,through,inline(note,escape)]),'Read the new code'):'';
}
