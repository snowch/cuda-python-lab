# Recording parity

## Transfers stays available

I compared all four authored stages and the shipped English captions with the interactive replacement. I inspected the video and subtitle stream metadata with ffprobe. Chromium played the recording and displayed its captions after an offline upgrade. FFmpeg decoded the retained video. The MP4 contains 3840 × 2160 H.264 video, AAC audio and an embedded text subtitle stream. I did not listen to its audio. [Authored stages](../../../src/walkthroughs.mjs) · [Shipped captions](../../../src/media/transfers/captions.vtt) · [Video metadata](transfers-ffprobe.json) · [Offline playback](offline.json)

| Caption time | Teaching point in recording | Interactive coverage |
| --- | --- | --- |
| 0:00.500–0:10.335 | Two 33-element float32 inputs move to GPU memory, with four bytes per element. | Copy x and Copy y reveal the separate GPU buffers, highlight both `to_device` lines and increment host-to-device payload. |
| 0:14.835–0:23.347 | Allocate the GPU output. Each active thread reads one value per input and writes one output value. | Allocate out adds capacity and requests zero copied bytes. Guard indices identifies inactive threads. Read and write shows the assignment and sums 66 reads and 33 writes. |
| 0:27.847–0:35.186 | Two arrays go to the GPU and one returns. Predict the copied bytes. | Copy result reveals the host result and changes only device-to-host payload. The practical prediction asks for direction and total before running. |
| 0:43.686–0:50.342 | Each copy requests 132 bytes, giving 396 in total. | Print result retains the directional counts. The original `.nbytes` edit prints 132, 132 and 132 in the simulator. |

## Grid-stride recording retirement

The accepted grid-stride trace already covers the launch, stride, prediction and visits. The original four passages remain available as the transcript at the stable walkthrough resource. The MP4, poster and captions remain in versioned history. In the two-tab update, the prior release still played its video after downloading the new version and before explicit restart. After restart, the new cache served the transcript and retained media. Removing 1,626,504 bytes of grid-stride media reduced the complete offline manifest from 58,882,627 to 57,273,322 bytes, a net reduction of 1,609,305 bytes. All 42 retained media assets matched their previous SHA-256 hashes. [Independent acceptance](https://github.com/snowch/cuda-python-lab/pull/57#issuecomment-7246628639) · [Historical assets](https://github.com/snowch/cuda-python-lab/tree/0fe3126a994580be3a40bb035face9df106cf95b/src/media/grid-stride) · [Release measurements](offline.json)
