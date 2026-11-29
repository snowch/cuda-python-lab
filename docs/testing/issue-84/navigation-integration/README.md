# Verification after merging course navigation

PR #86 incorporates the navigation change merged in `bc08dd70bbf02bed6da6ef4bc9fd6b1b18a8adf5`. I built and exercised the integrated application at `3acf80d6a0d4389d759784297db9448877962af8`. The merge applies the navigation edits to the shared app and stylesheet and retains the reviewed stencil model, lesson copy, guided programs, and notebook source. [Review finding 1](https://github.com/snowch/cuda-python-lab/pull/86#issuecomment-7261940799)

I inspected the combined lesson and course outline at 390 and 820 CSS px in both themes. The course row shows the active lesson and the Course lessons control. Opening and closing the outline on Stencil restores keyboard focus to that control and preserves the shared case, the learner prediction, step 2 of 4, and the highlighted halo path. The course-row checks exercised eight viewport/theme combinations, keyboard navigation, and saved completion in the expanded outline. The stencil navigation check followed Gather, Stencil, and Precision and verified that the guide selects the intended left-halo source. [Combined route record](stencil-outline.json) · [Course row record](course-row.json) · [Lesson navigation](navigation.log)

| Viewport | Course outline on Stencil | Shared halo path |
| --- | --- | --- |
| 390 light | [Course outline](screens/390-light-stencil-outline.jpg) | [Halo path](screens/390-light-seam.jpg) |
| 390 dark | [Course outline](screens/390-dark-stencil-outline.jpg) | [Halo path](screens/390-dark-seam.jpg) |
| 820 light | [Course outline](screens/820-light-stencil-outline.jpg) | [Halo path](screens/820-light-seam.jpg) |
| 820 dark | [Course outline](screens/820-dark-stencil-outline.jpg) | [Halo path](screens/820-dark-seam.jpg) |

The refreshed Stencil matrix covers ten viewport/theme combinations and actual 200% Chromium zoom. It exercised layout bounds, active code, local focus and scroll, keyboard and emulated touch, reduced motion, and the axe checks. All four GPGPU-Sim runs matched the independent scalar reference at 61 output positions. Exact Python, stdout, PTX, and displayed interpretations matched the reviewed archive. The seven focused tests, notebook checks, and CPU-only native PTX checks passed. The 96 guide replay records matched the archive byte for byte. [Rendered record](rendered.json) · [Focused tests](focused.log) · [Native checks](native.log) · [Guide replay](guided-replay.log)

Additional screenshots show the [Lesson 1 reference](screens/820-light-lesson1.jpg), [partial block](screens/390-light-partial.jpg), [barrier](screens/390-dark-barrier.jpg), [edited left halo](screens/820-light-omitted.jpg), [Console](screens/820-dark-shared-console.jpg), and [200% light](screens/200-percent-light.jpg) and [200% dark](screens/200-percent-dark.jpg).

The offline upgrade started from a clean build of merged main at `bc08dd70bbf02bed6da6ef4bc9fd6b1b18a8adf5`. A saved draft, prediction, selected case, completion and prior stdout survived an offline restart into the integrated release. Restore and Undo preserved the learner's source, the restored stencil ran in GPGPU-Sim offline, and the same caption and all 42 media hashes were retained. The payload grew from 57,460,443 to 57,480,440 bytes, an increase of 19,997 bytes. Both new stencil modules loaded from the verified cache. [Offline record](offline.json) · [Saved draft](screens/old-draft-after-upgrade.jpg) · [Offline run](screens/new-starter-offline.jpg)

To reproduce, build the pinned base and integrated application separately and set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to Chromium. Run the original [Stencil verification commands](../README.md#reproduce) with the new main build, then use the combined check below.

```sh
node docs/testing/issue-84/navigation-integration/check.mjs /tmp/stencil-integration
node docs/testing/course-row/verify.mjs /tmp/stencil-course-row
node --test tests/shared-style.test.mjs tests/stencil.test.mjs
```

Touch was emulated. Physical devices, screen-reader speech, audio listening, independent learner evaluation, native GPU execution, and hardware profiling remain unverified. The recommended model and effort settings in the original issue and integration review were unverifiable.
