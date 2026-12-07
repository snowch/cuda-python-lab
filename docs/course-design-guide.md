# Shared course design guide

Use one recognisable reading and interaction pattern across the labs: a compact
lesson opening, one clear experiment at a time, readable evidence, optional
resources, explicit completion and a clear next lesson. Share the components
and their behaviour while keeping each course's prerequisites, terminology,
examples and tools appropriate to its subject.

This is the recommended standard for new courses and revisions. The comparison
below records the starting point and the preferred patterns. Implementation and
verification are recorded near the end of this guide.

The [canonical generic course and lab quality guide](https://github.com/snowch/course-and-lab-shared/blob/main/docs/course-design-guide.md)
now lives in the shared repository. Apply its learning, wording, navigation,
sequencing and visual-review criteria to this course. This document retains
the CUDA-specific implementation contracts, historic examples and verification
evidence; do not use it to weaken or supersede the shared standard.

Apply the shared [execution backend portability rule](https://github.com/snowch/course-and-lab-shared/blob/main/docs/course-design-guide.md#execution-backend-portability): keep supported learner Python unchanged across backends; configure transport outside the program and distinguish functional results from modeled timing.



## Teach the concept as simply as possible

**Teach each concept as simply as possible, without sacrificing technical
accuracy.** Spend the learner's cognitive effort on understanding CUDA, not
operating the application.

For every instruction, diagram, control and interaction ask: does it help the
learner understand the concept, or merely make them operate the course?

- Start with one concept and the smallest meaningful runnable example. Define
  dependencies at their first use; increase complexity only when it teaches
  something new. Do not remove required execution stages merely to reduce clicks.
- Build a mental picture before introducing terminology. Use aligned arrays,
  nested logical structures and labelled hardware schematics when they make a
  relationship visible. Distinguish models, actual observed results and physical
  GPU measurements.
- Prefer a clear learning experiment over multiple configuration menus. Prepare
  meaningful named cases; keep preparation explicit and reversible, preserve
  learner-owned code and notes, and expose independent exploration as optional.
- Place the question, relevant code, controls, prediction, run action and
  evidence together. Keep direct manipulation and local feedback stable across
  touch, keyboard and screen sizes.
- Change one variable at a time when practical. Sequence **predict → run →
  observe → explain**, progressing from worked examples to guided experiments
  and independent practice.
- Keep essential teaching and actions visible; reserve disclosures for additional
  detail and recovery. Retain the complete editable CUDA program, authentic
  simulator output, and accurate native-toolchain context.

- Do not repeat in prose or a second diagram what a worked example has already
  taught effectively. End with one short key takeaway, if it helps consolidate
  the learning, rather than a second explanation of the same example.
- Keep the recommended learning path in prerequisite order. Do not invite the
  learner to jump forward to a later challenge that depends on untaught
  concepts. Use the next-lesson link for progression. Keep the course outline
  freely navigable for experienced readers; link back to prerequisites only
  when useful, and offer clearly optional, relevant references without making
  them necessary detours.

### Simplification audit

Do not merely improve the wording or move an existing panel. Investigate
whether a substantially simpler design can teach the same learning objectives
and preserve useful capabilities. The default beginner path should contain
only what helps the learner understand, practise or check the current concept.

- Start with the required learning outcomes and the smallest meaningful
  runnable task. Examine the entire rendered journey, including optional
  activities, results, references, empty/error/stale states and recovery, not
  just the section that prompted the review.
- For every heading, explanation, diagram, statistic, label, control and
  disclosure, identify the *unique* learning or functional value it adds.
  Ask what would be lost if it were removed, merged, shortened or moved to
  relevant optional detail. If it adds no distinct value, remove it.
- Compare alternative arrangements rather than accepting existing components
  as constraints. Combine overlapping visual explanations, questions,
  controls and result interpretations; avoid a second workflow for the same
  task. Prefer one readily identifiable entry point per action or purpose.
  Progressive disclosure should reduce cognitive load, not create a maze of
  nested choices or repeat the entry point outside it.
- Distinguish essential teaching, useful optional exploration, and
  operational safeguards. Preserve the full editable program, correct
  conceptual explanations and caveats, actual run evidence, learner control,
  accessibility, saved work, undo and recovery. Retain safeguards even if
  their presentation can be simplified; do not expose their implementation
  details as routine learning steps.
- Record a before/after preservation map: for each removed or merged item,
  name the retained concept, capability or safety/accuracy requirement and
  its new visible location or relevant optional path. If nothing useful is
  lost, state why. If a capability or learning outcome really would be lost,
  retain it or explicitly justify a replacement. Do not treat hiding
  necessary content or sacrificing technical correctness as simplification.
- Walk the proposed main and optional paths. Check the number of competing
  headings, duplicated labels/actions, mandatory configuration steps,
  scroll/backtracking and proximity of question, control, prediction, Run
  and evidence before and after. Use these observations to establish a
  simpler journey, not arbitrary targets for word count or click count.
  Verify the preserved experiments, recovery and accessibility in the
  rendered implementation. Functional checks are not proof of learning
  effectiveness.

Use the page-by-page review checklist in issue #178 to classify existing
items as keep, simplify, combine, make optional or remove, with a concrete
rationale and preservation map. The four CUDA foundations lessons and the extended compiler investigation
are the initial pilot; the rest of the course remains in scope for subsequent
review rather than receiving unrelated changes.

## Comparison that established the standard

| Area | CUDA C++ Lab | CUDA Python Lab | Preferred treatment |
| --- | --- | --- | --- |
| Course navigation | Combined course control and breadcrumbs; grouped inline outline | Contents trigger and breadcrumbs in one row. Expanded contents show progress and lesson ticks | Contents trigger, breadcrumbs and numbered chapter accordions |
| Lesson opening | More section spacing and a smaller desktop title | More compact progression, but a larger desktop title | Python's compact progression with C++'s more restrained title scale |
| Body typography | IBM Plex Sans, 17px body; Plex Mono for code | System font, 16px body | C++'s reading typography, with locally bundled fonts |
| Predictions | Questions in tasks; saved numeric predictions in some optional models | Consistent saved prediction field before execution | A short, optional saved prediction beside the experiment's question |
| Editor and results | Complete program, focused code colours, reveal controls, Console and optional inspection | Complete program, syntax-aware editor, case selection, Console and optional PTX | Shared visual hierarchy and focus controls; retain language-appropriate editing |
| Diagrams | Execution diagrams plus a recurring hardware map | Focused lesson diagrams, including a host/device view in lesson one | Focused concept diagrams with a small overview showing the relevant components |
| Optional resources | Full-width icon, title, description and chevron rows | Smaller video and further-investigation disclosures | C++'s resource rows, with the relevant Python investigation content |
| Completion | No manual completion control in the current course | Saved completion button, count and outline ticks | Explicit, reversible completion in its own row, plus outline progress |
| Previous and next | Large cards with direction and lesson title | Inline links alongside completion | C++'s navigation cards, separated from completion |
| Phone outline | One column for long titles | Two columns | Full-width chapter accordions with wrapping lesson titles |

The lesson-one, memory-access and reduction pages provide the comparison
examples. These choices concern navigation and presentation, not identical
lesson lengths, datasets or programming interfaces.

## Reference mockup

Keep one representative mockup with the guide, rather than an archive of every
iteration. Use it to illustrate component proportions, hierarchy and interaction;
the written rules remain authoritative. Update it when a shared design decision
changes, not for every lesson edit.

The [interactive HTML mockup](mockups/course-style.html) can be downloaded and
opened locally. It uses official Material Symbols Rounded assets and illustrates
the first C++ lesson with the proposed shared layout. Code execution is simulated;
its completion and editor state belong to the preview, not the live course.

Desktop lesson ending:

![Desktop mockup showing Material resource icons, a separate completion row and next-lesson cards](mockups/course-style-desktop.png)

Phone lesson ending:

![Phone mockup showing the same resource rows, completion and stacked navigation cards](mockups/course-style-phone.png)

The icon assets use Google's [Apache 2.0 licence](mockups/material-symbols-LICENSE.txt).

## Page structure

Use this reading order, adjusting the number of experiments to the learning goal:

1. Course location, lesson title and a short statement of purpose.
2. A concrete question and the minimum explanation or code needed to attempt it.
3. What the page has prepared: inputs, starting code, case and assumptions.
4. An optional prediction, followed by an exact action in the actual interface.
5. The relevant result, with named fields, quantities and units.
6. Explanation and a diagram when a relationship is easier to see than describe.
7. A new experiment or application question that checks the reasoning.
8. Optional resources, completion and previous/next navigation.

Keep the essential path visible. Do not hide required instructions, unfamiliar
terms or the explanation needed to interpret the result. A second experiment
can have another primary action, but each experiment must own its instructions,
controls and results. Label optional models separately from program execution.

The course home page states the prerequisites, what runs in the browser, what
needs additional tools, and where to start. Follow with the grouped course outline
and saved progress. Avoid a marketing-sized introduction that pushes the course
choices far down the page. The bare site URL opens this course home; direct
lesson URLs still open their lessons and retain saved work.

### Homepage image

Add a homepage image when it helps a newcomer recognise the subject or see the
central relationship the course will teach. Prefer an original concept
illustration with accurate, readable labels over a decorative stock image.
An image is optional when the title and introduction already orient the learner.

For the CUDA labs, show CPU code launching a kernel on the GPU compute chip,
GPU threads accessing device memory, and the result copied back to the CPU.
Use the first lesson's actual language and launch syntax. Define kernel in the
caption and make clear that the browser simulates the hardware. Do not imply a
physical core count, hardware speed or an execution result measured by the image.

Place the illustration beside the introduction on wide screens and below the
introductory text and start link when the available width is too narrow. Choose
the breakpoint by checking that both columns remain readable; do not keep two
columns merely because the device is called a tablet or desktop. Verify the
layout at widths immediately above and below that breakpoint, in both themes. Keep it compact so prerequisites, the primary start action
and the course outline remain easy to find. Bundle a lightweight vector or
appropriately sized raster image for offline use. Provide a useful text
alternative, maintain legibility in both themes and at phone size, and avoid
animation, text baked into a tiny bitmap or extra controls on a static image.

Example from CUDA C++ Lab; the Python version uses its own launch syntax:

![Course homepage with a compact CPU-launch, GPU-thread, device-memory and result-copy illustration beside the introduction and Start action](mockups/course-homepage-desktop.png)

## Headings and clear wording

Follow the instructions and learner-facing content **sentence by sentence as a
learner**, including headings, instructions, labels, examples, notebook cells,
diagram captions, feedback and empty/error states. Judge clarity from the
learner's stated prerequisites, not the author's knowledge.

### Clear wording

- Make each sentence's purpose clear: context, explanation, learner action,
  automatic behaviour or result interpretation.
- Distinguish what the page prepares or changes automatically from what the
  learner must do.
- Give concrete instructions: identify the control or editable location, the
  exact change, when to run it and what evidence to inspect.
- Verify that every requested action is possible through the rendered interface.
  Never ask learners to edit read-only setup or a worked excerpt. Identify
  the actual editable program or notebook cell; if an optional control must be
  revealed, name the disclosure.
- Explain the purpose of each comparison. Name the cases, relevant output
  fields, units where applicable and question the learner should answer.
  Make clear what changes, what stays fixed and what result would distinguish
  the explanations.
- Define necessary terms and API arguments before relying on them in prose,
  code captions or diagrams. Explain only the helpers and implementation
  details relevant to the current task.
- Match claims to what the example demonstrates. Distinguish actual
  observations, illustrative models, assumptions, production claims and
  conclusions that require measurement or further evidence.
- Use consistent stage names and specific question headings. Remove repetition,
  filler and meaningless labels while preserving useful context.
- Flag sentences that make the reader guess what a word refers to or what an
  action applies to. Check vague references such as “this”, “it” and “the result”,
  as well as missing details such as what to decide, which results to compare,
  or what to check. Name the missing detail wherever it is not clear from the
  immediate context.
- Check what makes a statement relevant. When something “matters”, “helps” or
  “is better”, ask for what goal, under what conditions, and how that would
  change the learner's choice. Flag any answer the reader must infer. If a
  scene-setting phrase only hints at a condition, state that condition directly.
  Use the surrounding text and add only the missing detail.

### Uncluttered UI

Review the actual learner journey, not just the sentences in isolation:

- Keep the learning question, editable code, experiment controls, prediction,
  Run and result together. Measure and inspect the intervening scroll in phone
  and tablet layouts, including repeated comparisons; a page that has no
  horizontal overflow may still require unnecessary backtracking.
- Use the smallest meaningful experiment, direct selection of depicted objects
  and meaningful control names. Avoid labels or feedback that unnecessarily
  give away an answer before prediction.
- Keep the currently selected case, relevant code and current result clear.
  If an action only prepares Python, say it does not run the program; identify
  previous results and make the preparation reversible.
- Remove duplicated explanations, diagrams, output, counts and controls when
  the remaining information teaches the same concept. Keep a concise takeaway
  and a clear next lesson in prerequisite order. Put supplementary evidence,
  advanced tooling and independent exploration behind relevant optional
  disclosures without hiding required actions.
- Apply the same wording and UI principles to notebook exports, error/recovery
  messages and optional resources. Preserve the complete editable program,
  keyboard/touch access and saved learner work.

Use the [audit register](course-audit/review-index.md) to locate previous reviews
and evidence. In a new review, record the exact wording or control, learner
consequence, proposed correction, next action and verification status; pin the
reviewed revision. Reuse relevant accepted evidence without treating an old
audit as verification of a changed page. The
[adoption and verification](#adoption-and-verification), [direct manipulation
gate](#lesson-1-reference-gate-direct-manipulation) and
[concept dependency gate](#concept-dependencies-and-cuda-inspector) still apply.

## Header and course row

The header contains a home-linked course mark and name, a short subject subtitle,
and the shared controls in this order:

- **Code runner**, with a terminal icon, when the course has a managed execution runtime.
- **Offline**, with a cloud-download icon, when the course supports a complete offline copy. It opens App status.
- **Theme**, with a sun or moon icon, whose action switches between light and dark.

Keep Code runner labelled on one line, with a compact status badge over its terminal icon. Do not add controls
for capabilities the course does not provide. On phones, allow the header to wrap
without changing its keyboard order or obscuring the focused content.

<a id="theme-and-offline-icons"></a>

### Header icons and labels

Use bundled official Material 3 Symbols Rounded at 24px, followed by a short
visible label with an 8px gap. Use **Offline** and **Theme**; retain **Calculator**
and **Reference** where provided. Code runner keeps its visible label on one line beside the **terminal** symbol.
Use Pico’s existing compact Offline badge as the visual reference: a 15 × 15px
circle anchored 5px beyond the right and 3px below the 24px tool icon, with a
2px theme-surface border and 11px glyph. Do not add permanent second-line
status text, legend, pill or status column. Keep the tool icon and hit area
constant across states; opening settings must not initialise the runtime.
Use green tick (#176b5b) for ready, blue activity (#175cd3) for preparation
or work in progress, grey dot (#52616b) for not initialised, red exclamation
(#b42318) for genuine unavailability/failure, and amber pause (#925500) only
for an actual paused operation. Use white glyphs; never rely on colour alone.
The busy glyph remains recognisable without motion. Announce meaningful changes
without repeating telemetry; the full accessible name, title and existing
dialog explain the state on keyboard and touch.
Runner availability does not imply physical NVIDIA/Jetson GPU availability.
The simulator can remain ready after a normal result or a program error;
releasing its actual worker (including cancellation) means it needs
initialisation again, not that it is unavailable. Keep local execution
progress, output, debugging and errors beside the editor. A status-only course uses **App status**.
The complete control is at least 48px tall and expands to fit its icon and text.
Keep labels visible at every width; wrap the header into rows on phones. Do not
shrink text, clip labels or use an icon-only breakpoint. A tooltip supplements
the visible label. It does not replace it on touch screens.
The controls have a quiet, transparent surface, a visible keyboard focus outline,
and matching alignment and spacing. Preserve subject-specific calculator and
reference links, and keep Code runner labelled with its status.

The moon is the action **Switch to dark theme**; the sun is **Switch to light
theme**. The accessible name and tooltip describe the action. Keep the existing
saved preference, device-theme behaviour and per-window update handoff. Where a
System preference exists, retain it in an accessible Theme settings disclosure
inside App status. New theme implementations must cover figures, feedback,
inputs and dialogs as well as the page background.

The cloud-download icon opens **App status and offline access**. Opening it does
not download the course. Only the explicit action in that dialog starts a save
or update. Its check badge means the current complete offline copy has passed
verification. Its blue upward arrow means a newer version is offered or prepared; do not claim the new offline copy is ready before verification. Active transfers use the activity glyph and resumable paused transfers the amber pause.
Drive badges from the same native verified state as the dialog; do not infer
readiness from a version number or the presence of some cached files. Keep the
full status available to assistive technology and inside the dialog. Hide stale
ready badges during verification, transfer or removal. Enable the new trigger
only after its dialog handler is installed.

A course that does not offer a complete offline copy uses a status/info control,
not a cloud-download icon. Go Foundry currently has this exception. Never add a
control that implies an unavailable download.

Check first load and slow loading, both themes, keyboard and tooltip labels,
48px targets at phone/tablet/desktop widths, denied storage, verified save,
interrupted download, a newer release, restart and removal. Changing these
controls must preserve learner work and must not start an execution runtime.

The [reusable browser check](testing/header-controls.cjs) accepts one or more
already-served built course URLs. With this repository’s Playwright dependency
installed, run `node docs/testing/header-controls.cjs http://localhost:8000/`.
It checks actual controls, both themes, 320/390/820/1440px layouts, keyboard
focus, modal backdrops, preference persistence and the terminal/label/overlay
layout for existing runner controls. Check 200% zoom and reduced motion. Opening and closing runner settings must
preserve the runtime state. Each course’s real offline
save/update tests must also check verified and update badge states. The UI check
does not itself prove that an offline copy is complete.

### Course contents and location

Use C Foundry's inline contents pattern as the preferred course-navigation style.
Keep the contents trigger, progress and breadcrumbs together in one navigation
block below the header. A narrow screen may put the breadcrumbs on the next row.

```text
Course contents ▾   Part 1 progress: 11 / 26 lessons complete
All parts / Part 1: Learn the language / Chapter 3: Decisions and repetition / Lesson 1 of 5
```

Opening **Course contents** expands an inline, full-width outline and pushes the
lesson down. Use a bordered list of numbered chapter or module accordions with
clear titles, subordinate completion counts and a disclosure chevron. Open the
current chapter initially. Let the learner browse other chapters without moving
the current lesson or changing progress. Keep names consistent within a course;
do not alternate between “chapter” and “module” for the same level.

Within each expanded chapter, show numbered lesson links with generous touch
spacing. Highlight the current lesson with a quiet accent surface, a leading
accent rule and stronger text, plus `aria-current="page"`. Show completion with
a separate tick and an accessible completed label. A current lesson may also be
complete; preserve both meanings. Chapters and lessons remain available regardless
of completion.

Show a **Browse a part** selector only when the course has multiple parts. For a
single course, omit the part selector and All parts breadcrumb. For a short course
with no real chapter grouping, show its lesson list directly. Do not invent extra
levels to reproduce the appearance. Breadcrumb links must open the actual part,
chapter or module overview; use plain text for the current lesson or “Lesson N of M”
when its title is already visible in the heading below.

Place practice inside its chapter with a clear **Practice** label and a distinct
Material icon. A **Chapter overview** link can follow the lesson and practice list.
Completion counts must name what they count; do not silently mix optional practice
with lesson totals. Keep part progress visible when the contents panel is closed.
CUDA Python Lab is a single course. Its course row holds the contents trigger and
breadcrumbs. The expanded contents panel shows the progress bar and lesson ticks.

Use one readable hierarchy across viewport sizes, with titles allowed to wrap.
Avoid a floating overlay, a fixed-height scrolling outline or a second, duplicate
breadcrumb bar. Selecting a destination closes the panel. Escape from within it
closes it and restores focus to **Course contents**. Opening or browsing contents
must preserve code, results, predictions, completion and the running execution
instance. Do not run code or mark a lesson complete merely because it was opened.

This records the preferred pattern for adoption. Existing course-navigation
implementations are migrated as scoped work; documenting this rule does not imply
that every course already uses the accordion layout.

## Typography and visual defaults

Use IBM Plex Sans for reading and IBM Plex Mono for code, with system fallbacks.
Bundle fonts and their licences so reading does not depend on a third-party font
service or an internet connection.

- Body: approximately 17px at the default browser size, line height 1.65–1.7.
- Prose: usually 66–72 characters wide. Let editors, diagrams and results use the
  wider course shell, around 1120px including its padding.
- Lesson titles: approximately 38–56px depending on viewport; avoid an oversized
  desktop title or a narrow fixed title width that forces unnecessary lines.
- Code: approximately 16px, including on phones. Preserve indentation and allow
  horizontal scrolling inside code and tables when necessary.
- Spacing: use a small shared scale such as 8, 12, 16, 24 and 32px. Separate major
  stages without combining large margins, padding and dividers at every boundary.
- Controls: at least 44px touch targets, visible keyboard focus and usable labels.
  Use roughly 6px corners for controls and 10–12px for larger navigation cards.

Use these shared colour roles as the default palette:

| Role | Light | Dark |
| --- | --- | --- |
| Page | `#f7faf9` | `#142326` |
| Surface | `#ffffff` | `#1c2e31` |
| Text | `#193237` | `#e4efeb` |
| Secondary text | `#49636b` | `#a7bfbd` |
| Divider | `#cad9d9` | `#3b5356` |
| Accent | `#146653` | `#a3ddc2` |

A course can retain its subject-specific mark or accent while preserving these
roles and readable contrast. Use panels for editable work, results, diagrams or
navigation that benefit from a boundary. Ordinary prose does not need a card.
Colour must not be the only way to identify an action, state or relevant code.

## Icons

Use **Material Symbols Rounded**, from Material 3, for functional icons across
courses. Use the outlined appearance (`FILL=0`), weight 400 and grade 0. Keep
resource icons on a 24px grid and compact chevrons or status marks on a 20px grid.
Use the corresponding optical size where available. Course logos can retain
their own identity.

| Purpose | Material Symbol |
| --- | --- |
| Video walkthrough | `smart_display` |
| References | `menu_book` |
| Further investigation | `science` |
| Closed resource row | `chevron_right` |
| Course outline disclosure | `expand_more` |
| Completed lesson | `check` |

Use one family, weight and visual treatment throughout the interface. Icons
inherit the text colour; resource icons use the secondary text colour. Do not
substitute emoji, text characters or improvised drawings for icon assets.
Retain a visible label for each action, hide decorative icons from assistive
technology, and provide an accessible name for an icon-only control. A 24px icon
does not replace the control's 44px touch target.

Bundle the official SVG assets and their Apache 2.0 licence with each course and
include them in its offline files. Pin the asset revision. Prefer these assets over
a remotely loaded icon font: missing fonts must never reveal ligature names or unrelated fallback
glyphs. Use the official geometry rather than redrawing symbols.

References: [Material 3 icons](https://m3.material.io/styles/icons/overview) and
[Google's Material Symbols assets](https://github.com/google/material-design-icons/tree/master/symbols).

## Experiments and editors

Put the exact instruction before the editor: name the editable function or
control, the change, when to run, and the evidence to inspect. Explain the supplied
setup briefly so a learner knows what can stay unchanged for the current task.
Do not ask for edits in a read-only excerpt.

Keep the complete editable program available, including setup and result
handling. Match lesson excerpts to the editor's starter context, and provide a
reveal control for the relevant function, line or launch. Explain when an excerpt
shows the original starter rather than the learner's edited draft. Use syntax
colouring appropriate to the language, with an additional clear cue for the
current edit target. Avoid striped backgrounds for adjacent lines of one function.

Use one prominent execution action per experiment. Its label must match the
instructions, such as Run, Compile and run, or Run experiment. Place case selection
near that action. Keep a notebook download visible as a secondary action when it
is a genuine alternate way to do the lesson. Put restore, source exports and
technical inspection in Editor tools unless the current task requires them.

Place the Console or result immediately after the editor, using sufficient width.
Show useful output, not unrelated diagnostics. Distinguish:

- An execution error that prevented the program from running.
- A comparison with the original starter's expected result.
- Feedback on a learner's prediction or explanation.

A valid edited result must not appear to be an execution failure because it
differs from the starter. Identify previous output after an edit, preserve its
source, and do not imply that new source has already run.

## Diagrams and recordings

### Concept diagrams

Flag passages where the learner has to build a mental picture from prose. Look
for inputs feeding a process, steps or branches that depend on one another,
thresholds that change how outcomes are classified, and shifts from one result
to a summary of many results.

Name the question the learner could answer more easily by seeing the
relationship. Use the learner's stated prerequisites and the surrounding text.
If a short wording change resolves the difficulty, recommend that edit instead
of a diagram.

For each recommended diagram, record:

- Quote the original passage and name the learning question the visual should
  answer.
- What the visual should show: the parts, how they connect, and any concrete
  example values, units or thresholds needed to follow the explanation.
- Where it belongs in the learning sequence, and which sentences it could
  replace rather than repeat.
- The essential assumptions and caveats that must remain visible, including
  whether the visual represents a calculated model, an illustrative
  arrangement or an actual observation.

For architecture courses, distinguish the operation from where it happens.
Use a small overview diagram when the learner needs missing system context,
and a focused local diagram for the operation itself. Add architectural
detail as it becomes necessary; do not repeat an overview that the lesson
already teaches effectively. Other subjects can use a comparable overview
of their process or system.

### Connector verification

Route unrelated connectors so the rendered strokes and arrowheads stay
visibly distinct. Give each arrow a clear endpoint. Keep heads inside the SVG
and their marker viewports. Keep connectors away from labels and unrelated
objects. Document intended source and destination contact and shared junctions.
Inspect actual screenshots of all relevant states, including simultaneous
arrows, in light and dark at 320, 390, 820 and 1440 CSS pixels.

Include deterministic geometry checks for new or revised connector diagrams in
`npm test` and in the PR evidence. The [Lesson 1 test](../tests/first-value-connectors.test.mjs)
checks rendered CSS-pixel connector geometry and explicit endpoint allowances.
The [foundation sequence test](../tests/foundation-sequence.test.mjs) also
checks the host/device links and compiler pipeline arrows, local source pairs
and navigation across themes and layouts.
Reuse [the geometry helper](../tests/diagram-geometry.mjs) for orthogonal
untransformed paths and triangular markers. Extend the measurement for other
route shapes before adopting them. For this test alone, run
`npm run build && node --test tests/first-value-connectors.test.mjs`.

### Recordings

A recording should add a trace, comparison, system connection or explanation
that helps answer the lesson question. Reading the existing code and output aloud
is insufficient by itself. Keep recordings optional when the essential teaching
is already on the page. Provide a descriptive title, duration, captions, poster
and transcript; do not autoplay. Format durations for people, for example
**2 min 16 sec**. A transcript nested inside its video disclosure has a clear
purpose and is an appropriate exception to avoiding nested disclosures.

## Optional resources and lesson ending

Use C++-style resource rows for video, references and further investigation:
a small icon, descriptive title, short benefit or scope, and a right-hand chevron
that rotates when opened. The whole summary is a touch and keyboard target.
Use subtle horizontal separators rather than another set of coloured cards.
Omit resource rows that have no useful content.

For coding lessons, include one lesson-specific **References** row near the
bottom, after the main explanation and before completion and navigation.
Name the topics covered in its subtitle, typically two to four related topics:
for example, **Kernel definitions · Launch syntax · Copying results**.

Inside, give each topic a short reminder or syntax example and a direct link to
the relevant documentation section or API entry. Match the language and library
version taught in the lesson. Cover the concepts and operations used on this page;
keep further reading and new investigations in their own row. Required definitions
and instructions still belong beside the experiment.

Consolidate references rather than adding another generic course-wide link list.
Do not repeat the same links above a documentation exercise containing them. Keep
external-link behaviour clear. Use nested answer disclosures only when the learner
has a question to attempt first.

Follow resources with a separate completion row:

```text
☐ Mark lesson complete
Saved in this browser.

┌ Previous lesson ───────────┐   ┌──────────── Next lesson ┐
│ Actual lesson title       │   │     Actual lesson title │
└───────────────────────────┘   └─────────────────────────┘
```

Use a persistent, reversible checkbox or a toggle with a clear completion state. Report
storage limitations honestly. Completion is the learner's own progress marker,
not proof of understanding. Do not complete a lesson automatically after a run,
video or page visit, and do not lock the next lesson behind it.

Navigation cards show a direction label and the actual destination title. Use
two columns on larger screens and stack them on phones. The first lesson uses
Course overview on the left; the final lesson returns to the course overview on
the right. Avoid duplicate overview cards for a one-lesson course. Keep completion
out of the cards so its state does not compete with navigation.

Use a quiet site footer for attribution, licences and a problem-report link when
provided. Keep build identifiers and technical version details in App status.

## Self-hosted course assets

Every lab must serve its required assets from its own GitHub Pages project scope.
This includes fonts, icons, images, recordings, scripts, styles, workers, WebAssembly,
Python packages, compiler libraries, models, emulator firmware, kernels and guest
filesystems. Embedded terminals and optional runnable examples follow the same rule.
Do not use a CDN or another provider as a runtime fallback. Another lab on the same
origin is not a substitute for bundling an independently deployable release.

Fetch upstream dependencies during a reproducible build, pin their versions and
checksums, and publish their licence notices and required corresponding source.
Verify redistribution rights before bundling a dependency. Build services may use
package registries; a learner opening or running the published course must not need
those services. Ordinary links to optional external references may remain, labelled
as requiring internet access. Do not disguise an essential activity as an optional
external link to satisfy this rule.

Include every required asset in the complete offline manifest. Test a fresh browser
profile with requests outside the project scope denied: open a lesson, start the
runner, execute and edit examples, open optional runnable tools, and use lazy-loaded
features. Repeat from the verified saved copy with the network disabled, including
an unvisited next lesson. A homepage-only request scan is an inventory check, not
proof that a runtime or offline course works. Keep this check in each lab's release
workflow and record the journeys covered.

## Runtime status and saved work

Use the shared [code runner design](code-runner-design.md) and
[offline update design](offline-update-design.md) for their detailed contracts.
The visual pattern must reflect the actual state and available actions.

The first runtime introduction appears when startup is requested, uses a dimmed
modal background, stays until explicitly dismissed, and does not reappear when a
manually prepared runner is later used. Routine settings and progress should not
interrupt the lesson. Report measured resource quantities only with their scope;
do not present an estimate as device CPU usage or total memory.

Online freshness and a saved offline copy are different facts. Use one primary
offline action appropriate to the saved copy's state: Save offline copy, Update
offline copy or Repair offline copy. Do not combine an unexplained
Up to date message with an Update course button. Confirm offline readiness only
after verifying the required files, and preserve a usable previous copy during an
interrupted update.

Preserve drafts, predictions, selected cases, completion and previous results
through navigation, runtime release and updates. Retain stable storage keys or
provide a migration. Restoring the page must not automatically execute code.

## Adoption and verification

Both CUDA labs now use the shared course components:

- Combined course navigation, section destinations, current-lesson cues and saved progress.
- Bundled Material Symbols Rounded icons and IBM Plex reading/code fonts.
- Separate, reversible completion and previous/next cards, with durable state kept
  outside per-tab experiment snapshots.
- Lesson-specific topic references, optional resource rows and human-readable video durations.
- Compact reading layouts, appropriate-width code/results and focused hardware context.
- Optional saved predictions and clearly separated program execution and teaching models.
- Compact homepage architecture illustrations with language-specific launch syntax.

The course examples, editors, case controls and specialised models remain appropriate
for their language and learning goal. The reference mockup illustrates these patterns;
it does not replace the working course implementations.

For each adoption, review the built course home and representative first, middle
and final lessons. Include the preceding and following sections around a change.
Check closed/open resources, empty/results/error states, selected cases, completion
and saved work. Verify phones, tablets and desktops, both themes, browser zoom,
keyboard order, visible focus and screen-reader names. The page itself must not
scroll horizontally; code, diagrams and tables can have labelled local scrolling.
For coding lessons, check that References names the page's topics, gives useful
reminders or syntax, and links to the relevant documentation sections and versions.

Run the actual starter and suggested edit when execution or instructions change.
For navigation changes, follow real links, back/forward and reload, checking that
work survives and no unwanted run starts. Test relevant online/offline and update
journeys when shared chrome or state restoration changes. Report functional
verification separately from evidence of learning effectiveness.

## Implementation references

- [C++ navigation and resource styles](https://github.com/snowch/cuda-cpp-lab/blob/main/src/v2.css)
- [C++ lesson structure and navigation cards](https://github.com/snowch/cuda-cpp-lab/blob/main/content/v2-view.mjs)
- [C++ hardware context](https://github.com/snowch/cuda-cpp-lab/blob/main/content/v2-hardware.mjs)
- [Python lesson layout and completion](../src/app.mjs)
- [Python visual styles](../src/styles.css)
- [Shared homepage illustration source](../src/home-architecture.mjs) and [styles](../src/home-architecture.css)
- [Python combined course row](../src/index.html)


## Long Foundry courses: location and hierarchy

Use **Course → Part → Chapter → Lesson** consistently. Parts are substantial
stages containing chapters; chapters contain closely related lessons. Avoid
calling these stages “labs”, which can suggest a short exercise. Do not add an
empty level to a small course merely to match the vocabulary.

The course homepage presents numbered part cards, each naming its chapter and
lesson counts, prerequisites and reading-completion progress. Part overviews
group lessons under numbered, linked chapter headings. Chapter overviews show
chapter progress and its lessons. Keep each chapter in exactly one part and
preserve the teaching sequence.

On a lesson, put **Course contents**, scoped part progress and the breadcrumb
trail in the same navigation block (breadcrumbs may wrap beneath the controls): **All parts / Part N: title / Chapter N: title /
Lesson n of m**. Name the lesson in the page heading. The brand returns to All
parts and its subtitle may name the current part. Scope every progress number;
reading marks and practice success are separate.

A contents filter reveals other parts' chapters without navigating or replacing
the editor. Escape closes the panel and returns focus. Selecting the current
lesson closes the panel and returns focus to the lesson heading. Previous/Next
lesson follow the teaching order across chapters within a part. At a part's
end, **Next part** opens the following part overview; the final part offers All
parts. Never mark a lesson complete as a side effect of navigation.

Preserve existing lesson and chapter links as bookmarks, including old “lab”
route aliases. Keep draft, prediction, result and completion storage keys.
Changing location must not start a runner or discard a shared guest. Test real
chapter and part boundaries, Back/Forward, filters, saved work, keyboard focus,
both themes and narrow layouts; retain separate real-runtime and offline tests.

## Lesson 1 reference gate: relationship-first visuals

The earlier Lesson 1 reference (#55/#56) used a local eight-step walkthrough.
The current foundation sequence supersedes that interaction: the
host/device diagram in `src/foundation-relationships.mjs` shows components,
memory and transfers in a fixed picture. Compact local source excerpts
explain each unfamiliar construct; the full editable program follows.
The next lesson teaches preparation and reuse of kernel code with observed
repeated-launch evidence, independently of the host/device memory lesson.

Apply the shared guide's static-first, relationship-first, visible-source
and interactive containment criteria. Prefer a fixed visual if it communicates
the relationship as clearly as a stepper or selection model. If exploration
adds learning value, select represented objects directly and keep the
control and effect within the same visible boundary. Preserve keyboard and
touch operation, local feedback, accessible names, stable scroll, and
independence from editable work. Do not force an artificial sequence or
parallel selection menu.

For new or revised lessons, compare with the actual rendered foundation
examples at 390 and 820 CSS px in both themes plus established responsive
checks. Inspect the full learning path, including opened resources, editor
tools, results and completion. Verify code and explanation adjacency,
connector geometry and role, and when interactions are justified, their
local action and effect. Record deviations and remaining verification limits;
zero root overflow, axe and unit success alone are insufficient.

## Concept dependencies and CUDA inspector

Before a lesson change, make a table of concepts from preceding lessons, every
new API/symbol/hardware term/reasoning step, the first visible definition and the
first use. Review the continuous novice path in the built DOM including hidden
states, actual source, tasks, results and notebook. If a visual replaces an
intro, record where each required explanation remains visible. One entity →
small real example → larger optional case; define before asking the learner to
calculate. Use the foundation worked source excerpts and relationship-first
visuals; do not force navigation or reproduce a professional debugger dashboard. Passing geometry and
CI checks alone are not evidence that a novice understands the explanation.

The reusable inspector starts with source-derived, recognized 1D launch metadata
and logical coordinates. The separate physical placement schematic is illustrative
only. Explicitly label actual program stdout, observed runner launch metadata
(if captured), source-level model, instrumented diagnostic output (if explicitly
applied), timing-model counters only after measurement and native hardware
measurement. A logical selection or code highlight is not debugger state or
a real instruction step. Keep future fields out of the initial view until taught.

| Course concept | Professional tool correspondence (not equivalent measurements) |
| --- | --- |
| Logical block/thread coordinates and local variables | [CUDA-GDB 12.8.1](https://docs.nvidia.com/cuda/archive/12.8.1/cuda-gdb/index.html), CUDA thread focus, `info cuda threads`, variable inspection in debug-capable builds |
| Grid/block dimensions, threads per block | [Nsight Compute 2025.1 Profiling Guide](https://docs.nvidia.com/nsight-compute/2025.1/ProfilingGuide/index.html), Launch Statistics |
| Warps/lanes, register and shared-memory resource limits, occupancy | Nsight Compute Occupancy; distinguish theoretical limits and measured occupancy, introduce only after teaching resources and scheduling |
| Logical memory requests, transfers and transactions | Nsight Compute Memory Workload Analysis, not the course's analytic sector counts |
| CPU/GPU transfers, kernels and chronology | [Nsight Systems 2025.1 User Guide](https://docs.nvidia.com/nsight-systems/2025.1/UserGuide/index.html), timeline; not simulated placement or elapsed host time |
| Invalid accesses and synchronization | [Compute Sanitizer documentation](https://docs.nvidia.com/compute-sanitizer/ComputeSanitizer/index.html), memcheck/racecheck/synccheck; model explanations are not sanitizer output |

Native availability depends on driver, toolkit, GPU, OS, host/target and version;
check current NVIDIA platform support, especially Jetson/ARM64. Provide optional
native mapping, not a prerequisite for browser lessons. No support or performance
claim from source inspection alone. The inspector may later add warps, barriers,
shared memory, memory traffic, resource limits and timelines when taught; actual
runner launch capture, instrumented variant and validated timing counters are
separate bounded follow-ups, not fabricated values in the first inspector.


### Functional runner launch observations

The optional Lesson 2 Console disclosure follows the source-derived Launch
Statistics and the learner's prediction. It reports completed functional launch
arguments, not derived source guesses, a physical GPU placement, debugger
capture, occupancy, timing, instruction counts or proof of numerical correctness.
Compare grid and block separately: 2 × 2 and 1 × 4 both launch four logical
threads, but in different groups. Use the actual printed array for the numerical
comparison. Custom Python can have observed launches without a recognized map.

The reusable v1 contract is `launchReport: {version: 1, launches: [{ordinal,
kernel, grid: [x,y,z], block: [x,y,z], totalThreads}]}`. The functional device
captures from the actual arguments to the successful `_launch_kernel` call;
ordinal starts at 1 per program, dimensions are positive normalized integers,
and totalThreads is the safe integer product. Each report owns defensive array
copies. The worker preserves existing PTX, stdout and launch count; it includes
the observation only for a successful whole program (zero launches is an empty
array). A failed whole program may retain partial stdout/PTX/count for existing
consumers, but not a launch observation. Cancellation never produces a new
report.

Worker requests and terminal replies carry a unique runId. The lesson result
stores its executed source, stable caseId, runId and the validated report with
matching runId. Consumers must check all three identities before showing
observations as current, and distinguish pending, stale, failed, cancelled,
no result, zero launches and unavailable legacy/malformed reports. Existing
saved results without the new contract remain readable. Do not rewrite the
historical guide ledger or infer per-thread state from launch metadata.
