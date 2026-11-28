# Lesson 1 toolbar placement

I rendered the application from `aed0ffe1c2de3ac630d0af92aab90ebf81371fd9` in Chromium 156.0.8078.79. The toolbar starts immediately after the last source line and before What/Why. There is one toolbar and one pair of buttons. [PR #56](https://github.com/snowch/cuda-python-lab/pull/56) · [Verification request](https://github.com/snowch/cuda-python-lab/pull/56#issuecomment-7245007272) · [CI on the application revision](https://github.com/snowch/cuda-python-lab/actions/runs/46184118344)

| View | First encounter | Reading What/Why | Inspecting the architecture |
| --- | --- | --- | --- |
| 320 × 740, light | [Code and toolbar](screens/320-light-code-bottom.jpg) | [Explanation](screens/320-light-reading.jpg) | [Diagram](screens/320-light-diagram.jpg) |
| 320 × 740, dark | [Code and toolbar](screens/320-dark-code-bottom.jpg) | [Explanation](screens/320-dark-reading.jpg) | [Diagram](screens/320-dark-diagram.jpg) |
| 390 × 844, light | [Code and toolbar](screens/390-light-code-bottom.jpg) | [Explanation](screens/390-light-reading.jpg) | [Diagram](screens/390-light-diagram.jpg) |
| 390 × 844, dark | [Code and toolbar](screens/390-dark-code-bottom.jpg) | [Explanation](screens/390-dark-reading.jpg) | [Diagram](screens/390-dark-diagram.jpg) |
| 820 × 1180, light | [Code and toolbar](screens/820-light-code-bottom.jpg) | [Explanation](screens/820-light-reading.jpg) | [Diagram](screens/820-light-diagram.jpg) |
| 820 × 1180, dark | [Code and toolbar](screens/820-dark-code-bottom.jpg) | [Explanation](screens/820-dark-reading.jpg) | [Diagram](screens/820-dark-diagram.jpg) |

Tab moved from the worked source to Previous and then Next. The two buttons remained within the viewport and accepted pointer hit testing while the toolbar was sticky. At the reading positions shown, the full current explanation or diagram sat below the toolbar. Enter advanced and reversed stages without moving the viewport or changing button focus. Scrolling back toward the code returned the toolbar to its place beneath the final line. Shift+Tab reached the source again with the toolbar below it. [Measured viewport and element bounds](geometry.json)

Native Chromium zoom at 200% produced a 410 × 256 CSS pixel viewport. At this height the toolbar stayed at the end of the code and scrolled away with it, leaving the explanation visible. Tab and Enter advanced the walkthrough, and Previous still worked after scrolling back. [Zoom controls, light](screens/zoom-light-controls.jpg) · [Zoom reading, light](screens/zoom-light-reading.jpg) · [Zoom controls, dark](screens/zoom-dark-controls.jpg) · [Zoom reading, dark](screens/zoom-dark-reading.jpg)

Reproduce from a clean build with `npm ci && npm run build` followed by `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/path/to/chromium node docs/testing/pr-56/verify.mjs /tmp/toolbar`. The three existing workbench tests also passed locally. This check covers Chromium viewport emulation, keyboard input and built-in browser zoom. Physical devices and screen-reader speech were outside the verification. The application revision already passed its full CI, including the simulator and native PTX checks. This follow-up adds evidence and the replay script to the PR.
