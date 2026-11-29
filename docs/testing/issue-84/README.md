# Lesson 14 stencil verification

The application tested was `0e049a9e276a63b16fce3461f9fc09559da25dcb`. The comparison starts from merged main `8dd91adfa01d184d182e22f6aa3a2df4ef836440`. [Issue #84](https://github.com/snowch/cuda-python-lab/issues/84) · [Verification after merging course navigation](navigation-integration/README.md)

## Teaching and interaction

The previous explanation asked which input “from Block 0” Block 1 must include. The new worked view distinguishes the global input positions from the shared tile that each block owns. Select a block, then a lane, input, shared slot or output. The selected positions are highlighted, and the local text names the producer and consumer. At the seam, Block 1 lane 0 stages global `values[7] = 8` in Block 1’s own `tile[0]`. Block 0 lane 7 stages `values[8] = 9` in that block’s `tile[9]`. The direct case shows the three neighbors around each selected output, including zeros at the array ends.

I used the course typography and theme tokens, with aligned positions for the input and shared grids and no connector crossings. The shared branch follows Lesson 1’s active code, local Previous/Next and count, and What happens and Why. The four stages show centers, halos, the barrier and output. A dash shows an unset shared slot. An underlined zero shows a completed zero assignment. The direct case uses direct selection and a single worked view. The opening defines the stencil and zero boundary, identifies the prepared inputs and gives the learner an output prediction before revealing the model. The lesson keeps the complete Python editor, Run and the original tasks and recording. [Frontend Design](https://github.com/anthropics/skills/blob/main/skills/frontend-design/SKILL.md) · [Instructional Design](https://github.com/joelrkohlman/instructional-design/blob/main/SKILL.md) · [Course, neighbor lessons, task and recording](navigation.log)

The 13-value case shows that Block 1 lane 5 supplies `tile[6] = 0` to `out[12]` and reaches the barrier before skipping its own output write. Lanes 6 and 7 also write boundary zeros and synchronize. The halo edit instead makes the selected assignment write zero to the left halo. Only `out[8]` changes among the 16-value outputs. The single-element case and invalid inputs are analytic checks. [Slot, ownership, guard and CPU oracle tests](../../../tests/stencil.test.mjs)

## Rendered comparison

| Viewport | Lesson 1 | Stencil |
| --- | --- | --- |
| 390 light | [Reference](screens/390-light-lesson1.jpg) | [Fresh](screens/390-light-fresh.jpg) · [Direct](screens/390-light-direct.jpg) · [Centers](screens/390-light-centers.jpg) · [Seam](screens/390-light-seam.jpg) · [Barrier](screens/390-light-barrier.jpg) · [Partial](screens/390-light-partial.jpg) · [Omission](screens/390-light-omitted.jpg) |
| 390 dark | [Reference](screens/390-dark-lesson1.jpg) | [Fresh](screens/390-dark-fresh.jpg) · [Direct](screens/390-dark-direct.jpg) · [Centers](screens/390-dark-centers.jpg) · [Seam](screens/390-dark-seam.jpg) · [Barrier](screens/390-dark-barrier.jpg) · [Partial](screens/390-dark-partial.jpg) · [Omission](screens/390-dark-omitted.jpg) |
| 820 light | [Reference](screens/820-light-lesson1.jpg) | [Fresh](screens/820-light-fresh.jpg) · [Direct](screens/820-light-direct.jpg) · [Centers](screens/820-light-centers.jpg) · [Seam](screens/820-light-seam.jpg) · [Barrier](screens/820-light-barrier.jpg) · [Partial](screens/820-light-partial.jpg) · [Omission](screens/820-light-omitted.jpg) |
| 820 dark | [Reference](screens/820-dark-lesson1.jpg) | [Fresh](screens/820-dark-fresh.jpg) · [Direct](screens/820-dark-direct.jpg) · [Centers](screens/820-dark-centers.jpg) · [Seam](screens/820-dark-seam.jpg) · [Barrier](screens/820-dark-barrier.jpg) · [Partial](screens/820-dark-partial.jpg) · [Omission](screens/820-dark-omitted.jpg) |

Playwright checked 320, 390, 820, 1024 and 1440 CSS px in both themes. The viewport checks covered the active source lines, unclipped cell labels, 44 CSS px targets, local focus and scroll, reduced motion and an axe scan of the revealed Stencil section. Native Chromium zoom used the browser’s 200% setting. [Rendered record](rendered.json) · [200% light](screens/200-percent-light.jpg) · [200% dark](screens/200-percent-dark.jpg)

## Source counts and actual runs

| Program | Global input reads | Shared writes (zero assignments) | Shared reads | Global output writes | Actual outputs |
| --- | ---: | ---: | ---: | ---: | --- |
| Direct, 16 | 46 | 0 (0) | 0 | 16 | `out[8] = 27` |
| Shared, 16 | 18 | 20 (2) | 48 | 16 | `out[8] = 27` |
| Left halo set to zero, 16 | 17 | 20 (3) | 48 | 16 | `out[8] = 19` |
| Restored shared, 13 | 15 | 20 (5) | 39 | 13 | `out[8] = 27`, `out[12] = 25` |

A direct stencil over 13 values requests 37 global input reads in the source model. The table counts source accesses and zero assignments for the specified inputs. Hardware cache behavior, memory traffic and timing require measurements. The four GPGPU-Sim runs matched an independent scalar oracle at all 61 output positions. The archive contains the exact downloaded Python, stdout, PTX, CPU arrays and the printed-value interpretation. [Exact runs](rendered.json)

Every compiled entry contains both branches selected by `use_shared`. The shared path declares 40 bytes, converts four shared addresses with `cvta.shared.u64`, and uses generic `st.b32` instructions for the center and two halo assignments. After `bar.sync 0` and the output guard, three generic `ld.b32` instructions read the staged slots. The compiled omission writes an immediate zero at the left halo address and keeps the barrier. The direct path adds in `.f64` and converts the result to `.f32`. The shared path adds `.f32` tile values. The model follows those rounding rules. These instruction counts are static. The source conditions and selected arguments govern which accesses the program takes. [PTX and static instruction checks](rendered.json)

| Theme and viewport | Direct Console | Shared Console | Omission Console | Restored partial Console |
| --- | --- | --- | --- | --- |
| 390 light | [Direct](screens/390-light-direct-console.jpg) | [Shared](screens/390-light-shared-console.jpg) | [Omitted](screens/390-light-omitted-console.jpg) | [Partial](screens/390-light-partial-console.jpg) |
| 390 dark | [Direct](screens/390-dark-direct-console.jpg) | [Shared](screens/390-dark-shared-console.jpg) | [Omitted](screens/390-dark-omitted-console.jpg) | [Partial](screens/390-dark-partial-console.jpg) |
| 820 light | [Direct](screens/820-light-direct-console.jpg) | [Shared](screens/820-light-shared-console.jpg) | [Omitted](screens/820-light-omitted-console.jpg) | [Partial](screens/820-light-partial-console.jpg) |
| 820 dark | [Direct](screens/820-dark-direct-console.jpg) | [Shared](screens/820-dark-shared-console.jpg) | [Omitted](screens/820-dark-omitted-console.jpg) | [Partial](screens/820-dark-partial-console.jpg) |

The browser checks verify all four source-specific prompts and the same text in notebook exports. Unsupported edits withdraw the model and use a general output prompt. Restore and Prepare reopen the matching model, and Undo reopens the saved drafts. A previous run keeps its own identity. [Focused suite](focused.log) · [Browser runner](runner.log) · [Full suite](npm-test.log) · [Notebook and CPU-only PTX](native.log) · [Guide replay](guided-replay.log)

The offline verification saved a draft, prediction, selected case, completion and real stdout on merged main. It installed the new release and restarted offline. The saved state reopened, the original starter ran offline after restore, and the recording showed the same caption. Both new modules were cached and all 42 media files kept their hashes. The release grew by 19,997 bytes. [Offline record](offline.json) · [Saved draft](screens/old-draft-after-upgrade.jpg) · [Offline Console](screens/new-starter-offline.jpg)

## Reproduce

Build the two releases in clean worktrees and install the native requirements with nbformat and IPython. Use Chromium and an axe-core browser script.

```sh
npm ci
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium npm test
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium npm run test:runner
python tests/test_notebooks.py
python scripts/check_native.py --ptx --cpu-only
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node docs/testing/issue-84/inspect.mjs /tmp/stencil-rendered /path/to/axe.min.js /path/to/baseline/dist
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node docs/testing/issue-84/offline.mjs /path/to/baseline/dist dist /tmp/stencil-offline
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node docs/testing/issue-84/navigation.mjs
GUIDE_EVIDENCE=file:///tmp/stencil-guides/ PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node docs/testing/issue-45/run-guides.mjs
cmp docs/testing/issue-68/guided-runs-v2.jsonl /tmp/stencil-guides/guided-runs.jsonl
```

Touch was emulated. Physical devices, screen-reader speech, human listening, independent learner evaluation, native GPU execution and hardware profiling remain unverified. The recommended GPT-6.2 Astra and high-effort settings were unverifiable.
