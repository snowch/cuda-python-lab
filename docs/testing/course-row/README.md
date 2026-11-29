# Course row without a completion counter

The course row shows **Course lessons**, its disclosure chevron and breadcrumbs throughout the site. Opening the panel shows the course progress bar and lesson completion ticks. Both use saved completion.

I inspected the expanded outline at 390 and 820 CSS px. Playwright checked the outline, section route, first lesson, Appendix A and Compiler lab at 320, 390, 820 and 1440 CSS px in both themes. The trigger label stayed **Course lessons** when open and closed. The checks covered viewport fit, keyboard entry and Escape restoring focus. Completing the first lesson persisted after reload and updated its tick and the expanded progress bar. The application tested was `63ce06921f11139775cde98b0f0bfc4b1821c997`. [Browser record](browser.json)

| Viewport | Light | Dark |
| --- | --- | --- |
| 390 CSS px | [Expanded outline](390-light-outline.jpg) | [Expanded outline](390-dark-outline.jpg) |
| 820 CSS px | [Expanded outline](820-light-outline.jpg) | [Expanded outline](820-dark-outline.jpg) |

```sh
npm ci
npm run build
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node docs/testing/course-row/verify.mjs /tmp/course-row
PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH=/usr/bin/chromium node --test tests/shared-style.test.mjs
```

Physical-device use and screen-reader speech remain unverified.
