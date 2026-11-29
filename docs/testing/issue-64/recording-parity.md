# Coalescing recording parity

Read the canonical four stages in `src/walkthroughs.mjs` and every cue in `src/media/coalescing/captions.vtt`. The interactive sequence covers the entire captioned educational narrative, and adds prerequisites and a truly different launch shape.

| Original stage | Replacement coverage |
|---|---|
| Eight lanes read adjacent values | Row-major word and byte layout, one-instruction sector example, wide block (0,0) with the first 8 lanes. The aligned model counts offsets 0…7 in sector 0. |
| Predict the transposed writes | Exact kernel assignment, inspect read addresses with writes initially hidden, ask for prediction before revealing writes. |
| Eight lanes write eight sectors | Reveal the write side; output pitch is 8 words, so offsets 0,8,…,56 map to sectors 0…7. The chosen lane and sector are outlined. |
| Read the calculation as a model | All 32 lanes show 4 read and 32 write sectors. Visible source-level assumptions and caveat about compiled instructions and caches; genuine simulator output confirms values independently. |

Both coalescing and transfers video, poster, captions, titles, transcript and stable resource URLs remain. The offline harness seeks coalescing to 40 seconds and transfers to 45 seconds, checks active cues, and verifies retained asset hashes and actual offline execution after upgrade. ffprobe metadata is recorded. Human narration listening was not performed; no claim of audio review. Media retirement requires separate independent acceptance.
