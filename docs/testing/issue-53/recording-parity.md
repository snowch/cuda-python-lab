# Grid-stride recording parity

I compared the authored narration, shipped English captions and kernel with the interaction. The retained 51.973-second MP4 contains 3840 × 2160 H.264 video, AAC audio and an English subtitle stream. Chromium played the retained recording with captions after the offline update. Human listening remains unverified. [Narration and stage diagrams](../../../src/walkthroughs.mjs) · [Shipped WebVTT](../../../src/media/grid-stride/captions.vtt) · [Offline playback](offline.json)

| Caption interval | Original teaching point | Interactive counterpart |
| --- | --- | --- |
| 0:00.500–0:07.583 | Launch 16 threads for 35 elements. Block 0, thread 3 starts at global index 3. | Choose global thread 3 in the 35-element, 16-thread case. The first step shows the mapping from block and local indices to the starting index. |
| 0:12.083–0:18.547 | Grid stride is the thread count, 2 × 8 = 16. | The opening step highlights the stride expression and compares it with the launch. A block-width stride shows the difference between the two counts. |
| 0:23.047–0:30.108 | Add 16 and predict the visited indices before 35. | The step sequence shows the starting index before visits are revealed. Use the saved prediction, then advance or select a visit. |
| 0:38.608–0:47.973 | Write twice the input at 3 and 19, then stop at 35. | The visit steps show both values, 8 and 40, and the loop stop. Run the complete source in GPGPU-Sim to inspect the printed array. |

The map also supports a smaller launch, threads that never enter the loop, reverse mapping and an executable repeated-write investigation. Keep the grid-stride recording during review. Its later retirement requires an independent parity decision.

## Vector-add retirement

The accepted vector-add map covers the four original stages. It shows the 2 × 32 launch, computes indices 32 and 33, tests their guards and follows the valid write of 99. The original narration is available as text at the existing walkthrough resource. The removed player assets remain in Git history. [Original recording and captions](https://github.com/snowch/cuda-python-lab/tree/75c82f73bb16c9ede5382ddf2227a20d937a8a34/src/media/vector-add) · [Prior parity acceptance](https://github.com/snowch/cuda-python-lab/pull/52#issuecomment-7241603312)
