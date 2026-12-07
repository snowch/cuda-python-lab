# Two-device distributed lessons

Follow-up to the [calculation-editor review](calculated-lesson-editor-review.md).
Lessons 51 and 53 now execute real kernels in two separate GPGPU-Sim WASM
instances. Lesson 52 remains a directed topology calculation; lesson 54
remains a hypothetical scaling calculation. See the
[NVLink feasibility investigation](../../research/distributed-gpu/nvlink-feasibility.md).

## Learner path and preservation

| Route | Prior editor | Revised learning and evidence |
| --- | --- | --- |
| 51 partition | Logical ranks replayed sequentially on one simulator; 2/4-rank comparison | One process selects device 0/1 with the native CUDA Python API, computes owned matrices, copies back and concatenates/adds. Fixed two-column worked comparisons. Run data then edit MODE to tensor; verify CPU reference. Larger rank and pipeline cases remain in Further calculation practice; pipeline is defined in takeaway. |
| 53 all-reduce | CPU Python list snapshots, 2 or 4 logical ranks | Two actual device buffers hold distinct inputs (initial kernel on each), another kernel adds the received chunk, host-mediated all-gather uploads the reconstructed data, then both device results are independently read. Fixed two-column picture, edit 5 to 15, verify both outputs. Four-rank snapshots/independent tasks remain at the earlier investigation route. |

The prior model-case IDs and editor identity remain stable; existing learner
code and notes are not overwritten. An older saved program can be restored to
the new starter, with Undo restore available. The notebook exports the exact
open source and checks for two visible GPUs. Export .py supports real shell
execution on a compatible system; no native execution is claimed.

## Sentence and first-use review

- Prerequisites: the earlier CUDA lessons introduce kernel launch, device
  arrays, copy-to-host, bounds guard, independent CPU reference and partial
  reduction. Learners read Python loops and array slicing.
- 51 defines rank and the single process / two device relationship before
  introducing data and tensor splits. Worked output dimensions show why
  concatenate versus add. The example calls `cuda.select_device(0)` and
  explains that subsequent allocations and launches belong to that device.
  GPU memory independence is confirmed by observed per-device launch
  metadata rather than the source diagram.
- 52 introduces a physical route and modeled communication costs; preserve its
  limitation that neither route nor bandwidth can be inferred from a CUDA launch.
- 53 defines all-reduce, ring, chunk, reduce-scatter and all-gather before the
  worked two-device value exchange. The initial kernel makes local values
  resident; copy-back reads a full vector and extracts a chunk. The gather
  upload returns a completed vector to each separate memory. The 16 B count
  is logical payload per rank, not actual staged-copy bytes, wire traffic or
  timing. The browser runs sequentially, not concurrently.
- 54 retains feasibility/scaling calculations without conflating model
  durations with measured transport. No new navigation or interaction state.

Applied the linked Frontend Design and Instructional Design skills (read their
published SKILL.md files) and the shared course guide: table/paired device
boxes show ownership and concrete values, no disconnected SVG connectors or
supplemental switchers, actions and evidence remain beside the editable
program, and the changed inputs require a prediction before a second run.
The original prose-only explanations of partition/reconstruction and
reduce-scatter/all-gather are replaced with concrete device-local values and
the explicit combine. The narrower 320/390 layouts use compact side-by-side
device columns; the wider two themes retain aligned columns and no horizontal
document overflow. No arrow geometry applies (arrows are inline text).
The same-source terminal command is below the learning path, not in prime
page space.

## Evidence

- Real browser CPU/CUDA experiment suite: both partition modes and both
  all-reduce inputs correct; report shows distinct WASM memory buffers and
  one launch per GPU for partition, two launches per GPU for all-reduce.
- Independent isolation experiment allocates handle zero on both devices,
  writes 11 and 22, and reads each distinct result. Cross-device kernel
  argument and out-of-range device fail; a subsequent valid run succeeds;
  normal single-device first lesson still succeeds.
- Full six-experiment layout matrix at 320/390/820/1440 in both themes; no
  horizontal document overflow. Earlier case notes, exact source and notebook
  downloads, restore/undo and offline replay retained. Screens were inspected
  at narrow and wide widths in both themes.
- `npm run test:runner` passed the original CUDA runner integration.
  `scripts/check_native.py --ptx --cpu-only` cross-compiled both kernels to
  SM 8.0, in addition to existing compiler checks. This is not native execution.
- Representative screenshots: [partition mobile](screens/multi-device/distributed-partition-390-light.jpg),
  [partition wide dark](screens/multi-device/distributed-partition-820-dark.jpg),
  [all-reduce mobile](screens/multi-device/distributed-collectives-390-dark.jpg),
  [all-reduce wide](screens/multi-device/distributed-collectives-820-light.jpg),
  [partition console](screens/multi-device/distributed-partition-console.jpg),
  [all-reduce console](screens/multi-device/distributed-collectives-console.jpg).
- Physical multi-GPU timing, real NVLink, multi-node processes, native notebooks
  and real-phone memory pressure are unverified. Browser functional tests do
  not establish learning effectiveness.
