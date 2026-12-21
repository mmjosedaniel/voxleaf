# ExecPlan EXP-0034 — Make paragraph narration leaves visible

**Completed.** Branch `codex/exp-0034-visible-narration-leaves` from
`main` at `ee0b3f6` (PR #60). Plan committed as `5755d92`. The initial
implementation was published as [`27cf1da`](https://github.com/mmjosedaniel/voxleaf/commit/27cf1dad87151b99247976ac5895515f8fc39e54)
in [PR #61](https://github.com/mmjosedaniel/voxleaf/pull/61). The PR included
the [follow-up](https://github.com/mmjosedaniel/voxleaf/commit/9f6cf339f8e87d0a10441167ce4af2897eaf4cd3)
and merged into `main` as [`682a8bc`](https://github.com/mmjosedaniel/voxleaf/commit/682a8bc0cda9e61ee5be8276eb3c1a2a03c427b9).

Readers should see where they can start listening before moving the pointer.
Keep the text unobscured, selectable and stable. Only an explicit activation
starts narration at the beginning of the chosen paragraph or heading.
Keep [reading and listening positions](../../product/glossary.md#reading-and-position)
independent. Preserve the player, EPUB model, Piper scheduling, storage and
browser preview. No new dependencies or preferences are needed.

## Execution and acceptance

Follow the [review workflow](../../development/agentic-change-review.md).
The coordinator owns integration, documentation and acceptance. Use
`presentation_worker` for the reader UI and `code_worker` for projection or
input logic as needed. Keep one writer at a time. Use the same
`regression_controller` before editing and on the stable patch.

### 1. Define the interaction and update the decision

- [x] Confirm the branch, base and working changes. **Before editing**, capture
  the current behavior using a synthetic EPUB and an isolated Windows profile.
  Include ordinary prose and headings, closely spaced one-line paragraphs,
  help over text, and a narrow window in focus mode during narration. Record
  the passage, viewport, theme, font and interaction for each comparison.
- [x] Update the single-control decision in [ADR-0018](../../architecture/decisions/ADR-0018-reader-experience-stabilization.md)
  and the [reader state definitions](../../../apps/desktop/src/reader/reader-experience-authority.ts).
  Explain the density fallback and single Tab stop. Retain the highlight,
  viewport, explicit activation and stale-work protections. Preserve the
  distinction between available targets and the one confirmed spoken range.

### 2. Place visible leaves without overlapping targets

- [x] In [ReaderPublication](../../../apps/desktop/src/reader/ReaderPublication.tsx)
  and [ParagraphLeaf](../../../apps/desktop/src/reader/ParagraphLeaf.tsx), use
  registered, narrable paragraphs and headings in the current spine occurrence.
  Align a subtle 16–18 px leaf with each first line in the reading margin.
  Keep interactive areas at least 44 × 44 CSS px, clear of text and other
  controls. Preserve the reading line, line breaks and scroll position.
- [x] Limit mounted controls and measurement to the viewport and a small nearby
  range. Recompute on scroll, resize, font changes and reflow. Avoid scanning
  the chapter on each pointer move or attaching one observer per paragraph.
  Clear obsolete bindings on chapter changes, book replacement and close.
- [x] When targets would overlap, use one contextual leaf for that dense group.
  Default to the reading line or the nearest member. Allow pointer preview,
  arrow navigation and touch selection without requiring hover. Keep the
  intended target stable across the gutter and through activation. In focus
  mode retain only the selected or active leaf.

### 3. Preserve narration state and keyboard access

- [x] Adapt the [leaf controller](../../../apps/desktop/src/reader/paragraph-leaf-controller.ts)
  to project per-block state from existing observations. Use a quiet available
  icon, stronger hover, dashed preparing ring, solid audible treatment and
  outlined checkpoint. Dim disabled controls and prevent activation. Keep
  visible focus, non-color cues and forced colors. Only confirmed playback
  owns the synchronized highlight and current marker.
- [x] Provide one Tab stop across all leaves. Up and Down move between eligible
  blocks in reading order while a leaf has focus. Enter, Space or a deliberate
  click or tap invokes the existing `startAtLocator` path once. Keep focus
  usable as controls leave the viewport. Preserve text selection, normal
  scrolling, links and touch panning. Hover, focus and passive scroll must
  leave speech and the listening checkpoint alone. Preserve start from pause,
  Stop, cancellation and [Return to narration](../../architecture/decisions/ADR-0088-reader-and-narration-controls.md).

### 4. Shorten help and keep it off the book

- [x] Separate short visual help from precise, localized accessible names.
  Identify the block and actual action, including when a leaf restarts a
  paragraph during playback. Keep book text out of control labels.
  Distinguish the leaf from the player's visible-passage action.

  | State | English | Spanish |
  | --- | --- | --- |
  | Available | Start narration here | Escuchar desde aquí |
  | Preparing | Preparing… | Preparando… |
  | Audible | Narrating | Narrando |
  | Saved heading | Restart heading | Reiniciar encabezado |
  | Saved paragraph | Restart paragraph | Reiniciar párrafo |

- [x] Show help after about 500 ms of pointer hover and immediately for
  keyboard focus. Prefer free margin space. On narrow screens use available
  space outside the text without covering controls, warnings or progress.
  Avoid layout shifts. Dismiss on departure, blur or Escape and cancel
  pending help when the target changes. Touch activation must work directly.
  Update the [reader guide](../../product/reader-settings-and-playback-controls.md#reading-position-and-paragraph-actions)
  and any other current instructions that still describe a single moving leaf.

### 5. Verify the essential journeys and compare results

- [x] Reuse [focused checks](../../development/testing.md). Audit single-leaf
  assumptions in reader tests, browser scenarios and the [native smoke
  helpers](../../../apps/desktop/scripts/native-smoke/tts/synchronization.mjs).
  Replace first-match lookups and fixed counts with checks for the intended
  block, its action and at most one current leaf. Keep the reading-only
  preview free of narration controls. Adapt existing coverage before adding
  a new case.
- [x] In a real layout, check ordinary and dense content at wide and narrow
  sizes (include 320 × 480), small text with compact spacing, and a reflow.
  Verify bounded control count during a long scroll, non-overlapping targets,
  Tab and arrow navigation, touch, selection and unobscured bilingual help.
- [x] In one Windows WebView2 journey with Piper, start at a chosen block,
  inspect another without interrupting playback, return, pause, activate a
  different leaf and Stop. Confirm the correct range, checkpoint and next Play.
  Reuse matching results and skip unrelated suites, benchmarks and installer.
- [x] Show paired **before and after** captures from the same scenarios.
  Label any emulation. Keep raw evidence under `tmp/evidence/EXP-0034/` out
  of Git. Review the exact diff, links and privacy. Obtain regression and
  independent patch review, then check integrated behavior. Record results,
  limitations and remaining work below. [Archive the plan](../../../.agents/PLANS.md)
  and adjust links only after acceptance. Keep blocked work open.

## Execution record

### Baseline and decision

Verified clean base and plan-only commit. Independent plan review approved
the approach and the regression controller traced the original single
control, input, audible observations and selector consumers before edits.
The first launch hit a busy development executable. A separate Cargo target,
Vite port and WebView2 profile kept the existing session untouched.

Before source edits, Windows WebView2 159 with Piper and a synthetic
two-chapter EPUB showed one leaf in each view. The paired scenarios use
Georgia at 100% scale. At 1200 × 760, dark English standard text and
comfortable spacing, inspect the opening title and prose, then hover the
second paragraph's leaf for 650 ms. The original 227 px help covered text.
At 960 × 720, light Spanish small text and compact spacing, the second
chapter's dialogue has less than 44 px between lines. At 320 × 480, light
Spanish standard text and comfortable spacing, enter focus mode and play
the first heading with the English voice. The controls must share one
Tab stop, retain the selected identity through activation, and avoid
overlap by grouping dense lines.

### Window and retained state

Updated the interaction decision and executable authority. The mapper
reports registered text blocks to a shared intersection observer with an
88 px margin. Group overlapping first-line targets before selecting a
representative. Selection, preparation, confirmed speech and the saved
location each retain one block identity. A change to one marker can now
update its own button while the reader inspects a different block.

### Implementation and first verification

The presentation and logic writers handed off sequentially. A shared
observer limits geometry reads, with a contextual action at the reading
line if a long paragraph fills the viewport. Only registered text in the
current spine occurrence is eligible. Image-only blocks and plain scene
dividers remain addressable but have no speech action. The existing progress
row hosts short help if the outer margin cannot clear the chapter arrow.

The Windows development app ran with a separate target and profile via
`pnpm.cmd dev:desktop`. WebView2 automation used the local debugging port,
the synthetic EPUB and real Piper. Starting at anchor 2 produced one
matching highlight and current button. Scrolling away and returning kept
the same service. While paused, inspection and keyboard Return kept the
audible time and checkpoint. Space on anchor 3 started there, Stop and Play
returned there, and cancelling a new start left the service stopped.
On a second fixture, two spine occurrences shared XHTML. A retired button
could not start audio. The new occurrence saved its own locator. Closing
and opening a different book restored fresh controls.

The first dense keyboard run lost focus when the first line of the group
scrolled away. Keying by the chosen anchor fixed navigation through all 16
blocks. A separate mixed-input run exposed a missed keyboard move when the
next ordinary paragraph was already previewed. Focus can now move directly
to an existing button. Independent review then identified a different case
where hovering a neighbour retired the focused button in a shared group.
Reproduced that case in WebView2 before correcting it.

### Review corrections and evidence

The first patch review requested changes. The same regression controller
also found clipped targets and a missing action at the end of a long
paragraph. A shared group now retains keyboard ownership on hover, including
in focus mode. An explicit text click after keyboard inspection can select a
different line without starting speech. The window fits the whole hit area
before grouping. At a five-pixel edge offset, measured exposed heights
improved from 27.1 and 26.6 px to 44 px. A 4,441 px paragraph crossing the
reading line remained selectable with the next quotation visible. The old
button targeted the quotation in focus mode. With the fix the requested
paragraph owns that leaf and both actions appear in normal mode.

The corrected application, tests and guidance were reviewed against
`5755d92` (candidate `6f40d914f902`, SHA-256 prefix over sorted changed
file paths and bytes excluding this record). The regression recheck found
no remaining actionable regression. The independent patch recheck approved.

| Windows WebView2 comparison | Baseline | Corrected result |
| --- | --- | --- |
| Dark prose and headings, 1200 × 760 | 1 leaf | 7 leaves, 1 Tab stop |
| Pointer help on the second paragraph | 227 px over text | 132 px in the free margin |
| Light dialogue, 960 × 720 | 1 leaf | 1 heading action and 1 shared action for closely spaced lines |
| Light focus mode with active speech, 320 × 480 | 1 current leaf | 1 current leaf aligned to the first line |

The paired captures and local geometry records are in the ignored
`tmp/evidence/EXP-0034/` directory (`before-` and `after-` with `prose`,
`help`, `dense` and `focus`). The first 18 blocks, or all blocks in the
shorter chapter, had zero change in measured vertical positions and heights.
At 320 × 480 in Spanish the compact help, Return and progress fit together
without changing scroll or available reading height. Escape dismissed help
before leaving focus mode. Tested pointer delay and cancellation, text
selection, internal link navigation and extra-large Literata reflow. After
scrolling 26,500 px only four actions were mounted in a 353-block chapter.
An initial test scroll back was too short and was corrected in the local
harness. Touch emulation checked selection, cancellation, panning and a
deliberate leaf tap. Forced colors emulation showed a solid 2 px focus ring.

Focused checks passed, reusing unchanged coverage between corrections.

- Desktop `vitest run` with title filters covered 13 ReaderPublication
  cases, two semantic mapper cases and one reader authority case. A help
  assertion needed explicit refocus after navigation. The corrected case
  passed. The affected focus and placement cases passed after integration.
- Desktop `playwright test` with title filters covered seven Chromium cases
  across the browser boundary, VUC-01, RAF-04, delayed paused target, pointer
  and keyboard ownership, and the new compact keyboard regression. The
  desktop service in those browser tests was simulated.
- `node --test --test-name-pattern="leaf polling"` passed the native helper
  case. The Windows development run exercised its observation, focus and
  delivery probes via a local automation adapter, including Enter on anchor
  2, preparation, the confirmed audible state and Stop to checkpoint.
- Desktop TypeScript no-emit, Prettier and ESLint on touched source, and
  syntax checks for the affected native scripts passed.

Evidence covers real Windows development playback via Piper and WebView2
observations, not a listening assessment. Touch hardware, a human screen
reader session, the complete native WebDriver suite, benchmarks and an
installed build were outside this targeted verification.

### Acceptance

Independent integrated review approved the original corrected candidate.
The coordinator checked the matched captures, the intended diff including
new files, local references and the evidence boundary before archiving
the plan. The implementation and tests went into PR #61. All screenshots
and synthetic fixtures from the local verification stayed outside Git.

### PR #61 follow-up — saved blocks and visible passages

On `27cf1da`, a saved heading had a heading-specific accessible name but
its help said **Restart paragraph**. Visual help now shares the same block
type decision as the accessible name. **Start narration here** still starts
at the chosen block. The player's **Read from view** (**Leer desde la vista**)
starts at the settled visible passage. The actions, focus handling and
playback logic are unchanged.

#### Coverage review against `ee0b3f6`

Only two new test cases were introduced. Both cover distinct risks.

- Kept the mapper eligibility case. It checks that the two supported scene
  separators and an image-only paragraph retain locators without speech
  actions, while a one-letter paragraph is eligible.
- Kept the compact browser case. It reproduces the observed loss of keyboard
  focus across a scroll and covers switching between pointer and keyboard
  in a group sharing a target. The ordinary multi-button case cannot expose
  this failure.

The canonical leaf test was renamed and adapted. Existing reader, mapper
replacement, interaction contract, preview, paused navigation, ownership
and native timeout cases were updated in place. The earlier counts of
16 Vitest, seven Chromium and one Node case describe executed coverage,
including existing cases. This follow-up adjusts the saved-heading
assertion and the existing player queries. Removed one assertion tied to
the spelling of generated JavaScript and two redundant initial native
conditions. The preceding observation already verifies a single Tab stop
and would select a current leaf ahead of the required checkpoint. Timeout
classification, target identity and action checks remain covered. No test
case was deleted or disabled and no unused test helper remained.

#### Focused follow-up evidence

With an isolated Windows development profile, WebView2 159, real Piper and
the synthetic EPUB, the before and after captures at 1200 × 760 showed
the corrected heading and unchanged paragraph in English and Spanish.
The Spanish heading help also fit on one line at 320 × 480.
At 320 × 480 the player label fit its 44 px button on two lines in Spanish
and one in English. The leaf help and progress stayed clear of the
controls. Opening help preserved the 240.4 px reading height, scroll
offset and paused listening position. From the same view, the Spanish
player action started at anchor 5 and pressing Enter on the selected leaf
in English started at anchor 6. The highlighted block and saved position
matched in both runs. Paired local evidence uses the `before-review-`
and `after-review-` prefixes in the same ignored directory.

Four focused Vitest cases passed across `ReaderPublication` and
`ProductNarrationControls` (canonical leaf, PSC-01, passage controls
and CCF-C09). The Node leaf polling test passed. The isolated WebView2
session also passed the retained checkpoint observation and the revised
native action check via the local adapter. The unchanged mapper and
compact browser coverage above was reused. Desktop type checking, lint,
formatting, relative link checks and evidence retention passed. This
follow-up did not run the full native suite, an installer, physical touch
or human screen reader testing.

The same regression controller compared the baseline and follow-up.
Independent patch and integrated reviews approved candidate `6ab80138abcb`
on `27cf1da` with no open findings. The only subsequent edit records these
results. The coordinator accepted the scope for the existing draft PR.
