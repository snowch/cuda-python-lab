# Independent mastery batch 2 — volume indexing and scatter

Staged source, not deployed. #126, pinned accepted app e54cbfb1feb7790ef4121992270de93dcae738a7. Batch 1 staged content was accepted in #121. These exercises use small signed int32 values, not hardware performance measurements. For the prescribed domain use nonempty input, absolute input values at most 100, at most 128 values, volume dimensions 1–8, 1–16 scatter bins, and destinations within [0,bins). The assessment harness validates that domain. The scatter kernel guards invalid destinations to prevent out-of-bounds writes; an invalid destination is outside the sum contract, not a successful result.

## 1. Own a voxel in a rectangular volume

Prerequisites: [vector add](https://snowch.github.io/cuda-python-lab/#lesson/vector-add), [coalescing](https://snowch.github.io/cuda-python-lab/#lesson/coalescing), accepted batch-1 rectangular lab. A voxel is one cell at a depth, row and column. You will choose a three-axis launch, calculate one flat array offset, and detect an omitted slice.

The worked [volume.py](volume.py) prepares depth 3, height 2 and width 5. CUDA x means column, y means row and z means depth. C-contiguous order means x changes fastest, then y, then z. Each preceding slice occupies height × width cells; each preceding row occupies width cells. Thus offset = (z × height + y) × width + x. The host keeps a one-dimensional buffer; logical_shape describes its interpretation, not a measured 3D array stride.

At (x,y,z) = (2,1,1), offset = 17. The input value is 17; the operation adds 100 × z + 10 × y + x, giving 129. A coordinate outside any one dimension must skip the read and write. The launch has blocks (3,1,2), threads (2,2,2): 48 logical threads for 30 cells. The partial x and z blocks contain extra threads. Do not exchange coordinate and shape order: in a non-cubic volume, a wrong flattening expression can map multiple coordinates to the same address.

**Worked task:** predict the flat offset and value for (4,0,2). Load the complete program into the editor, click Run, and inspect out, shape, dtype and logical_shape. Expect offset 24, value 228, buffer shape [30], dtype int32, logical shape [3,2,5]. Compare all three slices to the independent CPU reference. The current staged test submits the program through the existing first-value editor; no new lesson UI exists yet.

**Guided edit:** change z < depth: in the kernel guard to z < depth - 1:. Predict which ten entries retain -9999, then Run. The last slice (offsets 20–29) remains poisoned while all preceding values are unchanged. Restore the guard. This safe diagnostic omits writes; do not execute an unchecked wrong offset or aliasing write.

**Independent challenge:** write a kernel and choose launch dimensions from scratch for the same operation, using a different non-cubic shape and signed inputs. Check every value against a CPU loop enumerating slices, then rows, then columns. Test a one-slice volume and one with partial y. Do not hard-code launch dimensions, worked values or output shape. Hint after trying: compare x with width, y with height, z with depth. Teach-back: why can equal dimensions hide a coordinate-order mistake? First mismatch feedback identifies expected and actual flat index, converts index to (x,y,z), and distinguishes wrong value from unwritten sentinel.

## 2. Sum repeated scatter destinations

Prerequisites: [histogram](https://snowch.github.io/cuda-python-lab/#lesson/histogram), [gather](https://snowch.github.io/cuda-python-lab/#lesson/gather), batch-1 adversarial correctness. Gather reads from selected source positions; several threads may read the same value. Scatter writes contributions to selected destinations. When several inputs target the same bin, define a combining policy before writing. Here each bin starts at zero and receives the sum of every input whose destination equals that bin.

The worked [scatter.py](scatter.py) prepares values [5,-2,4,7,-3], destinations [1,1,3,1,3] and five bins. Bin 1 receives 5,-2,7 → 10; bin 3 receives 4,-3 → 1. Other bins receive no contributions. Atomic addition makes each individual read-modify-write indivisible relative to competing atomic updates to the same location. It does not establish a global order, publish unrelated data, or establish arbitrary race freedom; this exercise uses one kernel and reads its output after completion. Integer sums within the declared domain cannot overflow. No contention timings are inferred.

**Worked task:** predict the five bins and total, then click Run. Inspect out = [0,10,0,1,0], shape = [5], dtype = int32. The sum of output bins is 11, the same as the input sum; this conservation check is necessary but not sufficient (wrong destinations can preserve a total).

**Guided edit:** change if i < n: to if i < n and i != 1: in scatter. Predict how omitting the -2 contribution changes bin 1. Run; expect [0,12,0,1,0], total 13. Restore the guard. This is a deterministic omission, not an unsynchronized racing store.

**Independent challenge:** write a fresh scatter kernel for the sum policy. Use mixed signs, repeated destinations, unused bins and distinct destinations. Predict each bin from a CPU group-by sum (select contributions by destination). Test all bins, shape and dtype and total conservation. Hint after attempting: each source thread reads its own destination; atomic addition handles collisions at valid bins. Teach-back: why is one correct total insufficient? Why does atomic addition not prove every possible program is race-free? First mismatch feedback names the bin and its contributors, expected and actual sum; never substitute conservation for per-bin equality.

## Staged integration and verification boundaries

Proposed slugs mastery-volume and mastery-scatter; place after their prerequisites and the accepted M3 batch. Use the shared full-program editor, current Run and Console, per-case source/save/undo and exports. Reading completion is separate from independent challenge success and hint use. The unseen challenge must not expose reference code or hard-coded outputs to the learner by default. Assessment fixtures are reproducible instructor-side tests, not secure hidden tests in a client-side site. No new visual is rendered here. At integration, use directly selectable slice/cell tiles with text coordinate and offset, or bin tiles highlighting contributing input indices and values; label analytical predictions separately from actual run results. Keyboard/touch and screen-reader alternatives must expose the same information; no connector-heavy diagram needed. Reuse Lesson 1 hierarchy and local task/editor/Run/Console order, test 320/390/820/1440 both themes and zoom. Validate real integrated route, save/restore, offline, exported exact source/notebook, stale-run feedback and held-out learner submission separately. No backward compatibility migration needed for obsolete formats; current behavior still required.

Source preflight: pinned gpgpu-device.mjs and launch-observation.mjs normalize up to three positive dimensions and pass grid/block triples to the real WASM launch ABI. That does not prove cuda.grid(3) compiles and runs; the first actual case is the required proof. Existing batch 1 establishes atomic int32 additions on the pinned predecessor, not all scatter inputs. If actual 3D fails, retain the first failure; D may authorize a source-proven flattened 1D mapping separately, which is not a 3D launch. No fake simulator.

Local authoring is connector-only; no checkout or actual browser/native execution claimed. AGENTS and shared course design guide reviewed; no rendered UI or external skill execution claimed. Model GPT-6.2; variant/effort unknown. D must authorize the single isolated execution pack before execution. No production changes or merge by E.

## Execution pack (existing dependencies only)

Use a clean detached checkout at the exact PR head, existing matching dependencies, and a new absolute external E126_EVIDENCE directory that does not exist. Record git rev-parse HEAD, git status, Node/Python/browser versions, commands and exit statuses. Run:

    test "$(git rev-parse HEAD)" = "$EXPECTED_HEAD"
    P=docs/curriculum-expansion/m3-batch-2
    python -m py_compile "$P/volume.py" "$P/scatter.py"
    node --check "$P/cases.mjs"
    node --check "$P/browser.test.mjs"
    node "$P/oracle-check.mjs"
    npm run build
    E126_EVIDENCE="$E126_EVIDENCE" node --test "$P/browser.test.mjs"

Stop at first unexpected failure. Archive generated source, py_compile of generated variants where possible, raw JSONL, browser stdout/stderr, versions, release/source manifest and SHA-256 digests; preserve any first failed row. Do not install dependencies, run a new workflow or repeat accepted batch 1. Check actual launch record grid/block/run ID and exact exported/persisted source, selected-case identity, complete outputs and shape/dtype, visible/stored Console equality. Only the two safe negative cases should differ from the reference. No physical GPU/learner/AT claim. Native CPU PTX remains unverified unless explicitly run using existing supported tooling. D reviews and merges staged content only.
